import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';
import {calculateTaxLine,aggregateTaxLines} from '../../shared/tax-calculation.js';
import {allocateIssuedAutomotiveLine} from './commercial-source-allocation.js';
import {assertVehicleMargin,assertVehicleMinimumPrice,vehicleCostHt} from '../../shared/vehicle-margin.js';
import {withCurrentAgencyBusinessAuthorizationRetry,assertAgencyBusinessPermission,assertAgencyBusinessPermissionInContext} from '../rbac/agency-authorization.js';
import {getEffectiveBusinessSettings} from '../settings/setting-resolver.js';
import {createSnapshot} from './vehicle-warranty.service.js';
import {validateMultiCreateSale,validateWarrantySelection} from './sale.domain.js';
import {writeAudit} from '../activity/audit-writer.js';
import {requiredHistoricalBusinessPdf} from '../documents/business-document.service.js';
import {ensureCustomer} from '../quotations/quotation.service.js';
import {emitToAgency} from '../../realtime/socket.js';
import{assertNoInternalLcaImmobilization}from'../workshop/internal-lca-vehicle.js';

/** The existing reservation moment is preserved: each selected physical VIN is
 * locked and reserved in the same transaction as the commercial sale. */
export async function createMultiSale(body:unknown,request:Request){
 const input=validateMultiCreateSale(body),agencyId=request.agencyRbac?.activeAgencyId;
 if(!agencyId||input.agencyId&&input.agencyId!==agencyId)throw new HttpError(403,'Agence hors périmètre');
 if(input.depositAmount>0)throw new HttpError(409,'L’acompte doit être enregistré sur la facture');
 if(input.quotationId&&input.sourceProformaId)throw new HttpError(400,'Choisissez un seul document commercial source');
 if(input.quotationId){await assertAgencyBusinessPermission(request,'quotations.convert');await requiredHistoricalBusinessPdf(`quotation:${input.quotationId}:issued:v2`,`quotation:${input.quotationId}:issued:`)}
 if(!input.customerId)await assertAgencyBusinessPermission(request,'customers.create');
 if(input.items.some(item=>item.discount>0)&&!input.sourceProformaId&&!input.quotationId)await assertAgencyBusinessPermission(request,'sales.discount.manage');
 if((input.taxMode!=='TAXABLE'||input.priceInputMode!=='HT')&&!input.sourceProformaId&&!input.quotationId)await assertAgencyBusinessPermission(request,'sales.tax.override');
 const settings=await getEffectiveBusinessSettings(agencyId),grant=request.agencyRbac?.permissions.get('sales.create');
 const result=await withCurrentAgencyBusinessAuthorizationRetry(request,'sales.create',async(connection,context,scope)=>{
  if(context.activeAgencyId!==agencyId)throw new HttpError(409,'AGENCY_CONTEXT_CHANGED');
  if(input.quotationId)assertAgencyBusinessPermissionInContext(context,'quotations.convert');
  if(input.items.some(item=>item.discount>0)&&!input.sourceProformaId&&!input.quotationId)assertAgencyBusinessPermissionInContext(context,'sales.discount.manage');
  if((input.taxMode!=='TAXABLE'||input.priceInputMode!=='HT')&&!input.sourceProformaId&&!input.quotationId)assertAgencyBusinessPermissionInContext(context,'sales.tax.override');
  const[duplicate]=await connection.execute<RowDataPacket[]>('SELECT id,agency_id,salesperson_id FROM sales WHERE idempotency_key=? FOR UPDATE',[input.idempotencyKey]);
  if(duplicate[0]){if(String(duplicate[0].agency_id)!==agencyId||scope==='OWN'&&String(duplicate[0].salesperson_id)!==context.userId)throw new HttpError(409,'Clé déjà utilisée hors périmètre');return{saleId:String(duplicate[0].id),duplicate:true,agencyId};}
  if(!input.customerId&&input.opportunityId&&!input.sourceProformaId&&!input.quotationId){
   assertAgencyBusinessPermissionInContext(context,'customers.create');
   const[rows]=await connection.execute<RowDataPacket[]>(`SELECT o.*,l.id lead_id,l.first_name,l.last_name,l.company_name,l.email,l.phone,l.agency_id,l.archived_at FROM opportunities o JOIN leads l ON l.id=o.lead_id WHERE o.id=? FOR UPDATE`,[input.opportunityId]);
   const opportunity=rows[0];
   if(!opportunity||String(opportunity.agency_id)!==agencyId||opportunity.archived_at||opportunity.stage==='lost'||String(opportunity.assigned_user_id)!==context.userId&&scope==='OWN')throw new HttpError(404,'Prospect introuvable ou hors périmètre');
   input.customerId=await ensureCustomer(connection,opportunity,agencyId,request);
  }
  const[customers]=await connection.execute<RowDataPacket[]>('SELECT id,agency_id FROM customers WHERE id=? FOR UPDATE',[input.customerId]);
  if(!customers[0]||String(customers[0].agency_id)!==agencyId)throw new HttpError(404,'Client introuvable dans cette agence');
  let source:RowDataPacket|undefined,sourceItems:RowDataPacket[]=[];
  if(input.sourceProformaId){
   assertAgencyBusinessPermissionInContext(context,'proformas.view');
   const[rows]=await connection.execute<RowDataPacket[]>('SELECT p.*,CASE WHEN p.valid_until IS NOT NULL AND p.valid_until<CURRENT_DATE THEN 1 ELSE 0 END is_expired FROM proformas p WHERE p.id=? FOR UPDATE',[input.sourceProformaId]);source=rows[0];
   if(!source||String(source.agency_id)!==agencyId||source.customer_id&&String(source.customer_id)!==input.customerId||!source.customer_id&&!source.direct_recipient_snapshot)throw new HttpError(404,'Pro forma incompatible avec le client ou l’agence');
   if(context.permissions.get('proformas.view')==='OWN'&&String(source.responsible_user_id)!==context.userId)throw new HttpError(403,'Pro forma hors périmètre');
   if(source.status!=='issued'||Number(source.is_expired)===1)throw new HttpError(409,'Pro forma non émise ou expirée');
   if(source.source_sale_id)throw new HttpError(409,'Cette pro forma provient déjà d’une vente');
   await requiredHistoricalBusinessPdf(`proforma:${input.sourceProformaId}:issued:v1`,`proforma:${input.sourceProformaId}:issued:`);
   const[converted]=await connection.execute<RowDataPacket[]>('SELECT id FROM sales WHERE source_proforma_id=? FOR UPDATE',[input.sourceProformaId]);if(converted[0])throw new HttpError(409,'Cette pro forma est déjà liée à une vente');
   const[rowsItems]=await connection.execute<RowDataPacket[]>('SELECT * FROM proforma_items WHERE proforma_id=? ORDER BY id FOR UPDATE',[input.sourceProformaId]);sourceItems=rowsItems;
   if(!sourceItems.length)throw new HttpError(409,'Pro forma sans ligne automobile');
  }
  if(input.quotationId){
   const[rows]=await connection.execute<RowDataPacket[]>(`SELECT q.*,o.assigned_user_id,CASE WHEN q.valid_until IS NOT NULL AND q.valid_until<CURRENT_DATE THEN 1 ELSE 0 END is_expired FROM quotations q JOIN opportunities o ON o.id=q.opportunity_id WHERE q.id=? FOR UPDATE`,[input.quotationId]);source=rows[0];
   if(!source||String(source.agency_id)!==agencyId||String(source.customer_id)!==input.customerId||String(source.opportunity_id)!==input.opportunityId)throw new HttpError(404,'Devis incompatible avec la vente');
   if(context.permissions.get('quotations.convert')==='OWN'&&String(source.assigned_user_id)!==context.userId)throw new HttpError(403,'Devis hors périmètre');
   if(!['sent','negotiation'].includes(String(source.status))||Number(source.is_expired)===1)throw new HttpError(409,'Devis non émis, expiré ou déjà converti');
   const[converted]=await connection.execute<RowDataPacket[]>('SELECT id FROM sales WHERE quotation_id=? FOR UPDATE',[input.quotationId]);if(converted[0])throw new HttpError(409,'Ce devis est déjà lié à une vente');
   const[rowsItems]=await connection.execute<RowDataPacket[]>('SELECT * FROM quotation_items WHERE quotation_id=? ORDER BY id FOR UPDATE',[input.quotationId]);sourceItems=rowsItems;
   if(!sourceItems.length)throw new HttpError(409,'Devis sans ligne automobile');
  }
  let salespersonId=input.salespersonId??context.userId,opportunity:RowDataPacket|undefined;
  const opportunityId=input.opportunityId??(source?.opportunity_id?String(source.opportunity_id):undefined);
  if(source?.opportunity_id&&input.opportunityId&&String(source.opportunity_id)!==input.opportunityId)throw new HttpError(409,'Opportunité incompatible avec la pro forma');
  if(opportunityId){
   const[rows]=await connection.execute<RowDataPacket[]>('SELECT o.id,o.lead_id,o.customer_id,o.assigned_user_id,o.stage,l.agency_id,l.archived_at FROM opportunities o JOIN leads l ON l.id=o.lead_id WHERE o.id=? FOR UPDATE',[opportunityId]);opportunity=rows[0];
   if(!opportunity||String(opportunity.agency_id)!==agencyId||String(opportunity.customer_id)!==input.customerId||opportunity.archived_at||opportunity.stage==='lost')throw new HttpError(409,'Opportunité incompatible');
   if(!opportunity.assigned_user_id)throw new HttpError(409,'Commercial responsable requis');salespersonId=String(opportunity.assigned_user_id);
   const[existing]=await connection.execute<RowDataPacket[]>('SELECT id FROM sales WHERE opportunity_id=? FOR UPDATE',[opportunityId]);if(existing[0])throw new HttpError(409,'Opportunité déjà transformée en vente');
  }
  if(grant==='OWN'&&salespersonId!==context.userId)throw new HttpError(403,'Le scope OWN impose le commercial connecté');
  if(salespersonId!==context.userId){assertAgencyBusinessPermissionInContext(context,'sales.assign');if(context.permissions.get('sales.assign')==='OWN')throw new HttpError(403,'Le scope OWN ne permet pas la réaffectation');}
  const[salespeople]=await connection.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN user_agencies ua ON ua.user_id=u.id AND ua.agency_id=? AND ua.status='ACTIVE' JOIN user_agency_roles uar ON uar.user_agency_id=ua.id JOIN roles r ON r.id=uar.role_id AND r.is_active=TRUE AND r.is_system=FALSE JOIN role_permissions rp ON rp.role_id=r.id AND rp.scope IN('OWN','AGENCY') JOIN permissions p ON p.id=rp.permission_id AND p.code='sales.create' AND p.is_active=TRUE WHERE u.id=? AND u.is_active=TRUE LIMIT 1`,[agencyId,salespersonId]);
  if(!salespeople[0])throw new HttpError(409,'Commercial non autorisé dans cette agence');
  const ids=input.items.map(item=>item.vehicleId).sort((a,b)=>BigInt(a)<BigInt(b)?-1:1),placeholders=ids.map(()=>'?').join(',');
  const[vehicles]=await connection.execute<RowDataPacket[]>(`SELECT v.*,CONCAT_WS(' ',COALESCE(NULLIF(b.name,''),NULLIF(v.identity_brand,'')),COALESCE(NULLIF(m.name,''),NULLIF(v.identity_model,'')),COALESCE(NULLIF(ve.name,''),NULLIF(v.identity_version,''))) label,cm.id commercial_model_id FROM vehicles v LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN commercial_models cm ON cm.version_id=v.version_id WHERE v.id IN (${placeholders}) ORDER BY v.id FOR UPDATE`,ids);
  if(vehicles.length!==ids.length)throw new HttpError(404,'Véhicule introuvable');
  const byId=new Map(vehicles.map(vehicle=>[String(vehicle.id),vehicle]));
  const sourcePricing=new Map<string,{line:ReturnType<typeof calculateTaxLine>;sourceItemId:string|null;groupRef:string;commercialUnitPrice:number}>();
  if(source){
   const remaining=new Set(input.items.map(item=>item.vehicleId));
   for(const sourceItem of [...sourceItems].sort((a,b)=>Number(Boolean(b.vehicle_id))-Number(Boolean(a.vehicle_id)))){
    const quantity=Number(sourceItem.quantity);if(!Number.isInteger(quantity)||quantity<=0)throw new HttpError(409,'Quantité de pro forma non compatible avec une vente automobile');
    if(!sourceItem.vehicle_id&&!sourceItem.commercial_model_id)throw new HttpError(409,'Ligne non automobile non convertible en VIN');
    let matching:string[];
    if(sourceItem.vehicle_id){matching=remaining.has(String(sourceItem.vehicle_id))?[String(sourceItem.vehicle_id)]:[];}
    else {const[models]=await connection.execute<RowDataPacket[]>('SELECT version_id,vehicle_type FROM commercial_models WHERE id=?',[sourceItem.commercial_model_id]);const model=models[0];if(!model)throw new HttpError(409,'Modèle commercial introuvable');matching=[...remaining].filter(vehicleId=>{const vehicle=byId.get(vehicleId);return vehicle&&String(vehicle.version_id)===String(model.version_id)&&(!['new','used'].includes(String(model.vehicle_type))||vehicle.vehicle_type===model.vehicle_type)}).slice(0,quantity);}
    if(matching.length!==quantity)throw new HttpError(409,'Les VIN sélectionnés ne correspondent pas aux modèles et quantités de la pro forma');
    const allocations=allocateIssuedAutomotiveLine(sourceItem,source.tax_mode,source.price_input_mode,Number(sourceItem.tax_rate));
    for(let index=0;index<matching.length;index++){const vehicleId=matching[index]!;sourcePricing.set(vehicleId,{line:allocations[index]!,sourceItemId:input.sourceProformaId?String(sourceItem.id):null,groupRef:`${input.sourceProformaId?'P':'Q'}:${sourceItem.id}`,commercialUnitPrice:Number(sourceItem.unit_price)});remaining.delete(vehicleId)}
   }
   if(remaining.size)throw new HttpError(409,'Des VIN sélectionnés ne correspondent pas aux lignes de la pro forma');
  }
  const priced=[];
  for(const item of input.items){
   const vehicle=byId.get(item.vehicleId)!;
   if(String(vehicle.agency_id)!==agencyId)throw new HttpError(403,'Véhicule hors agence');
   if(Number(vehicle.is_commercial_stock)!==1||vehicle.archived_at||vehicle.status!=='available')throw new HttpError(409,`Le véhicule ${vehicle.stock_number} n’est pas disponible`);
   await assertNoInternalLcaImmobilization(connection,item.vehicleId);
   const[active]=await connection.execute<RowDataPacket[]>(`SELECT id FROM showroom_test_drives WHERE vehicle_id=? AND status IN('planned','in_progress') LIMIT 1 FOR UPDATE`,[item.vehicleId]);if(active[0])throw new HttpError(409,'Véhicule réservé pour un essai');
   const[other]=await connection.execute<RowDataPacket[]>(`SELECT s.id FROM sales s JOIN sale_items si ON si.sale_id=s.id WHERE si.vehicle_id=? AND s.status NOT IN('cancelled','delivered') LIMIT 1 FOR UPDATE`,[item.vehicleId]);if(other[0])throw new HttpError(409,'Véhicule déjà dans une vente active');
   const[reservation]=await connection.execute<RowDataPacket[]>(`SELECT id FROM reservations WHERE vehicle_id=? AND status IN('pending','confirmed') AND (expires_at IS NULL OR expires_at>NOW()) LIMIT 1 FOR UPDATE`,[item.vehicleId]);if(reservation[0])throw new HttpError(409,'Véhicule déjà réservé');
   const taxMode=source?source.tax_mode:input.taxMode,priceInputMode=source?source.price_input_mode:input.priceInputMode,taxRate=source?Number(source.tax_rate_snapshot):settings.vatRate;
   const factor=taxMode==='TAXABLE'&&priceInputMode==='TTC'?1+taxRate/100:1,sourceLine=sourcePricing.get(item.vehicleId);
   const line=sourceLine?.line??calculateTaxLine({quantity:1,unitPrice:Number(vehicle.sale_price)*factor,discount:item.discount,taxMode,priceInputMode,taxRate});
   assertVehicleMargin(vehicle,line.netHt);assertVehicleMinimumPrice(vehicle,line.netHt);
   priced.push({item,vehicle,line,sourceLine});
  }
  const totals=aggregateTaxLines(priced.map(row=>row.line));
  if(source&&(['subtotal','discount','tax','total'] as const).some((key)=>Math.round(totals[key]*100)!==Math.round(Number(source![key==='discount'?'discount_total':key==='tax'?'tax_total':key])*100)))throw new HttpError(409,'Les montants du document source et des VIN sélectionnés diffèrent');
  const saleNumber=`V-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${randomUUID().slice(0,8).toUpperCase()}`;
  const[created]=await connection.execute<ResultSetHeader>(`INSERT INTO sales(sale_number,customer_id,opportunity_id,quotation_id,source_proforma_id,agency_id,salesperson_id,status,subtotal,discount_total,tax_total,total,tax_mode,price_input_mode,tax_rate_snapshot,currency_code,deposit_amount,balance_due,notes,idempotency_key,created_by) VALUES(?,?,?,?,?,?,?,'reserved',?,?,?,?,?,?,?,?,0,?,?,?,?)`,[saleNumber,input.customerId,opportunityId??null,input.quotationId??null,input.sourceProformaId??null,agencyId,salespersonId,totals.subtotal,totals.discount,totals.tax,totals.total,source?.tax_mode??input.taxMode,source?.price_input_mode??input.priceInputMode,source?.tax_rate_snapshot??settings.vatRate,source?.currency_code??settings.currencyCode,totals.total,input.notes,input.idempotencyKey,context.userId]);
  const saleId=String(created.insertId);
  for(const{item,vehicle,line,sourceLine}of priced){
   await connection.execute(`INSERT INTO sale_items(sale_id,vehicle_id,commercial_model_id,source_proforma_item_id,commercial_group_ref,commercial_unit_price,description,quantity,catalog_price,unit_price,discount,tax_rate,line_total,purchase_price_snapshot,refurbishment_cost_snapshot,transport_cost_snapshot,administrative_cost_snapshot,additional_costs_snapshot,total_cost_snapshot) VALUES(?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?)`,[saleId,item.vehicleId,vehicle.commercial_model_id??null,sourceLine?.sourceItemId??null,sourceLine?.groupRef??null,sourceLine?.commercialUnitPrice??null,`${vehicle.label} · VIN ${vehicle.vin} · ${vehicle.stock_number}`,vehicle.catalog_price,line.unitPriceHt,line.discountHt,line.taxRate,line.totalTtc,vehicle.purchase_price,vehicle.refurbishment_cost,vehicle.transport_cost,vehicle.administrative_cost,vehicle.additional_costs,vehicleCostHt(vehicle)]);
   await createSnapshot(connection,{saleId,vehicleId:item.vehicleId,customerId:input.customerId,selection:item.warranty,userId:context.userId});
   await connection.execute(`INSERT INTO reservations(reservation_number,customer_id,vehicle_id,sale_id,created_by,status,amount) VALUES(?,?,?,?,?,'confirmed',0)`,[`RES-${randomUUID().slice(0,12).toUpperCase()}`,input.customerId,item.vehicleId,saleId,context.userId]);
   const[changed]=await connection.execute<ResultSetHeader>("UPDATE vehicles SET status='reserved' WHERE id=? AND status='available'",[item.vehicleId]);if(changed.affectedRows!==1)throw new HttpError(409,'Un véhicule vient d’être réservé par une autre opération');
   await connection.execute("INSERT INTO vehicle_status_history(vehicle_id,old_status,new_status,changed_by,reason) VALUES(?,'available','reserved',?,'Création vente')",[item.vehicleId,context.userId]);
  }
  if(opportunity){if(opportunity.stage!=='won')await connection.execute("UPDATE opportunities SET stage='won',won_at=NOW(),lost_reason=NULL,lost_at=NULL WHERE id=? AND stage<>'lost'",[opportunity.id]);await connection.execute("UPDATE leads SET status='converted',converted_at=NOW() WHERE id=?",[opportunity.lead_id]);if(input.quotationId)await connection.execute("UPDATE quotations SET status='accepted' WHERE id=?",[input.quotationId]);}
  await writeAudit(connection,request,{module:'sales',entityType:'sale',entityId:saleId,action:'sale.created',newValues:{saleNumber,agencyId,customerId:input.customerId,vehicleIds:input.items.map(item=>item.vehicleId),...totals}});
  return{saleId,duplicate:false,agencyId,saleNumber,opportunityId};
 });
 return result;
}

/** Changes only an unbilled, undelivered reservation. The issued pro forma, if
 * any, remains a historical source document and is never rewritten. */
export async function updateSaleVehicles(saleId:string,body:unknown,request:Request){
 if(!/^[1-9]\d*$/.test(saleId))throw new HttpError(400,'Vente invalide');
 if(!body||typeof body!=='object'||!Array.isArray((body as Record<string,unknown>).items))throw new HttpError(400,'Lignes de vente requises');
 const raw=(body as {items:unknown[]}).items;if(!raw.length)throw new HttpError(400,'Au moins un véhicule est requis');
 const selected=raw.map(value=>{if(!value||typeof value!=='object')throw new HttpError(400,'Ligne invalide');const row=value as Record<string,unknown>,vehicleId=String(row.vehicleId??''),discount=Number(row.discount??0);if(!/^[1-9]\d*$/.test(vehicleId)||!Number.isFinite(discount)||discount<0||Math.abs(Math.round(discount*100)-discount*100)>1e-6)throw new HttpError(400,'Véhicule ou remise invalide');return{vehicleId,discount,warranty:validateWarrantySelection(row.warranty)}});
 if(new Set(selected.map(row=>row.vehicleId)).size!==selected.length)throw new HttpError(400,'VIN présent plusieurs fois');
 const agencyId=request.agencyRbac?.activeAgencyId;if(!agencyId)throw new HttpError(403,'Agence active requise');
 if(selected.some(row=>row.discount>0))await assertAgencyBusinessPermission(request,'sales.discount.manage');
 const result=await withCurrentAgencyBusinessAuthorizationRetry(request,'sales.update',async(connection,context,scope)=>{
  const[sales]=await connection.execute<RowDataPacket[]>('SELECT * FROM sales WHERE id=? FOR UPDATE',[saleId]),sale=sales[0];
  if(!sale||String(sale.agency_id)!==agencyId||scope==='OWN'&&String(sale.salesperson_id)!==context.userId)throw new HttpError(404,'Vente introuvable');
  if(!['draft','reserved'].includes(String(sale.status)))throw new HttpError(409,'La vente ne peut plus être modifiée');
  const[invoices]=await connection.execute<RowDataPacket[]>('SELECT id FROM invoices WHERE sale_id=? LIMIT 1 FOR UPDATE',[saleId]);if(invoices[0])throw new HttpError(409,'Une vente facturée ne peut plus modifier ses véhicules');
  const[deliveries]=await connection.execute<RowDataPacket[]>('SELECT id FROM deliveries WHERE sale_id=? LIMIT 1 FOR UPDATE',[saleId]);if(deliveries[0])throw new HttpError(409,'Une livraison existe déjà pour cette vente');
  const[oldItems]=await connection.execute<RowDataPacket[]>('SELECT * FROM sale_items WHERE sale_id=? AND vehicle_id IS NOT NULL ORDER BY vehicle_id FOR UPDATE',[saleId]);
  const oldByVehicle=new Map(oldItems.map(item=>[String(item.vehicle_id),item]));
  const allIds=[...new Set([...oldByVehicle.keys(),...selected.map(item=>item.vehicleId)])].sort((a,b)=>BigInt(a)<BigInt(b)?-1:1);
  const[vehicles]=await connection.execute<RowDataPacket[]>(`SELECT v.*,CONCAT_WS(' ',COALESCE(NULLIF(b.name,''),NULLIF(v.identity_brand,'')),COALESCE(NULLIF(m.name,''),NULLIF(v.identity_model,'')),COALESCE(NULLIF(ve.name,''),NULLIF(v.identity_version,''))) label,cm.id commercial_model_id FROM vehicles v LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN commercial_models cm ON cm.version_id=v.version_id WHERE v.id IN (${allIds.map(()=>'?').join(',')}) ORDER BY v.id FOR UPDATE`,allIds);
  if(vehicles.length!==allIds.length)throw new HttpError(404,'Véhicule introuvable');
  const byId=new Map(vehicles.map(vehicle=>[String(vehicle.id),vehicle]));
  const factor=sale.tax_mode==='TAXABLE'&&sale.price_input_mode==='TTC'?1+Number(sale.tax_rate_snapshot)/100:1;
  const prepared=[];
  for(const item of selected){
   const vehicle=byId.get(item.vehicleId)!;if(String(vehicle.agency_id)!==agencyId||Number(vehicle.is_commercial_stock)!==1||vehicle.archived_at)throw new HttpError(403,'Véhicule hors périmètre');
   await assertNoInternalLcaImmobilization(connection,item.vehicleId);
   const previous=oldByVehicle.get(item.vehicleId);
   if(previous){if(vehicle.status!=='reserved')throw new HttpError(409,'Un véhicule de cette vente n’est plus réservé');}
   else{
    if(vehicle.status!=='available')throw new HttpError(409,'Véhicule indisponible');
    const[drive]=await connection.execute<RowDataPacket[]>("SELECT id FROM showroom_test_drives WHERE vehicle_id=? AND status IN('planned','in_progress') LIMIT 1 FOR UPDATE",[item.vehicleId]);if(drive[0])throw new HttpError(409,'Véhicule en essai');
    const[other]=await connection.execute<RowDataPacket[]>("SELECT s.id FROM sales s JOIN sale_items si ON si.sale_id=s.id WHERE si.vehicle_id=? AND s.status NOT IN('cancelled','delivered') LIMIT 1 FOR UPDATE",[item.vehicleId]);if(other[0])throw new HttpError(409,'Véhicule déjà vendu');
    const[reservation]=await connection.execute<RowDataPacket[]>("SELECT id FROM reservations WHERE vehicle_id=? AND status IN('pending','confirmed') AND (expires_at IS NULL OR expires_at>NOW()) LIMIT 1 FOR UPDATE",[item.vehicleId]);if(reservation[0])throw new HttpError(409,'Véhicule déjà réservé');
   }
   const line=calculateTaxLine({quantity:1,unitPrice:Number(previous?.unit_price??vehicle.sale_price)*factor,discount:item.discount,taxMode:sale.tax_mode,priceInputMode:sale.price_input_mode,taxRate:Number(sale.tax_rate_snapshot)});
   assertVehicleMargin(vehicle,line.netHt);assertVehicleMinimumPrice(vehicle,line.netHt);prepared.push({item,vehicle,previous,line});
  }
  const totals=aggregateTaxLines(prepared.map(row=>row.line));
  for(const old of oldItems)if(!selected.some(item=>item.vehicleId===String(old.vehicle_id))){
   const vehicle=byId.get(String(old.vehicle_id))!;if(vehicle.status!=='reserved')throw new HttpError(409,'La réservation du véhicule retiré a changé');
   await connection.execute("DELETE FROM vehicle_warranty_contracts WHERE sale_id=? AND vehicle_id=? AND status<>'ACTIVE'",[saleId,old.vehicle_id]);
   await connection.execute('DELETE FROM sale_items WHERE id=?',[old.id]);
   await connection.execute("UPDATE reservations SET status='cancelled' WHERE sale_id=? AND vehicle_id=? AND status IN('pending','confirmed')",[saleId,old.vehicle_id]);
   const[changed]=await connection.execute<ResultSetHeader>("UPDATE vehicles SET status='available' WHERE id=? AND status='reserved'",[old.vehicle_id]);if(changed.affectedRows!==1)throw new HttpError(409,'Libération concurrente du véhicule');
   await connection.execute("INSERT INTO vehicle_status_history(vehicle_id,old_status,new_status,changed_by,reason) VALUES(?,'reserved','available',?,'Ajustement vente avant facturation')",[old.vehicle_id,context.userId]);
  }
  for(const{item,vehicle,previous,line}of prepared){
   if(previous){await connection.execute('UPDATE sale_items SET unit_price=?,discount=?,tax_rate=?,line_total=?,commercial_group_ref=NULL,commercial_unit_price=NULL WHERE id=?',[line.unitPriceHt,line.discountHt,line.taxRate,line.totalTtc,previous.id]);continue;}
   await connection.execute(`INSERT INTO sale_items(sale_id,vehicle_id,commercial_model_id,description,quantity,catalog_price,unit_price,discount,tax_rate,line_total,purchase_price_snapshot,refurbishment_cost_snapshot,transport_cost_snapshot,administrative_cost_snapshot,additional_costs_snapshot,total_cost_snapshot) VALUES(?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?)`,[saleId,item.vehicleId,vehicle.commercial_model_id??null,`${vehicle.label} · VIN ${vehicle.vin} · ${vehicle.stock_number}`,vehicle.catalog_price,line.unitPriceHt,line.discountHt,line.taxRate,line.totalTtc,vehicle.purchase_price,vehicle.refurbishment_cost,vehicle.transport_cost,vehicle.administrative_cost,vehicle.additional_costs,vehicleCostHt(vehicle)]);
   await createSnapshot(connection,{saleId,vehicleId:item.vehicleId,customerId:String(sale.customer_id),selection:item.warranty,userId:context.userId});
   await connection.execute("INSERT INTO reservations(reservation_number,customer_id,vehicle_id,sale_id,created_by,status,amount) VALUES(?,?,?,?,?,'confirmed',0)",[`RES-${randomUUID().slice(0,12).toUpperCase()}`,sale.customer_id,item.vehicleId,saleId,context.userId]);
   const[changed]=await connection.execute<ResultSetHeader>("UPDATE vehicles SET status='reserved' WHERE id=? AND status='available'",[item.vehicleId]);if(changed.affectedRows!==1)throw new HttpError(409,'Réservation concurrente du véhicule');
   await connection.execute("INSERT INTO vehicle_status_history(vehicle_id,old_status,new_status,changed_by,reason) VALUES(?,'available','reserved',?,'Ajustement vente avant facturation')",[item.vehicleId,context.userId]);
  }
  await connection.execute('UPDATE sales SET subtotal=?,discount_total=?,tax_total=?,total=?,balance_due=? WHERE id=?',[totals.subtotal,totals.discount,totals.tax,totals.total,totals.total,saleId]);
  await writeAudit(connection,request,{module:'sales',entityType:'sale',entityId:saleId,action:'sale.vehicles_updated',oldValues:{vehicleIds:oldItems.map(item=>String(item.vehicle_id))},newValues:{vehicleIds:selected.map(item=>item.vehicleId),...totals}});
  return{agencyId,totals};
 });
 emitToAgency(result.agencyId,'sales:updated',{id:saleId});
 return result;
}
