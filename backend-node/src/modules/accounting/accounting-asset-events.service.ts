import type {Request} from 'express';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {query,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {assertAgencyPermission} from '../rbac/agency-authorization.js';
import {writeAudit} from '../activity/audit-writer.js';
import {cents,saveInTransaction} from './accounting-entry.service.js';

type Kind='IMPAIRMENT'|'IMPAIRMENT_REVERSAL'|'SALE'|'SCRAP';
const id=(value:unknown)=>{const text=String(value??'');if(!/^[1-9]\d*$/.test(text))throw new HttpError(422,'Identifiant invalide');return text};
const date=(value:unknown)=>{const text=String(value??''),stamp=Date.parse(`${text}T00:00:00Z`);if(!/^\d{4}-\d\d-\d\d$/.test(text)||!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==text)throw new HttpError(422,'Date patrimoniale invalide');return text};
const cash=(value:bigint)=>`${value<0n?'-':''}${(value<0n?-value:value)/100n}.${String((value<0n?-value:value)%100n).padStart(2,'0')}`;
const text=(value:unknown,max:number)=>{const result=String(value??'').trim();if(!result||result.length>max)throw new HttpError(422,'Référence ou justification invalide');return result};
async function agency(r:Request,permission:'accounting.entry.create'|'accounting.entry.view'){
 if(await assertAgencyPermission(r,permission)!=='AGENCY')throw new HttpError(403,'Permission patrimoniale AGENCY requise');
 return String(r.agencyRbac!.activeAgencyId);
}
const audit=(c:PoolConnection,r:Request,eventId:string,agencyId:string,action:string,values:unknown)=>writeAudit(c,r,{module:'accounting',entityType:'accounting_fixed_asset_event',entityId:eventId,action,newValues:values,context:{mode:'EXPLICIT',agencyId}});
async function snapshot(c:PoolConnection,assetId:string,agencyId:string){
 const[assets]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_fixed_assets WHERE id=? AND agency_id=? FOR UPDATE',[assetId,agencyId]);
 const asset=assets[0];if(!asset)throw new HttpError(404,'Immobilisation introuvable dans cette agence');
 const[depreciation]=await c.execute<RowDataPacket[]>(`SELECT COALESCE(SUM(CASE WHEN e.status='POSTED' THEN di.planned_amount ELSE 0 END),0) total,
 MAX(CASE WHEN e.status='POSTED' THEN di.due_date END) last_date,
 SUM(CASE WHEN e.status IN('DRAFT','VALIDATED') THEN 1 ELSE 0 END) pending
 FROM accounting_depreciation_installments di JOIN accounting_depreciation_schedules ds ON ds.id=di.schedule_id LEFT JOIN accounting_entries e ON e.id=di.accounting_entry_id WHERE ds.fixed_asset_id=?`,[assetId]);
 const[events]=await c.execute<RowDataPacket[]>(`SELECT ev.*,e.status entry_status FROM accounting_fixed_asset_events ev JOIN accounting_entries e ON e.id=ev.entry_id WHERE ev.fixed_asset_id=? ORDER BY ev.id FOR UPDATE`,[assetId]);
 let impaired=0n,disposed=false,pending=false;
 for(const event of events){if(event.state==='PREPARED'&&['DRAFT','VALIDATED'].includes(event.entry_status))pending=true;
  if(event.state==='POSTED'&&event.entry_status==='POSTED'){
   if(event.event_type==='IMPAIRMENT')impaired+=cents(event.amount);
   if(event.event_type==='IMPAIRMENT_REVERSAL')impaired-=cents(event.amount);
   if(event.event_type==='SALE'||event.event_type==='SCRAP')disposed=true;
  }}
 const gross=cents(asset.acquisition_value),amortized=cents(depreciation[0]?.total??0),net=gross-amortized-impaired;
 if(impaired<0n||net<0n)throw new HttpError(409,'Valeur comptable patrimoniale incohérente');
 return{asset,gross,amortized,impaired,net,disposed,pending,pendingDepreciation:Number(depreciation[0]?.pending??0),lastDepreciation:depreciation[0]?.last_date?String(depreciation[0].last_date).slice(0,10):null};
}
async function account(c:PoolConnection,raw:unknown,klass:number[]){
 const accountId=id(raw),[rows]=await c.execute<RowDataPacket[]>('SELECT id,account_class,is_active,is_postable FROM accounting_accounts WHERE id=? FOR UPDATE',[accountId]);
 if(!rows[0]?.is_active||!rows[0]?.is_postable||!klass.includes(Number(rows[0].account_class)))throw new HttpError(409,'Compte de contrepartie inactif ou de classe incompatible');
 return accountId;
}
export async function assetState(r:Request,assetRaw:unknown){
 const agencyId=await agency(r,'accounting.entry.view'),assetId=id(assetRaw);
 return transactionWithDeadlockRetry(async c=>{
  const state=await snapshot(c,assetId,agencyId);
  const[events]=await c.execute<RowDataPacket[]>(`SELECT ev.*,e.status entry_status,e.entry_number FROM accounting_fixed_asset_events ev JOIN accounting_entries e ON e.id=ev.entry_id WHERE ev.fixed_asset_id=? ORDER BY ev.event_date,ev.id`,[assetId]);
  return{assetId,active:!state.disposed,grossValue:cash(state.gross),accumulatedDepreciation:cash(state.amortized),impairmentBalance:cash(state.impaired),netBookValue:cash(state.net),events};
 });
}
export async function prepareAssetEvent(r:Request,assetRaw:unknown,body:any){
 const agencyId=await agency(r,'accounting.entry.create'),assetId=id(assetRaw),kind=String(body?.type) as Kind;
 if(!['IMPAIRMENT','IMPAIRMENT_REVERSAL','SALE','SCRAP'].includes(kind))throw new HttpError(422,'Type d’événement patrimonial invalide');
 const eventDate=date(body?.date),reference=text(body?.reference,80),reason=text(body?.reason,500);
 const journalId=id(body?.journalId),periodId=id(body?.periodId);
 const amount=kind==='IMPAIRMENT'||kind==='IMPAIRMENT_REVERSAL'?cents(body?.amount):0n;
 const proceeds=kind==='SALE'?cents(body?.proceeds):0n;
 if((kind==='IMPAIRMENT'||kind==='IMPAIRMENT_REVERSAL')&&amount<=0n||kind==='SALE'&&proceeds<=0n)throw new HttpError(422,'Montant patrimonial invalide');
 return transactionWithDeadlockRetry(async c=>{
  const state=await snapshot(c,assetId,agencyId);
  if(state.disposed||state.pending)throw new HttpError(409,'Immobilisation sortie ou événement patrimonial en cours');
  if(state.pendingDepreciation)throw new HttpError(409,'Finaliser ou abandonner les dotations préparées avant cet événement');
  if(state.lastDepreciation&&eventDate<state.lastDepreciation)throw new HttpError(409,'Événement antérieur à une dotation déjà comptabilisée');
  const[late]=await c.execute<RowDataPacket[]>("SELECT COUNT(*) total FROM accounting_depreciation_installments di JOIN accounting_depreciation_schedules ds ON ds.id=di.schedule_id LEFT JOIN accounting_entries e ON e.id=di.accounting_entry_id WHERE ds.fixed_asset_id=? AND di.due_date<=? AND (e.id IS NULL OR e.status<>'POSTED')",[assetId,eventDate]);
  if(Number(late[0]?.total??0)>0)throw new HttpError(409,'Comptabiliser les dotations échues avant cet événement patrimonial');
  if(kind==='IMPAIRMENT'&&amount>state.net||kind==='IMPAIRMENT_REVERSAL'&&amount>state.impaired)throw new HttpError(409,'Montant supérieur à la valeur disponible');
  const disposal=kind==='SALE'||kind==='SCRAP';
  if(disposal){const[assigned]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(quantity-returned_quantity),0) outstanding FROM internal_stock_assignments WHERE fixed_asset_id=?',[assetId]);if(Number(assigned[0]?.outstanding??0)>0)throw new HttpError(409,'Restituer les biens encore affectés avant la sortie');}
  const lines:{accountId:string;label:string;debit:string;credit:string}[]=[];
  const line=(accountId:string,label:string,debit:bigint,credit:bigint)=>{if(debit||credit)lines.push({accountId,label,debit:cash(debit),credit:cash(credit)})};
  if(kind==='IMPAIRMENT'||kind==='IMPAIRMENT_REVERSAL'){
   const allowance=await account(c,body?.allowanceAccountId,[2]),counter=await account(c,body?.counterAccountId,kind==='IMPAIRMENT'?[6]:[7]);
   if(kind==='IMPAIRMENT'){line(counter,'Dotation à la dépréciation',amount,0n);line(allowance,'Dépréciation de l’immobilisation',0n,amount)}
   else{line(allowance,'Reprise de dépréciation',amount,0n);line(counter,'Produit de reprise',0n,amount)}
  }else{
   const assetAccount=await account(c,state.asset.asset_account_id,[2]);
   const carrying=await account(c,body?.carryingAccountId,[6]);
   line(assetAccount,'Sortie de l’immobilisation',0n,state.gross);
   if(state.amortized)line(await account(c,state.asset.depreciation_account_id,[2]),'Amortissements cumulés sortis',state.amortized,0n);
   if(state.impaired)line(await account(c,body?.allowanceAccountId,[2]),'Dépréciations cumulées sorties',state.impaired,0n);
   line(carrying,'Valeur nette comptable sortie',state.net,0n);
   if(kind==='SALE'){line(await account(c,body?.receivableAccountId,[4,5]),'Créance ou encaissement de cession',proceeds,0n);line(await account(c,body?.proceedsAccountId,[7]),'Produit de cession',0n,proceeds)}
  }
  if(lines.length<2)throw new HttpError(409,'Écriture patrimoniale non équilibrable');
  const entry=await saveInTransaction(c,r,null,{agencyId,journalId,periodId,accountingDate:eventDate,reference,label:`${kind==='SALE'?'Cession':kind==='SCRAP'?'Mise au rebut':kind==='IMPAIRMENT'?'Dépréciation':'Reprise de dépréciation'} — ${state.asset.description}`,currencyCode:'XAF',lines});
  const[result]=await c.execute<any>(`INSERT INTO accounting_fixed_asset_events(fixed_asset_id,agency_id,event_type,event_date,reference,reason,amount,proceeds,gross_value,accumulated_depreciation,impairment_balance,net_book_value,disposal_result,entry_id,disposal_slot,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,[assetId,agencyId,kind,eventDate,reference,reason,cash(amount),cash(proceeds),cash(state.gross),cash(state.amortized),cash(state.impaired),cash(state.net),disposal?cash(proceeds-state.net):null,entry.id,disposal?'EXIT':null,r.user!.sub]);
  const eventId=String(result.insertId);
  await c.execute("UPDATE accounting_entries SET source_type='FIXED_ASSET_EVENT',source_id=?,source_key=? WHERE id=?",[eventId,`FIXED_ASSET_EVENT:${eventId}`,entry.id]);
  await audit(c,r,eventId,agencyId,'PREPARE',{assetId,kind,eventDate,reference,reason,entryId:entry.id,netBookValue:cash(state.net),result:disposal?cash(proceeds-state.net):null});
  return{id:eventId,entryId:entry.id,state:'PREPARED',netBookValue:cash(state.net),result:disposal?cash(proceeds-state.net):null};
 });
}
export async function cancelAssetEvent(r:Request,assetRaw:unknown,eventRaw:unknown,reasonRaw:unknown){
 const agencyId=await agency(r,'accounting.entry.create'),assetId=id(assetRaw),eventId=id(eventRaw),reason=text(reasonRaw,500);
 return transactionWithDeadlockRetry(async c=>{
  const[rows]=await c.execute<RowDataPacket[]>("SELECT ev.*,e.status entry_status FROM accounting_fixed_asset_events ev JOIN accounting_entries e ON e.id=ev.entry_id WHERE ev.id=? AND ev.fixed_asset_id=? AND ev.agency_id=? FOR UPDATE",[eventId,assetId,agencyId]);
  const event=rows[0];if(!event)throw new HttpError(404,'Événement patrimonial introuvable');
  if(event.state==='CANCELLED')return{id:eventId,state:'CANCELLED',changed:false};
  if(event.state!=='PREPARED'||!['DRAFT','VALIDATED'].includes(event.entry_status))throw new HttpError(409,'Seul un événement non comptabilisé peut être abandonné');
  await c.execute("UPDATE accounting_entries SET status='CANCELLED',version=version+1 WHERE id=?",[event.entry_id]);
  await c.execute("UPDATE accounting_fixed_asset_events SET state='CANCELLED',disposal_slot=NULL WHERE id=?",[eventId]);
  await audit(c,r,eventId,agencyId,'CANCEL',{reason,entryId:String(event.entry_id)});
  return{id:eventId,state:'CANCELLED',changed:true};
 });
}
export async function assertInstallmentAllowed(c:PoolConnection,assetId:string,dueDate?:string){
 const[events]=await c.execute<RowDataPacket[]>("SELECT id,event_type,event_date,state FROM accounting_fixed_asset_events WHERE fixed_asset_id=? AND state IN('PREPARED','POSTED') FOR UPDATE",[assetId]);
 if(events.some(event=>event.state==='PREPARED'||event.event_type==='SALE'||event.event_type==='SCRAP'||!dueDate||String(event.event_date).slice(0,10)>=dueDate))throw new HttpError(409,'Une sortie ou un événement patrimonial doit être finalisé avant cette dotation');
}
export async function onAssetEntryPosted(c:PoolConnection,r:Request,entry:RowDataPacket){
 if(entry.source_type==='DEPRECIATION'){
  const[rows]=await c.execute<RowDataPacket[]>('SELECT ds.fixed_asset_id,di.planned_amount,di.due_date FROM accounting_depreciation_installments di JOIN accounting_depreciation_schedules ds ON ds.id=di.schedule_id WHERE di.id=?',[entry.source_id]);
  if(rows[0]){const assetId=String(rows[0].fixed_asset_id);await assertInstallmentAllowed(c,assetId,String(rows[0].due_date).slice(0,10));const state=await snapshot(c,assetId,String(entry.agency_id));if(state.net<cents(rows[0].planned_amount))throw new HttpError(409,'La dotation dépasserait la valeur nette comptable après dépréciation')}
  return;
 }
 if(entry.source_type!=='FIXED_ASSET_EVENT')return;
 const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_fixed_asset_events WHERE id=? AND entry_id=? FOR UPDATE',[entry.source_id,entry.id]),event=rows[0];
 if(!event||event.state!=='PREPARED')throw new HttpError(409,'Événement patrimonial non préparé');
 const state=await snapshot(c,String(event.fixed_asset_id),String(event.agency_id));
 if(state.disposed||state.pendingDepreciation||cents(event.accumulated_depreciation)!==state.amortized||cents(event.impairment_balance)!==state.impaired||cents(event.net_book_value)!==state.net)throw new HttpError(409,'Valeur patrimoniale modifiée depuis la préparation');
 if(event.event_type==='SALE'||event.event_type==='SCRAP'){
  const[items]=await c.execute<RowDataPacket[]>(`SELECT i.id,i.current_quantity FROM internal_stock_items i JOIN internal_stock_movements m ON m.item_id=i.id WHERE m.id=? FOR UPDATE`,[state.asset.acquisition_movement_id]);
  const item=items[0],quantity=Number(state.asset.quantity),before=Number(item?.current_quantity??0),after=before-quantity;
  if(!item||after<0)throw new HttpError(409,'Stock physique insuffisant pour la sortie de l’immobilisation');
  const[assigned]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(quantity-returned_quantity),0) outstanding FROM internal_stock_assignments WHERE fixed_asset_id=?',[event.fixed_asset_id]);
  if(Number(assigned[0]?.outstanding??0)>0)throw new HttpError(409,'Une affectation RH empêche la sortie');
  await c.execute('UPDATE internal_stock_items SET current_quantity=?,updated_by=? WHERE id=?',[after.toFixed(3),r.user!.sub,item.id]);
  const[movement]=await c.execute<any>("INSERT INTO internal_stock_movements(item_id,agency_id,movement_type,quantity,quantity_before,quantity_after,movement_date,reason,reference,performed_by) VALUES(?,?,'exit',?,?,?,?,?,?,?)",[item.id,event.agency_id,quantity,before.toFixed(3),after.toFixed(3),`${String(event.event_date).slice(0,10)} 00:00:00`,event.reason,event.reference,r.user!.sub]);
  await c.execute("UPDATE accounting_fixed_asset_events SET state='POSTED',posted_at=NOW(),stock_movement_id=? WHERE id=?",[movement.insertId,event.id]);
 }else await c.execute("UPDATE accounting_fixed_asset_events SET state='POSTED',posted_at=NOW() WHERE id=?",[event.id]);
 await audit(c,r,String(event.id),String(event.agency_id),'POST',{entryId:String(entry.id),type:event.event_type});
}
export async function onAssetEntryReversed(c:PoolConnection,r:Request,entry:RowDataPacket){
 if(entry.source_type==='DEPRECIATION'){
  const[rows]=await c.execute<RowDataPacket[]>('SELECT ds.fixed_asset_id,di.due_date FROM accounting_depreciation_installments di JOIN accounting_depreciation_schedules ds ON ds.id=di.schedule_id WHERE di.id=?',[entry.source_id]);
  if(rows[0]){const[events]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_fixed_asset_events WHERE fixed_asset_id=? AND state IN('PREPARED','POSTED') AND event_date>=? LIMIT 1 FOR UPDATE",[rows[0].fixed_asset_id,rows[0].due_date]);if(events[0])throw new HttpError(409,'Un événement patrimonial ultérieur empêche la contrepassation de cette dotation')}
  return;
 }
 if(entry.source_type!=='FIXED_ASSET_EVENT')return;
 const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_fixed_asset_events WHERE id=? AND entry_id=? FOR UPDATE',[entry.source_id,entry.id]),event=rows[0];
 if(!event||event.state!=='POSTED')throw new HttpError(409,'Événement patrimonial non comptabilisé');
 const[later]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_fixed_asset_events WHERE fixed_asset_id=? AND id>? AND state IN('PREPARED','POSTED') LIMIT 1 FOR UPDATE",[event.fixed_asset_id,event.id]);
 if(later[0])throw new HttpError(409,'Un événement patrimonial ultérieur empêche cette contrepassation');
 let restorationMovementId:string|null=null;
 if(event.disposal_slot){
  const[movements]=await c.execute<RowDataPacket[]>(`SELECT m.id,m.item_id,m.agency_id,m.movement_type,m.quantity,i.current_quantity FROM internal_stock_movements m JOIN internal_stock_items i ON i.id=m.item_id WHERE m.id=? FOR UPDATE`,[event.stock_movement_id]);
  const movement=movements[0];if(!movement||movement.movement_type!=='exit'||String(movement.agency_id)!==String(event.agency_id))throw new HttpError(409,'Sortie de stock patrimoniale introuvable');
  const before=Number(movement.current_quantity),after=before+Number(movement.quantity);
  await c.execute('UPDATE internal_stock_items SET current_quantity=?,updated_by=? WHERE id=?',[after.toFixed(3),r.user!.sub,movement.item_id]);
  const[restored]=await c.execute<any>("INSERT INTO internal_stock_movements(item_id,agency_id,movement_type,quantity,quantity_before,quantity_after,movement_date,reason,reference,performed_by) VALUES(?,?,'entry',?,?,?,?,?,?,?)",[movement.item_id,event.agency_id,movement.quantity,before.toFixed(3),after.toFixed(3),new Date().toISOString().slice(0,10)+' 00:00:00','Contrepassation de sortie patrimoniale',`CP-${event.reference}`.slice(0,100),r.user!.sub]);
  restorationMovementId=String(restored.insertId);
 }
 await c.execute("UPDATE accounting_fixed_asset_events SET state='REVERSED',disposal_slot=NULL,reversed_at=NOW() WHERE id=?",[event.id]);
 await audit(c,r,String(event.id),String(event.agency_id),'REVERSE',{entryId:String(entry.id),type:event.event_type,restorationMovementId});
}
