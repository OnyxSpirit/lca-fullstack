import type {Request} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import {query,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {assertAgencyPermission} from '../rbac/agency-authorization.js';
import {writeAudit} from '../activity/audit-writer.js';

const id=(value:unknown)=>{const text=String(value??'');if(!/^[1-9]\d*$/.test(text))throw new HttpError(400,'Identifiant invalide');return text};
const quantity=(value:unknown)=>{const number=Number(value);if(!Number.isFinite(number)||number<0||Math.round(number*1000)!==number*1000)throw new HttpError(422,'Quantité inventoriée invalide');return number};
const day=(value:unknown)=>{const text=String(value??''),stamp=Date.parse(`${text}T00:00:00Z`);if(!/^\d{4}-\d{2}-\d{2}$/.test(text)||!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==text)throw new HttpError(422,'Date d’inventaire invalide');return text};
async function agency(r:Request,permission:string){const scope=await assertAgencyPermission(r,permission);if(scope!=='AGENCY')throw new HttpError(403,'Permission AGENCY patrimoniale requise');return String(r.agencyRbac!.activeAgencyId)}

export async function recordAssetInventory(r:Request,assetRaw:unknown,body:any){
 const agencyId=await agency(r,'accounting.entry.create'),assetId=id(assetRaw),date=day(body?.inventoryDate),counted=quantity(body?.countedQuantity);
 const reference=String(body?.reference??'').trim(),location=String(body?.location??'').trim(),condition=String(body?.conditionCode??'').trim(),notes=String(body?.notes??'').trim();
 if(!reference||reference.length>120||!location||location.length>255||!['GOOD','DAMAGED','MISSING'].includes(condition)||notes.length>1000)throw new HttpError(422,'Constat patrimonial incomplet');
 return transactionWithDeadlockRetry(async c=>{
  const[assets]=await c.execute<RowDataPacket[]>('SELECT id,quantity,asset_code FROM accounting_fixed_assets WHERE id=? AND agency_id=? FOR UPDATE',[assetId,agencyId]),asset=assets[0];
  if(!asset)throw new HttpError(404,'Immobilisation introuvable dans cette agence');
  const[exit]=await c.execute<RowDataPacket[]>("SELECT event_date FROM accounting_fixed_asset_events WHERE fixed_asset_id=? AND state='POSTED' AND event_type IN('SALE','SCRAP') LIMIT 1",[assetId]);
  if(exit[0]&&date>=String(exit[0].event_date).slice(0,10))throw new HttpError(409,'Un bien sorti ne peut plus être inventorié');
  const[assigned]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(quantity-returned_quantity),0) total FROM internal_stock_assignments WHERE fixed_asset_id=?',[assetId]);
  const expected=Number(asset.quantity),assignedQuantity=Number(assigned[0]?.total??0);
  if(assignedQuantity>expected)throw new HttpError(409,'Les affectations dépassent la quantité comptable de l’actif');
  const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_fixed_asset_inventories WHERE fixed_asset_id=? AND reference=? FOR UPDATE',[assetId,reference]);
  if(existing[0])throw new HttpError(409,'Cette référence d’inventaire a déjà été enregistrée pour cet actif');
  const[result]=await c.execute<any>('INSERT INTO accounting_fixed_asset_inventories(fixed_asset_id,agency_id,inventory_date,reference,expected_quantity,assigned_quantity,counted_quantity,location,condition_code,notes,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[assetId,agencyId,date,reference,expected.toFixed(3),assignedQuantity.toFixed(3),counted.toFixed(3),location,condition,notes||null,r.user!.sub]);
  const inventoryId=String(result.insertId),difference=counted-expected;
  await writeAudit(c,r,{module:'accounting',entityType:'accounting_fixed_asset_inventory',entityId:inventoryId,action:'CREATE',newValues:{assetId,assetCode:asset.asset_code,reference,expected,assignedQuantity,counted,difference,location,condition},context:{mode:'EXPLICIT',agencyId}});
  return{id:inventoryId,assetId,expectedQuantity:expected,assignedQuantity,countedQuantity:counted,difference,location,conditionCode:condition,status:Math.abs(difference)<0.0005?'MATCHED':'DISCREPANCY'};
 });
}

export async function assetInventories(r:Request,assetRaw:unknown){
 const agencyId=await agency(r,'accounting.entry.view'),assetId=id(assetRaw);
 const[asset]=await query<RowDataPacket[]>('SELECT id FROM accounting_fixed_assets WHERE id=? AND agency_id=?',[assetId,agencyId]);
 if(!asset)throw new HttpError(404,'Immobilisation introuvable dans cette agence');
 const rows=await query<RowDataPacket[]>('SELECT id,inventory_date inventoryDate,reference,expected_quantity expectedQuantity,assigned_quantity assignedQuantity,counted_quantity countedQuantity,location,condition_code conditionCode,notes,recorded_at recordedAt FROM accounting_fixed_asset_inventories WHERE fixed_asset_id=? AND agency_id=? ORDER BY inventory_date DESC,id DESC',[assetId,agencyId]);
 return rows.map(row=>({...row,id:String(row.id),expectedQuantity:Number(row.expectedQuantity),assignedQuantity:Number(row.assignedQuantity),countedQuantity:Number(row.countedQuantity),difference:Number(row.countedQuantity)-Number(row.expectedQuantity)}));
}
