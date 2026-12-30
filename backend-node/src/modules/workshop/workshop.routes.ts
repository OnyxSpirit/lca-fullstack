import {resolveMandatoryDocumentMarks,resolveDocumentMarks,snapshotResolvedMarks} from '../document-marks/document-mark-policy.service.js';
import { allocateCommercialDiscount, calculateCommercialDiscount } from '../../shared/tax-calculation.js';
import { Router, type Request } from "express";
import {randomUUID} from 'node:crypto';
import {assertFinanciallySettled} from "../billing/payment.domain.js";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { execute, query } from "../../config/database.js";
import { requireAgencyPermission as requirePermission,withCurrentAgencyAuthorization,withCurrentAgencyAuthorizationRetry } from "../rbac/agency-authorization.js";
import { assertAnyPermission, assertPermission } from "../rbac/rbac.service.js";
import { asyncHandler } from "../../middleware/error-handler.js";
import { emitDiagnosticChanged, emitRepairOrderChanged, emitToAgency, emitToUserAgencyContext } from "../../realtime/socket.js";
import { notifyPermissions as createPermissionNotifications } from "../notifications/notification.service.js";
import { HttpError } from "../../shared/http-error.js";
import { lockPartStock,lockPartStockById } from "../parts/part-stock.js";
import {refreshInternalPartRequest} from '../parts/internal-request-status.js';
import {getBusinessIdentity,getEffectiveBusinessSettings} from "../settings/setting-resolver.js";
import {quoteValidity,EXPIRED_QUOTE_MESSAGE} from '../../shared/quote-validity.js';
import {effectiveLaborRates,resolveEffectiveLaborRateSelection} from "../settings/labor-rate.service.js";
import { nextDocumentNumber } from "../billing/document-sequence.js";
import {operationalCandidateSql} from '../users/operational-candidate.js';
import {renderRepairOrderDocument} from '../documents/commercial-document.js';
import {renderBusinessPdf} from '../documents/business-document.service.js';
import{loadWarrantyDocumentContext}from'../documents/warranty-document-context.js';
import {repairOrderFinancialSummary} from './repair-order-finance.js';
import {REPAIR_ORDER_IN_WORKSHOP_STATUSES} from './repair-order-status.js';
import {actualBillableState} from './actual-billable.js';
import {flatLaborPricing,workshopTaxSnapshot} from './workshop-pricing.js';
import{writeAudit}from'../activity/audit-writer.js';
import {assertWarrantyDecisionMade,assertWarrantyMayStart,assertWarrantyReadyForQuality,invalidateWarrantyAllocation,money,warrantyDetail} from './warranty.service.js';
import{evaluateVehicleWarranty}from'./vehicle-warranty-eligibility.service.js';
import{customerApprovalState}from'./customer-approval-state.js';
import{WORK_STARTED_COUNT_SQL,workStartedFromEvidence}from'./work-start-state.js';
import{pageMeta,pageRequest,paged}from'../../shared/pagination.js';
import{vehicleOriginSnapshot}from'../vehicles/vehicle-commercial.js';
import{normalizeWorkshopRegistration,normalizeWorkshopVin}from'./workshop-vehicle-normalization.js';
import{assertNoInternalLcaImmobilization,lockEligibleInternalLcaVehicle}from'./internal-lca-vehicle.js';
import{archiveBusinessDocument,archiveDiagnosticQuote,archiveDiagnosticFeeQuote,archiveDiagnosticReport,diagnosticFeeQuoteSource,diagnosticReportSource,archiveServiceReceptionQuote,diagnosticQuoteSource,serviceReceptionQuoteSource,archiveInvoice,archiveRepairHandover,archiveRepairQualityControl,archiveInternalInterventionBon,internalInterventionBonSource,historicalBusinessPdf,requireBusinessArchive}from'../documents/business-document.service.js';
import {createSavPartsInternalDraft} from './sav-parts-internal-invoice.service.js';
export const workshopRouter = Router();
type ServicePermission='service.order.view'|'service.order.create'|'service.order.update'|'service.order.assign_advisor'|'service.order.assign_technician'|'service.order.receive'|'service.order.diagnose'|'service.order.approve'|'service.order.advance'|'service.order.quality_control'|'service.order.ready'|'service.order.invoice'|'service.order.handover'|'service.order.close'|'service.order.cancel'|'service.order.abandon'|'service.documents.view'|'service.documents.manage'|'service.estimate.supplement.create'|'service.estimate.supplement.approve'|'service.diagnostic.view'|'service.diagnostic.create'|'service.diagnostic.prepare'|'service.diagnostic.accept'|'service.diagnostic.decide';
type WorkshopPermission='workshop.view'|'workshop.plan'|'workshop.assign_technician'|'workshop.assign_bay'|'workshop.bay.view'|'workshop.bay.manage'|'workshop.schedule.view'|'workshop.schedule.manage'|'workshop.intervention.view'|'workshop.intervention.assign'|'workshop.intervention.update'|'workshop.session.view'|'workshop.session.track'|'workshop.session.manage'|'workshop.time.view'|'workshop.time.adjust'|'workshop.technicians.view'|'workshop.technicians.manage'|'workshop.resources.view'|'workshop.resources.manage'|'workshop.productivity.view';
type PartsReservationPermission='parts.reservation.view'|'parts.reservation.create'|'parts.reservation.consume'|'parts.reservation.release';
const actionPermission=new WeakMap<Request,ServicePermission>();
const workshopActionPermission=new WeakMap<Request,WorkshopPermission>();
const partsOrderContext=new WeakMap<Request,{id:string;agencyId:string;status:string;permission:PartsReservationPermission}>();
const currentWorkshopPermission=(request:Request)=>actionPermission.get(request)??workshopActionPermission.get(request)??partsOrderContext.get(request)?.permission;
const assertFreshWorkshopPermissions=(request:Request,permissions:Map<string,unknown>)=>{const permission=currentWorkshopPermission(request);if(!permission||!permissions.has(permission))throw new HttpError(403,'Permission Atelier insuffisante');if((request.path.endsWith('/assign')||/^\/workshop\/schedules\/[1-9]\d*$/.test(request.path))&&!permissions.has('workshop.assign_technician'))throw new HttpError(403,'Permission d’affectation technicien insuffisante');if(request.body?.bayId&&!permissions.has('workshop.assign_bay'))throw new HttpError(403,'Permission d’affectation pont insuffisante');return permission};
const workshopTransaction=<T>(request:Request,work:(connection:PoolConnection)=>Promise<T>)=>withCurrentAgencyAuthorization(request,async(connection,context)=>{assertFreshWorkshopPermissions(request,context.permissions);return work(connection)});
const workshopTransactionRetry=<T>(request:Request,work:(connection:PoolConnection)=>Promise<T>)=>withCurrentAgencyAuthorizationRetry(request,async(connection,context)=>{assertFreshWorkshopPermissions(request,context.permissions);return work(connection)});
const workshopAuthorize=(permission:WorkshopPermission)=>{const middleware=requirePermission(permission);return(request:Request,response:any,next:(error?:unknown)=>void)=>{workshopActionPermission.set(request,permission);middleware(request,response,async(error?:unknown)=>{if(error)return next(error);try{if(permission==='workshop.plan'&&request.method==='DELETE'&&/^\/workshop\/schedules\/[1-9]\d*$/.test(request.path)){const[schedule]=await query<RowDataPacket[]>('SELECT status FROM schedules WHERE id=?',[idOf(request.params.id)]);if(schedule&&['completed','cancelled'].includes(schedule.status))throw new HttpError(409,'Affectation terminée ou annulée : consultation uniquement')}next()}catch(cause){next(cause)}})}};
const workshopAnyAccess=(permissions:WorkshopPermission[])=>asyncHandler(async(request,_response,next)=>{await assertAnyPermission(request,permissions);const selected=permissions.find(permission=>request.rbac?.permissions.has(permission))!;workshopActionPermission.set(request,selected);next();});
const workshopAssignmentAccess=asyncHandler(async(r,_res,next)=>{await assertPermission(r,'workshop.plan');await assertPermission(r,'workshop.assign_technician');if(r.body.bayId)await assertPermission(r,'workshop.assign_bay');if(/^\/repair-orders\/[1-9]\d*\/assign$/.test(r.path)){const[repairOrder]=await query<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=?',[idOf(r.params.id)]);if(!repairOrder)throw new HttpError(404,'Ordre de réparation introuvable');if(repairOrder.status!=='in_progress')throw new HttpError(409,"L’affectation atelier n’est disponible que pendant les travaux")}if(/^\/workshop\/schedules\/[1-9]\d*$/.test(r.path)){const[schedule]=await query<RowDataPacket[]>('SELECT status FROM schedules WHERE id=?',[idOf(r.params.id)]);if(schedule&&['completed','cancelled'].includes(schedule.status))throw new HttpError(409,'Affectation terminée ou annulée : consultation uniquement')}workshopActionPermission.set(r,'workshop.plan');next();});
const serviceAccess=(permission:ServicePermission)=>{const middleware=requirePermission(permission);return(request:Request,response:any,next:(error?:unknown)=>void)=>{actionPermission.set(request,permission);middleware(request,response,next)}};
const receptionLookupPermissions = ['service.order.create', 'service.diagnostic.create'] as const;
const receptionLookupAccess = asyncHandler(async (request, _response, next) => {
  await assertAnyPermission(request, [...receptionLookupPermissions]);
  const permission = receptionLookupPermissions.find(code => request.rbac?.permissions.has(code))!;
  actionPermission.set(request, permission);
  next();
});
const unrestricted=(request:Request)=>false;
const flow = [
  "planned",
  "received",
  "diagnosis",
  "waiting_approval",
  "in_progress",
  "quality_control",
  "ready",
  "invoiced",
  "delivered",
  "closed",
  "abandonment_pending",
  "abandoned",
];
const normalTransitions:Record<string,string[]>={planned:['received'],received:['diagnosis'],diagnosis:['waiting_approval'],waiting_approval:['in_progress'],in_progress:['quality_control'],quality_control:['ready','in_progress'],delivered:['closed']};
const transitionPermissions:Record<string,ServicePermission>={
  'planned:received':'service.order.receive',
  'received:diagnosis':'service.order.diagnose',
  'diagnosis:waiting_approval':'service.order.diagnose',
  'waiting_approval:in_progress':'service.order.approve',
  'in_progress:quality_control':'service.order.quality_control',
  'quality_control:ready':'service.order.ready',
  'quality_control:in_progress':'service.order.advance',
  'delivered:closed':'service.order.close',
};
const idOf = (v: any) => {
  v = String(v ?? "");
  if (!/^[1-9]\d*$/.test(v)) throw new HttpError(400, "Identifiant invalide");
  return v;
};
const requestKey=(value:unknown)=>{if(value==null)return null;if(typeof value!=='string'||!/^[A-Za-z0-9_-]{8,64}$/.test(value))throw new HttpError(400,'Clé de requête invalide');return value};
const assertPhysicalInteger=(value:unknown,label='La quantité')=>{const quantity=Number(value);if(!Number.isFinite(quantity)||!Number.isInteger(quantity)||quantity<=0)throw new HttpError(400,`${label} doit être un nombre entier supérieur à zéro`);};
workshopRouter.use((request,_response,next)=>{try{if(request.method==='POST'&&/\/repair-orders\/[1-9]\d*\/estimate-items$/.test(request.path)&&request.body?.itemType==='part')assertPhysicalInteger(request.body?.quantity,'La quantité de pièce');if(request.method==='POST'&&/\/repair-orders\/[1-9]\d*\/parts\/reserve$/.test(request.path))assertPhysicalInteger(request.body?.quantity);if(request.method==='PATCH'&&/\/repair-orders\/[1-9]\d*\/parts\/reservations\/[1-9]\d*$/.test(request.path)&&request.body?.status==='consumed'&&request.body?.quantity!=null)assertPhysicalInteger(request.body.quantity,'La quantité consommée');next()}catch(error){next(error)}});
const advisorCandidateFrom = `FROM users u JOIN user_agencies ua ON ua.user_id=u.id AND ua.agency_id=? AND ua.status='ACTIVE' JOIN user_agency_roles uar ON uar.user_agency_id=ua.id JOIN roles role ON role.id=uar.role_id AND role.is_active=TRUE AND role.is_system=FALSE JOIN role_permissions rp ON rp.role_id=role.id AND rp.scope IN('OWN','AGENCY') JOIN permissions p ON p.id=rp.permission_id AND p.is_active=TRUE WHERE u.is_active=TRUE AND p.code IN('service.order.receive','service.order.update') AND ${operationalCandidateSql('u')}`;
// Les comptes ERP restent requis pour le pointage personnel, pas pour
// l'affectation métier d'un employé qualifié par les RH.
const hrTechnicianFrom=`FROM employee_profiles ep JOIN employee_agency_assignments eaa ON eaa.employee_profile_id=ep.id AND eaa.assignment_status='ACTIVE' WHERE ep.employment_status='active' AND ep.is_workshop_technician=TRUE AND eaa.agency_id=?`;
async function eligibleHrTechnician(connection:PoolConnection,employeeId:string,agencyId:string){
  const[rows]=await connection.execute<RowDataPacket[]>(`SELECT ep.id,ep.user_id ${hrTechnicianFrom} AND ep.id=? FOR UPDATE`,[agencyId,employeeId]);
  if(!rows[0])throw new HttpError(400,'Employé non qualifié, inactif ou hors de cette agence');
  return rows[0];
}
async function resolveRepairTechnician(connection:PoolConnection,value:unknown,agencyId:string){
  const raw=String(value??'');
  const byEmployee=/^e:([1-9]\d*)$/.exec(raw);
  const byUser=/^u:([1-9]\d*)$/.exec(raw);
  let employeeId=byEmployee?.[1];
  if(byUser){
    const[linked]=await connection.execute<RowDataPacket[]>('SELECT id FROM employee_profiles WHERE user_id=?',[byUser[1]!]);
    employeeId=linked[0]?String(linked[0].id):undefined;
  }
  if(!employeeId&&!byEmployee&&!byUser){
    const technicianId=idOf(raw);
    const[linked]=await connection.execute<RowDataPacket[]>('SELECT employee_profile_id FROM technicians WHERE id=? AND agency_id=?',[technicianId,agencyId]);
    employeeId=linked[0]?.employee_profile_id==null?undefined:String(linked[0].employee_profile_id);
  }
  if(!employeeId)throw new HttpError(400,'Technicien RH introuvable dans cette agence');
  await eligibleHrTechnician(connection,employeeId,agencyId);
  await connection.execute('INSERT INTO technicians(user_id,employee_profile_id,agency_id) VALUES(NULL,?,?) ON DUPLICATE KEY UPDATE is_active=TRUE',[employeeId,agencyId]);
  const[rows]=await connection.execute<RowDataPacket[]>('SELECT id FROM technicians WHERE employee_profile_id=? AND agency_id=? AND is_active=TRUE',[employeeId,agencyId]);
  if(!rows[0])throw new HttpError(409,'Projection du technicien RH indisponible');
  return String(rows[0].id);
}
async function assertRepairWarehouse(connection:PoolConnection,stock:RowDataPacket|{id:unknown},agencyId:string){
  const[rows]=await connection.execute<RowDataPacket[]>("SELECT l.id FROM part_stocks ps JOIN locations l ON l.id=ps.location_id WHERE ps.id=? AND ps.agency_id=? AND l.agency_id=? AND l.type='warehouse' AND l.is_active=TRUE",[String(stock.id),agencyId,agencyId]);
  if(!rows[0])throw new HttpError(400,'Emplacement de magasin inactif ou sans stock local valide');
}
async function assertAdvisorCandidate(connection:PoolConnection,userId:string,agencyId:string){
  const[rows]=await connection.execute<RowDataPacket[]>(`SELECT u.id ${advisorCandidateFrom} AND u.id=? LIMIT 1`,[agencyId,userId]);
  if(!rows[0])throw new HttpError(400,'Conseiller SAV inactif, hors périmètre ou sans capacité fonctionnelle');
}

async function generateWorkshopInvoice(connection:PoolConnection,input:{repairOrderId:string;agencyId:string;customerId:string;actorId:string;previousStatus:string}){
  const{id:existingId}=((await connection.execute<RowDataPacket[]>("SELECT id FROM invoices WHERE repair_order_id=? AND status<>'cancelled' FOR UPDATE",[input.repairOrderId]))[0][0]??{}) as {id?:string};
  if(existingId)return String(existingId);
  const businessConfig=await getEffectiveBusinessSettings(input.agencyId);
  const[orderTaxRows]=await connection.execute<RowDataPacket[]>('SELECT tax_mode,tax_rate_snapshot,diagnostic_deduction_ht,diagnostic_deduction_source_id FROM repair_orders WHERE id=? FOR UPDATE',[input.repairOrderId]),orderTax=orderTaxRows[0];
  const{taxMode,taxRate:taxRateSnapshot}=workshopTaxSnapshot(orderTax?.tax_mode,orderTax?.tax_rate_snapshot,businessConfig.vatRate);
  const[actualItems]=await connection.execute<RowDataPacket[]>("SELECT i.*,COALESCE(a.manufacturer_share_ht,0) manufacturer_share_ht FROM repair_order_items i LEFT JOIN repair_order_warranty_allocations a ON a.repair_order_item_id=i.id WHERE i.repair_order_id=? AND i.status='active' FOR UPDATE",[input.repairOrderId]);
  if(!actualItems.length)throw new HttpError(409,'Aucun élément réel facturable n’est confirmé');
  const[unregularized]=await connection.execute<RowDataPacket[]>(`SELECT i.id FROM sav_part_request_items i JOIN sav_part_requests request ON request.id=i.request_id WHERE request.repair_order_id=? AND (i.quantity_received+i.quantity_cancelled<>i.quantity_requested OR i.quantity_delivered<>i.quantity_received OR i.quantity_received<>i.quantity_consumed+i.quantity_returned) LIMIT 1 FOR UPDATE`,[input.repairOrderId]);
  if(unregularized[0])throw new HttpError(409,'Les pièces reçues non consommées doivent être retournées avant facturation');
  const[warranties]=await connection.execute<RowDataPacket[]>("SELECT * FROM repair_order_warranties WHERE repair_order_id=? FOR UPDATE",[input.repairOrderId]),warranty=warranties[0];
  if(warranty?.decision_status==='PENDING')throw new HttpError(409,'La décision garantie est encore en attente');
  if(warranty?.decision_status==='APPROVED'&&warranty.allocation_status!=='CONFIRMED')throw new HttpError(409,'La ventilation garantie doit être confirmée avant facturation');
  const allocated=warranty?.decision_status==='APPROVED';
  const split=actualItems.map(item=>{const line=Number(item.line_total),rate=Number(item.tax_rate),manufacturerHt=allocated?Number(item.manufacturer_share_ht):0;if(manufacturerHt<0||manufacturerHt>line+.001)throw new HttpError(409,'Ventilation garantie incohérente');const lineTax=money(line*rate/100),manufacturerTax=line?money(lineTax*manufacturerHt/line):0,customerHt=money(line-manufacturerHt),commercialHt=money(Number(item.discount??0)*(line?customerHt/line:1));return{item,line,rate,lineTax,manufacturerHt,manufacturerTax,customerHt,commercialHt,customerTax:money(lineTax-manufacturerTax)}});
  const subtotal=money(split.reduce((s,x)=>s+x.customerHt,0)),commercial=money(split.reduce((s,x)=>s+x.commercialHt,0)),grossTax=money(split.reduce((s,x)=>s+x.customerTax,0)),deduction=money(Math.min(Number(orderTax?.diagnostic_deduction_ht??0),subtotal)),deductionTax=money(deduction*taxRateSnapshot/100),tax=money(Math.max(0,grossTax-deductionTax)),total=money(Math.max(0,subtotal-deduction)+tax),realTotal=money(split.reduce((s,x)=>s+x.line+x.lineTax,0)),manufacturerSubtotal=money(split.reduce((s,x)=>s+x.manufacturerHt,0)),manufacturerTax=money(split.reduce((s,x)=>s+x.manufacturerTax,0)),manufacturerTotal=money(manufacturerSubtotal+manufacturerTax),no=await nextDocumentNumber(connection,'FAC',input.agencyId);
  const[inv]=await connection.execute<ResultSetHeader>("INSERT INTO invoices(invoice_number,customer_id,agency_id,repair_order_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,tax_mode,price_input_mode,tax_rate_snapshot,created_by)VALUES(?,?,?,?,'workshop','issued',CURDATE(),?,?,?,?,?,?,?,'HT',?,?)",[no,input.customerId,input.agencyId,input.repairOrderId,money(subtotal+commercial),money(deduction+commercial),tax,total,total,businessConfig.currencyCode,taxMode,taxRateSnapshot,input.actorId]);
  for(const x of split.filter(x=>x.customerHt>.001||x.commercialHt>.001)){
    const wholeLine=x.manufacturerHt===0;
    const quantity=wholeLine?Number(x.item.quantity):1;
    const unitPrice=wholeLine?Number(x.item.unit_price):money(x.customerHt+x.commercialHt);
    await connection.execute("INSERT INTO invoice_items(invoice_id,repair_order_item_id,part_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total)VALUES(?,?,?,?,?,?,?,?,?,?)",
      [inv.insertId,x.item.id,x.item.part_id,x.item.description,quantity,unitPrice,x.commercialHt,x.rate,x.customerTax,x.customerHt]);
  }
  if(deduction>.001)await connection.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total,source_type,source_id)VALUES(?,'Déduction des frais de diagnostic',1,0,?,?,-?,0,'DIAGNOSTIC_DEDUCTION',?)",[inv.insertId,deduction,taxRateSnapshot,deductionTax,orderTax?.diagnostic_deduction_source_id]);
  if(total<=.001&&!split.some(x=>x.customerHt>.001||x.commercialHt>.001))await connection.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total)VALUES(?,?,1,0,0,0,0,0)",[inv.insertId,allocated?'Récapitulatif atelier — prise en charge constructeur intégrale':'Récapitulatif atelier — aucun montant à régler']);
  if(allocated&&manufacturerTotal>.001){if(!warranty.provider_id)throw new HttpError(409,'Constructeur de garantie obligatoire');const claimNo=await nextDocumentNumber(connection,'GAR',input.agencyId);const[claim]=await connection.execute<ResultSetHeader>("INSERT INTO warranty_claims(claim_number,warranty_id,provider_id,agency_id,status,subtotal,tax_total,total,balance_due,currency_code,reference,created_by)VALUES(?,?,?,?, 'issued',?,?,?,?,?,?,?)",[claimNo,warranty.id,warranty.provider_id,input.agencyId,manufacturerSubtotal,manufacturerTax,manufacturerTotal,manufacturerTotal,businessConfig.currencyCode,warranty.authorization_reference,input.actorId]);for(const x of split.filter(x=>x.manufacturerHt>.001))await connection.execute("INSERT INTO warranty_claim_items(claim_id,repair_order_item_id,description,item_type,quantity_snapshot,real_line_total_ht,tax_rate_snapshot,manufacturer_share_ht,manufacturer_tax,manufacturer_total)VALUES(?,?,?,?,?,?,?,?,?,?)",[claim.insertId,x.item.id,x.item.description,x.item.item_type,x.item.quantity,x.line,x.rate,x.manufacturerHt,x.manufacturerTax,money(x.manufacturerHt+x.manufacturerTax)])}
  await connection.execute("UPDATE repair_orders SET status='invoiced',actual_total=? WHERE id=?",[realTotal,input.repairOrderId]);
  await connection.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,?,'invoiced','Contrôle qualité validé — facture atelier émise automatiquement',?)",[input.repairOrderId,input.previousStatus,input.actorId]);
  return String(inv.insertId);
}
async function generateGroupedWorkshopInvoice(connection:PoolConnection,input:{groupId:string;agencyId:string;customerId:string;actorId:string}){
  const [prior]=await connection.execute<RowDataPacket[]>('SELECT id FROM invoices WHERE service_reception_group_id=? FOR UPDATE',[input.groupId]);
  if(prior[0])return String(prior[0].id);
  const [orders]=await connection.execute<RowDataPacket[]>(`SELECT ro.id,ro.status,ro.workflow_step,ro.order_number,ro.tax_mode,ro.tax_rate_snapshot,ro.diagnostic_deduction_ht,ro.diagnostic_deduction_source_id,
    v.vin,v.registration_number,COALESCE(CONCAT_WS(' ',v.identity_brand,v.identity_model,v.identity_version),v.vin) vehicle_label
    FROM service_diagnostics d JOIN repair_orders ro ON ro.id=d.repair_order_id JOIN vehicles v ON v.id=ro.vehicle_id
    WHERE d.reception_group_id=? ORDER BY d.reception_position FOR UPDATE`,[input.groupId]);
  if(orders.length<2||orders.some(order=>order.workflow_step!=='COMPLETED'||order.status!=='ready'))throw new HttpError(409,'Tous les OR et contrôles qualité doivent être finalisés');
  const config=await getEffectiveBusinessSettings(input.agencyId);
  const splits:Array<{order:RowDataPacket;item:RowDataPacket;line:number;rate:number;lineTax:number;manufacturerHt:number;manufacturerTax:number;customerHt:number;customerTax:number;commercialHt:number}>=[];
  const claims:Array<{order:RowDataPacket;warranty:RowDataPacket;items:typeof splits}>=[];
  let deductionTotal=0,deductionTaxTotal=0;
  for(const order of orders){
    const [quality]=await connection.execute<RowDataPacket[]>('SELECT result FROM repair_quality_controls WHERE repair_order_id=? ORDER BY controlled_at DESC LIMIT 1 FOR UPDATE',[order.id]);
    if(quality[0]?.result!=='passed')throw new HttpError(409,'Contrôle qualité validé obligatoire pour chaque OR');
    const [unregularized]=await connection.execute<RowDataPacket[]>(`SELECT i.id FROM sav_part_request_items i JOIN sav_part_requests request ON request.id=i.request_id WHERE request.repair_order_id=? AND (i.quantity_received+i.quantity_cancelled<>i.quantity_requested OR i.quantity_delivered<>i.quantity_received OR i.quantity_received<>i.quantity_consumed+i.quantity_returned) LIMIT 1 FOR UPDATE`,[order.id]);
    if(unregularized[0])throw new HttpError(409,'Pièces reçues non consommées à retourner avant facturation');
    const [items]=await connection.execute<RowDataPacket[]>("SELECT i.*,COALESCE(a.manufacturer_share_ht,0) manufacturer_share_ht FROM repair_order_items i LEFT JOIN repair_order_warranty_allocations a ON a.repair_order_item_id=i.id WHERE i.repair_order_id=? AND i.status='active' FOR UPDATE",[order.id]);
    if(!items.length)throw new HttpError(409,'Un OR ne contient aucun élément réel facturable');
    const [warranties]=await connection.execute<RowDataPacket[]>('SELECT * FROM repair_order_warranties WHERE repair_order_id=? FOR UPDATE',[order.id]),warranty=warranties[0];
    if(warranty?.decision_status==='PENDING'||warranty?.decision_status==='APPROVED'&&warranty.allocation_status!=='CONFIRMED')throw new HttpError(409,'Décision ou ventilation de garantie en attente');
    const allocated=warranty?.decision_status==='APPROVED';
    const orderSplits=items.map(item=>{
      const line=Number(item.line_total),rate=Number(item.tax_rate),manufacturerHt=allocated?Number(item.manufacturer_share_ht):0;
      if(manufacturerHt<0||manufacturerHt>line+.001)throw new HttpError(409,'Ventilation garantie incohérente');
      const lineTax=money(line*rate/100),manufacturerTax=line?money(lineTax*manufacturerHt/line):0,customerHt=money(line-manufacturerHt),commercialHt=money(Number(item.discount??0)*(line?customerHt/line:1));
      return{order,item,line,rate,lineTax,manufacturerHt,manufacturerTax,customerHt,commercialHt,customerTax:money(lineTax-manufacturerTax)};
    });
    splits.push(...orderSplits);
    const customerSubtotal=money(orderSplits.reduce((sum,item)=>sum+item.customerHt,0)),deduction=money(Math.min(Number(order.diagnostic_deduction_ht??0),customerSubtotal)),rate=order.tax_mode==='TAX_EXEMPT'?0:Number(order.tax_rate_snapshot??config.vatRate);
    deductionTotal=money(deductionTotal+deduction);deductionTaxTotal=money(deductionTaxTotal+money(deduction*rate/100));
    if(allocated&&orderSplits.some(item=>item.manufacturerHt>.001))claims.push({order,warranty,items:orderSplits});
  }
  const subtotal=money(splits.reduce((sum,item)=>sum+item.customerHt,0)),commercial=money(splits.reduce((sum,item)=>sum+item.commercialHt,0)),tax=money(Math.max(0,splits.reduce((sum,item)=>sum+item.customerTax,0)-deductionTaxTotal)),total=money(Math.max(0,subtotal-deductionTotal)+tax);
  const [groups]=await connection.execute<RowDataPacket[]>('SELECT tax_mode FROM service_reception_groups WHERE id=? FOR UPDATE',[input.groupId]);
  const taxMode=groups[0]?.tax_mode==='TAX_EXEMPT'?'TAX_EXEMPT':'TAXABLE',number=await nextDocumentNumber(connection,'FAC',input.agencyId);
  const [invoice]=await connection.execute<ResultSetHeader>("INSERT INTO invoices(invoice_number,customer_id,agency_id,service_reception_group_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,tax_mode,price_input_mode,tax_rate_snapshot,created_by) VALUES(?,?,?,?,'workshop','issued',CURDATE(),?,?,?,?,?,?,?,'HT',?,?)",[number,input.customerId,input.agencyId,input.groupId,money(subtotal+commercial),money(deductionTotal+commercial),tax,total,total,config.currencyCode,taxMode,taxMode==='TAX_EXEMPT'?0:Number(orders[0]!.tax_rate_snapshot??config.vatRate),input.actorId]);
  for(const x of splits.filter(x=>x.customerHt>.001||x.commercialHt>.001)){
    const wholeLine=x.manufacturerHt===0,quantity=wholeLine?Number(x.item.quantity):1,unitPrice=wholeLine?Number(x.item.unit_price):money(x.customerHt+x.commercialHt);
    await connection.execute('INSERT INTO invoice_items(invoice_id,repair_order_item_id,part_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,?,?,?,?,?,?,?,?,?)',[invoice.insertId,x.item.id,x.item.part_id,`${x.order.order_number} · ${x.order.vehicle_label} · ${x.order.registration_number??'—'} · VIN ${x.order.vin} — ${x.item.description}`,quantity,unitPrice,x.commercialHt,x.rate,x.customerTax,x.customerHt]);
  }
  for(const order of orders){
    const deduction=money(Math.min(Number(order.diagnostic_deduction_ht??0),splits.filter(item=>String(item.order.id)===String(order.id)).reduce((sum,item)=>sum+item.customerHt,0)));
    if(deduction>.001){const rate=order.tax_mode==='TAX_EXEMPT'?0:Number(order.tax_rate_snapshot??config.vatRate);await connection.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total,source_type,source_id) VALUES(?,?,1,0,?,?,?,0,'DIAGNOSTIC_DEDUCTION',?)",[invoice.insertId,`Déduction diagnostic — ${order.vehicle_label} · VIN ${order.vin}`,deduction,rate,-money(deduction*rate/100),order.diagnostic_deduction_source_id]);}
  }
  if(total<=.001&&!splits.some(x=>x.customerHt>.001||x.commercialHt>.001))await connection.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,'Récapitulatif atelier — aucun montant à régler',1,0,0,0,0,0)",[invoice.insertId]);
  for(const claim of claims){
    if(!claim.warranty.provider_id)throw new HttpError(409,'Constructeur de garantie obligatoire');
    const manufacturerSubtotal=money(claim.items.reduce((sum,item)=>sum+item.manufacturerHt,0)),manufacturerTax=money(claim.items.reduce((sum,item)=>sum+item.manufacturerTax,0)),manufacturerTotal=money(manufacturerSubtotal+manufacturerTax),claimNo=await nextDocumentNumber(connection,'GAR',input.agencyId);
    const [created]=await connection.execute<ResultSetHeader>("INSERT INTO warranty_claims(claim_number,warranty_id,provider_id,agency_id,status,subtotal,tax_total,total,balance_due,currency_code,reference,created_by) VALUES(?,?,?,?, 'issued',?,?,?,?,?,?,?)",[claimNo,claim.warranty.id,claim.warranty.provider_id,input.agencyId,manufacturerSubtotal,manufacturerTax,manufacturerTotal,manufacturerTotal,config.currencyCode,claim.warranty.authorization_reference,input.actorId]);
    for(const x of claim.items.filter(item=>item.manufacturerHt>.001))await connection.execute('INSERT INTO warranty_claim_items(claim_id,repair_order_item_id,description,item_type,quantity_snapshot,real_line_total_ht,tax_rate_snapshot,manufacturer_share_ht,manufacturer_tax,manufacturer_total) VALUES(?,?,?,?,?,?,?,?,?,?)',[created.insertId,x.item.id,x.item.description,x.item.item_type,x.item.quantity,x.line,x.rate,x.manufacturerHt,x.manufacturerTax,money(x.manufacturerHt+x.manufacturerTax)]);
  }
  for(const order of orders){
    const real=money(splits.filter(item=>String(item.order.id)===String(order.id)).reduce((sum,item)=>sum+item.line+item.lineTax,0));
    await connection.execute("UPDATE repair_orders SET status='invoiced',actual_total=? WHERE id=?",[real,order.id]);
    await connection.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by) VALUES(?,'ready','invoiced','Facture SAV globale émise après finalisation de tous les OR',?)",[order.id,input.actorId]);
  }
  return String(invoice.insertId);
}
const txt = (v: any, n: string, max = 500, req = false) => {
  v = String(v ?? "").trim();
  if (req && !v) throw new HttpError(400, `${n} est requis`);
  if (v.length > max) throw new HttpError(400, `${n} est trop long`);
  return v || null;
};
const dateTime = (value: any, name: string) => {
  const raw=String(value??"").trim().replace("T"," ").replace(/Z$/,"");
  if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(raw)||Number.isNaN(Date.parse(raw.replace(" ","T")))) throw new HttpError(400,`${name} invalide`);
  return raw.length===16?`${raw}:00`:raw;
};
const isoDate=(value:any,name:string)=>{const raw=String(value??"");if(!/^\d{4}-\d{2}-\d{2}$/.test(raw)||Number.isNaN(Date.parse(`${raw}T00:00:00`)))throw new HttpError(400,`${name} invalide`);return raw;};
const ensureWritable=(ro:any,allowed?:string[])=>{if(['quality_control','ready','invoiced','delivered','closed','cancelled','abandonment_pending','abandoned'].includes(ro.status))throw new HttpError(409,`OR ${ro.status}: modification interdite`);if(allowed&&!allowed.includes(ro.status))throw new HttpError(409,`Action interdite au statut ${ro.status}`);};
async function completeInterventionSchedules(connection:PoolConnection,interventionId:string,changedBy:string){
  const[activeSessions]=await connection.execute<RowDataPacket[]>("SELECT id FROM work_sessions WHERE intervention_id=? AND status IN('running','paused') LIMIT 1 FOR UPDATE",[interventionId]);
  if(activeSessions[0])throw new HttpError(409,'Une session est encore active');
  const[schedules]=await connection.execute<RowDataPacket[]>("SELECT s.* FROM schedules s JOIN interventions i ON i.id=s.intervention_id AND i.repair_order_id=s.repair_order_id WHERE s.intervention_id=? AND (s.technician_id IS NULL OR s.technician_id=i.technician_id) AND s.status IN('planned','confirmed','in_progress') FOR UPDATE",[interventionId]);
  for(const schedule of schedules){
    await connection.execute("UPDATE schedules SET status='completed' WHERE id=?",[schedule.id]);
    await connection.execute("INSERT INTO workshop_schedule_history(schedule_id,action,old_values,new_values,changed_by)VALUES(?,'updated',?,JSON_OBJECT('status','completed'),?)",[schedule.id,JSON.stringify(schedule),changedBy]);
  }
  return schedules.map(schedule=>String(schedule.id));
}
async function assertWorkNotStarted(connection:PoolConnection,repairOrderId:string){
  const[started]=await connection.execute<RowDataPacket[]>(WORK_STARTED_COUNT_SQL,[repairOrderId]);
  if(workStartedFromEvidence({startedSessionCount:started[0]?.started_session_count}))throw new HttpError(409,"Cette action n'est plus disponible car les travaux ont déjà commencé.");
}
async function assertCustomerDidNotReject(connection:PoolConnection,repairOrderId:string){
  const[decisions]=await connection.execute<RowDataPacket[]>('SELECT approved FROM repair_approvals WHERE repair_order_id=? ORDER BY recorded_at DESC LIMIT 1 FOR UPDATE',[repairOrderId]);
  if(decisions[0]&&!Boolean(decisions[0].approved))throw new HttpError(409,"Les travaux ne peuvent pas être démarrés car le client a refusé l'intervention.");
}
const workshopScope=(r:Request,a='s',technicianColumn=`${a}.technician_id`)=>{const permission=r.rbac?.permissions.get(workshopActionPermission.get(r)??'workshop.view');if(permission==='AGENCY')return{sql:`${a}.agency_id=?`,p:[r.user!.agencyId]};if(permission==='OWN')return{sql:`${a}.agency_id=? AND EXISTS(SELECT 1 FROM technicians own_t WHERE own_t.id=${technicianColumn} AND own_t.user_id=?)`,p:[r.user!.agencyId,r.user!.sub]};throw new HttpError(403,'Périmètre atelier insuffisant.');};
const workshopInterventionScope=(r:Request)=>{const permission=r.rbac?.permissions.get(workshopActionPermission.get(r)??'workshop.intervention.view');if(permission==='AGENCY')return{sql:'ro.agency_id=?',p:[r.user!.agencyId]};if(permission==='OWN')return{sql:'ro.agency_id=? AND EXISTS(SELECT 1 FROM technicians own_t WHERE own_t.id=i.technician_id AND own_t.user_id=?)',p:[r.user!.agencyId,r.user!.sub]};throw new HttpError(403,'Périmètre interventions insuffisant.');};
const workshopAgencyScope=(r:Request,a:string)=>{const permission=r.rbac?.permissions.get(workshopActionPermission.get(r)??'workshop.view');if(permission==='AGENCY')return{sql:`${a}.agency_id=?`,p:[r.user!.agencyId]};if(permission==='OWN')throw new HttpError(403,'Le périmètre OWN ne couvre pas les ressources collectives Atelier');throw new HttpError(403,'Périmètre Atelier insuffisant');};
const agencyFromQuery=(r:Request)=>unrestricted(r)&&r.query.agencyId?idOf(r.query.agencyId):r.user!.agencyId!;
const workshopAgencyFromQuery=(r:Request)=>r.user!.agencyId!;
const workshopOwnTechnician=(r:Request,userId:string)=>r.rbac?.permissions.get(workshopActionPermission.get(r)??'workshop.session.track')==='OWN'&&userId!==r.user!.sub;
const workshopSupervisionOwnForbidden=(r:Request)=>r.rbac?.permissions.get(workshopActionPermission.get(r)??'workshop.view')==='OWN';
async function assertWorkshopAgencyScope(r:Request,agencyId:string){const permission=workshopActionPermission.get(r)??'workshop.view';const granted=r.rbac?.permissions.get(permission);if(granted==='AGENCY'&&String(r.user!.agencyId)===agencyId)return;throw new HttpError(403,'Périmètre Atelier insuffisant');}
const permissionScope=(r:Request,permission:WorkshopPermission)=>r.rbac?.permissions.get(permission);
const productivityFilters=(r:Request)=>{
  const granted=permissionScope(r,'workshop.productivity.view');


  if(granted==='AGENCY')return{technician:{sql:'t.agency_id=?',p:[r.user!.agencyId]},schedule:{sql:'s.agency_id=?',p:[r.user!.agencyId]},bay:{sql:'b.agency_id=?',p:[r.user!.agencyId]},personal:false};
  if(granted==='OWN')return{technician:{sql:'t.agency_id=? AND t.user_id=?',p:[r.user!.agencyId,r.user!.sub]},schedule:{sql:'s.agency_id=? AND EXISTS(SELECT 1 FROM technicians own_t WHERE own_t.id=s.technician_id AND own_t.user_id=?)',p:[r.user!.agencyId,r.user!.sub]},bay:{sql:'1=0',p:[]},personal:true};
  throw new HttpError(403,'Périmètre productivité insuffisant');
};
workshopRouter.get('/workshop/config',workshopAuthorize('workshop.view'),asyncHandler(async(r,res)=>{const agencyId=workshopAgencyFromQuery(r),config=await getEffectiveBusinessSettings(agencyId);res.json({vatRate:config.vatRate,allowFlatLabor:config.allowFlatLabor,rates:await effectiveLaborRates(agencyId),currencyCode:config.currencyCode})}));
const scope=(r:Request,a='ro')=>{
  const permissionCode=actionPermission.get(r)??'service.order.view';
  const permission=r.rbac?.permissions.get(permissionCode);
  const agencyId=r.user!.agencyId,actorId=r.user!.sub;
  if(permission==='AGENCY')return {sql:`${a}.agency_id=?`,p:[agencyId]};
  if(permission==='OWN'){
    if(permissionCode==='service.order.advance')return {
      sql:`${a}.agency_id=? AND (${a}.advisor_id=? OR EXISTS(
        SELECT 1 FROM interventions own_i JOIN technicians own_t ON own_t.id=own_i.technician_id
        WHERE own_i.repair_order_id=${a}.id AND own_t.user_id=?))`,
      p:[agencyId,actorId,actorId],
    };
    return {sql:`${a}.agency_id=? AND ${a}.advisor_id=?`,p:[agencyId,actorId]};
  }
  throw new HttpError(403,'Périmètre SAV insuffisant.');
};
const externalCustomerAccess=[serviceAccess('service.order.view'),requirePermission('customers.view')] as const;
const externalCustomerSearch=(value:unknown)=>String(value??'').trim().slice(0,200);
const externalVisits=`(SELECT d.customer_id,d.vehicle_id,d.agency_id,d.advisor_id,d.repair_order_id,d.created_at FROM service_diagnostics d WHERE d.vehicle_commercial_origin='EXTERNAL' UNION ALL SELECT ro.customer_id,ro.vehicle_id,ro.agency_id,ro.advisor_id,ro.id repair_order_id,ro.created_at FROM repair_orders ro WHERE ro.vehicle_commercial_origin='EXTERNAL')`;
const requireTransitionPermission=asyncHandler(async(r,_res,next)=>{
  const id=idOf(r.params.id),nextStatus=txt(r.body.status,'Statut',40,true)!;
  const [current]=await query<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=?',[id]);
  if(!current)throw new HttpError(404,'Ordre de réparation introuvable');
  const permission=nextStatus==='cancelled'?'service.order.cancel':transitionPermissions[`${current.status}:${nextStatus}`];
  if(!permission)throw new HttpError(409,`Transition ${current.status} → ${nextStatus} interdite`);
  await assertPermission(r,permission);actionPermission.set(r,permission);next();
});
async function permissionCoversAgency(r:Request,permission:string,agencyId:string){
  const permissionScope=r.rbac?.permissions.get(permission);

  if(permissionScope==='OWN')return permission.startsWith('parts.')?false:String(r.user!.agencyId)===agencyId;
  if(permissionScope==='AGENCY')return String(r.user!.agencyId)===agencyId;

  return false;
}
const partsOrderAccess=(resolvePermission:PartsReservationPermission|((request:Request)=>PartsReservationPermission))=>asyncHandler(async(r,_res,next)=>{
  const permission=typeof resolvePermission==='function'?resolvePermission(r):resolvePermission;
  await assertPermission(r,permission);
  const id=idOf(r.params.id),[repairOrder]=await query<RowDataPacket[]>('SELECT id,agency_id,status FROM repair_orders WHERE id=?',[id]);
  if(!repairOrder)throw new HttpError(404,'Ordre de réparation introuvable');
  if(!await permissionCoversAgency(r,permission,String(repairOrder.agency_id)))throw new HttpError(403,'Périmètre de réservation Pièces insuffisant');
  partsOrderContext.set(r,{id,agencyId:String(repairOrder.agency_id),status:String(repairOrder.status),permission});
  next();
});
const partsOrderAnyAccess=(permissions:PartsReservationPermission[])=>asyncHandler(async(r,_res,next)=>{
  await assertAnyPermission(r,permissions);
  const id=idOf(r.params.id),[repairOrder]=await query<RowDataPacket[]>('SELECT id,agency_id,status FROM repair_orders WHERE id=?',[id]);
  if(!repairOrder)throw new HttpError(404,'Ordre de réparation introuvable');
  let permission:PartsReservationPermission|undefined;
  for(const candidate of permissions)if(r.rbac?.permissions.has(candidate)&&await permissionCoversAgency(r,candidate,String(repairOrder.agency_id))){permission=candidate;break;}
  if(!permission)throw new HttpError(403,'Périmètre de réservation Pièces insuffisant');
  partsOrderContext.set(r,{id,agencyId:String(repairOrder.agency_id),status:String(repairOrder.status),permission});
  next();
});
const scopedPartsOrder=(r:Request)=>{const context=partsOrderContext.get(r);if(!context)throw new HttpError(403,'Contexte de réservation Pièces absent');return{id:context.id,agency_id:context.agencyId,status:context.status};};
const reservationMutationPermission=(r:Request):PartsReservationPermission=>{const status=r.body?.status;if(!['consumed','released'].includes(status))throw new HttpError(400,'Action de réservation invalide');return status==='consumed'?'parts.reservation.consume':'parts.reservation.release';};
const partsQueueScope=(r:Request,alias='ro')=>{const granted=r.rbac?.permissions.get('parts.reservation.view');if(granted==='AGENCY')return{sql:`${alias}.agency_id=?`,params:[String(r.user!.agencyId)]};throw new HttpError(403,'Le périmètre OWN ne couvre pas la file collective Pièces');};
const serviceCustomerScope=(r:Request,alias='c')=>{
  const permission = actionPermission.get(r) ?? 'service.order.create';
  const granted = r.rbac?.permissions.get(permission);


  if(granted==='AGENCY')return{sql:`${alias}.agency_id=?`,params:[String(r.user!.agencyId)]};
  if(granted==='OWN')return{sql:`${alias}.agency_id=? AND ${alias}.assigned_user_id=?`,params:[String(r.user!.agencyId),r.user!.sub]};
  throw new HttpError(403,'Périmètre SAV insuffisant');
};
async function serviceCustomerAgency(r:Request,customerId:string){
  const scoped=serviceCustomerScope(r);
  const [customer]=await query<RowDataPacket[]>(`SELECT c.agency_id FROM customers c WHERE c.id=? AND ${scoped.sql}`,[customerId,...scoped.params]);
  if(!customer)throw new HttpError(403,'Client hors périmètre SAV');
  return String(customer.agency_id);
}
const requirePartsStockAccess=asyncHandler(async(r,_res,next)=>{
  let isPart=String(r.body.itemType??'')==='part';
  if(r.params.itemId){const [item]=await query<RowDataPacket[]>('SELECT roi.item_type,ro.status repair_order_status FROM repair_order_items roi JOIN repair_orders ro ON ro.id=roi.repair_order_id WHERE roi.id=? AND roi.repair_order_id=?',[idOf(r.params.itemId),idOf(r.params.id)]);if(!item)throw new HttpError(404,'Ligne OR introuvable');if(item.repair_order_status!=='in_progress')throw new HttpError(409,"Les lignes facturables ne sont modifiables que pendant les travaux");isPart=item.item_type==='part';}
  if(!isPart)return next();
  await assertPermission(r,'parts.stock.adjust');
  const [repairOrder]=await query<RowDataPacket[]>('SELECT agency_id FROM repair_orders WHERE id=?',[idOf(r.params.id)]);
  if(!repairOrder||!await permissionCoversAgency(r,'parts.stock.adjust',String(repairOrder.agency_id)))throw new HttpError(403,'Périmètre Parts insuffisant pour cette agence');
  next();
});
const select = `SELECT ro.*,a.name agency_name,CASE WHEN ro.intervention_owner='LCA' THEN 'La Congolaise de l’Automobile (LCA)' ELSE CONCAT_WS(' ',c.first_name,c.last_name) END customer_name,c.phone customer_phone,v.vin,v.registration_number,COALESCE(NULLIF(TRIM(CONCAT_WS(' ',COALESCE(NULLIF(v.identity_brand,''),b.name),COALESCE(NULLIF(v.identity_model,''),m.name),COALESCE(NULLIF(v.identity_version,''),ve.name))),''),v.vin) vehicle_label,CONCAT_WS(' ',u.first_name,u.last_name) advisor_name FROM repair_orders ro JOIN agencies a ON a.id=ro.agency_id LEFT JOIN customers c ON c.id=ro.customer_id JOIN vehicles v ON v.id=ro.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN users u ON u.id=ro.advisor_id`;
async function one(id: string, r: Request): Promise<any> {
  const s = scope(r),
    [x] = await query<RowDataPacket[]>(`${select} WHERE ro.id=? AND ${s.sql}`, [
      id,
      ...s.p,
    ]);
  if (!x) throw new HttpError(404, "Ordre de réparation introuvable");
  return x;
}
async function detail(id: string, r: Request): Promise<any> {
  const ro = await one(id, r);
  const mayViewReservations=await permissionCoversAgency(r,'parts.reservation.view',String(ro.agency_id));
  const [
    items,
    schedules,
    diagnostics,
    interventions,
    inspection,
    approvals,
    history,
    sessions,
    reservations,
    qualityControls,
    handovers,
    invoiceBalance,
    financialRows,
    estimateItems,
    estimateRows,
    workStartedRows,
  ] = await Promise.all([
    query<RowDataPacket[]>(
      "SELECT i.*,p.reference part_reference FROM repair_order_items i LEFT JOIN parts p ON p.id=i.part_id WHERE i.repair_order_id=?",
      [id],
    ),
    query<RowDataPacket[]>(
      `SELECT s.*,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name,b.name bay_name FROM schedules s LEFT JOIN technicians t ON t.id=s.technician_id LEFT JOIN users u ON u.id=t.user_id LEFT JOIN employee_profiles ep ON ep.id=t.employee_profile_id LEFT JOIN workshop_bays b ON b.id=s.bay_id WHERE s.repair_order_id=?`,
      [id],
    ),
    query<RowDataPacket[]>(
      "SELECT d.*,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name FROM diagnostics d LEFT JOIN technicians t ON t.id=d.technician_id LEFT JOIN users u ON u.id=t.user_id LEFT JOIN employee_profiles ep ON ep.id=t.employee_profile_id WHERE d.repair_order_id=? ORDER BY d.diagnosed_at DESC",
      [id],
    ),
    query<RowDataPacket[]>(
      `SELECT i.*,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name,COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT('employeeId',assigned.employee_profile_id,'name',CONCAT_WS(' ',ep.first_name,ep.last_name))) FROM intervention_technicians assigned JOIN employee_profiles ep ON ep.id=assigned.employee_profile_id WHERE assigned.intervention_id=i.id AND assigned.removed_at IS NULL),JSON_ARRAY()) technician_assignments FROM interventions i LEFT JOIN technicians t ON t.id=i.technician_id LEFT JOIN users u ON u.id=t.user_id LEFT JOIN employee_profiles ep ON ep.id=t.employee_profile_id WHERE i.repair_order_id=? ORDER BY i.id`,
      [id],
    ),
    query<RowDataPacket[]>(
      "SELECT * FROM vehicle_reception_inspections WHERE repair_order_id=?",
      [id],
    ),
    query<RowDataPacket[]>(
      "SELECT a.*,CONCAT_WS(' ',u.first_name,u.last_name) recorded_by_name FROM repair_approvals a LEFT JOIN users u ON u.id=a.recorded_by WHERE a.repair_order_id=? ORDER BY a.recorded_at DESC",
      [id],
    ),
    query<RowDataPacket[]>(
      "SELECT h.*,CONCAT_WS(' ',u.first_name,u.last_name) changed_by_name FROM repair_order_status_history h LEFT JOIN users u ON u.id=h.changed_by WHERE h.repair_order_id=? ORDER BY h.changed_at DESC",
      [id],
    ),
    query<RowDataPacket[]>(
      "SELECT ws.*,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name FROM work_sessions ws JOIN technicians t ON t.id=ws.technician_id LEFT JOIN users u ON u.id=t.user_id LEFT JOIN employee_profiles ep ON ep.id=t.employee_profile_id WHERE ws.repair_order_id=? ORDER BY ws.started_at DESC",
      [id],
    ),
    mayViewReservations?query<RowDataPacket[]>("SELECT pr.*,p.reference part_reference,p.name part_name,l.name location_name FROM part_reservations pr JOIN parts p ON p.id=pr.part_id LEFT JOIN locations l ON l.id=pr.location_id WHERE pr.repair_order_id=? ORDER BY pr.created_at DESC",[id]):Promise.resolve([]),
    query<RowDataPacket[]>("SELECT qc.*,CONCAT_WS(' ',u.first_name,u.last_name) controlled_by_name FROM repair_quality_controls qc LEFT JOIN users u ON u.id=qc.controlled_by WHERE qc.repair_order_id=? ORDER BY qc.controlled_at DESC",[id]),
    query<RowDataPacket[]>("SELECT h.*,CONCAT_WS(' ',u.first_name,u.last_name) handed_over_by_name FROM repair_order_handovers h LEFT JOIN users u ON u.id=h.handed_over_by WHERE h.repair_order_id=?",[id]),
    query<RowDataPacket[]>("SELECT id,invoice_number,status,balance_due FROM invoices WHERE (repair_order_id=? OR service_reception_group_id=(SELECT reception_group_id FROM service_diagnostics WHERE repair_order_id=?)) AND status<>'cancelled' ORDER BY id DESC",[id,id]),
    query<RowDataPacket[]>("SELECT item_type,COALESCE(SUM(quantity*unit_price),0) gross,COALESCE(SUM(discount),0) discount,COALESCE(SUM(line_total),0) subtotal,COALESCE(SUM(line_total*tax_rate/100),0) tax FROM repair_order_items WHERE repair_order_id=? AND status='active' GROUP BY item_type",[id]),
    query<RowDataPacket[]>("SELECT e.*,p.reference part_reference,i.id intervention_id,i.technician_id intervention_technician_id,i.status intervention_status,i.actual_hours,pr.id reservation_id,pr.quantity reserved_quantity,pr.consumed_quantity,pr.status reservation_status,roi.id actual_item_id,roi.quantity actual_quantity FROM repair_order_estimate_items e LEFT JOIN parts p ON p.id=e.part_id LEFT JOIN interventions i ON i.estimate_item_id=e.id LEFT JOIN part_reservations pr ON pr.estimate_item_id=e.id LEFT JOIN repair_order_items roi ON roi.estimate_item_id=e.id AND roi.status='active' WHERE e.repair_order_id=? ORDER BY e.id",[id]),
    query<RowDataPacket[]>("SELECT item_type,COALESCE(SUM(quantity*unit_price),0) gross,COALESCE(SUM(discount),0) discount,COALESCE(SUM(line_total),0) subtotal,COALESCE(SUM(line_total*tax_rate/100),0) tax FROM repair_order_estimate_items WHERE repair_order_id=? GROUP BY item_type",[id]),
    query<RowDataPacket[]>(WORK_STARTED_COUNT_SQL,[id]),
  ]);
  const mayViewInvoice=await permissionCoversAgency(r,'billing.invoice.view',String(ro.agency_id)),mayViewPayments=await permissionCoversAgency(r,'billing.payment.view',String(ro.agency_id)),mayCollectPayment=await permissionCoversAgency(r,'billing.payment.collect',String(ro.agency_id)),mayAccessInvoice=mayViewInvoice||mayViewPayments||mayCollectPayment;
  const invoices=mayAccessInvoice?await query<RowDataPacket[]>("SELECT id,invoice_number,status,subtotal,tax_total,total,amount_paid,balance_due,issue_date FROM invoices WHERE (repair_order_id=? OR service_reception_group_id=(SELECT reception_group_id FROM service_diagnostics WHERE repair_order_id=?)) AND status<>'cancelled' ORDER BY id DESC",[id,id]):[];
  const visibleInvoice=invoices[0]?(mayViewPayments||mayCollectPayment?invoices[0]:{...invoices[0],amount_paid:null,balance_due:null}):null;
  const businessConfig=await getEffectiveBusinessSettings(String(ro.agency_id));
  const supplementRows=await query<RowDataPacket[]>(`SELECT s.*,CONCAT_WS(' ',creator.first_name,creator.last_name) created_by_name,CONCAT_WS(' ',decider.first_name,decider.last_name) decided_by_name FROM repair_estimate_supplements s LEFT JOIN users creator ON creator.id=s.created_by LEFT JOIN users decider ON decider.id=s.decided_by WHERE s.repair_order_id=? ORDER BY s.id DESC`,[id]);
  const supplementItems=supplementRows.length?await query<RowDataPacket[]>(`SELECT i.*,p.reference part_reference,r.code labor_rate_code,r.label labor_rate_label FROM repair_estimate_supplement_items i LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN workshop_labor_rates r ON r.id=i.labor_rate_id WHERE i.supplement_id IN (${supplementRows.map(()=>'?').join(',')}) ORDER BY i.id`,supplementRows.map(x=>x.id)):[];
  const supplements=supplementRows.map(s=>({...s,items:supplementItems.filter(i=>String(i.supplement_id)===String(s.id))}));
  const financialSummary=repairOrderFinancialSummary(financialRows as any,businessConfig.currencyCode);
  const estimateSummary=repairOrderFinancialSummary(estimateRows as any,businessConfig.currencyCode);
  const confirmedActualItems=estimateItems.filter(item=>item.actual_item_id!=null||item.item_type==='part'&&item.reservation_status==='released').length,activeActualItems=items.filter(item=>item.status==='active').length;
  const actualBillable=actualBillableState(estimateItems.length,confirmedActualItems,activeActualItems);
  const contractMileage=inspection[0]?.mileage==null?Number(ro.mileage_in):Number(inspection[0].mileage),[warranty,vehicleWarranty]=await Promise.all([warrantyDetail(id),evaluateVehicleWarranty(String(ro.vehicle_id),contractMileage)]),latestApproval=approvals[0]??null,workStarted=workStartedFromEvidence({startedSessionCount:workStartedRows[0]?.started_session_count});
  const customerApproval=customerApprovalState({status:String(ro.status),latestApproval:latestApproval?{approved:latestApproval.approved,approvedAmount:latestApproval.approved_amount==null?null:Number(latestApproval.approved_amount)}:null,workStarted,warrantyDecisionStatus:(warranty as any)?.decision_status??null,estimateTotal:estimateSummary.total});
  const [workflowTechnicians,workflowHistory]=ro.workflow_step?await Promise.all([query<RowDataPacket[]>(`SELECT assignment.employee_profile_id id,CONCAT_WS(' ',employee.first_name,employee.last_name) name,assignment.assigned_at FROM repair_order_technicians assignment JOIN employee_profiles employee ON employee.id=assignment.employee_profile_id WHERE assignment.repair_order_id=? AND assignment.removed_at IS NULL ORDER BY employee.last_name,employee.first_name`,[id]),query<RowDataPacket[]>(`SELECT entry.*,CONCAT_WS(' ',actor.first_name,actor.last_name) changed_by_name FROM service_workflow_history entry LEFT JOIN users actor ON actor.id=entry.changed_by WHERE entry.entity_type='REPAIR_ORDER' AND entry.entity_id=? ORDER BY entry.changed_at DESC,entry.id DESC`,[id])]):[[],[]];
  const [priorDiagnostic]=await query<RowDataPacket[]>('SELECT id,diagnostic_number,complaint,reception_observations,controls_performed,anomalies_found,diagnostic_results,cause_status,cause_details,diagnosis_summary,recommendations,technical_observations FROM service_diagnostics WHERE repair_order_id=? LIMIT 1',[id]);
  const priorRecommendations=priorDiagnostic?await query<RowDataPacket[]>('SELECT kind,description,quantity FROM service_diagnostic_recommendations WHERE diagnostic_id=? ORDER BY id',[priorDiagnostic.id]):[];
  const partReconciliation=await query<RowDataPacket[]>(`SELECT item.id,item.request_id,item.estimate_item_id,item.part_id,p.reference,p.name,item.quantity_requested,item.quantity_delivered,item.quantity_received,item.quantity_consumed,item.quantity_returned,item.quantity_cancelled,
    COALESCE((SELECT SUM(reservation.quantity-reservation.dispatched_quantity) FROM part_reservations reservation WHERE reservation.estimate_item_id=item.estimate_item_id AND reservation.status='reserved'),0) active_reserved_quantity
    FROM sav_part_request_items item JOIN sav_part_requests request ON request.id=item.request_id JOIN parts p ON p.id=item.part_id WHERE request.repair_order_id=? ORDER BY item.id`,[id]);
  return {
    ...ro,
    priorDiagnostic:priorDiagnostic?{...priorDiagnostic,structured_recommendations:priorRecommendations}:null,
    items,
    schedules,
    diagnostics,
    interventions,
    inspection: inspection[0] ?? null,
    approvals,
    history,
    sessions,
    reservations,
    qualityControls,
    handover: handovers[0]??null,
    invoice:visibleInvoice,
    financialSummary,
    actualBillable,
    estimateItems,
    estimateSummary,
    supplements,
    financially_cleared:invoiceBalance[0]?Number(invoiceBalance[0].balance_due)<=0:false,
    warranty,
    vehicleWarranty,
    workStarted,
    customerApproval,
    workflowTechnicians:workflowTechnicians.map(item=>({...item,id:String(item.id)})),
    workflowHistory,
    partReconciliation,
  };
}
const officialRepairSummarySource=(repairOrderId:string,qualityControlId:string)=>`repair-order:${repairOrderId}:official-summary:quality-control:${qualityControlId}:v1`;
async function archiveOfficialRepairSummary(id:string,r:Request,marks:Awaited<ReturnType<typeof resolveMandatoryDocumentMarks>>){
  const order=await detail(id,r),control=order.qualityControls?.find((row:RowDataPacket)=>row.result==='passed');
  if(!control)throw new HttpError(409,'Contrôle qualité validé obligatoire pour la fiche OR');
  const sourceKey=officialRepairSummarySource(id,String(control.id));
  return archiveBusinessDocument({sourceKey,documentType:'Fiche officielle d’ordre de réparation',entityType:'repair_order',entityId:id,fileName:`fiche-ordre-reparation-${order.order_number}.pdf`,agencyId:String(order.agency_id),createdBy:r.user!.sub,
    buffer:await renderRepairOrderDocument({...order,officialSummary:true},undefined,marks),
    afterInsert:(connection,documentId)=>snapshotResolvedMarks(connection,documentId,marks,r.user!.sub),afterInsertOnly:true});
}
async function notify(
  agency: string,
  actorUserId: string,
  subject: string,
  message: string,
  id: string,
) {
  await createPermissionNotifications({agencyId:agency,permissions:['service.order.view'],subject,message,eventType:'workshop.status_changed',referenceType:'repair_order',referenceId:id,priority:'normal',actorType:'human',actorUserId});
}
async function synchronizeVehicleMileageAtHandover(connection:PoolConnection,input:{vehicleId:string;repairOrderId:string;mileage:number|null;userId:string}){
  if(input.mileage==null)return;
  const[vehicles]=await connection.execute<RowDataPacket[]>('SELECT v.mileage,v.agency_id,a.concession_id FROM vehicles v JOIN agencies a ON a.id=v.agency_id WHERE v.id=? FOR UPDATE',[input.vehicleId]),vehicle=vehicles[0];
  if(!vehicle)throw new HttpError(409,'Véhicule de restitution introuvable');
  const previous=Number(vehicle.mileage??0),current=Math.max(previous,input.mileage);
  if(current===previous)return;
  await connection.execute('UPDATE vehicles SET mileage=? WHERE id=?',[current,input.vehicleId]);
  await writeAudit(connection,{user:{sub:input.userId},ip:null,get:()=>undefined}as never,{module:'service',entityType:'vehicle',entityId:input.vehicleId,action:'workshop.vehicle_mileage.updated',oldValues:{mileage:previous},newValues:{mileage:current,repairOrderId:input.repairOrderId},context:{mode:'EXPLICIT',agencyId:String(vehicle.agency_id),concessionId:String(vehicle.concession_id)}});
}
async function abandonmentImpact(connection:PoolConnection,id:string){
  const [[sessions],[interventions],[time],[reservations],[schedules],[items],[invoice]]=await Promise.all([
    connection.execute<RowDataPacket[]>("SELECT COUNT(*) active_sessions FROM work_sessions WHERE repair_order_id=? AND status IN('running','paused')",[id]),
    connection.execute<RowDataPacket[]>("SELECT SUM(status='completed') completed_interventions,SUM(status<>'completed' AND status<>'cancelled') open_interventions FROM interventions WHERE repair_order_id=?",[id]),
    connection.execute<RowDataPacket[]>("SELECT COALESCE(SUM(hours),0) actual_hours FROM time_entries WHERE repair_order_id=?",[id]),
    connection.execute<RowDataPacket[]>("SELECT COALESCE(SUM(consumed_quantity),0) consumed_parts,COALESCE(SUM(CASE WHEN status='reserved' THEN quantity-consumed_quantity ELSE 0 END),0) reserved_parts FROM part_reservations WHERE repair_order_id=?",[id]),
    connection.execute<RowDataPacket[]>("SELECT COUNT(*) active_schedules FROM schedules WHERE repair_order_id=? AND status IN('planned','confirmed','in_progress')",[id]),
    connection.execute<RowDataPacket[]>("SELECT COALESCE(SUM(CASE WHEN status='active' THEN line_total*(1+tax_rate/100) ELSE 0 END),0) actual_items_total FROM repair_order_items WHERE repair_order_id=?",[id]),
    connection.execute<RowDataPacket[]>(`SELECT i.id,i.invoice_number,i.status,i.total,i.amount_paid,i.balance_due,i.total-COALESCE((SELECT SUM(cn.amount) FROM credit_notes cn WHERE cn.invoice_id=i.id AND cn.status IN('issued','applied')),0) net_invoiced FROM invoices i WHERE i.repair_order_id=? AND i.status<>'cancelled' ORDER BY i.id DESC LIMIT 1`,[id]),
  ]);
  return{activeSessions:Number(sessions[0]?.active_sessions??0),completedInterventions:Number(interventions[0]?.completed_interventions??0),openInterventions:Number(interventions[0]?.open_interventions??0),actualHours:Number(time[0]?.actual_hours??0),consumedParts:Number(reservations[0]?.consumed_parts??0),reservedParts:Number(reservations[0]?.reserved_parts??0),activeSchedules:Number(schedules[0]?.active_schedules??0),actualItemsTotal:Number(items[0]?.actual_items_total??0),invoice:invoice[0]?{id:String(invoice[0].id),invoiceNumber:invoice[0].invoice_number,status:invoice[0].status,total:Number(invoice[0].total),netInvoiced:Number(invoice[0].net_invoiced),netCollected:Number(invoice[0].amount_paid),balanceDue:Number(invoice[0].balance_due)}:null};
}
async function cleanupAbandonment(connection:PoolConnection,id:string,agencyId:string,userId:string){
  const[schedules]=await connection.execute<RowDataPacket[]>("SELECT * FROM schedules WHERE repair_order_id=? AND status IN('planned','confirmed','in_progress') FOR UPDATE",[id]);
  for(const schedule of schedules){await connection.execute("UPDATE schedules SET status='cancelled' WHERE id=?",[schedule.id]);await connection.execute("INSERT INTO workshop_schedule_history(schedule_id,action,old_values,new_values,changed_by)VALUES(?,'cancelled',?,JSON_OBJECT('status','cancelled'),?)",[schedule.id,JSON.stringify(schedule),userId]);}
  await connection.execute("UPDATE interventions SET status='cancelled' WHERE repair_order_id=? AND status IN('planned','assigned','in_progress')",[id]);
  const[reservations]=await connection.execute<RowDataPacket[]>("SELECT * FROM part_reservations WHERE repair_order_id=? AND status='reserved' FOR UPDATE",[id]);
  for(const reservation of reservations){const remaining=Number(reservation.quantity)-Number(reservation.consumed_quantity??0);if(remaining<=0)continue;const[stocks]=await connection.execute<RowDataPacket[]>('SELECT * FROM part_stocks WHERE id=? AND part_id=? AND agency_id=? FOR UPDATE',[reservation.part_stock_id,reservation.part_id,agencyId]);if(!stocks[0]||Number(stocks[0].reserved_stock)<remaining)throw new HttpError(409,'Cohérence du stock réservé invalide');await connection.execute('UPDATE part_stocks SET reserved_stock=reserved_stock-? WHERE id=?',[remaining,reservation.part_stock_id]);await connection.execute("UPDATE part_reservations SET status='released' WHERE id=?",[reservation.id]);await connection.execute("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,reference_type,reference_id,reason,performed_by)VALUES(?,?,?,'release',?,'repair_order',?,'Libération arrêt OR',?)",[reservation.part_id,agencyId,reservation.location_id,remaining,id,userId]);}
  return schedules.map(x=>String(x.id));
}
workshopRouter.get('/repair-orders/:id/technician-candidates',serviceAccess('service.order.view'),asyncHandler(async(r,res)=>{
  const ro=await one(idOf(r.params.id),r);
  const rows=await query<RowDataPacket[]>(`SELECT ep.id employee_id,ep.user_id,CONCAT_WS(' ',ep.first_name,ep.last_name) name,t.id technician_id FROM employee_profiles ep JOIN employee_agency_assignments eaa ON eaa.employee_profile_id=ep.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE' LEFT JOIN technicians t ON t.employee_profile_id=ep.id AND t.agency_id=eaa.agency_id AND t.is_active=TRUE WHERE ep.employment_status='active' AND ep.is_workshop_technician=TRUE ORDER BY ep.last_name,ep.first_name`,[ro.agency_id]);
  res.json(rows.map(row=>({id:row.technician_id?String(row.technician_id):`e:${row.employee_id}`,userId:row.user_id==null?null:String(row.user_id),agencyId:String(ro.agency_id),name:row.name})));
}));
workshopRouter.get('/repair-orders/:id/technician-employees',serviceAccess('service.order.view'),asyncHandler(async(r,res)=>{const ro=await one(idOf(r.params.id),r),rows=await query<RowDataPacket[]>(`SELECT ep.id,ep.user_id,ep.agency_id,CONCAT_WS(' ',ep.first_name,ep.last_name) name FROM employee_profiles ep WHERE EXISTS(SELECT 1 FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=ep.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE') AND ep.employment_status='active' AND ep.is_workshop_technician=TRUE ORDER BY ep.last_name,ep.first_name`,[ro.agency_id]);res.json(rows.map(row=>({id:String(row.id),userId:row.user_id==null?null:String(row.user_id),agencyId:String(ro.agency_id),name:row.name})))}));
workshopRouter.put('/repair-orders/:id/technicians',serviceAccess('service.order.assign_technician'),asyncHandler(async(r,res)=>{const repairOrderId=idOf(r.params.id),ro=await one(repairOrderId,r),employeeIds:string[]=[...new Set<string>((Array.isArray(r.body.employeeIds)?r.body.employeeIds:[]).map((value:unknown)=>idOf(value)))];await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT workflow_step,agency_id FROM repair_orders WHERE id=? FOR UPDATE',[repairOrderId]),order=orders[0];if(order?.workflow_step!=='OR01')throw new HttpError(409,'L’équipe de préparation est verrouillée');let eligible:RowDataPacket[]=[];if(employeeIds.length){[eligible]=await c.execute<RowDataPacket[]>(`SELECT id FROM employee_profiles WHERE id IN(${employeeIds.map(()=>'?').join(',')}) AND EXISTS(SELECT 1 FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=employee_profiles.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE') AND employment_status='active' AND is_workshop_technician=TRUE FOR UPDATE`,[...employeeIds,ro.agency_id]);if(eligible.length!==employeeIds.length)throw new HttpError(409,'Un technicien est inactif, non éligible ou rattaché à une autre agence')}const[current]=await c.execute<RowDataPacket[]>('SELECT employee_profile_id FROM repair_order_technicians WHERE repair_order_id=? AND removed_at IS NULL FOR UPDATE',[repairOrderId]),before=new Set(current.map(item=>String(item.employee_profile_id))),after=new Set(employeeIds);for(const employeeId of before)if(!after.has(employeeId))await c.execute('UPDATE repair_order_technicians SET removed_at=NOW(),removed_by=? WHERE repair_order_id=? AND employee_profile_id=? AND removed_at IS NULL',[r.user!.sub,repairOrderId,employeeId]);for(const employeeId of after)if(!before.has(employeeId))await c.execute('INSERT INTO repair_order_technicians(repair_order_id,employee_profile_id,assigned_by,assigned_at,removed_at,removed_by)VALUES(?,?,?,NOW(),NULL,NULL) ON DUPLICATE KEY UPDATE assigned_by=VALUES(assigned_by),assigned_at=NOW(),removed_at=NULL,removed_by=NULL',[repairOrderId,employeeId,r.user!.sub]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR01','OR01','TEAM_UPDATED',?,?)",[ro.agency_id,repairOrderId,JSON.stringify({before:[...before],after:[...after]}),r.user!.sub])});void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId,agencyId:String(ro.agency_id),section:'technicians'});res.json({id:repairOrderId,employeeIds})}));
workshopRouter.post('/repair-orders/:id/workflow/prepare',serviceAccess('service.order.advance'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r);await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_orders WHERE id=? FOR UPDATE',[id]),order=orders[0];if(order?.workflow_step==='OR02')return;if(order?.workflow_step!=='OR01')throw new HttpError(409,'La préparation OR01 n’est pas active');const[team]=await c.execute<RowDataPacket[]>('SELECT employee_profile_id FROM repair_order_technicians WHERE repair_order_id=? AND removed_at IS NULL FOR UPDATE',[id]);if(!team[0])throw new HttpError(409,'Affectez au moins un technicien avant de lancer les travaux');const[works]=await c.execute<RowDataPacket[]>('SELECT id FROM interventions WHERE repair_order_id=? FOR UPDATE',[id]);for(const work of works)for(const member of team)await c.execute('INSERT INTO intervention_technicians(intervention_id,employee_profile_id,assigned_by)VALUES(?,?,?) ON DUPLICATE KEY UPDATE removed_at=NULL,removed_by=NULL,assigned_by=VALUES(assigned_by),assigned_at=NOW()',[work.id,member.employee_profile_id,r.user!.sub]);await c.execute("UPDATE interventions SET status='assigned' WHERE repair_order_id=? AND status='planned'",[id]);await c.execute("UPDATE repair_orders SET status='in_progress',workflow_step='OR02',preparation_notes=?,workflow_version=workflow_version+1 WHERE id=?",[txt(r.body.notes,'Préparation',5000),id]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR01','OR02','WORK_PREPARED',?,?)",[ro.agency_id,id,txt(r.body.notes,'Préparation',5000),r.user!.sub])});void emitScopedRepairOrder(String(ro.agency_id),'workshop:status',{id,repairOrderId:id,agencyId:String(ro.agency_id),status:'in_progress',workflowStep:'OR02'});res.json(await detail(id,r))}));
workshopRouter.post('/repair-orders/:id/workflow/tasks/:interventionId/complete',serviceAccess('service.order.advance'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),interventionId=idOf(r.params.interventionId),ro=await one(id,r),actualHours=Number(r.body.actualHours);if(!Number.isFinite(actualHours)||actualHours<=0)throw new HttpError(400,'Les heures réelles doivent être supérieures à zéro');const completedSchedules=await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT workflow_step,status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(orders[0]?.workflow_step!=='OR02'||orders[0]?.status!=='in_progress')throw new HttpError(409,'Les travaux OR02 ne sont pas actifs');const[works]=await c.execute<RowDataPacket[]>('SELECT * FROM interventions WHERE id=? AND repair_order_id=? FOR UPDATE',[interventionId,id]),work=works[0];if(!work)throw new HttpError(404,'Tâche introuvable');if(work.status==='completed')return completeInterventionSchedules(c,interventionId,r.user!.sub);const scheduleIds=await completeInterventionSchedules(c,interventionId,r.user!.sub);const[assigned]=await c.execute<RowDataPacket[]>('SELECT employee_profile_id FROM intervention_technicians WHERE intervention_id=? AND removed_at IS NULL LIMIT 1 FOR UPDATE',[interventionId]);if(!assigned[0])throw new HttpError(409,'La tâche doit avoir au moins un technicien RH affecté');if(work.estimate_item_id){const[estimateRows]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_order_estimate_items WHERE id=? AND repair_order_id=? FOR UPDATE',[work.estimate_item_id,id]),estimate=estimateRows[0];if(!estimate||estimate.item_type!=='labor')throw new HttpError(409,'Chiffrage de main-d’œuvre introuvable');const billableHours=Math.min(actualHours,Number(estimate.quantity));const discount=money(Number(estimate.discount??0)*billableHours/Number(estimate.quantity));await c.execute('INSERT INTO repair_order_items(repair_order_id,intervention_id,estimate_item_id,item_type,description,quantity,unit_price,discount,tax_rate,line_total,request_key)VALUES(?,?,?,\'labor\',?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id',[id,interventionId,estimate.id,estimate.description,billableHours,estimate.unit_price,discount,estimate.tax_rate,money(billableHours*Number(estimate.unit_price)-discount),`workflow-task-${interventionId}`])}await c.execute("UPDATE interventions SET status='completed',actual_hours=? WHERE id=?",[actualHours,interventionId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR02','OR02','TASK_COMPLETED',?,?)",[ro.agency_id,id,JSON.stringify({interventionId,actualHours}),r.user!.sub]);return scheduleIds});for(const scheduleId of completedSchedules)emitToAgency(String(ro.agency_id),'workshop:schedule-updated',{id:scheduleId,status:'completed'});void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'task-completed',interventionId});res.json(await detail(id,r))}));
workshopRouter.post('/repair-orders/:id/workflow/complete-work',serviceAccess('service.order.advance'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r);await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT workflow_step FROM repair_orders WHERE id=? FOR UPDATE',[id]),order=orders[0];if(order?.workflow_step==='OR03')return;if(order?.workflow_step!=='OR02')throw new HttpError(409,'Les travaux OR02 ne sont pas actifs');const[open]=await c.execute<RowDataPacket[]>("SELECT id FROM interventions WHERE repair_order_id=? AND status NOT IN('completed','cancelled') LIMIT 1 FOR UPDATE",[id]);if(open[0])throw new HttpError(409,'Toutes les interventions doivent être terminées');const[running]=await c.execute<RowDataPacket[]>("SELECT id FROM work_sessions WHERE repair_order_id=? AND status IN('running','paused') LIMIT 1 FOR UPDATE",[id]);if(running[0])throw new HttpError(409,'Une session de travail est encore active');await c.execute("UPDATE repair_orders SET workflow_step='OR03',work_notes=?,workflow_version=workflow_version+1 WHERE id=?",[txt(r.body.notes,'Compte rendu des travaux',5000),id]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR02','OR03','WORK_COMPLETED',?,?)",[ro.agency_id,id,txt(r.body.notes,'Compte rendu des travaux',5000),r.user!.sub])});void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),workflowStep:'OR03'});res.json(await detail(id,r))}));
workshopRouter.post('/repair-orders/:id/workflow/part-needs/:requestItemId/cancel',serviceAccess('service.order.quality_control'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),requestItemId=idOf(r.params.requestItemId),ro=await one(id,r),quantity=Number(r.body.quantity),reason=txt(r.body.reason,'Motif',500,true)!,key=requestKey(r.body.requestKey);
  if(!Number.isInteger(quantity)||quantity<=0)throw new HttpError(400,'La quantité annulée doit être un entier positif');
  if(!key)throw new HttpError(400,'Clé de requête obligatoire');
  const requestId=await workshopTransaction(r,async c=>{
    const[orders]=await c.execute<RowDataPacket[]>('SELECT workflow_step,status FROM repair_orders WHERE id=? FOR UPDATE',[id]);
    if(orders[0]?.workflow_step!=='OR03'||orders[0]?.status!=='in_progress')throw new HttpError(409,'Le rapprochement OR03 n’est pas actif');
    const[items]=await c.execute<RowDataPacket[]>(`SELECT item.* FROM sav_part_request_items item JOIN sav_part_requests request ON request.id=item.request_id WHERE item.id=? AND request.repair_order_id=? FOR UPDATE`,[requestItemId,id]),item=items[0];
    if(!item)throw new HttpError(404,'Besoin de pièce introuvable');
    const[prior]=await c.execute<RowDataPacket[]>('SELECT quantity,reason FROM sav_part_need_cancellations WHERE request_item_id=? AND request_key=? FOR UPDATE',[requestItemId,key]);
    if(prior[0]){if(Number(prior[0].quantity)!==quantity||prior[0].reason!==reason)throw new HttpError(409,'Cette clé de requête porte une autre annulation');return String(item.request_id)}
    if(quantity>Number(item.quantity_requested)-Number(item.quantity_cancelled)-Number(item.quantity_delivered))throw new HttpError(409,'L’annulation dépasse le besoin non livré');
    const[reservations]=await c.execute<RowDataPacket[]>('SELECT id,quantity,dispatched_quantity,status FROM part_reservations WHERE estimate_item_id=? FOR UPDATE',[item.estimate_item_id]);
    if(reservations.some(row=>row.status==='reserved'&&Number(row.quantity)>Number(row.dispatched_quantity)))throw new HttpError(409,'Libérez la réservation non livrée avant d’annuler le besoin');
    await c.execute('UPDATE sav_part_request_items SET quantity_cancelled=quantity_cancelled+? WHERE id=?',[quantity,requestItemId]);
    await c.execute('INSERT INTO sav_part_need_cancellations(request_item_id,quantity,reason,request_key,cancelled_by)VALUES(?,?,?,?,?)',[requestItemId,quantity,reason,key,r.user!.sub]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR03','OR03','PART_NEED_CANCELLED',?,?)",[ro.agency_id,id,JSON.stringify({requestItemId,quantity,reason}),r.user!.sub]);
    await refreshInternalPartRequest(c,String(item.request_id));
    return String(item.request_id);
  });
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'part-reconciliation'});
  emitToAgency(String(ro.agency_id),'parts:internal-request-updated',{requestId,agencyId:String(ro.agency_id)});
  res.json(await detail(id,r));
}));
workshopRouter.post('/repair-orders/:id/workflow/reconcile',serviceAccess('service.order.quality_control'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r);await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT workflow_step FROM repair_orders WHERE id=? FOR UPDATE',[id]),order=orders[0];if(order?.workflow_step==='OR04')return;if(order?.workflow_step!=='OR03')throw new HttpError(409,'Le rapprochement OR03 n’est pas actif');const[unregularized]=await c.execute<RowDataPacket[]>(`SELECT item.id FROM sav_part_request_items item JOIN sav_part_requests request ON request.id=item.request_id WHERE request.repair_order_id=? AND (item.quantity_received+item.quantity_cancelled<>item.quantity_requested OR item.quantity_delivered<>item.quantity_received OR item.quantity_received<>item.quantity_consumed+item.quantity_returned) LIMIT 1 FOR UPDATE`,[id]);if(unregularized[0])throw new HttpError(409,'Chaque besoin doit être livré ou annulé, puis chaque pièce reçue consommée ou retournée');await c.execute("UPDATE repair_orders SET status='quality_control',workflow_step='OR04',reconciliation_notes=?,workflow_version=workflow_version+1 WHERE id=?",[txt(r.body.notes,'Rapprochement',5000),id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'in_progress','quality_control','Rapprochement réel terminé',?)",[id,r.user!.sub]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR03','OR04','RECONCILIATION_COMPLETED',?,?)",[ro.agency_id,id,txt(r.body.notes,'Rapprochement',5000),r.user!.sub])});void emitScopedRepairOrder(String(ro.agency_id),'workshop:status',{id,repairOrderId:id,agencyId:String(ro.agency_id),status:'quality_control',workflowStep:'OR04'});res.json(await detail(id,r))}));
workshopRouter.put('/repair-orders/:id/interventions/:interventionId/technicians',serviceAccess('service.order.assign_technician'),asyncHandler(async(r,res)=>{
  const repairOrderId=idOf(r.params.id),interventionId=idOf(r.params.interventionId),ro=await one(repairOrderId,r),employeeIds:string[]=[...new Set<string>((Array.isArray(r.body.employeeIds)?r.body.employeeIds:[]).map((value:unknown)=>idOf(value)))];
  if(!await permissionCoversAgency(r,'workshop.assign_technician',String(ro.agency_id)))throw new HttpError(403,'Périmètre d’affectation Atelier insuffisant');
  await workshopTransaction(r,async c=>{const[works]=await c.execute<RowDataPacket[]>('SELECT id,status FROM interventions WHERE id=? AND repair_order_id=? FOR UPDATE',[interventionId,repairOrderId]),work=works[0];if(!work)throw new HttpError(404,'Tâche introuvable');if(['completed','cancelled'].includes(String(work.status)))throw new HttpError(409,'Les affectations historiques de cette tâche sont verrouillées');let eligible:RowDataPacket[]=[];if(employeeIds.length){[eligible]=await c.execute<RowDataPacket[]>(`SELECT id FROM employee_profiles WHERE id IN(${employeeIds.map(()=>'?').join(',')}) AND EXISTS(SELECT 1 FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=employee_profiles.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE') AND employment_status='active' AND is_workshop_technician=TRUE FOR UPDATE`,[...employeeIds,ro.agency_id]);if(eligible.length!==employeeIds.length)throw new HttpError(409,'Un technicien est inactif, non éligible ou rattaché à une autre agence')}const[current]=await c.execute<RowDataPacket[]>('SELECT employee_profile_id FROM intervention_technicians WHERE intervention_id=? AND removed_at IS NULL FOR UPDATE',[interventionId]),before=new Set(current.map(x=>String(x.employee_profile_id))),after=new Set(employeeIds);for(const employeeId of before)if(!after.has(employeeId))await c.execute('UPDATE intervention_technicians SET removed_at=NOW(),removed_by=? WHERE intervention_id=? AND employee_profile_id=? AND removed_at IS NULL',[r.user!.sub,interventionId,employeeId]);for(const employeeId of after)if(!before.has(employeeId))await c.execute('INSERT INTO intervention_technicians(intervention_id,employee_profile_id,assigned_by,assigned_at,removed_at,removed_by)VALUES(?,?,?,NOW(),NULL,NULL) ON DUPLICATE KEY UPDATE assigned_by=VALUES(assigned_by),assigned_at=NOW(),removed_at=NULL,removed_by=NULL',[interventionId,employeeId,r.user!.sub]);await c.execute("UPDATE interventions SET status=IF(? > 0 AND status='planned','assigned',IF(?=0 AND status='assigned','planned',status)) WHERE id=?",[employeeIds.length,employeeIds.length,interventionId]);await writeAudit(c,r,{module:'workshop',entityType:'intervention',entityId:interventionId,action:'workshop.intervention.technicians.updated',oldValues:{employeeIds:[...before]},newValues:{employeeIds,repairOrderId},context:{mode:'EXPLICIT',agencyId:String(ro.agency_id)}})});
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId,agencyId:String(ro.agency_id),section:'technicians'});res.json({success:true,employeeIds});
}));
workshopRouter.get('/repair-orders/:id/labor-rates',serviceAccess('service.order.view'),asyncHandler(async(r,res)=>{
  const ro=await one(idOf(r.params.id),r),config=await getEffectiveBusinessSettings(String(ro.agency_id));res.json({rates:await effectiveLaborRates(String(ro.agency_id)),currencyCode:config.currencyCode,vatRate:config.vatRate,allowFlatLabor:config.allowFlatLabor});
}));
workshopRouter.get('/repair-orders/:id/available-parts',partsOrderAnyAccess(['parts.reservation.view','parts.reservation.create']),asyncHandler(async(r,res)=>{
  const ro=scopedPartsOrder(r);
  const rows=await query<RowDataPacket[]>("SELECT p.id,p.reference,p.name,p.sale_price,COALESCE(SUM(ps.current_stock-ps.reserved_stock),0) available_stock FROM parts p JOIN part_stocks ps ON ps.part_id=p.id AND ps.agency_id=? JOIN locations l ON l.id=ps.location_id AND l.agency_id=ps.agency_id AND l.type='warehouse' AND l.is_active=TRUE WHERE p.is_active=TRUE AND ps.current_stock>ps.reserved_stock GROUP BY p.id ORDER BY p.reference",[ro.agency_id]);
  res.json(rows.map(row=>({id:String(row.id),reference:row.reference,name:row.name,salePrice:Number(row.sale_price),availableStock:Number(row.available_stock)})));
}));
workshopRouter.get('/repair-orders/:id/available-parts/:partId/stocks',partsOrderAccess('parts.reservation.create'),asyncHandler(async(r,res)=>{
  const ro=scopedPartsOrder(r);
  const rows=await query<RowDataPacket[]>("SELECT ps.id,l.id location_id,l.name location_name,ps.current_stock-ps.reserved_stock available_stock FROM part_stocks ps JOIN locations l ON l.id=ps.location_id AND l.agency_id=ps.agency_id AND l.type='warehouse' AND l.is_active=TRUE WHERE ps.part_id=? AND ps.agency_id=? AND ps.current_stock>ps.reserved_stock ORDER BY l.name",[idOf(r.params.partId),ro.agency_id]);
  res.json(rows.map(row=>({id:String(row.id),locationId:String(row.location_id),locationName:row.location_name,availableStock:Number(row.available_stock)})));
}));
workshopRouter.get('/parts-work-queue',requirePermission('parts.reservation.view'),asyncHandler(async(r,res)=>{
  const scoped=partsQueueScope(r),rows=await query<RowDataPacket[]>(`SELECT ro.id,ro.order_number,ro.status,ro.agency_id,a.name agency_name,COUNT(DISTINCT e.id) requested_parts,COUNT(DISTINCT CASE WHEN pr.status='reserved' THEN pr.id END) active_reservations FROM repair_orders ro JOIN agencies a ON a.id=ro.agency_id LEFT JOIN repair_order_estimate_items e ON e.repair_order_id=ro.id AND e.item_type='part' LEFT JOIN part_reservations pr ON pr.repair_order_id=ro.id WHERE ${scoped.sql} AND (e.id IS NOT NULL OR pr.id IS NOT NULL) GROUP BY ro.id,a.name ORDER BY ro.id DESC LIMIT 100`,scoped.params);
  res.json(rows.map(row=>({id:String(row.id),orderNumber:row.order_number,status:row.status,agencyId:String(row.agency_id),agencyName:row.agency_name,requestedParts:Number(row.requested_parts),activeReservations:Number(row.active_reservations)})));
}));
workshopRouter.get('/parts-work-queue/:id',partsOrderAccess('parts.reservation.view'),asyncHandler(async(r,res)=>{
  const ro=scopedPartsOrder(r),[order]=await query<RowDataPacket[]>('SELECT ro.id,ro.order_number,ro.status,ro.agency_id,a.name agency_name FROM repair_orders ro JOIN agencies a ON a.id=ro.agency_id WHERE ro.id=?',[ro.id]);
  if(!order)throw new HttpError(404,'Ordre de réparation introuvable');
  const items=await query<RowDataPacket[]>(`SELECT e.id,e.part_id,p.reference part_reference,e.description,e.quantity,e.unit_price,pr.id reservation_id,pr.quantity reserved_quantity,pr.consumed_quantity,pr.status reservation_status FROM repair_order_estimate_items e JOIN parts p ON p.id=e.part_id LEFT JOIN part_reservations pr ON pr.estimate_item_id=e.id WHERE e.repair_order_id=? AND e.item_type='part' ORDER BY e.id`,[ro.id]);
  res.json({id:String(order.id),orderNumber:order.order_number,status:order.status,agencyId:String(order.agency_id),agencyName:order.agency_name,items:items.map(item=>({id:String(item.id),partId:String(item.part_id),partReference:item.part_reference,description:item.description,quantity:Number(item.quantity),unitPrice:Number(item.unit_price),reservationId:item.reservation_id?String(item.reservation_id):null,reservedQuantity:Number(item.reserved_quantity??0),consumedQuantity:Number(item.consumed_quantity??0),reservationStatus:item.reservation_status??null}))});
}));
workshopRouter.get('/workshop/external-customers',...externalCustomerAccess,asyncHandler(async(r,res)=>{
  const scoped=scope(r,'e'),where=[scoped.sql],params:any[]=[...scoped.p],search=externalCustomerSearch(r.query.search);
  if(r.query.agencyId){const agencyId=idOf(r.query.agencyId);if(!await permissionCoversAgency(r,'service.order.view',agencyId))throw new HttpError(403,'Agence hors périmètre SAV');where.push('e.agency_id=?');params.push(agencyId)}
  if(search){const term=`%${search}%`;where.push("(c.first_name LIKE ? OR c.last_name LIKE ? OR CONCAT_WS(' ',c.first_name,c.last_name) LIKE ? OR CONCAT_WS(' ',c.last_name,c.first_name) LIKE ? OR c.company_name LIKE ? OR c.phone LIKE ? OR c.customer_code LIKE ?)");params.push(term,term,term,term,term,term,term)}
  const requested=pageRequest(r.query),[count]=await query<RowDataPacket[]>(`SELECT COUNT(DISTINCT c.id) total FROM ${externalVisits} e JOIN customers c ON c.id=e.customer_id WHERE ${where.join(' AND ')}`,params),meta=pageMeta(count?.total,requested);
  const rows=await query<RowDataPacket[]>(`SELECT c.id,c.customer_code,c.civility,c.first_name,c.last_name,c.company_name,c.phone,c.email,COUNT(DISTINCT e.repair_order_id) external_order_count,COUNT(DISTINCT e.vehicle_id) external_vehicle_count,MAX(e.created_at) last_external_order_at FROM ${externalVisits} e JOIN customers c ON c.id=e.customer_id WHERE ${where.join(' AND ')} GROUP BY c.id,c.customer_code,c.civility,c.first_name,c.last_name,c.company_name,c.phone,c.email ORDER BY last_external_order_at DESC,c.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
  res.json(paged(rows.map(row=>({id:String(row.id),code:row.customer_code,civility:row.civility??'',firstName:row.first_name??'',lastName:row.last_name??'',companyName:row.company_name??'',phone:row.phone??'',email:row.email??'',externalOrderCount:Number(row.external_order_count),externalVehicleCount:Number(row.external_vehicle_count),lastExternalOrderAt:row.last_external_order_at})),count?.total,meta));
}));
workshopRouter.get('/workshop/external-customers/:customerId',...externalCustomerAccess,asyncHandler(async(r,res)=>{
  const customerId=idOf(r.params.customerId),scoped=scope(r,'e'),baseWhere=[scoped.sql,'e.customer_id=?'],params:any[]=[...scoped.p,customerId];
  const [customer]=await query<RowDataPacket[]>(`SELECT c.id,c.customer_code,c.civility,c.first_name,c.last_name,c.company_name,c.phone,c.email FROM customers c WHERE c.id=? AND EXISTS(SELECT 1 FROM ${externalVisits} e WHERE ${baseWhere.join(' AND ')})`,[customerId,...params]);
  if(!customer)throw new HttpError(404,'Client extérieur introuvable dans votre périmètre Atelier');
  const vehicleRows=await query<RowDataPacket[]>(`SELECT v.id,v.vin,v.registration_number,COALESCE(b.name,v.identity_brand) brand,COALESCE(m.name,v.identity_model) model,COALESCE(ve.name,v.identity_version) version,COUNT(DISTINCT e.repair_order_id) external_order_count,MAX(e.created_at) last_external_order_at FROM ${externalVisits} e JOIN vehicles v ON v.id=e.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE ${baseWhere.join(' AND ')} GROUP BY v.id,v.vin,v.registration_number,b.name,v.identity_brand,m.name,v.identity_model,ve.name,v.identity_version ORDER BY last_external_order_at DESC,v.id DESC`,params);
  const orderScope=scope(r),orderWhere=[orderScope.sql,"ro.vehicle_commercial_origin='EXTERNAL'",'ro.customer_id=?'],orderParams=[...orderScope.p,customerId];
  const orderRows=await query<RowDataPacket[]>(`SELECT ro.id,ro.order_number,ro.created_at,ro.status,ro.complaint,v.vin,v.registration_number,COALESCE(b.name,v.identity_brand) brand,COALESCE(m.name,v.identity_model) model,COALESCE(ve.name,v.identity_version) version FROM repair_orders ro JOIN vehicles v ON v.id=ro.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE ${orderWhere.join(' AND ')} ORDER BY ro.created_at DESC,ro.id DESC`,orderParams);
  res.json({customer:{id:String(customer.id),code:customer.customer_code,civility:customer.civility??'',firstName:customer.first_name??'',lastName:customer.last_name??'',companyName:customer.company_name??'',phone:customer.phone??'',email:customer.email??''},vehicles:vehicleRows.map(row=>({id:String(row.id),vin:row.vin??null,registrationNumber:row.registration_number??null,brand:row.brand??'',model:row.model??'',version:row.version??'',externalOrderCount:Number(row.external_order_count),lastExternalOrderAt:row.last_external_order_at})),repairOrders:orderRows.map(row=>({id:String(row.id),orderNumber:row.order_number,createdAt:row.created_at,status:row.status,complaint:row.complaint??'',vehicle:{vin:row.vin??null,registrationNumber:row.registration_number??null,brand:row.brand??'',model:row.model??'',version:row.version??''}}))});
}));
workshopRouter.get('/repair-orders/advisor-candidates',receptionLookupAccess,asyncHandler(async(r,res)=>{
  const agency=idOf(r.query.targetAgency??r.user!.agencyId);
  if(!await permissionCoversAgency(r,actionPermission.get(r)!,agency))throw new HttpError(403,'Périmètre SAV insuffisant');
  const rows=await query<RowDataPacket[]>(`SELECT DISTINCT u.id,CONCAT_WS(' ',u.first_name,u.last_name) name ${advisorCandidateFrom} ORDER BY name`,[agency]);
  const assignScope=r.rbac?.permissions.get('service.order.assign_advisor');
  const mayAssign=assignScope&&assignScope!=='OWN'&&await permissionCoversAgency(r,'service.order.assign_advisor',agency);
  res.json(rows.filter(row=>mayAssign||String(row.id)===r.user!.sub).map(row=>({id:String(row.id),name:row.name})));
}));
workshopRouter.get('/repair-orders/customer-candidates',receptionLookupAccess,asyncHandler(async(r,res)=>{
  const scoped=serviceCustomerScope(r);
  const search=typeof r.query.search==='string'?r.query.search.trim().replace(/\s+/g,' '):'',customerType=typeof r.query.customerType==='string'?r.query.customerType:'';
  if(customerType&&!['individual','company'].includes(customerType))throw new HttpError(400,'Type de client invalide');
  const where=[scoped.sql],params:any[]=[...scoped.params];
  if(customerType){where.push('c.customer_type=?');params.push(customerType)}
  if(search){const term=`%${search}%`;where.push("(CONCAT_WS(' ',c.first_name,c.last_name) LIKE ? OR CONCAT_WS(' ',c.last_name,c.first_name) LIKE ? OR c.company_name LIKE ?)");params.push(term,term,term)}
  const rows=await query<RowDataPacket[]>(`SELECT c.id,c.customer_code,c.civility,c.first_name,c.last_name,c.company_name,c.phone,c.email,c.agency_id FROM customers c WHERE ${where.join(' AND ')} ORDER BY c.last_name,c.first_name,c.id LIMIT 50`,params);
  res.json(rows.map(row=>({id:String(row.id),code:row.customer_code,civility:row.civility,firstName:row.first_name??'',lastName:row.last_name??'',companyName:row.company_name??'',phone:row.phone??'',email:row.email??'',agencyId:String(row.agency_id)})));
}));
workshopRouter.get('/repair-orders/customer-vehicles',receptionLookupAccess,asyncHandler(async(r,res)=>{
  const customer=idOf(r.query.customerId);
  const agency=await serviceCustomerAgency(r,customer);
  const rows=await query<RowDataPacket[]>(`SELECT DISTINCT v.id,v.vin,v.registration_number,v.commercial_origin,COALESCE(CONCAT(b.name,' ',m.name,' ',ve.name),CONCAT_WS(' ',v.identity_brand,v.identity_model,v.identity_version)) label FROM vehicles v LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE (v.agency_id=? OR EXISTS(SELECT 1 FROM customer_vehicles cv_scope WHERE cv_scope.vehicle_id=v.id AND cv_scope.customer_id=? AND cv_scope.agency_id=? AND cv_scope.is_current=TRUE)) AND (EXISTS(SELECT 1 FROM customer_vehicles cv WHERE cv.vehicle_id=v.id AND cv.customer_id=? AND cv.is_current=TRUE) OR EXISTS(SELECT 1 FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.vehicle_id=v.id AND s.customer_id=?) OR EXISTS(SELECT 1 FROM repair_orders ro WHERE ro.vehicle_id=v.id AND ro.customer_id=?)) ORDER BY label`,[agency,customer,agency,customer,customer,customer]);
  res.json(rows.map(row=>({id:String(row.id),vin:row.vin,registrationNumber:row.registration_number,label:row.label,commercialOrigin:row.commercial_origin??'UNKNOWN'})));
}));
workshopRouter.get('/repair-orders/concession-vehicles',serviceAccess('service.diagnostic.create'),asyncHandler(async(r,res)=>{
  const agency=String(r.user!.agencyId??'');
  if(!agency||!await permissionCoversAgency(r,'service.diagnostic.create',agency))throw new HttpError(403,'Périmètre SAV insuffisant');
  const search=String(r.query.search??'').trim().slice(0,120),term=`%${search}%`,selected=r.query.vehicleId==null?null:idOf(r.query.vehicleId);
  const rows=await query<RowDataPacket[]>(`SELECT v.id,v.vin,v.stock_number,v.mileage,v.agency_id,v.status,
      COALESCE(b.name,v.identity_brand) brand,COALESCE(m.name,v.identity_model) model,COALESCE(ve.name,v.identity_version) version
    FROM vehicles v LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id
    WHERE v.agency_id=? AND v.commercial_origin='CONCESSION'
      AND v.status IN('received','preparation','available','demo','reserved')
      AND NOT EXISTS(SELECT 1 FROM customer_vehicles cv WHERE cv.vehicle_id=v.id AND cv.is_current=TRUE AND cv.relation_type='OWNER')
      AND NOT EXISTS(SELECT 1 FROM service_diagnostics active WHERE active.vehicle_id=v.id AND active.intervention_owner='LCA' AND active.returned_to_stock_at IS NULL)
      AND (? IS NULL OR v.id=?)
      AND (v.vin LIKE ? OR v.stock_number LIKE ? OR b.name LIKE ? OR m.name LIKE ? OR v.identity_brand LIKE ? OR v.identity_model LIKE ?)
    ORDER BY v.stock_number LIMIT 50`,[agency,selected,selected,term,term,term,term,term,term]);
  res.json(rows.map(row=>({id:String(row.id),vin:row.vin,stockNumber:row.stock_number,mileage:row.mileage==null?null:Number(row.mileage),agencyId:String(row.agency_id),status:row.status,brand:row.brand??'',model:row.model??'',version:row.version??''})));
}));

// EVOLUTION-LCA-02 — le diagnostic est persisté avant et indépendamment de tout OR.
async function emitScopedRepairOrder(agencyId:string,event:string,payload:{id?:unknown;repairOrderId?:unknown;[key:string]:unknown}){
  try {
    const [order]=await query<RowDataPacket[]>(
      'SELECT advisor_id FROM repair_orders WHERE id=? AND agency_id=?',[payload.repairOrderId??payload.id,agencyId],
    );
    if(order)emitRepairOrderChanged(agencyId,order.advisor_id==null?null:String(order.advisor_id),event,payload);
  } catch(error) {
    console.error('[SAV] Mise à jour temps réel de l’ordre indisponible',error);
  }
}

async function emitDiagnosticUpdate(agencyId:string,payload:{id:string;[key:string]:unknown}){
  try{
    const [diagnostic]=await query<RowDataPacket[]>(
      'SELECT advisor_id FROM service_diagnostics WHERE id=? AND agency_id=?',[payload.id,agencyId],
    );
    if(diagnostic)emitDiagnosticChanged(agencyId,String(diagnostic.advisor_id),'workshop:diagnostic-updated',payload);
  }catch(error){
    console.error('[SAV] Mise à jour temps réel du diagnostic indisponible',error);
  }
}

function diagnosticScope(r:Request,permission:string|undefined=actionPermission.get(r)){
  const grant=permission?r.rbac?.permissions.get(permission):undefined;
  const agency=r.user!.agencyId;
  if(agency&&grant==='OWN')return {sql:'d.agency_id=? AND d.advisor_id=?',params:[agency,r.user!.sub]};
  if(agency&&grant==='AGENCY')return {sql:'d.agency_id=?',params:[agency]};
  throw new HttpError(403,'Périmètre diagnostic insuffisant');
}

async function lockDiagnostic(r:Request,c:PoolConnection,id:string,permission?:ServicePermission|'billing.diagnostic.invoice'){
  const access=diagnosticScope(r,permission);
  const [rows]=await c.execute<RowDataPacket[]>(`SELECT d.* FROM service_diagnostics d
    WHERE d.id=? AND ${access.sql} FOR UPDATE`,[id,...access.params]);
  if(!rows[0])throw new HttpError(404,'Diagnostic introuvable');
  if(rows[0].intervention_owner==='LCA'&&(/\/diagnostic-quote\//.test(r.path)||r.path.endsWith('/pricing')||r.path.endsWith('/invoice')))
    throw new HttpError(409,'Ce circuit commercial ne s’applique pas à une intervention interne LCA');
  return rows[0];
}

workshopRouter.get('/service-diagnostics/:id/quotation-parts',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const activeAgency=String(r.user!.agencyId??'');
  if(!activeAgency)throw new HttpError(403,'Aucune agence active');
  const diagnosticId=idOf(r.params.id);
  const access=diagnosticScope(r);
  const [diagnostic]=await query<RowDataPacket[]>(`
    SELECT d.id FROM service_diagnostics d WHERE d.id=? AND ${access.sql}`,[diagnosticId,...access.params]);
  if(!diagnostic)throw new HttpError(404,'Diagnostic introuvable');
  const canViewStorePrice=await permissionCoversAgency(r,'parts.sav_pricing.view',String(r.user!.agencyId));
  const search=`%${String(r.query.search??'').trim().slice(0,120)}%`;
  const rows=await query<RowDataPacket[]>(`
    SELECT p.id,p.reference,p.name,${canViewStorePrice?'p.sale_price,':''}
      COALESCE(SUM(CASE WHEN l.id IS NOT NULL THEN s.current_stock-s.reserved_stock END),0) available_stock
    FROM parts p
    LEFT JOIN part_stocks s ON s.part_id=p.id AND s.agency_id=?
    LEFT JOIN locations l ON l.id=s.location_id AND l.agency_id=s.agency_id AND l.type='warehouse' AND l.is_active=TRUE
    WHERE p.is_active=TRUE AND (p.reference LIKE ? OR p.name LIKE ? OR p.oem_reference LIKE ?)
    GROUP BY p.id ORDER BY p.name,p.id LIMIT 100
  `,[activeAgency,search,search,search]);
  res.json(rows.map(row=>({
    id:String(row.id),reference:row.reference,name:row.name,
    ...(canViewStorePrice?{sellingPriceHT:Number(row.sale_price)}:{}),availableStock:Number(row.available_stock),
  })));
}));
workshopRouter.get('/service-diagnostics/:id/technician-employees',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id),access=diagnosticScope(r),[diagnostic]=await query<RowDataPacket[]>(`SELECT d.agency_id FROM service_diagnostics d WHERE d.id=? AND ${access.sql}`,[diagnosticId,...access.params]);if(!diagnostic)throw new HttpError(404,'Diagnostic introuvable');const rows=await query<RowDataPacket[]>(`SELECT ep.id,ep.agency_id,CONCAT_WS(' ',ep.first_name,ep.last_name) name FROM employee_profiles ep WHERE EXISTS(SELECT 1 FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=ep.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE') AND ep.employment_status='active' AND ep.is_workshop_technician=TRUE ORDER BY ep.last_name,ep.first_name`,[diagnostic.agency_id]);res.json(rows.map(row=>({id:String(row.id),agencyId:String(diagnostic.agency_id),name:row.name})))}));
workshopRouter.put('/service-diagnostics/:id/technicians',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id),employeeIds:string[]=[...new Set<string>((Array.isArray(r.body.employeeIds)?r.body.employeeIds:[]).map((value:unknown)=>idOf(value)))];await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(!['D02','D03'].includes(String(diagnostic.active_step)))throw new HttpError(409,'Les affectations du diagnostic sont verrouillées à cette étape');let eligible:RowDataPacket[]=[];if(employeeIds.length){[eligible]=await c.execute<RowDataPacket[]>(`SELECT id FROM employee_profiles WHERE id IN(${employeeIds.map(()=>'?').join(',')}) AND EXISTS(SELECT 1 FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=employee_profiles.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE') AND employment_status='active' AND is_workshop_technician=TRUE FOR UPDATE`,[...employeeIds,diagnostic.agency_id]);if(eligible.length!==employeeIds.length)throw new HttpError(409,'Un technicien est inactif, non éligible ou rattaché à une autre agence')}const[current]=await c.execute<RowDataPacket[]>('SELECT employee_profile_id FROM service_diagnostic_technicians WHERE diagnostic_id=? AND removed_at IS NULL FOR UPDATE',[diagnosticId]),before=new Set(current.map(item=>String(item.employee_profile_id))),after=new Set(employeeIds);for(const employeeId of before)if(!after.has(employeeId))await c.execute('UPDATE service_diagnostic_technicians SET removed_at=NOW(),removed_by=? WHERE diagnostic_id=? AND employee_profile_id=? AND removed_at IS NULL',[r.user!.sub,diagnosticId,employeeId]);for(const employeeId of after)if(!before.has(employeeId))await c.execute('INSERT INTO service_diagnostic_technicians(diagnostic_id,employee_profile_id,assigned_by,assigned_at,removed_at,removed_by)VALUES(?,?,?,NOW(),NULL,NULL) ON DUPLICATE KEY UPDATE assigned_by=VALUES(assigned_by),assigned_at=NOW(),removed_at=NULL,removed_by=NULL',[diagnosticId,employeeId,r.user!.sub]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,?,?,'TEAM_UPDATED',?,?)",[diagnostic.agency_id,diagnosticId,diagnostic.active_step,diagnostic.active_step,JSON.stringify({before:[...before],after:[...after]}),r.user!.sub])});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'technicians'});res.json({id:diagnosticId,employeeIds})}));
workshopRouter.put('/service-diagnostics/:id/pricing',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),mode=String(r.body.mode??''),taxMode=r.body.taxMode==='TAX_EXEMPT'?'TAX_EXEMPT':'TAXABLE',justification=taxMode==='TAX_EXEMPT'?txt(r.body.taxJustification,'Justification fiscale',1000,true):null;if(!['FREE','PAID'].includes(mode))throw new HttpError(400,'Choisissez un diagnostic gratuit ou payant');
  const amount=mode==='PAID'?Number(r.body.amountHT):0;if(!Number.isFinite(amount)||mode==='PAID'&&amount<=0)throw new HttpError(400,'Le tarif HT doit être strictement positif');
  if(mode==='PAID'&&taxMode==='TAX_EXEMPT')await assertPermission(r,'service.tax.override');
  const result=await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(diagnostic.active_step!=='D02'||diagnostic.status!=='RECEIVED')throw new HttpError(409,'Les conditions tarifaires sont figées après ouverture du diagnostic');const[quotes]=await c.execute<RowDataPacket[]>("SELECT id,status FROM service_diagnostic_fee_quotes WHERE diagnostic_id=? AND status IN ('ISSUED','ACCEPTED') FOR UPDATE",[diagnosticId]);if(quotes[0])throw new HttpError(409,'Le devis de diagnostic émis doit recevoir une décision avant une révision');const rate=mode==='PAID'&&taxMode==='TAXABLE'?Number(diagnostic.vat_rate_snapshot):0,tax=Math.round(amount*rate)/100,total=Math.round((amount+tax)*100)/100,deductible=mode==='PAID'&&Boolean(r.body.deductible);await c.execute('UPDATE service_diagnostics SET pricing_mode=?,diagnostic_fee_ht=?,diagnostic_fee_tax_rate=?,diagnostic_fee_tax=?,diagnostic_fee_total=?,diagnostic_fee_deductible=?,tax_mode=?,tax_justification=?,pricing_accepted_at=NULL,pricing_accepted_by=NULL,workflow_version=workflow_version+1 WHERE id=?',[mode,amount,rate,tax,total,deductible,mode==='PAID'?taxMode:'TAXABLE',mode==='PAID'?justification:null,diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'D02','D02','DIAGNOSTIC_PRICING_PREPARED',?,?)",[diagnostic.agency_id,diagnosticId,JSON.stringify({mode,amountHT:amount,taxMode:mode==='PAID'?taxMode:'TAXABLE',taxRate:rate,tax,total,deductible}),r.user!.sub]);return{mode,amountHT:amount,taxMode:mode==='PAID'?taxMode:'TAXABLE',taxRate:rate,tax,total,deductible}});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'pricing'});res.json(result);
}));
workshopRouter.post('/service-diagnostics/:id/authorize-internal',serviceAccess('service.diagnostic.decide'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),result=await workshopTransaction(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(diagnostic.intervention_owner!=='LCA')throw new HttpError(409,'Cette autorisation concerne uniquement LCA');
    if(diagnostic.pricing_accepted_at)return{duplicate:true};
    if(diagnostic.active_step!=='D02'||diagnostic.status!=='RECEIVED')throw new HttpError(409,'Autorisation interne indisponible à cette étape');
    await c.execute('UPDATE service_diagnostics SET pricing_accepted_at=NOW(),pricing_accepted_by=?,workflow_version=workflow_version+1 WHERE id=?',[r.user!.sub,diagnosticId]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'D02','D02','INTERNAL_DIAGNOSTIC_AUTHORIZED',?,?)",[diagnostic.agency_id,diagnosticId,txt(r.body.note,'Note',5000),r.user!.sub]);
    return{duplicate:false};
  });
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'internal-authorization'});
  res.status(result.duplicate?200:201).json({id:diagnosticId,authorized:true,duplicate:result.duplicate});
}));
workshopRouter.post('/service-diagnostics/:id/diagnostic-quote/issue',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),issued=await workshopTransaction(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(diagnostic.active_step!=='D02'||diagnostic.status!=='RECEIVED'||diagnostic.pricing_mode==='UNKNOWN')throw new HttpError(409,'Préparez les conditions du diagnostic avant émission');
    const [latest]=await c.execute<RowDataPacket[]>('SELECT * FROM service_diagnostic_fee_quotes WHERE diagnostic_id=? ORDER BY revision DESC LIMIT 1 FOR UPDATE',[diagnosticId]);
    if(latest[0]?.status==='ACCEPTED'||latest[0]?.status==='ISSUED'&&!quoteValidity(latest[0].issued_at,{timeZone:(await getEffectiveBusinessSettings(String(diagnostic.agency_id))).timezone}).isExpired)return{id:String(latest[0].id),number:String(latest[0].quote_number),agencyId:String(diagnostic.agency_id),duplicate:true};
    if(latest[0]?.status==='ISSUED')await c.execute("UPDATE service_diagnostic_fee_quotes SET status='SUPERSEDED' WHERE id=?",[latest[0].id]);
    const revision=Number(latest[0]?.revision??0)+1,number=`DD-${diagnostic.diagnostic_number}-R${revision}`;
    const marks=await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_DIAGNOSTIC_QUOTE',agencyId:String(diagnostic.agency_id),actorId:r.user!.sub},c);
    const [created]=await c.execute<ResultSetHeader>(`INSERT INTO service_diagnostic_fee_quotes(diagnostic_id,agency_id,revision,quote_number,pricing_mode,amount_ht,tax_rate,tax_amount,amount_total,deductible,tax_mode,tax_justification,special_conditions,issued_by,issued_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?, ?,UTC_TIMESTAMP())`,[diagnosticId,diagnostic.agency_id,revision,number,diagnostic.pricing_mode,diagnostic.diagnostic_fee_ht,diagnostic.diagnostic_fee_tax_rate,diagnostic.diagnostic_fee_tax,diagnostic.diagnostic_fee_total,diagnostic.diagnostic_fee_deductible,diagnostic.tax_mode,diagnostic.tax_justification,txt(r.body.specialConditions,'Conditions particulières',5000),r.user!.sub]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'D02','D02','DIAGNOSTIC_QUOTE_ISSUED',?,?)",[diagnostic.agency_id,diagnosticId,number,r.user!.sub]);
    return{id:String(created.insertId),number,agencyId:String(diagnostic.agency_id),duplicate:false,marks};
  });
  await requireBusinessArchive(diagnosticFeeQuoteSource(issued.id),()=>archiveDiagnosticFeeQuote(issued.id,r.user!.sub,issued.marks));
  void emitDiagnosticUpdate(issued.agencyId,{id:diagnosticId,section:'diagnostic-quote'});
  res.status(issued.duplicate?200:201).json(issued);
}));
workshopRouter.post('/service-diagnostics/:id/diagnostic-quote/decide',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),decision=String(r.body.decision??'');
  if(!['ACCEPTED','REFUSED'].includes(decision))throw new HttpError(400,'Décision du client invalide');
  const result=await workshopTransaction(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(diagnostic.active_step!=='D02'||diagnostic.status!=='RECEIVED')throw new HttpError(409,'La décision du diagnostic est verrouillée');
    const [quotes]=await c.execute<RowDataPacket[]>('SELECT * FROM service_diagnostic_fee_quotes WHERE diagnostic_id=? ORDER BY revision DESC LIMIT 1 FOR UPDATE',[diagnosticId]),quote=quotes[0];
    if(!quote||quote.status!=='ISSUED')throw new HttpError(409,'Un devis de diagnostic émis et en attente est nécessaire');
    if(decision==='ACCEPTED'&&quoteValidity(quote.issued_at,{timeZone:(await getEffectiveBusinessSettings(String(diagnostic.agency_id))).timezone}).isExpired)throw new HttpError(409,EXPIRED_QUOTE_MESSAGE);
    const [archive]=await c.execute<RowDataPacket[]>('SELECT id FROM documents WHERE source_key=? LIMIT 1',[diagnosticFeeQuoteSource(String(quote.id))]);
    if(!archive[0])throw new HttpError(409,'Le devis de diagnostic officiel doit être archivé avant la décision');
    const note=txt(r.body.note,'Observation',1000);
    await c.execute('UPDATE service_diagnostic_fee_quotes SET status=?,decided_at=NOW(),decided_by=?,decision_note=? WHERE id=?',[decision,r.user!.sub,note,quote.id]);
    if(decision==='ACCEPTED')await c.execute('UPDATE service_diagnostics SET pricing_accepted_at=NOW(),pricing_accepted_by=?,workflow_version=workflow_version+1 WHERE id=?',[r.user!.sub,diagnosticId]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'D02','D02',?,?,?)",[diagnostic.agency_id,diagnosticId,decision==='ACCEPTED'?'DIAGNOSTIC_QUOTE_ACCEPTED':'DIAGNOSTIC_QUOTE_REFUSED',JSON.stringify({quoteNumber:quote.quote_number,amountHT:Number(quote.amount_ht),total:Number(quote.amount_total),note}),r.user!.sub]);
    return{quoteId:String(quote.id),quoteNumber:String(quote.quote_number),decision,agencyId:String(diagnostic.agency_id)};
  });
  void emitDiagnosticUpdate(result.agencyId,{id:diagnosticId,section:'diagnostic-quote'});res.json(result);
}));
workshopRouter.get('/service-diagnostics/:id/diagnostic-quote/pdf',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),access=diagnosticScope(r),[quotes]=await query<RowDataPacket[]>(`SELECT q.id,q.quote_number FROM service_diagnostic_fee_quotes q JOIN service_diagnostics d ON d.id=q.diagnostic_id WHERE d.id=? AND ${access.sql} ORDER BY q.revision DESC LIMIT 1`,[diagnosticId,...access.params]);
  if(!quotes)throw new HttpError(404,'Devis de diagnostic introuvable');
  const pdf=await historicalBusinessPdf(diagnosticFeeQuoteSource(String(quotes.id)));
  if(!pdf)throw new HttpError(409,'Archive du devis de diagnostic indisponible');
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="devis-diagnostic-${quotes.quote_number}.pdf"`);res.send(pdf);
}));
workshopRouter.post('/service-diagnostics/:id/open',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id);await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(diagnostic.active_step==='D03')return;if(diagnostic.active_step!=='D02'||diagnostic.status!=='RECEIVED')throw new HttpError(409,'Le diagnostic ne peut pas être ouvert à cette étape');if(!diagnostic.pricing_accepted_at||diagnostic.pricing_mode==='UNKNOWN')throw new HttpError(409,'Les conditions tarifaires du diagnostic doivent être acceptées avant son ouverture');const[assigned]=await c.execute<RowDataPacket[]>('SELECT diagnostic_id FROM service_diagnostic_technicians WHERE diagnostic_id=? AND removed_at IS NULL LIMIT 1 FOR UPDATE',[diagnosticId]);if(!assigned[0])throw new HttpError(409,'Affectez au moins un technicien avant d’ouvrir le diagnostic');await c.execute("UPDATE service_diagnostics SET status='IN_PROGRESS',active_step='D03',workflow_version=workflow_version+1 WHERE id=?",[diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'D02','D03','DIAGNOSTIC_OPENED',?,?)",[diagnostic.agency_id,diagnosticId,txt(r.body.note,'Note',5000),r.user!.sub])});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,status:'IN_PROGRESS',activeStep:'D03'});res.json({id:diagnosticId,status:'IN_PROGRESS',activeStep:'D03'})}));
const technicalReport = (body: any, current: RowDataPacket) => {
  const controls = txt(body.controlsPerformed ?? current.controls_performed, 'Contrôles effectués', 5000, true)!;
  const findings = txt(body.diagnosticResults ?? current.diagnostic_results, 'Constats techniques', 5000, true)!;
  const summary = txt(body.diagnosisSummary ?? current.diagnosis_summary, 'Conclusion du diagnostic', 5000, true)!;
  const causeStatus = String(body.causeStatus ?? current.cause_status ?? '');
  if (!['CONFIRMED', 'SUSPECTED', 'UNDETERMINED'].includes(causeStatus)) throw new HttpError(400, 'État de la cause obligatoire et invalide');
  const cause = txt(body.causeDetails ?? current.cause_details, 'Cause du problème', 5000);
  if (causeStatus !== 'UNDETERMINED' && !cause) throw new HttpError(400, 'La cause du problème est obligatoire lorsque la cause est confirmée ou suspectée');
  return {controls, findings, summary, causeStatus, cause};
};
workshopRouter.post('/service-diagnostics/:id/complete',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id);await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(diagnostic.active_step==='D04')return;if(diagnostic.active_step!=='D03'||diagnostic.status!=='IN_PROGRESS')throw new HttpError(409,'Le diagnostic technique n’est pas actif');const[team]=await c.execute<RowDataPacket[]>('SELECT employee_profile_id FROM service_diagnostic_technicians WHERE diagnostic_id=? AND removed_at IS NULL LIMIT 1 FOR UPDATE',[diagnosticId]);if(!team[0])throw new HttpError(409,'Enregistrez au moins un technicien avant de finaliser le diagnostic');if(r.body.workflowVersion!=null&&Number(r.body.workflowVersion)!==Number(diagnostic.workflow_version))throw new HttpError(409,'Le diagnostic a été modifié par un autre utilisateur. Rechargez le dossier.');const {summary,causeStatus}=technicalReport(r.body,diagnostic);await c.execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D04',diagnostic_completed_at=NOW(),diagnosis_summary=?,controls_performed=COALESCE(?,controls_performed),anomalies_found=COALESCE(?,anomalies_found),diagnostic_results=COALESCE(?,diagnostic_results),recommendations=COALESCE(?,recommendations),cause_status=?,cause_details=COALESCE(?,cause_details),technical_observations=COALESCE(?,technical_observations),workflow_version=workflow_version+1 WHERE id=?",[summary,txt(r.body.controlsPerformed,'Contrôles',5000),txt(r.body.anomaliesFound,'Anomalies',5000),txt(r.body.diagnosticResults,'Résultats',5000),txt(r.body.recommendations,'Recommandations',5000),causeStatus,txt(r.body.causeDetails,'Cause',5000),txt(r.body.technicalObservations,'Observations techniques',5000),diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'D03','D04','DIAGNOSTIC_COMPLETED',?,?)",[diagnostic.agency_id,diagnosticId,summary,r.user!.sub])});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,status:'FINALIZED',activeStep:'D04'});res.json({id:diagnosticId,status:'FINALIZED',activeStep:'D04'})}));
workshopRouter.post('/service-diagnostics/:id/report/issue',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),reportContext=await workshopTransaction(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(!diagnostic.diagnostic_completed_at)throw new HttpError(409,'Finalisez le bilan technique avant le rapport');
    return{agencyId:String(diagnostic.agency_id),activeStep:String(diagnostic.active_step)};
  });
  const archived=await requireBusinessArchive(diagnosticReportSource(diagnosticId),()=>archiveDiagnosticReport(diagnosticId,r.user!.sub));
  if(archived.created)await workshopTransaction(r,async c=>{await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,?,?,'DIAGNOSTIC_REPORT_ISSUED',?,?)",[reportContext.agencyId,diagnosticId,reportContext.activeStep,reportContext.activeStep,archived.id,r.user!.sub])});
  void emitDiagnosticUpdate(reportContext.agencyId,{id:diagnosticId,section:'diagnostic-report'});
  res.status(archived.created?201:200).json({id:archived.id,duplicate:!archived.created});
}));
workshopRouter.get('/service-diagnostics/:id/report/pdf',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),access=diagnosticScope(r),[diagnostic]=await query<RowDataPacket[]>(`SELECT d.diagnostic_number FROM service_diagnostics d WHERE d.id=? AND ${access.sql}`,[diagnosticId,...access.params]);
  if(!diagnostic)throw new HttpError(404,'Diagnostic introuvable');
  const pdf=await historicalBusinessPdf(diagnosticReportSource(diagnosticId));
  if(!pdf)throw new HttpError(409,'Le rapport officiel n’a pas encore été émis');
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="rapport-diagnostic-${diagnostic.diagnostic_number}.pdf"`);res.send(pdf);
}));
workshopRouter.post('/service-diagnostics/:id/close-without-repair',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id),reason=txt(r.body.reason,'Motif de clôture',1000,true)!;await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(diagnostic.no_repair_closed_at)return;const refused=diagnostic.status==='RECEIVED'&&diagnostic.active_step==='D02'&&(await c.execute<RowDataPacket[]>("SELECT id,status FROM service_diagnostic_fee_quotes WHERE diagnostic_id=? ORDER BY revision DESC LIMIT 1 FOR UPDATE",[diagnosticId]))[0][0]?.status==='REFUSED';if(!refused&&(diagnostic.status!=='FINALIZED'||diagnostic.active_step!=='D04'))throw new HttpError(409,'Un refus du devis de diagnostic ou un diagnostic réalisé est nécessaire avant la clôture');if(diagnostic.intervention_owner==='LCA'){const[reports]=await c.execute<RowDataPacket[]>('SELECT id FROM documents WHERE source_key=? LIMIT 1',[diagnosticReportSource(diagnosticId)]);if(!reports[0])throw new HttpError(409,'Le rapport technique officiel doit être archivé avant clôture');}await c.execute("UPDATE service_diagnostics SET active_step='CLOSED',no_repair_closed_at=NOW(),no_repair_reason=?,workflow_version=workflow_version+1 WHERE id=?",[reason,diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,?,'CLOSED',?,?,?)",[diagnostic.agency_id,diagnosticId,diagnostic.active_step,refused?'DIAGNOSTIC_REFUSED_CLOSED':'CLOSED_WITHOUT_REPAIR',reason,r.user!.sub])});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,activeStep:'CLOSED'});res.json({id:diagnosticId,activeStep:'CLOSED'})}));
workshopRouter.post('/service-diagnostics/:id/return-to-stock',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id);
  if(r.body.vehicleReturned!==true)throw new HttpError(400,'Confirmez la restitution physique du véhicule au stock');
  const result=await workshopTransactionRetry(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(diagnostic.intervention_owner!=='LCA'||diagnostic.repair_order_id)throw new HttpError(409,'Restitution sans OR réservée aux diagnostics internes LCA');
    if(diagnostic.returned_to_stock_at)return{duplicate:true};
    if(diagnostic.active_step!=='CLOSED'||!diagnostic.no_repair_closed_at&&diagnostic.status!=='REFUSED')throw new HttpError(409,'Clôturez le diagnostic avant la restitution');
    await c.execute('UPDATE service_diagnostics SET returned_to_stock_at=NOW(),workflow_version=workflow_version+1 WHERE id=?',[diagnosticId]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'CLOSED','CLOSED','RETURNED_TO_STOCK',?,?)",[diagnostic.agency_id,diagnosticId,txt(r.body.note,'Observation',5000),r.user!.sub]);
    return{duplicate:false};
  });
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'return-to-stock'});
  res.status(result.duplicate?200:201).json({id:diagnosticId,returnedToStock:true,duplicate:result.duplicate});
}));
workshopRouter.post('/service-diagnostics/:id/pricing/validate',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id);await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(diagnostic.active_step==='D05')return;if(diagnostic.active_step!=='D04'||diagnostic.status!=='FINALIZED')throw new HttpError(409,'Le chiffrage n’est pas actif');const[items]=await c.execute<RowDataPacket[]>('SELECT id,item_type,pricing_state FROM service_diagnostic_items WHERE diagnostic_id=? FOR UPDATE',[diagnosticId]);if(!items[0])throw new HttpError(409,'Le chiffrage est vide');if(items.some(item=>item.item_type==='part'&&item.pricing_state!=='PRICED'))throw new HttpError(409,'Le chiffrage des pièces doit être transmis par le Magasin avant validation');await c.execute("UPDATE service_diagnostics SET active_step='D05',workflow_version=workflow_version+1 WHERE id=?",[diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,changed_by)VALUES(?,'DIAGNOSTIC',?,'D04','D05','PRICING_VALIDATED',?)",[diagnostic.agency_id,diagnosticId,r.user!.sub])});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,activeStep:'D05'});res.json({id:diagnosticId,activeStep:'D05'})}));
const diagnosticQuoteIssuer = async (diagnosticId: string, connection?: PoolConnection) => {
  const sql = `SELECT changed_by FROM service_workflow_history
    WHERE entity_type='DIAGNOSTIC' AND entity_id=? AND action_code='QUOTE_ISSUED'
      AND JSON_EXTRACT(IF(JSON_VALID(note),note,'{}'),'$.officialArchive')=TRUE LIMIT 1`;
  const rows = connection
    ? (await connection.execute<RowDataPacket[]>(sql, [diagnosticId]))[0]
    : await query<RowDataPacket[]>(sql, [diagnosticId]);
  return rows[0] ? String(rows[0].changed_by) : null;
};
workshopRouter.post('/service-diagnostics/:id/issue',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id);
  const result=await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);const internal=diagnostic.intervention_owner==='LCA',taxMode=internal?'TAX_EXEMPT':'TAXABLE';if(r.body.taxMode!=null&&r.body.taxMode!==taxMode)throw new HttpError(400,internal?'Aucune TVA commerciale pour une intervention interne':'La TVA est obligatoire pour le devis de réparation SAV');if(diagnostic.quotation_number&&['QUOTED','ACCEPTED','REFUSED'].includes(diagnostic.status)){
      const issuer=await diagnosticQuoteIssuer(diagnosticId,c);
      if(diagnostic.status==='QUOTED'||issuer)return {quotation:String(diagnostic.quotation_number),issuer,marks:undefined,revision:Number(diagnostic.quotation_revision??1)};
    }if(diagnostic.reception_group_id)throw new HttpError(409,'Émettez le devis global de la réception');if(diagnostic.status!=='FINALIZED'||diagnostic.active_step!=='D05')throw new HttpError(409,'Le chiffrage doit être validé avant émission du devis');if(!internal&&(!Number.isFinite(Number(diagnostic.vat_rate_snapshot))||Number(diagnostic.vat_rate_snapshot)<=0))throw new HttpError(409,'Taux de TVA du devis SAV non configuré');const[items]=await c.execute<RowDataPacket[]>('SELECT id,item_type,pricing_state,line_total FROM service_diagnostic_items WHERE diagnostic_id=? ORDER BY id FOR UPDATE',[diagnosticId]);if(!items[0])throw new HttpError(409,'Le chiffrage est vide');if(items.some(item=>item.item_type==='part'&&item.pricing_state!=='PRICED'))throw new HttpError(409,'Le chiffrage des pièces doit être transmis par le Magasin avant émission');const marks=await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_ESTIMATE',agencyId:String(diagnostic.agency_id),actorId:r.user!.sub},c);
    if(internal&&(r.body.globalDiscount!=null||r.body.globalDiscountPercent!=null))throw new HttpError(400,'Aucune remise commerciale sur un chiffrage interne');
    const shares=internal?items.map(()=>0):allocateCommercialDiscount(items.map(item=>Number(item.line_total)),r.body.globalDiscount,r.body.globalDiscountPercent);
    const commercialDiscount=money(shares.reduce((sum,share)=>sum+share,0));
    for(const [index,item] of items.entries()){
      const share=shares[index]!;
      if(share>0)await c.execute('UPDATE service_diagnostic_items SET discount=discount+?,line_total=line_total-? WHERE id=?',[share,share,item.id]);
    }
    const revision=Number(diagnostic.quotation_revision??1),quotation=diagnostic.quotation_number??`${internal?'CHI-LCA':'DEV-SAV'}-${diagnosticId}-R${revision}-${Date.now()}`;await c.execute('UPDATE service_diagnostic_items SET tax_rate=? WHERE diagnostic_id=?',[internal?0:diagnostic.vat_rate_snapshot,diagnosticId]);await c.execute("UPDATE service_diagnostics d SET subtotal=(SELECT SUM(line_total) FROM service_diagnostic_items WHERE diagnostic_id=d.id) WHERE id=?",[diagnosticId]);const[current]=await c.execute<RowDataPacket[]>('SELECT subtotal FROM service_diagnostics WHERE id=? FOR UPDATE',[diagnosticId]),subtotal=Number(current[0]!.subtotal),deduction=!internal&&diagnostic.pricing_mode==='PAID'&&Boolean(diagnostic.diagnostic_fee_deductible)?Math.min(Number(diagnostic.diagnostic_fee_ht),subtotal):0,rate=internal?0:Number(diagnostic.vat_rate_snapshot),tax=Math.round(Math.max(0,subtotal-deduction)*rate)/100,total=Math.round((Math.max(0,subtotal-deduction)+tax)*100)/100;await c.execute("UPDATE service_diagnostics SET status='QUOTED',active_step='CLOSED',tax_mode=?,tax_justification=NULL,quotation_number=?,quoted_diagnostic_deduction_ht=?,tax_total=?,total=?,quoted_at=UTC_TIMESTAMP(),workflow_version=workflow_version+1 WHERE id=?",[taxMode,quotation,deduction,tax,total,diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'D05','CLOSED','QUOTE_ISSUED',?,?)",[diagnostic.agency_id,diagnosticId,JSON.stringify({revision,quotation,subtotal,commercialDiscount,deduction,tax,total,taxMode,officialArchive:true}),r.user!.sub]);
    return {quotation,issuer:r.user!.sub,marks,revision};
  });
  const issuer=result.issuer;
  const archive=issuer?await requireBusinessArchive(diagnosticQuoteSource(diagnosticId,result.revision),()=>archiveDiagnosticQuote(diagnosticId,issuer,result.marks,result.revision)):null;
  if(archive?.created)void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,status:'QUOTED',activeStep:'CLOSED'});
  res.json({id:diagnosticId,quotationNumber:result.quotation});
}));
async function createAcceptedDiagnosticOrder(r:Request,c:PoolConnection,diagnostic:RowDataPacket,diagnosticId:string,groupQuotationNumber?:string){
    const orderNumber=`OR-D${diagnosticId}-${Date.now()}`,[vehicles]=await c.execute<RowDataPacket[]>('SELECT commercial_origin,commercial_origin_source FROM vehicles WHERE id=? FOR UPDATE',[diagnostic.vehicle_id]),origin=vehicleOriginSnapshot(vehicles[0]?.commercial_origin??diagnostic.vehicle_commercial_origin,vehicles[0]?.commercial_origin_source);
    const deduction=Math.min(Number(diagnostic.quoted_diagnostic_deduction_ht??0),Number(diagnostic.subtotal));
    const[created]=await c.execute<ResultSetHeader>("INSERT INTO repair_orders(order_number,customer_id,intervention_owner,origin_service,vehicle_id,vehicle_commercial_origin,vehicle_origin_source,agency_id,advisor_id,mileage_in,complaint,diagnosis_summary,status,workflow_step,tax_mode,tax_rate_snapshot,tax_justification,tax_selected_by,tax_selected_at,estimated_total,diagnostic_deduction_ht,diagnostic_deduction_source_id,created_by)VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'received','OR01',?,?,?,?,NOW(),?,?,?,?)",[orderNumber,diagnostic.customer_id,diagnostic.intervention_owner,diagnostic.origin_service,diagnostic.vehicle_id,origin.origin,origin.source,diagnostic.agency_id,diagnostic.advisor_id,diagnostic.mileage_in,diagnostic.complaint,diagnostic.diagnosis_summary,diagnostic.tax_mode,diagnostic.intervention_owner==='LCA'?0:diagnostic.vat_rate_snapshot,diagnostic.intervention_owner==='LCA'?'Intervention interne LCA sans vente':diagnostic.tax_justification,r.user!.sub,Number(diagnostic.total),deduction,deduction>0?diagnosticId:null,r.user!.sub]),repairOrderId=String(created.insertId);
    const contractWarranty=await evaluateVehicleWarranty(String(diagnostic.vehicle_id),Number(diagnostic.mileage_in),c);
    if(diagnostic.intervention_owner!=='LCA'&&contractWarranty.status==='ELIGIBLE_CONTRACTUALLY')await c.execute("INSERT INTO repair_order_warranties(repair_order_id,provider_id,decision_status,allocation_status,created_by,updated_by)VALUES(?,?,'PENDING','UNALLOCATED',?,?)",[repairOrderId,contractWarranty.contract!.providerId,r.user!.sub,r.user!.sub]);
    await c.execute('INSERT INTO repair_order_technicians(repair_order_id,employee_profile_id,assigned_by) SELECT ?,employee_profile_id,? FROM service_diagnostic_technicians WHERE diagnostic_id=? AND removed_at IS NULL',[repairOrderId,r.user!.sub,diagnosticId]);
    await c.execute('INSERT INTO diagnostics(repair_order_id,diagnosis,recommendations,diagnosed_at)VALUES(?,?,?,NOW())',[repairOrderId,diagnostic.diagnosis_summary,diagnostic.recommendations??'Diagnostic préalable '+diagnostic.diagnostic_number]);
    const[items]=await c.execute<RowDataPacket[]>('SELECT * FROM service_diagnostic_items WHERE diagnostic_id=? ORDER BY id FOR UPDATE',[diagnosticId]),partEstimateIds:Array<{id:string;partId:string;quantity:number}>=[];
    for(const item of items){const[estimate]=await c.execute<ResultSetHeader>('INSERT INTO repair_order_estimate_items(repair_order_id,item_type,part_id,labor_rate_id,rate_code_snapshot,rate_label_snapshot,description,quantity,unit_price,discount,tax_rate,line_total,request_key,created_by)VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[repairOrderId,item.item_type,item.part_id,item.labor_rate_id,item.rate_code_snapshot,item.rate_label_snapshot,item.description,item.quantity,item.unit_price,item.discount,item.tax_rate,item.line_total,`diagnostic-${diagnosticId}-${item.id}`,r.user!.sub]);if(item.item_type==='part'&&item.part_id)partEstimateIds.push({id:String(estimate.insertId),partId:String(item.part_id),quantity:Number(item.quantity)});if(item.item_type==='labor')await c.execute("INSERT INTO interventions(repair_order_id,estimate_item_id,description,intervention_type,planned_hours,unit_price,line_total,status)VALUES(?,?,?,'Réparation',?,?,?,'planned')",[repairOrderId,estimate.insertId,item.description,item.quantity,item.unit_price,item.line_total])}
    const[customers]=diagnostic.intervention_owner==='LCA'?[[]]:await c.execute<RowDataPacket[]>("SELECT COALESCE(company_name,CONCAT_WS(' ',first_name,last_name),'Client') customer_name FROM customers WHERE id=?",[diagnostic.customer_id]),customerName=diagnostic.intervention_owner==='LCA'?'La Congolaise de l’Automobile (LCA)':String(customers[0]?.customer_name??'Client');
    const[approval]=await c.execute<ResultSetHeader>('INSERT INTO repair_approvals(repair_order_id,approved,approved_amount,customer_name,notes,comment,recorded_by)VALUES(?,TRUE,?,?,?, ?,?)',[repairOrderId,diagnostic.total,customerName,(diagnostic.intervention_owner==='LCA'?'Validation interne du chiffrage ':'Acceptation du devis ')+(groupQuotationNumber??diagnostic.quotation_number),diagnostic.intervention_owner==='LCA'?'Intervention autorisée en interne':'Acceptation enregistrée depuis le diagnostic',r.user!.sub]);
    let requestId:null|string=null;
    if(partEstimateIds.length){const requestNumber=`DPI-${orderNumber}-${approval.insertId}`,[request]=await c.execute<ResultSetHeader>('INSERT INTO sav_part_requests(request_number,repair_order_id,agency_id,accepted_approval_id,created_by)VALUES(?,?,?,?,?)',[requestNumber,repairOrderId,diagnostic.agency_id,approval.insertId,r.user!.sub]);requestId=String(request.insertId);for(const item of partEstimateIds)await c.execute('INSERT INTO sav_part_request_items(request_id,estimate_item_id,part_id,quantity_requested)VALUES(?,?,?,?)',[requestId,item.id,item.partId,item.quantity])}
    await c.execute("INSERT INTO repair_order_status_history(repair_order_id,new_status,reason,changed_by)VALUES(?,'received','Création automatique après acceptation du devis diagnostic — préparation OR01',?)",[repairOrderId,r.user!.sub]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'CLOSED','CLOSED','QUOTE_ACCEPTED',?,?),(?,'REPAIR_ORDER',?,NULL,'OR01','ORDER_CREATED',?,?)",[diagnostic.agency_id,diagnosticId,groupQuotationNumber??diagnostic.quotation_number,r.user!.sub,diagnostic.agency_id,repairOrderId,diagnostic.diagnostic_number,r.user!.sub]);
    await c.execute("UPDATE service_diagnostics SET status='ACCEPTED',active_step='CLOSED',accepted_at=NOW(),accepted_by=?,repair_order_id=?,workflow_version=workflow_version+1 WHERE id=? AND repair_order_id IS NULL",[r.user!.sub,repairOrderId,diagnosticId]);
    return{id:repairOrderId,duplicate:false,requestId};
}
workshopRouter.post('/service-diagnostics/:id/quote/revise',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),reason=txt(r.body.reason,'Motif de révision',1000,true)!;
  const revision=await workshopTransaction(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(diagnostic.reception_group_id)throw new HttpError(409,'La révision du devis global doit être traitée depuis la réception groupée');
    if(!['QUOTED','REFUSED'].includes(String(diagnostic.status))||diagnostic.repair_order_id)throw new HttpError(409,'Seul un devis émis sans ordre de réparation peut être révisé');
    const currentRevision=Number(diagnostic.quotation_revision??1);
    const[archive]=await c.execute<RowDataPacket[]>('SELECT id FROM documents WHERE source_key=? LIMIT 1',[diagnosticQuoteSource(diagnosticId,currentRevision)]);
    if(!archive[0])throw new HttpError(409,'L’archive du devis précédent doit être disponible avant révision');
    await c.execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D04',quotation_number=NULL,quotation_revision=quotation_revision+1,quoted_at=NULL,refused_at=NULL,workflow_version=workflow_version+1 WHERE id=?",[diagnosticId]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'CLOSED','D04','QUOTE_REVISION_STARTED',?,?)",[diagnostic.agency_id,diagnosticId,JSON.stringify({reason,previousRevision:currentRevision,previousQuotation:diagnostic.quotation_number,previousArchiveId:String(archive[0].id)}),r.user!.sub]);
    return currentRevision+1;
  });
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,status:'FINALIZED',activeStep:'D04'});
  res.json({id:diagnosticId,revision,activeStep:'D04'});
}));
workshopRouter.post('/service-diagnostics/:id/accept',serviceAccess('service.diagnostic.decide'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id);
  const result=await workshopTransactionRetry(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(diagnostic.reception_group_id)throw new HttpError(409,'Acceptez le devis global de la réception');
    if(diagnostic.repair_order_id)return{id:String(diagnostic.repair_order_id),duplicate:true,requestId:null};
    if(diagnostic.status!=='QUOTED')throw new HttpError(409,'Seul un devis émis peut être accepté');
    if(diagnostic.intervention_owner!=='LCA'&&quoteValidity(diagnostic.quoted_at,{timeZone:(await getEffectiveBusinessSettings(String(diagnostic.agency_id))).timezone}).isExpired)throw new HttpError(409,EXPIRED_QUOTE_MESSAGE);
    return createAcceptedDiagnosticOrder(r,c,diagnostic,diagnosticId);
  });
  if(!result.duplicate){void emitScopedRepairOrder(String(r.user!.agencyId),'workshop:repair-order-created',{id:result.id,diagnosticId,agencyId:String(r.user!.agencyId)});if(result.requestId)emitToAgency(String(r.user!.agencyId),'parts:internal-request-created',{repairOrderId:result.id,requestId:result.requestId,agencyId:String(r.user!.agencyId)})}
  res.status(result.duplicate?200:201).json(result);
}));
workshopRouter.post('/service-diagnostics/:id/refuse',serviceAccess('service.diagnostic.decide'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id),reason=txt(r.body.reason,'Motif du refus',5000,true)!;await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(diagnostic.reception_group_id)throw new HttpError(409,'Décidez le devis global de la réception');if(diagnostic.status==='REFUSED')return;if(diagnostic.status!=='QUOTED'||diagnostic.repair_order_id)throw new HttpError(409,'Seul un devis émis sans OR peut être refusé');await c.execute("UPDATE service_diagnostics SET status='REFUSED',active_step='CLOSED',refused_at=NOW(),workflow_version=workflow_version+1 WHERE id=?",[diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'DIAGNOSTIC',?,'CLOSED','CLOSED','QUOTE_REFUSED',?,?)",[diagnostic.agency_id,diagnosticId,reason,r.user!.sub])});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,status:'REFUSED',activeStep:'CLOSED'});res.json({id:diagnosticId,status:'REFUSED'})}));
workshopRouter.post('/service-diagnostics/:id/invoice',requirePermission('billing.diagnostic.invoice'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),result=await withCurrentAgencyAuthorization(r,async(c,context)=>{if(!context.permissions.has('billing.diagnostic.invoice'))throw new HttpError(403,'Permission de facturation du diagnostic insuffisante');const diagnostic=await lockDiagnostic(r,c,diagnosticId, 'billing.diagnostic.invoice');const[existing]=await c.execute<RowDataPacket[]>("SELECT id,invoice_number FROM invoices WHERE service_diagnostic_id=? AND status<>'cancelled' FOR UPDATE",[diagnosticId]);if(existing[0])return{id:String(existing[0].id),invoiceNumber:String(existing[0].invoice_number),duplicate:true,agencyId:String(diagnostic.agency_id)};if(diagnostic.pricing_mode!=='PAID'||!diagnostic.pricing_accepted_at)throw new HttpError(409,'Aucun tarif payant accepté pour ce diagnostic');if(!diagnostic.diagnostic_completed_at)throw new HttpError(409,'Le diagnostic technique doit être réalisé avant facturation');const amount=Number(diagnostic.diagnostic_fee_ht),tax=Number(diagnostic.diagnostic_fee_tax),total=Number(diagnostic.diagnostic_fee_total);if(!(amount>0)||tax<0||!(total>0))throw new HttpError(409,'Le tarif accepté est incohérent');const marks=await resolveMandatoryDocumentMarks({documentType:'INVOICE',agencyId:String(diagnostic.agency_id),actorId:r.user!.sub},c);const settings=await getEffectiveBusinessSettings(String(diagnostic.agency_id)),identity=await getBusinessIdentity(String(diagnostic.agency_id)),number=await nextDocumentNumber(c,'FAC',String(diagnostic.agency_id)),[created]=await c.execute<ResultSetHeader>("INSERT INTO invoices(invoice_number,customer_id,agency_id,service_diagnostic_id,invoice_type,status,issue_date,due_date,subtotal,tax_total,total,balance_due,currency_code,tax_mode,price_input_mode,tax_rate_snapshot,document_identity_snapshot,notes,created_by,idempotency_key)VALUES(?,?,?,?,'workshop','issued',CURDATE(),CURDATE(),?,?,?,?,?,?,'HT',?,?,?, ?,?)",[number,diagnostic.customer_id,diagnostic.agency_id,diagnosticId,amount,tax,total,total,settings.currencyCode,diagnostic.tax_mode,diagnostic.diagnostic_fee_tax_rate,JSON.stringify(identity),`Diagnostic autonome ${diagnostic.diagnostic_number}`,r.user!.sub,`diagnostic:${diagnosticId}`]);await c.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total,source_type,source_id)VALUES(?,'Prestation de diagnostic',1,?,0,?,?,?,'SERVICE_DIAGNOSTIC',?)",[created.insertId,amount,diagnostic.diagnostic_fee_tax_rate,tax,amount,diagnosticId]);return{id:String(created.insertId),invoiceNumber:number,duplicate:false,agencyId:String(diagnostic.agency_id),marks}});await requireBusinessArchive(`invoice:${result.id}:issued`,()=>archiveInvoice(result.id,r.user!.sub,result.marks));if(!result.duplicate){emitToAgency(result.agencyId,'billing:invoice-created',{id:result.id,invoiceNumber:result.invoiceNumber,origin:'Diagnostic'});void emitDiagnosticUpdate(result.agencyId,{id:diagnosticId,section:'billing'})}res.status(result.duplicate?200:201).json(result);
}));
workshopRouter.get('/service-diagnostics',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const requested=pageRequest(r.query),access=diagnosticScope(r),where=[access.sql],params=[...access.params];
  if(r.query.quotes==='1')where.push("(COALESCE(d.quotation_number,grp.quotation_number) IS NOT NULL OR (d.status='FINALIZED' AND d.active_step IN('D04','D05')))");
  if(r.query.status){where.push('d.status=?');params.push(String(r.query.status))}
  if(r.query.search){const value=`%${String(r.query.search).trim().slice(0,120)}%`;where.push("(d.diagnostic_number LIKE ? OR COALESCE(d.quotation_number,grp.quotation_number) LIKE ? OR CONCAT_WS(' ',c.first_name,c.last_name,c.company_name) LIKE ? OR v.vin LIKE ? OR v.registration_number LIKE ?)");params.push(value,value,value,value,value)}
  const from=`FROM service_diagnostics d LEFT JOIN customers c ON c.id=d.customer_id JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN service_reception_groups grp ON grp.id=d.reception_group_id WHERE ${where.join(' AND ')}`,[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,params),meta=pageMeta(count?.total,requested),items=await query<RowDataPacket[]>(`SELECT d.*,COALESCE(d.quotation_number,grp.quotation_number) quotation_number,grp.quoted_at group_quoted_at,CASE WHEN d.intervention_owner='LCA' THEN 'La Congolaise de l’Automobile (LCA)' ELSE COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) END customer_name,v.vin,v.registration_number,COALESCE(NULLIF(CONCAT_WS(' ',COALESCE(NULLIF(v.identity_brand,''),b.name),COALESCE(NULLIF(v.identity_model,''),m.name),COALESCE(NULLIF(v.identity_version,''),ve.name)),''),v.vin) vehicle_label ${from} ORDER BY d.created_at DESC,d.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
  const quoteTimeZone=(await getEffectiveBusinessSettings(String(r.user!.agencyId))).timezone;
  res.json(paged(items.map(x=>({...x,quoteValidity:quoteValidity(x.reception_group_id?x.group_quoted_at:x.quoted_at,{timeZone:quoteTimeZone}),id:String(x.id),repair_order_id:x.repair_order_id==null?null:String(x.repair_order_id)})),count?.total,meta));
}));
workshopRouter.get('/service-diagnostics/:id/quote/revisions/:revision/pdf',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),revision=Number(idOf(r.params.revision)),access=diagnosticScope(r);
  const[diagnostic]=await query<RowDataPacket[]>(`SELECT d.quotation_revision,d.reception_group_id FROM service_diagnostics d WHERE d.id=? AND ${access.sql}`,[diagnosticId,...access.params]);
  if(!diagnostic||diagnostic.reception_group_id||revision>Number(diagnostic.quotation_revision))throw new HttpError(404,'Révision du devis SAV introuvable');
  const pdf=await historicalBusinessPdf(diagnosticQuoteSource(diagnosticId,revision));
  if(!pdf)throw new HttpError(404,'Archive de cette révision indisponible');
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="devis-sav-${diagnosticId}-revision-${revision}.pdf"`);res.send(pdf);
}));
workshopRouter.get('/service-diagnostics/:id/document',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id),access=diagnosticScope(r),[rows]=await query<RowDataPacket[]>(`SELECT d.*,COALESCE(d.quotation_number,grp.quotation_number) quotation_number,grp.quotation_revision group_quote_revision,grp.quoted_at group_quoted_at,CASE WHEN d.intervention_owner='LCA' THEN 'La Congolaise de l’Automobile (LCA)' ELSE COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) END customer_name,v.vin,v.registration_number FROM service_diagnostics d LEFT JOIN customers c ON c.id=d.customer_id JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN service_reception_groups grp ON grp.id=d.reception_group_id WHERE d.id=? AND ${access.sql}`,[diagnosticId,...access.params]),diagnostic=rows;if(!diagnostic)throw new HttpError(404,'Diagnostic introuvable');if(diagnostic.reception_group_id){if(!diagnostic.quotation_number)throw new HttpError(409,'Devis global non émis');const pdf=await historicalBusinessPdf(serviceReceptionQuoteSource(String(diagnostic.reception_group_id),Number(diagnostic.group_quote_revision??1)));if(!pdf)throw new HttpError(503,'Archive du devis global en attente');res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="devis-sav-global-${diagnostic.quotation_number}.pdf"`);res.send(pdf);return;}if(!['QUOTED','ACCEPTED','REFUSED'].includes(diagnostic.status))throw new HttpError(409,'Devis diagnostic non émis');const archived=await historicalBusinessPdf(diagnosticQuoteSource(diagnosticId,Number(diagnostic.quotation_revision??1)));if(!archived&&await diagnosticQuoteIssuer(diagnosticId))throw new HttpError(503,'Archive du devis SAV en attente. Réessayez l’émission pour finaliser l’archivage.');const items=archived?[]:await query<RowDataPacket[]>('SELECT item_type,description,quantity,unit_price,discount,tax_rate,line_total FROM service_diagnostic_items WHERE diagnostic_id=? ORDER BY id',[diagnosticId]),pdf=archived??await renderBusinessPdf('DEVIS SAV',[["Diagnostic",diagnostic.diagnostic_number],["Devis",diagnostic.quotation_number],["Client",diagnostic.customer_name],["VIN",diagnostic.vin],["Immatriculation",diagnostic.registration_number],["Régime fiscal",diagnostic.tax_mode==='TAXABLE'?'Avec TVA':'Sans TVA'],["Justification fiscale",diagnostic.tax_justification],["Sous-total HT",diagnostic.subtotal],["Déduction diagnostic HT",diagnostic.quoted_diagnostic_deduction_ht],["TVA",diagnostic.tax_total],["Total",diagnostic.total]],items.map(item=>`${item.item_type==='part'?'Pièce':'Main-d’œuvre'} — ${item.description} — ${item.quantity} × ${item.unit_price} — remise ${item.discount} — TVA ${item.tax_rate} % — total HT ${item.line_total}`));res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="devis-sav-${diagnostic.quotation_number}.pdf"`);res.send(pdf)}));
workshopRouter.get('/service-diagnostics/:id',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id),access=diagnosticScope(r),[rows]=await query<RowDataPacket[]>(`SELECT d.*,COALESCE(d.quotation_number,grp.quotation_number) quotation_number,grp.quoted_at group_quoted_at,CASE WHEN d.intervention_owner='LCA' THEN 'La Congolaise de l’Automobile (LCA)' ELSE COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) END customer_name,v.vin,v.registration_number,COALESCE(NULLIF(CONCAT_WS(' ',COALESCE(NULLIF(v.identity_brand,''),b.name),COALESCE(NULLIF(v.identity_model,''),m.name),COALESCE(NULLIF(v.identity_version,''),ve.name)),''),v.vin) vehicle_label FROM service_diagnostics d LEFT JOIN customers c ON c.id=d.customer_id JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN service_reception_groups grp ON grp.id=d.reception_group_id WHERE d.id=? AND ${access.sql}`,[diagnosticId,...access.params]),diagnostic=rows;if(!diagnostic)throw new HttpError(404,'Diagnostic introuvable');const[items,technicians,workflowHistory,recommendations]=await Promise.all([query<RowDataPacket[]>('SELECT i.*,p.reference part_reference FROM service_diagnostic_items i LEFT JOIN parts p ON p.id=i.part_id WHERE i.diagnostic_id=? ORDER BY i.id',[diagnosticId]),query<RowDataPacket[]>(`SELECT assignment.employee_profile_id id,CONCAT_WS(' ',employee.first_name,employee.last_name) name,assignment.assigned_at FROM service_diagnostic_technicians assignment JOIN employee_profiles employee ON employee.id=assignment.employee_profile_id WHERE assignment.diagnostic_id=? AND assignment.removed_at IS NULL ORDER BY employee.last_name,employee.first_name`,[diagnosticId]),query<RowDataPacket[]>(`SELECT history.*,CONCAT_WS(' ',actor.first_name,actor.last_name) changed_by_name FROM service_workflow_history history LEFT JOIN users actor ON actor.id=history.changed_by WHERE history.entity_type='DIAGNOSTIC' AND history.entity_id=? ORDER BY history.changed_at DESC,history.id DESC`,[diagnosticId]),query<RowDataPacket[]>('SELECT rec.*,p.reference part_reference,rate.code labor_rate_code FROM service_diagnostic_recommendations rec LEFT JOIN parts p ON p.id=rec.part_id LEFT JOIN workshop_labor_rates rate ON rate.id=rec.labor_rate_id WHERE rec.diagnostic_id=? ORDER BY rec.id',[diagnosticId])]);const diagnosticQuote=(await query<RowDataPacket[]>('SELECT id,quote_number,status,issued_at,decided_at,decision_note FROM service_diagnostic_fee_quotes WHERE diagnostic_id=? ORDER BY revision DESC LIMIT 1',[diagnosticId]))[0]??null;const reportIssued=Boolean((await query<RowDataPacket[]>('SELECT id FROM documents WHERE source_key=? LIMIT 1',[diagnosticReportSource(diagnosticId)]))[0]);const pricingRequest=(await query<RowDataPacket[]>('SELECT id,request_number,status FROM sav_pricing_requests WHERE diagnostic_id=? ORDER BY revision DESC LIMIT 1',[diagnosticId]))[0]??null;const mayViewBilling=await permissionCoversAgency(r,'billing.invoice.view',String(diagnostic.agency_id))||await permissionCoversAgency(r,'billing.diagnostic.invoice',String(diagnostic.agency_id));const invoice=mayViewBilling?(await query<RowDataPacket[]>("SELECT id,invoice_number,status,total,amount_paid,balance_due FROM invoices WHERE service_diagnostic_id=? AND status<>'cancelled' ORDER BY id DESC LIMIT 1",[diagnosticId]))[0]??null:null;const mayViewPayments=await permissionCoversAgency(r,'billing.payment.view',String(diagnostic.agency_id));res.json({...diagnostic,quoteValidity:quoteValidity(diagnostic.reception_group_id?diagnostic.group_quoted_at:diagnostic.quoted_at,{timeZone:(await getEffectiveBusinessSettings(String(diagnostic.agency_id))).timezone}),id:String(diagnostic.id),repair_order_id:diagnostic.repair_order_id==null?null:String(diagnostic.repair_order_id),items,technicians:technicians.map(item=>({...item,id:String(item.id)})),workflowHistory,structuredRecommendations:recommendations.map(item=>({...item,id:String(item.id)})),diagnosticQuote:diagnosticQuote?{...diagnosticQuote,quoteValidity:quoteValidity(diagnosticQuote.issued_at,{timeZone:(await getEffectiveBusinessSettings(String(diagnostic.agency_id))).timezone}),id:String(diagnosticQuote.id)}:null,reportIssued,pricingRequest:pricingRequest?{...pricingRequest,id:String(pricingRequest.id)}:null,diagnosticInvoice:invoice?{id:String(invoice.id),number:invoice.invoice_number,status:invoice.status,total:Number(invoice.total),balanceDue:mayViewPayments?Number(invoice.balance_due):null}:null})}));
type InternalReceptionVehicle={vehicleId:string;mileage:number;complaint:string;receptionObservations:string|null};
async function createInternalLcaDiagnostics(r:Request,rawEntries:unknown[],key:string|null,batch:boolean){
  const agency=String(r.user!.agencyId??''),advisor=idOf(r.body.advisorId??r.user!.sub),originService=String(r.body.originService??'SAV_ATELIER');
  if(!['STOCK_VNVO','SAV_ATELIER'].includes(originService))throw new HttpError(400,'Service d’origine invalide');
  if(!agency||rawEntries.length<1||rawEntries.length>20||batch&&!key)throw new HttpError(400,'Réception interne invalide');
  if(r.body.customerId!=null&&r.body.customerId!=='')throw new HttpError(400,'Une intervention LCA ne comporte pas de client');
  const entries:InternalReceptionVehicle[]=rawEntries.map((raw:unknown)=>{
    const row=raw as Record<string,unknown>,mileage=Number(row.mileage);
    if(!Number.isInteger(mileage)||mileage<0)throw new HttpError(400,'Kilométrage invalide');
    if(row.expectedVehicleOrigin!=null&&row.expectedVehicleOrigin!=='CONCESSION')throw new HttpError(400,'Origine du véhicule incompatible');
    return{vehicleId:idOf(row.vehicleId),mileage,complaint:txt(row.complaint,'Motif',5000,true)!,receptionObservations:txt(row.receptionObservations,'Observations de réception',5000)};
  });
  if(new Set(entries.map(item=>item.vehicleId)).size!==entries.length)throw new HttpError(409,'Un véhicule ne peut être réceptionné deux fois');
  const settings=await getEffectiveBusinessSettings(agency);
  const outcome=await withCurrentAgencyAuthorizationRetry(r,async(c,context)=>{
    assertFreshWorkshopPermissions(r,context.permissions);
    if(context.activeAgencyId!==agency)throw new HttpError(403,'Agence active différente du stock');
    if(advisor!==context.userId&&context.permissions.get('service.order.assign_advisor')!=='AGENCY')throw new HttpError(403,'Périmètre d’affectation du conseiller insuffisant');
    await assertAdvisorCandidate(c,advisor,agency);
    if(key){
      const[previous]=batch?await c.execute<RowDataPacket[]>('SELECT id,diagnostic_number,vehicle_id,internal_reception_position FROM service_diagnostics WHERE agency_id=? AND created_by=? AND internal_reception_key=? ORDER BY internal_reception_position FOR UPDATE',[agency,r.user!.sub,key]):await c.execute<RowDataPacket[]>('SELECT id,diagnostic_number,vehicle_id,intervention_owner FROM service_diagnostics WHERE agency_id=? AND created_by=? AND client_request_key=? FOR UPDATE',[agency,r.user!.sub,key]);
      if(previous.length){
        if(previous.length!==entries.length||previous.some((row,index)=>String(row.vehicle_id)!==entries[index]!.vehicleId||!batch&&row.intervention_owner!=='LCA'))throw new HttpError(409,'Cette clé appartient à une autre réception');
        return{diagnostics:previous.map(row=>({id:String(row.id),diagnosticNumber:String(row.diagnostic_number),vehicleId:String(row.vehicle_id)})),duplicate:true};
      }
    }
    for(const vehicleId of entries.map(item=>item.vehicleId).sort((a,b)=>Number(a)-Number(b)))await lockEligibleInternalLcaVehicle(c,vehicleId,agency);
    const diagnostics:Array<{id:string;diagnosticNumber:string;vehicleId:string}>=[];
    for(const[index,item]of entries.entries()){
      const[vehicleRows]=await c.execute<RowDataPacket[]>('SELECT vin FROM vehicles WHERE id=?',[item.vehicleId]);
      if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(String(vehicleRows[0]?.vin??'').toUpperCase()))throw new HttpError(400,'La fiche véhicule doit contenir un VIN valide');
      const number=`DIA-${Date.now()}-${randomUUID().slice(0,8)}`;
      const[inserted]=await c.execute<ResultSetHeader>(`INSERT INTO service_diagnostics
        (diagnostic_number,customer_id,intervention_owner,origin_service,vehicle_id,agency_id,advisor_id,vehicle_commercial_origin,mileage_in,complaint,reception_observations,client_request_key,internal_reception_key,internal_reception_position,vat_rate_snapshot,pricing_mode,diagnostic_fee_ht,diagnostic_fee_tax_rate,diagnostic_fee_tax,diagnostic_fee_total,tax_mode,created_by)
        VALUES(?,NULL,'LCA',?,?,?,?,'CONCESSION',?,?,?,?,?,?,?,?,0,0,0,0,'TAX_EXEMPT',?)`,
        [number,originService,item.vehicleId,agency,advisor,item.mileage,item.complaint,item.receptionObservations,batch?null:key,batch?key:null,batch?index+1:null,settings.vatRate,'FREE',r.user!.sub]);
      const id=String(inserted.insertId);
      await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,request_key,changed_by)VALUES(?,'DIAGNOSTIC',?,NULL,'D02','RECEPTION_COMPLETED',?,?,?)",[agency,id,item.receptionObservations,key,r.user!.sub]);
      diagnostics.push({id,diagnosticNumber:number,vehicleId:item.vehicleId});
    }
    return{diagnostics,duplicate:false};
  });
  if(!outcome.duplicate)for(const diagnostic of outcome.diagnostics)emitDiagnosticChanged(agency,advisor,'workshop:diagnostic-created',{id:diagnostic.id,diagnosticNumber:diagnostic.diagnosticNumber,activeStep:'D02'});
  return outcome;
}
workshopRouter.post('/service-diagnostics',serviceAccess('service.diagnostic.create'),asyncHandler(async(r,res)=>{
  if(r.body.interventionOwner==='LCA'){
    const result=await createInternalLcaDiagnostics(r,[r.body],requestKey(r.body.requestKey),false);
    const diagnostic=result.diagnostics[0]!;
    return res.status(result.duplicate?200:201).json({id:diagnostic.id,diagnosticNumber:diagnostic.diagnosticNumber,duplicate:result.duplicate});
  }
  if(r.body.interventionOwner!=null&&r.body.interventionOwner!=='CUSTOMER')throw new HttpError(400,'Propriétaire du véhicule invalide');
  const customer=idOf(r.body.customerId),vehicle=idOf(r.body.vehicleId),agency=await serviceCustomerAgency(r,customer),advisor=idOf(r.body.advisorId??r.user!.sub),mileage=Number(r.body.mileage??0),key=requestKey(r.body.requestKey);
  if(!Number.isInteger(mileage)||mileage<0)throw new HttpError(400,'Kilométrage invalide');
  const[valid]=await query<RowDataPacket[]>("SELECT v.commercial_origin,v.vin,v.registration_number FROM vehicles v WHERE v.id=? AND (v.agency_id=? OR EXISTS(SELECT 1 FROM customer_vehicles cv WHERE cv.vehicle_id=v.id AND cv.customer_id=? AND cv.agency_id=? AND cv.is_current=TRUE))",[vehicle,agency,customer,agency]);
  if(!valid)throw new HttpError(409,'Ce véhicule n’est pas lié au client dans cette agence');
  const normalizedVin=String(valid.vin??'').trim().toUpperCase();
  if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(normalizedVin))throw new HttpError(400,'La fiche véhicule doit contenir un VIN valide de 17 caractères, sans les lettres I, O ou Q');
  if(valid.commercial_origin==='EXTERNAL'&&!String(valid.registration_number??'').trim())throw new HttpError(400,"L’immatriculation est obligatoire pour un véhicule extérieur");
  const settings=await getEffectiveBusinessSettings(agency),number=`DIA-${Date.now()}-${randomUUID().slice(0,8)}`,created=await withCurrentAgencyAuthorization(r,async(c,context)=>{
    assertFreshWorkshopPermissions(r,context.permissions);
    if(advisor!==context.userId&&context.permissions.get('service.order.assign_advisor')!=='AGENCY'){
      throw new HttpError(403,'Périmètre d’affectation du conseiller SAV insuffisant');
    }
    await assertAdvisorCandidate(c,advisor,agency);if(key){const[existing]=await c.execute<RowDataPacket[]>('SELECT id,diagnostic_number FROM service_diagnostics WHERE agency_id=? AND created_by=? AND client_request_key=? FOR UPDATE',[agency,r.user!.sub,key]);if(existing[0])return{id:String(existing[0].id),diagnosticNumber:String(existing[0].diagnostic_number),duplicate:true}}const[lockedVehicle]=await c.execute<RowDataPacket[]>('SELECT id FROM vehicles WHERE id=? AND agency_id=? FOR UPDATE',[vehicle,agency]);if(!lockedVehicle[0])throw new HttpError(404,'Véhicule introuvable');await assertNoInternalLcaImmobilization(c,vehicle);const[x]=await c.execute<ResultSetHeader>("INSERT INTO service_diagnostics(diagnostic_number,customer_id,vehicle_id,agency_id,advisor_id,vehicle_commercial_origin,mileage_in,complaint,reception_observations,diagnosis_summary,client_request_key,vat_rate_snapshot,created_by)VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",[number,customer,vehicle,agency,advisor,valid.commercial_origin??'UNKNOWN',mileage,txt(r.body.complaint,'Motif',5000,true),txt(r.body.receptionObservations,'Observations de réception',5000),txt(r.body.diagnosisSummary,'Diagnostic',5000),key,settings.vatRate,r.user!.sub]);const diagnosticId=String(x.insertId);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,request_key,changed_by)VALUES(?,'DIAGNOSTIC',?,NULL,'D02','RECEPTION_COMPLETED',?,?,?)",[agency,diagnosticId,txt(r.body.receptionObservations,'Observations de réception',5000),key,r.user!.sub]);return{id:diagnosticId,diagnosticNumber:number,duplicate:false}});
  if(!created.duplicate)emitDiagnosticChanged(agency,advisor,'workshop:diagnostic-created',{id:created.id,diagnosticNumber:created.diagnosticNumber,activeStep:'D02'});res.status(created.duplicate?200:201).json(created);
}));
workshopRouter.post('/service-receptions',serviceAccess('service.diagnostic.create'),asyncHandler(async(r,res)=>{
  if(r.body.interventionOwner==='LCA'){
    const vehicles=Array.isArray(r.body.vehicles)?r.body.vehicles:[];
    if(vehicles.length<2||vehicles.length>20)throw new HttpError(400,'La réception groupée exige de deux à vingt véhicules');
    const result=await createInternalLcaDiagnostics(r,vehicles,requestKey(r.body.requestKey),true);
    return res.status(result.duplicate?200:201).json(result);
  }
  if(r.body.interventionOwner!=null&&r.body.interventionOwner!=='CUSTOMER')throw new HttpError(400,'Propriétaire du véhicule invalide');
  const customer=idOf(r.body.customerId),agency=await serviceCustomerAgency(r,customer),advisor=idOf(r.body.advisorId??r.user!.sub),key=requestKey(r.body.requestKey);
  const vehicles=Array.isArray(r.body.vehicles)?r.body.vehicles:[];
  if(!key||vehicles.length<2||vehicles.length>20)throw new HttpError(400,'La réception groupée exige de deux à vingt véhicules et une clé de requête');
  const vehicleKeys=vehicles.map((item:any)=>item.externalVehicle?`VIN:${normalizeWorkshopVin(item.externalVehicle.vin)}`:`ID:${idOf(item.vehicleId)}`);
  if(new Set(vehicleKeys).size!==vehicleKeys.length)throw new HttpError(400,'Un véhicule ne peut apparaître qu’une fois dans la réception');
  const settings=await getEffectiveBusinessSettings(agency);
  const result=await withCurrentAgencyAuthorization(r,async(c,context)=>{
    assertFreshWorkshopPermissions(r,context.permissions);
    if(advisor!==context.userId&&context.permissions.get('service.order.assign_advisor')!=='AGENCY')throw new HttpError(403,'Périmètre d’affectation du conseiller SAV insuffisant');
    await assertAdvisorCandidate(c,advisor,agency);
    const [old]=await c.execute<RowDataPacket[]>('SELECT id,customer_id,advisor_id FROM service_reception_groups WHERE agency_id=? AND created_by=? AND client_request_key=? FOR UPDATE',[agency,r.user!.sub,key]);
    if(old[0]){
      if(String(old[0].customer_id)!==customer||String(old[0].advisor_id)!==advisor)throw new HttpError(409,'Cette clé appartient à une autre réception');
      const [existing]=await c.execute<RowDataPacket[]>('SELECT d.id,d.diagnostic_number,d.vehicle_id,v.vin FROM service_diagnostics d JOIN vehicles v ON v.id=d.vehicle_id WHERE d.reception_group_id=? ORDER BY d.reception_position FOR SHARE',[old[0].id]);
      if(existing.length!==vehicleKeys.length||existing.some((item,index)=>vehicleKeys[index]!==`VIN:${item.vin}`&&vehicleKeys[index]!==`ID:${item.vehicle_id}`))throw new HttpError(409,'La réception enregistrée ne correspond pas à ces véhicules');
      return{id:String(old[0].id),diagnostics:existing.map(item=>({id:String(item.id),diagnosticNumber:String(item.diagnostic_number),vehicleId:String(item.vehicle_id)})),duplicate:true};
    }
    const [group]=await c.execute<ResultSetHeader>('INSERT INTO service_reception_groups(agency_id,customer_id,advisor_id,client_request_key,created_by) VALUES(?,?,?,?,?)',[agency,customer,advisor,key,r.user!.sub]);
    const diagnostics:Array<{id:string;diagnosticNumber:string;vehicleId:string}>=[];
    for(let index=0;index<vehicles.length;index++){
      const raw=vehicles[index],mileage=Number(raw.mileage),complaint=txt(raw.complaint,'Motif',5000,true),observation=txt(raw.receptionObservations,'Observations de réception',5000);
      if(!Number.isInteger(mileage)||mileage<0)throw new HttpError(400,'Kilométrage invalide');
      let vehicleId:string;
      if(raw.externalVehicle){
        for(const permission of ['workshop.external_vehicle.create','workshop.vehicle.associations.create','workshop.vehicles.view'])if(context.permissions.get(permission)!=='AGENCY')throw new HttpError(403,`Permission de création de véhicule extérieur insuffisante : ${permission}`);
        const input=raw.externalVehicle,vin=normalizeWorkshopVin(input.vin),registration=normalizeWorkshopRegistration(input.registrationNumber);
        const brand=txt(input.brand,'Marque',120,true),model=txt(input.model,'Modèle',120,true),version=txt(input.version,'Version',150);
        if(!vin||!registration.display)throw new HttpError(400,'VIN et immatriculation obligatoires pour chaque véhicule extérieur');
        const [duplicate]=await c.execute<RowDataPacket[]>('SELECT id FROM vehicles WHERE vin=? FOR UPDATE',[vin]);
        if(duplicate[0])throw new HttpError(409,'Un véhicule portant ce VIN existe déjà');
        const [createdVehicle]=await c.execute<ResultSetHeader>("INSERT INTO vehicles(agency_id,commercial_origin,commercial_origin_source,is_commercial_stock,identity_brand,identity_model,identity_version,vehicle_type,vin,registration_number,mileage,status,created_by) VALUES(?,'EXTERNAL','WORKSHOP',FALSE,?,?,?,'used',?,?,?,'received',?)",[agency,brand,model,version,vin,registration.display,mileage,r.user!.sub]);
        vehicleId=String(createdVehicle.insertId);
        const relationType=String(input.relationType??'OWNER');
        if(!['OWNER','DRIVER','RESPONSIBLE'].includes(relationType))throw new HttpError(400,'Qualité de l’interlocuteur invalide');
        await c.execute("INSERT INTO customer_vehicles(customer_id,vehicle_id,agency_id,relation_type,source_type,valid_from,created_by) VALUES(?,?,?,?,'MANUAL',NOW(),?)",[customer,vehicleId,agency,relationType,r.user!.sub]);
        await writeAudit(c,r,{module:'workshop',entityType:'vehicle',entityId:vehicleId,action:'workshop.external_vehicle.created',newValues:{agency,vin},context:{mode:'EXPLICIT',agencyId:agency}});
      }else vehicleId=idOf(raw.vehicleId);
      const [rows]=await c.execute<RowDataPacket[]>("SELECT v.commercial_origin,v.vin,v.registration_number FROM vehicles v WHERE v.id=? AND v.agency_id=? AND EXISTS(SELECT 1 FROM customer_vehicles cv WHERE cv.vehicle_id=v.id AND cv.customer_id=? AND cv.agency_id=? AND cv.is_current=TRUE) FOR UPDATE",[vehicleId,agency,customer,agency]);
      const vehicle=rows[0];
      if(!vehicle)throw new HttpError(409,'Un véhicule n’est pas lié au client dans cette agence');
      await assertNoInternalLcaImmobilization(c,vehicleId);
      if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(String(vehicle.vin??'').trim().toUpperCase()))throw new HttpError(400,'La fiche véhicule doit contenir un VIN valide de 17 caractères, sans I, O ou Q');
      if(vehicle.commercial_origin==='EXTERNAL'&&!String(vehicle.registration_number??'').trim())throw new HttpError(400,'Immatriculation extérieure obligatoire');
      if(raw.expectedVehicleOrigin&&raw.expectedVehicleOrigin!==vehicle.commercial_origin)throw new HttpError(409,'Origine du véhicule différente du parcours choisi');
      const number=`DIA-${Date.now()}-${randomUUID().slice(0,8)}`;
      const [created]=await c.execute<ResultSetHeader>('INSERT INTO service_diagnostics(diagnostic_number,customer_id,vehicle_id,agency_id,advisor_id,vehicle_commercial_origin,mileage_in,complaint,reception_observations,vat_rate_snapshot,created_by,reception_group_id,reception_position) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',[number,customer,vehicleId,agency,advisor,vehicle.commercial_origin??'UNKNOWN',mileage,complaint,observation,settings.vatRate,r.user!.sub,group.insertId,index+1]);
      const diagnosticId=String(created.insertId);
      await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,request_key,changed_by) VALUES(?,'DIAGNOSTIC',?,NULL,'D02','RECEPTION_COMPLETED',?,?,?)",[agency,diagnosticId,observation,key,r.user!.sub]);
      diagnostics.push({id:diagnosticId,diagnosticNumber:number,vehicleId});
    }
    return{id:String(group.insertId),diagnostics,duplicate:false};
  });
  if(!result.duplicate)for(const diagnostic of result.diagnostics)emitDiagnosticChanged(agency,advisor,'workshop:diagnostic-created',{id:diagnostic.id,diagnosticNumber:diagnostic.diagnosticNumber,activeStep:'D02'});
  res.status(result.duplicate?200:201).json(result);
}));
function serviceReceptionScope(r:Request){
  const grant=r.rbac?.permissions.get(actionPermission.get(r)??'service.diagnostic.view');
  if(grant==='AGENCY')return{sql:'g.agency_id=?',params:[r.user!.agencyId]};
  if(grant==='OWN')return{sql:'g.agency_id=? AND g.advisor_id=?',params:[r.user!.agencyId,r.user!.sub]};
  throw new HttpError(403,'Périmètre de réception insuffisant');
}
async function lockServiceReception(r:Request,c:PoolConnection,id:string){
  const scope=serviceReceptionScope(r),[rows]=await c.execute<RowDataPacket[]>(`SELECT g.* FROM service_reception_groups g WHERE g.id=? AND ${scope.sql} FOR UPDATE`,[id,...scope.params]);
  if(!rows[0])throw new HttpError(404,'Réception groupée introuvable');
  return rows[0];
}
workshopRouter.get('/service-receptions/:id',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),scope=serviceReceptionScope(r),groups=await query<RowDataPacket[]>(`SELECT g.* FROM service_reception_groups g WHERE g.id=? AND ${scope.sql}`,[id,...scope.params]);
  if(!groups[0])throw new HttpError(404,'Réception groupée introuvable');
  const diagnostics=await query<RowDataPacket[]>(`SELECT d.id,d.diagnostic_number,d.status,d.active_step,d.repair_order_id,d.subtotal,d.tax_total,d.total,d.diagnosis_summary,v.vin,v.registration_number FROM service_diagnostics d JOIN vehicles v ON v.id=d.vehicle_id WHERE d.reception_group_id=? ORDER BY d.reception_position`,[id]);
  res.json({...groups[0],id,quoteValidity:quoteValidity(groups[0].quoted_at,{timeZone:(await getEffectiveBusinessSettings(String(groups[0].agency_id))).timezone}),diagnostics:diagnostics.map(d=>({...d,id:String(d.id),repair_order_id:d.repair_order_id==null?null:String(d.repair_order_id)}))});
}));
workshopRouter.post('/service-receptions/:id/issue',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),taxMode='TAXABLE';
  if(r.body.taxMode!=null&&r.body.taxMode!=='TAXABLE')throw new HttpError(400,'La TVA est obligatoire pour le devis de réparation SAV');
  const result=await workshopTransaction(r,async c=>{
    const group=await lockServiceReception(r,c,id);
    if(group.quotation_status!=='DRAFT')return{quotationNumber:String(group.quotation_number),marks:undefined,revision:Number(group.quotation_revision??1)};
    const [diagnostics]=await c.execute<RowDataPacket[]>('SELECT * FROM service_diagnostics WHERE reception_group_id=? ORDER BY reception_position FOR UPDATE',[id]);
    if(diagnostics.length<2||diagnostics.some(d=>d.status!=='FINALIZED'||d.active_step!=='D05'))throw new HttpError(409,'Tous les diagnostics et chiffrages doivent être finalisés');if(diagnostics.some(d=>!Number.isFinite(Number(d.vat_rate_snapshot))||Number(d.vat_rate_snapshot)<=0))throw new HttpError(409,'Taux de TVA du devis SAV non configuré');const[unpriced]=await c.execute<RowDataPacket[]>("SELECT item.id FROM service_diagnostic_items item JOIN service_diagnostics d ON d.id=item.diagnostic_id WHERE d.reception_group_id=? AND item.item_type='part' AND item.pricing_state<>'PRICED' LIMIT 1 FOR UPDATE",[id]);if(unpriced[0])throw new HttpError(409,'Le chiffrage des pièces doit être transmis par le Magasin avant émission du devis global');
    const marks=await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_ESTIMATE',agencyId:String(group.agency_id),actorId:r.user!.sub},c);
    const revision=Number(group.quotation_revision??1),number=`DEV-SAV-G${id}-R${revision}-${Date.now()}`;
    let subtotal=0,taxTotal=0,total=0;
    for(const diagnostic of diagnostics){
      const [items]=await c.execute<RowDataPacket[]>('SELECT id,line_total FROM service_diagnostic_items WHERE diagnostic_id=? ORDER BY id FOR UPDATE',[diagnostic.id]);
      if(!items.length)throw new HttpError(409,'Le chiffrage d’un véhicule est vide');
      const lineSubtotal=money(items.reduce((sum,item)=>sum+Number(item.line_total),0));
      const deduction=diagnostic.pricing_mode==='PAID'&&Boolean(diagnostic.diagnostic_fee_deductible)?Math.min(Number(diagnostic.diagnostic_fee_ht),lineSubtotal):0;
      const rate=Number(diagnostic.vat_rate_snapshot),lineTax=money(Math.max(0,lineSubtotal-deduction)*rate/100),lineTotal=money(Math.max(0,lineSubtotal-deduction)+lineTax);
      await c.execute('UPDATE service_diagnostic_items SET tax_rate=? WHERE diagnostic_id=?',[rate,diagnostic.id]);
      await c.execute("UPDATE service_diagnostics SET status='QUOTED',active_step='CLOSED',tax_mode=?,tax_justification=NULL,quotation_number=NULL,subtotal=?,quoted_diagnostic_deduction_ht=?,tax_total=?,total=?,quoted_at=UTC_TIMESTAMP(),workflow_version=workflow_version+1 WHERE id=?",[taxMode,lineSubtotal,deduction,lineTax,lineTotal,diagnostic.id]);
      await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'D05','CLOSED','QUOTE_ISSUED',?,?)",[group.agency_id,diagnostic.id,number,r.user!.sub]);
      subtotal=money(subtotal+lineSubtotal);taxTotal=money(taxTotal+lineTax);total=money(total+lineTotal);
    }
    await c.execute("UPDATE service_reception_groups SET quotation_number=?,quotation_status='QUOTED',tax_mode=?,tax_justification=NULL,subtotal=?,tax_total=?,total=?,quoted_at=UTC_TIMESTAMP() WHERE id=?",[number,taxMode,subtotal,taxTotal,total,id]);
    return{quotationNumber:number,marks,revision};
  });
  await requireBusinessArchive(serviceReceptionQuoteSource(id,result.revision),()=>archiveServiceReceptionQuote(id,r.user!.sub,result.marks,result.revision));
  res.json({id,quotationNumber:result.quotationNumber});
}));
workshopRouter.post('/service-receptions/:id/quote/revise',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),reason=txt(r.body.reason,'Motif de révision',5000,true)!;
  const scope=serviceReceptionScope(r),[visible]=await query<RowDataPacket[]>(`SELECT g.quotation_revision,g.quotation_status FROM service_reception_groups g WHERE g.id=? AND ${scope.sql}`,[id,...scope.params]);
  if(!visible)throw new HttpError(404,'Réception groupée introuvable');
  if(!['QUOTED','REFUSED'].includes(visible.quotation_status))throw new HttpError(409,'Seul un devis global émis sans OR peut être révisé');
  if(!await historicalBusinessPdf(serviceReceptionQuoteSource(id,Number(visible.quotation_revision))))throw new HttpError(409,'Archive du devis global précédent absente');
  const revision=await workshopTransaction(r,async c=>{
    const group=await lockServiceReception(r,c,id);
    if(!['QUOTED','REFUSED'].includes(group.quotation_status)||Number(group.quotation_revision)!==Number(visible.quotation_revision))throw new HttpError(409,'État du devis global modifié avant la révision');
    const [diagnostics]=await c.execute<RowDataPacket[]>('SELECT id,status,repair_order_id FROM service_diagnostics WHERE reception_group_id=? ORDER BY reception_position FOR UPDATE',[id]);
    if(diagnostics.length<2||diagnostics.some(d=>!['QUOTED','REFUSED'].includes(d.status)||d.repair_order_id))throw new HttpError(409,'Un diagnostic du devis global a changé ou possède déjà un OR');
    await c.execute("UPDATE service_reception_groups SET quotation_status='DRAFT',quotation_number=NULL,quotation_revision=quotation_revision+1,quoted_at=NULL,subtotal=NULL,tax_total=NULL,total=NULL,tax_mode=NULL,tax_justification=NULL WHERE id=?",[id]);
    await c.execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D04',quotation_number=NULL,quoted_at=NULL,refused_at=NULL,workflow_version=workflow_version+1 WHERE reception_group_id=?",[id]);
    for(const diagnostic of diagnostics)await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'CLOSED','D04','QUOTE_REVISION_OPENED',?,?)",[group.agency_id,diagnostic.id,JSON.stringify({revision:Number(group.quotation_revision)+1,reason}),r.user!.sub]);
    return Number(group.quotation_revision)+1;
  });
  res.json({id,revision,status:'DRAFT'});
}));
workshopRouter.get('/service-receptions/:id/quote/revisions/:revision/pdf',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),revision=Number(r.params.revision),scope=serviceReceptionScope(r);
  if(!Number.isInteger(revision)||revision<1)throw new HttpError(400,'Révision invalide');
  const [group]=await query<RowDataPacket[]>(`SELECT g.quotation_revision FROM service_reception_groups g WHERE g.id=? AND ${scope.sql}`,[id,...scope.params]);
  if(!group||revision>Number(group.quotation_revision))throw new HttpError(404,'Révision du devis global introuvable');
  const pdf=await historicalBusinessPdf(serviceReceptionQuoteSource(id,revision));
  if(!pdf)throw new HttpError(404,'Archive de cette révision introuvable');
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="devis-sav-global-revision-${revision}.pdf"`);res.send(pdf);
}));
workshopRouter.get('/service-receptions/:id/document',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),scope=serviceReceptionScope(r),groups=await query<RowDataPacket[]>(`SELECT g.quotation_number,g.quotation_status,g.quotation_revision FROM service_reception_groups g WHERE g.id=? AND ${scope.sql}`,[id,...scope.params]);
  if(!groups[0])throw new HttpError(404,'Réception groupée introuvable');
  if(groups[0].quotation_status==='DRAFT')throw new HttpError(409,'Le devis global n’est pas émis');
  const pdf=await historicalBusinessPdf(serviceReceptionQuoteSource(id,Number(groups[0].quotation_revision)));
  if(!pdf)throw new HttpError(503,'Archive du devis global en attente. Réessayez l’émission.');
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="devis-sav-global-${groups[0].quotation_number}.pdf"`);res.send(pdf);
}));
workshopRouter.post('/service-receptions/:id/accept',serviceAccess('service.diagnostic.decide'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id);
  const scope=serviceReceptionScope(r),[visible]=await query<RowDataPacket[]>(`SELECT g.id FROM service_reception_groups g WHERE g.id=? AND ${scope.sql}`,[id,...scope.params]);
  if(!visible)throw new HttpError(404,'Réception groupée introuvable');
  const [current]=await query<RowDataPacket[]>(`SELECT g.quotation_revision FROM service_reception_groups g WHERE g.id=? AND ${scope.sql}`,[id,...scope.params]);
  if(!current)throw new HttpError(404,'Réception groupée introuvable');
  if(!await historicalBusinessPdf(serviceReceptionQuoteSource(id,Number(current.quotation_revision))))throw new HttpError(409,'Archive du devis global absente');
  const result=await workshopTransactionRetry(r,async c=>{
    const group=await lockServiceReception(r,c,id);
    if(!['QUOTED','ACCEPTED'].includes(group.quotation_status)||Number(group.quotation_revision)!==Number(current.quotation_revision))throw new HttpError(409,'Seul le devis global courant archivé peut être accepté');
    const [diagnostics]=await c.execute<RowDataPacket[]>('SELECT * FROM service_diagnostics WHERE reception_group_id=? ORDER BY reception_position FOR UPDATE',[id]);
    if(diagnostics.length<2)throw new HttpError(409,'Réception groupée incomplète');
    if(group.quotation_status==='ACCEPTED'){
      if(diagnostics.some(d=>!d.repair_order_id))throw new HttpError(409,'Acceptation globale incohérente');
      return{orders:diagnostics.map(d=>({diagnosticId:String(d.id),id:String(d.repair_order_id),requestId:null as string|null})),duplicate:true};
    }
    if(diagnostics.some(d=>d.status!=='QUOTED'||d.repair_order_id))throw new HttpError(409,'Un diagnostic du devis global a changé');
    if(quoteValidity(group.quoted_at,{timeZone:(await getEffectiveBusinessSettings(String(group.agency_id))).timezone}).isExpired)throw new HttpError(409,EXPIRED_QUOTE_MESSAGE);
    const orders=[];
    for(const diagnostic of diagnostics){
      const created=await createAcceptedDiagnosticOrder(r,c,diagnostic,String(diagnostic.id),String(group.quotation_number));
      orders.push({diagnosticId:String(diagnostic.id),id:created.id,requestId:created.requestId});
    }
    await c.execute("UPDATE service_reception_groups SET quotation_status='ACCEPTED',accepted_at=NOW(),accepted_by=? WHERE id=?",[r.user!.sub,id]);
    return{orders,duplicate:false};
  });
  if(!result.duplicate)for(const order of result.orders){void emitScopedRepairOrder(String(r.user!.agencyId),'workshop:repair-order-created',{id:order.id,diagnosticId:order.diagnosticId,agencyId:String(r.user!.agencyId)});if(order.requestId)emitToAgency(String(r.user!.agencyId),'parts:internal-request-created',{repairOrderId:order.id,requestId:order.requestId,agencyId:String(r.user!.agencyId)})}
  res.status(result.duplicate?200:201).json({id,repairOrders:result.orders,duplicate:result.duplicate});
}));
workshopRouter.post('/service-receptions/:id/refuse',serviceAccess('service.diagnostic.decide'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),reason=txt(r.body.reason,'Motif du refus',5000,true)!;
  await workshopTransaction(r,async c=>{
    const group=await lockServiceReception(r,c,id);
    if(group.quotation_status==='REFUSED')return;
    if(group.quotation_status!=='QUOTED')throw new HttpError(409,'Seul un devis global émis sans OR peut être refusé');
    const [diagnostics]=await c.execute<RowDataPacket[]>('SELECT id,status,repair_order_id FROM service_diagnostics WHERE reception_group_id=? FOR UPDATE',[id]);
    if(diagnostics.length<2||diagnostics.some(d=>d.status!=='QUOTED'||d.repair_order_id))throw new HttpError(409,'Un diagnostic du devis global a changé');
    await c.execute("UPDATE service_reception_groups SET quotation_status='REFUSED' WHERE id=?",[id]);
    await c.execute("UPDATE service_diagnostics SET status='REFUSED',refused_at=NOW(),workflow_version=workflow_version+1 WHERE reception_group_id=?",[id]);
    for(const diagnostic of diagnostics)await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'CLOSED','CLOSED','QUOTE_REFUSED',?,?)",[group.agency_id,diagnostic.id,reason,r.user!.sub]);
  });
  res.json({id,status:'REFUSED'});
}));
workshopRouter.post('/service-diagnostics/:id/recommendations',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),kind=String(r.body.kind??''),quantity=kind==='NOTE'?null:r.body.quantity==null?null:Number(r.body.quantity);
  if(kind==='NOTE'&&r.body.quantity!=null)throw new HttpError(400,'Une note ne doit pas porter de quantité');
  if(!['LABOR','PART','NOTE'].includes(kind))throw new HttpError(400,'Nature de préconisation invalide');if(kind!=='NOTE'&&(quantity==null||!Number.isFinite(quantity)||quantity<=0))throw new HttpError(400,'La quantité ou la durée estimée doit être strictement positive');if(kind==='PART'&&!Number.isInteger(quantity))throw new HttpError(400,'La quantité de pièces doit être un entier strictement positif');
  await workshopTransaction(r,async c=>{
    const d=await lockDiagnostic(r,c,diagnosticId);if(d.active_step!=='D03'||d.status!=='IN_PROGRESS')throw new HttpError(409,'Les préconisations sont modifiables uniquement pendant D03');if(!String(d.controls_performed??'').trim()||!String(d.diagnostic_results??'').trim()||!String(d.diagnosis_summary??'').trim())throw new HttpError(409,'Enregistrez d’abord le compte rendu technique avant les préconisations');
    let partId:null|string=null,laborRateId:null|string=null,description:string;
    if(kind==='PART'){
      partId=idOf(r.body.partId);const[parts]=await c.execute<RowDataPacket[]>("SELECT name FROM parts WHERE id=? AND is_active=TRUE",[partId]);if(!parts[0])throw new HttpError(400,'Pièce inactive ou introuvable');description=String(parts[0].name);
    }else if(kind==='LABOR'){
      const rate=await resolveEffectiveLaborRateSelection(String(d.agency_id),r.body,c);laborRateId=rate.id;description=txt(r.body.description,'Prestation',500,true)!;
    }else description=txt(r.body.description,'Préconisation libre',500,true)!;
    await c.execute('INSERT INTO service_diagnostic_recommendations(diagnostic_id,kind,part_id,labor_rate_id,description,quantity) VALUES(?,?,?,?,?,?)',[diagnosticId,kind,partId,laborRateId,description,quantity]);
    await c.execute('UPDATE service_diagnostics SET workflow_version=workflow_version+1 WHERE id=?',[diagnosticId]);
  });
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'recommendations'});res.status(201).json({success:true});
}));
workshopRouter.delete('/service-diagnostics/:id/recommendations/:recommendationId',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),recommendationId=idOf(r.params.recommendationId);
  await workshopTransaction(r,async c=>{const d=await lockDiagnostic(r,c,diagnosticId);if(d.active_step!=='D03'||d.status!=='IN_PROGRESS')throw new HttpError(409,'Les préconisations sont verrouillées');const[rows]=await c.execute<RowDataPacket[]>('SELECT id FROM service_diagnostic_recommendations WHERE id=? AND diagnostic_id=? FOR UPDATE',[recommendationId,diagnosticId]);if(!rows[0])throw new HttpError(404,'Préconisation introuvable');await c.execute('DELETE FROM service_diagnostic_recommendations WHERE id=?',[recommendationId]);await c.execute('UPDATE service_diagnostics SET workflow_version=workflow_version+1 WHERE id=?',[diagnosticId])});
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'recommendations'});res.json({success:true});
}));
workshopRouter.patch('/service-diagnostics/:id',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{const diagnosticId=idOf(r.params.id);if(r.body.status!=null)throw new HttpError(409,'Utilisez l’action de transition correspondant à la carte active');const causeStatus=r.body.causeStatus;if(causeStatus!=null&&!['CONFIRMED','SUSPECTED','UNDETERMINED'].includes(String(causeStatus)))throw new HttpError(400,'Statut de cause invalide');await workshopTransaction(r,async c=>{const diagnostic=await lockDiagnostic(r,c,diagnosticId);if(diagnostic.active_step!=='D03'||diagnostic.status!=='IN_PROGRESS')throw new HttpError(409,'La saisie technique n’est modifiable que pendant D03');if(r.body.workflowVersion!=null&&Number(r.body.workflowVersion)!==Number(diagnostic.workflow_version))throw new HttpError(409,'Le diagnostic a été modifié par un autre utilisateur. Rechargez le dossier.');technicalReport(r.body,diagnostic);await c.execute('UPDATE service_diagnostics SET diagnosis_summary=COALESCE(?,diagnosis_summary),controls_performed=COALESCE(?,controls_performed),anomalies_found=COALESCE(?,anomalies_found),diagnostic_results=COALESCE(?,diagnostic_results),recommendations=COALESCE(?,recommendations),cause_status=COALESCE(?,cause_status),cause_details=COALESCE(?,cause_details),technical_observations=COALESCE(?,technical_observations),workflow_version=workflow_version+1 WHERE id=?',[txt(r.body.diagnosisSummary,'Diagnostic',5000),txt(r.body.controlsPerformed,'Contrôles',5000),txt(r.body.anomaliesFound,'Anomalies',5000),txt(r.body.diagnosticResults,'Résultats',5000),txt(r.body.recommendations,'Recommandations',5000),causeStatus??null,txt(r.body.causeDetails,'Cause',5000),txt(r.body.technicalObservations,'Observations techniques',5000),diagnosticId])});void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'technical-data'});res.json({id:diagnosticId,status:'IN_PROGRESS',activeStep:'D03'})}));
const refreshDiagnosticEstimate = async (c:PoolConnection, diagnosticId:string) => {
  await c.execute(`UPDATE service_diagnostics d SET subtotal=(SELECT COALESCE(SUM(line_total),0) FROM service_diagnostic_items WHERE diagnostic_id=d.id),tax_total=(SELECT COALESCE(SUM(line_total*tax_rate/100),0) FROM service_diagnostic_items WHERE diagnostic_id=d.id) WHERE d.id=?`,[diagnosticId]);
  await c.execute('UPDATE service_diagnostics SET total=subtotal+tax_total,workflow_version=workflow_version+1 WHERE id=?',[diagnosticId]);
};
const supersedeSavPricingRequest=async(c:PoolConnection,diagnosticId:string)=>{
  await c.execute("UPDATE sav_pricing_requests SET status='SUPERSEDED' WHERE diagnostic_id=? AND status IN ('PENDING','IN_PROGRESS')",[diagnosticId]);
  await c.execute("UPDATE service_diagnostic_items SET pricing_state='PENDING' WHERE diagnostic_id=? AND pricing_state='REQUESTED'",[diagnosticId]);
};
workshopRouter.get('/service-diagnostics/:id/labor-rates',serviceAccess('service.diagnostic.view'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),access=diagnosticScope(r),[d]=await query<RowDataPacket[]>(`SELECT d.agency_id FROM service_diagnostics d WHERE d.id=? AND ${access.sql}`,[diagnosticId,...access.params]);
  if(!d)throw new HttpError(404,'Diagnostic introuvable');
  const settings=await getEffectiveBusinessSettings(String(d.agency_id));
  res.json({rates:await effectiveLaborRates(String(d.agency_id)),allowFlatLabor:settings.allowFlatLabor});
}));
workshopRouter.post('/service-diagnostics/:id/items',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),type=String(r.body.itemType??''),quantity=Number(r.body.quantity);
  if(!['labor','part'].includes(type)||!Number.isFinite(quantity)||quantity<=0||type==='part'&&!Number.isInteger(quantity))throw new HttpError(400,'Quantité de chiffrage invalide');
  await workshopTransaction(r,async c=>{
    const d=await lockDiagnostic(r,c,diagnosticId);
    if(d.status!=='FINALIZED'||d.active_step!=='D04')throw new HttpError(409,'Le chiffrage est modifiable uniquement pendant D04');
    const recommendationId=r.body.recommendationId==null?null:idOf(r.body.recommendationId);
    if(recommendationId){const[linked]=await c.execute<RowDataPacket[]>('SELECT kind,part_id,labor_rate_id FROM service_diagnostic_recommendations WHERE id=? AND diagnostic_id=? FOR UPDATE',[recommendationId,diagnosticId]);const rec=linked[0];if(!rec||rec.kind!==(type==='part'?'PART':'LABOR')||String(rec.part_id??'')!==String(r.body.partId??'')||type==='labor'&&String(rec.labor_rate_id??'')!==String(r.body.laborRateId??''))throw new HttpError(409,'Préconisation incompatible avec cette ligne');const[duplicate]=await c.execute<RowDataPacket[]>('SELECT id FROM service_diagnostic_items WHERE diagnostic_id=? AND recommendation_id=? FOR UPDATE',[diagnosticId,recommendationId]);if(duplicate[0])throw new HttpError(409,'Cette préconisation est déjà chiffrée');}
    let partId:null|string=null,laborRateId:null|string=null,rateCode:null|string=null,rateLabel:null|string=null,description:string,unitPrice:number;
    if(type==='part'){
      if(r.body.unitPrice!=null||r.body.discount!=null||r.body.discountPercent!=null)throw new HttpError(403,'Le prix et la remise des pièces sont réservés au Magasin');
      await supersedeSavPricingRequest(c,diagnosticId);
      partId=idOf(r.body.partId);
      const[parts]=await c.execute<RowDataPacket[]>("SELECT name FROM parts WHERE id=? AND is_active=TRUE",[partId]);
      if(!parts[0])throw new HttpError(400,'Pièce inactive ou introuvable');
      description=String(parts[0].name);unitPrice=0;
    }else{
      const rate=await resolveEffectiveLaborRateSelection(String(d.agency_id),r.body,c);
      laborRateId=rate.id;rateCode=rate.code;rateLabel=rate.label;
      description=txt(r.body.description,'Description',500,true)!;
      unitPrice=r.body.unitPrice==null?rate.hourlyRate:Number(r.body.unitPrice);
      if(!Number.isFinite(unitPrice)||unitPrice<0)throw new HttpError(400,'Prix unitaire invalide');
      if(unitPrice!==rate.hourlyRate){await assertPermission(r,'service.labor.override');if(!await permissionCoversAgency(r,'service.labor.override',String(d.agency_id)))throw new HttpError(403,'Périmètre de dérogation tarifaire insuffisant');const reason=txt(r.body.overrideReason,'Motif de dérogation',1000,true);await writeAudit(c,r,{module:'workshop',entityType:'service_diagnostic',entityId:diagnosticId,action:'workshop.labor_rate.overridden',oldValues:{laborRateId,configuredRate:rate.hourlyRate},newValues:{unitPrice,reason}})}
    }
    if(!Number.isFinite(unitPrice)||unitPrice<0)throw new HttpError(400,'Prix unitaire invalide');
    const discount=type==='part'?0:calculateCommercialDiscount(quantity*unitPrice,r.body.discount,r.body.discountPercent),line=quantity*unitPrice-discount;
    if(!Number.isFinite(discount)||discount<0||discount>quantity*unitPrice)throw new HttpError(400,'Remise de chiffrage invalide');
    const rate=d.tax_mode==='TAXABLE'?Number(d.vat_rate_snapshot):0;
    await c.execute('INSERT INTO service_diagnostic_items(diagnostic_id,item_type,part_id,labor_rate_id,recommendation_id,rate_code_snapshot,rate_label_snapshot,description,quantity,unit_price,discount,tax_rate,line_total,pricing_state) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[diagnosticId,type,partId,laborRateId,recommendationId,rateCode,rateLabel,description,quantity,unitPrice,discount,rate,line,type==='part'?'PENDING':'PRICED']);
    await refreshDiagnosticEstimate(c,diagnosticId);
  });
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'estimate'});res.status(201).json({success:true});
}));
workshopRouter.post('/service-diagnostics/:id/recommendations/:recommendationId/quote',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),recommendationId=idOf(r.params.recommendationId);
  await workshopTransaction(r,async c=>{
    const d=await lockDiagnostic(r,c,diagnosticId);if(d.status!=='FINALIZED'||d.active_step!=='D04')throw new HttpError(409,'Le chiffrage est verrouillé');
    const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM service_diagnostic_recommendations WHERE id=? AND diagnostic_id=? FOR UPDATE',[recommendationId,diagnosticId]),rec=rows[0];
    if(!rec||rec.kind==='NOTE')throw new HttpError(409,'Une note technique ne crée pas de ligne de chiffrage');
    const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM service_diagnostic_items WHERE diagnostic_id=? AND recommendation_id=? FOR UPDATE',[diagnosticId,recommendationId]);if(existing[0])return;
    let type:'labor'|'part',partId:null|string=null,laborRateId:null|string=null,rateCode:null|string=null,rateLabel:null|string=null,description:string,price:number;
    if(rec.kind==='PART'){
      await supersedeSavPricingRequest(c,diagnosticId);
      type='part';partId=String(rec.part_id);const[parts]=await c.execute<RowDataPacket[]>("SELECT name FROM parts WHERE id=? AND is_active=TRUE",[partId]);if(!parts[0])throw new HttpError(409,'La pièce préconisée est inactive ou introuvable');description=String(parts[0].name);price=0;
    }else{
      type='labor';const rate=await resolveEffectiveLaborRateSelection(String(d.agency_id),{laborRateId:rec.labor_rate_id},c);laborRateId=rate.id;rateCode=rate.code;rateLabel=rate.label;description=String(rec.description);price=rate.hourlyRate;
    }
    const quantity=Number(rec.quantity??1),taxRate=d.tax_mode==='TAXABLE'?Number(d.vat_rate_snapshot):0;
    await c.execute('INSERT INTO service_diagnostic_items(diagnostic_id,item_type,part_id,labor_rate_id,recommendation_id,rate_code_snapshot,rate_label_snapshot,description,quantity,unit_price,discount,tax_rate,line_total,pricing_state) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[diagnosticId,type,partId,laborRateId,recommendationId,rateCode,rateLabel,description,quantity,price,0,taxRate,quantity*price,type==='part'?'PENDING':'PRICED']);
    await refreshDiagnosticEstimate(c,diagnosticId);
  });
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'estimate'});res.json({success:true});
}));
workshopRouter.delete('/service-diagnostics/:id/items/:itemId',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),itemId=idOf(r.params.itemId);
  await workshopTransaction(r,async c=>{const d=await lockDiagnostic(r,c,diagnosticId);if(d.status!=='FINALIZED'||d.active_step!=='D04')throw new HttpError(409,'Le chiffrage est verrouillé');const[rows]=await c.execute<RowDataPacket[]>('SELECT id,item_type FROM service_diagnostic_items WHERE id=? AND diagnostic_id=? FOR UPDATE',[itemId,diagnosticId]);if(!rows[0])throw new HttpError(404,'Ligne de chiffrage introuvable');if(rows[0].item_type==='part')await supersedeSavPricingRequest(c,diagnosticId);await c.execute('DELETE FROM service_diagnostic_items WHERE id=?',[itemId]);await refreshDiagnosticEstimate(c,diagnosticId)});
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'estimate'});res.json({success:true});
}));
workshopRouter.patch('/service-diagnostics/:id/items/:itemId',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),itemId=idOf(r.params.itemId),quantity=Number(r.body.quantity),unitPrice=Number(r.body.unitPrice);
  if(!Number.isFinite(quantity)||quantity<=0)throw new HttpError(400,'Quantité invalide');
  await workshopTransaction(r,async c=>{
    const d=await lockDiagnostic(r,c,diagnosticId);if(d.status!=='FINALIZED'||d.active_step!=='D04')throw new HttpError(409,'Le chiffrage est verrouillé');
    const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM service_diagnostic_items WHERE id=? AND diagnostic_id=? FOR UPDATE',[itemId,diagnosticId]),item=rows[0];if(!item)throw new HttpError(404,'Ligne de chiffrage introuvable');
    if(item.item_type==='part'&&!Number.isInteger(quantity))throw new HttpError(400,'La quantité de pièces doit être entière');
    if(item.item_type==='part'){
      if(r.body.unitPrice!=null||r.body.discount!=null||r.body.discountPercent!=null)throw new HttpError(403,'Le prix et la remise des pièces sont réservés au Magasin');
      if(quantity!==Number(item.quantity)){
        await c.execute("UPDATE service_diagnostic_items SET quantity=?,unit_price=0,discount=0,line_total=0,pricing_state='STALE',priced_by=NULL,priced_at=NULL WHERE id=?",[quantity,itemId]);
        await supersedeSavPricingRequest(c,diagnosticId);
        await refreshDiagnosticEstimate(c,diagnosticId);
      }
      return;
    }
    if(!Number.isFinite(unitPrice)||unitPrice<0)throw new HttpError(400,'Prix unitaire invalide');
    if(item.item_type==='labor'){const configured=item.labor_rate_id?(await resolveEffectiveLaborRateSelection(String(d.agency_id),{laborRateId:item.labor_rate_id},c)).hourlyRate:Number(item.unit_price);if(unitPrice!==configured){await assertPermission(r,'service.labor.override');if(!await permissionCoversAgency(r,'service.labor.override',String(d.agency_id)))throw new HttpError(403,'Périmètre de dérogation tarifaire insuffisant');const reason=txt(r.body.overrideReason,'Motif de dérogation',1000,true);await writeAudit(c,r,{module:'workshop',entityType:'service_diagnostic',entityId:diagnosticId,action:'workshop.labor_rate.overridden',oldValues:{itemId,unitPrice:Number(item.unit_price)},newValues:{unitPrice,reason}})}}
    const discount=calculateCommercialDiscount(quantity*unitPrice,r.body.discount,r.body.discountPercent);if(!Number.isFinite(discount)||discount<0||discount>quantity*unitPrice)throw new HttpError(400,'Remise invalide');
    await c.execute('UPDATE service_diagnostic_items SET quantity=?,unit_price=?,discount=?,line_total=? WHERE id=?',[quantity,unitPrice,discount,quantity*unitPrice-discount,itemId]);await refreshDiagnosticEstimate(c,diagnosticId);
  });
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,section:'estimate'});res.json({success:true});
}));
workshopRouter.post('/service-diagnostics/:id/store-pricing/send',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id),result=await workshopTransaction(r,async c=>{
    const diagnostic=await lockDiagnostic(r,c,diagnosticId);
    if(diagnostic.status!=='FINALIZED'||diagnostic.active_step!=='D04')throw new HttpError(409,'La demande de chiffrage est réservée au devis brouillon');
    const[active]=await c.execute<RowDataPacket[]>("SELECT id,request_number FROM sav_pricing_requests WHERE diagnostic_id=? AND status IN ('PENDING','IN_PROGRESS') ORDER BY revision DESC LIMIT 1 FOR UPDATE",[diagnosticId]);
    if(active[0])return{id:String(active[0].id),number:String(active[0].request_number),agencyId:String(diagnostic.agency_id),duplicate:true};
    const[items]=await c.execute<RowDataPacket[]>("SELECT id,part_id,quantity FROM service_diagnostic_items WHERE diagnostic_id=? AND item_type='part' AND pricing_state IN ('PENDING','STALE') FOR UPDATE",[diagnosticId]);
    if(!items.length)throw new HttpError(409,'Aucune pièce ne nécessite un chiffrage Magasin');
    const[latest]=await c.execute<RowDataPacket[]>('SELECT revision FROM sav_pricing_requests WHERE diagnostic_id=? ORDER BY revision DESC LIMIT 1 FOR UPDATE',[diagnosticId]);
    const revision=Number(latest[0]?.revision??0)+1,number=`CM-${diagnostic.diagnostic_number}-R${revision}`;
    const [created]=await c.execute<ResultSetHeader>('INSERT INTO sav_pricing_requests(diagnostic_id,agency_id,revision,request_number,technical_note,created_by) VALUES(?,?,?,?,?,?)',[diagnosticId,diagnostic.agency_id,revision,number,txt(r.body.technicalNote,'Observation technique',5000),r.user!.sub]);
    for(const item of items)await c.execute('INSERT INTO sav_pricing_request_items(request_id,diagnostic_item_id,part_id,quantity) VALUES(?,?,?,?)',[created.insertId,item.id,item.part_id,item.quantity]);
    await c.execute("UPDATE service_diagnostic_items SET pricing_state='REQUESTED' WHERE diagnostic_id=? AND item_type='part' AND pricing_state IN ('PENDING','STALE')",[diagnosticId]);
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'D04','D04','STORE_PRICING_REQUESTED',?,?)",[diagnostic.agency_id,diagnosticId,number,r.user!.sub]);
    return{id:String(created.insertId),number,agencyId:String(diagnostic.agency_id),duplicate:false};
  });
  await createPermissionNotifications({agencyId:result.agencyId,permissions:['parts.sav_pricing.view','parts.sav_pricing.price'],subject:'Nouvelle demande de chiffrage SAV',message:`La demande ${result.number} attend le prix des pièces.`,eventType:'parts.sav_pricing.requested',referenceType:'service_diagnostic',referenceId:diagnosticId,priority:'normal',eventKey:`sav-pricing-request:${result.id}`,actorType:'human',actorUserId:r.user!.sub});if(!result.duplicate)emitToAgency(result.agencyId,'parts:sav-pricing-requested',{id:result.id,diagnosticId});
  res.status(result.duplicate?200:201).json(result);
}));
workshopRouter.get('/sav-pricing-requests',requirePermission('parts.sav_pricing.view'),asyncHandler(async(r,res)=>{
  const agencyId=String(r.user!.agencyId??'');if(!await permissionCoversAgency(r,'parts.sav_pricing.view',agencyId))throw new HttpError(403,'Périmètre Magasin insuffisant');
  const requested=pageRequest(r.query),search=String(r.query.search??'').trim().slice(0,100),status=String(r.query.status??'');
  if(status&&!['PENDING','IN_PROGRESS','RETURNED','SUPERSEDED'].includes(status))throw new HttpError(400,'Filtre de chiffrage invalide');
  const where=['q.agency_id=?'],params:unknown[]=[agencyId];
  if(status){where.push('q.status=?');params.push(status)}
  if(search){where.push('(q.request_number LIKE ? OR d.diagnostic_number LIKE ? OR v.registration_number LIKE ?)');params.push(...Array(3).fill(`%${search}%`))}
  const from=`FROM sav_pricing_requests q JOIN service_diagnostics d ON d.id=q.diagnostic_id JOIN vehicles v ON v.id=d.vehicle_id WHERE ${where.join(' AND ')}`;
  const[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,params),meta=pageMeta(count?.total,requested);
  const rows=await query<RowDataPacket[]>(`SELECT q.id,q.request_number,q.status,q.created_at,q.diagnostic_id,d.diagnostic_number,v.vin,v.registration_number,CONCAT_WS(' ',v.identity_brand,v.identity_model) vehicle_name,(SELECT COUNT(*) FROM sav_pricing_request_items ri WHERE ri.request_id=q.id) part_count ${from} ORDER BY q.created_at DESC,q.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
  res.json(paged(rows.map(row=>({...row,id:String(row.id),diagnostic_id:String(row.diagnostic_id)})),count?.total,meta));
}));
workshopRouter.get('/sav-pricing-requests/:id',requirePermission('parts.sav_pricing.view'),asyncHandler(async(r,res)=>{
  const agencyId=String(r.user!.agencyId??'');if(!await permissionCoversAgency(r,'parts.sav_pricing.view',agencyId))throw new HttpError(403,'Périmètre Magasin insuffisant');
  const requestId=idOf(r.params.id),[request]=await query<RowDataPacket[]>(`SELECT q.*,d.diagnostic_number,d.complaint,d.diagnosis_summary,d.tax_mode,d.vat_rate_snapshot,v.vin,v.registration_number,CONCAT_WS(' ',v.identity_brand,v.identity_model) vehicle_name FROM sav_pricing_requests q JOIN service_diagnostics d ON d.id=q.diagnostic_id JOIN vehicles v ON v.id=d.vehicle_id WHERE q.id=? AND q.agency_id=?`,[requestId,agencyId]);
  if(!request)throw new HttpError(404,'Demande de chiffrage introuvable');
  const items=await query<RowDataPacket[]>(`SELECT ri.id,ri.diagnostic_item_id,ri.part_id,ri.quantity,ri.unit_price_ht,ri.tax_rate,ri.availability_note,ri.lead_time_note,ri.observation,p.reference,p.name,p.sale_price,
    (SELECT COALESCE(SUM(st.current_stock-st.reserved_stock),0) FROM part_stocks st JOIN locations l ON l.id=st.location_id AND l.type='warehouse' AND l.is_active=TRUE WHERE st.part_id=ri.part_id AND st.agency_id=?) available_stock
    FROM sav_pricing_request_items ri JOIN parts p ON p.id=ri.part_id WHERE ri.request_id=? ORDER BY ri.id`,[agencyId,requestId]);
  res.json({...request,id:String(request.id),diagnostic_id:String(request.diagnostic_id),items:items.map(item=>({...item,id:String(item.id),part_id:String(item.part_id),diagnostic_item_id:item.diagnostic_item_id==null?null:String(item.diagnostic_item_id)}))});
}));
workshopRouter.patch('/sav-pricing-requests/:id/items/:itemId',requirePermission('parts.sav_pricing.price'),asyncHandler(async(r,res)=>{
  const requestId=idOf(r.params.id),itemId=idOf(r.params.itemId),unitPrice=Number(r.body.unitPriceHT);
  if(!Number.isFinite(unitPrice)||unitPrice<0)throw new HttpError(400,'Prix unitaire HT invalide');
  const availability=txt(r.body.availabilityNote,'Disponibilité',500),lead=txt(r.body.leadTimeNote,'Délai d’approvisionnement',500),observation=txt(r.body.observation,'Observation',1000);
  await withCurrentAgencyAuthorization(r,async(c,context)=>{
    if(!context.permissions.has('parts.sav_pricing.price')||!await permissionCoversAgency(r,'parts.sav_pricing.price',String(r.user!.agencyId)))throw new HttpError(403,'Périmètre de chiffrage Magasin insuffisant');
    const[requests]=await c.execute<RowDataPacket[]>('SELECT * FROM sav_pricing_requests WHERE id=? AND agency_id=? FOR UPDATE',[requestId,r.user!.agencyId]),request=requests[0];
    if(!request)throw new HttpError(404,'Demande de chiffrage introuvable');
    if(!['PENDING','IN_PROGRESS'].includes(String(request.status)))throw new HttpError(409,'La demande n’est plus modifiable');
    const[items]=await c.execute<RowDataPacket[]>('SELECT ri.*,d.tax_mode,d.vat_rate_snapshot FROM sav_pricing_request_items ri JOIN service_diagnostics d ON d.id=? WHERE ri.id=? AND ri.request_id=? FOR UPDATE',[request.diagnostic_id,itemId,requestId]),item=items[0];
    if(!item||!item.diagnostic_item_id)throw new HttpError(409,'La ligne de pièce a été remplacée');
    const taxRate=item.tax_mode==='TAX_EXEMPT'?0:Number(item.vat_rate_snapshot);
    if(!Number.isFinite(taxRate)||taxRate<0||taxRate>100)throw new HttpError(409,'Taux de TVA du diagnostic invalide');
    if(r.body.taxRate!=null&&Number(r.body.taxRate)!==taxRate)throw new HttpError(409,'La fiscalité du diagnostic est figée ; une dérogation doit suivre le workflow fiscal existant');
    await c.execute('UPDATE sav_pricing_request_items SET unit_price_ht=?,tax_rate=?,availability_note=?,lead_time_note=?,observation=?,priced_by=?,priced_at=NOW() WHERE id=?',[unitPrice,taxRate,availability,lead,observation,r.user!.sub,itemId]);
    await c.execute("UPDATE sav_pricing_requests SET status='IN_PROGRESS' WHERE id=? AND status='PENDING'",[requestId]);
  });res.json({id:itemId,unitPriceHT:unitPrice});
}));
workshopRouter.post('/sav-pricing-requests/:id/return',requirePermission('parts.sav_pricing.price'),asyncHandler(async(r,res)=>{
  const requestId=idOf(r.params.id),result=await withCurrentAgencyAuthorization(r,async(c,context)=>{
    if(!context.permissions.has('parts.sav_pricing.price')||!await permissionCoversAgency(r,'parts.sav_pricing.price',String(r.user!.agencyId)))throw new HttpError(403,'Périmètre de chiffrage Magasin insuffisant');
    const[requests]=await c.execute<RowDataPacket[]>('SELECT * FROM sav_pricing_requests WHERE id=? AND agency_id=? FOR UPDATE',[requestId,r.user!.agencyId]),request=requests[0];
    if(!request)throw new HttpError(404,'Demande de chiffrage introuvable');
    if(request.status==='RETURNED')return{agencyId:String(request.agency_id),diagnosticId:String(request.diagnostic_id),duplicate:true};
    if(!['PENDING','IN_PROGRESS'].includes(String(request.status)))throw new HttpError(409,'Cette demande a été remplacée');
    const[diagnostics]=await c.execute<RowDataPacket[]>('SELECT id,status,active_step FROM service_diagnostics WHERE id=? FOR UPDATE',[request.diagnostic_id]);
    if(diagnostics[0]?.status!=='FINALIZED'||diagnostics[0]?.active_step!=='D04')throw new HttpError(409,'Le devis SAV n’est plus en brouillon');
    const[items]=await c.execute<RowDataPacket[]>(`SELECT ri.*,di.quantity current_quantity,di.pricing_state FROM sav_pricing_request_items ri LEFT JOIN service_diagnostic_items di ON di.id=ri.diagnostic_item_id WHERE ri.request_id=? FOR UPDATE`,[requestId]);
    if(!items.length||items.some(item=>item.unit_price_ht==null||item.tax_rate==null))throw new HttpError(409,'Toutes les pièces demandées doivent être chiffrées');
    if(items.some(item=>!item.diagnostic_item_id||item.pricing_state!=='REQUESTED'||Number(item.current_quantity)!==Number(item.quantity)))throw new HttpError(409,'Une ligne de pièce a changé ; une nouvelle demande est nécessaire');
    for(const item of items)await c.execute("UPDATE service_diagnostic_items SET unit_price=?,discount=0,tax_rate=?,line_total=?,pricing_state='PRICED',priced_by=?,priced_at=NOW() WHERE id=?",[item.unit_price_ht,item.tax_rate,Number(item.quantity)*Number(item.unit_price_ht),item.priced_by,item.diagnostic_item_id]);
    await c.execute("UPDATE sav_pricing_requests SET status='RETURNED',returned_at=NOW(),returned_by=? WHERE id=?",[r.user!.sub,requestId]);
    await refreshDiagnosticEstimate(c,String(request.diagnostic_id));
    await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by) VALUES(?,'DIAGNOSTIC',?,'D04','D04','STORE_PRICING_RETURNED',?,?)",[request.agency_id,request.diagnostic_id,request.request_number,r.user!.sub]);
    return{agencyId:String(request.agency_id),diagnosticId:String(request.diagnostic_id),duplicate:false};
  });
  await createPermissionNotifications({agencyId:result.agencyId,permissions:['service.diagnostic.prepare'],subject:'Chiffrage Magasin transmis au SAV',message:'Les prix des pièces demandées sont disponibles dans le devis brouillon.',eventType:'parts.sav_pricing.returned',referenceType:'service_diagnostic',referenceId:result.diagnosticId,priority:'normal',eventKey:`sav-pricing-returned:${requestId}`,actorType:'human',actorUserId:r.user!.sub});if(!result.duplicate){emitToAgency(result.agencyId,'parts:sav-pricing-returned',{id:requestId,diagnosticId:result.diagnosticId});void emitDiagnosticUpdate(result.agencyId,{id:result.diagnosticId,section:'estimate'});}
  res.json({id:requestId,duplicate:result.duplicate});
}));
workshopRouter.post('/service-diagnostics/:id/pricing/reopen',serviceAccess('service.diagnostic.prepare'),asyncHandler(async(r,res)=>{
  const diagnosticId=idOf(r.params.id);
  await workshopTransaction(r,async c=>{const d=await lockDiagnostic(r,c,diagnosticId);if(d.status!=='FINALIZED'||d.active_step!=='D05')throw new HttpError(409,'Seul un chiffrage validé non émis peut être rouvert');await c.execute("UPDATE service_diagnostics SET active_step='D04',workflow_version=workflow_version+1 WHERE id=?",[diagnosticId]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,changed_by) VALUES(?,'DIAGNOSTIC',?,'D05','D04','PRICING_REOPENED',?)",[d.agency_id,diagnosticId,r.user!.sub])});
  void emitDiagnosticUpdate(String(r.user!.agencyId),{id:diagnosticId,activeStep:'D04'});res.json({id:diagnosticId,activeStep:'D04'});
}));
workshopRouter.get(
  "/repair-orders",
  serviceAccess('service.order.view'),
  asyncHandler(async (r, res) => {
    const s = scope(r),
      where = [s.sql],
      p: any[] = [...s.p];
    if (r.query.active === 'true') {
      where.push(`ro.status IN(${REPAIR_ORDER_IN_WORKSHOP_STATUSES.map(()=>'?').join(',')})`);
      p.push(...REPAIR_ORDER_IN_WORKSHOP_STATUSES);
    } else if (r.query.status) {
      where.push("ro.status=?");
      p.push(r.query.status);
    }
    if (r.query.search) {
      const t = `%${r.query.search}%`;
      where.push(
        "(ro.order_number LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR v.vin LIKE ? OR v.registration_number LIKE ?)",
      );
      p.push(t, t, t, t, t);
    }
    if(r.query.page==null&&r.query.pageSize==null){res.json(await query<RowDataPacket[]>(`${select} WHERE ${where.join(" AND ")} ORDER BY ro.created_at DESC,ro.id DESC`,p));return;}
    const requested=pageRequest(r.query),[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total FROM repair_orders ro LEFT JOIN customers c ON c.id=ro.customer_id JOIN vehicles v ON v.id=ro.vehicle_id WHERE ${where.join(" AND ")}`,p),meta=pageMeta(count?.total,requested);
    res.json(paged(await query<RowDataPacket[]>(`${select} WHERE ${where.join(" AND ")} ORDER BY ro.created_at DESC,ro.id DESC LIMIT ? OFFSET ?`,[...p,meta.pageSize,meta.offset]),count?.total,meta));
  }),
);
workshopRouter.get(
  "/repair-orders/stats",
  serviceAccess('service.order.view'),
  asyncHandler(async (r, res) => {
    const s = scope(r);
    const [x] = await query<RowDataPacket[]>(
      `SELECT COUNT(*) total,SUM(status IN(${REPAIR_ORDER_IN_WORKSHOP_STATUSES.map(()=>'?').join(',')})) in_workshop,SUM(status='in_progress') in_progress,SUM(warranty_covered) warranty,COALESCE(SUM(CASE WHEN intervention_owner='CUSTOMER' THEN actual_total ELSE 0 END),0) revenue FROM repair_orders ro WHERE ${s.sql}`,
      [...REPAIR_ORDER_IN_WORKSHOP_STATUSES,...s.p],
    );
    const [b] = await query<RowDataPacket[]>(
      `SELECT COUNT(*) total,SUM(status='occupied') occupied FROM workshop_bays WHERE ${unrestricted(r) ? "1=1" : "agency_id=?"}`,
      unrestricted(r) ? [] : [r.user!.agencyId],
    );
    res.json({
      ...x,
      inWorkshop: Number(x?.in_workshop??0),
      baysTotal: b?.total ?? 0,
      baysOccupied: b?.occupied ?? 0,
    });
  }),
);
workshopRouter.get(
  "/repair-orders/:id",
  serviceAccess('service.order.view'),
  asyncHandler(async (r, res) => res.json(await detail(idOf(r.params.id), r))),
);
workshopRouter.get('/repair-orders/vehicles/:vehicleId/warranty-eligibility',serviceAccess('service.order.create'),asyncHandler(async(r,res)=>{const vehicleId=idOf(r.params.vehicleId),mileage=r.query.mileage==null||r.query.mileage===''?null:Number(r.query.mileage);if(mileage!=null&&(!Number.isInteger(mileage)||mileage<0))throw new HttpError(400,'Kilométrage invalide');const[vehicle]=await query<RowDataPacket[]>('SELECT agency_id FROM vehicles WHERE id=?',[vehicleId]);if(!vehicle)throw new HttpError(404,'Véhicule introuvable');if(!await permissionCoversAgency(r,'service.order.create',String(vehicle.agency_id)))throw new HttpError(403,'Véhicule hors périmètre SAV');res.json(await evaluateVehicleWarranty(vehicleId,mileage))}));
workshopRouter.get('/repair-orders/:id/abandonment-impact',serviceAccess('service.order.abandon'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r),impact=await workshopTransaction(r,c=>abandonmentImpact(c,id));res.json({repairOrderId:id,status:ro.status,...impact});}));
workshopRouter.post('/repair-orders/:id/abandonment',serviceAccess('service.order.abandon'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r),reasonCode=txt(r.body.reasonCode,'Code motif',50,true)!,reason=txt(r.body.reason,'Motif',500,true)!;const impact=await workshopTransaction(r,async c=>{const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_orders WHERE id=? FOR UPDATE',[id]),locked=rows[0];if(!locked)throw new HttpError(404,'Ordre de réparation introuvable');await assertWorkNotStarted(c,id);if(locked.status==='abandonment_pending')return abandonmentImpact(c,id);if(!['planned','received','diagnosis','waiting_approval','in_progress','quality_control','ready','invoiced'].includes(String(locked.status)))throw new HttpError(409,`Abandon interdit au statut ${locked.status}`);await c.execute("UPDATE repair_orders SET status='abandonment_pending',abandonment_reason_code=?,abandonment_reason=?,abandonment_requested_at=NOW(),abandonment_requested_by=? WHERE id=?",[reasonCode,reason,r.user!.sub,id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,?,'abandonment_pending',?,?)",[id,locked.status,`${reasonCode}: ${reason}`,r.user!.sub]);return abandonmentImpact(c,id)});void emitScopedRepairOrder(String(ro.agency_id),'workshop:status',{id,repairOrderId:id,agencyId:String(ro.agency_id),status:'abandonment_pending'});await notify(String(ro.agency_id),r.user!.sub,'Abandon client demandé',`${ro.order_number}: ${reason}`,id);res.status(201).json({repairOrderId:id,status:'abandonment_pending',...impact});}));
workshopRouter.post('/repair-orders/:id/abandonment/finalize',serviceAccess('service.order.abandon'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r);const scheduleIds=await workshopTransaction(r,async c=>{const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_orders WHERE id=? FOR UPDATE',[id]),locked=rows[0];if(!locked)throw new HttpError(404,'Ordre de réparation introuvable');if(locked.status==='abandoned')return[];await assertWorkNotStarted(c,id);if(locked.status!=='abandonment_pending')throw new HttpError(409,"L'OR n'est pas en abandon en cours");const before=await abandonmentImpact(c,id);if(before.activeSessions)throw new HttpError(409,'Arrêtez toutes les sessions avant de finaliser');const ids=await cleanupAbandonment(c,id,String(locked.agency_id),r.user!.sub),after=await abandonmentImpact(c,id);if(after.activeSchedules||after.reservedParts)throw new HttpError(409,'Le nettoyage opérationnel est incomplet');if(after.invoice){if(after.invoice.balanceDue>.001||after.invoice.netCollected-after.invoice.netInvoiced>.001)throw new HttpError(409,'Régularisez la situation financière avant de finaliser');}else if(after.actualItemsTotal>.001)throw new HttpError(409,'Les travaux ou pièces réalisés doivent être régularisés financièrement');const[handovers]=await c.execute<RowDataPacket[]>('SELECT id FROM repair_order_handovers WHERE repair_order_id=? FOR UPDATE',[id]);if(handovers[0])throw new HttpError(409,'Le véhicule a déjà été remis');await c.execute("UPDATE repair_orders SET status='abandoned',abandoned_at=NOW(),abandoned_by=? WHERE id=?",[r.user!.sub,id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'abandonment_pending','abandoned','Abandon client finalisé',?)",[id,r.user!.sub]);return ids});for(const scheduleId of scheduleIds)emitToAgency(String(ro.agency_id),'workshop:schedule-cancelled',{id:scheduleId});void emitScopedRepairOrder(String(ro.agency_id),'workshop:status',{id,repairOrderId:id,agencyId:String(ro.agency_id),status:'abandoned'});emitToAgency(String(ro.agency_id),'parts:stock-changed',{repairOrderId:id,agencyId:String(ro.agency_id)});await notify(String(ro.agency_id),r.user!.sub,'Abandon client finalisé',ro.order_number,id);res.json(await detail(id,r));}));
workshopRouter.post('/repair-orders/:id/abandonment/handover',serviceAccess('service.order.abandon'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r);if(ro.status!=='abandoned')throw new HttpError(409,"L'OR doit être abandonné avant restitution");const customer=txt(r.body.customerName,'Client',200,true)!,signature=null,mileage=r.body.mileageOut==null?null:Number(r.body.mileageOut);if(mileage!=null&&(!Number.isInteger(mileage)||mileage<Number(ro.mileage_in??0)))throw new HttpError(409,"Le kilométrage de sortie doit être supérieur ou égal au kilométrage d’entrée");const marks=await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT status,vehicle_id FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(orders[0]?.status!=='abandoned')throw new HttpError(409,'Statut incompatible avec la restitution');const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM repair_order_handovers WHERE repair_order_id=? FOR UPDATE',[id]);if(existing[0])return undefined;const marks=await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_HANDOVER',agencyId:String(ro.agency_id),actorId:r.user!.sub},c);await c.execute("INSERT INTO repair_order_handovers(repair_order_id,customer_name,mileage_out,observations,signature_data,handed_over_by,handover_type)VALUES(?,?,?,?,?,?,'abandonment')",[id,customer,mileage,txt(r.body.observations,'Observations',5000),signature,r.user!.sub]);await synchronizeVehicleMileageAtHandover(c,{vehicleId:String(orders[0].vehicle_id),repairOrderId:id,mileage,userId:r.user!.sub});await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'abandoned','abandoned','Restitution après abandon',?)",[id,r.user!.sub]);return marks;});await requireBusinessArchive(`repair-order:${id}:handover`,()=>archiveRepairHandover(id,r.user!.sub,marks));void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'abandonment-handover'});await notify(String(ro.agency_id),r.user!.sub,'Véhicule restitué après abandon',ro.order_number,id);res.status(201).json(await detail(id,r));}));
workshopRouter.post(
  "/repair-orders",
  serviceAccess('service.order.create'),
  asyncHandler(async (r, res) => {
    const customer = idOf(r.body.customerId),
      vehicle = idOf(r.body.vehicleId);
    void customer;
    void vehicle;
    void res;
    throw new HttpError(409,"La création directe d’un OR est interdite. Enregistrez l’acceptation d’un devis diagnostic.");
  }),
);
workshopRouter.patch(
  "/repair-orders/:id/status",
  requireTransitionPermission,
  asyncHandler(async (r, res) => {
    const id = idOf(r.params.id),
      ro = await one(id, r),
      next = txt(r.body.status, "Statut", 40, true)!;
    const reason=txt(r.body.reason,"Motif",500,next==='cancelled');
    if(['invoiced','delivered'].includes(next))throw new HttpError(409,next==='invoiced'?"Utilisez la génération de facture":"Utilisez la remise du véhicule");
    const valid=(next==='cancelled'&&!['ready','invoiced','delivered','closed','cancelled'].includes(ro.status))||(normalTransitions[ro.status]??[]).includes(next);
    if (!valid)
      throw new HttpError(409, `Transition ${ro.status} → ${next} interdite`);
    if (next === "in_progress") {
      if(ro.status==='quality_control'){
        const [qc]=await query<RowDataPacket[]>("SELECT result FROM repair_quality_controls WHERE repair_order_id=? ORDER BY controlled_at DESC LIMIT 1",[id]);
        if(qc?.result!=='failed')throw new HttpError(409,"Un retour en travaux exige un contrôle qualité refusé");
      } else {
      const [a] = await query<RowDataPacket[]>(
        "SELECT approved FROM repair_approvals WHERE repair_order_id=? ORDER BY recorded_at DESC LIMIT 1",
        [id],
      );
      if (!a?.approved)
        throw new HttpError(409, "Validation client obligatoire");
      }
    }
    if(next==='received'){const [inspection]=await query<RowDataPacket[]>("SELECT id FROM vehicle_reception_inspections WHERE repair_order_id=?",[id]);if(!inspection)throw new HttpError(409,"Inspection de réception obligatoire");}
    if(next==='waiting_approval'){const [[diagnostic],[estimate]]=await Promise.all([query<RowDataPacket[]>("SELECT id FROM diagnostics WHERE repair_order_id=?",[id]),query<RowDataPacket[]>("SELECT id FROM repair_order_estimate_items WHERE repair_order_id=? LIMIT 1",[id])]);if(!diagnostic)throw new HttpError(409,"Diagnostic obligatoire");if(!estimate)throw new HttpError(409,"Chiffrage obligatoire avant validation client");}
    if(next==='quality_control'){const [openIntervention]=await query<RowDataPacket[]>("SELECT id FROM interventions WHERE repair_order_id=? AND status NOT IN('completed','cancelled') LIMIT 1",[id]);if(openIntervention)throw new HttpError(409,"Toutes les interventions doivent être terminées");const [running]=await query<RowDataPacket[]>("SELECT id FROM work_sessions WHERE repair_order_id=? AND status='running' LIMIT 1",[id]);if(running)throw new HttpError(409,"Une session de travail est encore active");const[unregularized]=await query<RowDataPacket[]>(`SELECT i.id FROM sav_part_request_items i JOIN sav_part_requests request ON request.id=i.request_id WHERE request.repair_order_id=? AND (i.quantity_received+i.quantity_cancelled<>i.quantity_requested OR i.quantity_delivered<>i.quantity_received OR i.quantity_received<>i.quantity_consumed+i.quantity_returned) LIMIT 1`,[id]);if(unregularized)throw new HttpError(409,'Toutes les pièces reçues doivent être consommées ou retournées avant le contrôle qualité');}
    if(next==='ready'){const [qc]=await query<RowDataPacket[]>("SELECT result,planned_work_completed,defect_corrected,no_leaks,levels_checked,cleanliness_checked FROM repair_quality_controls WHERE repair_order_id=? ORDER BY controlled_at DESC LIMIT 1",[id]);if(!qc||qc.result!=='passed'||![qc.planned_work_completed,qc.defect_corrected,qc.no_leaks,qc.levels_checked,qc.cleanliness_checked].every(Boolean))throw new HttpError(409,"Contrôle qualité validé obligatoire");}
    await workshopTransaction(r,async (c) => {
      const[lockedRows]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_orders WHERE id=? FOR UPDATE',[id]),locked=lockedRows[0];
      if(!locked||locked.status!==ro.status)throw new HttpError(409,'Le statut de l’OR a changé');
      if(next==='cancelled')await assertWorkNotStarted(c,id);
      if(next==='quality_control'){
        const[actualBillable]=await c.execute<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM repair_order_estimate_items WHERE repair_order_id=?) expected_items,(SELECT COUNT(*) FROM repair_order_estimate_items e WHERE e.repair_order_id=? AND (EXISTS(SELECT 1 FROM repair_order_items roi WHERE roi.estimate_item_id=e.id AND roi.status='active') OR e.item_type='part' AND EXISTS(SELECT 1 FROM part_reservations pr WHERE pr.estimate_item_id=e.id AND pr.status='released'))) confirmed_items,(SELECT COUNT(*) FROM repair_order_items WHERE repair_order_id=? AND status='active') active_actual_items",[id,id,id]);
        const billable=actualBillableState(Number(actualBillable[0]?.expected_items??0),Number(actualBillable[0]?.confirmed_items??0),Number(actualBillable[0]?.active_actual_items??0));
        if(!billable.confirmed)throw new HttpError(409,'Complétez et validez le réel facturable avant de passer au contrôle qualité');
        await assertWarrantyReadyForQuality(c,id);
      }
      if(next==='received')await assertWarrantyDecisionMade(c,id);
      if(next==='in_progress'){await assertCustomerDidNotReject(c,id);await assertWarrantyMayStart(c,id);}
      if(next==='cancelled'){
        const impact=await abandonmentImpact(c,id);
        if(impact.activeSessions)throw new HttpError(409,'Arrêtez la session active avant l’annulation');
        if(impact.completedInterventions||impact.actualHours>0||impact.consumedParts>0||impact.actualItemsTotal>0)throw new HttpError(409,'Une activité réelle existe : utilisez le workflow d’abandon');
        await cleanupAbandonment(c,id,String(ro.agency_id),r.user!.sub);
      }
      await c.execute(
        `UPDATE repair_orders SET status=?,received_at=IF(?='received',NOW(),received_at),closed_at=IF(?='closed',NOW(),closed_at),cancellation_reason=IF(?='cancelled',?,cancellation_reason) WHERE id=?`,
        [next, next, next, next, reason, id],
      );
      await c.execute(
        "INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,?,?,?,?)",
        [id, ro.status, next, reason, r.user!.sub],
      );
    });
    void emitScopedRepairOrder(String(ro.agency_id),"workshop:status", { id,repairOrderId:id,agencyId:String(ro.agency_id), status: next });
    await notify(
      String(ro.agency_id),
      r.user!.sub,
      "Statut atelier mis à jour",
      `${ro.order_number}: ${next}`,
      id,
    );
    res.json(await detail(id, r));
  }),
);
workshopRouter.post(
  "/repair-orders/:id/inspection",
  serviceAccess('service.order.receive'),
  asyncHandler(async (r, res) => {
    const id = idOf(r.params.id),ro=await one(id, r);ensureWritable(ro,['planned']);
    await workshopTransaction(r,async c=>{
      const[orders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);
      if(orders[0]?.status!=='planned')throw new HttpError(409,'La réception est déjà finalisée');
      await assertWarrantyDecisionMade(c,id);
      const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM vehicle_reception_inspections WHERE repair_order_id=? FOR UPDATE',[id]),existing=rows[0];
      if(existing)throw new HttpError(409,'La réception a déjà été enregistrée');
      const value=(key:string,column:string,label:string,max:number,required=false)=>{
        if(!Object.prototype.hasOwnProperty.call(r.body,key)){if(required)throw new HttpError(400,`${label} est requis`);return null;}
        const raw=r.body[key];if(raw!=null&&typeof raw!=='string')throw new HttpError(400,`${label} invalide`);
        return txt(raw,label,max,required);
      };
      let mileage:number|null=null;
      if(Object.prototype.hasOwnProperty.call(r.body,'mileage')){
        const parsed=Number(r.body.mileage);
        if(!Number.isSafeInteger(parsed)||parsed<0)throw new HttpError(400,'Kilométrage invalide');
        mileage=parsed;
      }
      await c.execute(
      `INSERT INTO vehicle_reception_inspections(repair_order_id,fuel_level,cleanliness,bodywork_damage,items_in_vehicle,mileage,observations,customer_signature,inspected_by)VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE fuel_level=VALUES(fuel_level),cleanliness=VALUES(cleanliness),bodywork_damage=VALUES(bodywork_damage),items_in_vehicle=VALUES(items_in_vehicle),mileage=VALUES(mileage),observations=VALUES(observations),customer_signature=VALUES(customer_signature),inspected_by=VALUES(inspected_by),inspected_at=NOW()`,
      [
        id,
        value('fuelLevel','fuel_level','Niveau de carburant',100,true),
        value('cleanliness','cleanliness','Propreté',100,true),
        value('bodyworkDamage','bodywork_damage','Dommages carrosserie',5000),
        value('itemsInVehicle','items_in_vehicle','Objets dans le véhicule',5000),
        mileage,
        value('observations','observations','Observations',5000),
        null,
        r.user!.sub,
      ],
      );
      await c.execute("UPDATE repair_orders SET status='received',received_at=NOW() WHERE id=?",[id]);
      await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'planned','received','Réception finalisée',?)",[id,r.user!.sub]);
    });
    void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'inspection',status:'received'});res.json(await detail(id, r));
  }),
);
workshopRouter.post(
  "/repair-orders/:id/diagnostics",
  serviceAccess('service.order.diagnose'),
  asyncHandler(async (r, res) => {
    const id = idOf(r.params.id),ro=await one(id, r);ensureWritable(ro,['received','diagnosis']);
    const hours=Number(r.body.estimatedHours??0);if(hours<0||!Number.isFinite(hours))throw new HttpError(400,"Temps estimé invalide");
    await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(!['received','diagnosis'].includes(String(orders[0]?.status)))throw new HttpError(409,'Le diagnostic n’est plus disponible');const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM diagnostics WHERE repair_order_id=? LIMIT 1 FOR UPDATE',[id]);if(existing[0])throw new HttpError(409,'Le diagnostic a déjà été enregistré');const technician=r.body.technicianId?await resolveRepairTechnician(c,r.body.technicianId,String(ro.agency_id)):null;await c.execute(
      "INSERT INTO diagnostics(repair_order_id,technician_id,diagnosis,recommendations,estimated_hours)VALUES(?,?,?,?,?)",
      [
        id,
        technician,
        txt(r.body.diagnosis, "Diagnostic", 10000, true),
        txt(r.body.recommendations, "Recommandations", 10000),
        hours,
      ],
    );if(String(orders[0]?.status)==='received'){await c.execute("UPDATE repair_orders SET status='diagnosis' WHERE id=?",[id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'received','diagnosis','Diagnostic finalisé',?)",[id,r.user!.sub])}});
    void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'diagnostic'});res.status(201).json(await detail(id, r));
  }),
);
workshopRouter.post('/repair-orders/:id/estimate/issue',serviceAccess('service.order.diagnose'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),ro=await one(id,r);if(!['diagnosis','waiting_approval'].includes(String(ro.status)))throw new HttpError(409,'Le devis ne peut pas être émis à ce statut');
  const sourceKey=`repair-order:${id}:estimate-issued:v1`;
  const marks=await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(orders[0]?.status==='waiting_approval')return;if(orders[0]?.status!=='diagnosis')throw new HttpError(409,'Le devis ne peut plus être émis');const[diagnostic]=await c.execute<RowDataPacket[]>('SELECT id FROM diagnostics WHERE repair_order_id=? LIMIT 1 FOR UPDATE',[id]);const[estimate]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total,COALESCE(SUM(line_total*(1+tax_rate/100)),0) total_amount FROM repair_order_estimate_items WHERE repair_order_id=? FOR UPDATE',[id]),estimateSummary=estimate[0];if(!diagnostic[0])throw new HttpError(409,'Diagnostic obligatoire');if(!Number(estimateSummary?.total)||Number(estimateSummary?.total_amount??0)<=0)throw new HttpError(409,'Le devis doit contenir au moins une ligne positive');const marks=await resolveMandatoryDocumentMarks({
    documentType:'WORKSHOP_ESTIMATE',agencyId:String(ro.agency_id),actorId:r.user!.sub,
    selectedStampId:r.body.stampId==null?null:idOf(r.body.stampId),
  },c);await c.execute("UPDATE repair_orders SET status='waiting_approval' WHERE id=?",[id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'diagnosis','waiting_approval','Devis émis au client',?)",[id,r.user!.sub]);return marks});
  const issued=await detail(id,r);
  await requireBusinessArchive(sourceKey,async()=>{
    if(await historicalBusinessPdf(sourceKey))return;
    const warrantyDocumentContext=await loadWarrantyDocumentContext({
      vehicleId:String(issued.vehicle_id),repairOrderId:String(issued.id),
      currentMileage:issued.inspection?.mileage==null?Number(issued.mileage_in):Number(issued.inspection.mileage),
      asOf:issued.received_at?new Date(issued.received_at):undefined,
    });
    const [history]=marks===undefined?await query<RowDataPacket[]>(`SELECT changed_by FROM repair_order_status_history
      WHERE repair_order_id=? AND new_status='waiting_approval' ORDER BY id DESC LIMIT 1`,[id]):[];
    const issuer=String(history?.changed_by??r.user!.sub);
    const resolved=marks===undefined?await resolveMandatoryDocumentMarks({
      documentType:'WORKSHOP_ESTIMATE',agencyId:String(issued.agency_id),actorId:issuer,
      selectedStampId:r.body.stampId==null?null:idOf(r.body.stampId),
    }):marks;
    const pdf=await renderRepairOrderDocument({...issued,warrantyDocumentContext},undefined,resolved);
    return archiveBusinessDocument({
      sourceKey,documentType:'Devis / chiffrage SAV',entityType:'repair_order',entityId:id,
      fileName:`devis-sav-${issued.order_number}.pdf`,agencyId:String(issued.agency_id),createdBy:issuer,buffer:pdf,
      afterInsert:resolved?(connection,documentId)=>snapshotResolvedMarks(connection,documentId,resolved,issuer):undefined,
      afterInsertOnly:true,
    });
  });
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'estimate',status:'waiting_approval'});res.json(issued);
}));
workshopRouter.patch('/repair-orders/:id/tax-mode',serviceAccess('service.order.update'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),ro=await one(id,r);ensureWritable(ro,['diagnosis']);
  const taxMode=String(r.body.taxMode??'');if(!['TAXABLE','TAX_EXEMPT'].includes(taxMode))throw new HttpError(400,'Régime fiscal invalide');
  const justification=txt(r.body.justification,'Justification fiscale',1000,taxMode==='TAX_EXEMPT');
  if(taxMode==='TAX_EXEMPT'){await assertPermission(r,'service.tax.override');if(!await permissionCoversAgency(r,'service.tax.override',String(ro.agency_id)))throw new HttpError(403,'Périmètre insuffisant pour une dérogation fiscale SAV');}
  const config=await getEffectiveBusinessSettings(String(ro.agency_id)),rate=taxMode==='TAXABLE'?config.vatRate:0;
  await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT status,tax_mode,tax_rate_snapshot,tax_justification FROM repair_orders WHERE id=? FOR UPDATE',[id]),locked=orders[0];if(!locked||locked.status!=='diagnosis')throw new HttpError(409,'Le régime fiscal est verrouillé après émission du devis');const[decision]=await c.execute<RowDataPacket[]>('SELECT id FROM repair_approvals WHERE repair_order_id=? LIMIT 1 FOR UPDATE',[id]);if(decision[0])throw new HttpError(409,'Le régime fiscal du devis soumis au client est verrouillé');await c.execute('UPDATE repair_orders SET tax_mode=?,tax_rate_snapshot=?,tax_justification=?,tax_selected_by=?,tax_selected_at=NOW() WHERE id=?',[taxMode,rate,taxMode==='TAX_EXEMPT'?justification:null,r.user!.sub,id]);await c.execute('UPDATE repair_order_estimate_items SET tax_rate=? WHERE repair_order_id=?',[rate,id]);await c.execute('UPDATE repair_order_estimate_items SET line_total=quantity*unit_price-discount WHERE repair_order_id=?',[id]);await c.execute("UPDATE repair_orders SET estimated_total=(SELECT COALESCE(SUM(line_total*(1+tax_rate/100)),0) FROM repair_order_estimate_items WHERE repair_order_id=?) WHERE id=?",[id,id]);await writeAudit(c,r,{module:'workshop',entityType:'repair_order',entityId:id,action:'workshop.tax_mode.updated',oldValues:{taxMode:locked.tax_mode,taxRate:locked.tax_rate_snapshot,justification:locked.tax_justification},newValues:{taxMode,taxRate:rate,justification:taxMode==='TAX_EXEMPT'?justification:null},context:{mode:'EXPLICIT',agencyId:String(ro.agency_id)}})});
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'tax-mode'});res.json(await detail(id,r));
}));
workshopRouter.post(
  "/repair-orders/:id/estimate-items",
  serviceAccess('service.order.update'),
  asyncHandler(async (r,res)=>{
    const id=idOf(r.params.id),ro=await one(id,r);ensureWritable(ro,['diagnosis']);
    const type=txt(r.body.itemType,'Type',20,true)!,quantity=Number(r.body.quantity),key=requestKey(r.body.requestKey);
    if(!['labor','labor_flat','part'].includes(type)||!Number.isFinite(quantity)||quantity<=0||type==='labor_flat'&&quantity!==1)throw new HttpError(400,'Ligne de chiffrage invalide');
    const overridePrice=r.body.unitPrice==null?null:Number(r.body.unitPrice),overrideReason=txt(r.body.overrideReason,'Motif de dérogation',1000);if(overridePrice!=null&&(!Number.isFinite(overridePrice)||overridePrice<0))throw new HttpError(400,'Tarif dérogatoire invalide');if(type==='labor'&&overridePrice!=null){await assertPermission(r,'service.labor.override');if(!await permissionCoversAgency(r,'service.labor.override',String(ro.agency_id)))throw new HttpError(403,'Périmètre insuffisant pour la dérogation tarifaire');if(!overrideReason)throw new HttpError(400,'Motif de dérogation tarifaire obligatoire');}
    if(type==='part'){await assertAnyPermission(r,['parts.reservation.view','parts.reservation.create']);const partPermission=r.rbac?.permissions.has('parts.reservation.view')?'parts.reservation.view':'parts.reservation.create';if(!await permissionCoversAgency(r,partPermission,String(ro.agency_id)))throw new HttpError(403,'Périmètre Pièces insuffisant pour ce chiffrage');}
    const config=await getEffectiveBusinessSettings(String(ro.agency_id));if(type==='labor_flat'&&!config.allowFlatLabor)throw new HttpError(409,'La main-d’œuvre forfaitaire supplémentaire est désactivée');
    await workshopTransaction(r,async c=>{
      const[lockedOrders]=await c.execute<RowDataPacket[]>('SELECT status,tax_mode,tax_rate_snapshot FROM repair_orders WHERE id=? FOR UPDATE',[id]),locked=lockedOrders[0];
      if(!locked||locked.status!=='diagnosis')throw new HttpError(409,'Le chiffrage est verrouillé à ce statut');
      const[decisions]=await c.execute<RowDataPacket[]>('SELECT id FROM repair_approvals WHERE repair_order_id=? LIMIT 1 FOR UPDATE',[id]);
      if(decisions[0])throw new HttpError(409,'Le chiffrage soumis au client est verrouillé');
      if(key){const[existing]=await c.execute<RowDataPacket[]>('SELECT id,item_type,part_id,labor_rate_id,quantity FROM repair_order_estimate_items WHERE repair_order_id=? AND request_key=? FOR UPDATE',[id,key]);if(existing[0]){if(existing[0].item_type!==type||String(existing[0].part_id??'')!==String(r.body.partId??'')||r.body.laborRateId!=null&&String(existing[0].labor_rate_id??'')!==String(r.body.laborRateId)||Number(existing[0].quantity)!==quantity)throw new HttpError(409,'Clé de chiffrage déjà utilisée avec un contenu différent');return}}
      let partId:null|string=null,laborRateId:null|string=null,rateCodeSnapshot:null|string=null,rateLabelSnapshot:null|string=null,configuredRate:null|number=null,description:string,unitPrice:number;
      if(type==='part'){
        partId=idOf(r.body.partId);
        const[parts]=await c.execute<RowDataPacket[]>('SELECT p.name,p.sale_price FROM parts p WHERE p.id=? AND p.is_active=TRUE AND EXISTS(SELECT 1 FROM part_stocks ps WHERE ps.part_id=p.id AND ps.agency_id=?)',[partId,ro.agency_id]);
        if(!parts[0])throw new HttpError(400,'Pièce indisponible dans le périmètre de cet OR');
        description=String(parts[0].name);unitPrice=Number(parts[0].sale_price);
      }else if(type==='labor'){
        const rate=await resolveEffectiveLaborRateSelection(String(ro.agency_id),r.body,c);laborRateId=rate.id;rateCodeSnapshot=rate.code;rateLabelSnapshot=rate.label;
        description=txt(r.body.description,'Description',255,true)!;configuredRate=rate.hourlyRate;unitPrice=overridePrice??rate.hourlyRate;
      }else{
        const flat=flatLaborPricing({description:r.body.description,unitPrice:r.body.unitPrice,quantity});description=flat.description;unitPrice=flat.unitPrice;
      }
      const gross=quantity*unitPrice,discount=calculateCommercialDiscount(gross,r.body.discount,r.body.discountPercent),lineTotal=gross-discount;
      const taxRate=String(locked.tax_mode??ro.tax_mode??'TAXABLE')==='TAX_EXEMPT'?0:Number(locked.tax_rate_snapshot??ro.tax_rate_snapshot??config.vatRate);if(locked.tax_rate_snapshot==null)await c.execute('UPDATE repair_orders SET tax_rate_snapshot=? WHERE id=?',[taxRate,id]);
      const[created]=await c.execute<ResultSetHeader>("INSERT INTO repair_order_estimate_items(repair_order_id,part_id,labor_rate_id,rate_code_snapshot,rate_label_snapshot,item_type,description,quantity,unit_price,discount,tax_rate,line_total,request_key,created_by)VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",[id,partId,laborRateId,rateCodeSnapshot,rateLabelSnapshot,type,description,quantity,unitPrice,discount,taxRate,lineTotal,key,r.user!.sub]);
      if(type==='labor'&&overridePrice!=null)await writeAudit(c,r,{module:'workshop',entityType:'repair_order',entityId:id,action:'workshop.labor_rate.overridden',oldValues:{laborRateId,configuredRate},newValues:{estimateItemId:String(created.insertId),unitPrice:overridePrice,reason:overrideReason}});
      await c.execute("UPDATE repair_orders SET estimated_total=(SELECT COALESCE(SUM(line_total*(1+tax_rate/100)),0) FROM repair_order_estimate_items WHERE repair_order_id=?) WHERE id=?",[id,id]);
    });
    void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'estimate'});res.status(201).json(await detail(id,r));
  }),
);
workshopRouter.delete('/repair-orders/:id/estimate-items/:itemId',serviceAccess('service.order.update'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),itemId=idOf(r.params.itemId),ro=await one(id,r);ensureWritable(ro,['diagnosis']);
  await workshopTransaction(r,async c=>{const[lockedOrders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(!lockedOrders[0]||lockedOrders[0].status!=='diagnosis')throw new HttpError(409,'Le chiffrage est verrouillé à ce statut');const[decisions]=await c.execute<RowDataPacket[]>('SELECT id FROM repair_approvals WHERE repair_order_id=? LIMIT 1 FOR UPDATE',[id]);if(decisions[0])throw new HttpError(409,'Le chiffrage soumis au client est verrouillé');const[result]=await c.execute<ResultSetHeader>('DELETE FROM repair_order_estimate_items WHERE id=? AND repair_order_id=?',[itemId,id]);if(!result.affectedRows)throw new HttpError(404,'Ligne de chiffrage introuvable');await c.execute("UPDATE repair_orders SET estimated_total=(SELECT COALESCE(SUM(line_total*(1+tax_rate/100)),0) FROM repair_order_estimate_items WHERE repair_order_id=?) WHERE id=?",[id,id]);});
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'estimate'});res.json(await detail(id,r));
}));
workshopRouter.post(
  "/repair-orders/:id/approval",
  serviceAccess('service.order.approve'),
  asyncHandler(async (r, res) => {
    const id = idOf(r.params.id),ro=await one(id, r);ensureWritable(ro,['waiting_approval']);
    const rejected=!Boolean(r.body.approved);const approvalResult=await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT status,agency_id,order_number FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(orders[0]?.status!=='waiting_approval')throw new HttpError(409,'La décision client n’est plus disponible');await assertWorkNotStarted(c,id);await assertWarrantyDecisionMade(c,id);const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM repair_approvals WHERE repair_order_id=? LIMIT 1 FOR UPDATE',[id]);if(existing[0])throw new HttpError(409,'La décision client a déjà été enregistrée');const[estimate]=await c.execute<RowDataPacket[]>('SELECT id,part_id,item_type,quantity,line_total,tax_rate FROM repair_order_estimate_items WHERE repair_order_id=? FOR UPDATE',[id]);const approvedAmount=estimate.reduce((total,item)=>total+Number(item.line_total)*(1+Number(item.tax_rate)/100),0);if(approvedAmount<=0)throw new HttpError(409,'Un chiffrage positif est obligatoire avant la décision client');const[approval]=await c.execute<ResultSetHeader>(
      "INSERT INTO repair_approvals(repair_order_id,approved,approved_amount,customer_name,signature_data,notes,recorded_by)VALUES(?,?,?,?,?,?,?)",
      [
        id,
        Boolean(r.body.approved),
        approvedAmount,
        txt(r.body.customerName, "Client", 200, true),
        null,
        r.body.notes ?? null,
        r.user!.sub,
      ],
    );if(rejected){const scheduleIds=await cleanupAbandonment(c,id,String(orders[0].agency_id),r.user!.sub);await c.execute("UPDATE repair_orders SET status='cancelled',cancellation_reason=? WHERE id=?",[txt(r.body.notes,'Motif',5000)||'Travaux refusés par le client',id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'waiting_approval','cancelled',?,?)",[id,txt(r.body.notes,'Motif',5000)||'Travaux refusés par le client',r.user!.sub]);return{scheduleIds,requestId:null};}
      await c.execute("UPDATE repair_orders SET status='in_progress' WHERE id=?",[id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'waiting_approval','in_progress','Devis accepté — travaux autorisés',?)",[id,r.user!.sub]);
      const partItems=estimate.filter(item=>item.item_type==='part'&&item.part_id);
      if(!partItems.length)return{scheduleIds:[],requestId:null};
      const requestNumber=`DPI-${String(orders[0].order_number)}-${approval.insertId}`;
      const[request]=await c.execute<ResultSetHeader>("INSERT INTO sav_part_requests(request_number,repair_order_id,agency_id,accepted_approval_id,created_by) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)",[requestNumber,id,orders[0].agency_id,approval.insertId,r.user!.sub]);
      for(const item of partItems)await c.execute('INSERT IGNORE INTO sav_part_request_items(request_id,estimate_item_id,part_id,quantity_requested) VALUES(?,?,?,?)',[request.insertId,item.id,item.part_id,item.quantity]);
      return{scheduleIds:[],requestId:String(request.insertId)};});
    for(const scheduleId of approvalResult.scheduleIds)emitToAgency(String(ro.agency_id),'workshop:schedule-cancelled',{id:scheduleId});if(rejected)emitToAgency(String(ro.agency_id),'parts:stock-changed',{repairOrderId:id,agencyId:String(ro.agency_id)});
    if(approvalResult.requestId){await createPermissionNotifications({agencyId:String(ro.agency_id),permissions:['parts.internal_request.view','parts.reservation.create'],subject:'Nouvelle demande de pièces SAV',message:`Le devis accepté de l’OR ${ro.order_number} a généré une demande interne de pièces.`,eventType:'parts.internal_request.created',referenceType:'repair_order',referenceId:id,priority:'high',eventKey:`sav-parts-request:${approvalResult.requestId}`,actorType:'human',actorUserId:r.user!.sub});emitToAgency(String(ro.agency_id),'parts:internal-request-created',{repairOrderId:id,requestId:approvalResult.requestId,agencyId:String(ro.agency_id)});}
    void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'approval'});res.status(201).json(await detail(id, r));
  }),
);
workshopRouter.post('/repair-orders/:id/estimate-supplements',serviceAccess('service.estimate.supplement.create'),asyncHandler(async(r,res)=>{
  const repairOrderId=idOf(r.params.id),ro=await one(repairOrderId,r),idempotencyKey=requestKey(r.body.requestKey),reason=txt(r.body.reason,'Motif',1000,true)!,input=Array.isArray(r.body.items)?r.body.items:[];
  if(ro.status!=='in_progress')throw new HttpError(409,'Un complément ne peut être soumis que pendant les travaux');if(!input.length)throw new HttpError(400,'Le complément doit contenir au moins une ligne');
  const config=await getEffectiveBusinessSettings(String(ro.agency_id));
  const result=await workshopTransaction(r,async c=>{const[prior]=await c.execute<RowDataPacket[]>('SELECT id,supplement_number FROM repair_estimate_supplements WHERE repair_order_id=? AND request_key=? FOR UPDATE',[repairOrderId,idempotencyKey]);if(prior[0])return{id:String(prior[0].id),number:String(prior[0].supplement_number),duplicate:true};const[locked]=await c.execute<RowDataPacket[]>('SELECT status,order_number,tax_mode,tax_rate_snapshot FROM repair_orders WHERE id=? FOR UPDATE',[repairOrderId]);if(locked[0]?.status!=='in_progress')throw new HttpError(409,'OR non disponible pour un complément');const taxRate=String(locked[0].tax_mode??'TAXABLE')==='TAX_EXEMPT'?0:Number(locked[0].tax_rate_snapshot??config.vatRate),lines:any[]=[];let total=0;for(const raw of input){const type=String(raw.itemType??''),quantity=Number(raw.quantity),discount=Number(raw.discount??0);if(!['labor','labor_flat','part'].includes(type)||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(discount)||discount<0||type==='labor_flat'&&quantity!==1)throw new HttpError(400,'Ligne complémentaire invalide');if(type==='labor_flat'&&!config.allowFlatLabor)throw new HttpError(409,'La main-d’œuvre forfaitaire supplémentaire est désactivée');let partId:null|string=null,laborRateId:null|string=null,description:string,unitPrice:number;if(type==='part'){partId=idOf(raw.partId);const[parts]=await c.execute<RowDataPacket[]>('SELECT name,sale_price FROM parts WHERE id=? AND is_active=TRUE AND EXISTS(SELECT 1 FROM part_stocks WHERE part_id=parts.id AND agency_id=?)',[partId,ro.agency_id]);if(!parts[0])throw new HttpError(404,'Pièce complémentaire indisponible');description=String(parts[0].name);unitPrice=Number(parts[0].sale_price)}else if(type==='labor'){const rate=await resolveEffectiveLaborRateSelection(String(ro.agency_id),raw,c);laborRateId=rate.id;description=txt(raw.description,'Description',255,true)!;unitPrice=rate.hourlyRate}else{description=txt(raw.description,'Libellé du forfait',255,true)!;unitPrice=Number(raw.unitPrice);if(!Number.isFinite(unitPrice)||unitPrice<=0)throw new HttpError(400,'Le montant forfaitaire HT doit être positif')}const gross=quantity*unitPrice;if(discount>gross)throw new HttpError(400,'Remise complémentaire excessive');const lineTotal=gross-discount;total+=lineTotal*(1+taxRate/100);lines.push({partId,laborRateId,type,description,quantity,unitPrice,discount,lineTotal})}const number=`CDV-${String(locked[0].order_number)}-${randomUUID().slice(0,8).toUpperCase()}`,[created]=await c.execute<ResultSetHeader>("INSERT INTO repair_estimate_supplements(supplement_number,repair_order_id,status,reason,submitted_amount,request_key,created_by) VALUES(?,?,'SUBMITTED',?,?,?,?)",[number,repairOrderId,reason,money(total),idempotencyKey,r.user!.sub]);for(const x of lines)await c.execute('INSERT INTO repair_estimate_supplement_items(supplement_id,part_id,labor_rate_id,item_type,description,quantity,unit_price,discount,tax_rate,line_total) VALUES(?,?,?,?,?,?,?,?,?,?)',[created.insertId,x.partId,x.laborRateId,x.type,x.description,x.quantity,x.unitPrice,x.discount,taxRate,x.lineTotal]);return{id:String(created.insertId),number,duplicate:false}});
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId,agencyId:String(ro.agency_id),section:'estimate-supplement'});res.status(result.duplicate?200:201).json(result);
}));
workshopRouter.post('/repair-orders/:id/estimate-supplements/:supplementId/decision',serviceAccess('service.estimate.supplement.approve'),asyncHandler(async(r,res)=>{
  const repairOrderId=idOf(r.params.id),supplementId=idOf(r.params.supplementId),ro=await one(repairOrderId,r),approved=Boolean(r.body.approved),customerName=txt(r.body.customerName,'Client',200,true)!,notes=txt(r.body.notes,'Notes',5000);
  const result=await workshopTransaction(r,async c=>{const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_estimate_supplements WHERE id=? AND repair_order_id=? FOR UPDATE',[supplementId,repairOrderId]),supplement=rows[0];if(!supplement)throw new HttpError(404,'Complément introuvable');if(supplement.status!=='SUBMITTED')return{duplicate:true,requestId:null};const[locked]=await c.execute<RowDataPacket[]>('SELECT status,agency_id,order_number FROM repair_orders WHERE id=? FOR UPDATE',[repairOrderId]);if(locked[0]?.status!=='in_progress')throw new HttpError(409,'La décision complémentaire est verrouillée');await c.execute('UPDATE repair_estimate_supplements SET status=?,customer_name=?,signature_data=NULL,decision_notes=?,decided_by=?,decided_at=NOW() WHERE id=?',[approved?'APPROVED':'REJECTED',customerName,notes||null,r.user!.sub,supplementId]);if(!approved)return{duplicate:false,requestId:null};const[items]=await c.execute<RowDataPacket[]>('SELECT i.*,r.code rate_code,r.label rate_label FROM repair_estimate_supplement_items i LEFT JOIN workshop_labor_rates r ON r.id=i.labor_rate_id WHERE i.supplement_id=? FOR UPDATE',[supplementId]);const partEstimateIds:any[]=[];for(const item of items){const[created]=await c.execute<ResultSetHeader>('INSERT INTO repair_order_estimate_items(repair_order_id,supplement_id,part_id,labor_rate_id,rate_code_snapshot,rate_label_snapshot,item_type,description,quantity,unit_price,discount,tax_rate,line_total,request_key,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[repairOrderId,supplementId,item.part_id,item.labor_rate_id,item.rate_code??null,item.rate_label??null,item.item_type,item.description,item.quantity,item.unit_price,item.discount,item.tax_rate,item.line_total,`supplement-${supplementId}-${item.id}`,r.user!.sub]);if(item.item_type==='part'&&item.part_id)partEstimateIds.push({id:created.insertId,partId:item.part_id,quantity:item.quantity})}await c.execute("UPDATE repair_orders SET estimated_total=(SELECT COALESCE(SUM(line_total*(1+tax_rate/100)),0) FROM repair_order_estimate_items WHERE repair_order_id=?) WHERE id=?",[repairOrderId,repairOrderId]);if(!partEstimateIds.length)return{duplicate:false,requestId:null};const number=`DPI-${String(locked[0].order_number)}-C${supplementId}`,[request]=await c.execute<ResultSetHeader>('INSERT INTO sav_part_requests(request_number,repair_order_id,agency_id,accepted_approval_id,supplement_id,created_by) VALUES(?,?,?,NULL,?,?)',[number,repairOrderId,locked[0].agency_id,supplementId,r.user!.sub]);for(const item of partEstimateIds)await c.execute('INSERT INTO sav_part_request_items(request_id,estimate_item_id,part_id,quantity_requested) VALUES(?,?,?,?)',[request.insertId,item.id,item.partId,item.quantity]);return{duplicate:false,requestId:String(request.insertId)}});
  if(result.requestId){await createPermissionNotifications({agencyId:String(ro.agency_id),permissions:['parts.internal_request.view','parts.reservation.create'],subject:'Complément de devis accepté',message:`Le complément de l’OR ${ro.order_number} a généré une demande de pièces.`,eventType:'parts.internal_request.created',referenceType:'repair_order',referenceId:repairOrderId,priority:'high',eventKey:`sav-supplement-request:${result.requestId}`,actorType:'human',actorUserId:r.user!.sub});emitToAgency(String(ro.agency_id),'parts:internal-request-created',{repairOrderId,requestId:result.requestId,agencyId:String(ro.agency_id)})}void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId,agencyId:String(ro.agency_id),section:'estimate-supplement'});res.json({success:true,...result});
}));
workshopRouter.get(
  "/service-appointments",
  serviceAccess('service.order.view'),
  asyncHandler(async (r, res) => {
    const s = unrestricted(r) ? { sql: "1=1", p: [] } : { sql: "sa.agency_id=?", p: [r.user!.agencyId] };
    res.json(await query<RowDataPacket[]>(`SELECT sa.*,CONCAT_WS(' ',c.first_name,c.last_name) customer_name,v.vin,v.registration_number FROM service_appointments sa JOIN customers c ON c.id=sa.customer_id JOIN vehicles v ON v.id=sa.vehicle_id WHERE ${s.sql} ORDER BY sa.scheduled_at`, s.p));
  }),
);
workshopRouter.post(
  "/service-appointments",
  serviceAccess('service.order.create'),
  asyncHandler(async (r, res) => {
    const customer=idOf(r.body.customerId), vehicle=idOf(r.body.vehicleId);
    const agency=unrestricted(r)&&r.body.agencyId?idOf(r.body.agencyId):r.user!.agencyId!;
    const [valid]=await query<RowDataPacket[]>("SELECT c.id FROM customers c JOIN vehicles v ON v.agency_id=c.agency_id WHERE c.id=? AND v.id=? AND c.agency_id=? AND (EXISTS(SELECT 1 FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.vehicle_id=v.id AND s.customer_id=c.id) OR EXISTS(SELECT 1 FROM repair_orders ro WHERE ro.vehicle_id=v.id AND ro.customer_id=c.id))",[customer,vehicle,agency]);
    if(!valid) throw new HttpError(400,"Client et véhicule doivent appartenir à la même agence");
    const no=`RDV-SAV-${Date.now()}`;
    const advisor=idOf(r.body.advisorId??r.user!.sub);
    if(advisor!==r.user!.sub){const assignmentScope=await assertPermission(r,'service.order.assign_advisor');if(assignmentScope==='OWN'||!await permissionCoversAgency(r,'service.order.assign_advisor',String(agency)))throw new HttpError(403,'Périmètre d’affectation du conseiller SAV insuffisant');}
    const x=await workshopTransaction(r,async c=>{await assertAdvisorCandidate(c,advisor,String(agency));const[result]=await c.execute<ResultSetHeader>(`INSERT INTO service_appointments(appointment_number,customer_id,vehicle_id,agency_id,advisor_id,scheduled_at,reason,symptoms,status)VALUES(?,?,?,?,?,?,?,?,'scheduled')`,[no,customer,vehicle,agency,advisor,r.body.scheduledAt,txt(r.body.reason,"Motif",255,true),txt(r.body.symptoms,"Symptômes",5000)]);return result});
    emitToAgency(String(agency),"workshop:appointment-created",{id:String(x.insertId),appointmentNumber:no});
    res.status(201).json({id:String(x.insertId),appointmentNumber:no});
  }),
);
workshopRouter.patch(
  "/service-appointments/:id/status",
  serviceAccess('service.order.create'),
  asyncHandler(async (r,res)=>{
    const id=idOf(r.params.id),status=txt(r.body.status,"Statut",20,true)!;
    if(!["scheduled","confirmed","received","cancelled","completed"].includes(status)) throw new HttpError(400,"Statut de rendez-vous invalide");
    const agency=unrestricted(r)?idOf(r.body.agencyId):r.user!.agencyId!;
    const x=await execute("UPDATE service_appointments SET status=? WHERE id=? AND agency_id=?",[status,id,agency]);
    if(!x.affectedRows) throw new HttpError(404,"Rendez-vous introuvable");
    emitToAgency(String(agency),"workshop:appointment-status",{id,status}); res.json({id,status});
  }),
);
workshopRouter.post(
  "/repair-orders/:id/items",
  serviceAccess('service.order.update'),requirePartsStockAccess,
  asyncHandler(async (r, res) => {
    const id = idOf(r.params.id),
      ro = await one(id, r),
      type = txt(r.body.itemType, "Type", 20, true)!,
      qty = Number(r.body.quantity),key=requestKey(r.body.requestKey),estimateItemId=r.body.estimateItemId?idOf(r.body.estimateItemId):null;
    ensureWritable(ro,['in_progress']);
    const businessConfig=await getEffectiveBusinessSettings(String(ro.agency_id));
    let price=['labor','labor_flat','part'].includes(type)?0:Number(r.body.unitPrice),description=txt(r.body.description,"Description",255,!estimateItemId),laborRateId:null|string=null,rateCodeSnapshot:null|string=null,rateLabelSnapshot:null|string=null,taxRate=String(ro.tax_mode??'TAXABLE')==='TAX_EXEMPT'?0:Number(ro.tax_rate_snapshot??businessConfig.vatRate);
    if (
      !["part", "labor", "labor_flat", "accessory", "other"].includes(type) ||
      !Number.isFinite(qty) || qty <= 0 ||
      !Number.isFinite(price) || price < 0
    )
      throw new HttpError(400, "Ligne OR invalide");
    let changedStock:any=null;
    await workshopTransaction(r,async (c) => {
      const[lockedOrders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(lockedOrders[0]?.status!=='in_progress')throw new HttpError(409,'Les consommations sont gelées pour cet OR');
      if(estimateItemId){if(!['labor','labor_flat'].includes(type))throw new HttpError(400,'Seule la main-d’œuvre estimée peut devenir facturable par ce flux');const[approved]=await c.execute<RowDataPacket[]>('SELECT approved FROM repair_approvals WHERE repair_order_id=? ORDER BY recorded_at DESC LIMIT 1 FOR UPDATE',[id]);if(!approved[0]?.approved)throw new HttpError(409,'Une acceptation client est obligatoire');const[estimates]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_order_estimate_items WHERE id=? AND repair_order_id=? AND item_type=? FOR UPDATE',[estimateItemId,id,type]);const estimate=estimates[0];if(!estimate)throw new HttpError(404,'Main-d’œuvre estimative introuvable');if(type==='labor'&&qty>Number(estimate.quantity))throw new HttpError(409,'Le temps facturable dépasse le temps autorisé; une autorisation complémentaire est nécessaire');if(type==='labor_flat'&&qty!==1)throw new HttpError(409,'Un forfait autorisé est confirmé une seule fois et ne se convertit pas en heures');price=Number(estimate.unit_price);description=String(estimate.description);taxRate=Number(estimate.tax_rate);laborRateId=estimate.labor_rate_id?String(estimate.labor_rate_id):null;rateCodeSnapshot=estimate.rate_code_snapshot;rateLabelSnapshot=estimate.rate_label_snapshot;const[existingEstimateItem]=await c.execute<RowDataPacket[]>('SELECT id FROM repair_order_items WHERE estimate_item_id=? FOR UPDATE',[estimateItemId]);if(existingEstimateItem[0])return;}
      else if(type==='labor'){const rate=await resolveEffectiveLaborRateSelection(String(ro.agency_id),r.body,c);laborRateId=rate.id;rateCodeSnapshot=rate.code;rateLabelSnapshot=rate.label;price=rate.hourlyRate;}
      if(key)await c.execute('SELECT id FROM repair_orders WHERE id=? FOR UPDATE',[id]);
      if(key){const[existing]=await c.execute<RowDataPacket[]>('SELECT id,item_type,part_id,description,quantity FROM repair_order_items WHERE repair_order_id=? AND request_key=? FOR UPDATE',[id,key]);if(existing[0]){if(existing[0].item_type!==type||String(existing[0].part_id??'')!==String(r.body.partId??'')||existing[0].description!==String(r.body.description??'').trim()||Number(existing[0].quantity)!==qty)throw new HttpError(409,'Clé de requête déjà utilisée avec un contenu différent');return}}
      if(r.body.interventionId){const [linked]=await c.execute<RowDataPacket[]>("SELECT id FROM interventions WHERE id=? AND repair_order_id=?",[idOf(r.body.interventionId),id]);if(!linked[0])throw new HttpError(400,"Intervention étrangère à cet OR");}
      let partStockId:any=null;
      if (type === "part") {
        const part = idOf(r.body.partId), location=r.body.locationId?idOf(r.body.locationId):null;
        const[parts]=await c.execute<RowDataPacket[]>('SELECT sale_price FROM parts WHERE id=? AND is_active=TRUE',[part]);if(!parts[0])throw new HttpError(400,'Pièce inactive ou introuvable');price=Number(parts[0].sale_price);
        const stock=r.body.partStockId?await lockPartStockById(c,idOf(r.body.partStockId),part,String(ro.agency_id)):await lockPartStock(c,part,String(ro.agency_id),location);
        await assertRepairWarehouse(c,stock,String(ro.agency_id));
        if(r.body.locationId&&String(stock.location_id)!==String(r.body.locationId))throw new HttpError(400,'Emplacement et stock incohérents');
        changedStock={partId:part,locationId:stock.location_id};
        partStockId=stock.id;
        if (Number(stock.current_stock) - Number(stock.reserved_stock) < qty)
          throw new HttpError(409, "Stock insuffisant");
        await c.execute(
          "UPDATE part_stocks SET current_stock=current_stock-? WHERE id=?",
          [qty, stock.id],
        );
        await c.execute(
          `INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,reference_type,reference_id,reason,performed_by)VALUES(?,?,?,'repair_order',?,'repair_order',?,'Consommation OR',?)`,
          [part, ro.agency_id, stock.location_id, -qty, id, r.user!.sub],
        );
      }
      const total = qty * price - Number(r.body.discount ?? 0);
      await c.execute(
        "INSERT INTO repair_order_items(repair_order_id,part_id,part_stock_id,labor_rate_id,rate_code_snapshot,rate_label_snapshot,intervention_id,estimate_item_id,item_type,description,quantity,unit_price,discount,tax_rate,line_total,request_key)VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          id,
          r.body.partId ?? null,
          partStockId,
          laborRateId,
          rateCodeSnapshot,
          rateLabelSnapshot,
          r.body.interventionId??null,
          estimateItemId,
          type,
          description,
          qty,
          price,
          r.body.discount ?? 0,
          taxRate,
          total,
          key,
        ],
      );
      await invalidateWarrantyAllocation(c,id,r.user!.sub);
    });
    emitToAgency(String(ro.agency_id), "parts:stock-changed", {repairOrderId:id,agencyId:String(ro.agency_id),partId:changedStock?.partId??null,locationId:changedStock?.locationId??null});
    res.status(201).json(await detail(id, r));
  }),
);
workshopRouter.patch('/repair-orders/:id/items/:itemId',serviceAccess('service.order.update'),requirePartsStockAccess,asyncHandler(async(r,res)=>{const id=idOf(r.params.id),itemId=idOf(r.params.itemId),ro=await one(id,r);ensureWritable(ro);const quantity=Number(r.body.quantity),price=r.body.unitPrice==null?null:Number(r.body.unitPrice);if(!Number.isFinite(quantity)||quantity<=0||price!=null&&(!Number.isFinite(price)||price<0))throw new HttpError(400,'Quantité ou tarif invalide');const changed=await workshopTransaction(r,async c=>{const [rows]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_order_items WHERE id=? AND repair_order_id=? AND status=\'active\' FOR UPDATE',[itemId,id]);const item=rows[0];if(!item)throw new HttpError(404,'Ligne OR active introuvable');if(item.item_type==='labor'&&price!=null&&price!==Number(item.unit_price))throw new HttpError(400,'Le tarif de main-d’œuvre snapshoté ne peut pas être remplacé par le client');const delta=quantity-Number(item.quantity);if(item.item_type==='part'&&delta!==0){if(!item.part_stock_id)throw new HttpError(409,'Ligne historique sans stock local; correction manuelle requise');const [stocks]=await c.execute<RowDataPacket[]>('SELECT * FROM part_stocks WHERE id=? AND part_id=? AND agency_id=? FOR UPDATE',[item.part_stock_id,item.part_id,ro.agency_id]);const stock=stocks[0];if(!stock)throw new HttpError(409,'Stock local introuvable');if(delta>0){await assertRepairWarehouse(c,stock,String(ro.agency_id));if(Number(stock.current_stock)-Number(stock.reserved_stock)<delta)throw new HttpError(409,'Stock disponible insuffisant')}await c.execute('UPDATE part_stocks SET current_stock=current_stock-? WHERE id=?',[delta,stock.id]);await c.execute("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,reference_type,reference_id,reason,performed_by)VALUES(?,?,?,'adjustment',?,'repair_order',?,'Correction ligne OR',?)",[item.part_id,ro.agency_id,stock.location_id,-delta,id,r.user!.sub]);}const unitPrice=price??Number(item.unit_price),discount=Number(item.discount);await c.execute('UPDATE repair_order_items SET quantity=?,unit_price=?,line_total=? WHERE id=?',[quantity,unitPrice,quantity*unitPrice-discount,itemId]);await invalidateWarrantyAllocation(c,id,r.user!.sub);return{partId:item.part_id?String(item.part_id):null,partStockId:item.part_stock_id?String(item.part_stock_id):null};});void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'items'});if(changed.partId)emitToAgency(String(ro.agency_id),'parts:stock-changed',{repairOrderId:id,agencyId:String(ro.agency_id),...changed});res.json(await detail(id,r));}));
workshopRouter.delete('/repair-orders/:id/items/:itemId',serviceAccess('service.order.update'),requirePartsStockAccess,asyncHandler(async(r,res)=>{const id=idOf(r.params.id),itemId=idOf(r.params.itemId),ro=await one(id,r);ensureWritable(ro);const changed=await workshopTransaction(r,async c=>{const [rows]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_order_items WHERE id=? AND repair_order_id=? AND status=\'active\' FOR UPDATE',[itemId,id]);const item=rows[0];if(!item)throw new HttpError(404,'Ligne OR active introuvable');if(item.item_type==='part'){if(!item.part_stock_id)throw new HttpError(409,'Ligne historique sans stock local; annulation manuelle requise');const [stocks]=await c.execute<RowDataPacket[]>('SELECT * FROM part_stocks WHERE id=? AND part_id=? AND agency_id=? FOR UPDATE',[item.part_stock_id,item.part_id,ro.agency_id]);const stock=stocks[0];if(!stock)throw new HttpError(409,'Stock local introuvable');await c.execute('UPDATE part_stocks SET current_stock=current_stock+? WHERE id=?',[item.quantity,stock.id]);await c.execute("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,reference_type,reference_id,reason,performed_by)VALUES(?,?,?,'adjustment',?,'repair_order',?,'Annulation ligne OR',?)",[item.part_id,ro.agency_id,stock.location_id,item.quantity,id,r.user!.sub]);}await c.execute("UPDATE repair_order_items SET status='cancelled',cancelled_by=?,cancelled_at=NOW() WHERE id=?",[r.user!.sub,itemId]);await invalidateWarrantyAllocation(c,id,r.user!.sub);return{partId:item.part_id?String(item.part_id):null,partStockId:item.part_stock_id?String(item.part_stock_id):null};});void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'items'});if(changed.partId)emitToAgency(String(ro.agency_id),'parts:stock-changed',{repairOrderId:id,agencyId:String(ro.agency_id),...changed});res.json(await detail(id,r));}));
workshopRouter.post(
  "/repair-orders/:id/estimate-items/:estimateItemId/intervention",
  serviceAccess('service.order.advance'),
  asyncHandler(async(r,res)=>{
    const id=idOf(r.params.id),estimateId=idOf(r.params.estimateItemId),ro=await one(id,r);ensureWritable(ro,['in_progress']);
    await workshopTransaction(r,async c=>{
      const[orders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(orders[0]?.status!=='in_progress')throw new HttpError(409,'Les travaux ne sont pas autorisés à ce statut');
      const[estimates]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_order_estimate_items WHERE id=? AND repair_order_id=? FOR UPDATE',[estimateId,id]);const estimate=estimates[0];if(!estimate||estimate.item_type!=='labor')throw new HttpError(404,'Ligne de main-d’œuvre estimative introuvable');
      const[approvals]=await c.execute<RowDataPacket[]>('SELECT approved FROM repair_approvals WHERE repair_order_id=? ORDER BY recorded_at DESC LIMIT 1 FOR UPDATE',[id]);if(!approvals[0]?.approved)throw new HttpError(409,'Une acceptation client est obligatoire');
      const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM interventions WHERE estimate_item_id=? FOR UPDATE',[estimateId]);if(existing[0])return;
      const technician=r.body.technicianId?await resolveRepairTechnician(c,r.body.technicianId,String(ro.agency_id)):null;
      await c.execute("INSERT INTO interventions(repair_order_id,technician_id,estimate_item_id,description,intervention_type,planned_hours,unit_price,line_total,status)VALUES(?,?,?,?,?,?,?,?,'planned')",[id,technician,estimateId,estimate.description,'Réparation',estimate.quantity,estimate.unit_price,estimate.line_total]);
    });
    void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'interventions'});res.status(201).json(await detail(id,r));
  }),
);
workshopRouter.post(
  "/repair-orders/:id/interventions",
  serviceAccess('service.order.advance'),
  asyncHandler(async (r,res)=>{
    const id=idOf(r.params.id),ro=await one(id,r);ensureWritable(ro,['in_progress']);
    const[acceptedEstimate]=await query<RowDataPacket[]>("SELECT e.id FROM repair_order_estimate_items e JOIN repair_approvals a ON a.repair_order_id=e.repair_order_id AND a.approved=TRUE WHERE e.repair_order_id=? LIMIT 1",[id]);if(acceptedEstimate)throw new HttpError(409,'Créez les interventions depuis le chiffrage accepté');
    const hours=Number(r.body.plannedHours??0),key=requestKey(r.body.requestKey);
    if(!Number.isFinite(hours)||hours<=0) throw new HttpError(400,"Durée planifiée invalide");
    await workshopTransaction(r,async c=>{if(key){await c.execute('SELECT id FROM repair_orders WHERE id=? FOR UPDATE',[id]);const[existing]=await c.execute<RowDataPacket[]>('SELECT id,description,planned_hours FROM interventions WHERE repair_order_id=? AND request_key=? FOR UPDATE',[id,key]);if(existing[0]){if(existing[0].description!==String(r.body.description??'').trim()||Number(existing[0].planned_hours)!==hours)throw new HttpError(409,'Clé d’intervention déjà utilisée avec un contenu différent');return}}const technician=r.body.technicianId?await resolveRepairTechnician(c,r.body.technicianId,String(ro.agency_id)):null;await c.execute("INSERT INTO interventions(repair_order_id,technician_id,description,intervention_type,planned_hours,unit_price,line_total,status,request_key)VALUES(?,?,?,?,?,0,0,'planned',?)",[id,technician,txt(r.body.description,"Intervention",5000,true),txt(r.body.interventionType,"Type",100),hours,key])});
    void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'interventions'});
    res.status(201).json(await detail(id,r));
  }),
);
workshopRouter.patch(
  "/repair-orders/:id/interventions/:interventionId/status",
  serviceAccess('service.order.advance'),
  asyncHandler(async (r,res)=>{
    const id=idOf(r.params.id),intervention=idOf(r.params.interventionId),status=txt(r.body.status,"Statut",30,true)!;
    if(!["planned","assigned","in_progress","completed","cancelled"].includes(status)) throw new HttpError(400,"Statut d'intervention invalide");
    const ro=await one(id,r);ensureWritable(ro);if(status==='in_progress')throw new HttpError(409,'Utilisez le démarrage de session pour commencer réellement les travaux');const completedSchedules=await workshopTransaction(r,async c=>{const[orders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(orders[0]?.status!=='in_progress')throw new HttpError(409,'Les travaux ne sont pas autorisés à ce statut');const[works]=await c.execute<RowDataPacket[]>("SELECT status FROM interventions WHERE id=? AND repair_order_id=? FOR UPDATE",[intervention,id]),work=works[0];if(!work)throw new HttpError(404,"Intervention introuvable");if(work.status===status&&status==='completed')return[];const allowed:Record<string,string[]>={planned:['assigned','cancelled'],assigned:['cancelled'],in_progress:['completed','cancelled']};if(!(allowed[work.status]??[]).includes(status))throw new HttpError(409,`Transition intervention ${work.status} → ${status} interdite`);const schedules=status==='completed'?await completeInterventionSchedules(c,intervention,r.user!.sub):[];await c.execute("UPDATE interventions SET status=? WHERE id=? AND repair_order_id=?",[status,intervention,id]);return schedules;});
    for(const scheduleId of completedSchedules)emitToAgency(String(ro.agency_id),'workshop:schedule-updated',{id:scheduleId,status:'completed'});
    void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'interventions'});res.json(await detail(id,r));
  }),
);
workshopRouter.post(
  "/repair-orders/:id/estimate-items/:estimateItemId/reserve",
  partsOrderAccess('parts.reservation.create'),
  asyncHandler(async(r,res)=>{
    const id=idOf(r.params.id),estimateId=idOf(r.params.estimateItemId),stockId=idOf(r.body.partStockId),ro=scopedPartsOrder(r);ensureWritable(ro,['received','waiting_approval','in_progress']);
    const reserved=await workshopTransactionRetry(r,async c=>{
      const[[order]]=await c.execute<RowDataPacket[]>('SELECT status,workflow_step FROM repair_orders WHERE id=? FOR UPDATE',[id]);
      const preparing=order?.status==='received'&&order.workflow_step==='OR01';
      if(!preparing&&!['waiting_approval','in_progress'].includes(String(order?.status)))throw new HttpError(409,'La préparation exige un devis accepté ou un OR en cours');
      const[estimates]=await c.execute<RowDataPacket[]>('SELECT * FROM repair_order_estimate_items WHERE id=? AND repair_order_id=? FOR UPDATE',[estimateId,id]);const estimate=estimates[0];if(!estimate||estimate.item_type!=='part'||!estimate.part_id)throw new HttpError(404,'Pièce estimative introuvable');
      const[approvals]=await c.execute<RowDataPacket[]>('SELECT approved FROM repair_approvals WHERE repair_order_id=? ORDER BY recorded_at DESC LIMIT 1 FOR UPDATE',[id]);if(!approvals[0]?.approved)throw new HttpError(409,'Une acceptation client est obligatoire');
      const[existing]=await c.execute<RowDataPacket[]>('SELECT id,location_id,status FROM part_reservations WHERE estimate_item_id=? FOR UPDATE',[estimateId]);if(existing[0])return{id:existing[0].id,locationId:existing[0].location_id,status:existing[0].status};
      const stock=await lockPartStockById(c,stockId,String(estimate.part_id),String(ro.agency_id));await assertRepairWarehouse(c,stock,String(ro.agency_id));const quantity=Number(estimate.quantity);
      if(Number(stock.current_stock)-Number(stock.reserved_stock)<quantity)throw new HttpError(409,'Stock disponible insuffisant pour la quantité autorisée');
      await c.execute('UPDATE part_stocks SET reserved_stock=reserved_stock+? WHERE id=?',[quantity,stock.id]);
      const[x]=await c.execute<ResultSetHeader>("INSERT INTO part_reservations(repair_order_id,part_id,agency_id,location_id,part_stock_id,quantity,estimate_item_id,created_by)VALUES(?,?,?,?,?,?,?,?)",[id,estimate.part_id,ro.agency_id,stock.location_id,stock.id,quantity,estimateId,r.user!.sub]);
      await c.execute('UPDATE sav_part_request_items SET quantity_prepared=GREATEST(quantity_prepared,?) WHERE estimate_item_id=?',[quantity,estimateId]);
      await c.execute("UPDATE sav_part_requests r SET status=CASE WHEN NOT EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_prepared<i.quantity_requested) THEN 'PREPARED' ELSE 'PARTIALLY_PREPARED' END WHERE EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.estimate_item_id=?)",[estimateId]);
      await c.execute("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,reference_type,reference_id,reason,performed_by)VALUES(?,?,?,'reservation',?,'repair_order',?,'Réservation chiffrage accepté',?)",[estimate.part_id,ro.agency_id,stock.location_id,quantity,id,r.user!.sub]);return{id:x.insertId,locationId:stock.location_id,status:'reserved'};
    });
    emitToAgency(String(ro.agency_id),'parts:stock-changed',{repairOrderId:id,agencyId:String(ro.agency_id),locationId:reserved.locationId});res.status(201).json({id:String(reserved.id),status:reserved.status});
  }),
);
workshopRouter.post(
  "/repair-orders/:id/parts/reserve",
  partsOrderAccess('parts.reservation.create'),
  asyncHandler(async (r,res)=>{
    const id=idOf(r.params.id),part=idOf(r.body.partId),qty=Number(r.body.quantity),ro=scopedPartsOrder(r),location=r.body.locationId?idOf(r.body.locationId):null,key=requestKey(r.body.requestKey);ensureWritable(ro,['diagnosis','waiting_approval','in_progress']);
    const[acceptedPart]=await query<RowDataPacket[]>("SELECT e.id FROM repair_order_estimate_items e JOIN repair_approvals a ON a.repair_order_id=e.repair_order_id AND a.approved=TRUE WHERE e.repair_order_id=? AND e.item_type='part' LIMIT 1",[id]);if(acceptedPart)throw new HttpError(409,'Réservez les pièces depuis le chiffrage accepté');
    if(!Number.isFinite(qty)||qty<=0) throw new HttpError(400,"Quantité invalide");
    const reserved=await workshopTransactionRetry(r,async c=>{
      const[orderLock]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(!['diagnosis','waiting_approval','in_progress'].includes(String(orderLock[0]?.status)))throw new HttpError(409,'Les réservations sont gelées pour cet OR');
      if(key){await c.execute('SELECT id FROM repair_orders WHERE id=? FOR UPDATE',[id]);const[existing]=await c.execute<RowDataPacket[]>('SELECT id,part_id,part_stock_id,quantity,location_id,status FROM part_reservations WHERE repair_order_id=? AND request_key=? FOR UPDATE',[id,key]);if(existing[0]){if(String(existing[0].part_id)!==part||Number(existing[0].quantity)!==qty||r.body.partStockId&&String(existing[0].part_stock_id)!==String(r.body.partStockId))throw new HttpError(409,'Clé de réservation déjà utilisée avec un contenu différent');return{id:existing[0].id,locationId:existing[0].location_id,status:existing[0].status}}}
      const stock=r.body.partStockId?await lockPartStockById(c,idOf(r.body.partStockId),part,String(ro.agency_id)):await lockPartStock(c,part,String(ro.agency_id),location);
      await assertRepairWarehouse(c,stock,String(ro.agency_id));
      if(r.body.locationId&&String(stock.location_id)!==String(r.body.locationId))throw new HttpError(400,'Emplacement et stock incohérents');
      if(Number(stock.current_stock)-Number(stock.reserved_stock)<qty) throw new HttpError(409,"Stock disponible insuffisant");
      await c.execute("UPDATE part_stocks SET reserved_stock=reserved_stock+? WHERE id=?",[qty,stock.id]);
      const [x]=await c.execute<ResultSetHeader>("INSERT INTO part_reservations(repair_order_id,part_id,agency_id,location_id,part_stock_id,quantity,created_by,request_key)VALUES(?,?,?,?,?,?,?,?)",[id,part,ro.agency_id,stock.location_id,stock.id,qty,r.user!.sub,key]);
      await c.execute("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,reference_type,reference_id,reason,performed_by)VALUES(?,?,?,'reservation',?,'repair_order',?,'Réservation OR',?)",[part,ro.agency_id,stock.location_id,qty,id,r.user!.sub]);
      return {id:x.insertId,locationId:stock.location_id,status:'reserved'};
    });
    emitToAgency(String(ro.agency_id),"parts:stock-changed",{repairOrderId:id,partId:part,agencyId:String(ro.agency_id),locationId:reserved.locationId}); res.status(201).json({id:String(reserved.id),status:reserved.status});
  }),
);
workshopRouter.patch(
  "/repair-orders/:id/parts/reservations/:reservationId",
  partsOrderAccess(reservationMutationPermission),
  asyncHandler(async (r,res)=>{
    const id=idOf(r.params.id),reservation=idOf(r.params.reservationId),status=txt(r.body.status,"Statut",20,true)!;
    if(!["consumed","released"].includes(status)) throw new HttpError(400,"Action de réservation invalide");
    const ro=scopedPartsOrder(r);if(status==='consumed'&&ro.status==='received')throw new HttpError(409,"Démarrez les travaux de l'ordre de réparation avant d'enregistrer la consommation des pièces");ensureWritable(ro,['diagnosis','waiting_approval','in_progress']);
    const businessConfig=await getEffectiveBusinessSettings(String(ro.agency_id));
    const changed=await workshopTransaction(r,async c=>{
      const[lockedOrders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(!['diagnosis','waiting_approval','in_progress'].includes(String(lockedOrders[0]?.status)))throw new HttpError(409,'Les mouvements de réservation sont gelés pour cet OR');
      const [rows]=await c.execute<RowDataPacket[]>("SELECT * FROM part_reservations WHERE id=? AND repair_order_id=? AND status='reserved' FOR UPDATE",[reservation,id]);
      const x=rows[0]; if(!x) throw new HttpError(404,"Réservation active introuvable");
      if(!x.part_stock_id)throw new HttpError(409,"Réservation historique non affectée à un emplacement; affectez-la avant traitement");
      const [stocks]=await c.execute<RowDataPacket[]>("SELECT * FROM part_stocks WHERE id=? AND part_id=? AND agency_id=? FOR UPDATE",[x.part_stock_id,x.part_id,ro.agency_id]);
      const stock=stocks[0];if(!stock)throw new HttpError(409,"Stock réservé introuvable");if(status==='consumed')await assertRepairWarehouse(c,stock,String(ro.agency_id));
      let requestItem:RowDataPacket|undefined;if(x.estimate_item_id){const[requestItems]=await c.execute<RowDataPacket[]>('SELECT * FROM sav_part_request_items WHERE estimate_item_id=? FOR UPDATE',[x.estimate_item_id]);requestItem=requestItems[0]}
      let pendingReturnQuantity=0;
      if(requestItem&&status==='consumed'){
        const [pendingReturns]=await c.execute<RowDataPacket[]>(`
          SELECT ret.quantity FROM sav_part_returns ret JOIN sav_part_delivery_items di ON di.id=ret.delivery_item_id
          WHERE di.request_item_id=? AND ret.status IN ('DECLARED','HANDED_OVER') FOR SHARE`,[requestItem.id]);
        pendingReturnQuantity=pendingReturns.reduce((sum,row)=>sum+Number(row.quantity),0);
      }
      const receivedAvailable=requestItem
        ?Number(requestItem.quantity_received)-Number(requestItem.quantity_consumed)-Number(requestItem.quantity_returned)-pendingReturnQuantity
        :null;
      const reservedRemaining=Math.max(0,Number(x.quantity)-Number(x.dispatched_quantity??0));
      const remaining=status==='released'&&requestItem?reservedRemaining:requestItem?receivedAvailable!:Number(x.quantity)-Number(x.consumed_quantity??0),processed=status==='consumed'&&x.estimate_item_id?Number(r.body.quantity??remaining):remaining;if(!Number.isFinite(processed)||processed<=0||processed>remaining)throw new HttpError(409,requestItem&&status==='consumed'?'La quantité consommée dépasse la quantité physiquement reçue et non utilisée':'La quantité traitée dépasse la quantité autorisée restante');
      if(!requestItem&&(Number(stock.reserved_stock)<remaining||(status==='consumed'&&Number(stock.current_stock)<processed))||requestItem&&status==='released'&&Number(stock.reserved_stock)<reservedRemaining)throw new HttpError(409,"Cohérence du stock réservé invalide");
      const released=status==='released'?(requestItem?reservedRemaining:remaining):processed,nextConsumed=Number(x.consumed_quantity??0)+(status==='consumed'?processed:0),nextStatus=status==='released'?'released':nextConsumed>=Number(x.quantity)?'consumed':'reserved';
      if(requestItem){if(status==='released'&&released)await c.execute('UPDATE part_stocks SET reserved_stock=reserved_stock-? WHERE id=?',[released,x.part_stock_id]);if(status==='consumed')await c.execute('UPDATE sav_part_request_items SET quantity_consumed=quantity_consumed+? WHERE id=?',[processed,requestItem.id]);}
      else await c.execute("UPDATE part_stocks SET reserved_stock=reserved_stock-?,current_stock=current_stock-? WHERE id=?",[released,status==='consumed'?processed:0,x.part_stock_id]);
      await c.execute("UPDATE part_reservations SET status=?,consumed_quantity=? WHERE id=?",[nextStatus,nextConsumed,reservation]);
      if(status==='consumed'){
        const [parts]=x.estimate_item_id?await c.execute<RowDataPacket[]>('SELECT description name,unit_price sale_price,tax_rate,quantity,discount FROM repair_order_estimate_items WHERE id=? AND repair_order_id=? FOR UPDATE',[x.estimate_item_id,id]):await c.execute<RowDataPacket[]>("SELECT name,sale_price FROM parts WHERE id=?",[x.part_id]);
        const part=parts[0],price=Number(part?.sale_price??0),tax=Number(part?.tax_rate??businessConfig.vatRate);
        const approvedQuantity=Number(part?.quantity??0),approvedDiscount=Number(part?.discount??0);
        const cumulative=(quantity:number)=>approvedQuantity>0?money(approvedDiscount*Math.min(quantity,approvedQuantity)/approvedQuantity):0;
        const discount=money(cumulative(nextConsumed)-cumulative(Number(x.consumed_quantity??0)));
        await c.execute("INSERT INTO repair_order_items(repair_order_id,part_id,part_stock_id,estimate_item_id,item_type,description,quantity,unit_price,discount,tax_rate,line_total)VALUES(?,?,?,?,'part',?,?,?,?,?,?) ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity),discount=discount+VALUES(discount),line_total=line_total+VALUES(line_total)",[id,x.part_id,x.part_stock_id,x.estimate_item_id??null,part?.name??`Pièce ${x.part_id}`,processed,price,discount,tax,money(processed*price-discount)]);
      }
      if(!requestItem||status==='released')await c.execute("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,reference_type,reference_id,reason,performed_by)VALUES(?,?,?,?,?,'repair_order',?,?,?)",[x.part_id,ro.agency_id,x.location_id,status==='consumed'?'repair_order':'release',status==='consumed'?-processed:released,id,status==='consumed'?'Consommation OR':'Libération OR',r.user!.sub]);
      if(status==='consumed')await invalidateWarrantyAllocation(c,id,r.user!.sub);
      return {partId:String(x.part_id),locationId:x.location_id??null,status:nextStatus};
    });
    emitToAgency(String(ro.agency_id),"parts:stock-changed",{repairOrderId:id,agencyId:String(ro.agency_id),...changed}); res.json({id:reservation,status:changed.status});
  }),
);
workshopRouter.post('/repair-orders/:id/commercial-discounts',serviceAccess('service.order.invoice'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),order=await one(id,r),key=requestKey(r.body.requestKey);
  if(order.intervention_owner==='LCA')throw new HttpError(409,'Aucune remise commerciale pour une intervention interne');
  if(!key)throw new HttpError(400,'Clé de requête obligatoire');
  const reason=txt(r.body.reason,'Motif de remise',500,true),itemId=r.body.itemId==null?null:idOf(r.body.itemId);
  const action='workshop.commercial_discount.applied';
  const outcome=await workshopTransaction(r,async c=>{
    const [orders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? AND agency_id=? FOR UPDATE',[id,order.agency_id]);
    if(!orders[0])throw new HttpError(404,'Ordre de réparation introuvable');
    const [prior]=await c.execute<RowDataPacket[]>(`SELECT id FROM audit_logs WHERE entity_type='repair_order' AND entity_id=? AND action=?
      AND JSON_UNQUOTE(JSON_EXTRACT(new_values,'$.requestKey'))=? LIMIT 1`,[id,action,key]);
    if(prior[0])return {duplicate:true};
    if(orders[0].status!=='in_progress')throw new HttpError(409,'Les remises supplémentaires sont possibles pendant les travaux, avant le contrôle qualité');
    const [items]=await c.execute<RowDataPacket[]>(`SELECT id,line_total FROM repair_order_items WHERE repair_order_id=? AND status='active'${itemId?' AND id=?':''} ORDER BY id FOR UPDATE`,itemId?[id,itemId]:[id]);
    if(!items.length)throw new HttpError(409,'Aucune ligne facturable éligible');
    const shares=allocateCommercialDiscount(items.map(item=>Number(item.line_total)),r.body.discount,r.body.discountPercent);
    const amount=money(shares.reduce((sum,share)=>sum+share,0));
    if(amount<=0)throw new HttpError(400,'La remise supplémentaire doit être positive');
    for(const [index,item] of items.entries()){
      const share=shares[index]!;
      if(share>0)await c.execute('UPDATE repair_order_items SET discount=discount+?,line_total=line_total-? WHERE id=?',[share,share,item.id]);
    }
    await invalidateWarrantyAllocation(c,id,r.user!.sub);
    await writeAudit(c,r,{module:'workshop',entityType:'repair_order',entityId:id,action,
      newValues:{requestKey:key,reason,itemId,amount,mode:r.body.discountPercent==null?'MONTANT':'POURCENTAGE',input:r.body.discountPercent??r.body.discount,
        lines:items.map((item,index)=>({id:String(item.id),share:shares[index]})).filter(line=>line.share!>0)},
    });
    return {duplicate:false,amount};
  });
  if(!outcome.duplicate)void emitScopedRepairOrder(String(order.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(order.agency_id),section:'commercial-discount'});
  res.json(outcome);
}));
workshopRouter.post(
  "/repair-orders/:id/invoice",
  serviceAccess('service.order.invoice'),
  requirePermission('billing.invoice.create'),
  requirePermission('billing.invoice.issue'),
  asyncHandler(async (r,res)=>{
    const id=idOf(r.params.id),ro=await one(id,r);
    if(ro.intervention_owner==='LCA')throw new HttpError(409,'Une intervention interne ne produit aucune facture commerciale');
    const [grouped]=await query<RowDataPacket[]>('SELECT reception_group_id FROM service_diagnostics WHERE repair_order_id=? AND reception_group_id IS NOT NULL',[id]);
    if(grouped)throw new HttpError(409,'La facture de cet OR appartient à la réception groupée');
    if(!await permissionCoversAgency(r,'billing.invoice.create',String(ro.agency_id))||!await permissionCoversAgency(r,'billing.invoice.issue',String(ro.agency_id)))throw new HttpError(403,'Périmètre Billing insuffisant pour cette agence');
    if(!["ready","invoiced"].includes(ro.status)) throw new HttpError(409,"L'OR doit être prêt avant facturation");
    const businessConfig=await getEffectiveBusinessSettings(String(ro.agency_id));
    const invoiceId=await workshopTransaction(r,async c=>{
      const [lockedOrders]=await c.execute<RowDataPacket[]>("SELECT status,diagnostic_deduction_ht,diagnostic_deduction_source_id FROM repair_orders WHERE id=? AND agency_id=? FOR UPDATE",[id,ro.agency_id]);
      if(!lockedOrders[0]||!["ready","invoiced"].includes(String(lockedOrders[0].status)))throw new HttpError(409,"L'OR n'est plus disponible pour facturation");
      const [existing]=await c.execute<RowDataPacket[]>("SELECT id FROM invoices WHERE repair_order_id=? AND status<>'cancelled'",[id]);
      if(existing[0]) return existing[0].id;
      const [actualItems]=await c.execute<RowDataPacket[]>("SELECT i.*,COALESCE(a.manufacturer_share_ht,0) manufacturer_share_ht FROM repair_order_items i LEFT JOIN repair_order_warranty_allocations a ON a.repair_order_item_id=i.id WHERE i.repair_order_id=? AND i.status='active' FOR UPDATE",[id]);
      const[unregularized]=await c.execute<RowDataPacket[]>(`SELECT i.id FROM sav_part_request_items i JOIN sav_part_requests request ON request.id=i.request_id WHERE request.repair_order_id=? AND (i.quantity_received+i.quantity_cancelled<>i.quantity_requested OR i.quantity_delivered<>i.quantity_received OR i.quantity_received<>i.quantity_consumed+i.quantity_returned) LIMIT 1 FOR UPDATE`,[id]);if(unregularized[0])throw new HttpError(409,'Les pièces reçues non consommées doivent être retournées avant facturation');
      const[warranties]=await c.execute<RowDataPacket[]>("SELECT * FROM repair_order_warranties WHERE repair_order_id=? FOR UPDATE",[id]),warranty=warranties[0];
      if(warranty?.decision_status==='PENDING')throw new HttpError(409,'La décision garantie est encore en attente');
      if(warranty?.decision_status==='APPROVED'&&warranty.allocation_status!=='CONFIRMED')throw new HttpError(409,'La ventilation garantie doit être confirmée avant facturation');
      const allocated=warranty?.decision_status==='APPROVED';
      const split=actualItems.map(item=>{const line=Number(item.line_total),rate=Number(item.tax_rate),manufacturerHt=allocated?Number(item.manufacturer_share_ht):0;if(manufacturerHt<0||manufacturerHt>line+.001)throw new HttpError(409,'Ventilation garantie incohérente');const lineTax=money(line*rate/100),manufacturerTax=line?money(lineTax*manufacturerHt/line):0,customerHt=money(line-manufacturerHt),commercialHt=money(Number(item.discount??0)*(line?customerHt/line:1));return{item,line,rate,lineTax,manufacturerHt,manufacturerTax,customerHt,commercialHt,customerTax:money(lineTax-manufacturerTax)}});
      const subtotal=money(split.reduce((s,x)=>s+x.customerHt,0)),commercial=money(split.reduce((s,x)=>s+x.commercialHt,0)),grossTax=money(split.reduce((s,x)=>s+x.customerTax,0)),deduction=money(Math.min(Number(lockedOrders[0].diagnostic_deduction_ht??0),subtotal)),taxMode=String(ro.tax_mode??'TAXABLE'),taxRateSnapshot=taxMode==='TAX_EXEMPT'?0:Number(ro.tax_rate_snapshot??businessConfig.vatRate),deductionTax=money(deduction*taxRateSnapshot/100),tax=money(Math.max(0,grossTax-deductionTax)),total=money(Math.max(0,subtotal-deduction)+tax),realTotal=money(split.reduce((s,x)=>s+x.line+x.lineTax,0)),manufacturerSubtotal=money(split.reduce((s,x)=>s+x.manufacturerHt,0)),manufacturerTax=money(split.reduce((s,x)=>s+x.manufacturerTax,0)),manufacturerTotal=money(manufacturerSubtotal+manufacturerTax),no=await nextDocumentNumber(c,'FAC',String(ro.agency_id));
      const [inv]=await c.execute<ResultSetHeader>("INSERT INTO invoices(invoice_number,customer_id,agency_id,repair_order_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,tax_mode,price_input_mode,tax_rate_snapshot,created_by)VALUES(?,?,?,?,'workshop','issued',CURDATE(),?,?,?,?,?,?,?,'HT',?,?)",[no,ro.customer_id,ro.agency_id,id,money(subtotal+commercial),money(commercial+deduction),tax,total,total,businessConfig.currencyCode,taxMode,taxRateSnapshot,r.user!.sub]);
      for(const x of split.filter(x=>x.customerHt>.001||x.commercialHt>.001)){
        const wholeLine=x.manufacturerHt===0;
        const quantity=wholeLine?Number(x.item.quantity):1;
        const unitPrice=wholeLine?Number(x.item.unit_price):money(x.customerHt+x.commercialHt);
        await c.execute("INSERT INTO invoice_items(invoice_id,repair_order_item_id,part_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total)VALUES(?,?,?,?,?,?,?,?,?,?)",
          [inv.insertId,x.item.id,x.item.part_id,x.item.description,quantity,unitPrice,x.commercialHt,x.rate,x.customerTax,x.customerHt]);
      }
      if(deduction>.001)await c.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total,source_type,source_id)VALUES(?,'Déduction des frais de diagnostic',1,0,?,?,-?,0,'DIAGNOSTIC_DEDUCTION',?)",[inv.insertId,deduction,taxRateSnapshot,deductionTax,lockedOrders[0].diagnostic_deduction_source_id]);
      if(total<=.001&&!split.some(x=>x.customerHt>.001||x.commercialHt>.001))await c.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total)VALUES(?,?,1,0,0,0,0,0)",[inv.insertId,allocated?'Récapitulatif atelier — prise en charge constructeur intégrale':'Récapitulatif atelier — aucun montant à régler']);
      if(allocated&&manufacturerTotal>.001){if(!warranty.provider_id)throw new HttpError(409,'Constructeur de garantie obligatoire');const claimNo=await nextDocumentNumber(c,'GAR',String(ro.agency_id));const[claim]=await c.execute<ResultSetHeader>("INSERT INTO warranty_claims(claim_number,warranty_id,provider_id,agency_id,status,subtotal,tax_total,total,balance_due,currency_code,reference,created_by)VALUES(?,?,?,?, 'issued',?,?,?,?,?,?,?)",[claimNo,warranty.id,warranty.provider_id,ro.agency_id,manufacturerSubtotal,manufacturerTax,manufacturerTotal,manufacturerTotal,businessConfig.currencyCode,warranty.authorization_reference,r.user!.sub]);for(const x of split.filter(x=>x.manufacturerHt>.001))await c.execute("INSERT INTO warranty_claim_items(claim_id,repair_order_item_id,description,item_type,quantity_snapshot,real_line_total_ht,tax_rate_snapshot,manufacturer_share_ht,manufacturer_tax,manufacturer_total)VALUES(?,?,?,?,?,?,?,?,?,?)",[claim.insertId,x.item.id,x.item.description,x.item.item_type,x.item.quantity,x.line,x.rate,x.manufacturerHt,x.manufacturerTax,money(x.manufacturerHt+x.manufacturerTax)]);}
      await c.execute("UPDATE repair_orders SET status='invoiced',actual_total=? WHERE id=?",[realTotal,id]);
      await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,?,'invoiced','Facture atelier émise',?)",[id,ro.status,r.user!.sub]); return inv.insertId;
    });
    void emitScopedRepairOrder(String(ro.agency_id),"workshop:invoiced",{repairOrderId:id,invoiceId:String(invoiceId)});
    emitToAgency(String(ro.agency_id),"billing:invoice-created",{invoiceId:String(invoiceId),repairOrderId:id,source:'workshop'});
    await requireBusinessArchive(`invoice:${invoiceId}:issued`,()=>archiveInvoice(String(invoiceId),r.user!.sub));
    res.status(201).json({id:String(invoiceId)});
  }),
);
workshopRouter.post('/repair-orders/:id/quality-control',serviceAccess('service.order.quality_control'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),ro=await one(id,r);if(ro.status!=='quality_control')throw new HttpError(409,'OR non disponible pour le contrôle qualité');
  const result=String(r.body.result??'');if(!['passed','failed'].includes(result))throw new HttpError(400,'Résultat du contrôle qualité invalide');
  const checks=['plannedWorkCompleted','defectCorrected','noLeaks','levelsChecked','cleanlinessChecked'];if(result==='passed'&&!checks.every(k=>r.body[k]===true))throw new HttpError(400,'Toutes les vérifications obligatoires doivent être validées');
  const reason=txt(r.body.reason,'Motif',500,result==='failed');
  const completed=await workshopTransaction(r,async c=>{
    const[orders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(orders[0]?.status!=='quality_control')throw new HttpError(409,'OR non disponible pour le contrôle qualité');
    const[entries]=await c.execute<RowDataPacket[]>("SELECT COUNT(*) total FROM repair_order_status_history WHERE repair_order_id=? AND new_status='quality_control' FOR UPDATE",[id]);
    const[controls]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM repair_quality_controls WHERE repair_order_id=? FOR UPDATE',[id]);if(Number(controls[0]?.total??0)>=Math.max(1,Number(entries[0]?.total??0)))throw new HttpError(409,'Le contrôle qualité de cette étape a déjà été enregistré');
    const[grouped]=await c.execute<RowDataPacket[]>('SELECT reception_group_id FROM service_diagnostics WHERE repair_order_id=? AND reception_group_id IS NOT NULL FOR UPDATE',[id]);
    const groupId=grouped[0]?.reception_group_id==null?null:String(grouped[0].reception_group_id);
    const marks=result==='passed'?await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_QUALITY_CONTROL',agencyId:String(ro.agency_id),actorId:r.user!.sub},c):null;const invoiceMarks=result==='passed'&&!groupId&&ro.intervention_owner!=='LCA'?await resolveMandatoryDocumentMarks({documentType:'INVOICE',agencyId:String(ro.agency_id),actorId:r.user!.sub},c):null;
    await c.execute('INSERT INTO repair_quality_controls(repair_order_id,planned_work_completed,defect_corrected,road_test_performed,no_leaks,levels_checked,cleanliness_checked,result,reason,observations,controlled_by)VALUES(?,?,?,?,?,?,?,?,?,?,?)',[id,Boolean(r.body.plannedWorkCompleted),Boolean(r.body.defectCorrected),Boolean(r.body.roadTestPerformed),Boolean(r.body.noLeaks),Boolean(r.body.levelsChecked),Boolean(r.body.cleanlinessChecked),result,reason,txt(r.body.observations,'Observations',5000),r.user!.sub]);
    if(result==='failed'){await c.execute("UPDATE repair_orders SET status='in_progress',workflow_step=IF(workflow_step IS NULL,NULL,'OR02'),workflow_version=workflow_version+1 WHERE id=?",[id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'quality_control','in_progress',?,?)",[id,reason,r.user!.sub]);if(ro.workflow_step)await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR04','OR02','QUALITY_FAILED',?,?)",[ro.agency_id,id,reason,r.user!.sub]);return null}
    if(ro.workflow_step){await c.execute("UPDATE repair_orders SET workflow_step='OR05',workflow_version=workflow_version+1 WHERE id=?",[id]);await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR04','OR05','QUALITY_PASSED',?,?)",[ro.agency_id,id,txt(r.body.observations,'Observations',5000),r.user!.sub])}
    if(groupId||ro.intervention_owner==='LCA'){await c.execute("UPDATE repair_orders SET status='ready' WHERE id=?",[id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by) VALUES(?,'quality_control','ready',?,?)",[id,ro.intervention_owner==='LCA'?'Contrôle qualité validé — intervention interne':'Contrôle qualité validé — en attente de la facture globale',r.user!.sub]);return{invoiceId:null,marks,invoiceMarks:null};}
    const invoiceId=await generateWorkshopInvoice(c,{repairOrderId:id,agencyId:String(ro.agency_id),customerId:String(ro.customer_id),actorId:r.user!.sub,previousStatus:'quality_control'});
    return {invoiceId,marks,invoiceMarks};
  });
  if(completed){const {invoiceId,marks,invoiceMarks}=completed;if(invoiceId){void emitScopedRepairOrder(String(ro.agency_id),'workshop:invoiced',{repairOrderId:id,invoiceId});emitToAgency(String(ro.agency_id),'billing:invoice-created',{invoiceId,repairOrderId:id,source:'workshop'});await requireBusinessArchive(`invoice:${invoiceId}:issued`,()=>archiveInvoice(invoiceId,r.user!.sub,invoiceMarks))}await requireBusinessArchive(`repair-order:${id}:quality-control`,()=>archiveRepairQualityControl(id,r.user!.sub,marks));await requireBusinessArchive(`repair-order:${id}:official-summary`,()=>archiveOfficialRepairSummary(id,r,marks!))}
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'quality-control',result});res.status(201).json(await detail(id,r));
}));
workshopRouter.post('/repair-orders/:id/workflow/finalize',serviceAccess('service.order.ready'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),ro=await one(id,r);
  const outcome=await workshopTransaction(r,async c=>{
    const [orders]=await c.execute<RowDataPacket[]>('SELECT workflow_step,status FROM repair_orders WHERE id=? FOR UPDATE',[id]),order=orders[0];
    if(!order)throw new HttpError(404,'Ordre de réparation introuvable');
    const [groups]=await c.execute<RowDataPacket[]>('SELECT reception_group_id FROM service_diagnostics WHERE repair_order_id=? AND reception_group_id IS NOT NULL FOR UPDATE',[id]);
    const groupId=groups[0]?.reception_group_id==null?null:String(groups[0].reception_group_id);
    if(order.workflow_step!=='COMPLETED'){
      if(order.workflow_step!=='OR05')throw new HttpError(409,'Le récapitulatif final OR05 n’est pas actif');
      if(groupId||ro.intervention_owner==='LCA'?order.status!=='ready':order.status!=='invoiced')throw new HttpError(409,'Le contrôle qualité et la finalisation applicable ne sont pas terminés');
      await c.execute("UPDATE repair_orders SET workflow_step='COMPLETED',finalization_notes=?,workflow_version=workflow_version+1 WHERE id=?",[txt(r.body.notes,'Récapitulatif final',5000),id]);
      await c.execute("INSERT INTO service_workflow_history(agency_id,entity_type,entity_id,from_step,to_step,action_code,note,changed_by)VALUES(?,'REPAIR_ORDER',?,'OR05','COMPLETED','ORDER_FINALIZED',?,?)",[ro.agency_id,id,txt(r.body.notes,'Récapitulatif final',5000),r.user!.sub]);
    }
    if(ro.intervention_owner==='LCA'){
      const[unreturned]=await c.execute<RowDataPacket[]>(`SELECT ri.id FROM sav_part_request_items ri JOIN sav_part_requests request ON request.id=ri.request_id WHERE request.repair_order_id=? AND (ri.quantity_received+ri.quantity_cancelled<>ri.quantity_requested OR ri.quantity_delivered<>ri.quantity_received OR ri.quantity_received<>ri.quantity_consumed+ri.quantity_returned) LIMIT 1 FOR UPDATE`,[id]);
      if(unreturned[0])throw new HttpError(409,'Les pièces non consommées doivent être retournées avant la finalisation interne');
    }else await createSavPartsInternalDraft(c,{repairOrderId:id,agencyId:String(ro.agency_id),actorId:r.user!.sub});
    if(!groupId)return{invoiceId:null as string|null,invoiceMarks:null};
    const [group]=await c.execute<RowDataPacket[]>('SELECT id,customer_id,agency_id,quotation_status FROM service_reception_groups WHERE id=? FOR UPDATE',[groupId]);
    if(group[0]?.quotation_status!=='ACCEPTED')throw new HttpError(409,'Le devis global doit être accepté');
    const [prior]=await c.execute<RowDataPacket[]>('SELECT id FROM invoices WHERE service_reception_group_id=? FOR UPDATE',[groupId]);
    if(prior[0])return{invoiceId:String(prior[0].id),invoiceMarks:null};
    const [progress]=await c.execute<RowDataPacket[]>(`SELECT COUNT(*) total, SUM(ro.workflow_step='COMPLETED' AND ro.status='ready') ready_count
      FROM service_diagnostics d JOIN repair_orders ro ON ro.id=d.repair_order_id WHERE d.reception_group_id=? FOR UPDATE`,[groupId]);
    if(Number(progress[0]?.total)<2||Number(progress[0]?.ready_count)!==Number(progress[0]?.total))return{invoiceId:null as string|null,invoiceMarks:null};
    const invoiceMarks=await resolveMandatoryDocumentMarks({documentType:'INVOICE',agencyId:String(ro.agency_id),actorId:r.user!.sub},c);
    const invoiceId=await generateGroupedWorkshopInvoice(c,{groupId,agencyId:String(ro.agency_id),customerId:String(group[0].customer_id),actorId:r.user!.sub});
    return{invoiceId,invoiceMarks};
  });
  if(outcome.invoiceId){await requireBusinessArchive(`invoice:${outcome.invoiceId}:issued`,()=>archiveInvoice(outcome.invoiceId!,r.user!.sub,outcome.invoiceMarks));emitToAgency(String(ro.agency_id),'billing:invoice-created',{invoiceId:outcome.invoiceId,receptionGroupId:ro.reception_group_id,source:'workshop'});}
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),workflowStep:'COMPLETED'});
  res.json(await detail(id,r));
}));
async function handoverInternalLcaOrder(r:Request,res:any,id:string,ro:RowDataPacket){
  if(r.body.vehicleReturned!==true)throw new HttpError(400,'Confirmez la restitution physique au stock');
  const mileage=r.body.mileageOut==null?null:Number(r.body.mileageOut);
  if(mileage!=null&&(!Number.isInteger(mileage)||mileage<Number(ro.mileage_in??0)))throw new HttpError(409,'Kilométrage de sortie incohérent');
  const outcome=await workshopTransactionRetry(r,async c=>{
    const[orders]=await c.execute<RowDataPacket[]>('SELECT status,workflow_step,vehicle_id,agency_id,intervention_owner,returned_to_stock_at FROM repair_orders WHERE id=? FOR UPDATE',[id]);
    const order=orders[0];
    if(!order||order.intervention_owner!=='LCA'||String(order.agency_id)!==String(ro.agency_id))throw new HttpError(404,'Intervention interne introuvable');
    if(order.returned_to_stock_at)return{duplicate:true,marks:undefined};
    if(order.status!=='ready'||order.workflow_step!=='COMPLETED')throw new HttpError(409,'Travaux, contrôle qualité et finalisation obligatoires avant restitution');
    const[quality]=await c.execute<RowDataPacket[]>("SELECT result FROM repair_quality_controls WHERE repair_order_id=? ORDER BY controlled_at DESC LIMIT 1 FOR UPDATE",[id]);
    if(quality[0]?.result!=='passed')throw new HttpError(409,'Contrôle qualité validé obligatoire');
    const[unreturned]=await c.execute<RowDataPacket[]>(`SELECT ri.id FROM sav_part_request_items ri JOIN sav_part_requests request ON request.id=ri.request_id WHERE request.repair_order_id=? AND (ri.quantity_received+ri.quantity_cancelled<>ri.quantity_requested OR ri.quantity_delivered<>ri.quantity_received OR ri.quantity_received<>ri.quantity_consumed+ri.quantity_returned) LIMIT 1 FOR UPDATE`,[id]);
    if(unreturned[0])throw new HttpError(409,'Consommations et retours de pièces non finalisés');
    const[invoices]=await c.execute<RowDataPacket[]>("SELECT id FROM invoices WHERE repair_order_id=? AND status<>'cancelled' LIMIT 1",[id]);
    if(invoices[0])throw new HttpError(409,'Une facture commerciale incompatible est liée à cette intervention');
    const marks=await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_HANDOVER',agencyId:String(ro.agency_id),actorId:r.user!.sub},c);
    await c.execute('INSERT INTO repair_order_handovers(repair_order_id,customer_name,mileage_out,observations,signature_data,handed_over_by)VALUES(?,?,?,?,NULL,?)',[id,'La Congolaise de l’Automobile (LCA)',mileage,txt(r.body.observations,'Observations',5000),r.user!.sub]);
    await synchronizeVehicleMileageAtHandover(c,{vehicleId:String(order.vehicle_id),repairOrderId:id,mileage,userId:r.user!.sub});
    await c.execute("UPDATE repair_orders SET status='closed',closed_at=NOW(),returned_to_stock_at=NOW() WHERE id=?",[id]);
    await c.execute('UPDATE service_diagnostics SET returned_to_stock_at=NOW() WHERE repair_order_id=? AND intervention_owner=\'LCA\'',[id]);
    await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'ready','closed','Restitution physique de l’intervention interne',?)",[id,r.user!.sub]);
    return{duplicate:false,marks};
  });
  await requireBusinessArchive(internalInterventionBonSource(id),()=>archiveInternalInterventionBon(id,r.user!.sub,outcome.marks));
  void emitScopedRepairOrder(String(ro.agency_id),'workshop:status',{id,repairOrderId:id,agencyId:String(ro.agency_id),status:'closed'});
  res.status(outcome.duplicate?200:201).json(await detail(id,r));
}
workshopRouter.get('/repair-orders/:id/official-summary/pdf',serviceAccess('service.order.view'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),ro=await one(id,r);
  const[control]=await query<RowDataPacket[]>("SELECT id FROM repair_quality_controls WHERE repair_order_id=? AND result='passed' ORDER BY controlled_at DESC,id DESC LIMIT 1",[id]);
  if(!control)throw new HttpError(409,'La fiche OR est disponible après validation du contrôle qualité');
  const pdf=await historicalBusinessPdf(officialRepairSummarySource(id,String(control.id)));
  if(!pdf)throw new HttpError(409,'Fiche OR officielle non encore archivée');
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition',`inline; filename="fiche-ordre-reparation-${ro.order_number}.pdf"`);
  res.send(pdf);
}));
workshopRouter.get('/repair-orders/:id/internal-bon/pdf',serviceAccess('service.order.view'),asyncHandler(async(r,res)=>{
  const id=idOf(r.params.id),ro=await one(id,r);
  if(ro.intervention_owner!=='LCA')throw new HttpError(404,'Bon d’intervention interne introuvable');
  const pdf=await historicalBusinessPdf(internalInterventionBonSource(id));
  if(!pdf)throw new HttpError(409,'Bon d’intervention interne non encore archivé');
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition',`inline; filename="bon-intervention-interne-${ro.order_number}.pdf"`);
  res.send(pdf);
}));
workshopRouter.post('/repair-orders/:id/handover',serviceAccess('service.order.handover'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r);if(ro.intervention_owner==='LCA')return handoverInternalLcaOrder(r,res,id,ro);if(ro.status==='delivered'||ro.status==='closed'){await requireBusinessArchive(`repair-order:${id}:handover`,()=>archiveRepairHandover(id,r.user!.sub));return res.json(await detail(id,r))}if(ro.status!=='invoiced')throw new HttpError(409,"L'OR doit être facturé avant la remise");const customer=txt(r.body.customerName,'Client',200,true)!,signature=null,mileage=r.body.mileageOut==null?null:Number(r.body.mileageOut);if(mileage!=null&&(!Number.isInteger(mileage)||mileage<Number(ro.mileage_in??0)))throw new HttpError(409,'Le kilométrage de sortie doit être supérieur ou égal au kilométrage d’entrée');const marks=await workshopTransaction(r,async c=>{const [locked]=await c.execute<RowDataPacket[]>("SELECT status,customer_id,vehicle_id FROM repair_orders WHERE id=? FOR UPDATE",[id]);if(locked[0]?.status!=='invoiced')throw new HttpError(409,'Remise déjà traitée ou statut incompatible');if(String(locked[0].customer_id)!==String(ro.customer_id)||String(locked[0].vehicle_id)!==String(ro.vehicle_id))throw new HttpError(409,'Cohérence client/véhicule invalide');const[quality]=await c.execute<RowDataPacket[]>("SELECT result FROM repair_quality_controls WHERE repair_order_id=? ORDER BY controlled_at DESC LIMIT 1 FOR UPDATE",[id]);if(quality[0]?.result!=='passed')throw new HttpError(409,'Contrôle qualité validé obligatoire');const[invoices]=await c.execute<RowDataPacket[]>("SELECT id,status,balance_due FROM invoices WHERE (repair_order_id=? OR service_reception_group_id=(SELECT reception_group_id FROM service_diagnostics WHERE repair_order_id=?)) AND status<>'cancelled' ORDER BY id DESC LIMIT 1 FOR UPDATE",[id,id]);if(!invoices[0])throw new HttpError(409,'La facture atelier est absente');if(Number(invoices[0].balance_due)>.001){await assertPermission(r,'service.order.handover_unpaid');if(!await permissionCoversAgency(r,'service.order.handover_unpaid',String(ro.agency_id)))throw new HttpError(403,'Périmètre insuffisant pour une restitution avec impayé')}const[warrantyRows]=await c.execute<RowDataPacket[]>("SELECT w.decision_status,w.allocation_status,COALESCE(SUM(a.manufacturer_share_ht),0) manufacturer_ht,(SELECT COUNT(*) FROM warranty_claims wc WHERE wc.warranty_id=w.id AND wc.status<>'cancelled') claim_count FROM repair_order_warranties w LEFT JOIN repair_order_warranty_allocations a ON a.warranty_id=w.id WHERE w.repair_order_id=? GROUP BY w.id FOR UPDATE",[id]);const warranty=warrantyRows[0];if(warranty?.decision_status==='APPROVED'&&(warranty.allocation_status!=='CONFIRMED'||Number(warranty.manufacturer_ht)>.001&&!Number(warranty.claim_count)))throw new HttpError(409,'La prise en charge constructeur doit être confirmée et constituée avant la remise');const marks=await resolveMandatoryDocumentMarks({documentType:'WORKSHOP_HANDOVER',agencyId:String(ro.agency_id),actorId:r.user!.sub},c);await c.execute('INSERT INTO repair_order_handovers(repair_order_id,customer_name,mileage_out,observations,signature_data,handed_over_by)VALUES(?,?,?,?,?,?)',[id,customer,mileage,txt(r.body.observations,'Observations',5000),signature,r.user!.sub]);await synchronizeVehicleMileageAtHandover(c,{vehicleId:String(locked[0].vehicle_id),repairOrderId:id,mileage,userId:r.user!.sub});await c.execute("UPDATE repair_orders SET status='closed',closed_at=NOW() WHERE id=?",[id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,'invoiced','closed','Remise physique et clôture automatique',?)",[id,r.user!.sub]);return marks;});await requireBusinessArchive(`repair-order:${id}:handover`,()=>archiveRepairHandover(id,r.user!.sub,marks));void emitScopedRepairOrder(String(ro.agency_id),'workshop:status',{id,repairOrderId:id,agencyId:String(ro.agency_id),status:'closed'});res.status(201).json(await detail(id,r));}));
workshopRouter.patch('/repair-orders/:id/advisor',serviceAccess('service.order.assign_advisor'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),ro=await one(id,r),advisor=idOf(r.body.advisorId);ensureWritable(ro);await workshopTransaction(r,async c=>{await assertAdvisorCandidate(c,advisor,String(ro.agency_id));await c.execute('UPDATE repair_orders SET advisor_id=? WHERE id=?',[advisor,id]);await c.execute("INSERT INTO repair_order_status_history(repair_order_id,old_status,new_status,reason,changed_by)VALUES(?,?,?,'Réaffectation conseiller SAV',?)",[id,ro.status,ro.status,r.user!.sub]);});void emitToUserAgencyContext(advisor,String(ro.agency_id),'workshop:assigned',{repairOrderId:id,agencyId:String(ro.agency_id)}).catch(error=>console.error('[SAV] Notification de réaffectation indisponible',error));void emitScopedRepairOrder(String(ro.agency_id),'workshop:repair-order-updated',{repairOrderId:id,agencyId:String(ro.agency_id),section:'advisor'});res.json(await detail(id,r));}));
workshopRouter.post(
  "/repair-orders/:id/assign",
  serviceAccess('service.order.assign_technician'),
  workshopAssignmentAccess,
  asyncHandler(async (r, res) => {
    const id=idOf(r.params.id),ro=await one(id,r),bay=r.body.bayId?idOf(r.body.bayId):null,start=dateTime(r.body.startsAt,"Début"),end=dateTime(r.body.endsAt,"Fin");ensureWritable(ro);if(!await permissionCoversAgency(r,'workshop.plan',String(ro.agency_id))||!await permissionCoversAgency(r,'workshop.assign_technician',String(ro.agency_id))||bay&&!await permissionCoversAgency(r,'workshop.assign_bay',String(ro.agency_id)))throw new HttpError(403,'Périmètre d’affectation Atelier insuffisant');
    if(start>=end) throw new HttpError(400,"Le début doit précéder la fin");
    let assignedTechnician='';
    const scheduleId=await workshopTransaction(r,async c=>{
      const[lockedOrders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(lockedOrders[0]?.status!=='in_progress')throw new HttpError(409,'La planification est gelée pour cet OR');
      const tech=await resolveRepairTechnician(c,r.body.technicianId,String(ro.agency_id));assignedTechnician=tech;
      let bayCapacity=0;if(bay){const [bays]=await c.execute<RowDataPacket[]>("SELECT id,capacity FROM workshop_bays WHERE id=? AND agency_id=? AND status='available' FOR UPDATE",[bay,ro.agency_id]);if(!bays[0])throw new HttpError(400,"Pont indisponible dans cette agence");bayCapacity=Number(bays[0].capacity);}
      if(r.body.interventionId){const [i]=await c.execute<RowDataPacket[]>("SELECT id FROM interventions WHERE id=? AND repair_order_id=? FOR UPDATE",[idOf(r.body.interventionId),id]);if(!i[0])throw new HttpError(400,"Intervention étrangère à cet OR");}
      const [technicianCollisions]=await c.execute<RowDataPacket[]>("SELECT id FROM schedules WHERE agency_id=? AND status IN('planned','confirmed','in_progress') AND technician_id=? AND starts_at<? AND ends_at>? FOR UPDATE",[ro.agency_id,tech,end,start]);
      if(technicianCollisions[0]) throw new HttpError(409,"Technicien déjà occupé sur ce créneau");
      if(bay){const [bayCollisions]=await c.execute<RowDataPacket[]>("SELECT id FROM schedules WHERE agency_id=? AND status IN('planned','confirmed','in_progress') AND bay_id=? AND starts_at<? AND ends_at>? FOR UPDATE",[ro.agency_id,bay,end,start]);if(bayCollisions.length>=bayCapacity)throw new HttpError(409,"Capacité du pont atteinte sur ce créneau");}
      const [absences]=await c.execute<RowDataPacket[]>("SELECT id FROM technician_unavailabilities WHERE technician_id=? AND starts_at<? AND ends_at>? FOR UPDATE",[tech,end,start]);
      if(absences[0]) throw new HttpError(409,"Technicien indisponible sur ce créneau");
      const [x]=await c.execute<ResultSetHeader>(`INSERT INTO schedules(agency_id,technician_id,bay_id,repair_order_id,intervention_id,starts_at,ends_at,status,notes,created_by)VALUES(?,?,?,?,?,?,?,'confirmed',?,?)`,[ro.agency_id,tech,bay,id,r.body.interventionId??null,start,end,txt(r.body.notes,"Notes",2000),r.user!.sub]);
      await c.execute("INSERT INTO workshop_schedule_history(schedule_id,action,new_values,changed_by)VALUES(?,'created',JSON_OBJECT('technicianId',?,'bayId',?,'startsAt',?,'endsAt',?),?)",[x.insertId,tech,bay,start,end,r.user!.sub]);if(r.body.interventionId)await c.execute("UPDATE interventions SET technician_id=?,status=IF(status='planned','assigned',status) WHERE id=?",[tech,idOf(r.body.interventionId)]); return x.insertId;
    });
    emitToAgency(String(ro.agency_id), "workshop:assigned", {
      repairOrderId: id,
      technicianId: assignedTechnician,
    });
    res.status(201).json({ id: String(scheduleId) });
  }),
);
workshopRouter.get(
  "/workshop/technicians",
  workshopAuthorize('workshop.technicians.view'),
  asyncHandler(async (r, res) => {
    const agency=workshopAgencyFromQuery(r);
    const rows=await query<RowDataPacket[]>(
      `SELECT ep.id employee_profile_id,ep.user_id,eaa.agency_id,ep.employee_number employee_code,CONCAT_WS(' ',ep.first_name,ep.last_name) name,t.id technician_id,t.specialty,t.hourly_rate,t.available_hours_per_day,t.is_active technician_active,ep.employment_status,ep.is_workshop_technician FROM employee_profiles ep JOIN employee_agency_assignments eaa ON eaa.employee_profile_id=ep.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE' LEFT JOIN technicians t ON t.employee_profile_id=ep.id AND t.agency_id=eaa.agency_id WHERE ${r.query.includeInactive==='true'?'TRUE':"ep.employment_status='active' AND ep.is_workshop_technician=TRUE"} ORDER BY ep.last_name,ep.first_name`,
      [agency],
    );
    res.json(rows.map(row=>({id:row.technician_id&&row.technician_active?String(row.technician_id):`e:${row.employee_profile_id}`,employee_profile_id:String(row.employee_profile_id),user_id:row.user_id,agency_id:String(row.agency_id),employee_code:row.employee_code,name:row.name,specialty:row.specialty,hourly_rate:row.hourly_rate??0,available_hours_per_day:row.available_hours_per_day??8,is_active:Boolean(row.employment_status==='active'&&row.is_workshop_technician)})));
  }),
);
workshopRouter.get("/workshop/bays",workshopAuthorize('workshop.bay.view'),asyncHandler(async(r,res)=>{const s=workshopAgencyScope(r,'b');res.json(await query<RowDataPacket[]>(`SELECT b.*,EXISTS(SELECT 1 FROM work_sessions ws WHERE ws.bay_id=b.id AND ws.status IN('running','paused')) occupied_now FROM workshop_bays b WHERE ${s.sql} ORDER BY b.name`,s.p));}));
workshopRouter.post("/workshop/bays",workshopAuthorize('workshop.bay.manage'),asyncHandler(async(r,res)=>{if(workshopSupervisionOwnForbidden(r))throw new HttpError(403,'OWN ne permet pas de gérer les ponts');const agency=r.body.agencyId?idOf(r.body.agencyId):r.user!.agencyId!;await assertWorkshopAgencyScope(r,String(agency));const status=String(r.body.status??'available'),capacity=Number(r.body.capacity??1);if(!['available','maintenance','inactive'].includes(status))throw new HttpError(400,"Statut de pont invalide");if(!Number.isInteger(capacity)||capacity<1)throw new HttpError(400,"Capacité du pont invalide");const x=await execute("INSERT INTO workshop_bays(agency_id,name,bay_type,capacity,status)VALUES(?,?,?,?,?)",[agency,txt(r.body.name,"Nom",100,true),txt(r.body.bayType,"Type",100),capacity,status]);emitToAgency(String(agency),'workshop:resources-changed',{type:'bay'});res.status(201).json({id:String(x.insertId)});}));
workshopRouter.patch("/workshop/bays/:id",workshopAuthorize('workshop.bay.manage'),asyncHandler(async(r,res)=>{if(workshopSupervisionOwnForbidden(r))throw new HttpError(403,'OWN ne permet pas de gérer les ponts');const id=idOf(r.params.id),agency=r.body.agencyId?idOf(r.body.agencyId):r.user!.agencyId!;await assertWorkshopAgencyScope(r,String(agency));const status=txt(r.body.status,"Statut",20,true)!,capacity=r.body.capacity==null?null:Number(r.body.capacity);if(!['available','maintenance','inactive'].includes(status))throw new HttpError(400,"Statut de pont invalide");if(capacity!=null&&(!Number.isInteger(capacity)||capacity<1))throw new HttpError(400,"Capacité du pont invalide");if(status!=='available'){const[running]=await query<RowDataPacket[]>("SELECT id FROM work_sessions WHERE bay_id=? AND status IN('running','paused') LIMIT 1",[id]);if(running?.[0])throw new HttpError(409,"Un pont occupé ne peut pas être désactivé ou mis en maintenance")}const x=await execute("UPDATE workshop_bays SET name=COALESCE(NULLIF(?,''),name),bay_type=COALESCE(NULLIF(?,''),bay_type),capacity=COALESCE(?,capacity),status=? WHERE id=? AND agency_id=?",[txt(r.body.name,"Nom",100),txt(r.body.bayType,"Type",100),capacity,status,id,agency]);if(!x.affectedRows)throw new HttpError(404,"Pont introuvable");emitToAgency(String(agency),'workshop:resources-changed',{type:'bay',id});res.json({id,status});}));
workshopRouter.post("/workshop/technicians",workshopAuthorize('workshop.technicians.manage'),asyncHandler(async(r,res)=>{
  const agency=workshopAgencyFromQuery(r);
  const candidate=r.body.employeeId?`e:${idOf(r.body.employeeId)}`:r.body.userId?`u:${idOf(r.body.userId)}`:null;
  if(!candidate)throw new HttpError(400,'Employé technicien RH obligatoire');
  const technicianId=await workshopTransaction(r,async c=>{
    const resolved=await resolveRepairTechnician(c,candidate,agency);
    await c.execute('UPDATE technicians SET specialty=?,hourly_rate=?,available_hours_per_day=? WHERE id=?',[txt(r.body.specialty,'Spécialité',150),Number(r.body.hourlyRate??0),Number(r.body.availableHoursPerDay??8),resolved]);
    return resolved;
  });
  emitToAgency(String(agency),'workshop:resources-changed',{type:'technician',id:technicianId});
  res.status(201).json({id:technicianId});
}));
workshopRouter.patch("/workshop/technicians/:id",workshopAuthorize('workshop.technicians.manage'),asyncHandler(async(r,res)=>{
  if(r.body.employeeCode!==undefined||r.body.isActive!==undefined)throw new HttpError(400,'Le matricule et la qualification sont gérés dans le dossier RH.');
  const id=idOf(r.params.id),agency=workshopAgencyFromQuery(r);
  const x=await execute('UPDATE technicians SET specialty=COALESCE(?,specialty),hourly_rate=COALESCE(?,hourly_rate),available_hours_per_day=COALESCE(?,available_hours_per_day) WHERE id=? AND agency_id=?',[txt(r.body.specialty,'Spécialité',150),r.body.hourlyRate??null,r.body.availableHoursPerDay??null,id,agency]);
  if(!x.affectedRows)throw new HttpError(404,'Technicien introuvable');
  emitToAgency(String(agency),'workshop:resources-changed',{type:'technician',id});res.json({id});
}));
workshopRouter.post("/workshop/technicians/:id/unavailability",workshopAuthorize('workshop.plan'),asyncHandler(async(r,res)=>{
  if(workshopSupervisionOwnForbidden(r))throw new HttpError(403,'Le périmètre OWN ne permet pas de modifier le planning collectif');
  const agency=workshopAgencyFromQuery(r),start=dateTime(r.body.startsAt,'Début'),end=dateTime(r.body.endsAt,'Fin');
  if(start>=end)throw new HttpError(400,'Créneau invalide');
  const created=await workshopTransaction(r,async c=>{
    const tech=await resolveRepairTechnician(c,r.params.id,agency);
    const[result]=await c.execute<ResultSetHeader>('INSERT INTO technician_unavailabilities(technician_id,starts_at,ends_at,reason,created_by) VALUES(?,?,?,?,?)',[tech,start,end,txt(r.body.reason,'Motif',255),r.user!.sub]);
    return String(result.insertId);
  });
  emitToAgency(agency,'workshop:resources-changed',{type:'unavailability'});
  res.status(201).json({id:created});
}));
workshopRouter.get("/workshop/unavailabilities",workshopAuthorize('workshop.schedule.view'),asyncHandler(async(r,res)=>{const from=isoDate(r.query.from,"Date de début"),to=isoDate(r.query.to,"Date de fin"),periodStart=`${from} 00:00:00`,periodEnd=`${to} 23:59:59`,scopeFilter=workshopScope(r,'t','tu.technician_id');const params:any[]=[...scopeFilter.p,periodEnd,periodStart];let filter="";if(r.query.technicianId){const raw=String(r.query.technicianId);const employee=/^e:([1-9]\d*)$/.exec(raw);filter=employee?' AND t.employee_profile_id=?':' AND tu.technician_id=?';params.push(employee?employee[1]:idOf(raw));}res.json(await query<RowDataPacket[]>(`SELECT tu.*,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name FROM technician_unavailabilities tu JOIN technicians t ON t.id=tu.technician_id LEFT JOIN users u ON u.id=t.user_id LEFT JOIN employee_profiles ep ON ep.id=t.employee_profile_id WHERE ${scopeFilter.sql} AND tu.starts_at<? AND tu.ends_at>?${filter} ORDER BY tu.starts_at`,params));}));
workshopRouter.delete("/workshop/unavailabilities/:id",workshopAuthorize('workshop.plan'),asyncHandler(async(r,res)=>{if(workshopSupervisionOwnForbidden(r))throw new HttpError(403,'Le périmètre OWN ne permet pas de modifier le planning collectif');const id=idOf(r.params.id);const [target]=await query<RowDataPacket[]>("SELECT t.agency_id FROM technician_unavailabilities tu JOIN technicians t ON t.id=tu.technician_id WHERE tu.id=?",[id]);if(!target)throw new HttpError(404,"Indisponibilité introuvable");const agency=String(target.agency_id);await assertWorkshopAgencyScope(r,agency);await execute("DELETE FROM technician_unavailabilities WHERE id=?",[id]);emitToAgency(agency,'workshop:resources-changed',{type:'unavailability',id});res.json({id});}));
workshopRouter.get(
  "/workshop/planning",
  workshopAuthorize('workshop.schedule.view'),
  asyncHandler(async (r, res) => {
    const from=isoDate(r.query.from??r.query.date,"Date de début"),to=isoDate(r.query.to??r.query.date,"Date de fin"),periodStart=`${from} 00:00:00`,periodEnd=`${to} 23:59:59`,scopeFilter=workshopScope(r,'s');
    const where=[scopeFilter.sql,"s.starts_at<?","s.ends_at>?"],params:any[]=[...scopeFilter.p,periodEnd,periodStart];
    if(r.query.technicianId){const raw=String(r.query.technicianId),employee=/^e:([1-9]\d*)$/.exec(raw);if(employee){where.push('s.technician_id IN (SELECT id FROM technicians WHERE employee_profile_id=? AND agency_id=?)');params.push(employee[1],r.user!.agencyId)}else{where.push('s.technician_id=?');params.push(idOf(raw))}}if(r.query.bayId){where.push("s.bay_id=?");params.push(idOf(r.query.bayId));}if(r.query.status){where.push("s.status=?");params.push(r.query.status);}
    res.json(
      await query<RowDataPacket[]>(
        `SELECT s.*,ro.order_number,ro.status repair_order_status,CONCAT_WS(' ',c.first_name,c.last_name) customer_name,v.registration_number,CONCAT(br.name,' ',m.name,' ',ve.name) vehicle_label,COALESCE(t.employee_code,ep.employee_number) employee_code,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name,b.name bay_name,b.status bay_status,b.capacity bay_capacity,EXISTS(SELECT 1 FROM work_sessions ws WHERE ws.bay_id=b.id AND ws.status='running') bay_occupied_now,i.description intervention_description FROM schedules s LEFT JOIN repair_orders ro ON ro.id=s.repair_order_id LEFT JOIN customers c ON c.id=ro.customer_id LEFT JOIN vehicles v ON v.id=ro.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands br ON br.id=m.brand_id LEFT JOIN interventions i ON i.id=s.intervention_id LEFT JOIN technicians t ON t.id=s.technician_id LEFT JOIN users u ON u.id=t.user_id LEFT JOIN employee_profiles ep ON ep.id=t.employee_profile_id LEFT JOIN workshop_bays b ON b.id=s.bay_id WHERE ${where.join(' AND ')} ORDER BY s.starts_at`,params,
      ),
    );
  }),
);
workshopRouter.get('/workshop/interventions/history',workshopAuthorize('workshop.intervention.view'),asyncHandler(async(r,res)=>{
  const scoped=workshopInterventionScope(r),params:any[]=[...scoped.p];let repairOrderFilter='';
  if(r.query.repairOrderId){repairOrderFilter=' AND i.repair_order_id=?';params.push(idOf(r.query.repairOrderId));}
  const from=` FROM interventions i JOIN repair_orders ro ON ro.id=i.repair_order_id LEFT JOIN technicians t ON t.id=i.technician_id LEFT JOIN users u ON u.id=t.user_id LEFT JOIN employee_profiles ep ON ep.id=t.employee_profile_id LEFT JOIN (SELECT ws.intervention_id,MIN(ws.started_at) started_at,MAX(ws.ended_at) ended_at,GROUP_CONCAT(DISTINCT b.name ORDER BY b.name SEPARATOR ', ') bay_names FROM work_sessions ws LEFT JOIN workshop_bays b ON b.id=ws.bay_id GROUP BY ws.intervention_id) sess ON sess.intervention_id=i.id LEFT JOIN (SELECT s.intervention_id,MIN(s.starts_at) starts_at,MAX(s.ends_at) ends_at,GROUP_CONCAT(DISTINCT b.name ORDER BY b.name SEPARATOR ', ') bay_names FROM schedules s LEFT JOIN workshop_bays b ON b.id=s.bay_id WHERE s.status<>'cancelled' GROUP BY s.intervention_id) plan ON plan.intervention_id=i.id LEFT JOIN (SELECT intervention_id,SUM(hours) duration_hours FROM time_entries GROUP BY intervention_id) te ON te.intervention_id=i.id WHERE ${scoped.sql}${repairOrderFilter}`;
  if(r.query.page==null&&r.query.pageSize==null){res.json(await query<RowDataPacket[]>(`SELECT i.id,i.repair_order_id,i.description,i.status,i.actual_hours,ro.order_number,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name,COALESCE(sess.bay_names,plan.bay_names,'') bay_names,COALESCE(sess.started_at,plan.starts_at) started_at,COALESCE(sess.ended_at,plan.ends_at) ended_at,COALESCE(te.duration_hours,i.actual_hours,0) duration_hours${from} ORDER BY i.id DESC`,params));return;}
  const requested=pageRequest(r.query),[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total FROM interventions i JOIN repair_orders ro ON ro.id=i.repair_order_id WHERE ${scoped.sql}${repairOrderFilter}`,params),meta=pageMeta(count?.total,requested),rows=await query<RowDataPacket[]>(`SELECT i.id,i.repair_order_id,i.description,i.status,i.actual_hours,ro.order_number,COALESCE(NULLIF(CONCAT_WS(' ',ep.first_name,ep.last_name),''),CONCAT_WS(' ',u.first_name,u.last_name)) technician_name,COALESCE(sess.bay_names,plan.bay_names,'') bay_names,COALESCE(sess.started_at,plan.starts_at) started_at,COALESCE(sess.ended_at,plan.ends_at) ended_at,COALESCE(te.duration_hours,i.actual_hours,0) duration_hours${from} ORDER BY i.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);res.json(paged(rows,count?.total,meta));
}));
workshopRouter.get("/workshop/stats",workshopAuthorize('workshop.productivity.view'),asyncHandler(async(r,res)=>{const from=isoDate(r.query.from??r.query.date,"Date de début"),to=isoDate(r.query.to??r.query.date,"Date de fin"),periodStart=`${from} 00:00:00`,periodEnd=`${to} 23:59:59`,filters=productivityFilters(r);const [[technicians],[schedules],[actual],[bays]]=await Promise.all([query<RowDataPacket[]>(`SELECT COUNT(*) technicians,COALESCE(SUM(COALESCE(t.available_hours_per_day,8)),0) technician_daily_capacity FROM employee_profiles ep JOIN employee_agency_assignments eaa ON eaa.employee_profile_id=ep.id AND eaa.assignment_status='ACTIVE' LEFT JOIN technicians t ON t.employee_profile_id=ep.id AND t.agency_id=eaa.agency_id WHERE eaa.agency_id=? AND ep.employment_status='active' AND ep.is_workshop_technician=TRUE ${filters.personal?'AND ep.user_id=?':''}`,[r.user!.agencyId,...(filters.personal?[r.user!.sub]:[])]),query<RowDataPacket[]>(`SELECT COUNT(DISTINCT s.id) assignments,COALESCE(SUM(TIMESTAMPDIFF(MINUTE,GREATEST(s.starts_at,?),LEAST(s.ends_at,?)))/60,0) scheduled_hours FROM schedules s WHERE s.status<>'cancelled' AND s.starts_at<? AND s.ends_at>? AND ${filters.schedule.sql}`,[periodStart,periodEnd,periodEnd,periodStart,...filters.schedule.p]),query<RowDataPacket[]>(`SELECT COALESCE(SUM(te.hours),0) actual_hours FROM time_entries te JOIN technicians t ON t.id=te.technician_id WHERE te.entry_date BETWEEN ? AND ? AND ${filters.technician.sql}`,[from,to,...filters.technician.p]),query<RowDataPacket[]>(`SELECT COUNT(*) bays,COALESCE(SUM(b.capacity),0) bay_units FROM workshop_bays b WHERE b.status='available' AND ${filters.bay.sql}`,filters.bay.p)]);const days=Math.max(1,Math.round((Date.parse(to)-Date.parse(from))/86400000)+1),capacity=Number(technicians?.technician_daily_capacity??0)*days,bayCapacity=filters.personal?0:Number(bays?.bay_units??0)*8*days,scheduled=Number(schedules?.scheduled_hours??0),actualHours=Number(actual?.actual_hours??0);res.json({technicians:Number(technicians?.technicians??0),bays:filters.personal?0:Number(bays?.bays??0),assignments:Number(schedules?.assignments??0),scheduled_hours:scheduled,actual_hours:actualHours,capacity_hours:capacity,bay_capacity_hours:bayCapacity,technician_occupation_rate:capacity?Math.round(scheduled/capacity*100):0,bay_occupation_rate:bayCapacity?Math.round(scheduled/bayCapacity*100):0,productivity_rate:scheduled?Math.round(actualHours/scheduled*100):0,personal:filters.personal});}));
workshopRouter.patch("/workshop/schedules/:id",workshopAssignmentAccess,asyncHandler(async(r,res)=>{const schedule=idOf(r.params.id),technicianInput=r.body.technicianId,bay=r.body.bayId?idOf(r.body.bayId):null,start=dateTime(r.body.startsAt,"Début"),end=dateTime(r.body.endsAt,"Fin");if(start>=end)throw new HttpError(400,"Créneau invalide");const [target]=await query<RowDataPacket[]>("SELECT agency_id FROM schedules WHERE id=?",[schedule]);if(!target)throw new HttpError(404,"Affectation introuvable");const agency=String(target.agency_id);await assertWorkshopAgencyScope(r,agency);if(!await permissionCoversAgency(r,'workshop.assign_technician',agency)||bay&&!await permissionCoversAgency(r,'workshop.assign_bay',agency))throw new HttpError(403,'Périmètre d’affectation Atelier insuffisant');await workshopTransaction(r,async c=>{const [oldRows]=await c.execute<RowDataPacket[]>(`SELECT * FROM schedules WHERE id=? AND agency_id=? FOR UPDATE`,[schedule,agency]);const old=oldRows[0];if(!old)throw new HttpError(404,"Affectation introuvable");const tech=await resolveRepairTechnician(c,technicianInput,agency);const [activeSessions]=await c.execute<RowDataPacket[]>("SELECT id FROM work_sessions WHERE intervention_id=? AND status IN('running','paused') FOR UPDATE",[old.intervention_id]);if(activeSessions[0]&&(String(old.technician_id)!==tech||String(old.bay_id??'')!==String(bay??'')))throw new HttpError(409,"Une session active interdit la réaffectation des ressources");const [resources]=await c.execute<RowDataPacket[]>(`SELECT t.id,b.capacity FROM technicians t LEFT JOIN workshop_bays b ON b.id=? AND b.agency_id=t.agency_id AND b.status='available' WHERE t.id=? AND t.agency_id=? AND t.is_active=TRUE AND (? IS NULL OR b.id IS NOT NULL) LIMIT 1 FOR UPDATE`,[bay,tech,agency,bay]);if(!resources[0])throw new HttpError(400,"Ressource atelier invalide");const [technicianCollision]=await c.execute<RowDataPacket[]>("SELECT id FROM schedules WHERE id<>? AND agency_id=? AND status<>'cancelled' AND technician_id=? AND starts_at<? AND ends_at>? FOR UPDATE",[schedule,agency,tech,end,start]);if(technicianCollision[0])throw new HttpError(409,"Technicien déjà occupé sur ce créneau");if(bay){const [bayCollisions]=await c.execute<RowDataPacket[]>("SELECT id FROM schedules WHERE id<>? AND agency_id=? AND status<>'cancelled' AND bay_id=? AND starts_at<? AND ends_at>? FOR UPDATE",[schedule,agency,bay,end,start]);if(bayCollisions.length>=Number(resources[0].capacity))throw new HttpError(409,"Capacité du pont atteinte sur ce créneau");}const [absence]=await c.execute<RowDataPacket[]>("SELECT id FROM technician_unavailabilities WHERE technician_id=? AND starts_at<? AND ends_at>? FOR UPDATE",[tech,end,start]);if(absence[0])throw new HttpError(409,"Technicien indisponible sur ce créneau");await c.execute("UPDATE schedules SET technician_id=?,bay_id=?,starts_at=?,ends_at=?,notes=COALESCE(?,notes) WHERE id=?",[tech,bay,start,end,txt(r.body.notes,"Notes",2000),schedule]);await c.execute("INSERT INTO workshop_schedule_history(schedule_id,action,old_values,new_values,changed_by)VALUES(?,'updated',?,JSON_OBJECT('technicianId',?,'bayId',?,'startsAt',?,'endsAt',?),?)",[schedule,JSON.stringify(old),tech,bay,start,end,r.user!.sub]);});emitToAgency(agency,'workshop:schedule-updated',{id:schedule});res.json({id:schedule});}));
workshopRouter.delete("/workshop/schedules/:id",workshopAuthorize('workshop.plan'),asyncHandler(async(r,res)=>{if(workshopSupervisionOwnForbidden(r))throw new HttpError(403,'Le périmètre OWN ne permet pas de modifier le planning collectif');const id=idOf(r.params.id);const [target]=await query<RowDataPacket[]>("SELECT agency_id FROM schedules WHERE id=?",[id]);if(!target)throw new HttpError(404,"Affectation active introuvable");const agency=String(target.agency_id);await assertWorkshopAgencyScope(r,agency);await workshopTransaction(r,async c=>{const [rows]=await c.execute<RowDataPacket[]>("SELECT * FROM schedules WHERE id=? AND agency_id=? AND status<>'cancelled' FOR UPDATE",[id,agency]);if(!rows[0])throw new HttpError(404,"Affectation active introuvable");const [activeSessions]=await c.execute<RowDataPacket[]>("SELECT id FROM work_sessions WHERE intervention_id=? AND status IN('running','paused') FOR UPDATE",[rows[0].intervention_id]);if(activeSessions[0])throw new HttpError(409,"Une session active interdit l’annulation du planning");await c.execute("UPDATE schedules SET status='cancelled' WHERE id=?",[id]);await c.execute("INSERT INTO workshop_schedule_history(schedule_id,action,old_values,new_values,changed_by)VALUES(?,'cancelled',?,JSON_OBJECT('status','cancelled'),?)",[id,JSON.stringify(rows[0]),r.user!.sub]);});emitToAgency(agency,'workshop:schedule-cancelled',{id});res.json({id,status:'cancelled'});}));
workshopRouter.post(
  "/repair-orders/:id/sessions/start",
  workshopAuthorize('workshop.session.track'),
  asyncHandler(async (r, res) => {
    const id=idOf(r.params.id),ro=await one(id,r),intervention=idOf(r.body.interventionId),bay=r.body.bayId?idOf(r.body.bayId):null;if(ro.status!=='in_progress')throw new HttpError(409,"L'OR doit être en cours pour démarrer une session");
    const sessionId=await workshopTransaction(r,async c=>{const[lockedOrders]=await c.execute<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=? FOR UPDATE',[id]);if(lockedOrders[0]?.status!=='in_progress')throw new HttpError(409,'Le démarrage est gelé pour cet OR');await assertCustomerDidNotReject(c,id);const [interventions]=await c.execute<RowDataPacket[]>("SELECT id,technician_id,status FROM interventions WHERE id=? AND repair_order_id=? FOR UPDATE",[intervention,id]);const work=interventions[0];if(!work||['completed','cancelled'].includes(work.status))throw new HttpError(400,"Intervention non disponible");const historical=String(work.technician_id??'');const requested=String(r.body.technicianId??'')===historical&&/^\d+$/.test(historical)?historical:await resolveRepairTechnician(c,r.body.technicianId,String(ro.agency_id));const [techs]=await c.execute<RowDataPacket[]>('SELECT user_id FROM technicians WHERE id=? AND agency_id=? FOR UPDATE',[requested,ro.agency_id]);const tech=techs[0];if(!tech)throw new HttpError(404,'Technicien historique introuvable dans cette agence');if(workshopOwnTechnician(r,String(tech.user_id)))throw new HttpError(403,"Le périmètre OWN ne permet que son propre pointage");if(!work.technician_id||String(work.technician_id)!==requested)throw new HttpError(409,"L'intervention doit être affectée à ce technicien");if(bay){const [bays]=await c.execute<RowDataPacket[]>("SELECT id FROM workshop_bays WHERE id=? AND agency_id=? AND status='available' FOR UPDATE",[bay,ro.agency_id]);if(!bays[0])throw new HttpError(400,"Pont indisponible dans cette agence");}const [running]=await c.execute<RowDataPacket[]>("SELECT id FROM work_sessions WHERE (technician_id=? OR (? IS NOT NULL AND bay_id=?)) AND status IN('running','paused') FOR UPDATE",[requested,bay,bay]);if(running[0])throw new HttpError(409,"Technicien ou pont déjà en activité");const [x]=await c.execute<ResultSetHeader>(`INSERT INTO work_sessions(repair_order_id,technician_id,intervention_id,bay_id,started_at,status,created_by)VALUES(?,?,?,?,NOW(),'running',?)`,[id,requested,intervention,bay,r.user!.sub]);await c.execute("UPDATE interventions SET status='in_progress' WHERE id=?",[intervention]);await c.execute("INSERT INTO workshop_session_history(session_id,action,new_values,changed_by)VALUES(?,'started',JSON_OBJECT('technicianId',?,'interventionId',?,'bayId',?),?)",[x.insertId,requested,intervention,bay,r.user!.sub]);return x.insertId;});void emitToUserAgencyContext(String(r.user!.sub),String(ro.agency_id),'workshop:session-started',{repairOrderId:id,agencyId:String(ro.agency_id),sessionId:String(sessionId),interventionId:intervention}).catch(error=>console.error('[SAV] Notification de pointage indisponible',error));emitToAgency(String(ro.agency_id),'workshop:session-started',{repairOrderId:id,agencyId:String(ro.agency_id),sessionId:String(sessionId),interventionId:intervention});res.status(201).json({id:String(sessionId)});
  }),
);
workshopRouter.patch('/repair-orders/:id/sessions/:sessionId/pause',workshopAuthorize('workshop.session.track'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),session=idOf(r.params.sessionId),ro=await one(id,r);await workshopTransaction(r,async c=>{const [rows]=await c.execute<RowDataPacket[]>("SELECT ws.*,t.user_id,t.agency_id FROM work_sessions ws JOIN technicians t ON t.id=ws.technician_id WHERE ws.id=? AND ws.repair_order_id=? FOR UPDATE",[session,id]);const ws=rows[0];if(!ws)throw new HttpError(404,'Session introuvable');if(ws.status!=='running')throw new HttpError(409,'Seule une session active peut être mise en pause');if(String(ws.agency_id)!==String(ro.agency_id)||workshopOwnTechnician(r,String(ws.user_id)))throw new HttpError(403,'Session hors périmètre');await c.execute("UPDATE work_sessions SET status='paused',paused_at=NOW() WHERE id=?",[session]);await c.execute("INSERT INTO workshop_session_history(session_id,action,old_values,new_values,changed_by)VALUES(?,'paused',JSON_OBJECT('status','running'),JSON_OBJECT('status','paused','pausedAt',NOW()),?)",[session,r.user!.sub]);});emitToAgency(String(ro.agency_id),'workshop:session-paused',{repairOrderId:id,sessionId:session});res.json({id:session,status:'paused'});}));
workshopRouter.patch('/repair-orders/:id/sessions/:sessionId/resume',workshopAuthorize('workshop.session.track'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),session=idOf(r.params.sessionId),ro=await one(id,r);if(ro.status!=='in_progress')throw new HttpError(409,"L'OR n'autorise pas la reprise du pointage");await workshopTransaction(r,async c=>{const [rows]=await c.execute<RowDataPacket[]>("SELECT ws.*,t.user_id,t.agency_id FROM work_sessions ws JOIN technicians t ON t.id=ws.technician_id WHERE ws.id=? AND ws.repair_order_id=? FOR UPDATE",[session,id]);const ws=rows[0];if(!ws)throw new HttpError(404,'Session introuvable');if(ws.status!=='paused'||!ws.paused_at)throw new HttpError(409,'Seule une session en pause peut être reprise');if(String(ws.agency_id)!==String(ro.agency_id)||workshopOwnTechnician(r,String(ws.user_id)))throw new HttpError(403,'Session hors périmètre');const [other]=await c.execute<RowDataPacket[]>("SELECT id FROM work_sessions WHERE id<>? AND technician_id=? AND status='running' FOR UPDATE",[session,ws.technician_id]);if(other[0])throw new HttpError(409,'Une autre session est déjà active');await c.execute("UPDATE work_sessions SET status='running',accumulated_pause_seconds=accumulated_pause_seconds+GREATEST(TIMESTAMPDIFF(SECOND,paused_at,NOW()),0),paused_at=NULL WHERE id=?",[session]);await c.execute("INSERT INTO workshop_session_history(session_id,action,old_values,new_values,changed_by)VALUES(?,'resumed',JSON_OBJECT('status','paused'),JSON_OBJECT('status','running','resumedAt',NOW()),?)",[session,r.user!.sub]);});emitToAgency(String(ro.agency_id),'workshop:session-resumed',{repairOrderId:id,sessionId:session});res.json({id:session,status:'running'});}));
workshopRouter.patch(
  "/repair-orders/:id/sessions/:sessionId/stop",
  workshopAnyAccess(['workshop.session.track','workshop.session.manage']),
  asyncHandler(async (r, res) => {
    const id = idOf(r.params.id),
      session = idOf(r.params.sessionId);
    const ro=await one(id,r);if(!['in_progress','abandonment_pending'].includes(ro.status))throw new HttpError(409,"L'OR n'autorise pas le pointage");const changed=await workshopTransaction(r,async c=>{const [rows]=await c.execute<RowDataPacket[]>("SELECT ws.*,t.user_id,t.agency_id FROM work_sessions ws JOIN technicians t ON t.id=ws.technician_id WHERE ws.id=? AND ws.repair_order_id=? FOR UPDATE",[session,id]);const ws=rows[0];if(!ws)throw new HttpError(404,"Session introuvable");if(ws.status==='completed')return false;if(!['running','paused'].includes(ws.status))throw new HttpError(409,"Cette session ne peut pas être arrêtée");if(String(ws.agency_id)!==String(ro.agency_id))throw new HttpError(403,"Session hors agence");if(workshopOwnTechnician(r,String(ws.user_id)))throw new HttpError(403,"Le périmètre OWN ne permet que son propre pointage");const pausedTail=ws.status==='paused'&&ws.paused_at?'GREATEST(TIMESTAMPDIFF(SECOND,paused_at,NOW()),0)':'0';await c.execute("UPDATE work_sessions SET ended_at=NOW(),status='completed',accumulated_pause_seconds=accumulated_pause_seconds+"+pausedTail+",paused_at=NULL WHERE id=?",[session]);await c.execute("INSERT INTO time_entries(technician_id,repair_order_id,intervention_id,work_session_id,entry_date,hours,productive,notes) SELECT technician_id,repair_order_id,intervention_id,id,CURDATE(),GREATEST((TIMESTAMPDIFF(SECOND,started_at,NOW())-accumulated_pause_seconds)/3600,0),TRUE,'Session atelier' FROM work_sessions WHERE id=?",[session]);await c.execute("INSERT INTO workshop_session_history(session_id,action,old_values,new_values,changed_by)VALUES(?,'stopped',JSON_OBJECT('status',?),JSON_OBJECT('status','completed','endedAt',NOW()),?)",[session,ws.status,r.user!.sub]);if(ws.intervention_id)await c.execute("UPDATE interventions SET actual_hours=(SELECT COALESCE(SUM(hours),0) FROM time_entries WHERE intervention_id=?),status='in_progress' WHERE id=?",[ws.intervention_id,ws.intervention_id]);return true;});if(changed)emitToAgency(String(ro.agency_id),'workshop:session-stopped',{repairOrderId:id,agencyId:String(ro.agency_id),sessionId:session});
    res.json(await detail(id, r));
  }),
);
workshopRouter.patch('/workshop/time-entries/:id',workshopAuthorize('workshop.time.adjust'),asyncHandler(async(r,res)=>{const id=idOf(r.params.id),hours=Number(r.body.hours),reason=txt(r.body.reason,'Motif',500,true)!;if(!Number.isFinite(hours)||hours<0)throw new HttpError(400,'Durée invalide');await workshopTransaction(r,async c=>{const [rows]=await c.execute<RowDataPacket[]>("SELECT te.*,t.agency_id FROM time_entries te JOIN technicians t ON t.id=te.technician_id WHERE te.id=? FOR UPDATE",[id]);const entry=rows[0];if(!entry)throw new HttpError(404,'Temps introuvable');await assertWorkshopAgencyScope(r,String(entry.agency_id));await c.execute('UPDATE time_entries SET hours=?,notes=CONCAT(COALESCE(notes,\'\'),?) WHERE id=?',[hours,`\nCorrection: ${reason}`,id]);await c.execute("INSERT INTO workshop_session_history(session_id,action,old_values,new_values,reason,changed_by)VALUES(?,'adjusted',JSON_OBJECT('hours',?),JSON_OBJECT('hours',?),?,?)",[entry.work_session_id,entry.hours,hours,reason,r.user!.sub]);if(entry.intervention_id)await c.execute('UPDATE interventions SET actual_hours=(SELECT COALESCE(SUM(hours),0) FROM time_entries WHERE intervention_id=?) WHERE id=?',[entry.intervention_id,entry.intervention_id]);});res.json({id,hours});}));
workshopRouter.get(
  "/repair-orders/:id/pdf",
  serviceAccess('service.documents.view'),
  asyncHandler(async (r, res) => {
    const ro = await detail(idOf(r.params.id), r),archivedEstimate=ro.status==='waiting_approval'?await historicalBusinessPdf(`repair-order:${ro.id}:estimate-issued:v1`):null,warrantyDocumentContext=archivedEstimate?null:await loadWarrantyDocumentContext({vehicleId:String(ro.vehicle_id),repairOrderId:String(ro.id),currentMileage:ro.inspection?.mileage==null?Number(ro.mileage_in):Number(ro.inspection.mileage),asOf:ro.created_at?new Date(ro.created_at):undefined}),marks=archivedEstimate?null:await resolveDocumentMarks({
      documentType:'REPAIR_ORDER',agencyId:String(ro.agency_id),actorId:r.user!.sub,
      selectedStampId:r.query.stampId==null?null:idOf(r.query.stampId),
    }),pdf=archivedEstimate??await renderRepairOrderDocument({...ro,warrantyDocumentContext},undefined,marks);
    res
      .type("pdf")
      .setHeader(
        "Content-Disposition",
        `inline; filename="${ro.order_number}.pdf"`,
      );
    res.send(pdf);
  }),
);
