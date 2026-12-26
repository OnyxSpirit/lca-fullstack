import type {Request} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import {query,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {writeAudit} from '../activity/audit-writer.js';
import {saveInTransaction,reverse} from './accounting-entry.service.js';

const id=(value:unknown)=>{const text=String(value??'');if(!/^\d+$/.test(text))throw new HttpError(400,'Identifiant invalide');return text};
const date=(value:unknown)=>{const text=String(value??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(text)||Number.isNaN(Date.parse(`${text}T00:00:00Z`)))throw new HttpError(400,'Date invalide');return text};
const agency=(r:Request)=>id(r.agencyRbac?.activeAgencyId);
const kinds=['PREPAID_EXPENSE','DEFERRED_REVENUE','ACCRUED_EXPENSE','ACCRUED_REVENUE'];

export async function createRegularization(r:Request,body:any){
 const agencyId=agency(r),kind=String(body?.kind??''),serviceStart=date(body?.serviceStart),serviceEnd=date(body?.serviceEnd),plannedReversalDate=date(body?.plannedReversalDate),explanation=String(body?.explanation??'').trim();
 if(!kinds.includes(kind))throw new HttpError(400,'Type de régularisation invalide');
 if(serviceStart>serviceEnd||plannedReversalDate<serviceStart)throw new HttpError(422,'Dates de régularisation incohérentes');
 if(!explanation||explanation.length>500)throw new HttpError(400,'Justification obligatoire');
 if(String(body?.agencyId??'')!==agencyId)throw new HttpError(403,'Agence de régularisation invalide');
 return transactionWithDeadlockRetry(async c=>{
  const entry=await saveInTransaction(c,r,null,body);
  const[result]=await c.execute<any>(`INSERT INTO accounting_regularizations(agency_id,entry_id,kind,service_start,service_end,planned_reversal_date,explanation,created_by)
   VALUES(?,?,?,?,?,?,?,?)`,[agencyId,entry.id,kind,serviceStart,serviceEnd,plannedReversalDate,explanation,r.user!.sub]);
  const regularizationId=String(result.insertId);
  await writeAudit(c,r,{module:'accounting',entityType:'accounting_regularization',entityId:regularizationId,action:'CREATE',newValues:{entryId:entry.id,kind,plannedReversalDate,explanation},context:{mode:'EXPLICIT',agencyId}});
  return{id:regularizationId,entryId:entry.id,status:'DRAFT'};
 });
}
export async function listRegularizations(r:Request){
 const agencyId=agency(r);
 return query<RowDataPacket[]>(`SELECT reg.id,reg.kind,reg.service_start serviceStart,reg.service_end serviceEnd,reg.planned_reversal_date plannedReversalDate,
 reg.explanation,reg.entry_id entryId,e.entry_number entryNumber,e.status,e.accounting_date accountingDate,
 rev.id reversalId,rev.entry_number reversalNumber,rev.accounting_date reversalDate
 FROM accounting_regularizations reg JOIN accounting_entries e ON e.id=reg.entry_id
 LEFT JOIN accounting_entries rev ON rev.reversal_of_id=e.id
 WHERE reg.agency_id=? AND e.agency_id=? ORDER BY reg.id DESC LIMIT 500`,[agencyId,agencyId]);
}
export async function reverseRegularization(r:Request,raw:unknown,body:any){
 const agencyId=agency(r),regularizationId=id(raw),rows=await query<RowDataPacket[]>(`SELECT reg.entry_id entryId,reg.planned_reversal_date plannedDate,e.status
 FROM accounting_regularizations reg JOIN accounting_entries e ON e.id=reg.entry_id
 WHERE reg.id=? AND reg.agency_id=? AND e.agency_id=?`,[regularizationId,agencyId,agencyId]);
 const row=rows[0];if(!row)throw new HttpError(404,'Régularisation introuvable');
 const accountingDate=date(body?.accountingDate);
 const planned=row.plannedDate instanceof Date?row.plannedDate.toISOString().slice(0,10):String(row.plannedDate).slice(0,10);
 if(accountingDate<planned)throw new HttpError(422,'La contrepassation précède la date prévue');
 const result=await reverse(r,String(row.entryId),{accountingDate,reason:body?.reason});
 return{regularizationId,...result};
}
