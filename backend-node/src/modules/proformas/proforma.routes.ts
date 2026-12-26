import {randomUUID} from 'node:crypto';
import {emitToAgency} from '../../realtime/socket.js';
import {Router,type Request} from 'express';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {query,transactionWithDeadlockRetry} from '../../config/database.js';
import {asyncHandler} from '../../middleware/error-handler.js';
import {HttpError} from '../../shared/http-error.js';
import {pageMeta,pageRequest,paged} from '../../shared/pagination.js';
import {aggregateTaxLines,calculateTaxLine,type PriceInputMode,type TaxMode} from '../../shared/tax-calculation.js';
import {archiveProforma,requireBusinessArchive,requiredHistoricalBusinessPdf} from '../documents/business-document.service.js';
import {renderProformaDocument} from '../documents/commercial-document.js';
import {resolveDocumentMarks} from '../document-marks/document-mark-policy.service.js';
import {assertAgencyBusinessPermission,assertAgencyBusinessPermissionInContext,requireAgencyBusinessPermission,withCurrentAgencyBusinessAuthorization} from '../rbac/agency-authorization.js';
import {getBusinessIdentity,getEffectiveBusinessSettings} from '../settings/setting-resolver.js';
import {ensureCustomer} from '../quotations/quotation.service.js';
import {resolveVehicleCommercialSnapshot} from '../vehicles/vehicle-technical-profile.js';

export const proformaRouter=Router();
const id=(value:unknown,label='Identifiant')=>{const result=String(value??'');if(!/^[1-9]\d*$/.test(result))throw new HttpError(400,`${label} invalide`);return result};
function directRecipient(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new HttpError(400,'Destinataire direct invalide');
 const raw=value as Record<string,unknown>,type=String(raw.customerType??'');
 if(!['individual','company'].includes(type))throw new HttpError(400,'Type de destinataire invalide');
 const field=(key:string,max:number)=>{const text=String(raw[key]??'').trim();if(text.length>max)throw new HttpError(400,`Champ ${key} trop long`);return text||null};
 const recipient={customer_type:type,first_name:field('firstName',120),last_name:field('lastName',120),company_name:field('companyName',200),contact_name:field('contactName',200),phone:field('phone',50),email:field('email',255),address:field('address',500),tax_identifier:field('taxIdentifier',80)};
 if(type==='individual'&&(!recipient.first_name||!recipient.last_name)||type==='company'&&!recipient.company_name)throw new HttpError(400,'Identité du destinataire incomplète');
 if(recipient.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.email))throw new HttpError(400,'Adresse e-mail invalide');
 return recipient;
}
const scope=(request:Request,permission:string,alias='p')=>{const grant=request.agencyRbac?.permissions.get(permission),agency=request.agencyRbac?.activeAgencyId;if(!agency)throw new HttpError(403,'Agence active requise');if(grant==='AGENCY')return{sql:`${alias}.agency_id=?`,params:[agency]};if(grant==='OWN')return{sql:`${alias}.agency_id=? AND ${alias}.responsible_user_id=?`,params:[agency,request.user!.sub]};throw new HttpError(403,`Scope métier OWN/AGENCY manquant pour ${permission}`)};
const base=`SELECT p.*,COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.company_name')),NULLIF(CONCAT_WS(' ',JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.first_name')),JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.last_name'))),'')) customer_name,c.customer_code,COALESCE(c.customer_type,JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.customer_type'))) customer_type,COALESCE(c.phone,JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.phone'))) customer_phone,COALESCE(c.email,JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.email'))) customer_email,COALESCE(c.address,JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.address'))) customer_address,CONCAT_WS(' ',u.first_name,u.last_name) responsible_name FROM proformas p LEFT JOIN customers c ON c.id=p.customer_id LEFT JOIN users u ON u.id=p.responsible_user_id`;

// Keep the sortable list projection bounded. Financial/identity snapshots are loaded by the detail and PDF paths.
const listProjection=`SELECT p.id,p.proforma_number,p.customer_id,p.source_quotation_id,p.source_sale_id,p.agency_id,p.responsible_user_id,
 p.status,p.valid_until,p.subtotal,p.discount_total,p.tax_total,p.total,p.currency_code,p.created_at,p.cancellation_reason,
 COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.company_name')),NULLIF(CONCAT_WS(' ',JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.first_name')),JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.last_name'))),'')) customer_name
 FROM proformas p LEFT JOIN customers c ON c.id=p.customer_id`;

async function expireDueProformas(agencyId:string){
 const expired=await transactionWithDeadlockRetry(async connection=>{
  const predicate="agency_id=? AND status='issued' AND valid_until<CURRENT_DATE";
  await connection.execute(`INSERT IGNORE INTO proforma_status_history(proforma_id,old_status,new_status,reason,changed_by)
   SELECT id,'issued','expired','Expiration automatique à la date de validité',NULL FROM proformas WHERE ${predicate}`,[agencyId]);
  const[result]=await connection.execute<ResultSetHeader>(`UPDATE proformas SET status='expired' WHERE ${predicate}`,[agencyId]);
  return result.affectedRows;
 });
 if(expired)emitToAgency(agencyId,'proformas:changed',{status:'expired'});
}

async function one(value:unknown,request:Request,permission='proformas.view'):Promise<any>{const proformaId=id(value,'Pro forma'),s=scope(request,permission),[header]=await query<RowDataPacket[]>(`${base} WHERE p.id=? AND ${s.sql}`,[proformaId,...s.params]);if(!header)throw new HttpError(404,'Pro forma introuvable');const items=await query<RowDataPacket[]>(`SELECT pi.*,(SELECT JSON_ARRAYAGG(cmi.id) FROM commercial_model_images cmi WHERE cmi.commercial_model_id=pi.commercial_model_id AND JSON_CONTAINS(COALESCE(pi.selected_images_snapshot,JSON_ARRAY()),JSON_QUOTE(cmi.file_path))) selected_image_ids FROM proforma_items pi WHERE pi.proforma_id=? ORDER BY pi.id`,[proformaId]);return{...header,id:String(header.id),items:items.map(item=>({...item,id:String(item.id),vehicleId:item.vehicle_id?String(item.vehicle_id):null,commercialModelId:item.commercial_model_id?String(item.commercial_model_id):null,selectedImageIds:Array.isArray(item.selected_image_ids)?item.selected_image_ids.map(String):[]}))}}

async function sourceItems(connection:PoolConnection,sourceQuotationId:string){const[rows]=await connection.execute<RowDataPacket[]>('SELECT vehicle_id vehicleId,commercial_model_id commercialModelId,description,quantity,unit_price unitPrice,discount,availability_snapshot availability,technical_specs_snapshot technical,selected_images_snapshot images FROM quotation_items WHERE quotation_id=? ORDER BY id',[sourceQuotationId]);return rows}
async function assertVehicleAccess(connection:PoolConnection,vehicle:RowDataPacket,request:Request){
  const grant=request.agencyRbac?.permissions.get('vehicles.view');
  if(grant!=='OWN'&&grant!=='AGENCY')throw new HttpError(403,'La consultation agence du véhicule est requise');
  const agencyId=String(request.agencyRbac?.activeAgencyId??'');
  if(grant==='AGENCY'&&String(vehicle.agency_id)===agencyId)return;
  if(grant==='OWN'&&String(vehicle.agency_id)===agencyId&&String(vehicle.responsible_user_id??vehicle.assigned_user_id??'')===request.user!.sub)return;
  throw new HttpError(403,'Véhicule hors périmètre');
}

async function insertItems(connection:PoolConnection,proformaId:string,rawItems:any[],tax:{taxMode:TaxMode;priceInputMode:PriceInputMode;taxRate:number},request:Request){
  const calculated=[];
  for(const sourceItem of rawItems){
    const item={...sourceItem};
    if(!Number.isInteger(Number(item.quantity??1))||Number(item.quantity??1)<=0)throw new HttpError(400,'La quantité automobile doit être un entier strictement positif');
    const vehicleId=item.vehicleId?id(item.vehicleId,'Véhicule'):null,modelId=item.commercialModelId?id(item.commercialModelId,'Modèle'):null;
    if(Boolean(vehicleId)===Boolean(modelId))throw new HttpError(400,'Chaque ligne doit référencer un véhicule ou un modèle commercial');
    if(vehicleId&&Number(item.quantity??1)!==1)throw new HttpError(400,'Un VIN physique ne peut représenter qu’un véhicule');
    let snapshot:any=null,images:any=[],availability:any=null,description=String(item.description??'Véhicule');
    if(vehicleId){
      const resolved=await resolveVehicleCommercialSnapshot(connection,vehicleId);
      if(!resolved)throw new HttpError(404,'Véhicule introuvable');
      await assertVehicleAccess(connection,resolved.vehicle,request);
      if(Number(resolved.vehicle.is_commercial_stock)!==1)throw new HttpError(409,'Ce véhicule Atelier ne peut pas figurer sur une pro forma');
      snapshot=resolved.technical;images=resolved.images;availability=resolved.availability;description=resolved.description;
      if(item.unitPrice==null||item.unitPrice==='')item.unitPrice=resolved.price;
    }else{
      const[models]=await connection.execute<RowDataPacket[]>('SELECT * FROM commercial_models WHERE id=? AND is_commercially_available=TRUE FOR UPDATE',[modelId]);
      const model=models[0];if(!model)throw new HttpError(404,'Modèle commercial introuvable');
      snapshot=model;availability=model.availability_text;
      if(item.unitPrice==null||item.unitPrice==='')item.unitPrice=Number(model.catalog_price??0);
      const requested=Array.isArray(item.imageIds)?item.imageIds.map((value:unknown)=>id(value,'Image')):[];
      const[selected]=await connection.execute<RowDataPacket[]>(`SELECT file_path,is_primary FROM commercial_model_images WHERE commercial_model_id=?${requested.length?` AND id IN (${requested.map(()=>'?').join(',')})`:''} ORDER BY is_primary DESC,sort_order,id`,[modelId,...requested]);
      images=selected.map(row=>String(row.file_path));
      snapshot={...snapshot,_primaryImagePath:selected.find(row=>Boolean(row.is_primary))?.file_path};
    }
    const line=calculateTaxLine({quantity:item.quantity??1,unitPrice:item.unitPrice,discount:item.discount??0,...tax});calculated.push(line);
    await connection.execute(`INSERT INTO proforma_items(proforma_id,vehicle_id,commercial_model_id,description,quantity,unit_price,discount,tax_rate,line_total,availability_snapshot,technical_specs_snapshot,selected_images_snapshot) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,[proformaId,vehicleId,modelId,description,line.quantity,line.unitPriceHt,line.discountHt,line.taxRate,line.totalTtc,availability,snapshot?JSON.stringify(snapshot):null,JSON.stringify(images)]);
  }
  return aggregateTaxLines(calculated);
}

proformaRouter.get('/proformas/config',requireAgencyBusinessPermission('proformas.create'),asyncHandler(async(request,response)=>{const config=await getEffectiveBusinessSettings(request.agencyRbac!.activeAgencyId!);response.json({defaultVatRate:config.vatRate,currencyCode:config.currencyCode,defaultTaxMode:'TAXABLE',defaultPriceInputMode:'HT'})}));

proformaRouter.post('/proformas/from-sale/:saleId',requireAgencyBusinessPermission('proformas.create'),asyncHandler(async(request,response)=>{
 const saleId=id(request.params.saleId,'Vente');
 const proformaId=await withCurrentAgencyBusinessAuthorization(request,'proformas.create',async(connection,context,level)=>{
  const[sales]=await connection.execute<RowDataPacket[]>('SELECT * FROM sales WHERE id=? FOR UPDATE',[saleId]),sale=sales[0];
  if(!sale||String(sale.agency_id)!==context.activeAgencyId||level==='OWN'&&String(sale.salesperson_id)!==context.userId)throw new HttpError(404,'Vente introuvable');
  if(!['draft','reserved'].includes(String(sale.status)))throw new HttpError(409,'La pro forma doit être préparée avant confirmation de la vente');
  const[existing]=await connection.execute<RowDataPacket[]>('SELECT id FROM proformas WHERE source_sale_id=? FOR UPDATE',[saleId]);if(existing[0])return String(existing[0].id);
  const[items]=await connection.execute<RowDataPacket[]>('SELECT vehicle_id,unit_price,discount,tax_rate,line_total,commercial_group_ref,commercial_unit_price FROM sale_items WHERE sale_id=? AND vehicle_id IS NOT NULL ORDER BY id FOR UPDATE',[saleId]);if(!items.length)throw new HttpError(409,'La vente ne contient aucun véhicule');
  const[created]=await connection.execute<ResultSetHeader>(`INSERT INTO proformas(source_sale_id,customer_id,opportunity_id,agency_id,responsible_user_id,created_by,status,tax_mode,price_input_mode,tax_rate_snapshot,currency_code,notes) VALUES(?,?,?,?,?,?,'draft',?,?,?,?,?)`,[saleId,sale.customer_id,sale.opportunity_id,sale.agency_id,sale.salesperson_id,context.userId,sale.tax_mode,sale.price_input_mode,sale.tax_rate_snapshot,sale.currency_code,sale.notes]);
  const factor=sale.tax_mode==='TAXABLE'&&sale.price_input_mode==='TTC'?1+Number(sale.tax_rate_snapshot)/100:1;
  await insertItems(connection,String(created.insertId),items.map(item=>({vehicleId:String(item.vehicle_id),quantity:1,unitPrice:Number(item.unit_price)*factor,discount:Number(item.discount)*factor})),{taxMode:sale.tax_mode,priceInputMode:sale.price_input_mode,taxRate:Number(sale.tax_rate_snapshot)},request);
  const[createdItems]=await connection.execute<RowDataPacket[]>('SELECT id FROM proforma_items WHERE proforma_id=? ORDER BY id FOR UPDATE',[created.insertId]);
  if(createdItems.length!==items.length)throw new HttpError(409,'Lignes de pro forma incomplètes');
  for(let index=0;index<items.length;index++){const item=items[index]!;await connection.execute('UPDATE proforma_items SET unit_price=?,discount=?,tax_rate=?,line_total=?,commercial_group_ref=?,commercial_unit_price=? WHERE id=?',[item.unit_price,item.discount,item.tax_rate,item.line_total,item.commercial_group_ref,item.commercial_unit_price,createdItems[index]!.id]);}
  await connection.execute('UPDATE proformas SET subtotal=?,discount_total=?,tax_total=?,total=? WHERE id=?',[sale.subtotal,sale.discount_total,sale.tax_total,sale.total,created.insertId]);
  return String(created.insertId);
 });
 const saved=await one(proformaId,request,'proformas.create');emitToAgency(String(saved.agency_id),'proformas:changed',{});response.status(201).json(saved);
}));

proformaRouter.get('/proformas',requireAgencyBusinessPermission('proformas.view'),asyncHandler(async(request,response)=>{
 const s=scope(request,'proformas.view');
 const search=String(request.query.search??'').trim();
 const selectedStatus=String(request.query.status??'').trim().toLowerCase();
 const status=selectedStatus==='all'?'':selectedStatus;
 const customerId=String(request.query.customerId??'').trim();
 if(status&&!['draft','issued','expired','cancelled'].includes(status))throw new HttpError(400,'Statut de pro forma invalide');
 const sortColumns:Record<string,string>={date:'p.created_at',reference:'p.proforma_number',client:'customer_name',amount:'p.total',status:'p.status'};
 const sortBy=String(request.query.sortBy??'date');
 const sortOrder=String(request.query.sortOrder??'desc').toLowerCase()==='asc'?'ASC':'DESC';
 const sortColumn=Object.hasOwn(sortColumns,sortBy)?sortColumns[sortBy]??sortColumns.date:sortColumns.date;
 const where=[s.sql],params:Array<string|number>=[...s.params];
 if(search){
  const term=`%${search}%`;
  where.push("(p.proforma_number LIKE ? OR COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name),JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.company_name')),CONCAT_WS(' ',JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.first_name')),JSON_UNQUOTE(JSON_EXTRACT(p.direct_recipient_snapshot,'$.last_name')))) LIKE ?)");
  params.push(term,term);
 }
 if(status){where.push('p.status=?');params.push(status)}
 if(customerId){where.push('p.customer_id=?');params.push(id(customerId,'Client'))}
 await expireDueProformas(request.agencyRbac!.activeAgencyId!);
 const predicate=where.join(' AND ');
 const[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total FROM proformas p LEFT JOIN customers c ON c.id=p.customer_id WHERE ${predicate}`,params);
 const meta=pageMeta(count?.total,pageRequest(request.query,20));
 const rows=await query<RowDataPacket[]>(`${listProjection} WHERE ${predicate} ORDER BY ${sortColumn} ${sortOrder},p.id ${sortOrder} LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
 response.json(paged(rows.map(row=>({...row,id:String(row.id)})),count?.total,meta));
}));
proformaRouter.get('/proformas/:id',requireAgencyBusinessPermission('proformas.view'),asyncHandler(async(request,response)=>response.json(await one(request.params.id,request))));
proformaRouter.get('/proformas/:id/pdf',requireAgencyBusinessPermission('proformas.export'),asyncHandler(async(request,response)=>{await expireDueProformas(request.agencyRbac!.activeAgencyId!);const p=await one(request.params.id,request,'proformas.export'),buffer=p.status!=='draft'?await requiredHistoricalBusinessPdf(`proforma:${p.id}:issued:v1`):await renderProformaDocument(p.id);response.type('application/pdf').setHeader('Content-Disposition',`${request.query.download==='true'?'attachment':'inline'}; filename="proforma-${p.proforma_number??'brouillon'}.pdf"`);response.end(buffer)}));

proformaRouter.post('/proformas',requireAgencyBusinessPermission('proformas.create'),asyncHandler(async(request,response)=>{if(request.body?.sourceQuotationId)throw new HttpError(410,'La transformation d’un devis automobile est désactivée. Créez directement une facture pro forma.');const body=request.body as Record<string,unknown>,direct=body.directRecipient?directRecipient(body.directRecipient):null,sourceQuotationId=body.sourceQuotationId?id(body.sourceQuotationId,'Devis'):null,requestKey=String(body.clientRequestId??randomUUID()),agencyId=String(request.agencyRbac!.activeAgencyId),config=await getEffectiveBusinessSettings(agencyId),taxMode=(body.taxMode??'TAXABLE') as TaxMode,priceInputMode=(body.priceInputMode??'HT') as PriceInputMode,taxRate=Number(body.taxRate??config.vatRate),overridesTax=taxMode!=='TAXABLE'||priceInputMode!=='HT'||taxRate!==Number(config.vatRate);if(overridesTax)await assertAgencyBusinessPermission(request,'sales.tax.override');const created=await withCurrentAgencyBusinessAuthorization(request,'proformas.create',async(connection,context,level)=>{if(overridesTax)assertAgencyBusinessPermissionInContext(context,'sales.tax.override');let customerId=body.customerId?id(body.customerId,'Client'):null,opportunityId=body.opportunityId?id(body.opportunityId,'Opportunité'):null,rawItems=Array.isArray(body.items)?body.items as any[]:[];if(sourceQuotationId){const[source]=await connection.execute<RowDataPacket[]>('SELECT q.customer_id,q.opportunity_id,q.agency_id,o.assigned_user_id responsible_user_id,q.tax_mode,q.price_input_mode,q.tax_rate_snapshot FROM quotations q LEFT JOIN opportunities o ON o.id=q.opportunity_id WHERE q.id=? FOR UPDATE',[sourceQuotationId]),quotation=source[0];if(!quotation||String(quotation.agency_id)!==context.activeAgencyId||level==='OWN'&&String(quotation.responsible_user_id)!==context.userId)throw new HttpError(404,'Devis source introuvable');customerId=String(quotation.customer_id);opportunityId=quotation.opportunity_id?String(quotation.opportunity_id):null;if(!rawItems.length)rawItems=await sourceItems(connection,sourceQuotationId)}if(opportunityId&&!customerId){const[opportunities]=await connection.execute<RowDataPacket[]>(`SELECT o.*,l.id lead_id,l.first_name,l.last_name,l.company_name,l.email,l.phone,l.agency_id FROM opportunities o JOIN leads l ON l.id=o.lead_id WHERE o.id=? FOR UPDATE`,[opportunityId]),opportunity=opportunities[0];if(!opportunity||String(opportunity.agency_id)!==context.activeAgencyId||level==='OWN'&&String(opportunity.assigned_user_id)!==context.userId)throw new HttpError(404,'Opportunité introuvable');customerId=await ensureCustomer(connection,opportunity,String(opportunity.agency_id),request)}if(direct&&(customerId||opportunityId))throw new HttpError(400,'Choisissez un seul type de destinataire');if(!customerId&&!direct)throw new HttpError(400,'Un client, un prospect ou un destinataire direct est requis');if(!rawItems.length||rawItems.length>20)throw new HttpError(400,'La pro forma doit contenir entre 1 et 20 lignes');const[customerRows]=customerId?await connection.execute<RowDataPacket[]>('SELECT id,agency_id,assigned_user_id FROM customers WHERE id=? FOR UPDATE',[customerId]):[[] as RowDataPacket[]],customer=customerRows[0];if(customerId&&(!customer||String(customer.agency_id)!==context.activeAgencyId||level==='OWN'&&String(customer.assigned_user_id)!==context.userId))throw new HttpError(404,'Client introuvable');let proformaId:string;try{const[result]=await connection.execute<ResultSetHeader>(`INSERT INTO proformas(source_quotation_id,customer_id,opportunity_id,agency_id,responsible_user_id,created_by,status,valid_until,tax_mode,price_input_mode,tax_rate_snapshot,currency_code,payment_terms,warranty_terms,availability_terms,delivery_terms,notes,client_request_id,direct_recipient_snapshot) VALUES(?,?,?,?,?,?,'draft',?,?,?,?,?,?,?,?,?,?,?,?)`,[sourceQuotationId,customerId,opportunityId,context.activeAgencyId,customer?.assigned_user_id??context.userId,context.userId,body.validUntil??null,taxMode,priceInputMode,taxRate,config.currencyCode,body.paymentTerms??null,body.warrantyTerms??null,body.availabilityTerms??null,body.deliveryTerms??null,body.notes??null,requestKey,direct?JSON.stringify(Object.fromEntries(Object.entries(direct).filter(([,value])=>value!=null))):null]);proformaId=String(result.insertId)}catch(error:any){if(error?.code!=='ER_DUP_ENTRY')throw error;const[existing]=sourceQuotationId?await connection.execute<RowDataPacket[]>('SELECT id FROM proformas WHERE source_quotation_id=? AND agency_id=?',[sourceQuotationId,context.activeAgencyId]):await connection.execute<RowDataPacket[]>('SELECT id FROM proformas WHERE created_by=? AND client_request_id=? AND agency_id=?',[context.userId,requestKey,context.activeAgencyId]);if(!existing[0])throw error;return String(existing[0].id)}const totals=await insertItems(connection,proformaId,rawItems,{taxMode,priceInputMode,taxRate},request);await connection.execute('UPDATE proformas SET subtotal=?,discount_total=?,tax_total=?,total=? WHERE id=?',[totals.subtotal,totals.discount,totals.tax,totals.total,proformaId]);return proformaId});const saved=await one(created,request,'proformas.create');emitToAgency(String(saved.agency_id),'proformas:changed',{});response.status(201).json(saved)}));

proformaRouter.patch('/proformas/:id',requireAgencyBusinessPermission('proformas.update'),asyncHandler(async(request,response)=>{const proformaId=id(request.params.id,'Pro forma'),body=request.body as Record<string,unknown>;await withCurrentAgencyBusinessAuthorization(request,'proformas.update',async(connection,context,level)=>{const[rows]=await connection.execute<RowDataPacket[]>('SELECT * FROM proformas WHERE id=? FOR UPDATE',[proformaId]),current=rows[0];if(!current||String(current.agency_id)!==context.activeAgencyId||level==='OWN'&&String(current.responsible_user_id)!==context.userId)throw new HttpError(404,'Pro forma introuvable');if(current.status!=='draft')throw new HttpError(409,'Seule une pro forma en brouillon peut être modifiée');if(Object.hasOwn(body,'directRecipient')){if(current.customer_id)throw new HttpError(409,'Le destinataire client existant ne peut pas être remplacé ici');const direct=directRecipient(body.directRecipient);await connection.execute('UPDATE proformas SET direct_recipient_snapshot=? WHERE id=?',[JSON.stringify(Object.fromEntries(Object.entries(direct).filter(([,value])=>value!=null))),proformaId]);}const items=Array.isArray(body.items)?body.items as any[]:null;if(items){if(!items.length||items.length>20)throw new HttpError(400,'La pro forma doit contenir entre 1 et 20 lignes');await connection.execute('DELETE FROM proforma_items WHERE proforma_id=?',[proformaId]);const totals=await insertItems(connection,proformaId,items,{taxMode:current.tax_mode,priceInputMode:current.price_input_mode,taxRate:Number(current.tax_rate_snapshot)},request);await connection.execute('UPDATE proformas SET subtotal=?,discount_total=?,tax_total=?,total=? WHERE id=?',[totals.subtotal,totals.discount,totals.tax,totals.total,proformaId])}const allowed:Record<string,string>={validUntil:'valid_until',paymentTerms:'payment_terms',warrantyTerms:'warranty_terms',availabilityTerms:'availability_terms',deliveryTerms:'delivery_terms',notes:'notes'},sets:string[]=[],values:unknown[]=[];for(const[key,column]of Object.entries(allowed))if(Object.hasOwn(body,key)){sets.push(`${column}=?`);values.push(body[key]??null)}if(sets.length)await connection.execute(`UPDATE proformas SET ${sets.join(',')} WHERE id=?`,[...values,proformaId] as any[])});const saved=await one(proformaId,request,'proformas.update');emitToAgency(String(saved.agency_id),'proformas:changed',{});response.json(saved)}));

proformaRouter.post('/proformas/:id/issue',requireAgencyBusinessPermission('proformas.issue'),asyncHandler(async(request,response)=>{const proformaId=id(request.params.id,'Pro forma');const marks=await withCurrentAgencyBusinessAuthorization(request,'proformas.issue',async(connection,context,level)=>{const[rows]=await connection.execute<RowDataPacket[]>('SELECT * FROM proformas WHERE id=? FOR UPDATE',[proformaId]),current=rows[0];if(!current||String(current.agency_id)!==context.activeAgencyId||level==='OWN'&&String(current.responsible_user_id)!==context.userId)throw new HttpError(404,'Pro forma introuvable');if(current.status==='issued')return;if(current.status!=='draft')throw new HttpError(409,'Seule une pro forma en brouillon peut être émise');if(!current.valid_until||String(current.valid_until)<new Date().toISOString().slice(0,10))throw new HttpError(409,'Une date de validité présente ou future est obligatoire avant émission');const[customers]=current.customer_id?await connection.execute<RowDataPacket[]>('SELECT customer_code,customer_type,first_name,last_name,company_name,phone,email,address FROM customers WHERE id=? AND agency_id=?',[current.customer_id,context.activeAgencyId]):[[] as RowDataPacket[]],customer=customers[0]??(typeof current.direct_recipient_snapshot==='string'?JSON.parse(current.direct_recipient_snapshot):current.direct_recipient_snapshot),identityLabel=customer?.customer_type==='individual'?`${customer?.first_name??''} ${customer?.last_name??''}`.trim():String(customer?.company_name??'').trim();if(!customer||!identityLabel)throw new HttpError(409,'L’identité du client est obligatoire avant émission');const resolved=await resolveDocumentMarks({documentType:'PROFORMA',agencyId:String(current.agency_id),actorId:context.userId},connection);const number=`PRO-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${proformaId.padStart(6,'0')}`,identity=await getBusinessIdentity(String(current.agency_id));await connection.execute("UPDATE proformas SET status='issued',proforma_number=?,issued_at=NOW(),document_identity_snapshot=?,customer_snapshot=? WHERE id=?",[number,JSON.stringify(identity),JSON.stringify(customer),proformaId]);await connection.execute("INSERT IGNORE INTO proforma_status_history(proforma_id,old_status,new_status,reason,changed_by) VALUES(?,'draft','issued','Émission officielle',?)",[proformaId,context.userId]);return resolved});const p=await one(proformaId,request,'proformas.issue');emitToAgency(String(p.agency_id),'proformas:changed',{});await requireBusinessArchive(`proforma:${proformaId}:issued`,()=>archiveProforma(proformaId,request.user!.sub,marks));response.json(await one(proformaId,request,'proformas.issue'))}));

proformaRouter.post('/proformas/:id/cancel',requireAgencyBusinessPermission('proformas.cancel'),asyncHandler(async(request,response)=>{const proformaId=id(request.params.id,'Pro forma'),reason=String(request.body?.reason??'').trim();if(!reason)throw new HttpError(400,'Le motif d’annulation est obligatoire');if(reason.length>500)throw new HttpError(400,'Le motif d’annulation est trop long');await expireDueProformas(request.agencyRbac!.activeAgencyId!);await withCurrentAgencyBusinessAuthorization(request,'proformas.cancel',async(connection,context,level)=>{const[rows]=await connection.execute<RowDataPacket[]>('SELECT * FROM proformas WHERE id=? FOR UPDATE',[proformaId]),current=rows[0];if(!current||String(current.agency_id)!==context.activeAgencyId||level==='OWN'&&String(current.responsible_user_id)!==context.userId)throw new HttpError(404,'Pro forma introuvable');if(current.status==='cancelled')return;if(current.status!=='draft')throw new HttpError(409,'Seule une pro forma en brouillon peut être annulée');await connection.execute("UPDATE proformas SET status='cancelled',cancelled_at=NOW(),cancelled_by=?,cancellation_reason=? WHERE id=?",[context.userId,reason,proformaId]);await connection.execute("INSERT IGNORE INTO proforma_status_history(proforma_id,old_status,new_status,reason,changed_by) VALUES(?,?,'cancelled',?,?)",[proformaId,current.status,reason,context.userId])});const saved=await one(proformaId,request,'proformas.cancel');emitToAgency(String(saved.agency_id),'proformas:changed',{});response.json(saved)}));

proformaRouter.get('/proformas/:id/history',requireAgencyBusinessPermission('proformas.view'),asyncHandler(async(request,response)=>{await one(request.params.id,request);const rows=await query<RowDataPacket[]>(`SELECT h.*,CONCAT_WS(' ',u.first_name,u.last_name) changed_by_name FROM proforma_status_history h LEFT JOIN users u ON u.id=h.changed_by WHERE h.proforma_id=? ORDER BY h.changed_at,h.id`,[id(request.params.id,'Pro forma')]);response.json(rows.map(row=>({...row,id:String(row.id),proforma_id:String(row.proforma_id)})))}));
