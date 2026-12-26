import type{Request}from'express';
import type{PoolConnection,RowDataPacket}from'mysql2/promise';
import{transactionWithDeadlockRetry}from'../../config/database.js';
import{HttpError}from'../../shared/http-error.js';
import{writeAudit}from'../activity/audit-writer.js';
import{assertCommonAccountingPermission}from'./accounting-common-authorization.js';

type BalanceLine={agencyId:string;currencyCode:string;accountId:string;thirdPartyType:string|null;thirdPartyId:string|null;thirdPartyName:string|null;balance:string};
type Preview={source:string;destination:string;openingDate:string;periodId:string;journalId:string;balances:BalanceLine[]};
const numericId=(value:unknown)=>{const id=String(value??'');if(!/^[1-9]\d*$/.test(id))throw new HttpError(400,'Identifiant invalide');return id};
const cents=(amount:string)=>{const negative=amount.startsWith('-'),positive=negative?amount.slice(1):amount;const[whole='0',fraction='']=positive.split('.');return(negative?-1n:1n)*(BigInt(whole)*100n+BigInt((fraction+'00').slice(0,2)))};
const decimal=(value:bigint)=>`${value/100n}.${String((value<0n?-value:value)%100n).padStart(2,'0')}`;
const day=(value:unknown)=>value instanceof Date?value.toISOString().slice(0,10):String(value).slice(0,10);
const nextDay=(value:string)=>new Date(Date.parse(`${value}T00:00:00Z`)+86_400_000).toISOString().slice(0,10);
const jsonValue=(value:unknown)=>typeof value==='string'?JSON.parse(value):value;
const canonical=(value:unknown):unknown=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>[key,canonical(item)])):value;

async function preview(c:PoolConnection,source:string,destination:string,journalId?:string):Promise<{value:Preview|null;reason:string|null}>{
 const[years]=await c.execute<RowDataPacket[]>('SELECT id,code,start_date,end_date,status FROM accounting_fiscal_years WHERE id IN (?,?) ORDER BY id FOR UPDATE',[source,destination]);
 const from=years.find(row=>String(row.id)===source),to=years.find(row=>String(row.id)===destination);
 if(!from||!to)throw new HttpError(404,'Exercice comptable introuvable');
 if(source===destination||nextDay(day(from.end_date))!==day(to.start_date))throw new HttpError(409,'Les exercices doivent être consécutifs');
 if(from.status!=='CLOSED'||to.status!=='OPEN')return{value:null,reason:'Exercice source non clôturé ou destination non ouverte'};
 const[management]=await c.execute<RowDataPacket[]>(`SELECT a.id FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') AND a.account_type='MANAGEMENT' GROUP BY a.id,e.agency_id,e.currency_code HAVING SUM(l.debit-l.credit)<>0 LIMIT 1`,[source]);
 if(management.length)return{value:null,reason:'Les comptes de gestion de l’exercice source ne sont pas apurés'};
 const[periods]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_periods WHERE fiscal_year_id=? AND start_date=? AND status='OPEN' ORDER BY period_number LIMIT 1 FOR UPDATE",[destination,day(to.start_date)]);
 if(!periods[0])return{value:null,reason:'Aucune période d’ouverture disponible dans l’exercice destination'};
 const[journals]=await c.execute<RowDataPacket[]>(`SELECT id FROM accounting_journals WHERE journal_type='OPENING' AND is_active=TRUE ${journalId?'AND id=?':''} ORDER BY id FOR UPDATE`,journalId?[journalId]:[]);
 if(journals.length!==1)return{value:null,reason:'Un journal d’ouverture actif doit être sélectionné sans ambiguïté'};
 const[already]=await c.execute<RowDataPacket[]>("SELECT COUNT(*) total FROM accounting_entries WHERE fiscal_year_id=? AND status IN('POSTED','REVERSED')",[destination]);
 if(Number(already[0]?.total??0)>0)return{value:null,reason:'Le report doit précéder les écritures déjà comptabilisées dans l’exercice destination'};
 const[rows]=await c.execute<RowDataPacket[]>(`SELECT e.agency_id agencyId,e.currency_code currencyCode,l.account_id accountId,COALESCE(l.third_party_type,e.third_party_type) thirdPartyType,COALESCE(l.third_party_id,e.third_party_id) thirdPartyId,MAX(COALESCE(l.third_party_name,e.third_party_name)) thirdPartyName,SUM(l.debit-l.credit) balance FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') AND a.account_class BETWEEN 1 AND 5 GROUP BY e.agency_id,e.currency_code,l.account_id,COALESCE(l.third_party_type,e.third_party_type),COALESCE(l.third_party_id,e.third_party_id) HAVING balance<>0 ORDER BY e.agency_id,e.currency_code,l.account_id,thirdPartyType,thirdPartyId`,[source]);
 if(rows.some(row=>row.agencyId==null))return{value:null,reason:'Des écritures centrales sans agence empêchent le report par agence'};
 const balances=rows.map(row=>({agencyId:String(row.agencyId),currencyCode:String(row.currencyCode),accountId:String(row.accountId),thirdPartyType:row.thirdPartyType==null?null:String(row.thirdPartyType),thirdPartyId:row.thirdPartyId==null?null:String(row.thirdPartyId),thirdPartyName:row.thirdPartyName==null?null:String(row.thirdPartyName),balance:String(row.balance)}));
 const sums=new Map<string,bigint>();for(const line of balances){const key=`${line.agencyId}:${line.currencyCode}`;sums.set(key,(sums.get(key)??0n)+cents(line.balance))}
 if([...sums.values()].some(value=>value!==0n))return{value:null,reason:'Les soldes patrimoniaux ne sont pas équilibrés par agence et par devise'};
 return{value:{source,destination,openingDate:day(to.start_date),periodId:String(periods[0]!.id),journalId:String(journals[0]!.id),balances},reason:null};
}

export async function prepareCarryforward(r:Request,sourceRaw:string,destinationRaw:string,journalRaw?:unknown){
 const source=numericId(sourceRaw),destination=numericId(destinationRaw),journalId=journalRaw==null?undefined:numericId(journalRaw);
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.carryforward.manage',c);
  const[existing]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_carryforward_runs WHERE source_fiscal_year_id=? AND destination_fiscal_year_id=? FOR UPDATE',[source,destination]);
  if(existing[0]?.status==='POSTED')return{status:'POSTED',runId:String(existing[0].id),balances:(jsonValue(existing[0].balances) as Preview).balances};
  const result=await preview(c,source,destination,journalId),status=result.value?'PREPARED':'BLOCKED';
  const balances=result.value?JSON.stringify(result.value):JSON.stringify([]);
  await c.execute(`INSERT INTO accounting_carryforward_runs(source_fiscal_year_id,destination_fiscal_year_id,status,balances,blocking_reason,prepared_by) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status),balances=VALUES(balances),blocking_reason=VALUES(blocking_reason),prepared_by=VALUES(prepared_by),prepared_at=NOW()`,[source,destination,status,balances,result.reason,r.user!.sub]);
  const[run]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_carryforward_runs WHERE source_fiscal_year_id=? AND destination_fiscal_year_id=?',[source,destination]);
  return{status,runId:String(run[0]!.id),balances:result.value?.balances??[],blockingReason:result.reason};
 });
}

export async function postCarryforward(r:Request,sourceRaw:string,destinationRaw:string){
 const source=numericId(sourceRaw),destination=numericId(destinationRaw);
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.carryforward.manage',c);
  const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_carryforward_runs WHERE source_fiscal_year_id=? AND destination_fiscal_year_id=? FOR UPDATE',[source,destination]),run=rows[0];
  if(!run)throw new HttpError(409,'Une préparation de report est requise');
  if(run.status==='POSTED'){const[linked]=await c.execute<RowDataPacket[]>('SELECT accounting_entry_id FROM accounting_carryforward_entries WHERE run_id=? ORDER BY id',[run.id]);return{status:'POSTED',runId:String(run.id),entryIds:linked.map(row=>String(row.accounting_entry_id)),duplicate:true}}
  if(run.status!=='PREPARED')throw new HttpError(409,'Le report est bloqué ou non préparé');
  const saved=jsonValue(run.balances) as Preview;
  const current=await preview(c,source,destination,saved.journalId);
  if(!current.value||JSON.stringify(canonical(current.value))!==JSON.stringify(canonical(saved)))throw new HttpError(409,current.reason??'Les soldes du report ont changé depuis la préparation');
  const[year]=await c.execute<RowDataPacket[]>('SELECT code FROM accounting_fiscal_years WHERE id=?',[destination]);
  const groups=new Map<string,BalanceLine[]>();for(const line of saved.balances){const key=`${line.agencyId}:${line.currencyCode}`;groups.set(key,[...(groups.get(key)??[]),line])}
  const entryIds:string[]=[];
  for(const lines of groups.values()){
   const first=lines[0]!,agencyId=first.agencyId,currencyCode=first.currencyCode;
   await c.execute('INSERT INTO accounting_sequences(journal_id,fiscal_year_id,last_number) VALUES(?,?,0) ON DUPLICATE KEY UPDATE last_number=last_number',[saved.journalId,destination]);
   const[sequence]=await c.execute<RowDataPacket[]>('SELECT last_number FROM accounting_sequences WHERE journal_id=? AND fiscal_year_id=? FOR UPDATE',[saved.journalId,destination]);
   const number=Number(sequence[0]!.last_number)+1;
   await c.execute('UPDATE accounting_sequences SET last_number=? WHERE journal_id=? AND fiscal_year_id=?',[number,saved.journalId,destination]);
   const entryNumber=`OUV-${year[0]!.code}-${String(number).padStart(6,'0')}`;
   const[created]=await c.execute<any>("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,entry_number,draft_reference,label,accounting_date,currency_code,status,source_type,source_id,source_key,created_by,validated_by,posted_by,validated_at,posted_at) VALUES(?,?,?,?,?,?,?,?,?,'POSTED','CARRYFORWARD',?,?, ?,?,?,NOW(),NOW())",[saved.journalId,destination,saved.periodId,agencyId,entryNumber,entryNumber,'Report à nouveau',saved.openingDate,currencyCode,String(run.id),`CARRYFORWARD:${run.id}:${agencyId}:${currencyCode}`,r.user!.sub,r.user!.sub,r.user!.sub]);
   const entryId=String(created.insertId);
   for(const[index,line]of lines.entries()){
    const amount=cents(line.balance);
    await c.execute('INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit,currency_code,third_party_type,third_party_id,third_party_name) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[entryId,index+1,line.accountId,agencyId,'Solde d’ouverture',amount>0n?decimal(amount):'0.00',amount<0n?decimal(-amount):'0.00',currencyCode,line.thirdPartyType,line.thirdPartyId,line.thirdPartyName]);
   }
   await c.execute('INSERT INTO accounting_carryforward_entries(run_id,agency_id,currency_code,accounting_entry_id) VALUES(?,?,?,?)',[run.id,agencyId,currencyCode,entryId]);
   await writeAudit(c,r,{module:'accounting',entityType:'accounting_entry',entityId:entryId,action:'POST',newValues:{source:'CARRYFORWARD',runId:String(run.id)},context:{mode:'EXPLICIT',agencyId}});
   entryIds.push(entryId);
  }
  await c.execute("UPDATE accounting_carryforward_runs SET status='POSTED',accounting_entry_id=?,posted_by=?,posted_at=NOW(),blocking_reason=NULL WHERE id=?",[entryIds[0]??null,r.user!.sub,run.id]);
  return{status:'POSTED',runId:String(run.id),entryIds,duplicate:false};
 });
}
