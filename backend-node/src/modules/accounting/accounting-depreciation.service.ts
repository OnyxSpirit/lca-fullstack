import type {Request} from 'express';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {pool,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {assertAgencyPermission} from '../rbac/agency-authorization.js';
import {writeAudit} from '../activity/audit-writer.js';
import {cents,saveInTransaction} from './accounting-entry.service.js';
import {assertInstallmentAllowed} from './accounting-asset-events.service.js';

const numericId=(value:unknown)=>{const result=String(value??'');if(!/^[1-9]\d*$/.test(result))throw new HttpError(400,'Identifiant invalide');return result};
const money=(value:bigint)=>`${value/100n}.${String(value%100n).padStart(2,'0')}`;
const monthsPerPeriod={MONTHLY:1,QUARTERLY:3,YEARLY:12} as const;
type Frequency=keyof typeof monthsPerPeriod;
type Convention='CURRENT_FULL_PERIOD'|'NEXT_FULL_PERIOD';
export type PlannedInstallment={sequenceNumber:number;periodStart:string;dueDate:string;plannedAmount:string;plannedCumulative:string;plannedNetBookValue:string};
const iso=(date:Date)=>date.toISOString().slice(0,10);
export function planLinearDepreciation(input:{inServiceDate:string;acquisitionValue:unknown;depreciableBase:unknown;residualValue:unknown;usefulLifeMonths:number;frequency:Frequency;startConvention:Convention}):PlannedInstallment[]{
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(input.inServiceDate);
 if(!match)throw new HttpError(422,'Date de mise en service invalide');
 const serviceDate=new Date(Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3])));
 if(iso(serviceDate)!==input.inServiceDate)throw new HttpError(422,'Date de mise en service invalide');
 const step=monthsPerPeriod[input.frequency];
 if(!step||!['CURRENT_FULL_PERIOD','NEXT_FULL_PERIOD'].includes(input.startConvention))throw new HttpError(422,'Convention de départ ou périodicité invalide');
 const life=input.usefulLifeMonths;
 if(!Number.isInteger(life)||life<1||life>1200||life%step!==0)throw new HttpError(422,'Durée incompatible avec la périodicité choisie');
 const value=cents(input.acquisitionValue),base=cents(input.depreciableBase),residual=cents(input.residualValue);
 if(value<=0n||base<=0n||residual<0n||base+residual>value)throw new HttpError(422,'Valeur amortissable incohérente');
 const count=life/step,year=serviceDate.getUTCFullYear(),month=serviceDate.getUTCMonth();
 if(base<BigInt(count))throw new HttpError(422,'La base amortissable ne permet pas une dotation positive à chaque échéance');
 const firstMonth=Math.floor(month/step)*step+(input.startConvention==='NEXT_FULL_PERIOD'?step:0);
 const firstStart=new Date(Date.UTC(year,firstMonth,1));
 const installments:PlannedInstallment[]=[];let prior=0n;
 for(let sequenceNumber=1;sequenceNumber<=count;sequenceNumber++){
  const start=new Date(Date.UTC(firstStart.getUTCFullYear(),firstStart.getUTCMonth()+(sequenceNumber-1)*step,1));
  const due=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+step,0));
  const cumulative=(base*BigInt(sequenceNumber)+BigInt(count)/2n)/BigInt(count);
  installments.push({sequenceNumber,periodStart:iso(start),dueDate:iso(due),plannedAmount:money(cumulative-prior),plannedCumulative:money(cumulative),plannedNetBookValue:money(value-cumulative)});
  prior=cumulative;
 }
 return installments;
}
async function agency(r:Request,permission:'accounting.entry.create'|'accounting.entry.view'){
 const scope=await assertAgencyPermission(r,permission);
 if(scope!=='AGENCY')throw new HttpError(403,'L’amortissement exige le scope AGENCY');
 return String(r.agencyRbac!.activeAgencyId);
}
const audit=(c:PoolConnection,r:Request,entityType:string,entityId:string,agencyId:string,action:string,newValues:unknown)=>writeAudit(c,r,{module:'accounting',entityType,entityId,action,newValues,context:{mode:'EXPLICIT',agencyId}});
async function validateAccounts(c:PoolConnection,asset:RowDataPacket){
 const ids=[asset.asset_account_id,asset.depreciation_account_id,asset.expense_account_id];
 if(ids.some(value=>value==null))throw new HttpError(409,'Les trois comptes d’immobilisation, d’amortissement et de dotation doivent être renseignés');
 const[accounts]=await c.execute<RowDataPacket[]>(`SELECT id,account_class,is_active,is_postable FROM accounting_accounts WHERE id IN (?,?,?) FOR UPDATE`,ids);
 if(accounts.length!==3||accounts.some(row=>!row.is_active||!row.is_postable))throw new HttpError(409,'Les comptes doivent être actifs et imputables');
 const byId=new Map(accounts.map(row=>[String(row.id),Number(row.account_class)]));
 if(byId.get(String(ids[0]))!==2||byId.get(String(ids[1]))!==2||byId.get(String(ids[2]))!==6)throw new HttpError(409,'Les comptes d’immobilisation et d’amortissement doivent être de classe 2, le compte de dotation de classe 6');
}
export async function generateSchedule(r:Request,assetIdRaw:string,startConventionRaw:unknown){
 const agencyId=await agency(r,'accounting.entry.create'),assetId=numericId(assetIdRaw),startConvention=String(startConventionRaw??'') as Convention;
 if(!['CURRENT_FULL_PERIOD','NEXT_FULL_PERIOD'].includes(startConvention))throw new HttpError(422,'Choisir explicitement la convention de première période');
 return transactionWithDeadlockRetry(async c=>{
  const[assets]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_fixed_assets WHERE id=? AND agency_id=? FOR UPDATE',[assetId,agencyId]),asset=assets[0];
  if(!asset)throw new HttpError(404,'Immobilisation introuvable dans cette agence');
  await assertInstallmentAllowed(c,assetId);
  const[existing]=await c.execute<RowDataPacket[]>('SELECT id,start_convention FROM accounting_depreciation_schedules WHERE fixed_asset_id=? FOR UPDATE',[assetId]);
  if(existing[0]){if(existing[0].start_convention!==startConvention)throw new HttpError(409,'Un échéancier utilise déjà une autre convention de départ');return{id:String(existing[0].id),created:false}}
  if(!asset.in_service_date||!asset.useful_life_months||asset.depreciation_method!=='LINEAR'||!asset.depreciation_frequency)throw new HttpError(409,'Paramètres d’amortissement incomplets');
  await validateAccounts(c,asset);
  const installments=planLinearDepreciation({inServiceDate:String(asset.in_service_date).slice(0,10),acquisitionValue:asset.acquisition_value,depreciableBase:asset.depreciable_base,residualValue:asset.residual_value,usefulLifeMonths:Number(asset.useful_life_months),frequency:asset.depreciation_frequency as Frequency,startConvention});
  const[result]=await c.execute<any>(`INSERT INTO accounting_depreciation_schedules(fixed_asset_id,agency_id,start_convention,in_service_date,acquisition_value,depreciable_base,residual_value,useful_life_months,depreciation_method,depreciation_frequency,generated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[assetId,agencyId,startConvention,asset.in_service_date,asset.acquisition_value,asset.depreciable_base,asset.residual_value,asset.useful_life_months,asset.depreciation_method,asset.depreciation_frequency,r.user!.sub]);
  const scheduleId=String(result.insertId);
  for(let offset=0;offset<installments.length;offset+=100){const batch=installments.slice(offset,offset+100);await c.execute(`INSERT INTO accounting_depreciation_installments(schedule_id,sequence_number,period_start,due_date,planned_amount,planned_cumulative,planned_net_book_value) VALUES ${batch.map(()=>'(?,?,?,?,?,?,?)').join(',')}`,batch.flatMap(row=>[scheduleId,row.sequenceNumber,row.periodStart,row.dueDate,row.plannedAmount,row.plannedCumulative,row.plannedNetBookValue]))}
  await audit(c,r,'accounting_depreciation_schedule',scheduleId,agencyId,'GENERATE',{assetId,startConvention,count:installments.length,total:asset.depreciable_base});
  return{id:scheduleId,created:true,count:installments.length};
 });
}
export async function schedule(r:Request,assetIdRaw:string){
 const agencyId=await agency(r,'accounting.entry.view'),assetId=numericId(assetIdRaw);
 const[assets]=await pool.execute<RowDataPacket[]>('SELECT id,acquisition_value FROM accounting_fixed_assets WHERE id=? AND agency_id=?',[assetId,agencyId]);
 if(!assets[0])throw new HttpError(404,'Immobilisation introuvable dans cette agence');
 const[headers]=await pool.execute<RowDataPacket[]>('SELECT * FROM accounting_depreciation_schedules WHERE fixed_asset_id=? AND agency_id=?',[assetId,agencyId]),header=headers[0];
 if(!header)return{assetId,schedule:null,installments:[],plannedCumulative:'0.00',actualCumulative:'0.00',actualNetBookValue:String(assets[0].acquisition_value)};
 const[rows]=await pool.execute<RowDataPacket[]>(`SELECT di.*,e.status entryStatus,e.entry_number entryNumber,e.draft_reference draftReference,e.posted_at postedAt,e.reversed_by_id reversedById FROM accounting_depreciation_installments di LEFT JOIN accounting_entries e ON e.id=di.accounting_entry_id WHERE di.schedule_id=? ORDER BY di.sequence_number`,[header.id]);
 const[eventRows]=await pool.execute<RowDataPacket[]>("SELECT event_type,event_date,amount FROM accounting_fixed_asset_events WHERE fixed_asset_id=? AND state='POSTED' ORDER BY event_date,id",[assetId]);
 const impairment=eventRows.reduce((sum,row)=>sum+(row.event_type==='IMPAIRMENT'?cents(row.amount):row.event_type==='IMPAIRMENT_REVERSAL'?-cents(row.amount):0n),0n);
 const disposalDate=eventRows.find(row=>row.event_type==='SALE'||row.event_type==='SCRAP')?.event_date;
 let actual=0n;const installments=rows.map(row=>{const counted=row.entryStatus==='POSTED'?cents(row.planned_amount):0n;actual+=counted;const due=String(row.due_date).slice(0,10),stopped=disposalDate&&due>String(disposalDate).slice(0,10),impairedAtDue=eventRows.reduce((sum,event)=>String(event.event_date).slice(0,10)>due?sum:sum+(event.event_type==='IMPAIRMENT'?cents(event.amount):event.event_type==='IMPAIRMENT_REVERSAL'?-cents(event.amount):0n),0n);return{...row,status:row.entryStatus==='POSTED'?'COMPTABILISÉE':row.entryStatus==='REVERSED'?'CONTREPASSÉE':row.entryStatus==='DRAFT'||row.entryStatus==='VALIDATED'?'EN_PRÉPARATION':row.entryStatus==='CANCELLED'?'ABANDONNÉE':stopped?'ARRÊTÉE':'PRÉVISIONNELLE',actualCumulative:money(actual),actualNetBookValue:money(cents(header.acquisition_value)-actual-impairedAtDue)}});
 const[history]=await pool.execute<RowDataPacket[]>("SELECT action,entity_type entityType,entity_id entityId,created_at createdAt,user_id userId,new_values newValues FROM audit_logs WHERE module='accounting' AND agency_id=? AND ((entity_type='accounting_depreciation_schedule' AND entity_id=?) OR (entity_type='accounting_depreciation_installment' AND entity_id IN (SELECT CAST(id AS CHAR) FROM accounting_depreciation_installments WHERE schedule_id=?)) OR (entity_type='accounting_entry' AND entity_id IN (SELECT CAST(accounting_entry_id AS CHAR) FROM accounting_depreciation_installments WHERE schedule_id=? AND accounting_entry_id IS NOT NULL))) ORDER BY id",[agencyId,header.id,header.id,header.id]);
 return{assetId,schedule:header,installments,plannedCumulative:String(header.depreciable_base),actualCumulative:money(actual),impairmentBalance:money(impairment),actualNetBookValue:money(cents(header.acquisition_value)-actual-impairment),disposalDate:disposalDate??null,history};
}
export async function prepareInstallment(r:Request,installmentIdRaw:string,body:any){
 const agencyId=await agency(r,'accounting.entry.create'),installmentId=numericId(installmentIdRaw),journalId=numericId(body?.journalId),periodId=numericId(body?.periodId);
 return transactionWithDeadlockRetry(async c=>{
  const[rows]=await c.execute<RowDataPacket[]>(`SELECT di.*,ds.agency_id,ds.fixed_asset_id,fa.asset_code,fa.description,fa.expense_account_id,fa.depreciation_account_id FROM accounting_depreciation_installments di JOIN accounting_depreciation_schedules ds ON ds.id=di.schedule_id JOIN accounting_fixed_assets fa ON fa.id=ds.fixed_asset_id WHERE di.id=? AND ds.agency_id=? FOR UPDATE`,[installmentId,agencyId]);
  const installment=rows[0];if(!installment)throw new HttpError(404,'Échéance introuvable dans cette agence');
  await assertInstallmentAllowed(c,String(installment.fixed_asset_id),String(installment.due_date).slice(0,10));
  if(installment.accounting_entry_id){const[entries]=await c.execute<RowDataPacket[]>('SELECT id,status,entry_number FROM accounting_entries WHERE id=?',[installment.accounting_entry_id]);return{entryId:String(installment.accounting_entry_id),status:String(entries[0]?.status??'INCONNU'),created:false}}
  const amount=String(installment.planned_amount);if(cents(amount)<=0n)throw new HttpError(409,'Dotation nulle non comptabilisable');
  const[periods]=await c.execute<RowDataPacket[]>("SELECT p.id FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE p.id=? AND p.status='OPEN' AND y.status='OPEN' AND ? BETWEEN p.start_date AND p.end_date FOR UPDATE",[periodId,String(installment.due_date).slice(0,10)]);
  if(!periods[0])throw new HttpError(409,'La période et l’exercice doivent être ouverts à la date de l’échéance');
  const entry=await saveInTransaction(c,r,null,{agencyId,journalId,periodId,accountingDate:String(installment.due_date).slice(0,10),reference:`AMO-${installment.asset_code}-${installment.sequence_number}`,label:`Dotation aux amortissements — ${installment.description}`,currencyCode:'XAF',lines:[{accountId:String(installment.expense_account_id),label:'Dotation aux amortissements',debit:amount,credit:'0.00'},{accountId:String(installment.depreciation_account_id),label:'Amortissement de l’immobilisation',debit:'0.00',credit:amount}]});
  await c.execute("UPDATE accounting_entries SET source_type='DEPRECIATION',source_id=?,source_key=? WHERE id=?",[installmentId,`DEPRECIATION_INSTALLMENT:${installmentId}`,entry.id]);
  await c.execute('UPDATE accounting_depreciation_installments SET accounting_entry_id=?,prepared_by=?,prepared_at=NOW() WHERE id=?',[entry.id,r.user!.sub,installmentId]);
  await audit(c,r,'accounting_depreciation_installment',installmentId,agencyId,'PREPARE',{assetId:installment.fixed_asset_id,entryId:entry.id,amount});
  return{entryId:entry.id,status:'DRAFT',created:true};
 });
}
