import type {Request} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import {query,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {assertAgencyPermission} from '../rbac/agency-authorization.js';
import {writeAudit} from '../activity/audit-writer.js';

const id=(value:unknown)=>{const text=String(value??'');if(!/^[1-9]\d*$/.test(text))throw new HttpError(422,'Identifiant invalide');return text};
async function agency(r:Request,permission:'accounting.entry.create'|'accounting.entry.view'){
 if(await assertAgencyPermission(r,permission)!=='AGENCY')throw new HttpError(403,'Permission AGENCY requise pour le registre patrimonial');
 return String(r.agencyRbac!.activeAgencyId);
}
export async function listAssetUnits(r:Request,assetRaw:unknown){
 const agencyId=await agency(r,'accounting.entry.view'),assetId=id(assetRaw);
 const[asset]=await query<RowDataPacket[]>('SELECT id FROM accounting_fixed_assets WHERE id=? AND agency_id=?',[assetId,agencyId]);
 if(!asset)throw new HttpError(404,'Immobilisation introuvable dans cette agence');
 const rows=await query<RowDataPacket[]>(`SELECT u.id,u.unit_code unitCode,u.serial_number serialNumber,u.registered_at registeredAt,
 EXISTS(SELECT 1 FROM accounting_fixed_asset_events ev WHERE ev.fixed_asset_id=u.fixed_asset_id AND ev.state='POSTED' AND ev.event_type IN('SALE','SCRAP')) disposed,
 s.id assignmentId,s.employee_profile_id employeeId,s.assigned_at assignedAt
 FROM accounting_fixed_asset_units u LEFT JOIN internal_stock_assignments s ON s.active_fixed_asset_unit_id=u.id
 WHERE u.fixed_asset_id=? AND u.agency_id=? ORDER BY u.unit_code`,[assetId,agencyId]);
 return rows.map(row=>({...row,id:String(row.id),disposed:Boolean(row.disposed),assignmentId:row.assignmentId==null?null:String(row.assignmentId),employeeId:row.employeeId==null?null:String(row.employeeId)}));
}
export async function registerAssetUnit(r:Request,assetRaw:unknown,body:any){
 const agencyId=await agency(r,'accounting.entry.create'),assetId=id(assetRaw),unitCode=String(body?.unitCode??'').trim().toUpperCase(),serial=String(body?.serialNumber??'').trim();
 if(!/^[A-Z0-9][A-Z0-9_-]{1,79}$/.test(unitCode)||serial.length>120)throw new HttpError(422,'Identité du bien invalide');
 return transactionWithDeadlockRetry(async c=>{
  const[assets]=await c.execute<RowDataPacket[]>('SELECT id,quantity FROM accounting_fixed_assets WHERE id=? AND agency_id=? FOR UPDATE',[assetId,agencyId]),asset=assets[0];
  if(!asset)throw new HttpError(404,'Immobilisation introuvable dans cette agence');
  if(!Number.isInteger(Number(asset.quantity)))throw new HttpError(409,'Une identité unitaire exige une quantité entière');
  const[exits]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_fixed_asset_events WHERE fixed_asset_id=? AND (state='PREPARED' OR (state='POSTED' AND event_type IN('SALE','SCRAP'))) LIMIT 1 FOR UPDATE",[assetId]);
  if(exits[0])throw new HttpError(409,'Immobilisation sortie ou en cours de sortie');
  const[count]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM accounting_fixed_asset_units WHERE fixed_asset_id=?',[assetId]);
  const[unidentified]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(quantity-returned_quantity),0) total FROM internal_stock_assignments WHERE fixed_asset_id=? AND fixed_asset_unit_id IS NULL',[assetId]);
  if(Number(count[0]?.total??0)+Number(unidentified[0]?.total??0)>=Number(asset.quantity))throw new HttpError(409,'Aucune unité libre ne peut être identifiée tant que les affectations historiques non individualisées restent actives');
  let result:any;try{[result]=await c.execute<any>('INSERT INTO accounting_fixed_asset_units(fixed_asset_id,agency_id,unit_code,serial_number,registered_by) VALUES(?,?,?,?,?)',[assetId,agencyId,unitCode,serial||null,r.user!.sub])}catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Code unitaire déjà utilisé');throw error}
  const unitId=String(result.insertId);
  await writeAudit(c,r,{module:'accounting',entityType:'accounting_fixed_asset_unit',entityId:unitId,action:'REGISTER',newValues:{assetId,unitCode,serialNumber:serial||null},context:{mode:'EXPLICIT',agencyId}});
  return{id:unitId,assetId,unitCode};
 });
}
