import {unlink} from 'node:fs/promises';
import PDFDocument from 'pdfkit';
import {renderDeliveryDocument,renderInvoiceDocument,renderPaymentReceiptData,renderProformaDocument,renderQuotationDocument,renderSaleOrderDocument} from './commercial-document.js';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {execute,query,transaction} from '../../config/database.js';
import {emitToAgency} from '../../realtime/socket.js';
import {documentHash,inspectDocumentFile,readDocumentFile,storeDocument} from './document-storage.js';
import {HttpError} from '../../shared/http-error.js';
import{resolveMandatoryDocumentMarks,resolveDocumentMarks,snapshotResolvedMarks,type ResolvedDocumentMarks}from'../document-marks/document-mark-policy.service.js';
import{getBusinessIdentity}from'../settings/setting-resolver.js';
import {quoteValidityFields} from '../../shared/quote-validity.js';
import{renderOfficialRecord}from'./official-record-document.js';
import {formatDocumentAmount} from './document-money.js';
import {renderBankReconciliationPdf} from './bank-reconciliation-document.js';
import {documentDate,documentNumber} from './vehicle-document-specs.js';
import{documentPresentationValue,documentPercent}from'../../shared/business-labels.js';
import{partValuationReport}from'../parts/part-valuation.service.js';

type Field=[string,unknown,boolean?];
type ArchiveInput={sourceKey:string;documentType:string;entityType:'customer'|'part_quotation'|'vehicle'|'proforma'|'sale'|'invoice'|'delivery'|'vehicle_return'|'repair_order'|'showroom_test_drive'|'vehicle_movement'|'purchase_order_receipt'|'part_movement'|'accounting_entry'|'bank_statement';entityId:string;fileName:string;agencyId:string;createdBy:string|null;buffer:Buffer;afterInsert?:(connection:PoolConnection,documentId:string)=>Promise<void>;afterInsertOnly?:boolean};
export const businessArchiveTestHooks:{afterDeliveryFileStored?:(absolutePath:string)=>Promise<void>;beforeBusinessPdfRender?:(title:string)=>Promise<void>}={};
const safe=(value:unknown)=>String(value??'—');
export async function renderBusinessPdf(title:string,fields:Field[],lines:string[]=[]){await businessArchiveTestHooks.beforeBusinessPdfRender?.(title);return new Promise<Buffer>((resolve,reject)=>{const doc=new PDFDocument({size:'A4',margin:45}),chunks:Buffer[]=[];doc.on('data',(x:Buffer)=>chunks.push(x));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);doc.fontSize(20).fillColor('#8f1722').text(title).moveDown().fillColor('#111');for(const[label,value]of fields)doc.fontSize(10).text(`${label} : ${safe(documentPresentationValue(label,value))}`);if(lines.length){doc.moveDown().fontSize(12).text('Détails');for(const line of lines)doc.fontSize(9).text(line)}doc.moveDown(2).fontSize(8).fillColor('#64748b').text(`Document généré le ${new Date().toLocaleString('fr-CG')}`,{align:'center'});doc.end()})}
async function renderAgencyBusinessPdf(agencyId:string,title:string,fields:Field[],lines:string[]=[],marks?:ResolvedDocumentMarks|null){await businessArchiveTestHooks.beforeBusinessPdfRender?.(title);return renderOfficialRecord({identity:await getBusinessIdentity(agencyId),title,marks,reference:safe(fields[0]?.[1]),fields:fields.map(([label,value,formatted])=>({label,value,formatted})),longText:lines.length?{title:'DÉTAIL',text:lines.join('\n')}:undefined})}

export async function archiveBusinessDocument(input:ArchiveInput){
  const[existing]=await query<RowDataPacket[]>('SELECT id,file_url FROM documents WHERE source_key=? LIMIT 1',[input.sourceKey]);
  if(existing){if(input.afterInsert&&!input.afterInsertOnly)await transaction(c=>input.afterInsert!(c,String(existing.id)));console.info('[GED] document déjà existant',{sourceKey:input.sourceKey,documentId:String(existing.id)});return{id:String(existing.id),created:false}}
  const file={originalName:input.fileName,mimeType:'application/pdf',buffer:input.buffer},stored=await storeDocument(file,input.agencyId),hash=documentHash(input.buffer);
  try{const id=await transaction(async connection=>{const[result]=await connection.execute<ResultSetHeader>(`INSERT INTO documents(uploaded_by,origin,source_key,title,document_type,file_name,file_url,mime_type,file_size,version,entity_type,entity_id,agency_id,concession_id,is_archived,file_hash) SELECT ?,'generated',?,?,?,?,?,?,?,1,?,?,a.id,a.concession_id,FALSE,? FROM agencies a WHERE a.id=?`,[input.createdBy,input.sourceKey,input.fileName,input.documentType,input.fileName,`ged:${stored.storageKey}`,'application/pdf',input.buffer.length,input.entityType,input.entityId,hash,input.agencyId]);const documentId=String(result.insertId);if(input.afterInsert)await input.afterInsert(connection,documentId);return documentId});console.info('[GED] document généré',{sourceKey:input.sourceKey,documentId:id,entityType:input.entityType,entityId:input.entityId});emitToAgency(input.agencyId,'documents:created',{id,entityType:input.entityType,entityId:input.entityId,origin:'generated'});return{id,created:true}}
  catch(error:any){await unlink(stored.absolute).catch(()=>undefined);if(error?.code==='ER_DUP_ENTRY'){const[row]=await query<RowDataPacket[]>('SELECT id FROM documents WHERE source_key=? LIMIT 1',[input.sourceKey]);if(row){if(input.afterInsert&&!input.afterInsertOnly)await transaction(c=>input.afterInsert!(c,String(row.id)));return{id:String(row.id),created:false}}}throw error}
}
export async function requireBusinessArchive<T>(label:string,job:()=>Promise<T>):Promise<T>{try{return await job()}catch(error){const reason=error instanceof Error?error.message:'Erreur inconnue';console.error('[GED] archive officielle requise échouée',{label,reason});if(error instanceof HttpError&&error.status<500)throw error;throw new HttpError(503,`Finalisation enregistrée, mais archive officielle temporairement indisponible (${label}). Réessayez l'action pour finaliser l'archivage.`)}}
export type BusinessArchiveStatus='AVAILABLE'|'MISSING_RECORD'|'FILE_MISSING'|'INTEGRITY_ERROR'|'STORAGE_UNAVAILABLE'|'HISTORICAL_ONLY';
type ArchiveRow={file_url:unknown;file_hash?:unknown;source_key?:unknown};
export async function diagnoseArchiveRecord(row:ArchiveRow|undefined,verifyIntegrity=false):Promise<BusinessArchiveStatus>{if(!row)return'MISSING_RECORD';return inspectDocumentFile(String(row.file_url),row.file_hash,verifyIntegrity)}
async function historicalArchive(canonicalKey:string,legacyPrefix:string){const[row]=await query<RowDataPacket[]>("SELECT source_key,file_url,file_hash FROM documents WHERE origin='generated' AND source_key LIKE ? AND source_key<>? ORDER BY created_at DESC,id DESC LIMIT 1",[`${legacyPrefix}%`,canonicalKey]);return row as ArchiveRow|undefined}
export async function diagnoseBusinessArchive(canonicalKey:string,verifyIntegrity=false,legacyPrefix?:string):Promise<BusinessArchiveStatus>{const[row]=await query<RowDataPacket[]>("SELECT source_key,file_url,file_hash FROM documents WHERE origin='generated' AND source_key=? LIMIT 1",[canonicalKey]);if(row)return diagnoseArchiveRecord(row as ArchiveRow,verifyIntegrity);if(!legacyPrefix)return'MISSING_RECORD';const legacy=await historicalArchive(canonicalKey,legacyPrefix);if(!legacy)return'MISSING_RECORD';const status=await diagnoseArchiveRecord(legacy,verifyIntegrity);return status==='AVAILABLE'?'HISTORICAL_ONLY':status}
export async function historicalBusinessPdf(canonicalKey:string,legacyPrefix?:string){const[row]=await query<RowDataPacket[]>("SELECT source_key,file_url,file_hash FROM documents WHERE origin='generated' AND source_key=? LIMIT 1",[canonicalKey]);if(row){try{return await readDocumentFile(String(row.file_url),row.file_hash)}catch(error){if(!legacyPrefix||(error as{status?:number}).status!==410)throw error}}if(!legacyPrefix)return null;const candidates=await query<RowDataPacket[]>("SELECT source_key,file_url,file_hash FROM documents WHERE origin='generated' AND source_key LIKE ? AND source_key<>? ORDER BY created_at DESC,id DESC",[`${legacyPrefix}%`,canonicalKey]);for(const candidate of candidates)try{return await readDocumentFile(String(candidate.file_url),candidate.file_hash)}catch{}return null}
export async function requiredHistoricalBusinessPdf(canonicalKey:string,legacyPrefix?:string){const pdf=await historicalBusinessPdf(canonicalKey,legacyPrefix);if(!pdf)throw new HttpError(409,'Archive officielle absente. Réessayez l’action de finalisation avant de consulter ce document.');return pdf}
async function existingArchive(sourceKey:string){const[row]=await query<RowDataPacket[]>('SELECT id FROM documents WHERE source_key=? LIMIT 1',[sourceKey]);return row?{id:String(row.id),created:false as const}:null}

export async function archiveQuotation(id:string,createdBy:string|null){const sourceKey=`quotation:${id}:issued:v2`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>('SELECT id,customer_id,quotation_number,agency_id,status,document_identity_snapshot FROM quotations WHERE id=?',[id]);if(!row||!row.document_identity_snapshot)throw new HttpError(409,'Devis émis introuvable');const marks=createdBy?await resolveDocumentMarks({documentType:'QUOTATION',agencyId:String(row.agency_id),actorId:createdBy}):null;return archiveBusinessDocument({sourceKey,documentType:'Devis',entityType:'customer',entityId:String(row.customer_id),fileName:`devis-${row.quotation_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer:await renderQuotationDocument(id,marks),afterInsert:marks?async(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy!):undefined,afterInsertOnly:true})}
export async function archivePartQuotation(id:string,createdBy:string|null,preparedMarks?:ResolvedDocumentMarks|null){
 const sourceKey=`part-quotation:${id}:issued:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;
 const[row]=await query<RowDataPacket[]>(`SELECT q.*,COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),CONCAT_WS(' ',q.third_party_first_name,q.third_party_last_name)) customer_name FROM part_quotations q LEFT JOIN customers c ON c.id=q.customer_id WHERE q.id=?`,[id]);
 if(!row||!['ISSUED','ACCEPTED','REFUSED'].includes(String(row.status)))throw new HttpError(409,'Devis Magasin émis introuvable');
 const agencyId=String(row.agency_id),marks=preparedMarks===undefined&&createdBy?await resolveMandatoryDocumentMarks({documentType:'PARTS_QUOTATION',agencyId,actorId:createdBy}):preparedMarks;
 const items=await query<RowDataPacket[]>(`SELECT p.reference,p.name,i.quantity,i.unit_price,i.discount,i.tax_rate,i.line_total FROM part_quotation_items i JOIN parts p ON p.id=i.part_id WHERE i.quotation_id=? ORDER BY i.id`,[id]);
 const identity=await getBusinessIdentity(agencyId),amount=(value:unknown)=>formatDocumentAmount(value,row.currency_code),gross=Number(row.subtotal)+Number(row.discount_total);
 await businessArchiveTestHooks.beforeBusinessPdfRender?.('DEVIS MAGASIN');
 const buffer=await renderOfficialRecord({identity,title:'DEVIS MAGASIN',reference:String(row.quotation_number),dateLabel:`Émis le ${quoteValidityFields(row.issued_at,identity.timezone)[0]?.value??documentDate(row.issued_at??row.created_at)}`,marks,
  fields:[{label:'Destinataire',value:row.customer_name},{label:'Régime fiscal',value:row.tax_mode==='TAXABLE'?'Avec TVA':'Sans TVA'},...quoteValidityFields(row.issued_at,identity.timezone).slice(1),...(row.notes?[{label:'Observations',value:row.notes}]:[])],
  columns:[{label:'Référence',key:'reference',width:66},{label:'Désignation',key:'name',width:171},{label:'Qté',key:'quantity',width:39,align:'right',formatted:true},{label:'PU HT',key:'unit_price',width:69,align:'right',formatted:true},{label:'Remise',key:'discount',width:57,align:'right',formatted:true},{label:'TVA',key:'tax_rate',width:46,align:'right',formatted:true},{label:'Total HT',key:'line_total',width:63,align:'right',formatted:true}],
  rows:items.map(item=>({reference:item.reference,name:item.name,quantity:documentNumber(Number(item.quantity)),unit_price:amount(item.unit_price),discount:amount(item.discount),tax_rate:row.tax_mode==='TAX_EXEMPT'?'—':documentPercent(item.tax_rate),line_total:amount(item.line_total)})),
  financialSummaryStyle:'invoice',financialSummary:[{label:'Sous-total HT',value:amount(gross)},{label:'Remise commerciale',value:amount(row.discount_total)},{label:'Net HT',value:amount(row.subtotal)},{label:row.tax_mode==='TAX_EXEMPT'?'TVA — exonérée':`TVA ${documentPercent(row.tax_rate_snapshot)}`,value:amount(row.tax_total)},{label:'TOTAL TTC',value:amount(row.total)}]});
 return archiveBusinessDocument({sourceKey,documentType:'Devis Magasin',entityType:row.customer_id?'customer':'part_quotation',entityId:String(row.customer_id??row.id),fileName:`devis-magasin-${row.quotation_number}.pdf`,agencyId,createdBy,buffer,afterInsert:marks&&createdBy?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy):undefined,afterInsertOnly:true});
}
export const diagnosticQuoteSource = (id: string, revision=1) => `service-diagnostic:${id}:quote-issued:v${revision}`;
export const diagnosticFeeQuoteSource = (id: string) => `service-diagnostic-fee-quote:${id}:issued:v1`;
export const diagnosticReportSource = (id:string) => `service-diagnostic:${id}:report-issued:v1`;
export const internalInterventionBonSource=(repairOrderId:string)=>`repair-order:${repairOrderId}:internal-intervention:v1`;
export async function archiveInternalInterventionBon(repairOrderId:string,actorId:string,preparedMarks?:ResolvedDocumentMarks|null){
  const sourceKey=internalInterventionBonSource(repairOrderId),existing=await existingArchive(sourceKey);
  if(existing)return existing;
  const[order]=await query<RowDataPacket[]>(`SELECT ro.*,d.diagnostic_number,d.quotation_number,a.name agency_name,v.vin,v.stock_number,v.registration_number
    FROM repair_orders ro JOIN service_diagnostics d ON d.repair_order_id=ro.id AND d.intervention_owner='LCA'
    JOIN agencies a ON a.id=ro.agency_id JOIN vehicles v ON v.id=ro.vehicle_id WHERE ro.id=?`,[repairOrderId]);
  if(!order||order.intervention_owner!=='LCA'||order.status!=='closed'||!order.returned_to_stock_at)throw new HttpError(409,'Intervention interne non restituée ou non clôturée');
  const valuedParts=await query<RowDataPacket[]>(`SELECT DISTINCT request_item.part_id FROM sav_part_request_items request_item
    JOIN sav_part_requests request ON request.id=request_item.request_id
    JOIN part_valuation_policies policy ON policy.part_id=request_item.part_id AND policy.agency_id=request.agency_id
    WHERE request.repair_order_id=? AND request_item.quantity_consumed>0`,[repairOrderId]);
  for(const part of valuedParts)await partValuationReport(String(order.agency_id),String(part.part_id));
  const[quality]=await query<RowDataPacket[]>('SELECT result,observations,controlled_at FROM repair_quality_controls WHERE repair_order_id=? ORDER BY controlled_at DESC LIMIT 1',[repairOrderId]);
  if(quality?.result!=='passed')throw new HttpError(409,'Contrôle qualité validé obligatoire');
  const[interventions,parts,movements]=await Promise.all([
    query<RowDataPacket[]>('SELECT description,actual_hours,status FROM interventions WHERE repair_order_id=? ORDER BY id',[repairOrderId]),
    query<RowDataPacket[]>(`SELECT p.reference,p.name,ri.quantity_consumed,e.unit_price,e.discount,e.quantity quoted_quantity
      FROM sav_part_request_items ri JOIN sav_part_requests request ON request.id=ri.request_id
      JOIN repair_order_estimate_items e ON e.id=ri.estimate_item_id JOIN parts p ON p.id=ri.part_id
      WHERE request.repair_order_id=? AND ri.quantity_consumed>0 ORDER BY ri.id`,[repairOrderId]),
    query<RowDataPacket[]>(`SELECT pm.movement_type,vs.cost_status,vs.total_cost
      FROM part_movements pm JOIN sav_part_delivery_notes dn ON pm.reference_type='sav_delivery' AND pm.reference_id=dn.id
      JOIN sav_part_requests request ON request.id=dn.request_id LEFT JOIN part_movement_valuation_snapshots vs ON vs.movement_id=pm.id
      WHERE request.repair_order_id=?
      UNION ALL
      SELECT pm.movement_type,vs.cost_status,vs.total_cost FROM part_movements pm
      JOIN sav_part_returns ret ON pm.reference_type='sav_return' AND pm.reference_id=ret.id
      JOIN sav_part_delivery_items di ON di.id=ret.delivery_item_id JOIN sav_part_delivery_notes dn ON dn.id=di.delivery_id
      JOIN sav_part_requests request ON request.id=dn.request_id LEFT JOIN part_movement_valuation_snapshots vs ON vs.movement_id=pm.id
      WHERE request.repair_order_id=?`,[repairOrderId,repairOrderId]),
  ]);
  const agencyId=String(order.agency_id),identity=await getBusinessIdentity(agencyId),amount=(value:unknown)=>formatDocumentAmount(value,identity.currencyCode);
  const partEstimate=parts.reduce((sum,item)=>sum+Number(item.quantity_consumed)*(Number(item.unit_price)-Number(item.discount)/Number(item.quoted_quantity)),0);
  const actualCostKnown=(!parts.length||movements.length>0)&&movements.every(item=>item.cost_status==='KNOWN'&&item.total_cost!=null);
  const actualPartCost=actualCostKnown?movements.reduce((sum,item)=>sum+(item.movement_type==='sav_return'?-1:1)*Number(item.total_cost),0):null;
  const actualHours=interventions.filter(item=>item.status==='completed').reduce((sum,item)=>sum+Number(item.actual_hours??0),0);
  const marks=preparedMarks===undefined?await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_HANDOVER',agencyId,actorId}):preparedMarks;
  const buffer=await renderOfficialRecord({identity,title:'Bon d’intervention interne',reference:String(order.order_number),marks,
    fields:[{label:'Diagnostic',value:order.diagnostic_number},{label:'Ordre de réparation',value:order.order_number},{label:'Agence',value:order.agency_name},{label:'Service d’origine',value:order.origin_service==='STOCK_VNVO'?'Stock VN/VO':'SAV & Atelier'},{label:'Propriétaire',value:'La Congolaise de l’Automobile (LCA)'},{label:'Référence de stock',value:order.stock_number},{label:'VIN',value:order.vin},{label:'Immatriculation',value:order.registration_number},{label:'Chiffrage interne',value:order.quotation_number},{label:'Résultat du contrôle qualité',value:'Validé'},{label:'Observations du contrôle',value:quality.observations},{label:'Temps de main-d’œuvre',value:`${actualHours.toLocaleString('fr-CG')} h`},{label:'Clôturé le',value:order.closed_at}],
    longText:{title:'TRAVAUX ET PIÈCES EFFECTIVEMENT UTILISÉES',text:[...interventions.filter(item=>item.status==='completed').map(item=>`Travaux : ${item.description} · ${item.actual_hours} h`),...parts.map(item=>`Pièce : ${item.reference} — ${item.name} · ${item.quantity_consumed} × ${amount(item.unit_price)} HT`)].join('\n')||'Aucune pièce consommée'},
    financialSummary:[{label:'Chiffrage initial HT',value:amount(order.estimated_total)},{label:'Pièces effectivement consommées, prix HT estimatif',value:amount(partEstimate)},{label:'Coût comptable réel des pièces',value:actualPartCost==null?'Non déterminé par la valorisation':amount(actualPartCost)}],
    notice:'Document d’intervention interne hors vente. Les prix estimatifs HT ne constituent pas le coût comptable réel.',
  });
  return archiveBusinessDocument({sourceKey,documentType:'Bon d’intervention interne',entityType:'repair_order',entityId:repairOrderId,fileName:`bon-intervention-interne-${order.order_number}.pdf`,agencyId,createdBy:actorId,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,actorId):undefined,afterInsertOnly:true});
}
export async function archiveDiagnosticReport(id:string,actorId:string,preparedMarks?:ResolvedDocumentMarks|null){
  const sourceKey=diagnosticReportSource(id),existing=await existingArchive(sourceKey);
  if(existing)return existing;
  const [row]=await query<RowDataPacket[]>(`SELECT d.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,
    v.vin,v.registration_number,CONCAT_WS(' ',COALESCE(NULLIF(v.identity_brand,''),b.name),COALESCE(NULLIF(v.identity_model,''),m.name),COALESCE(NULLIF(v.identity_version,''),ve.name)) vehicle_name
    FROM service_diagnostics d LEFT JOIN customers c ON c.id=d.customer_id JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE d.id=?`,[id]);
  if(!row||!row.diagnostic_completed_at)throw new HttpError(409,'Le bilan technique doit être finalisé avant le rapport officiel');
  const agencyId=String(row.agency_id),marks=preparedMarks===undefined?await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_DIAGNOSTIC_REPORT',agencyId,actorId}):preparedMarks;
  const [technicians,recommendations]=await Promise.all([
    query<RowDataPacket[]>(`SELECT CONCAT_WS(' ',ep.first_name,ep.last_name) name FROM service_diagnostic_technicians dt JOIN employee_profiles ep ON ep.id=dt.employee_profile_id WHERE dt.diagnostic_id=? AND dt.removed_at IS NULL ORDER BY ep.last_name,ep.first_name`,[id]),
    query<RowDataPacket[]>('SELECT kind,description,quantity FROM service_diagnostic_recommendations WHERE diagnostic_id=? ORDER BY id',[id])
  ]);
  const identity=await getBusinessIdentity(agencyId),amount=(value:unknown)=>formatDocumentAmount(value,identity.currencyCode);
  const cause=row.cause_status==='CONFIRMED'?'Confirmée':row.cause_status==='SUSPECTED'?'Suspectée':'Non déterminée';
  const buffer=await renderOfficialRecord({identity,title:'RAPPORT DE DIAGNOSTIC',reference:String(row.diagnostic_number),dateLabel:`Émis le ${documentDate(new Date())}`,marks,
    fields:[{label:row.intervention_owner==='LCA'?'Propriétaire':'Client',value:row.intervention_owner==='LCA'?'La Congolaise de l’Automobile (LCA)':row.customer_name},{label:'Véhicule',value:row.vehicle_name},{label:'VIN',value:row.vin},{label:'Immatriculation',value:row.registration_number},{label:'Techniciens',value:technicians.map(t=>t.name).join(', ')},{label:'Problème signalé',value:row.complaint},{label:'Observations à la réception',value:row.reception_observations},{label:'Contrôles effectués',value:row.controls_performed},{label:'Constats techniques',value:row.diagnostic_results},{label:'Anomalies constatées',value:row.anomalies_found},{label:'État de la cause',value:cause,formatted:true},{label:'Cause identifiée',value:row.cause_details},{label:'Conclusion',value:row.diagnosis_summary},{label:'Observations techniques',value:row.technical_observations},{label:'Diagnostic',value:row.pricing_mode==='FREE'?'Gratuit':row.pricing_mode==='PAID'?'Payant':'Conditions historiques'},{label:'Frais de diagnostic TTC',value:row.pricing_mode==='UNKNOWN'?'—':amount(row.diagnostic_fee_total)},{label:'Déductible des réparations',value:row.diagnostic_fee_deductible?'Oui':'Non'}],
    longText:{title:'PRÉCONISATIONS',text:recommendations.map(item=>`${item.kind==='PART'?'Pièce':item.kind==='LABOR'?'Intervention':'Observation'} : ${item.description}${item.quantity==null?'':` · quantité ${item.quantity}`}`).join('\n')||String(row.recommendations??'Aucune préconisation')}
  });
  return archiveBusinessDocument({sourceKey,documentType:'Rapport de diagnostic',entityType:row.intervention_owner==='LCA'?'vehicle':'customer',entityId:String(row.intervention_owner==='LCA'?row.vehicle_id:row.customer_id),fileName:`rapport-diagnostic-${row.diagnostic_number}.pdf`,agencyId,createdBy:actorId,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,actorId):undefined,afterInsertOnly:true});
}
export async function archiveDiagnosticFeeQuote(id:string,actorId:string,preparedMarks?:ResolvedDocumentMarks|null){
  const sourceKey=diagnosticFeeQuoteSource(id),existing=await existingArchive(sourceKey);
  if(existing)return existing;
  const [row]=await query<RowDataPacket[]>(`SELECT q.*,d.customer_id,d.diagnostic_number,d.complaint,
    COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,
    v.vin,v.registration_number,CONCAT_WS(' ',COALESCE(NULLIF(v.identity_brand,''),b.name),COALESCE(NULLIF(v.identity_model,''),m.name),COALESCE(NULLIF(v.identity_version,''),ve.name)) vehicle_name
    FROM service_diagnostic_fee_quotes q JOIN service_diagnostics d ON d.id=q.diagnostic_id
    JOIN customers c ON c.id=d.customer_id JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE q.id=?`,[id]);
  if(!row)throw new HttpError(404,'Devis de diagnostic introuvable');
  const agencyId=String(row.agency_id),marks=preparedMarks===undefined?await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_DIAGNOSTIC_QUOTE',agencyId,actorId}):preparedMarks;
  const identity=await getBusinessIdentity(agencyId),amount=(value:unknown)=>formatDocumentAmount(value,identity.currencyCode);
  await businessArchiveTestHooks.beforeBusinessPdfRender?.('DEVIS DE DIAGNOSTIC');
  const buffer=await renderOfficialRecord({identity,title:'DEVIS DE DIAGNOSTIC',reference:String(row.quote_number),dateLabel:`Émis le ${quoteValidityFields(row.issued_at,identity.timezone)[0]?.value??documentDate(row.issued_at)}`,marks,
    fields:[{label:'Client',value:row.customer_name},{label:'Véhicule',value:row.vehicle_name},{label:'VIN',value:row.vin},{label:'Immatriculation',value:row.registration_number},...quoteValidityFields(row.issued_at,identity.timezone).slice(1),{label:'Nature du diagnostic',value:row.complaint},{label:'Mode',value:row.pricing_mode==='FREE'?'Gratuit':'Payant'},{label:'Déductible des réparations',value:row.deductible?'Oui':'Non'},...(row.special_conditions?[{label:'Conditions particulières',value:row.special_conditions}]:[])],
    columns:[{label:'Désignation',key:'description',width:221},{label:'Qté',key:'quantity',width:42,align:'right',formatted:true},{label:'PU HT',key:'unit_price',width:75,align:'right',formatted:true},{label:'Remise',key:'discount',width:65,align:'right',formatted:true},{label:'TVA',key:'tax_rate',width:48,align:'right',formatted:true},{label:'Total HT',key:'line_total',width:60,align:'right',formatted:true}],
    rows:[{description:row.complaint||'Diagnostic',quantity:'1',unit_price:amount(row.amount_ht),discount:amount(0),tax_rate:row.pricing_mode==='FREE'?'—':documentPercent(row.tax_rate),line_total:amount(row.amount_ht)}],
    financialSummaryStyle:'invoice',financialSummary:[{label:'Sous-total HT',value:amount(row.amount_ht)},{label:'Net HT',value:amount(row.amount_ht)},{label:row.pricing_mode==='FREE'?'TVA — non applicable':`TVA ${documentPercent(row.tax_rate)}`,value:amount(row.tax_amount)},{label:'TOTAL TTC',value:amount(row.amount_total)}]});
  return archiveBusinessDocument({sourceKey,documentType:'Devis de diagnostic',entityType:'customer',entityId:String(row.customer_id),fileName:`devis-diagnostic-${row.quote_number}.pdf`,agencyId,createdBy:actorId,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,actorId):undefined,afterInsertOnly:true});
}
export const serviceReceptionQuoteSource = (id: string,revision=1) => `service-reception:${id}:quote-issued:v${revision}`;
export const savPartsInternalInvoiceSource=(id:string)=>`sav-parts-internal-invoice:${id}:issued:v1`;
export const savPartsInternalPaymentSource=(id:string)=>`sav-parts-internal-payment:${id}:posted:v1`;

export async function archiveSavPartsInternalInvoice(id:string,actorId:string){
  const sourceKey=savPartsInternalInvoiceSource(id),existing=await existingArchive(sourceKey);if(existing)return existing;
  const [invoice]=await query<RowDataPacket[]>(`SELECT i.*,ro.order_number FROM sav_parts_internal_invoices i JOIN repair_orders ro ON ro.id=i.repair_order_id WHERE i.id=?`,[id]);
  if(!invoice||invoice.status==='DRAFT')throw new HttpError(409,'Facture interne non émise');
  const items=await query<RowDataPacket[]>(`SELECT item.*,p.reference,p.name FROM sav_parts_internal_invoice_items item JOIN parts p ON p.id=item.part_id WHERE item.invoice_id=? ORDER BY item.id`,[id]);
  const deliveries=await query<RowDataPacket[]>(`SELECT dn.delivery_number FROM sav_parts_internal_invoice_deliveries link JOIN sav_part_delivery_notes dn ON dn.id=link.delivery_id WHERE link.invoice_id=? ORDER BY dn.id`,[id]);
  const agencyId=String(invoice.agency_id),marks=await resolveDocumentMarks({documentType:'INVOICE',agencyId,actorId});
  const amount=(value:unknown)=>formatDocumentAmount(value,'XAF');
  const buffer=await renderAgencyBusinessPdf(agencyId,'FACTURE INTERNE SAV–MAGASIN',[["Référence",invoice.invoice_number],["Ordre de réparation",invoice.order_number],["Bons de livraison",deliveries.map(d=>d.delivery_number).join(', ')],["Total HT",amount(invoice.total_ht)],["TVA",amount(0)],["Total à régler",amount(invoice.total_ht)]],items.map(item=>`${item.reference} — ${item.name} — ${item.quantity} × ${amount(item.unit_price_ht)} — remise ${amount(item.discount_ht)} — total HT ${amount(item.line_total_ht)}`),marks);
  return archiveBusinessDocument({sourceKey,documentType:'Facture interne SAV–Magasin',entityType:'repair_order',entityId:String(invoice.repair_order_id),fileName:`facture-interne-sav-magasin-${invoice.invoice_number}.pdf`,agencyId,createdBy:actorId,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,actorId):undefined,afterInsertOnly:true});
}
export async function archiveSavPartsInternalPayment(id:string,actorId:string){
  const sourceKey=savPartsInternalPaymentSource(id),existing=await existingArchive(sourceKey);if(existing)return existing;
  const [payment]=await query<RowDataPacket[]>(`SELECT p.*,i.invoice_number,i.agency_id,src.name source_name,dst.name destination_name,pm.code method_code,pm.name method_name
    FROM sav_parts_internal_invoice_payments p JOIN sav_parts_internal_invoices i ON i.id=p.invoice_id
    JOIN operational_cash_boxes source_box ON source_box.id=p.source_cash_box_id JOIN treasury_accounts src ON src.id=source_box.treasury_account_id
    JOIN operational_cash_boxes destination_box ON destination_box.id=p.destination_cash_box_id JOIN treasury_accounts dst ON dst.id=destination_box.treasury_account_id
    JOIN payment_methods pm ON pm.id=p.payment_method_id WHERE p.id=?`,[id]);
  if(!payment)throw new HttpError(404,'Règlement interne introuvable');
  const agencyId=String(payment.agency_id),marks=await resolveDocumentMarks({documentType:'PAYMENT_RECEIPT',agencyId,actorId});
  const translatedMethod=documentPresentationValue('Moyen de paiement',payment.method_code),methodLabel=String(translatedMethod).startsWith('Valeur non reconnue')?payment.method_name:translatedMethod;
  const buffer=await renderAgencyBusinessPdf(agencyId,'REÇU DE RÈGLEMENT INTERNE',[["Facture interne",payment.invoice_number],["Caisse SAV",payment.source_name],["Caisse Magasin",payment.destination_name],["Moyen de paiement",methodLabel,true],["Montant",formatDocumentAmount(payment.amount,'XAF')],["Référence",payment.reference],["Transfert financier",payment.treasury_transfer_id]],[],marks);
  return archiveBusinessDocument({sourceKey,documentType:'Reçu de règlement interne',entityType:'accounting_entry',entityId:String(payment.treasury_transfer_id),fileName:`recu-reglement-interne-${payment.invoice_number}-${id}.pdf`,agencyId,createdBy:actorId,buffer,afterInsert:async(c,documentId)=>{if(marks)await snapshotResolvedMarks(c,documentId,marks,actorId);await c.execute('UPDATE sav_parts_internal_invoice_payments SET receipt_document_id=? WHERE id=? AND receipt_document_id IS NULL',[documentId,id])},afterInsertOnly:true});
}

export async function archiveServiceReceptionQuote(id:string,actorId:string,preparedMarks?:ResolvedDocumentMarks|null,revision=1){
  const sourceKey=serviceReceptionQuoteSource(id,revision),existing=await existingArchive(sourceKey);
  if(existing)return existing;
  const[group]=await query<RowDataPacket[]>(`SELECT g.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name
    FROM service_reception_groups g JOIN customers c ON c.id=g.customer_id WHERE g.id=?`,[id]);
  if(!group||!['QUOTED','ACCEPTED','REFUSED'].includes(String(group.quotation_status)))throw new HttpError(409,'Devis global émis introuvable');
  if(Number(group.quotation_revision)!==revision)throw new HttpError(409,'La révision du devis global a changé avant son archivage');
  const agencyId=String(group.agency_id),marks=preparedMarks===undefined?await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_ESTIMATE',agencyId,actorId}):preparedMarks;
  const diagnostics=await query<RowDataPacket[]>(`SELECT d.id,d.diagnostic_number,d.diagnosis_summary,d.complaint,d.subtotal,d.quoted_diagnostic_deduction_ht,d.tax_total,d.total,
    v.vin,v.registration_number,COALESCE(NULLIF(CONCAT_WS(' ',COALESCE(NULLIF(v.identity_brand,''),b.name),COALESCE(NULLIF(v.identity_model,''),m.name),COALESCE(NULLIF(v.identity_version,''),ve.name)),''),v.vin) vehicle_label
    FROM service_diagnostics d JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE d.reception_group_id=? ORDER BY d.reception_position`,[id]);
  const identity=await getBusinessIdentity(agencyId),amount=(value:unknown)=>formatDocumentAmount(value,identity.currencyCode);
  const fields=[{label:'Client',value:group.customer_name},{label:'Véhicules',value:diagnostics.length},...quoteValidityFields(group.quoted_at,identity.timezone).slice(1),
    ...diagnostics.map((d,index)=>({label:`Véhicule ${index+1}`,value:`${d.vehicle_label} · ${d.registration_number??'—'} · VIN ${d.vin} · ${d.diagnostic_number}`}))];
  const tableRows:Array<Record<string,unknown>>=[];
  for(const [index,d] of diagnostics.entries()){
    const items=await query<RowDataPacket[]>('SELECT item_type,description,quantity,unit_price,discount,tax_rate,line_total FROM service_diagnostic_items WHERE diagnostic_id=? ORDER BY id',[d.id]);
    for(const item of items)tableRows.push({reference:d.diagnostic_number,description:`Véhicule ${index+1} · ${item.item_type==='part'?'Pièce':'Main-d’œuvre'} · ${item.description}`,quantity:documentNumber(Number(item.quantity)),unit_price:amount(item.unit_price),discount:amount(item.discount),tax_rate:documentPercent(item.tax_rate),line_total:amount(item.line_total)});
  }
  const deduction=diagnostics.reduce((sum,d)=>sum+Number(d.quoted_diagnostic_deduction_ht??0),0);
  const buffer=await renderOfficialRecord({identity,title:'Devis SAV global',reference:String(group.quotation_number),dateLabel:`Émis le ${quoteValidityFields(group.quoted_at,identity.timezone)[0]?.value??documentDate(group.quoted_at)}`,marks,fields,postMarksNote:'NB: Ce devis ne tient pas compte des pièces défectueuses lors du démontage.',
    columns:[{label:'Référence',key:'reference',width:74},{label:'Désignation',key:'description',width:164},{label:'Qté',key:'quantity',width:39,align:'right',formatted:true},{label:'PU HT',key:'unit_price',width:68,align:'right',formatted:true},{label:'Remise',key:'discount',width:56,align:'right',formatted:true},{label:'TVA',key:'tax_rate',width:48,align:'right',formatted:true},{label:'Total HT',key:'line_total',width:62,align:'right',formatted:true}],rows:tableRows,wrapRows:true,financialSummaryStyle:'invoice',financialSummary:[
    {label:'Sous-total HT',value:amount(group.subtotal)},
    ...(deduction>0?[{label:'Déduction du diagnostic HT',value:amount(deduction)}]:[]),
    {label:'Net HT',value:amount(Number(group.subtotal)-deduction)},
    {label:'TVA applicable',value:amount(group.tax_total)},
    {label:'TOTAL TTC',value:amount(group.total)},
  ]});
  return archiveBusinessDocument({sourceKey,documentType:'Devis SAV global',entityType:'customer',entityId:String(group.customer_id),fileName:`devis-sav-global-${group.quotation_number}.pdf`,agencyId,createdBy:actorId,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,actorId):undefined,afterInsertOnly:true});
}

export async function archiveDiagnosticQuote(id: string, actorId: string, preparedMarks?: ResolvedDocumentMarks | null, revision=1) {
  const sourceKey = diagnosticQuoteSource(id,revision);
  const existing = await existingArchive(sourceKey);
  if (existing) return existing;

  const [diagnostic] = await query<RowDataPacket[]>(`
    SELECT d.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,
           v.vin,v.registration_number
    FROM service_diagnostics d
    LEFT JOIN customers c ON c.id=d.customer_id
    JOIN vehicles v ON v.id=d.vehicle_id
    WHERE d.id=?`, [id]);
  if (!diagnostic || !['QUOTED', 'ACCEPTED', 'REFUSED'].includes(diagnostic.status)) {
    throw new HttpError(409, 'Devis SAV émis introuvable');
  }
  if(Number(diagnostic.quotation_revision)!==revision)throw new HttpError(409,'La révision du devis SAV a changé avant son archivage');
  const agencyId = String(diagnostic.agency_id);
  const marks = preparedMarks === undefined
    ? await resolveMandatoryDocumentMarks({ documentType: 'WORKSHOP_ESTIMATE', agencyId, actorId })
    : preparedMarks;
  const items = await query<RowDataPacket[]>(`
    SELECT item_type,description,quantity,unit_price,discount,tax_rate,line_total
    FROM service_diagnostic_items WHERE diagnostic_id=? ORDER BY id`, [id]);
  const recommendations = await query<RowDataPacket[]>(
    'SELECT kind,description,quantity FROM service_diagnostic_recommendations WHERE diagnostic_id=? ORDER BY id', [id]);
  const [issueHistory] = await query<RowDataPacket[]>("SELECT note FROM service_workflow_history WHERE entity_type='DIAGNOSTIC' AND entity_id=? AND action_code='QUOTE_ISSUED' ORDER BY id DESC LIMIT 1",[id]);
  const issueAmounts=issueHistory?.note?JSON.parse(String(issueHistory.note)) as {commercialDiscount?:number}:{};
  const commercialDiscount=Number(issueAmounts.commercialDiscount??0);
  const identity = await getBusinessIdentity(agencyId);
  const amount = (value: unknown) => formatDocumentAmount(value, identity.currencyCode);
  const internal=diagnostic.intervention_owner==='LCA';
  await businessArchiveTestHooks.beforeBusinessPdfRender?.(internal?'Chiffrage d’intervention interne':'Devis SAV');
  const buffer = await renderOfficialRecord({
    identity,
    title: internal?'Chiffrage d’intervention interne':'Devis SAV',
    dateLabel: `Émis le ${quoteValidityFields(diagnostic.quoted_at,identity.timezone)[0]?.value??documentDate(diagnostic.quoted_at)}`,
    reference: diagnostic.quotation_number,
    fields: [
      { label: 'Diagnostic', value: diagnostic.diagnostic_number },
      ...(!internal?quoteValidityFields(diagnostic.quoted_at,identity.timezone).slice(1):[]),
      { label: internal?'Destinataire':'Client', value: internal?'La Congolaise de l’Automobile (LCA)':diagnostic.customer_name },
      { label: 'VIN', value: diagnostic.vin },
      { label: 'Immatriculation', value: diagnostic.registration_number },
      { label: 'Problème signalé', value: diagnostic.complaint },
      { label: 'Conclusion technique', value: diagnostic.diagnosis_summary },
      { label: 'Réparations préconisées', value: diagnostic.recommendations },
      ...recommendations.map(item => ({label:item.kind==='PART'?'Pièce préconisée':item.kind==='LABOR'?'Réparation préconisée':'Observation préconisée',value:`${item.description}${item.quantity==null?'':` · ${documentNumber(Number(item.quantity))}`}`})),
      { label: internal?'Nature':'Régime fiscal', value: internal?'Intervention interne hors vente':diagnostic.tax_mode === 'TAXABLE' ? 'Avec TVA' : 'Sans TVA' },
      ...(diagnostic.tax_justification ? [{ label: 'Justification fiscale', value: diagnostic.tax_justification }] : []),
    ],
    columns: [
      { label: 'Type', key: 'type', width: 72, formatted: true },
      { label: 'Désignation', key: 'description', width: 171 },
      { label: 'Quantité', key: 'quantity', width: 45, align: 'right', formatted:true },
      { label: 'Prix unitaire HT', key: 'unit_price', width: 62, align: 'right' },
      { label: 'Remise', key: 'discount', width: 49, align: 'right' },
      { label: 'TVA', key: 'tax_rate', width: 48, align: 'right', formatted:true },
      { label: 'Total HT', key: 'line_total', width: 64, align: 'right' },
    ],
    rows: items.map(item => ({
      ...item,
      type: item.item_type === 'part' ? 'Pièce' : 'Main-d’œuvre',
      quantity: documentNumber(Number(item.quantity)),
      tax_rate: internal||diagnostic.tax_mode === 'TAX_EXEMPT'?'—':documentPercent(item.tax_rate),
      unit_price: amount(item.unit_price),
      discount: amount(item.discount),
      line_total: amount(item.line_total),
    })),
    financialSummaryStyle:'invoice',
    financialSummary: [
      {label:internal?'Total estimatif HT':'Total HT avant remise globale',value:amount(Number(diagnostic.subtotal)+commercialDiscount)},
      ...(!internal&&commercialDiscount>0?[{label:'Remise commerciale globale',value:amount(commercialDiscount)}]:[]),
      ...(Number(diagnostic.quoted_diagnostic_deduction_ht)>0?[{label:'Déduction du diagnostic HT',value:amount(diagnostic.quoted_diagnostic_deduction_ht)}]:[]),
      {label:'Net HT',value:amount(Number(diagnostic.subtotal)-Number(diagnostic.quoted_diagnostic_deduction_ht??0))},
      ...(!internal?[{label:diagnostic.tax_mode==='TAX_EXEMPT'?'TVA — exonérée':items.length&&items.every(item=>Number(item.tax_rate)===Number(items[0]!.tax_rate))?`TVA ${documentPercent(items[0]!.tax_rate)}`:'TVA applicable',value:amount(diagnostic.tax_total)},{label:'TOTAL TTC',value:amount(diagnostic.total)}]:[]),
    ],
    marks,
    postMarksNote:internal?undefined:'NB: Ce devis ne tient pas compte des pièces défectueuses lors du démontage.',
  });
  return archiveBusinessDocument({
    sourceKey, documentType: internal?'Chiffrage d’intervention interne':'Devis / chiffrage SAV', entityType: internal?'vehicle':'customer',
    entityId: String(internal?diagnostic.vehicle_id:diagnostic.customer_id), agencyId, createdBy: actorId,
    fileName: `${internal?'chiffrage-interne':'devis-sav'}-${diagnostic.quotation_number}.pdf`, buffer,
    afterInsert: marks ? (connection, documentId) => snapshotResolvedMarks(connection, documentId, marks, actorId) : undefined,
    afterInsertOnly: true,
  });
}

export async function archiveProforma(id:string,actorId:string,marks?:ResolvedDocumentMarks|null){
 const sourceKey=`proforma:${id}:issued:v1`;
 const existing=await existingArchive(sourceKey);
 if(existing)return existing;
 const [row]=await query<RowDataPacket[]>('SELECT customer_id,agency_id,proforma_number,status FROM proformas WHERE id=?',[id]);
 if(!row||!['issued','expired'].includes(row.status))throw new HttpError(409,'Facture pro forma émise introuvable');
 const agencyId=String(row.agency_id);
 const resolved=marks===undefined?await resolveDocumentMarks({documentType:'PROFORMA',agencyId,actorId}):marks;
 return archiveBusinessDocument({
  sourceKey,documentType:'Facture pro forma',entityType:row.customer_id?'customer':'proforma',entityId:row.customer_id?String(row.customer_id):id,
  fileName:`proforma-${row.proforma_number}.pdf`,agencyId,createdBy:actorId,
  buffer:await renderProformaDocument(id,resolved),
  afterInsert:resolved?(connection,documentId)=>snapshotResolvedMarks(connection,documentId,resolved,actorId):undefined,
  afterInsertOnly:true,
 });
}
export async function archiveSaleOrder(id:string,createdBy:string|null,preparedMarks?:ResolvedDocumentMarks|null){const sourceKey=`sale:${id}:confirmed:v2`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>('SELECT id,sale_number,agency_id,status FROM sales WHERE id=?',[id]);if(!row||row.status!=='confirmed')throw new HttpError(409,'Vente confirmée introuvable');const marks=preparedMarks!==undefined?preparedMarks:createdBy?await resolveDocumentMarks({documentType:'SALE_ORDER',agencyId:String(row.agency_id),actorId:createdBy}):null;return archiveBusinessDocument({sourceKey,documentType:'Bon de commande',entityType:'sale',entityId:id,fileName:`bon-commande-${row.sale_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer:await renderSaleOrderDocument(id,marks),afterInsert:marks?async(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy!):undefined,afterInsertOnly:true})}
export async function archiveInvoice(id:string,createdBy:string|null,preparedMarks?:ResolvedDocumentMarks|null){const sourceKey=`invoice:${id}:issued:v2`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>('SELECT id,invoice_number,agency_id,status,invoice_type,repair_order_id,service_diagnostic_id FROM invoices WHERE id=?',[id]);if(!row||!['issued','partially_paid','paid'].includes(row.status))throw new HttpError(409,'Facture émise introuvable');const mandatory=row.invoice_type==='parts'||row.invoice_type==='workshop'||row.repair_order_id!=null||row.service_diagnostic_id!=null;const marks=preparedMarks===undefined&&createdBy?await (mandatory?resolveMandatoryDocumentMarks:resolveDocumentMarks)({documentType:'INVOICE',agencyId:String(row.agency_id),actorId:createdBy}):preparedMarks;if(mandatory&&!marks)throw new HttpError(409,'Émission bloquée : signature et cachet de la facture SAV ou Magasin absents');await businessArchiveTestHooks.beforeBusinessPdfRender?.('Facture client');return archiveBusinessDocument({sourceKey,documentType:'Facture client',entityType:'invoice',entityId:id,fileName:`facture-${row.invoice_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer:await renderInvoiceDocument(id,marks),afterInsert:marks?async(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy!):undefined,afterInsertOnly:true})}
export async function archivePayment(id:string,createdBy:string|null){const sourceKey=`payment:${id}:confirmed:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT p.id,p.invoice_id,p.payment_number,p.status,p.amount,p.payment_date,p.reference,i.invoice_number,i.agency_id,i.currency_code,pm.name payment_method,CONCAT_WS(' ',u.first_name,u.last_name) received_by_name,COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),i.third_party_customer_name) customer_name FROM payments p JOIN invoices i ON i.id=p.invoice_id LEFT JOIN customers c ON c.id=p.customer_id JOIN payment_methods pm ON pm.id=p.payment_method_id LEFT JOIN users u ON u.id=p.received_by WHERE p.id=?`,[id]);if(!row||row.status!=='confirmed')throw new HttpError(409,'Paiement confirmé introuvable');const marks=createdBy?await resolveDocumentMarks({documentType:'PAYMENT_RECEIPT',agencyId:String(row.agency_id),actorId:createdBy}):null;return archiveBusinessDocument({sourceKey,documentType:'Reçu de paiement',entityType:'invoice',entityId:String(row.invoice_id),fileName:`recu-${row.payment_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer:await renderPaymentReceiptData(row,undefined,marks),afterInsert:marks?async(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy!):undefined,afterInsertOnly:true})}
export async function archiveDelivery(id:string,createdBy:string|null){const[row]=await query<RowDataPacket[]>('SELECT id,delivery_number,agency_id,status FROM deliveries WHERE id=?',[id]);if(!row||row.status!=='delivered')throw new HttpError(409,'Livraison finalisée introuvable');return archiveBusinessDocument({sourceKey:`delivery:${id}:finalized:v2`,documentType:'PV livraison',entityType:'delivery',entityId:id,fileName:`pv-${row.delivery_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer:await renderDeliveryDocument(id),afterInsert:async(connection,documentId)=>{await connection.execute(`INSERT IGNORE INTO document_mark_snapshots(document_id,document_context,signer_user_id,signature_version_id,signature_identity_snapshot,signature_hash,stamp_id,stamp_version_id,stamp_identity_snapshot,stamp_hash,applied_by) SELECT ?, 'DELIVERY_REPORT',ds.signed_by,ds.user_signature_version_id,CONCAT_WS(' ',u.first_name,u.last_name),us.file_hash,st.id,ds.service_stamp_version_id,st.name,sv.file_hash,ds.signed_by FROM delivery_signatures ds LEFT JOIN users u ON u.id=ds.signed_by LEFT JOIN user_signature_versions us ON us.id=ds.user_signature_version_id LEFT JOIN service_stamp_versions sv ON sv.id=ds.service_stamp_version_id LEFT JOIN service_stamps st ON st.id=sv.stamp_id WHERE ds.delivery_id=? AND (ds.user_signature_version_id IS NOT NULL OR ds.service_stamp_version_id IS NOT NULL)`,[documentId,id])}})}
export async function archiveDeliveryInTransaction(connection:PoolConnection,id:string,createdBy:string|null){const[rows]=await connection.execute<RowDataPacket[]>('SELECT id,delivery_number,agency_id,status FROM deliveries WHERE id=?',[id]),row=rows[0];if(!row||row.status!=='delivered')throw new HttpError(409,'Livraison finalisée introuvable');const buffer=await renderDeliveryDocument(id,connection),file={originalName:`pv-${row.delivery_number}.pdf`,mimeType:'application/pdf',buffer},stored=await storeDocument(file,String(row.agency_id)),hash=documentHash(buffer);try{if(process.env.NODE_ENV==='test')await businessArchiveTestHooks.afterDeliveryFileStored?.(stored.absolute);const[result]=await connection.execute<ResultSetHeader>(`INSERT INTO documents(uploaded_by,origin,source_key,title,document_type,file_name,file_url,mime_type,file_size,version,entity_type,entity_id,agency_id,concession_id,is_archived,file_hash) SELECT ?,'generated',?,?,?,?,?,?,?,1,'delivery',?,a.id,a.concession_id,FALSE,? FROM agencies a WHERE a.id=?`,[createdBy,`delivery:${id}:finalized:v2`,file.originalName,'PV livraison',file.originalName,`ged:${stored.storageKey}`,'application/pdf',buffer.length,id,hash,row.agency_id]);const documentId=String(result.insertId);await connection.execute(`INSERT INTO document_mark_snapshots(document_id,document_context,signer_user_id,signature_version_id,signature_identity_snapshot,signature_hash,stamp_id,stamp_version_id,stamp_identity_snapshot,stamp_hash,applied_by) SELECT ?, 'DELIVERY_REPORT',ds.signed_by,ds.user_signature_version_id,CONCAT_WS(' ',u.first_name,u.last_name),us.file_hash,st.id,ds.service_stamp_version_id,st.name,sv.file_hash,ds.signed_by FROM delivery_signatures ds LEFT JOIN users u ON u.id=ds.signed_by LEFT JOIN user_signature_versions us ON us.id=ds.user_signature_version_id LEFT JOIN service_stamp_versions sv ON sv.id=ds.service_stamp_version_id LEFT JOIN service_stamps st ON st.id=sv.stamp_id WHERE ds.delivery_id=? AND (ds.user_signature_version_id IS NOT NULL OR ds.service_stamp_version_id IS NOT NULL)`,[documentId,id]);return{documentId,absolute:stored.absolute,agencyId:String(row.agency_id)}}catch(error){await unlink(stored.absolute).catch(()=>undefined);throw error}}
export async function archiveCreditNote(id:string,createdBy:string|null){const sourceKey=`credit-note:${id}:issued:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT cn.*,i.invoice_number,i.agency_id,i.currency_code,COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),i.third_party_customer_name) customer_name FROM credit_notes cn JOIN invoices i ON i.id=cn.invoice_id LEFT JOIN customers c ON c.id=cn.customer_id WHERE cn.id=?`,[id]);if(!row||!['issued','applied'].includes(String(row.status)))throw new HttpError(409,'Avoir émis introuvable');const buffer=await renderBusinessPdf('Avoir client',[["Numéro",row.credit_note_number],["Facture d’origine",row.invoice_number],["Client",row.customer_name],["Date",row.issue_date],["Montant",formatDocumentAmount(row.amount,String(row.currency_code))],["Motif",row.reason]]);return archiveBusinessDocument({sourceKey,documentType:'Avoir client',entityType:'invoice',entityId:String(row.invoice_id),fileName:`avoir-${row.credit_note_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer})}
export async function archivePaymentRefund(id:string,createdBy:string|null,version='v1'){const sourceKey=`payment-refund:${id}:finalized:${version}`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT pr.*,p.payment_number,pm.name payment_method,i.invoice_number,i.currency_code,i.agency_id,cn.credit_note_number,COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),i.third_party_customer_name) customer_name FROM payment_refunds pr JOIN payments p ON p.id=pr.payment_id JOIN payment_methods pm ON pm.id=p.payment_method_id JOIN invoices i ON i.id=pr.invoice_id LEFT JOIN customers c ON c.id=p.customer_id JOIN credit_notes cn ON cn.id=pr.credit_note_id WHERE pr.id=?`,[id]);if(!row)throw new HttpError(409,'Remboursement finalisé introuvable');const buffer=await renderAgencyBusinessPdf(String(row.agency_id),'Justificatif de remboursement',[["Référence",`RMB-${id}`],["Bénéficiaire",row.customer_name],["Facture",row.invoice_number],["Paiement d’origine",row.payment_number],["Avoir",row.credit_note_number],["Montant",formatDocumentAmount(row.amount,String(row.currency_code))],["Moyen d’origine",row.payment_method],["Motif",row.reason],["Date",row.refunded_at]]);return archiveBusinessDocument({sourceKey,documentType:'Justificatif de remboursement',entityType:'invoice',entityId:String(row.invoice_id),fileName:`remboursement-${id}.pdf`,agencyId:String(row.agency_id),createdBy,buffer})}
export async function archiveCancellation(type:'invoice'|'sale'|'payment',id:string,createdBy:string|null,version='v1'){const sourceKey=`cancellation:${type}:${id}:finalized:${version}`,existing=await existingArchive(sourceKey);if(existing)return existing;let row:RowDataPacket|undefined,entityType:'invoice'|'sale'='invoice',entityId=id,agencyId='',reference='';if(type==='invoice'){[row]=await query<RowDataPacket[]>(`SELECT i.*,COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),i.third_party_customer_name) customer_name FROM invoices i LEFT JOIN customers c ON c.id=i.customer_id WHERE i.id=? AND i.status='cancelled'`,[id]);reference=String(row?.invoice_number??'');agencyId=String(row?.agency_id??'')}else if(type==='sale'){[row]=await query<RowDataPacket[]>(`SELECT s.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name FROM sales s JOIN customers c ON c.id=s.customer_id WHERE s.id=? AND s.status='cancelled'`,[id]);reference=String(row?.sale_number??'');agencyId=String(row?.agency_id??'');entityType='sale'}else{[row]=await query<RowDataPacket[]>(`SELECT p.*,pc.reason cancellation_reason,pc.cancelled_at,i.invoice_number,i.agency_id,i.currency_code,COALESCE(c.company_name,NULLIF(CONCAT_WS(' ',c.first_name,c.last_name),''),i.third_party_customer_name) customer_name FROM payments p JOIN payment_cancellations pc ON pc.payment_id=p.id JOIN invoices i ON i.id=p.invoice_id LEFT JOIN customers c ON c.id=p.customer_id WHERE p.id=? ORDER BY pc.id DESC LIMIT 1`,[id]);reference=String(row?.payment_number??'');agencyId=String(row?.agency_id??'');entityId=String(row?.invoice_id??'')}if(!row)throw new HttpError(409,'Annulation finalisée introuvable');const fileType={invoice:'facture',sale:'vente',payment:'paiement'}[type];const buffer=await renderAgencyBusinessPdf(agencyId,'Justificatif d’annulation',[["Référence",reference],["Type d’opération",type],["Client",row.customer_name],["Montant",formatDocumentAmount(row.total??row.amount,String(row.currency_code??'XAF'))],["Motif",row.cancellation_reason??row.notes],["Date",documentDate(row.cancelled_at??row.updated_at)]]);return archiveBusinessDocument({sourceKey,documentType:'Justificatif d’annulation',entityType,entityId,fileName:`annulation-${fileType}-${reference||id}.pdf`,agencyId,createdBy,buffer})}
export async function archiveRepairQualityControl(repairOrderId:string,createdBy:string|null,marks?:ResolvedDocumentMarks|null){const[row]=await query<RowDataPacket[]>(`SELECT qc.*,ro.order_number,ro.agency_id,v.vin FROM repair_quality_controls qc JOIN repair_orders ro ON ro.id=qc.repair_order_id JOIN vehicles v ON v.id=ro.vehicle_id WHERE qc.repair_order_id=? AND qc.result='passed' ORDER BY qc.controlled_at DESC,qc.id DESC LIMIT 1`,[repairOrderId]);if(!row)throw new HttpError(409,'Contrôle qualité validé introuvable');const sourceKey=`repair-order:${repairOrderId}:quality-control:${row.id}:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const buffer=await renderAgencyBusinessPdf(String(row.agency_id),'Contrôle qualité atelier',[["Ordre de réparation",row.order_number],["VIN",row.vin],["Travaux prévus terminés",row.planned_work_completed?'Oui':'Non'],["Défaut corrigé",row.defect_corrected?'Oui':'Non'],["Essai routier",row.road_test_performed?'Oui':'Non'],["Absence de fuite",row.no_leaks?'Oui':'Non'],["Niveaux contrôlés",row.levels_checked?'Oui':'Non'],["Propreté contrôlée",row.cleanliness_checked?'Oui':'Non'],["Résultat",row.result],["Observations",row.observations],["Date",row.controlled_at]],[],marks);return archiveBusinessDocument({sourceKey,documentType:'Contrôle qualité atelier',entityType:'repair_order',entityId:repairOrderId,fileName:`controle-qualite-${row.order_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer,afterInsert:marks&&createdBy?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy):undefined,afterInsertOnly:true})}
export async function archiveRepairHandover(repairOrderId:string,createdBy:string|null,preparedMarks?:ResolvedDocumentMarks|null){const[row]=await query<RowDataPacket[]>(`SELECT h.*,ro.order_number,ro.agency_id,ro.mileage_in,v.vin,v.registration_number FROM repair_order_handovers h JOIN repair_orders ro ON ro.id=h.repair_order_id JOIN vehicles v ON v.id=ro.vehicle_id WHERE h.repair_order_id=? ORDER BY h.handed_over_at DESC,h.id DESC LIMIT 1`,[repairOrderId]);if(!row)throw new HttpError(409,'Restitution finalisée introuvable');const sourceKey=`repair-order:${repairOrderId}:handover:${row.id}:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const signer=String(row.handed_over_by??'');const marks=preparedMarks===undefined?await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_HANDOVER',agencyId:String(row.agency_id),actorId:signer}):preparedMarks;const buffer=await renderAgencyBusinessPdf(String(row.agency_id),'Bon de restitution véhicule',[["Ordre de réparation",row.order_number],["Client",row.customer_name],["VIN",row.vin],["Immatriculation",row.registration_number],["Kilométrage entrée",row.mileage_in],["Kilométrage sortie",row.mileage_out],["Type de restitution",row.handover_type],["Observations",row.observations],["Date",row.handed_over_at]],[],marks);return archiveBusinessDocument({sourceKey,documentType:'Bon de restitution véhicule',entityType:'repair_order',entityId:repairOrderId,fileName:`restitution-${row.order_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy??signer):undefined,afterInsertOnly:true})}
export async function archiveTestDrive(id:string,createdBy:string|null){const sourceKey=`showroom-test-drive:${id}:completed:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT td.*,v.vin,v.registration_number,v.stock_number,CONCAT_WS(' ',u.first_name,u.last_name) advisor_name FROM showroom_test_drives td JOIN vehicles v ON v.id=td.vehicle_id LEFT JOIN users u ON u.id=td.advisor_id WHERE td.id=? AND td.status='completed'`,[id]);if(!row)throw new HttpError(409,'Essai finalisé introuvable');const buffer=await renderAgencyBusinessPdf(String(row.agency_id),'Fiche d’essai véhicule',[["Référence",`ESSAI N° ${id}`],["Conducteur",row.driver_name],["Téléphone",row.driver_phone],["Permis",row.license_number],["Véhicule",row.stock_number],["VIN",row.vin],["Immatriculation",row.registration_number],["Kilométrage départ",row.mileage_out],["Kilométrage retour",row.mileage_in],["Début",row.started_at],["Retour",row.returned_at],["Avis client",row.customer_feedback],["Conseiller",row.advisor_name]]);return archiveBusinessDocument({sourceKey,documentType:'Fiche essai véhicule',entityType:'showroom_test_drive',entityId:id,fileName:`fiche-essai-${id}.pdf`,agencyId:String(row.agency_id),createdBy,buffer})}
export async function archivePurchaseReceipt(id:string,createdBy:string|null,preparedMarks?:ResolvedDocumentMarks|null){const sourceKey=`parts-purchase-receipt:${id}:finalized:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT r.*,po.order_number,s.name supplier_name,l.name location_name FROM purchase_order_receipts r JOIN purchase_orders po ON po.id=r.purchase_order_id JOIN suppliers s ON s.id=po.supplier_id LEFT JOIN locations l ON l.id=r.location_id WHERE r.id=?`,[id]);if(!row)throw new HttpError(409,'Réception de pièces finalisée introuvable');const signer=String(row.received_by??'');const marks=preparedMarks===undefined?await resolveMandatoryDocumentMarks({documentType:'PARTS_PURCHASE_RECEIPT',agencyId:String(row.agency_id),actorId:signer}):preparedMarks;const items=await query<RowDataPacket[]>(`SELECT p.reference,p.name,ri.quantity FROM purchase_order_receipt_items ri JOIN parts p ON p.id=ri.part_id WHERE ri.receipt_id=? ORDER BY ri.id`,[id]),buffer=await renderAgencyBusinessPdf(String(row.agency_id),'Bon de réception de pièces',[["Réception",row.receipt_number],["Commande",row.order_number],["Fournisseur",row.supplier_name],["Emplacement",row.location_name],["Date",row.received_at],["Notes",row.notes]],items.map(x=>`${x.reference} — ${x.name} : ${x.quantity}`),marks);return archiveBusinessDocument({sourceKey,documentType:'Bon de réception de pièces',entityType:'purchase_order_receipt',entityId:id,fileName:`reception-pieces-${row.receipt_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy??signer):undefined,afterInsertOnly:true})}
export async function archivePartMovement(id:string,createdBy:string|null,preparedMarks?:ResolvedDocumentMarks|null){const sourceKey=`part-movement:${id}:posted:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT pm.*,p.reference,p.name part_name,l.name location_name,a.name agency_name,CONCAT_WS(' ',u.first_name,u.last_name) performed_name FROM part_movements pm JOIN parts p ON p.id=pm.part_id JOIN agencies a ON a.id=pm.agency_id LEFT JOIN locations l ON l.id=pm.location_id LEFT JOIN users u ON u.id=pm.performed_by WHERE pm.id=?`,[id]);if(!row)throw new HttpError(409,'Mouvement de pièce finalisé introuvable');const signer=String(row.performed_by??'');
 const marks=preparedMarks===undefined?await resolveMandatoryDocumentMarks({documentType:'PARTS_MOVEMENT',agencyId:String(row.agency_id),actorId:signer}):preparedMarks;
 const buffer=await renderAgencyBusinessPdf(String(row.agency_id),'Bon de mouvement de pièce',[["Mouvement",`MVT-PI-${id}`],["Pièce",`${row.reference} — ${row.part_name}`],["Agence",row.agency_name],["Emplacement",row.location_name],["Type",row.movement_type],["Quantité",row.quantity],["Stock avant",row.stock_before],["Stock après",row.stock_after],["Référence",`${row.reference_type??''} ${row.reference_id??''}`],["Motif",row.reason],["Effectué par",row.performed_name],["Date",row.moved_at]],[],marks);return archiveBusinessDocument({sourceKey,documentType:'Bon de mouvement de pièce',entityType:'part_movement',entityId:id,fileName:`mouvement-piece-${id}.pdf`,agencyId:String(row.agency_id),createdBy,buffer,afterInsert:marks?(c,documentId)=>snapshotResolvedMarks(c,documentId,marks,createdBy??signer):undefined,afterInsertOnly:true})}
export async function archiveVehicleMovement(id:string,createdBy:string|null){const sourceKey=`vehicle-movement:${id}:posted:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT vm.*,v.stock_number,v.vin,fa.name from_agency,ta.name to_agency,fl.name from_location,tl.name to_location,CONCAT_WS(' ',u.first_name,u.last_name) performed_name,COALESCE(vm.to_agency_id,vm.from_agency_id,v.agency_id) archive_agency_id FROM vehicle_movements vm JOIN vehicles v ON v.id=vm.vehicle_id LEFT JOIN agencies fa ON fa.id=vm.from_agency_id LEFT JOIN agencies ta ON ta.id=vm.to_agency_id LEFT JOIN vehicle_locations fl ON fl.id=vm.from_vehicle_location_id LEFT JOIN vehicle_locations tl ON tl.id=vm.to_vehicle_location_id LEFT JOIN users u ON u.id=vm.performed_by WHERE vm.id=?`,[id]);if(!row)throw new HttpError(409,'Mouvement véhicule finalisé introuvable');const buffer=await renderAgencyBusinessPdf(String(row.archive_agency_id),row.movement_type==='entry'?'Bon de réception véhicule':'Bon de mouvement véhicule',[["Mouvement",`MVT-VH-${id}`],["Référence stock",row.stock_number],["VIN",row.vin],["Type",row.movement_type],["Origine",row.from_location??row.from_agency],["Destination",row.to_location??row.to_agency],["Motif",row.reason],["Effectué par",row.performed_name],["Date",row.moved_at]]);return archiveBusinessDocument({sourceKey,documentType:row.movement_type==='entry'?'Bon de réception véhicule':'Bon de mouvement véhicule',entityType:'vehicle_movement',entityId:id,fileName:`mouvement-vehicule-${id}.pdf`,agencyId:String(row.archive_agency_id),createdBy,buffer})}
export async function archiveAccountingEntry(id:string,createdBy:string|null){
  const sourceKey=`accounting-entry:${id}:posted:v1`,existing=await existingArchive(sourceKey);
  if(existing)return existing;
  const[row]=await query<RowDataPacket[]>(`SELECT e.*,j.code journal_code,j.name journal_name,ag.name agency_name
    FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id
    LEFT JOIN agencies ag ON ag.id=e.agency_id
    WHERE e.id=? AND e.status IN('POSTED','REVERSED')`,[id]);
  if(!row||row.agency_id==null)throw new HttpError(409,'Écriture comptabilisée avec agence introuvable');
  const lines=await query<RowDataPacket[]>(`SELECT l.*,a.number account_number,a.label account_label
    FROM accounting_entry_lines l JOIN accounting_accounts a ON a.id=l.account_id
    WHERE l.entry_id=? ORDER BY l.line_order`,[id]);
  const amount=(value:unknown)=>formatDocumentAmount(value,row.currency_code);
  const debit=lines.reduce((total,line)=>total+Number(line.debit),0);
  const credit=lines.reduce((total,line)=>total+Number(line.credit),0);
  const fields=[
    {label:'Numéro',value:row.entry_number??'Non numérotée'},
    {label:'Référence',value:row.draft_reference},
    {label:'Journal',value:`${row.journal_code} — ${row.journal_name}`},
    {label:'Agence',value:row.agency_name},
    {label:'Date comptable',value:documentDate(row.accounting_date),formatted:true},
    {label:'Libellé',value:row.label},
    {label:'Préparée par',value:row.created_by?`Utilisateur n° ${row.created_by}`:'Non renseigné'},
    {label:'Créée le',value:row.created_at?documentDate(row.created_at):'Non renseigné',formatted:true},
    {label:'Validée par',value:row.validated_by?`Utilisateur n° ${row.validated_by}`:'Non renseigné'},
    {label:'Validée le',value:row.validated_at?documentDate(row.validated_at):'Non renseigné',formatted:true},
    {label:'Comptabilisée par',value:row.posted_by?`Utilisateur n° ${row.posted_by}`:'Non renseigné'},
    {label:'Comptabilisée le',value:row.posted_at?documentDate(row.posted_at):'Non renseigné',formatted:true},
    ...(row.source_type&&row.source_type!=='MANUAL'?[{label:'Référence de génération automatique',value:row.external_reference??row.source_key??'Non renseignée',formatted:true}]:[]),
    {label:'Total des débits',value:amount(debit),formatted:true},
    {label:'Total des crédits',value:amount(credit),formatted:true},
    {label:'Écart comptable',value:amount(Math.abs(debit-credit)),formatted:true},
  ];
  const buffer=await renderOfficialRecord({
    identity:await getBusinessIdentity(String(row.agency_id)),title:'PIÈCE COMPTABLE',
    reference:String(row.entry_number??row.draft_reference??id),fields,wrapRows:true,
    columns:[
      {label:'Compte',key:'account',width:130},
      {label:'Libellé',key:'label',width:191},
      {label:'Débit',key:'debit',width:95,align:'right',formatted:true},
      {label:'Crédit',key:'credit',width:95,align:'right',formatted:true},
    ],
    rows:lines.map(line=>({account:`${line.account_number} — ${line.account_label}`,label:line.label,debit:amount(line.debit),credit:amount(line.credit)})),
  });
  return archiveBusinessDocument({sourceKey,documentType:'Pièce comptable',entityType:'accounting_entry',entityId:id,fileName:`piece-comptable-${row.entry_number??id}.pdf`,agencyId:String(row.agency_id),createdBy,buffer});
}
export async function archiveBankStatement(id:string,createdBy:string|null){const sourceKey=`bank-statement:${id}:validated:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>(`SELECT ta.agency_id FROM bank_statements bs JOIN treasury_accounts ta ON ta.id=bs.account_id WHERE bs.id=? AND bs.status='VALIDATED'`,[id]);if(!row||row.agency_id==null)throw new HttpError(409,'Relevé bancaire validé avec agence introuvable');const buffer=await renderBankReconciliationPdf(id);return archiveBusinessDocument({sourceKey,documentType:'État de rapprochement bancaire',entityType:'bank_statement',entityId:id,fileName:`rapprochement-bancaire-${id}.pdf`,agencyId:String(row.agency_id),createdBy,buffer})}
export async function archiveVehicleReturn(id:string,createdBy:string|null){const sourceKey=`vehicle-return:${id}:closed:v1`,existing=await existingArchive(sourceKey);if(existing)return existing;const[row]=await query<RowDataPacket[]>('SELECT * FROM post_delivery_vehicle_returns WHERE id=?',[id]);if(!row||row.status!=='CLOSED')throw new HttpError(409,'Retour clôturé introuvable');const deductions=await query<RowDataPacket[]>('SELECT label,amount FROM post_delivery_vehicle_return_deductions WHERE return_id=? ORDER BY id',[id]),lines=[...deductions.map(x=>`Retenue — ${x.label}: ${formatDocumentAmount(x.amount,String(row.currency_code))}`),`Avoirs: ${formatDocumentAmount(row.credited_amount,String(row.currency_code))}`,`Remboursements: ${formatDocumentAmount(row.refunded_amount,String(row.currency_code))}`,`Décision stock: ${row.stock_decision}`];const buffer=await renderBusinessPdf('Procès-verbal de retour post-livraison',[["Dossier",row.return_number],["Livraison",row.delivery_number_snapshot],["Vente",row.sale_number_snapshot],["Client",row.customer_name_snapshot],["Véhicule",row.vehicle_label_snapshot],["VIN",row.vin_snapshot],["Kilométrage retour",row.return_mileage],["Décision",row.decision_comment]],lines);return archiveBusinessDocument({sourceKey,documentType:'PV retour véhicule',entityType:'vehicle_return',entityId:id,fileName:`retour-${row.return_number}.pdf`,agencyId:String(row.agency_id),createdBy,buffer})}
