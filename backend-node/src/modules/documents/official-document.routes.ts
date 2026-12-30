import {renderBankReconciliationPdf} from './bank-reconciliation-document.js';
import {formatDocumentAmount} from './document-money.js';
import {vehicleImageCollectionSql} from '../vehicles/vehicle-image-collection.js';
import { vehicleDocumentStatusLabel,stockMovementLabel } from '../../shared/business-labels.js';
import{Router,type Request,type Response}from'express';
import type{RowDataPacket}from'mysql2/promise';
import{query}from'../../config/database.js';
import{asyncHandler}from'../../middleware/error-handler.js';
import{HttpError}from'../../shared/http-error.js';
import{assertAgencyBusinessPermission,requireAgencyPermission as permit}from'../rbac/agency-authorization.js';
import{getBusinessIdentity}from'../settings/setting-resolver.js';
import*as accountingEntries from'../accounting/accounting-entry.service.js';
import*as bankReconciliation from'../treasury/bank-reconciliation.service.js';
import{renderAccountingTable}from'../accounting/accounting-document.js';
import{renderOfficialRecord,type OfficialColumn,type OfficialField}from'./official-record-document.js';
import {vehicleScope} from '../vehicles/vehicle.routes.js';
import {renderVehicleInventory} from './vehicle-inventory-document.js';
import {documentDate,documentNumber} from './vehicle-document-specs.js';
import{resolveMandatoryDocumentMarks,resolveDocumentMarks}from'../document-marks/document-mark-policy.service.js';
import{historicalBusinessPdf}from'./business-document.service.js';

export const officialDocumentRouter=Router();
const rid=(raw:unknown)=>{const value=String(raw??'');if(!/^[1-9]\d*$/.test(value))throw new HttpError(400,'Identifiant invalide');return value};
const agency=(request:Request)=>{const value=String(request.agencyRbac?.activeAgencyId??'');if(!value)throw new HttpError(403,'Aucune agence active');return value};
const send=(response:Response,buffer:Buffer,fileName:string)=>{response.setHeader('Content-Type','application/pdf');response.setHeader('Content-Disposition',`inline; filename="${fileName.replace(/[^a-zA-Z0-9._-]/g,'-')}"`);response.end(buffer)};
const identity=(request:Request)=>getBusinessIdentity(agency(request));
const marks=(request:Request,documentType:string,actorId=request.user!.sub)=>(documentType==='PARTS_INVENTORY'?resolveDocumentMarks:resolveMandatoryDocumentMarks)({
  documentType,agencyId:agency(request),actorId,
  selectedStampId:request.query.stampId==null?null:rid(request.query.stampId),
});

const own=(request:Request,permission:string,owner:unknown)=>request.rbac?.permissions.get(permission)!=='OWN'||String(owner??'')===String(request.user?.sub??'');
const record=async(sql:string,params:unknown[],message:string)=>{const[row]=await query<RowDataPacket[]>(sql,params as any[]);if(!row)throw new HttpError(404,message);return row};
const person=(row:any)=>row.company_name||[row.first_name,row.last_name].filter(Boolean).join(' ')||'—';
const customerClassifications:Record<string,string>={occasional:'Occasionnel',regular:'Régulier',vip:'VIP',at_risk:'À risque'};
const baseVehicle=`CONCAT_WS(' ',b.name,m.name,ve.name)`;
const prospectNumber=new Intl.NumberFormat('fr-CG',{maximumFractionDigits:2});
const prospectBudget=(raw:unknown)=>{
 if(raw==null||String(raw).trim()==='')return 'Non renseigné';
 const amount=Number(raw);
 return Number.isFinite(amount)?`${prospectNumber.format(amount).replace(/[\u00a0\u202f]/g,' ')} FCFA`:'Non renseigné';
};

officialDocumentRouter.get('/leads/:id/official-pdf',permit('crm.prospect.view'),asyncHandler(async(request,response)=>{const id=rid(request.params.id),row=await record(`SELECT l.*,o.title,o.stage,o.expected_value,o.probability,o.expected_close_date,COALESCE(l.notes,o.notes) prospect_notes,CONCAT_WS(' ',u.first_name,u.last_name) assigned_name FROM leads l JOIN opportunities o ON o.lead_id=l.id LEFT JOIN users u ON u.id=l.assigned_user_id WHERE l.id=? AND l.agency_id=?`,[id,agency(request)],'Prospect introuvable');if(!own(request,'crm.prospect.view',row.assigned_user_id))throw new HttpError(404,'Prospect introuvable');send(response,await renderOfficialRecord({identity:await identity(request),title:'FICHE PROSPECT',reference:`PROSPECT N° ${id}`,fields:[['Nom / raison sociale',person(row)],['Catégorie',row.lead_type],['Téléphone',row.phone],['E-mail',row.email],['Source',row.source],['Priorité',row.priority],['Statut',row.status],['Étape',row.stage],['Véhicule recherché / besoin',row.title],['Budget du client',prospectBudget(row.expected_value)],['Probabilité',row.probability==null?'Non renseignée':`${prospectNumber.format(Number(row.probability))} %`],['Échéance prévue',row.expected_close_date],['Commercial',row.assigned_name]].map(([label,value])=>({label:String(label),value})),longText:{title:'NOTES',text:String(row.prospect_notes??'').trim()||'Aucune note renseignée'}}),'fiche-prospect-'+id+'.pdf')}));

officialDocumentRouter.get('/customers/:id/official-pdf',permit('customers.view'),asyncHandler(async(request,response)=>{const id=rid(request.params.id),row=await record(`SELECT c.*,CONCAT_WS(' ',u.first_name,u.last_name) assigned_name FROM customers c LEFT JOIN users u ON u.id=c.assigned_user_id WHERE c.id=? AND c.agency_id=?`,[id,agency(request)],'Client introuvable');if(!own(request,'customers.view',row.assigned_user_id))throw new HttpError(404,'Client introuvable');send(response,await renderOfficialRecord({identity:await identity(request),title:'FICHE CLIENT',reference:String(row.customer_code),fields:[['Client',person(row)],['Type',row.customer_type],['Téléphone',row.phone],['Téléphone secondaire',row.secondary_phone],['E-mail',row.email],['Adresse',[row.address,row.postal_code,row.city,row.country].filter(Boolean).join(', ')],['NIU client',row.tax_identifier],['Segment',row.segment],['Classification',customerClassifications[String(row.classification)]],['Conseiller',row.assigned_name],['Créé le',row.created_at]].map(([label,value])=>({label:String(label),value})),longText:{title:'NOTES',text:String(row.notes??'').trim()||'Aucune note renseignée'}}),'fiche-client-'+row.customer_code+'.pdf')}));

officialDocumentRouter.get('/showroom/:id/visit-pdf',permit('showroom.view'),asyncHandler(async(request,response)=>{const id=rid(request.params.id),row=await record(`SELECT sv.*,${baseVehicle} vehicle_label,v.vin,CONCAT_WS(' ',u.first_name,u.last_name) assigned_name,CONCAT_WS(' ',g.first_name,g.last_name) greeted_name FROM showroom_visits sv LEFT JOIN vehicles v ON v.id=sv.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN users u ON u.id=sv.assigned_user_id LEFT JOIN users g ON g.id=sv.greeted_by WHERE sv.id=? AND sv.agency_id=?`,[id,agency(request)],'Visite showroom introuvable');if(!own(request,'showroom.view',row.assigned_user_id??row.greeted_by))throw new HttpError(404,'Visite showroom introuvable');send(response,await renderOfficialRecord({identity:await identity(request),title:'FICHE DE VISITE SHOWROOM',reference:`VISITE N° ${id}`,fields:[['Visiteur',row.visitor_name],['Téléphone',row.phone],['Motif',row.reason],['Modèle souhaité',row.preferred_model],['Véhicule',row.vehicle_label],['VIN',row.vin],['Arrivée',row.arrival_at],['Statut',row.status],['Issue',row.outcome],['Conseiller',row.assigned_name],['Accueil',row.greeted_name],['Notes',row.notes]].map(([label,value])=>({label:String(label),value}))}),'visite-showroom-'+id+'.pdf')}));

officialDocumentRouter.get('/showroom/test-drives/:id/pdf',permit('showroom.view'),asyncHandler(async(request,response)=>{const id=rid(request.params.id),row=await record(`SELECT td.*,CONCAT_WS(' ',COALESCE(b.name,v.identity_brand),COALESCE(m.name,v.identity_model),COALESCE(ve.name,v.identity_version)) vehicle_label,v.vin,v.registration_number,CONCAT_WS(' ',u.first_name,u.last_name) advisor_name FROM showroom_test_drives td JOIN vehicles v ON v.id=td.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN users u ON u.id=td.advisor_id WHERE td.id=? AND td.agency_id=?`,[id,agency(request)],'Essai introuvable');if(!own(request,'showroom.view',row.advisor_id))throw new HttpError(404,'Essai introuvable');const archived=await historicalBusinessPdf(`showroom-test-drive:${id}:completed:v1`);if(archived)return send(response,archived,'fiche-essai-'+id+'.pdf');send(response,await renderOfficialRecord({identity:await identity(request),title:'FICHE D’ESSAI VÉHICULE',reference:`ESSAI N° ${id}`,fields:[['Conducteur',row.driver_name],['Téléphone',row.driver_phone],['Permis',row.license_number],['Véhicule',row.vehicle_label],['VIN',row.vin],['Immatriculation',row.registration_number],['Kilométrage départ',row.mileage_out],['Kilométrage retour',row.mileage_in],['Début',row.started_at],['Retour',row.returned_at],['Statut',row.status],['Retour client',row.customer_feedback],['Notes internes',row.internal_notes],['Conseiller',row.advisor_name]].map(([label,value])=>({label:String(label),value})),signatureLabels:['Conducteur','Conseiller']}),'fiche-essai-'+id+'.pdf')}));

officialDocumentRouter.get('/vehicles/inventory/pdf',permit('vehicles.view'),asyncHandler(async(request,response)=>{
  const scope=vehicleScope(request,'vehicles.view');
  const text=(key:string,max=120)=>typeof request.query[key]==='string'?String(request.query[key]).trim().slice(0,max):'',where=[scope.sql,'v.archived_at IS NULL','v.is_commercial_stock=TRUE'],params:any[]=[...scope.params],status=text('status'),view=text('view')||'active';
  const statuses=['ordered','in_transit','received','preparation','available','demo','reserved','sold','delivered'];if(status&&!statuses.includes(status))throw new HttpError(400,'Filtre statut invalide');if(status){where.push('v.status=?');params.push(status)}else if(view==='active')where.push("v.status NOT IN('sold','delivered')");else if(view==='sold')where.push("v.status IN('sold','delivered')");else if(view!=='all')throw new HttpError(400,'Vue inventaire invalide');
  const receiptExists=`EXISTS(SELECT 1 FROM vehicle_order_receipts vor WHERE vor.vehicle_order_id=v.vehicle_order_id AND JSON_CONTAINS(vor.vehicle_ids,JSON_QUOTE(CAST(v.id AS CHAR))))`;
  const presence=text('presence');if(presence==='physical')where.push(`(v.vehicle_order_id IS NULL AND v.entry_date IS NOT NULL OR v.vehicle_order_id IS NOT NULL AND ${receiptExists})`);else if(presence==='ordered')where.push(`(v.vehicle_order_id IS NOT NULL AND NOT ${receiptExists})`);else if(presence)throw new HttpError(400,'Filtre de présence invalide');
  for(const[key,column,label]of[['brandId','COALESCE(b.id,vo.brand_id)','marque'],['modelId','COALESCE(m.id,vo.model_id)','modèle'],['vehicleOrderId','v.vehicle_order_id','commande']]as const){const value=text(key);if(value){if(!/^[1-9]\d*$/.test(value))throw new HttpError(400,`Filtre ${label} invalide`);where.push(`${column}=?`);params.push(value)}}
  const type=text('type');if(type){if(!['new','used'].includes(type))throw new HttpError(400,'Filtre type invalide');where.push('v.vehicle_type=?');params.push(type)}const fuel=text('fuel');if(fuel){where.push('v.fuel_type=?');params.push(fuel)}
  const locationType=text('locationType');if(locationType){if(!['PARC','SHOWROOM','GARAGE'].includes(locationType))throw new HttpError(400,"Type d’affectation invalide");where.push('vl.type=?');params.push(locationType)}const assignment=text('assignment');if(assignment==='unassigned')where.push(`v.vehicle_location_id IS NULL AND (v.vehicle_order_id IS NULL OR ${receiptExists})`);else if(assignment){if(!/^[1-9]\d*$/.test(assignment))throw new HttpError(400,'Affectation invalide');where.push('v.vehicle_location_id=?');params.push(assignment)}
  if(text('dormant')==='true')where.push(`v.entry_date<DATE_SUB(CURDATE(),INTERVAL 60 DAY) AND (v.vehicle_order_id IS NULL OR ${receiptExists})`);const search=text('search');if(search){const term=`%${search}%`;where.push('(COALESCE(b.name,ob.name,v.identity_brand) LIKE ? OR COALESCE(m.name,om.name,v.identity_model) LIKE ? OR COALESCE(ve.name,v.identity_version) LIKE ? OR v.vin LIKE ? OR v.stock_number LIKE ? OR v.registration_number LIKE ?)');params.push(term,term,term,term,term,term)}
  const rows=await query<RowDataPacket[]>(`
    SELECT v.stock_number,v.vin,v.status,v.year,COALESCE(v.engine,ve.engine,ove.engine) engine,vl.name location_name,
      CONCAT_WS(' ',COALESCE(b.name,ob.name,v.identity_brand),COALESCE(m.name,om.name,v.identity_model),COALESCE(ve.name,ove.name,v.identity_version)) vehicle_label,
      CASE WHEN primary_photo.source='vehicle' THEN primary_photo.file_path END photo,
      CASE WHEN primary_photo.source='vehicle' THEN reference_photo.file_path ELSE primary_photo.file_path END illustration
    FROM vehicles v LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id
    LEFT JOIN vehicle_orders vo ON vo.id=v.vehicle_order_id LEFT JOIN versions ove ON ove.id=vo.version_id
    LEFT JOIN models om ON om.id=vo.model_id LEFT JOIN brands ob ON ob.id=vo.brand_id LEFT JOIN vehicle_locations vl ON vl.id=v.vehicle_location_id
    LEFT JOIN LATERAL (${vehicleImageCollectionSql('v')} LIMIT 1) primary_photo ON TRUE
    LEFT JOIN LATERAL (${vehicleImageCollectionSql('v',true)} LIMIT 1) reference_photo ON TRUE
    WHERE ${where.join(' AND ')} ORDER BY v.status,vehicle_label,v.stock_number,v.id`,params);
  const businessIdentity=await identity(request);
  const vehicles=rows.map(row=>({label:row.vehicle_label,status:vehicleDocumentStatusLabel(row.status),vin:row.vin,
    stockNumber:row.stock_number,year:row.year,engine:row.engine,location:row.location_name,photo:row.photo,illustration:row.illustration}));
  send(response,await renderVehicleInventory(businessIdentity,vehicles),'inventaire-vehicules.pdf');
}));

officialDocumentRouter.get('/vehicle-movements/:id/pdf',permit('vehicles.view'),asyncHandler(async(request,response)=>{const id=rid(request.params.id),a=agency(request),row=await record(`SELECT vm.*,v.stock_number,v.vin,${baseVehicle} vehicle_label,fa.name from_agency,ta.name to_agency,fl.name from_location,tl.name to_location,CONCAT_WS(' ',u.first_name,u.last_name) performed_name FROM vehicle_movements vm JOIN vehicles v ON v.id=vm.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN agencies fa ON fa.id=vm.from_agency_id LEFT JOIN agencies ta ON ta.id=vm.to_agency_id LEFT JOIN vehicle_locations fl ON fl.id=vm.from_vehicle_location_id LEFT JOIN vehicle_locations tl ON tl.id=vm.to_vehicle_location_id LEFT JOIN users u ON u.id=vm.performed_by WHERE vm.id=? AND (vm.from_agency_id=? OR vm.to_agency_id=? OR v.agency_id=?)`,[id,a,a,a],'Mouvement véhicule introuvable'),archived=await historicalBusinessPdf(`vehicle-movement:${id}:posted:v1`);if(archived)return send(response,archived,'mouvement-vehicule-'+id+'.pdf');send(response,await renderOfficialRecord({identity:await identity(request),title:row.movement_type==='entry'?'BON DE RÉCEPTION VÉHICULE':'BON DE MOUVEMENT VÉHICULE',reference:`MVT-VH-${id}`,fields:[['Véhicule',row.vehicle_label],['Référence stock',row.stock_number],['VIN',row.vin],['Type',row.movement_type],['Origine',row.from_location||row.from_agency],['Destination',row.to_location||row.to_agency],['Quantité',row.quantity],['Référence opération',`${row.reference_type??''} ${row.reference_id??''}`],['Motif',row.reason],['Effectué par',row.performed_name],['Date',row.moved_at]].map(([label,value])=>({label:String(label),value})),signatureLabels:['Émetteur','Récepteur']}),'mouvement-vehicule-'+id+'.pdf')}));

officialDocumentRouter.get('/payment-refunds/:id/pdf',permit('billing.payment.view'),asyncHandler(async(request,response)=>{const id=rid(request.params.id),row=await record(`SELECT pr.*,p.payment_number,p.reference payment_reference,p.payment_date,pm.name payment_method,i.invoice_number,i.currency_code,i.agency_id,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,cn.credit_note_number,CONCAT_WS(' ',u.first_name,u.last_name) refunded_name FROM payment_refunds pr JOIN payments p ON p.id=pr.payment_id JOIN payment_methods pm ON pm.id=p.payment_method_id JOIN invoices i ON i.id=pr.invoice_id JOIN customers c ON c.id=p.customer_id JOIN credit_notes cn ON cn.id=pr.credit_note_id LEFT JOIN users u ON u.id=pr.refunded_by WHERE pr.id=? AND i.agency_id=?`,[id,agency(request)],'Remboursement introuvable'),archived=await historicalBusinessPdf(`payment-refund:${id}:finalized:v1`,`payment-refund:${id}:finalized:`);if(archived)return send(response,archived,`remboursement-${id}.pdf`);send(response,await renderOfficialRecord({identity:await identity(request),title:'JUSTIFICATIF DE REMBOURSEMENT',reference:`RMB-${id}`,fields:[['Bénéficiaire',row.customer_name],['Facture',row.invoice_number],['Paiement d’origine',row.payment_number],['Avoir',row.credit_note_number],['Montant',`${row.amount} ${row.currency_code}`],['Moyen d’origine',row.payment_method],['Référence paiement',row.payment_reference],['Motif',row.reason],['Date remboursement',row.refunded_at],['Traité par',row.refunded_name]].map(([label,value])=>({label:String(label),value})),signatureLabels:['Bénéficiaire','Caissier / comptable']}),'remboursement-'+id+'.pdf')}));

const cancellation=async(request:Request,response:Response,type:'invoice'|'sale'|'payment')=>{const id=rid(request.params.id),a=agency(request);let row:any,title='JUSTIFICATIF D’ANNULATION',reference='';if(type==='invoice'){row=await record(`SELECT i.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,CONCAT_WS(' ',u.first_name,u.last_name) cancelled_name FROM invoices i JOIN customers c ON c.id=i.customer_id LEFT JOIN users u ON u.id=i.cancelled_by WHERE i.id=? AND i.agency_id=? AND i.status='cancelled'`,[id,a],'Facture annulée introuvable');reference=row.invoice_number}else if(type==='sale'){row=await record(`SELECT s.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name FROM sales s JOIN customers c ON c.id=s.customer_id WHERE s.id=? AND s.agency_id=? AND s.status='cancelled'`,[id,a],'Vente annulée introuvable');reference=row.sale_number}else{row=await record(`SELECT p.*,i.invoice_number,i.agency_id,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN customers c ON c.id=p.customer_id WHERE p.id=? AND i.agency_id=? AND p.status IN('rejected','refunded')`,[id,a],'Paiement annulé introuvable');reference=row.payment_number}const archived=await historicalBusinessPdf(`cancellation:${type}:${id}:finalized:v1`,`cancellation:${type}:${id}:finalized:`);if(archived)return send(response,archived,`annulation-${type}-${id}.pdf`);send(response,await renderOfficialRecord({identity:await identity(request),title,reference,fields:[['Type d’opération',type],['Référence',reference],['Client',row.customer_name],['Statut',row.status],['Montant',row.total??row.amount],['Motif',row.cancellation_reason??row.refund_reason??row.notes],['Date',row.cancelled_at??row.refunded_at??row.updated_at]].map(([label,value])=>({label:String(label),value})),notice:'Ce document matérialise une annulation déjà enregistrée et ne déclenche aucune opération.'}),`annulation-${type}-${id}.pdf`)};
officialDocumentRouter.get('/invoices/:id/cancellation-pdf',permit('billing.invoice.view'),asyncHandler((r,s)=>cancellation(r,s,'invoice')));
officialDocumentRouter.get('/sales/:id/cancellation-pdf',permit('sales.view'),asyncHandler((r,s)=>cancellation(r,s,'sale')));
officialDocumentRouter.get('/payments/:id/cancellation-pdf',permit('billing.payment.view'),asyncHandler((r,s)=>cancellation(r,s,'payment')));

async function repairBase(request:Request){const id=rid(request.params.id),row=await record(`SELECT ro.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,CONCAT_WS(' ',COALESCE(b.name,v.identity_brand),COALESCE(m.name,v.identity_model),COALESCE(ve.name,v.identity_version)) vehicle_label,v.vin,v.registration_number,CONCAT_WS(' ',u.first_name,u.last_name) advisor_name FROM repair_orders ro JOIN customers c ON c.id=ro.customer_id JOIN vehicles v ON v.id=ro.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN users u ON u.id=ro.advisor_id WHERE ro.id=? AND ro.agency_id=?`,[id,agency(request)],'Ordre de réparation introuvable');if(!own(request,'service.order.view',row.advisor_id))throw new HttpError(404,'Ordre de réparation introuvable');return row}
officialDocumentRouter.get('/repair-orders/:id/diagnostic-pdf',permit('service.order.view'),asyncHandler(async(request,response)=>{const ro=await repairBase(request),diagnostics=await query<RowDataPacket[]>('SELECT d.*,CONCAT_WS(\' \',u.first_name,u.last_name) technician_name FROM diagnostics d LEFT JOIN technicians t ON t.id=d.technician_id LEFT JOIN users u ON u.id=t.user_id WHERE d.repair_order_id=? ORDER BY d.diagnosed_at,d.id',[ro.id]),columns:OfficialColumn[]=[{label:'Date',key:'diagnosed_at',width:75},{label:'Diagnostic',key:'diagnosis',width:190},{label:'Recommandations',key:'recommendations',width:170},{label:'Technicien',key:'technician_name',width:76}];send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'WORKSHOP_DIAGNOSTIC_RECORD'),title:'FICHE DE DIAGNOSTIC',reference:ro.order_number,fields:[{label:'Client',value:ro.customer_name},{label:'Véhicule',value:ro.vehicle_label},{label:'VIN',value:ro.vin},{label:'Plainte client',value:ro.complaint},{label:'Synthèse',value:ro.diagnosis_summary}],columns,rows:diagnostics,signatureLabels:['Technicien','Conseiller SAV']}),`diagnostic-${ro.order_number}.pdf`)}));
officialDocumentRouter.get('/repair-orders/:id/quality-control-pdf',permit('service.order.view'),asyncHandler(async(request,response)=>{const ro=await repairBase(request),qc=await record(`SELECT q.*,CONCAT_WS(' ',u.first_name,u.last_name) controller_name FROM repair_quality_controls q LEFT JOIN users u ON u.id=q.controlled_by WHERE q.repair_order_id=? ORDER BY q.controlled_at DESC LIMIT 1`,[ro.id],'Contrôle qualité introuvable');const archive=await historicalBusinessPdf(`repair-order:${ro.id}:quality-control:${qc.id}:v1`);if(archive)return send(response,archive,`controle-qualite-${ro.order_number}.pdf`);send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'WORKSHOP_QUALITY_CONTROL',String(qc.controlled_by)),title:'CONTRÔLE QUALITÉ ATELIER',reference:ro.order_number,fields:[['Client',ro.customer_name],['Véhicule',ro.vehicle_label],['VIN',ro.vin],['Travaux prévus terminés',qc.planned_work_completed?'Oui':'Non'],['Défaut corrigé',qc.defect_corrected?'Oui':'Non'],['Essai routier',qc.road_test_performed?'Oui':'Non'],['Absence de fuite',qc.no_leaks?'Oui':'Non'],['Niveaux contrôlés',qc.levels_checked?'Oui':'Non'],['Propreté contrôlée',qc.cleanliness_checked?'Oui':'Non'],['Résultat',qc.result],['Motif',qc.reason],['Observations',qc.observations],['Contrôlé par',qc.controller_name],['Date',qc.controlled_at]].map(([label,value])=>({label:String(label),value})),signatureLabels:['Contrôleur qualité']}),`controle-qualite-${ro.order_number}.pdf`)}));
officialDocumentRouter.get('/repair-orders/:id/handover-pdf',permit('service.order.view'),asyncHandler(async(request,response)=>{const ro=await repairBase(request),handover=await record(`SELECT h.*,CONCAT_WS(' ',u.first_name,u.last_name) handed_name FROM repair_order_handovers h LEFT JOIN users u ON u.id=h.handed_over_by WHERE h.repair_order_id=? ORDER BY h.handed_over_at DESC LIMIT 1`,[ro.id],'Restitution introuvable');const archive=await historicalBusinessPdf(`repair-order:${ro.id}:handover:${handover.id}:v1`);if(archive)return send(response,archive,`restitution-${ro.order_number}.pdf`);send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'WORKSHOP_HANDOVER',String(handover.handed_over_by)),title:'BON DE RESTITUTION VÉHICULE',reference:ro.order_number,fields:[['Client',handover.customer_name],['Véhicule',ro.vehicle_label],['VIN',ro.vin],['Immatriculation',ro.registration_number],['Kilométrage entrée',ro.mileage_in],['Kilométrage sortie',handover.mileage_out],['Type de restitution',handover.handover_type],['Observations',handover.observations],['Remis par',handover.handed_name],['Date',handover.handed_over_at]].map(([label,value])=>({label:String(label),value})),signatureLabels:['Client','Conseiller SAV'],notice:'La signature manuscrite peut être apposée sur l’exemplaire imprimé.'}),`restitution-${ro.order_number}.pdf`)}));

const internalLogisticsPdfAccess = async (request: Request) => {
  if (await assertAgencyBusinessPermission(request,'parts.internal_request.view') !== 'AGENCY') {
    throw new HttpError(403,'Le périmètre OWN ne couvre pas la logistique collective');
  }
};

const internalRequestStatusLabels:Record<string,string>={
  OPEN:'Ouverte',PARTIALLY_PREPARED:'Partiellement préparée',PREPARED:'Préparée',
  PARTIALLY_DELIVERED:'Partiellement livrée',DELIVERED:'Livrée',
  PARTIALLY_RECEIVED:'Partiellement réceptionnée',RECEIVED:'Réceptionnée',
  COMPLETED:'Terminée',CANCELLED:'Annulée',
};

officialDocumentRouter.get('/parts-internal-requests/:id/pdf',asyncHandler(async(request,response)=>{await internalLogisticsPdfAccess(request);const id=rid(request.params.id),header=await record(`SELECT r.*,ro.order_number,CONCAT_WS(' ',u.first_name,u.last_name) author_name FROM sav_part_requests r JOIN repair_orders ro ON ro.id=r.repair_order_id LEFT JOIN users u ON u.id=r.created_by WHERE r.id=? AND r.agency_id=?`,[id,agency(request)],'Demande de pièces introuvable'),rows=await query<RowDataPacket[]>(`SELECT p.reference,p.name,i.quantity_requested,i.quantity_prepared,i.quantity_delivered,i.quantity_received,i.quantity_returned FROM sav_part_request_items i JOIN parts p ON p.id=i.part_id WHERE i.request_id=? ORDER BY i.id`,[id]),columns:OfficialColumn[]=[{label:'Référence',key:'reference',width:92},{label:'Pièce',key:'name',width:179},{label:'Demandée',key:'quantity_requested',width:60,align:'right'},{label:'Préparée',key:'quantity_prepared',width:60,align:'right'},{label:'Livrée',key:'quantity_delivered',width:60,align:'right'},{label:'Reçue',key:'quantity_received',width:60,align:'right'}];send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'PARTS_INTERNAL_REQUEST',String(header.created_by)),title:'BON DE DEMANDE DE PIÈCES',reference:header.request_number,fields:[{label:'Ordre de réparation',value:header.order_number},{label:'État',value:internalRequestStatusLabels[String(header.status)]??'État non reconnu',formatted:true},{label:'Auteur',value:header.author_name},{label:'Date',value:header.created_at}],columns,rows,signatureLabels:['Demandeur SAV','Magasinier']}),`demande-pieces-${header.request_number}.pdf`)}));

const deliveryStatusLabels: Record<string,string> = {
  DISPATCHED:'Remise au SAV',PARTIALLY_RECEIVED:'Partiellement réceptionnée',
  RECEIVED:'Réceptionnée',DISPUTED:'Écart signalé',CANCELLED:'Annulée',
};
const returnStatusLabels: Record<string,string> = {
  DECLARED:'Déclaré',HANDED_OVER:'Remis au Magasin',RECEIVED:'Réceptionné',
  RESTOCKED:'Réintégré au stock',QUARANTINED:'Mis en quarantaine',
  SUPPLIER_RETURN:'Orienté vers le fournisseur',SCRAPPED:'Mis au rebut',CANCELLED:'Annulé',
};
const returnConditionLabels: Record<string,string> = {
  GOOD:'Bon état',DAMAGED:'Endommagée',DEFECTIVE:'Défectueuse',UNUSABLE:'Inutilisable',
};
officialDocumentRouter.get('/parts-internal-deliveries/:id/pdf',asyncHandler(async(request,response)=>{
  await internalLogisticsPdfAccess(request);
  const id=rid(request.params.id);
  const delivery=await record(`
    SELECT d.delivery_number,d.status,d.handed_over_at,d.notes,d.handed_over_by,r.request_number,o.order_number,
           CONCAT_WS(' ',u.first_name,u.last_name) handed_over_name
    FROM sav_part_delivery_notes d
    JOIN sav_part_requests r ON r.id=d.request_id
    JOIN repair_orders o ON o.id=r.repair_order_id
    JOIN users u ON u.id=d.handed_over_by
    WHERE d.id=? AND d.agency_id=? AND r.agency_id=d.agency_id AND o.agency_id=d.agency_id
  `,[id,agency(request)],'Bon de livraison interne introuvable');
  const rows=await query<RowDataPacket[]>(`
    SELECT p.reference,p.name,i.quantity,i.quantity_received,i.discrepancy_reason
    FROM sav_part_delivery_items i
    JOIN sav_part_request_items ri ON ri.id=i.request_item_id
    JOIN parts p ON p.id=ri.part_id
    WHERE i.delivery_id=? ORDER BY i.id
  `,[id]);
  send(response,await renderOfficialRecord({
    identity:await identity(request),
    marks:await marks(request,'PARTS_INTERNAL_DELIVERY',String(delivery.handed_over_by)),
    title:'Bon de livraison interne',
    reference:delivery.delivery_number,
    fields:[
      {label:'Demande interne',value:delivery.request_number},
      {label:'Ordre de réparation',value:delivery.order_number},
      {label:'État',value:deliveryStatusLabels[delivery.status]??'État non renseigné',formatted:true},
      {label:'Remise par',value:delivery.handed_over_name},
      {label:'Date de remise',value:delivery.handed_over_at},
    ],
    columns:[
      {label:'Référence',key:'reference',width:90},
      {label:'Pièce',key:'name',width:160},
      {label:'Remise',key:'quantity',width:50,align:'right'},
      {label:'Réceptionnée',key:'quantity_received',width:65,align:'right'},
      {label:'Motif de l’écart',key:'discrepancy_reason',width:146},
    ],
    rows:rows.map(row=>({...row,quantity:Number(row.quantity),quantity_received:Number(row.quantity_received)})),
    longText:delivery.notes?{title:'Observations',text:delivery.notes}:undefined,
  }),`livraison-interne-${delivery.delivery_number}.pdf`);
}));

officialDocumentRouter.get('/parts-internal-returns/:id/pdf',asyncHandler(async(request,response)=>{
  await internalLogisticsPdfAccess(request);
  const id=rid(request.params.id);
  const ret=await record(`
    SELECT ret.return_number,ret.quantity,ret.condition_code,ret.status,ret.reason,ret.declared_at,ret.decision_at,ret.declared_by,
           d.delivery_number,r.request_number,o.order_number,p.reference,p.name,
           CONCAT_WS(' ',declared.first_name,declared.last_name) declared_name,
           CONCAT_WS(' ',decided.first_name,decided.last_name) decision_name
    FROM sav_part_returns ret
    JOIN sav_part_delivery_items i ON i.id=ret.delivery_item_id
    JOIN sav_part_delivery_notes d ON d.id=i.delivery_id
    JOIN sav_part_request_items ri ON ri.id=i.request_item_id
    JOIN sav_part_requests r ON r.id=d.request_id AND r.id=ri.request_id
    JOIN repair_orders o ON o.id=r.repair_order_id
    JOIN parts p ON p.id=ri.part_id
    JOIN users declared ON declared.id=ret.declared_by
    LEFT JOIN users decided ON decided.id=ret.decision_by
    WHERE ret.id=? AND d.agency_id=? AND r.agency_id=d.agency_id AND o.agency_id=d.agency_id
  `,[id,agency(request)],'Bon de retour de pièces introuvable');
  send(response,await renderOfficialRecord({
    identity:await identity(request),
    marks:await marks(request,'PARTS_INTERNAL_RETURN',String(ret.declared_by)),
    title:'Bon de retour de pièces atelier',
    reference:ret.return_number,
    fields:[
      {label:'Livraison interne',value:ret.delivery_number},
      {label:'Demande interne',value:ret.request_number},
      {label:'Ordre de réparation',value:ret.order_number},
      {label:'Pièce',value:`${ret.reference} — ${ret.name}`},
      {label:'Quantité retournée',value:Number(ret.quantity)},
      {label:'État de la pièce',value:returnConditionLabels[ret.condition_code]??'État non renseigné',formatted:true},
      {label:'Décision Magasin',value:returnStatusLabels[ret.status]??'État non renseigné',formatted:true},
      {label:'Déclaration',value:`${ret.declared_name} — ${documentDate(ret.declared_at)}`},
      ...(ret.decision_at?[{label:'Contrôle Magasin',value:`${ret.decision_name} — ${documentDate(ret.decision_at)}`}]:[]),
    ],
    longText:ret.reason?{title:'Motif du retour',text:ret.reason}:undefined,
  }),`retour-pieces-${ret.return_number}.pdf`);
}));

const purchaseOrderStatuses:Record<string,string>={
 draft:'Brouillon',sent:'Envoyée',confirmed:'Confirmée',partially_received:'Partiellement réceptionnée',received:'Réceptionnée',cancelled:'Annulée',
};
officialDocumentRouter.get('/parts/purchase-orders/:id/pdf',asyncHandler(async(request,response)=>{
  if(await assertAgencyBusinessPermission(request,'parts.purchase_order.view')!=='AGENCY')throw new HttpError(403,'Le périmètre AGENCY est requis pour ce document Magasin');
  const id=rid(request.params.id),header=await record(`SELECT po.*,s.name supplier_name,CONCAT_WS(' ',u.first_name,u.last_name) author_name FROM purchase_orders po JOIN suppliers s ON s.id=po.supplier_id LEFT JOIN users u ON u.id=po.created_by WHERE po.id=? AND po.agency_id=?`,[id,agency(request)],'Commande de pièces introuvable'),rows=await query<RowDataPacket[]>(`SELECT p.reference,p.name,i.quantity_ordered,i.quantity_received,i.unit_price,i.tax_rate,i.line_total FROM purchase_order_items i JOIN parts p ON p.id=i.part_id WHERE i.purchase_order_id=? ORDER BY i.id`,[id]),columns:OfficialColumn[]=[{label:'Référence',key:'reference',width:82},{label:'Pièce',key:'name',width:159},{label:'Commandée',key:'quantity_ordered',width:58,align:'right'},{label:'Reçue',key:'quantity_received',width:52,align:'right'},{label:'Prix unitaire',key:'unit_price',width:68,align:'right',formatted:true},{label:'TVA %',key:'tax_rate',width:40,align:'right'},{label:'Total',key:'line_total',width:52,align:'right',formatted:true}];send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'PARTS_PURCHASE_ORDER',String(header.created_by)),title:'BON DE COMMANDE PIÈCES',reference:header.order_number,fields:[{label:'Fournisseur',value:header.supplier_name},{label:'État',value:purchaseOrderStatuses[String(header.status)]??'Non renseigné',formatted:true},{label:'Commandé le',value:header.ordered_at},{label:'Livraison prévue',value:header.expected_at},{label:'Total',value:formatDocumentAmount(header.total,'XAF'),formatted:true},{label:'Auteur',value:header.author_name},{label:'Notes',value:header.notes}],columns,rows:rows.map(item=>({...item,unit_price:formatDocumentAmount(item.unit_price,'XAF'),line_total:formatDocumentAmount(item.line_total,'XAF')})),signatureLabels:['Responsable achats','Fournisseur']}),`commande-pieces-${header.order_number}.pdf`)}));

officialDocumentRouter.get('/parts/purchase-receipts/:id/pdf',asyncHandler(async(request,response)=>{
  if(await assertAgencyBusinessPermission(request,'parts.purchase_order.view')!=='AGENCY')throw new HttpError(403,'Le périmètre AGENCY est requis pour ce document Magasin');
  const id=rid(request.params.id),header=await record(`SELECT r.*,po.order_number,s.name supplier_name,CONCAT_WS(' ',u.first_name,u.last_name) received_name FROM purchase_order_receipts r JOIN purchase_orders po ON po.id=r.purchase_order_id JOIN suppliers s ON s.id=po.supplier_id LEFT JOIN users u ON u.id=r.received_by WHERE r.id=? AND r.agency_id=?`,[id,agency(request)],'Réception de pièces introuvable'),archived=await historicalBusinessPdf(`parts-purchase-receipt:${id}:finalized:v1`);if(archived)return send(response,archived,`reception-pieces-${header.receipt_number}.pdf`);const rows=await query<RowDataPacket[]>(`SELECT p.reference,p.name,ri.quantity FROM purchase_order_receipt_items ri JOIN parts p ON p.id=ri.part_id WHERE ri.receipt_id=? ORDER BY ri.id`,[id]),columns:OfficialColumn[]=[{label:'Référence',key:'reference',width:110},{label:'Pièce',key:'name',width:311},{label:'Quantité reçue',key:'quantity',width:90,align:'right'}];send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'PARTS_PURCHASE_RECEIPT',String(header.received_by)),title:'BON DE RÉCEPTION PIÈCES',reference:header.receipt_number,fields:[{label:'Commande',value:header.order_number},{label:'Fournisseur',value:header.supplier_name},{label:'Réceptionné par',value:header.received_name},{label:'Date',value:header.received_at},{label:'Notes',value:header.notes}],columns,rows,signatureLabels:['Magasinier','Livreur']}),`reception-pieces-${header.receipt_number}.pdf`)}));

officialDocumentRouter.get('/parts/movements/:id/pdf',asyncHandler(async(request,response)=>{
  if(await assertAgencyBusinessPermission(request,'parts.stock.view')!=='AGENCY')throw new HttpError(403,'Le périmètre AGENCY est requis pour ce document Magasin');
  const id=rid(request.params.id),row=await record(`SELECT pm.*,p.reference,p.name,l.name location_name,CONCAT_WS(' ',u.first_name,u.last_name) performed_name FROM part_movements pm JOIN parts p ON p.id=pm.part_id LEFT JOIN locations l ON l.id=pm.location_id LEFT JOIN users u ON u.id=pm.performed_by WHERE pm.id=? AND pm.agency_id=?`,[id,agency(request)],'Mouvement de pièce introuvable'),archived=await historicalBusinessPdf(`part-movement:${id}:posted:v1`);if(archived)return send(response,archived,`mouvement-pieces-${id}.pdf`);const kind=String(row.movement_type),title=kind.includes('return')?'BON DE RETOUR PIÈCES':kind.includes('transfer')?'BON DE TRANSFERT PIÈCES':Number(row.quantity)<0?'BON DE SORTIE PIÈCES':'BON DE MOUVEMENT PIÈCES';send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'PARTS_MOVEMENT'),title,reference:`MVT-PR-${id}`,fields:[['Référence pièce',row.reference],['Pièce',row.name],['Type',row.movement_type],['Quantité',row.quantity],['Stock avant',row.stock_before],['Stock après',row.stock_after],['Emplacement',row.location_name],['Opération source',`${row.reference_type??''} ${row.reference_id??''}`],['Clé de corrélation',row.correlation_key],['Motif',row.reason],['Effectué par',row.performed_name],['Date',row.moved_at]].map(([label,value])=>({label:String(label),value})),signatureLabels:['Magasinier','Récepteur']}),`mouvement-pieces-${id}.pdf`)}));

officialDocumentRouter.get('/parts/:id/movements/pdf',asyncHandler(async(request,response)=>{
  if(await assertAgencyBusinessPermission(request,'parts.stock.view')!=='AGENCY')throw new HttpError(403,'Le périmètre AGENCY est requis pour cet historique Magasin');
  const partId=rid(request.params.id),agencyId=agency(request);
  const part=await record('SELECT reference,name FROM parts WHERE id=? AND is_active=TRUE',[partId],'Pièce introuvable');
  const filter=(name:string,max=50)=>typeof request.query[name]==='string'?String(request.query[name]).trim().slice(0,max):'';
  const type=filter('type'),from=filter('from',10),to=filter('to',10),locationId=filter('locationId',30);
  if((from&&!/^\d{4}-\d{2}-\d{2}$/.test(from))||(to&&!/^\d{4}-\d{2}-\d{2}$/.test(to))||(from&&to&&from>to))throw new HttpError(400,'Période de mouvements invalide');
  if(locationId&&!/^[1-9]\d*$/.test(locationId))throw new HttpError(400,'Emplacement invalide');
  const where=['pm.part_id=?','pm.agency_id=?'],params:unknown[]=[partId,agencyId];
  if(type){where.push('pm.movement_type=?');params.push(type)}
  if(from){where.push('DATE(pm.moved_at)>=?');params.push(from)}
  if(to){where.push('DATE(pm.moved_at)<=?');params.push(to)}
  if(locationId){where.push('pm.location_id=?');params.push(locationId)}
  const [stock]=await query<RowDataPacket[]>('SELECT COALESCE(SUM(current_stock),0) physical,COALESCE(SUM(reserved_stock),0) reserved FROM part_stocks WHERE part_id=? AND agency_id=?',[partId,agencyId]);
  const rows=await query<RowDataPacket[]>(`SELECT pm.id,pm.moved_at,pm.movement_type,pm.quantity,pm.stock_before,pm.stock_after,pm.reference_type,pm.reference_id,pm.correlation_key,pm.reason,l.name location_name,CONCAT_WS(' ',u.first_name,u.last_name) operator_name FROM part_movements pm LEFT JOIN locations l ON l.id=pm.location_id LEFT JOIN users u ON u.id=pm.performed_by WHERE ${where.join(' AND ')} ORDER BY pm.moved_at DESC,pm.id DESC`,params);
  const localDate=(value:unknown)=>{const raw=String(value??'');return documentDate(value instanceof Date?value:/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(raw)?new Date(`${raw.replace(' ','T')}Z`):value)};
  const documentRows=rows.map(row=>({operation:`MVT-PR-${row.id}\n${localDate(row.moved_at)}\n${String(row.movement_type)==='inventory'?(String(row.reason)==='Stock initial'&&String(row.reference_type)==='part'?'Stock initial':'Inventaire / ajustement'):stockMovementLabel(row.movement_type)}`,quantity:String(row.movement_type)==='reservation'?`Réservé ${documentNumber(Number(row.quantity))}`:String(row.movement_type)==='release'?`Libéré ${documentNumber(Math.abs(Number(row.quantity)))}`:`${Number(row.quantity)>0?'+':''}${documentNumber(Number(row.quantity))}`,stockBefore:row.stock_before==null?'—':documentNumber(Number(row.stock_before)),stockAfter:row.stock_after==null?'—':documentNumber(Number(row.stock_after)),location:row.location_name??'—',details:[row.operator_name&&`Opérateur : ${row.operator_name}`,row.reason&&`Motif : ${row.reason}`].filter(Boolean).join('\n')||'—'}));
  const columns:OfficialColumn[]=[{label:'Opération / date / type',key:'operation',width:118,formatted:true},{label:'Quantité',key:'quantity',width:60,align:'right',formatted:true},{label:'Stock avant',key:'stockBefore',width:56,align:'right',formatted:true},{label:'Stock après',key:'stockAfter',width:56,align:'right',formatted:true},{label:'Emplacement',key:'location',width:85,formatted:true},{label:'Opérateur / motif',key:'details',width:136,formatted:true}];
  const fields:OfficialField[]=[{label:'Référence',value:part.reference},{label:'Désignation',value:part.name},{label:'Agence',value:(await query<RowDataPacket[]>('SELECT name FROM agencies WHERE id=?',[agencyId]))[0]?.name},{label:'Établi le',value:localDate(new Date()),formatted:true},{label:'Quantité physique',value:documentNumber(Number(stock?.physical??0)),formatted:true},{label:'Quantité réservée',value:documentNumber(Number(stock?.reserved??0)),formatted:true},{label:'Quantité disponible',value:documentNumber(Number(stock?.physical??0)-Number(stock?.reserved??0)),formatted:true},{label:'Période',value:`${from||'Début'} — ${to||'Aujourd’hui'}`,formatted:true},{label:'Type retenu',value:type?stockMovementLabel(type):'Tous les types',formatted:true},{label:'Nombre de mouvements',value:String(rows.length),formatted:true}];
  const buffer=await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'PARTS_INVENTORY'),title:'HISTORIQUE DES MOUVEMENTS DE PIÈCE',reference:part.reference,fields,columns,rows:documentRows,wrapRows:true,notice:'État de consultation établi sur tous les mouvements correspondant aux filtres ; aucun mouvement de stock n’est créé.'});
  send(response,buffer,`historique-mouvements-${part.reference}.pdf`);
}));

officialDocumentRouter.get('/parts/inventory/pdf',asyncHandler(async(request,response)=>{
  if(await assertAgencyBusinessPermission(request,'parts.inventory.view')!=='AGENCY')throw new HttpError(403,'Le périmètre AGENCY est requis pour ce document Magasin');
  const rows=await query<RowDataPacket[]>(`SELECT p.reference,p.name,p.brand,ps.current_stock,ps.reserved_stock,(ps.current_stock-ps.reserved_stock) available_stock,ps.min_stock,ps.max_stock,l.name location_name FROM part_stocks ps JOIN parts p ON p.id=ps.part_id LEFT JOIN locations l ON l.id=ps.location_id WHERE ps.agency_id=? ORDER BY p.reference,l.name`,[agency(request)]),columns:OfficialColumn[]=[{label:'Référence',key:'reference',width:78},{label:'Pièce',key:'name',width:149},{label:'Emplacement',key:'location_name',width:85},{label:'Stock',key:'current_stock',width:50,align:'right'},{label:'Réservé',key:'reserved_stock',width:50,align:'right'},{label:'Disponible',key:'available_stock',width:55,align:'right'},{label:'Mini',key:'min_stock',width:44,align:'right'}],quantityKeys=['current_stock','reserved_stock','available_stock','min_stock','max_stock'];send(response,await renderOfficialRecord({identity:await identity(request),marks:await marks(request,'PARTS_INVENTORY'),title:'INVENTAIRE DES PIÈCES',reference:`${rows.length} ligne(s)`,columns,rows:rows.map(row=>Object.assign({},row,...quantityKeys.map(key=>({[key]:documentNumber(Number(row[key]))})))),notice:'État instantané de consultation. La génération ne modifie aucun stock et n’est pas archivée en GED.'}),'inventaire-pieces.pdf')}));

officialDocumentRouter.get('/accounting/journals/:id/pdf',permit('accounting.journal.advanced.view'),asyncHandler(async(request,response)=>{const journalId=rid(request.params.id),from=String(request.query.from??'1900-01-01'),to=String(request.query.to??'2999-12-31'),a=agency(request),journal=await record('SELECT id,code,name FROM accounting_journals WHERE id=?',[journalId],'Journal introuvable'),rows=await query<RowDataPacket[]>(`SELECT e.accounting_date,e.entry_number,e.draft_reference,e.label entry_label,ac.number account_number,l.label,l.debit,l.credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts ac ON ac.id=l.account_id WHERE e.journal_id=? AND e.agency_id=? AND e.status IN('POSTED','REVERSED') AND e.accounting_date BETWEEN ? AND ? ORDER BY e.accounting_date,e.id,l.line_order`,[journalId,a,from,to]),columns:OfficialColumn[]=[{label:'Date',key:'accounting_date',width:55},{label:'Pièce',key:'entry_number',width:70},{label:'Compte',key:'account_number',width:62},{label:'Libellé',key:'label',width:194},{label:'Débit',key:'debit',width:65,align:'right'},{label:'Crédit',key:'credit',width:65,align:'right'}];send(response,await renderOfficialRecord({identity:await identity(request),title:'JOURNAL COMPTABLE',reference:`${journal.code} — ${journal.name}`,fields:[{label:'Période',value:`${from} au ${to}`},{label:'Nombre de lignes',value:rows.length}],columns,rows}),`journal-${journal.code}.pdf`)}));

officialDocumentRouter.get('/accounting/entries/:id/pdf',permit('accounting.entry.view'),asyncHandler(async(request,response)=>{
  const id=rid(request.params.id),entry:any=await accountingEntries.detail(request,id);
  const archived=await historicalBusinessPdf(`accounting-entry:${id}:posted:v1`);
  if(archived)return send(response,archived,`piece-comptable-${entry.entry_number??entry.id}.pdf`);
  const amount=(value:unknown)=>formatDocumentAmount(value,String(entry.currency_code??'XAF'));
  const debit=entry.lines.reduce((sum:number,line:any)=>sum+Number(line.debit),0);
  const credit=entry.lines.reduce((sum:number,line:any)=>sum+Number(line.credit),0);
  const columns:OfficialColumn[]=[
    {label:'N°',key:'lineOrder',width:30},
    {label:'Compte',key:'accountNumber',width:80},
    {label:'Intitulé',key:'accountLabel',width:125},
    {label:'Libellé',key:'label',width:146},
    {label:'Débit',key:'debit',width:65,align:'right',formatted:true},
    {label:'Crédit',key:'credit',width:65,align:'right',formatted:true},
  ];
  const fields:OfficialField[]=[
    {label:'Journal',value:`${entry.journalCode} — ${entry.journalName}`},
    {label:'Exercice',value:entry.fiscalYearCode},
    {label:'Période',value:entry.periodName},
    {label:'Date comptable',value:documentDate(entry.accounting_date),formatted:true},
    {label:'Libellé',value:entry.label},
    {label:'Référence externe',value:entry.external_reference},
    {label:'Statut',value:entry.status},
    {label:'Créée par',value:entry.created_by?`Utilisateur n° ${entry.created_by}`:'Non renseigné'},
    {label:'Créée le',value:entry.created_at?documentDate(entry.created_at):'Non renseigné',formatted:true},
    {label:'Validée par',value:entry.validated_by?`Utilisateur n° ${entry.validated_by}`:'Non renseigné'},
    {label:'Validée le',value:entry.validated_at?documentDate(entry.validated_at):'Non renseigné',formatted:true},
    {label:'Comptabilisée par',value:entry.posted_by?`Utilisateur n° ${entry.posted_by}`:'Non renseigné'},
    {label:'Comptabilisée le',value:entry.posted_at?documentDate(entry.posted_at):'Non renseigné',formatted:true},
    ...(entry.source_type&&entry.source_type!=='MANUAL'?[{label:'Source automatique',value:entry.source_key??entry.source_type,formatted:true}]:[]),
    {label:'Total des débits',value:amount(debit),formatted:true},
    {label:'Total des crédits',value:amount(credit),formatted:true},
    {label:'Écart comptable',value:amount(Math.abs(debit-credit)),formatted:true},
  ];
  const rows=entry.lines.map((line:any)=>({...line,debit:amount(line.debit),credit:amount(line.credit)}));
  send(response,await renderOfficialRecord({identity:await identity(request),title:'PIÈCE COMPTABLE',reference:entry.entry_number??entry.draft_reference,fields,columns,rows,wrapRows:true,signatureLabels:['Préparé par','Validé par']}),`piece-comptable-${entry.entry_number??entry.id}.pdf`);
}));

officialDocumentRouter.get('/treasury/bank-statements/:id/pdf',permit('treasury.reconciliation.export'),asyncHandler(async(request,response)=>{const id=rid(request.params.id);await bankReconciliation.detail(request,id);const archived=await historicalBusinessPdf(`bank-statement:${id}:validated:v1`);send(response,archived??await renderBankReconciliationPdf(id),`rapprochement-${id}.pdf`)}));
