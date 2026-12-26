import type { Request } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { query, transactionWithDeadlockRetry } from '../../config/database.js';
import { HttpError } from '../../shared/http-error.js';
import { writeAudit } from '../activity/audit-writer.js';
import { cents } from './accounting-entry.service.js';

const id=(value:unknown)=>{const text=String(value??'');if(!/^\d+$/.test(text))throw new HttpError(400,'Identifiant invalide');return text};
const label=(value:unknown,max:number)=>{const text=String(value??'').trim();if(!text||text.length>max)throw new HttpError(400,'Libellé invalide');return text};
const agency=(r:Request)=>id(r.agencyRbac?.activeAgencyId);
const money=(value:bigint)=>`${value/100n}.${String(value%100n).padStart(2,'0')}`;

export async function listAxes(r:Request){
 const agencyId=agency(r);
 return query<RowDataPacket[]>(`SELECT a.id,a.code,a.label,a.is_active isActive,v.id valueId,v.code valueCode,v.label valueLabel,v.is_active valueActive
 FROM accounting_analytic_axes a LEFT JOIN accounting_analytic_values v ON v.axis_id=a.id
 WHERE a.agency_id=? ORDER BY a.code,v.code`,[agencyId]);
}
export async function createAxis(r:Request,body:any){
 const agencyId=agency(r),code=label(body?.code,40).toUpperCase(),name=label(body?.label,160);
 return transactionWithDeadlockRetry(async c=>{
  const[result]=await c.execute<any>('INSERT INTO accounting_analytic_axes(agency_id,code,label,created_by) VALUES(?,?,?,?)',[agencyId,code,name,r.user!.sub]);
  const axisId=String(result.insertId);
  await writeAudit(c,r,{module:'accounting',entityType:'accounting_analytic_axis',entityId:axisId,action:'CREATE',newValues:{code,label:name},context:{mode:'EXPLICIT',agencyId}});
  return{id:axisId,code,label:name};
 });
}
export async function createValue(r:Request,axisRaw:unknown,body:any){
 const agencyId=agency(r),axisId=id(axisRaw),code=label(body?.code,40).toUpperCase(),name=label(body?.label,160);
 return transactionWithDeadlockRetry(async c=>{
  const[axes]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_analytic_axes WHERE id=? AND agency_id=? AND is_active=TRUE FOR UPDATE',[axisId,agencyId]);
  if(!axes[0])throw new HttpError(404,'Axe analytique actif introuvable');
  const[result]=await c.execute<any>('INSERT INTO accounting_analytic_values(axis_id,code,label) VALUES(?,?,?)',[axisId,code,name]);
  const valueId=String(result.insertId);
  await writeAudit(c,r,{module:'accounting',entityType:'accounting_analytic_value',entityId:valueId,action:'CREATE',newValues:{axisId,code,label:name},context:{mode:'EXPLICIT',agencyId}});
  return{id:valueId,axisId,code,label:name};
 });
}
export async function setAllocation(r:Request,body:any){
 const agencyId=agency(r),lineId=id(body?.lineId),valueId=id(body?.valueId),value=cents(body?.amount);
 if(value<=0n)throw new HttpError(422,'Montant analytique positif requis');
 return transactionWithDeadlockRetry(async c=>{
  const[lines]=await c.execute<RowDataPacket[]>(`SELECT l.id,l.debit,l.credit,e.agency_id,e.status,e.source_type,a.account_class
   FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts a ON a.id=l.account_id WHERE l.id=? FOR UPDATE`,[lineId]);
  const line=lines[0];
  if(!line)throw new HttpError(404,'Ligne comptable introuvable');
  if(String(line.agency_id)!==agencyId)throw new HttpError(403,'Affectation hors agence interdite');
  if(line.status!=='POSTED'||line.source_type==='REVERSAL'||![6,7,8].includes(Number(line.account_class)))throw new HttpError(409,'Seules les charges et produits comptabilisés peuvent être affectés');
  const[values]=await c.execute<RowDataPacket[]>(`SELECT v.id,v.axis_id FROM accounting_analytic_values v JOIN accounting_analytic_axes a ON a.id=v.axis_id
   WHERE v.id=? AND v.is_active=TRUE AND a.is_active=TRUE AND a.agency_id=? FOR UPDATE`,[valueId,agencyId]);
  const analytic=values[0];if(!analytic)throw new HttpError(404,'Valeur analytique active introuvable');
  const[existing]=await c.execute<RowDataPacket[]>(`SELECT al.amount FROM accounting_analytic_allocations al JOIN accounting_analytic_values v ON v.id=al.value_id
   WHERE al.line_id=? AND v.axis_id=? FOR UPDATE`,[lineId,analytic.axis_id]);
  const used=existing.reduce((sum,x)=>sum+cents(x.amount),0n);
  const[prior]=await c.execute<RowDataPacket[]>('SELECT amount FROM accounting_analytic_allocations WHERE line_id=? AND value_id=? FOR UPDATE',[lineId,valueId]);
  const before=prior[0]?cents(prior[0].amount):0n;
  const gross=cents(line.debit)+cents(line.credit);
  if(used-before+value>gross)throw new HttpError(409,'Affectation supérieure au montant de la ligne pour cet axe');
  await c.execute(`INSERT INTO accounting_analytic_allocations(line_id,value_id,amount,created_by) VALUES(?,?,?,?)
   ON DUPLICATE KEY UPDATE amount=VALUES(amount)`,[lineId,valueId,money(value),r.user!.sub]);
  const [allocated]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_analytic_allocations WHERE line_id=? AND value_id=?',[lineId,valueId]);
  await writeAudit(c,r,{module:'accounting',entityType:'accounting_analytic_allocation',entityId:String(allocated[0]!.id),action:'ALLOCATE',oldValues:{amount:money(before)},newValues:{amount:money(value)},context:{mode:'EXPLICIT',agencyId}});
  return{lineId,valueId,amount:money(value)};
 });
}
export async function analytics(r:Request){
 const agencyId=agency(r),axisId=r.query.axisId?id(r.query.axisId):null;
 return query<RowDataPacket[]>(`SELECT a.id axisId,a.code axisCode,a.label axisLabel,v.id valueId,v.code valueCode,v.label valueLabel,
  l.account_id accountId,ac.number accountNumber,ac.label accountLabel,e.currency_code currencyCode,
  CAST(SUM(CASE WHEN l.debit>0 THEN al.amount ELSE -al.amount END) AS CHAR) netAmount
 FROM accounting_analytic_allocations al JOIN accounting_analytic_values v ON v.id=al.value_id
 JOIN accounting_analytic_axes a ON a.id=v.axis_id JOIN accounting_entry_lines l ON l.id=al.line_id
 JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts ac ON ac.id=l.account_id
 WHERE a.agency_id=? AND e.agency_id=? AND e.status='POSTED' AND e.source_type<>'REVERSAL' AND (? IS NULL OR a.id=?)
 GROUP BY a.id,v.id,l.account_id,e.currency_code ORDER BY a.code,v.code,ac.number`,[agencyId,agencyId,axisId,axisId]);
}
