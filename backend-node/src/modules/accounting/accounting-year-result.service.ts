import type{Request}from'express';
import type{RowDataPacket}from'mysql2/promise';
import{transactionWithDeadlockRetry}from'../../config/database.js';
import{HttpError}from'../../shared/http-error.js';
import{writeAudit}from'../activity/audit-writer.js';
import{assertCommonAccountingPermission}from'./accounting-common-authorization.js';

const id=(raw:unknown)=>{const value=String(raw??'');if(!/^[1-9]\d*$/.test(value))throw new HttpError(400,'Identifiant invalide');return value};
const cents=(raw:unknown)=>{const value=String(raw??'0'),negative=value.startsWith('-'),[whole='0',fraction='']=(negative?value.slice(1):value).split('.');return(negative?-1n:1n)*(BigInt(whole)*100n+BigInt((fraction+'00').slice(0,2)))};
const amount=(value:bigint)=>`${value/100n}.${String((value<0n?-value:value)%100n).padStart(2,'0')}`;

export async function postYearResult(r:Request,yearRaw:unknown,journalRaw:unknown,resultAccountRaw:unknown){
 const yearId=id(yearRaw),journalId=id(journalRaw),resultAccountId=id(resultAccountRaw);
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.closure.manage',c);
  const[years]=await c.execute<RowDataPacket[]>('SELECT id,code,status FROM accounting_fiscal_years WHERE id=? FOR UPDATE',[yearId]);
  if(!years[0]||years[0].status!=='OPEN')throw new HttpError(409,'Exercice ouvert requis');
  const[periods]=await c.execute<RowDataPacket[]>("SELECT id,end_date FROM accounting_periods WHERE fiscal_year_id=? AND status='OPEN' ORDER BY end_date DESC,id DESC LIMIT 1 FOR UPDATE",[yearId]);
  const period=periods[0];if(!period)throw new HttpError(409,'Une période finale ouverte est requise');
  const[journals]=await c.execute<RowDataPacket[]>("SELECT id,code FROM accounting_journals WHERE id=? AND is_active=TRUE AND journal_type='MISCELLANEOUS'",[journalId]);
  if(!journals[0])throw new HttpError(409,'Journal de clôture actif requis');
  const[accounts]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_accounts WHERE id=? AND account_type='BALANCE_SHEET' AND is_active=TRUE AND is_postable=TRUE FOR UPDATE",[resultAccountId]);
  if(!accounts[0])throw new HttpError(409,'Compte patrimonial de résultat actif et imputable requis');
  const[prior]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_entries WHERE fiscal_year_id=? AND source_type='YEAR_RESULT' LIMIT 1 FOR UPDATE",[yearId]);
  if(prior.length)throw new HttpError(409,'Le résultat de cet exercice est déjà déterminé');
  const[rows]=await c.execute<RowDataPacket[]>(`SELECT e.agency_id agencyId,e.currency_code currencyCode,a.id accountId,SUM(l.debit-l.credit) balance FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') AND a.account_type='MANAGEMENT' GROUP BY e.agency_id,e.currency_code,a.id HAVING balance<>0 ORDER BY e.agency_id,e.currency_code,a.id`,[yearId]);
  if(rows.some(row=>row.agencyId==null))throw new HttpError(409,'Une écriture de gestion sans agence empêche la clôture par agence');
  const groups=new Map<string,RowDataPacket[]>();for(const row of rows){const key=`${row.agencyId}:${row.currencyCode}`;groups.set(key,[...(groups.get(key)??[]),row])}
  const entryIds:string[]=[];
  for(const lines of groups.values()){
   const first=lines[0]!,agencyId=String(first.agencyId),currency=String(first.currencyCode),sourceKey=`YEAR_RESULT:${yearId}:${agencyId}:${currency}`;
   const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_entries WHERE source_key=? FOR UPDATE',[sourceKey]);
   if(existing[0])throw new HttpError(409,'Le résultat de cette agence et devise est déjà déterminé');
   const result=lines.reduce((sum,line)=>sum+cents(line.balance),0n);
   await c.execute('INSERT INTO accounting_sequences(journal_id,fiscal_year_id,last_number) VALUES(?,?,0) ON DUPLICATE KEY UPDATE last_number=last_number',[journalId,yearId]);
   const[sequence]=await c.execute<RowDataPacket[]>('SELECT last_number FROM accounting_sequences WHERE journal_id=? AND fiscal_year_id=? FOR UPDATE',[journalId,yearId]);
   const number=Number(sequence[0]!.last_number)+1;
   await c.execute('UPDATE accounting_sequences SET last_number=? WHERE journal_id=? AND fiscal_year_id=?',[number,journalId,yearId]);
   const entryNumber=`${journals[0]!.code}-${years[0]!.code}-${String(number).padStart(6,'0')}`;
   const[inserted]=await c.execute<any>("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,entry_number,draft_reference,label,accounting_date,currency_code,status,source_type,source_id,source_key,created_by,validated_by,posted_by,validated_at,posted_at) VALUES(?,?,?,?,?,?,?,?,?,'POSTED','YEAR_RESULT',?,?, ?,?,?,NOW(),NOW())",[journalId,yearId,period.id,agencyId,entryNumber,entryNumber,'Détermination du résultat',String(period.end_date).slice(0,10),currency,yearId,sourceKey,r.user!.sub,r.user!.sub,r.user!.sub]);
   const entryId=String(inserted.insertId);
   for(const[index,line]of lines.entries()){
    const signed=-cents(line.balance);
    await c.execute('INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit,currency_code) VALUES(?,?,?,?,?,?,?,?)',[entryId,index+1,line.accountId,agencyId,'Apurement du compte de gestion',signed>0n?amount(signed):'0.00',signed<0n?amount(-signed):'0.00',currency]);
   }
   if(result!==0n)await c.execute('INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit,currency_code) VALUES(?,?,?,?,?,?,?,?)',[entryId,lines.length+1,resultAccountId,agencyId,'Résultat de l’exercice',result>0n?amount(result):'0.00',result<0n?amount(-result):'0.00',currency]);
   await writeAudit(c,r,{module:'accounting',entityType:'accounting_entry',entityId:entryId,action:'POST',newValues:{source:'YEAR_RESULT',yearId,resultAccountId},context:{mode:'EXPLICIT',agencyId}});
   entryIds.push(entryId);
  }
  return{yearId,status:'POSTED',entryIds,accountId:resultAccountId};
 });
}
