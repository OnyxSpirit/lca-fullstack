import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest, assetUrl } from "../services/apiClient";
import {leadQueryKey} from './crmQueryKeys';
export {leadQueryKey} from './crmQueryKeys';
import {
  deliveryStatusFromDb,
  invoiceStatusFromDb,
  opportunityStageFromDb,
  repairOrderStatusFromDb,
  repairOrderStatusToDb,
  saleStatusFromDb,
  saleStatusToDb,
  vehicleStatusFromDb,
} from "../services/mysqlStatusMap";
import type {
  Agency,
  Customer,
  Delivery,
  Invoice,
  Lead,
  RepairOrder,
  Sale,
  SparePart,
  User,
  Vehicle,
  Technician,
  TechnicianUnavailability,
  WorkshopBay,
  WorkshopInterventionHistory,
  WorkshopSchedule,
  WorkshopStats,
  CrmActivity,
  Quotation,
} from "../types";

export const erpKeys = {
  users: ["users"],
  agencies: ["agencies"],
  customers: ["customers"],
  leads: ["leads"],
  quotations: ["quotations"],
  vehicles: ["vehicles"],
  sales: ["sales"],
  repairOrders: ["repair-orders"],
  parts: ["parts"],
  deliveries: ["deliveries"],
  invoices: ["invoices"],
  notifications: ["notifications"],
} as const;
const enabled = () => Boolean(localStorage.getItem("lca-access-token"));
const n = (v: unknown) => Number(v ?? 0);
const optionalNumber = (v: unknown) => v == null ? undefined : Number(v);
const s = (v: unknown) => (v == null ? "" : String(v));

const customerRating: Record<string, Customer["rating"]> = {
  occasional: "Occasionnel",
  regular: "Régulier",
  vip: "VIP",
  at_risk: "Contentieux",
};
const mapCustomer = (r: any): Customer => ({
  id: s(r.id),
  code: r.customerCode ?? r.code ?? `CLI-${r.id}`,
  civility: r.civility ?? (r.customerType === "company" ? "Société" : "M."),
  firstName: r.firstName ?? "",
  lastName: r.lastName ?? "",
  company: r.companyName ?? undefined,
  siret: r.taxIdentifier,
  email: r.email ?? "",
  phone: r.phone ?? "",
  mobile: r.secondaryPhone ?? "",
  address: r.address ?? "",
  zipCode: r.postalCode ?? r.zipCode ?? "",
  city: r.city ?? "",
  country: r.country ?? "",
  type: r.customerType === "company" ? "Professionnel" : "Particulier",
  salesRepId: s(r.assignedUserId),
  salesRepName: r.assignedUserName ?? "",
  agencyId: s(r.agencyId),
  agencyName: r.agencyName ?? "",
  createdById: s(r.createdById),
  createdByName: r.createdByName ?? "",
  segment: r.segment ?? "",
  score: n(r.score),
  clientSince: r.createdAt ?? "",
  totalRevenue: n(r.totalRevenue),
  openBalance: n(r.openBalance),
  rating: customerRating[r.classification] ?? r.rating ?? "Occasionnel",
  notes: r.notes ?? "",
});
const vehicleType: Record<string, Vehicle["type"]> = {
  new: "Neuf",
  used: "Occasion",
  demo: "Démo",
  courtesy: "Véhicule de Courtoisie",
};
const mapVehicle = (r: any): Vehicle => ({
  id: s(r.id),
  stockNumber: r.stockNumber ?? "",
  vin: r.vin,
  registrationNumber: r.registrationNumber ?? "",
  brand: r.brand ?? "",
  model: r.model ?? "",
  version: r.version ?? "",
  versionId: s(r.versionId),
  vehicleOrderId: r.vehicleOrderId==null?null:s(r.vehicleOrderId),
  type: vehicleType[r.vehicleType] ?? r.type ?? "Neuf",
  bodyType: r.bodyType ?? "SUV",
  year: n(r.year),
  firstRegistrationDate: r.firstRegistrationDate ?? "",
  mileage: n(r.mileage),
  color: r.color ?? "",
  interiorColor: r.interiorColor ?? "",
  fuel: r.fuelType ?? "Essence",
  transmission: r.transmission ?? "Automatique",
  fiscalPower: n(r.fiscalPower),
  realPower: n(r.realPower),
  co2Emissions: n(r.co2Emissions),
  status:
    vehicleStatusFromDb[r.status as keyof typeof vehicleStatusFromDb] ??
    "COMMANDE",
  location: r.locationName ?? "",
  locationType: r.locationType ?? undefined,
  locationActive: r.locationActive ?? undefined,
  agencyId: s(r.agencyId),
  agencyName: r.agencyName ?? "",
  currencyCode: r.currencyCode ?? "XAF",
  stockDays: r.entryDate
    ? Math.max(
        0,
        Math.floor((Date.now() - new Date(r.entryDate).getTime()) / 86400000),
      )
    : 0,
  purchasePriceHT: optionalNumber(r.purchasePrice),
  refurbishCostHT: optionalNumber(r.refurbishmentCost),
  otherCostsHT: [r.additionalCosts,r.transportCost,r.administrativeCost].every(value=>value!=null)
    ? Number(r.additionalCosts)+Number(r.transportCost)+Number(r.administrativeCost)
    : undefined,
  catalogPriceHT: n(r.catalogPrice),
  sellingPriceHT: n(r.salePrice),
  minimumPriceHT: optionalNumber(r.minimumPrice),
  catalogPriceTTC: n(r.catalogPrice),
  sellingPriceTTC: n(r.salePrice),
  minimumPriceTTC: optionalNumber(r.minimumPrice),
  targetMarginHT: [r.salePrice,r.purchasePrice,r.refurbishmentCost,r.additionalCosts,r.transportCost,r.administrativeCost].every(value=>value!=null)
    ? Number(r.salePrice)-Number(r.purchasePrice)-Number(r.refurbishmentCost)-Number(r.additionalCosts)-Number(r.transportCost)-Number(r.administrativeCost)
    : undefined,
  photos: (r.photos ?? (r.primaryImage ? [r.primaryImage] : [])).map(assetUrl),
  features: r.features ?? [],
  supplier: r.supplierName ?? "",
  supplierId: s(r.supplierId),
  locationId: s(r.locationId),
  engine: r.engine ?? "",
  notes: r.notes ?? "",
  transportCost: optionalNumber(r.transportCost),
  administrativeCost: optionalNumber(r.administrativeCost),
  additionalCosts: optionalNumber(r.additionalCosts),
  hasReceptionDefect: Boolean(r.hasReceptionDefect),
  receptionDefectDescription: r.receptionDefectDescription ?? undefined,
  receptionInitialSalePrice: optionalNumber(r.receptionInitialSalePrice),
  receptionDefectDiscount: optionalNumber(r.receptionDefectDiscount),
  receptionDefectDiscountReason: r.receptionDefectDiscountReason ?? undefined,
  warrantyAssignment: r.warrantyAssignment ?? null,
  createdAt: r.createdAt ?? "",
});
const leadPriorityFromDb: Record<string, Lead["priority"]> = {
  low: "Basse",
  medium: "Moyenne",
  high: "Haute",
  urgent: "Urgente",
};
const mapLead = (r: any): Lead => ({
  id: s(r.id),
  opportunityId: s(r.opportunityId),
  customerId: s(r.customerId),
  civility: r.companyName ? "Société" : "M.",
  firstName: r.firstName ?? "",
  lastName: r.lastName ?? "",
  company: r.companyName,
  email: r.email ?? "",
  phone: r.phone ?? "",
  source: r.source ?? "Web",
  stage:
    opportunityStageFromDb[r.stage as keyof typeof opportunityStageFromDb] ??
    "NOUVEAU",
  targetVehicle: r.title ?? "",
  vehicleNeeds: Array.isArray(r.vehicleNeeds)?r.vehicleNeeds.map((item:any)=>({commercialModelId:s(item.commercialModelId),quantity:n(item.quantity)})):[],
  targetBudget: n(r.expectedValue),
  assignedToId: s(r.assignedUserId),
  assignedToName: r.assignedUserName?.trim() || "À affecter",
  createdById: s(r.createdById),
  createdByName: r.createdByName ?? "",
  agencyId: s(r.agencyId),
  priority: leadPriorityFromDb[r.priority] ?? "Moyenne",
  estimatedCloseDate: r.expectedCloseDate,
  notes: r.notes ?? "",
  lostReason: r.lostReason ?? "",
  isArchived: Boolean(r.isArchived),
  archivedAt: r.archivedAt ?? undefined,
  archiveReason: r.archiveReason ?? undefined,
  reactivatedAt: r.reactivatedAt ?? undefined,
  createdAt: r.createdAt ?? "",
  updatedAt: r.updatedAt ?? "",
  score: n(r.probability),
  commercialProgress: typeof r.commercialProgress === 'number' ? r.commercialProgress : null,
  commercialProgressState: ['ACTIVE','WON','LOST'].includes(r.commercialProgressState) ? r.commercialProgressState : 'UNAVAILABLE',
  canStartTestDrive: Boolean(r.canStartTestDrive),
  activeAppointment: r.activeAppointment ?? null,
  hasActiveTestDrive: r.hasActiveTestDrive === true,
  testDriveStatus: r.testDriveStatus ?? null,
  testDriveReturnedAt: r.testDriveReturnedAt ?? undefined,
  canCreateQuotation: Boolean(r.canCreateQuotation),
  saleAssociation: r.saleAssociation?.state==='ACCESSIBLE'
    ? {state:'ACCESSIBLE',id:s(r.saleAssociation.id),number:String(r.saleAssociation.number),status:saleStatusFromDb[r.saleAssociation.status as keyof typeof saleStatusFromDb]??String(r.saleAssociation.status)}
    : r.saleAssociation?.state==='INACCESSIBLE'?{state:'INACCESSIBLE'}:{state:'NONE'},
});
const mapSale = (r: any): Sale => ({
  id: s(r.id),
  saleNumber: r.sale_number,
  sourceProformaId:r.source_proforma_id==null?undefined:s(r.source_proforma_id),
  customerId: s(r.customer_id),
  customerName: r.customer_name ?? "",
  vehicleId: s(r.vehicle_id),
  vehicleLabel: r.vehicle_label ?? "",
  commercialGroups: Array.isArray(r.commercial_groups)?r.commercial_groups.map((group:any)=>({description:String(group.description),quantity:n(group.quantity),unitPrice:n(group.unit_price),discount:n(group.discount),taxRate:n(group.tax_rate),lineTotal:n(group.line_total),vins:Array.isArray(group.vins)?group.vins.map(String):[]})):undefined,
  vehicleItems: Array.isArray(r.items)?r.items.map((item:any)=>({id:s(item.id),vehicleId:s(item.vehicle_id),vehicleLabel:String(item.vehicle_label??''),vin:String(item.vin??''),stockNumber:String(item.stock_number??''),status:String(item.vehicle_status??''),unitPrice:n(item.unit_price),discount:n(item.discount),lineTotal:n(item.line_total),warrantyDecision:String(item.warranty_decision??'UNDETERMINED')})):undefined,
  vehicleCount: r.vehicle_count==null?undefined:n(r.vehicle_count),
  deliveredCount: r.delivered_count==null?undefined:n(r.delivered_count),
  salesRepId: s(r.salesperson_id),
  salesRepName: r.salesperson_name ?? "",
  agencyId: s(r.agency_id),
  agencyName: r.agency_name ?? "",
  status:
    saleStatusFromDb[r.status as keyof typeof saleStatusFromDb] ?? "DEVIS",
  vehiclePriceTTC: n(r.subtotal),
  optionsTotalTTC: 0,
  discountTTC: n(r.discount_total),
  tradeInValueTTC: r.trade_in_value == null ? undefined : n(r.trade_in_value),
  tradeInVehicleDetails: r.trade_in_vehicle_details ?? undefined,
  registrationFeesTTC: 0,
  administrativeFeesTTC: 0,
  totalSaleTTC: n(r.total),
  taxMode: r.tax_mode??'TAX_EXEMPT',
  priceInputMode: r.price_input_mode??'HT',
  taxRate: n(r.tax_rate_snapshot),
  currencyCode: r.currency_code??undefined,
  depositPaidTTC: r.invoice_id ? n(r.invoice_amount_paid) : n(r.deposit_amount),
  remainingBalanceTTC: r.invoice_id ? n(r.invoice_balance_due) : n(r.balance_due),
  invoiceId: r.invoice_id == null ? undefined : s(r.invoice_id),
  financialStatus: r.invoice_status ?? undefined,
  financiallyCleared: Boolean(r.financially_cleared),
  archiveAvailable: Boolean(r.archive_available),
  archiveStatus: r.archive_status,
  financingType: ({ cash: "Comptant", credit: "Crédit Classique", loa: "LOA", lld: "LLD", Comptant: "Comptant", "Crédit Classique": "Crédit Classique", LOA: "LOA", LLD: "LLD" } as Record<string, Sale['financingType']>)[r.financing_type] ?? "Comptant",
  financingPartner: r.financier_name ?? undefined,
  financingAmount: r.financed_amount == null ? undefined : n(r.financed_amount),
  monthlyPayment: r.monthly_payment == null ? undefined : n(r.monthly_payment),
  durationMonths: r.duration_months == null ? undefined : n(r.duration_months),
  contractDate: r.created_at ?? "",
  expectedDeliveryDate: r.expected_delivery_date ?? "",
  actualDeliveryDate: r.sold_at ?? undefined,
  notes: r.notes ?? "",
  warranty:{decision:r.warranty_decision??'UNDETERMINED',status:r.warranty_status??'PENDING_DECISION',providerId:r.warranty_provider_id==null?undefined:s(r.warranty_provider_id),providerCode:r.warranty_provider_code??undefined,providerName:r.warranty_provider_name??undefined,durationMonths:optionalNumber(r.warranty_duration_months),mileageLimit:optionalNumber(r.warranty_mileage_limit),startDate:r.warranty_start_date??undefined,expiryDate:r.warranty_expiry_date??undefined,initialMileage:optionalNumber(r.warranty_initial_mileage),activatedAt:r.warranty_activated_at??undefined},
});
export const mapRepairStatus=(status:unknown):RepairOrder['status']=>{
  const mapped=repairOrderStatusFromDb[status as keyof typeof repairOrderStatusFromDb];
  if(!mapped)throw new Error(`Statut OR backend inconnu : ${String(status)}`);
  return mapped;
};
export const mapRepair = (r: any): RepairOrder => ({
  id: s(r.id),
  interventionOwner:r.intervention_owner==='LCA'?'LCA':'CUSTOMER',
  orNumber: r.order_number,
  customerId: s(r.customer_id),
  customerName: r.customer_name ?? "",
  customerPhone: r.customer_phone ?? "",
  vehicleId: s(r.vehicle_id),
  vehicleVin: r.vin ?? "",
  vehiclePlate: r.registration_number ?? "",
  vehicleModel: r.vehicle_label ?? "",
  mileage: n(r.mileage_in),
  advisorId: s(r.advisor_id),
  advisorName: r.advisor_name ?? "",
  agencyId: s(r.agency_id),
  status:mapRepairStatus(r.status),
  workflowStep:r.workflow_step??null,
  preparationNotes:r.preparation_notes??null,
  workflowTechnicians:(r.workflowTechnicians??[]).map((x:any)=>({id:s(x.id),name:x.name??'',assignedAt:x.assigned_at??''})),
  partReconciliation:(r.partReconciliation??[]).map((x:any)=>({id:s(x.id),requestId:s(x.request_id),estimateItemId:s(x.estimate_item_id),partId:s(x.part_id),reference:x.reference??'',name:x.name??'',requested:n(x.quantity_requested),delivered:n(x.quantity_delivered),received:n(x.quantity_received),consumed:n(x.quantity_consumed),returned:n(x.quantity_returned),cancelled:n(x.quantity_cancelled),activeReserved:n(x.active_reserved_quantity)})),
  priorDiagnostic:r.priorDiagnostic?{id:s(r.priorDiagnostic.id),diagnosticNumber:r.priorDiagnostic.diagnostic_number,complaint:r.priorDiagnostic.complaint,receptionObservations:r.priorDiagnostic.reception_observations,controlsPerformed:r.priorDiagnostic.controls_performed,anomaliesFound:r.priorDiagnostic.anomalies_found,diagnosticResults:r.priorDiagnostic.diagnostic_results,causeStatus:r.priorDiagnostic.cause_status,causeDetails:r.priorDiagnostic.cause_details,diagnosisSummary:r.priorDiagnostic.diagnosis_summary,recommendations:r.priorDiagnostic.recommendations,technicalObservations:r.priorDiagnostic.technical_observations,structuredRecommendations:(r.priorDiagnostic.structured_recommendations??[]).map((item:any)=>({kind:item.kind,description:item.description,quantity:item.quantity==null?null:Number(item.quantity)}))}:null,
  workflowHistory:(r.workflowHistory??[]).map((x:any)=>({id:s(x.id),fromStep:x.from_step??null,toStep:x.to_step,actionCode:x.action_code,note:x.note??null,changedByName:x.changed_by_name??'',changedAt:x.changed_at})),
  appointmentDate: r.received_at ?? r.created_at,
  promisedCompletionDate: r.promised_completion_at ?? "",
  receptionChecklist: {
    fuelLevel: r.inspection?.fuel_level ?? "",
    cleanliness: r.inspection?.cleanliness ?? "",
    bodyworkDamage: r.inspection?.bodywork_damage ?? "",
    itemsInVehicle: r.inspection?.items_in_vehicle ?? "",
  },
  inspection:r.inspection?{id:s(r.inspection.id),fuelLevel:r.inspection.fuel_level??'',cleanliness:r.inspection.cleanliness??'',bodyworkDamage:r.inspection.bodywork_damage??'',itemsInVehicle:r.inspection.items_in_vehicle??'',mileage:r.inspection.mileage==null?null:n(r.inspection.mileage),observations:r.inspection.observations??'',customerSignature:r.inspection.customer_signature??'',inspectedBy:s(r.inspection.inspected_by),inspectedAt:r.inspection.inspected_at}:null,
  diagnostics:(r.diagnostics??[]).map((x:any)=>({id:s(x.id),technicianId:s(x.technician_id),technicianName:x.technician_name??'',diagnosis:x.diagnosis,recommendations:x.recommendations??'',estimatedHours:n(x.estimated_hours),diagnosedAt:x.diagnosed_at})),
  approvals:(r.approvals??[]).map((x:any)=>({id:s(x.id),approved:Number(x.approved)===1,approvedAmount:x.approved_amount==null?null:n(x.approved_amount),customerName:x.customer_name,signatureData:x.signature_data??'',notes:x.notes??'',recordedByName:x.recorded_by_name??'',recordedAt:x.recorded_at})),
  customerApproval:{required:Boolean(r.customerApproval?.required),decided:Boolean(r.customerApproval?.decided),decision:r.customerApproval?.decision??null,canDecide:Boolean(r.customerApproval?.canDecide),blockReason:r.customerApproval?.blockReason??null,submittedAmount:n(r.customerApproval?.submittedAmount)},
  taxMode:r.tax_mode==='TAX_EXEMPT'?'TAX_EXEMPT':'TAXABLE',taxRateSnapshot:n(r.tax_rate_snapshot),taxJustification:r.tax_justification??'',
  estimateItems:(r.estimateItems??[]).map((x:any)=>({id:s(x.id),itemType:x.item_type,partId:s(x.part_id),partReference:x.part_reference??'',description:x.description,quantity:n(x.quantity),unitPrice:n(x.unit_price),discount:n(x.discount),taxRate:n(x.tax_rate),lineTotal:n(x.line_total),interventionId:s(x.intervention_id),interventionTechnicianId:s(x.intervention_technician_id),interventionStatus:x.intervention_status??'',actualHours:n(x.actual_hours),reservationId:s(x.reservation_id),reservedQuantity:n(x.reserved_quantity),consumedQuantity:n(x.consumed_quantity),reservationStatus:x.reservation_status??'',actualItemId:s(x.actual_item_id),actualQuantity:n(x.actual_quantity)})),
  supplements:(r.supplements??[]).map((x:any)=>({id:s(x.id),supplementNumber:x.supplement_number,status:x.status,reason:x.reason,submittedAmount:n(x.submitted_amount),customerName:x.customer_name??'',decisionNotes:x.decision_notes??'',createdAt:x.created_at,decidedAt:x.decided_at??null,items:(x.items??[]).map((i:any)=>({id:s(i.id),itemType:i.item_type,partId:s(i.part_id),partReference:i.part_reference??'',description:i.description,quantity:n(i.quantity),unitPrice:n(i.unit_price),discount:n(i.discount),taxRate:n(i.tax_rate),lineTotal:n(i.line_total)}))})),
  estimateSummary:{gross:n(r.estimateSummary?.gross),discount:n(r.estimateSummary?.discount),subtotal:n(r.estimateSummary?.subtotal),tax:n(r.estimateSummary?.tax),total:n(r.estimateSummary?.total),currencyCode:r.estimateSummary?.currencyCode??'XAF',byType:r.estimateSummary?.byType??{}},
  interventions:(r.interventions??[]).map((x:any)=>({id:s(x.id),technicianId:s(x.technician_id),technicianName:x.technician_name??'',description:x.description,interventionType:x.intervention_type??'',plannedHours:n(x.planned_hours),actualHours:n(x.actual_hours),unitPrice:n(x.unit_price),lineTotal:n(x.line_total),status:x.status,technicianAssignments:(x.technician_assignments??[]).map((a:any)=>({employeeId:s(a.employeeId??a.employee_id),name:a.name??''}))})),
  sessions:(r.sessions??[]).map((x:any)=>({id:s(x.id),technicianId:s(x.technician_id),technicianName:x.technician_name??'',interventionId:s(x.intervention_id),bayId:s(x.bay_id),startedAt:x.started_at,endedAt:x.ended_at??null,status:x.status})),
  reservations:(r.reservations??[]).map((x:any)=>({id:s(x.id),partId:s(x.part_id),partReference:x.part_reference??'',partName:x.part_name??'',locationName:x.location_name??'Non précisé',quantity:n(x.quantity),status:x.status,createdAt:x.created_at})),
  qualityControls:(r.qualityControls??[]).map((x:any)=>({id:s(x.id),plannedWorkCompleted:Boolean(x.planned_work_completed),defectCorrected:Boolean(x.defect_corrected),roadTestPerformed:Boolean(x.road_test_performed),noLeaks:Boolean(x.no_leaks),levelsChecked:Boolean(x.levels_checked),cleanlinessChecked:Boolean(x.cleanliness_checked),result:x.result,reason:x.reason??'',observations:x.observations??'',controlledByName:x.controlled_by_name??'',controlledAt:x.controlled_at})),
  history:(r.history??[]).map((x:any)=>({id:s(x.id),oldStatus:x.old_status??null,newStatus:x.new_status,reason:x.reason??'',changedByName:x.changed_by_name??'',changedAt:x.changed_at})),
  handover:r.handover?{customerName:r.handover.customer_name,mileageOut:r.handover.mileage_out==null?null:n(r.handover.mileage_out),observations:r.handover.observations??'',signatureData:r.handover.signature_data??'',handedOverAt:r.handover.handed_over_at}:null,
  invoice:r.invoice?{id:s(r.invoice.id),invoiceNumber:r.invoice.invoice_number,subtotal:n(r.invoice.subtotal),taxTotal:n(r.invoice.tax_total),total:n(r.invoice.total),amountPaid:n(r.invoice.amount_paid),balanceDue:n(r.invoice.balance_due),status:invoiceStatusFromDb[r.invoice.status as keyof typeof invoiceStatusFromDb]??r.invoice.status}:null,
  financiallyCleared:Boolean(r.financially_cleared),
  workStarted:Boolean(r.workStarted),
  actualBillable:{expectedItems:n(r.actualBillable?.expectedItems),confirmedItems:n(r.actualBillable?.confirmedItems),confirmed:Boolean(r.actualBillable?.confirmed)},
  symptomsReported: r.complaint ?? "",
  diagnosticNotes: r.diagnosis_summary ?? "",
  operations:(r.interventions??[]).map((x:any)=>({id:s(x.id),code:`INT-${x.id}`,description:x.description,estimatedHours:n(x.planned_hours),actualHours:n(x.actual_hours),hourlyRateHT:n(x.unit_price),technicianId:s(x.technician_id),status:x.status==='completed'?'Termine':x.status==='in_progress'?'En_Cours':'A_Faire'})),
  parts:(r.items??[]).filter((x:any)=>x.item_type==='part'&&x.status!=='cancelled').map((x:any)=>({id:s(x.id),partId:s(x.part_id),partReference:x.part_reference??'',description:x.description,quantity:n(x.quantity),unitPriceHT:n(x.unit_price),discount:n(x.discount),taxRate:n(x.tax_rate),totalHT:n(x.line_total)})),
  laborItems:(r.items??[]).filter((x:any)=>['labor','labor_flat'].includes(x.item_type)&&x.status!=='cancelled').map((x:any)=>({id:s(x.id),itemType:x.item_type,interventionId:s(x.intervention_id),description:x.description,quantity:n(x.quantity),unitPrice:n(x.unit_price),discount:n(x.discount),taxRate:n(x.tax_rate),lineTotal:n(x.line_total)})),
  financialSummary:{gross:n(r.financialSummary?.gross),discount:n(r.financialSummary?.discount),subtotal:n(r.financialSummary?.subtotal),tax:n(r.financialSummary?.tax),total:n(r.financialSummary?.total),currencyCode:r.financialSummary?.currencyCode??'XAF'},
  estimatedTotalTTC: n(r.estimated_total),
  finalTotalTTC: n(r.actual_total),
  warrantyCovered: Boolean(r.warranty_covered),
  warrantyReference:r.warranty_reference??'',
  warranty:r.warranty?{id:s(r.warranty.id),version:n(r.warranty.version),coverageMode:r.warranty.coverage_mode,decisionStatus:r.warranty.decision_status,allocationStatus:r.warranty.allocation_status,providerId:r.warranty.provider_id?s(r.warranty.provider_id):null,providerCode:r.warranty.provider_code??null,providerName:r.warranty.provider_name??null,authorizationReference:r.warranty.authorization_reference??null,decisionComment:r.warranty.decision_comment??null,decidedAt:r.warranty.decision_at??null,decidedByName:r.warranty.decided_by_name??null,allocations:(r.warranty.allocations??[]).map((a:any)=>({repairOrderItemId:s(a.repair_order_item_id),manufacturerShareHT:n(a.manufacturer_share_ht),manufacturerTotal:n(a.manufacturer_total),customerTotal:n(a.customer_total),description:a.description,itemType:a.item_type,lineTotal:n(a.line_total),taxRate:n(a.tax_rate),itemStatus:a.item_status})),summary:{realTotal:n(r.warranty.summary?.realTotal),manufacturerTotal:n(r.warranty.summary?.manufacturerTotal),customerTotal:n(r.warranty.summary?.customerTotal)},claim:r.warranty.claim?{id:s(r.warranty.claim.id),claimNumber:r.warranty.claim.claim_number,status:r.warranty.claim.status,total:n(r.warranty.claim.total),amountReceived:n(r.warranty.claim.amount_received),balanceDue:n(r.warranty.claim.balance_due)}:null}:null,
  vehicleWarranty:r.vehicleWarranty??null,
  createdAt: r.created_at ?? "",
});
const mapPart = (r: any): SparePart => ({
  id: s(r.id),
  reference: r.reference,
  oemReference: r.oem_reference ?? "",
  name: r.name,
  categoryId: s(r.category_id),
  category: r.category_name ?? "Moteur",
  supplierId: s(r.supplier_id),
  supplier: r.supplier_name ?? "",
  brand: r.brand ?? "",
  description: r.description ?? "",
  locationBin: r.location_name ?? r.location_bin ?? "",
  stockQuantity: n(r.available_stock),
  physicalStock: n(r.current_stock),
  reservedStock: n(r.reserved_stock),
  availableStock: n(r.available_stock),
  minStockAlert: n(r.min_stock),
  maxStockLevel: n(r.max_stock),
  pendingOrderQuantity: n(r.pending_order_quantity),
  purchasePriceHT: n(r.purchase_price),
  sellingPriceHT: n(r.sale_price),
  tvaRate: n(r.tax_rate),
  marginRate: n(r.purchase_price)
    ? ((n(r.sale_price) - n(r.purchase_price)) / n(r.purchase_price)) * 100
    : 0,
  status: r.obsolete
    ? "DORMANT"
    : n(r.available_stock) <= 0
      ? "RUPTURE"
      : r.low_stock
        ? "FAIBLE"
        : "NORMAL",
  lastRestockedDate: r.updated_at ?? "",
  compatibilityList: [],
  stocks: (r.stocks??[]).map((stock:any)=>({id:s(stock.id),agencyId:s(stock.agency_id),agencyName:stock.agency_name??'',locationId:s(stock.location_id),locationName:stock.location_name??'Non précisé',physicalStock:n(stock.current_stock),reservedStock:n(stock.reserved_stock),availableStock:n(stock.available_stock),minStock:n(stock.min_stock),maxStock:n(stock.max_stock)})),
  orders:(r.orders??[]).map((x:any)=>({id:s(x.id),orderNumber:x.order_number,status:x.status,expectedAt:x.expected_at??'',quantityOrdered:n(x.quantity_ordered),quantityReceived:n(x.quantity_received),pendingQuantity:n(x.pending_quantity)})),
});
const mapDelivery = (r: any): Delivery => ({
  id: s(r.id),
  deliveryNumber: r.delivery_number,
  saleId: s(r.sale_id),
  saleNumber: r.sale_number ?? "",
  customerId: s(r.customer_id),
  customerName: r.customer_name ?? "",
  customerPhone: r.phone ?? "",
  vehicleId: s(r.vehicle_id),
  vehicleLabel: r.vehicle_label ?? "",
  vehicleVin: r.vin ?? "",
  vehiclePlate: r.registration_number ?? "",
  salesRepName: r.salesperson_name ?? "",
  deliverySpecialistName: r.delivery_specialist_name ?? "",
  agencyId: s(r.agency_id),
  deliveryDate: r.scheduled_at ?? "",
  deliveryTimeSlot: r.scheduled_at?.slice?.(11, 16) ?? "",
  status:
    deliveryStatusFromDb[r.status as keyof typeof deliveryStatusFromDb] ??
    "RDV_CONFIRME",
  checklist: {
    cleaningInterior: false,
    cleaningExterior: false,
    aestheticCheck: false,
    mechanicalCheck: false,
    documentsComplete: false,
    accessoriesFitted: false,
    fuelOrBatteryCharged: false,
    finalQualitySignoff: false,
    customerHandoverBriefing: false,
    customerSignature: false,
  },
  notes: r.customer_notes ?? "",
  ...(r.checklist_progress ? { checklistProgress: r.checklist_progress } : {}),
  rawStatus: r.status,
  deliveryLocation: r.delivery_location ?? "",
});
const mapInvoice = (r: any): Invoice => ({
  id: s(r.id),
  invoiceNumber: r.invoice_number,
  type:
    r.invoice_type === "vehicle"
      ? "FACTURE_VENTE_VN_VO"
      : r.invoice_type === "workshop"
        ? "FACTURE_ATELIER_SAV"
        : r.invoice_type === "parts" ? "FACTURE_PIECES" : r.delivery_service_delivery_id ? "FACTURE_COMPLEMENTAIRE_LIVRAISON" : "FACTURE_MANUELLE",
  customerId: s(r.customer_id),
  customerName: r.customer_name ?? "",
  relatedDocNumber: r.delivery_service_delivery_id ? `Livraison ${r.delivery_service_delivery_id} · Vente ${r.sale_id}` : r.part_sale_number ?? (r.sale_id
    ? `Vente ${r.sale_id}`
    : r.repair_order_id
      ? r.repair_order_number ?? `OR ${r.repair_order_id}`
      : ""),
  repairOrderId: r.repair_order_id ? s(r.repair_order_id) : undefined,
  collectionCircuit: r.collection_circuit ?? 'BILLING',
  issueDate: r.issue_date,
  dueDate: r.due_date ?? "",
  amountHT: n(r.subtotal),
  amountTVA: n(r.tax_total),
  amountTTC: n(r.total),
  paidAmountTTC: n(r.amount_paid),
  remainingAmountTTC: n(r.balance_due),
  status:
    invoiceStatusFromDb[(r.effective_status??r.status) as keyof typeof invoiceStatusFromDb] ??
    "BROUILLON",
  agencyId:s(r.agency_id),agencyName:r.agency_name??'',currencyCode:r.currency_code??undefined,notes:r.notes??'',archiveAvailable:r.archive_available==null?undefined:Boolean(r.archive_available),archiveStatus:r.archive_status??undefined,
  items:(r.items??[]).map((x:any)=>({id:s(x.id),description:x.description,quantity:n(x.quantity),unitPrice:n(x.unit_price),discount:n(x.discount),taxRate:n(x.tax_rate),taxAmount:n(x.tax_amount),lineTotal:n(x.line_total)})),
  payments:(r.payments??[]).map((x:any)=>({id:s(x.id),paymentNumber:x.payment_number,amount:n(x.amount),refundedAmount:n(x.refunded_amount),refundableRemaining:Math.max(0,n(x.amount)-n(x.refunded_amount)),paymentMethodId:s(x.payment_method_id),paymentMethod:x.payment_method,reference:x.reference??'',status:x.effective_status??x.status,paymentDate:x.payment_date,receivedByName:x.received_by_name??'',treasuryAccountId:x.treasury_account_id==null?undefined:s(x.treasury_account_id),treasuryAccountName:x.treasury_account_name??undefined,treasuryAccountCode:x.treasury_account_code??undefined,attachmentDocumentId:x.attachment_document_id==null?undefined:s(x.attachment_document_id),receiptArchiveAvailable:Boolean(x.receipt_archive_available),receiptArchiveStatus:x.receipt_archive_status??undefined})),
  creditNotes:(r.creditNotes??[]).map((x:any)=>({id:s(x.id),creditNoteNumber:x.credit_note_number,amount:n(x.amount),refundedAmount:n(x.refunded_amount),refundableRemaining:Math.max(0,n(x.amount)-n(x.refunded_amount)),reason:x.reason,status:x.status,issueDate:x.issue_date,createdByName:x.created_by_name??'',archiveAvailable:Boolean(x.archive_available),archiveStatus:x.archive_status??undefined})),
});

function resource<T>(key: readonly string[], path: string, map: (r: any) => T,requestEnabled=true) {
  return useQuery({
    queryKey: key,
    queryFn: async () => (await apiRequest<any[]>(path)).map(map),
    enabled: enabled()&&requestEnabled,
  });
}
export const useUsersQuery = (requestEnabled=true) =>
  useQuery({queryKey:erpKeys.users,enabled:enabled()&&requestEnabled,queryFn:async()=>(await apiRequest<any[]>("/users/directory")).map((r:any)=>
      ({
        id: s(r.id),
        name: r.displayName,
        email: "",
        role: ({DIRECTOR:'DIRECTION',SALES_AGENT:'SALES_REP',WORKSHOP_MANAGER:'WORKSHOP_CHIEF'} as Record<string,string>)[r.roles?.[0]] ?? r.roles?.[0] ?? "RECEPTIONIST",
        roles: (r.roles??[]).map((x:string)=>({DIRECTOR:'DIRECTION',SALES_AGENT:'SALES_REP',WORKSHOP_MANAGER:'WORKSHOP_CHIEF'} as Record<string,string>)[x]??x),
        primaryRole: (({DIRECTOR:'DIRECTION',SALES_AGENT:'SALES_REP',WORKSHOP_MANAGER:'WORKSHOP_CHIEF'} as Record<string,string>)[r.roles?.[0]] ?? r.roles?.[0] ?? "RECEPTIONIST"),
        roleTitle: "",
        avatar: r.avatar??"",
        agencyId: s(r.agencyId),
        agencyName: "",
        department: "",
        phone: "",
        status: r.isActive ? "active" : "inactive",
        isSystemSuperAdmin: Boolean(r.isSystemSuperAdmin),
        permissions: Array.isArray(r.permissions)?r.permissions:Object.keys(r.permissions??{}),
      }) as User)});
export const useCrmTeamMembersQuery=(requestEnabled=true)=>useQuery({queryKey:['crm','team-members'],enabled:enabled()&&requestEnabled,queryFn:()=>apiRequest<Array<{id:string;name:string;agencyId:string}>>('/crm/team-members')});
export const useAgenciesQuery = (requestEnabled=true) =>
  resource<Agency>(erpKeys.agencies, "/agencies", (r: any) => ({
    id: s(r.id),
    name: r.name,
    code: r.code,
    address: r.address ?? "",
    city: r.city ?? "",
    phone: r.phone ?? "",
    email: r.email ?? "",
    isMain: false,
    isActive: Boolean(r.isActive),
  }),requestEnabled);
export const useCustomersQuery = (search = "", type = "", requestEnabled = true) =>
  useQuery({
    queryKey: [...erpKeys.customers, search, type],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (type) params.set("type", type);
      const suffix = params.size ? `?${params}` : "";
      return (await apiRequest<any[]>(`/customers${suffix}`)).map(mapCustomer);
    },
    enabled: enabled() && requestEnabled,
  });
export const useCustomersPageQuery=(filters:{search?:string;type?:string;classification?:string;agencyId?:string;commercialId?:string;page:number;pageSize:number},requestEnabled=true)=>useQuery({
  queryKey:[...erpKeys.customers,'page',filters],
  queryFn:async()=>{const data=await apiRequest<PagedResult<any>>(`/customers?${pageParams(filters)}`);return{...data,items:data.items.map(mapCustomer)}},
  enabled:enabled()&&requestEnabled,
});
export const useLeadsQuery = (search = "", priority = "", requestEnabled = true, stage = "", commercialId = "") =>
  useQuery({
    queryKey: leadQueryKey(search,priority,stage,commercialId),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (priority) params.set("priority", priority);
      if (stage) params.set("stage", stage);
      if (commercialId) params.set("commercialId", commercialId);
      const suffix = params.size ? `?${params}` : "";
      return (await apiRequest<any[]>(`/leads${suffix}`)).map(mapLead);
    },
    enabled: enabled() && requestEnabled,
  });
export interface LeadStageAggregate{count:number;budget:number}
export type LeadStageSummary=Record<string,LeadStageAggregate>;
export const useLeadsPageQuery=(filters:{search?:string;priority?:string;stage?:string;commercialId?:string;archive?:'active'|'archived'|'all';page:number;pageSize:number},requestEnabled=true)=>useQuery({queryKey:[...leadQueryKey(filters.search,filters.priority,filters.stage,filters.commercialId),'page',filters.archive,filters.page,filters.pageSize],queryFn:async()=>{const data=await apiRequest<PagedResult<any>&{stageSummary:LeadStageSummary}>(`/leads?${pageParams(filters)}`);return{...data,items:data.items.map(mapLead)}},enabled:enabled()&&requestEnabled});
export const useKanbanColumnsQuery=(filters:{search?:string;priority?:string;commercialId?:string},limits:Record<string,number>,requestEnabled=true)=>useQueries({queries:Object.entries(limits).map(([stage,pageSize])=>({queryKey:[...leadQueryKey(filters.search,filters.priority,stage,filters.commercialId),'kanban',pageSize],queryFn:async()=>{const data=await apiRequest<PagedResult<any>&{stageSummary:LeadStageSummary}>(`/leads?${pageParams({...filters,stage,page:1,pageSize})}`);return{...data,items:data.items.map(mapLead)}},enabled:enabled()&&requestEnabled,staleTime:10_000}))});
export interface LeadDuplicateMatch{id:string;displayName:string;emailMatch:boolean;phoneMatch:boolean}
export const useLeadDuplicateCheck=()=>useMutation({mutationFn:({email='',phone=''}:{email?:string;phone?:string})=>{const params=new URLSearchParams();if(email)params.set('email',email);if(phone)params.set('phone',phone);return apiRequest<LeadDuplicateMatch[]>(`/leads/duplicates?${params}`)}});
export const useLeadTestDriveStateQuery=(leadId?:string)=>useQuery({
  queryKey:[...erpKeys.leads,leadId,'test-drive'],
  queryFn:()=>apiRequest<{hasActiveTestDrive:boolean;canStartTestDrive:boolean}>(`/leads/${encodeURIComponent(leadId!)}`),
  enabled:enabled()&&Boolean(leadId),
});
export const useLeadActivitiesQuery=(leadId?:string,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.leads,leadId,'activities'],queryFn:()=>apiRequest<CrmActivity[]>(`/leads/${leadId}/activities`),enabled:enabled()&&requestEnabled&&Boolean(leadId)});
export const useLeadQuotationsQuery=(opportunityId?:string,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.quotations,'opportunity',opportunityId],queryFn:()=>apiRequest<Quotation[]>(`/quotations/opportunity/${opportunityId}`),enabled:enabled()&&requestEnabled&&Boolean(opportunityId)});
export interface QuotationVehicleContext{opportunityId:string;testDriveId:string|null;recommendedVehicleId:string|null;ambiguous:boolean;testedVehicles:Array<{testDriveId:string;vehicleId:string;vin:string;stockNumber:string;vehicleLabel:string;returnedAt:string;eligible:boolean}>}
export const useQuotationVehicleContext=(opportunityId?:string,testDriveId?:string)=>useQuery({queryKey:[...erpKeys.quotations,'vehicle-context',opportunityId,testDriveId],queryFn:()=>apiRequest<QuotationVehicleContext>(`/quotations/opportunity/${opportunityId}/vehicle-context${testDriveId?`?testDriveId=${encodeURIComponent(testDriveId)}`:''}`),enabled:enabled()&&Boolean(opportunityId)});
export const useQuotationConfig=()=>useQuery({queryKey:[...erpKeys.quotations,'config'],queryFn:()=>apiRequest<{defaultVatRate:number;currencyCode:string;defaultTaxMode:'TAXABLE';defaultPriceInputMode:'HT'}>('/quotations/config'),enabled:enabled()});
export const useProformaConfig=()=>useQuery({queryKey:['proformas','config'],queryFn:()=>apiRequest<{defaultVatRate:number;currencyCode:string;defaultTaxMode:'TAXABLE';defaultPriceInputMode:'HT'}>('/proformas/config'),enabled:enabled()});
export interface CommercialModel{id:string;versionId:string;brand:string;model:string;version:string;revision:number;vehicle_type?:string;technical_category?:string;configuration?:string;technical_body_type?:string;engine_power?:string;displacement_cc?:number;cylinder_count?:number;powertrain_type?:string;combined_power_kw?:number;maximum_torque_nm?:number;power_ch?:number;acceleration_0_100_seconds?:number;maximum_speed_kmh?:number;electric_range_km?:number;combined_range_km?:number;fuel_tank_capacity_l?:number;fuel_consumption_l_100km?:number;seat_count?:number;interior_trim?:string;tire_dimensions?:string;drive_method?:string;gear_count?:number;driving_configuration?:string;length_mm?:number;width_mm?:number;height_mm?:number;advanced_sensors?:string;battery_cooling_function?:string;front_suspension?:string;rear_suspension?:string;front_brakes?:string;rear_brakes?:string;ventilated_front_discs?:boolean;ventilated_rear_discs?:boolean;central_screen_dashboard?:string;remote_app_control?:boolean;embedded_technologies?:string;connectivity?:string;multimedia_system?:string;other_technologies?:string;steering_system?:string;safety_features?:string;warranty_text?:string;warranty_duration_months?:number;warranty_mileage_limit_km?:number;availability_text?:string;delivery_lead_time?:string;additional_specs?:Record<string,unknown>|Array<{label:string;value:string;unit?:string;category?:string}>;catalogPrice:number;currency_code:string;is_commercially_available:boolean;images:Array<{id:string;url:string;thumbnailUrl?:string;isPrimary:boolean;sortOrder:number}>}
export const useCommercialModelsQuery=(requestEnabled=true,availableOnly=true)=>useQuery({queryKey:['commercial-models',availableOnly],queryFn:async()=>{const rows=await apiRequest<CommercialModel[]>(`/commercial-models?availableOnly=${availableOnly}`);return rows.map(row=>({...row,images:(row.images??[]).map(image=>({...image,url:assetUrl(image.url),thumbnailUrl:assetUrl(image.thumbnailUrl??image.url)}))}))},enabled:enabled()&&requestEnabled});
export const useCommercialModelImpact=(versionId?:string,requestEnabled=true)=>useQuery({queryKey:['commercial-model-impact',versionId],queryFn:()=>apiRequest<{versionId:string;versionLabel:string;affectedVehicles:number}>(`/commercial-models/by-version/${versionId}/impact`),enabled:enabled()&&requestEnabled&&Boolean(versionId)});
export const useCommercialCatalogActions=()=>{const qc=useQueryClient(),done=()=>qc.invalidateQueries({queryKey:['commercial-models']});return{
  create:useMutation({mutationFn:(body:Record<string,unknown>)=>apiRequest<CommercialModel>('/commercial-models',{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),
  update:useMutation({mutationFn:({id,...body}:{id:string}&Record<string,unknown>)=>apiRequest<CommercialModel>(`/commercial-models/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done}),
  addImages:useMutation({mutationFn:({id,images}:{id:string;images:Array<{dataUrl:string;name:string}>})=>apiRequest(`/commercial-models/${id}/images`,{method:'POST',body:JSON.stringify({images})}),onSuccess:done}),
  primaryImage:useMutation({mutationFn:({id,imageId}:{id:string;imageId:string})=>apiRequest(`/commercial-models/${id}/images/${imageId}/primary`,{method:'PATCH'}),onSuccess:done}),
  orderImages:useMutation({mutationFn:({id,imageIds}:{id:string;imageIds:string[]})=>apiRequest(`/commercial-models/${id}/images/order`,{method:'PATCH',body:JSON.stringify({imageIds})}),onSuccess:done}),
  removeImage:useMutation({mutationFn:({id,imageId}:{id:string;imageId:string})=>apiRequest(`/commercial-models/${id}/images/${imageId}`,{method:'DELETE'}),onSuccess:done}),
}};
export interface VehicleOrder{id:string;orderNumber:string;commercialModelId:string|null;brandId:string;modelId:string;versionId:string|null;agencyId:string;agencyName:string;createdByName:string;brand:string;model:string;version:string|null;illustrationUrl:string|null;orderedAt:string;quantityOrdered:number;quantityReceived:number;quantityRemaining:number;status:'ordered'|'partially_received'|'received'}
export interface VehicleOrderDetail extends VehicleOrder{receipts:Array<{id:string;quantityReceived:number;vehicleIds:string[];receivedAt:string;receivedByName:string}>;vehicles:Array<{id:string;stockNumber:string;vin:string|null;status:string;received:boolean}>}
export interface VehicleOrderReferences{brands:Array<{id:string;name:string}>;models:Array<{id:string;brandId:string;name:string}>;versions:Array<{id:string;modelId:string;name:string}>}
export const useVehicleOrderReferencesQuery=(requestEnabled=true)=>useQuery({queryKey:['vehicle-order-references'],queryFn:()=>apiRequest<VehicleOrderReferences>('/vehicle-order-references'),enabled:enabled()&&requestEnabled});
export const useVehicleOrdersQuery=(filters:{page:number;pageSize:number;search?:string;brandId?:string;modelId?:string;status?:string;agencyId?:string},requestEnabled=true)=>useQuery({queryKey:['vehicle-orders',filters],queryFn:()=>apiRequest<PagedResult<VehicleOrder>>(`/vehicle-orders?${pageParams(filters)}`),enabled:enabled()&&requestEnabled});
export const useVehicleOrderQuery=(id?:string,requestEnabled=true)=>useQuery({queryKey:['vehicle-orders',id,'detail'],queryFn:()=>apiRequest<VehicleOrderDetail>(`/vehicle-orders/${id}`),enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useVehicleOrderActions=()=>{const qc=useQueryClient(),done=async()=>{await Promise.all([qc.invalidateQueries({queryKey:['vehicle-orders']}),qc.invalidateQueries({queryKey:['vehicle-order-references']}),qc.invalidateQueries({queryKey:['vehicle-references']}),qc.invalidateQueries({queryKey:erpKeys.vehicles})])};return{
 create:useMutation({mutationFn:(body:({brandId:string;brandName?:never}|{brandName:string;brandId?:never})&({modelId:string;modelName?:never}|{modelName:string;modelId?:never})&{versionId?:string;quantity:number;clientRequestId:string;illustration?:{dataUrl:string;name:string}})=>apiRequest<VehicleOrder>('/vehicle-orders',{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),
 receive:useMutation({mutationFn:({id,...body}:{id:string;quantity:number;clientRequestId:string})=>apiRequest<VehicleOrder>(`/vehicle-orders/${id}/receipts`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),
}};
export type QuotationCreateLine={vehicleId?:string;commercialModelId?:string;quantity:number;unitPrice:number;discount:number;description?:string};
export const useCreateQuotation=()=>{const qc=useQueryClient();return useMutation({mutationFn:(body:{opportunityId?:string;customerId?:string;items:QuotationCreateLine[];clientRequestId:string;validUntil?:string;notes?:string;taxMode:'TAXABLE'|'TAX_EXEMPT';priceInputMode:'HT'|'TTC';taxRate:number})=>apiRequest<Quotation>('/quotations',{method:'POST',body:JSON.stringify(body)}),onSuccess:quote=>{void qc.invalidateQueries({queryKey:erpKeys.quotations});void qc.invalidateQueries({queryKey:erpKeys.leads});if(quote.opportunityId)void qc.invalidateQueries({queryKey:[...erpKeys.leads,quote.opportunityId,'activities']});void qc.invalidateQueries({queryKey:erpKeys.customers})}})};
export interface ProformaItem{id:string;vehicleId:string|null;commercialModelId:string|null;description:string;quantity:number;unit_price:number;discount:number;tax_rate:number;line_total:number;availability_snapshot?:string|null;selected_images_snapshot?:string|null;selectedImageIds:string[]}
export interface Proforma{id:string;proforma_number?:string|null;customer_id:string|null;customer_name:string;direct_recipient_snapshot?:Record<string,unknown>|string|null;source_quotation_id?:string|null;opportunity_id?:string|null;source_sale_id?:string|null;status:'draft'|'issued'|'expired'|'cancelled';valid_until?:string|null;subtotal:number;discount_total:number;tax_total:number;total:number;currency_code:string;created_at:string;cancellation_reason?:string|null;items?:ProformaItem[]}
export const useProformasQuery=(filters:{search?:string;status?:string;customerId?:string;sortBy?:string;sortOrder?:'asc'|'desc';page:number;pageSize:number},requestEnabled=true)=>{
 const params=pageParams({...filters,status:filters.status==='all'?undefined:filters.status}).toString();
 return useQuery({queryKey:['proformas',params],queryFn:({signal})=>apiRequest<PagedResult<Proforma>>(`/proformas?${params}`,{signal}),enabled:enabled()&&requestEnabled});
};
export const useProformaQuery=(id?:string)=>useQuery({queryKey:['proformas',id],queryFn:()=>apiRequest<Proforma>(`/proformas/${id}`),enabled:enabled()&&Boolean(id)});
export const useCreateProforma=()=>{const qc=useQueryClient();return useMutation({mutationFn:(body:Record<string,unknown>)=>apiRequest<Proforma>('/proformas',{method:'POST',body:JSON.stringify(body)}),onSuccess:()=>void qc.invalidateQueries({queryKey:['proformas']})})};
export const useCreateProformaFromSale=()=>{const qc=useQueryClient();return useMutation({mutationFn:(saleId:string)=>apiRequest<Proforma>(`/proformas/from-sale/${saleId}`,{method:'POST'}),onSuccess:()=>void qc.invalidateQueries({queryKey:['proformas']})})};
export const useUpdateProforma=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:{id:string}&Record<string,unknown>)=>apiRequest<Proforma>(`/proformas/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:data=>{void qc.invalidateQueries({queryKey:['proformas']});void qc.invalidateQueries({queryKey:['proformas',data.id]})}})};
export const useIssueProforma=()=>{const qc=useQueryClient();return useMutation({mutationFn:(id:string)=>apiRequest<Proforma>(`/proformas/${id}/issue`,{method:'POST'}),onSuccess:data=>{qc.setQueryData(['proformas',data.id],data);void qc.invalidateQueries({queryKey:['documents']})},onSettled:()=>qc.invalidateQueries({queryKey:['proformas']})})};
export const useCancelProforma=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest<Proforma>(`/proformas/${id}/cancel`,{method:'POST',body:JSON.stringify({reason})}),onSuccess:data=>{void qc.invalidateQueries({queryKey:['proformas']});void qc.invalidateQueries({queryKey:['proformas',data.id]})}})};
export const useUpdateQuotation=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:{id:string;discount?:number;validUntil?:string;notes?:string})=>apiRequest<Quotation>(`/quotations/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:erpKeys.quotations});void qc.invalidateQueries({queryKey:erpKeys.leads})}})};
export const useValidateQuotation=()=>{const qc=useQueryClient();return useMutation({mutationFn:(id:string)=>apiRequest<Quotation>(`/quotations/${id}/validate`,{method:'POST'}),onSettled:()=>{void qc.invalidateQueries({queryKey:erpKeys.quotations});void qc.invalidateQueries({queryKey:erpKeys.leads})}})};
export const useRetryQuotationArchive=()=>{const qc=useQueryClient();return useMutation({mutationFn:(id:string)=>apiRequest<Quotation>(`/quotations/${id}/archive`,{method:'POST'}),onSettled:()=>{void qc.invalidateQueries({queryKey:erpKeys.quotations});void qc.invalidateQueries({queryKey:erpKeys.leads})}})};
export const useCancelQuotation=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,status='cancelled',reason}:{id:string;status?:'cancelled'|'rejected';reason:string})=>apiRequest<Quotation>(`/quotations/${id}/cancel`,{method:'POST',body:JSON.stringify({status,reason})}),onSuccess:()=>{void qc.invalidateQueries({queryKey:erpKeys.quotations});void qc.invalidateQueries({queryKey:erpKeys.leads})}})};
export const useUpdateLead=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:Record<string,unknown>&{id:string})=>apiRequest(`/leads/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:()=>qc.invalidateQueries({queryKey:erpKeys.leads})})};
export const useLeadArchiveActions=()=>{const qc=useQueryClient(),done=()=>qc.invalidateQueries({queryKey:erpKeys.leads});return{archive:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/leads/${id}/archive`,{method:'POST',body:JSON.stringify({reason})}),onSuccess:done}),reactivate:useMutation({mutationFn:(id:string)=>apiRequest(`/leads/${id}/reactivate`,{method:'POST'}),onSuccess:done})}};
type CrmAppointmentMutationResult={id:string;warnings?:string[]};
export const useCreateCrmAppointment=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:{id:string;scheduledAt:string;durationMinutes?:number;subject?:string;description?:string;overrideConflict?:boolean;overrideReason?:string})=>apiRequest<CrmAppointmentMutationResult>(`/leads/${id}/appointments`,{method:'POST',body:JSON.stringify(body)}),onSuccess:(_data,input)=>{void qc.invalidateQueries({queryKey:erpKeys.leads});void qc.invalidateQueries({queryKey:[...erpKeys.leads,input.id,'activities']});void qc.invalidateQueries({queryKey:erpKeys.notifications})}})};
export const useUpdateCrmAppointment=()=>{const qc=useQueryClient();return useMutation({mutationFn:({leadId,appointmentId,...body}:{leadId:string;appointmentId:string;scheduledAt:string;durationMinutes:number;subject?:string;description?:string})=>apiRequest<CrmAppointmentMutationResult>(`/leads/${leadId}/appointments/${appointmentId}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:(_data,input)=>{void qc.invalidateQueries({queryKey:erpKeys.leads});void qc.invalidateQueries({queryKey:[...erpKeys.leads,input.leadId,'activities']});void qc.invalidateQueries({queryKey:erpKeys.notifications})}})};
export const useCancelCrmAppointment=()=>{const qc=useQueryClient();return useMutation({mutationFn:({leadId,appointmentId,reason}:{leadId:string;appointmentId:string;reason:string})=>apiRequest(`/leads/${leadId}/appointments/${appointmentId}/cancel`,{method:'POST',body:JSON.stringify({reason})}),onSuccess:(_data,input)=>{void qc.invalidateQueries({queryKey:erpKeys.leads});void qc.invalidateQueries({queryKey:[...erpKeys.leads,input.leadId,'activities']});void qc.invalidateQueries({queryKey:erpKeys.notifications})}})};
export const useCreateCrmTestDrive=()=>{const qc=useQueryClient();return useMutation({mutationFn:({leadId,...body}:{leadId:string;vehicleId:string;licenseNumber:string;mileageOut:number;durationMinutes:number})=>apiRequest<{id:string;visitId:string;opportunityId:string;leadId:string;stage:string;status:string}>(`/showroom/crm/leads/${leadId}/test-drives`,{method:'POST',body:JSON.stringify(body)}),onSuccess:(_data,input)=>{void qc.invalidateQueries({queryKey:erpKeys.leads});void qc.invalidateQueries({queryKey:[...erpKeys.leads,input.leadId,'activities']});void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:['showroom']});void qc.invalidateQueries({queryKey:erpKeys.notifications})}})};
export interface VehicleFilters {
  view?: 'active' | 'sold' | 'all';
  agencyId?: string;
  search?: string;
  status?: string;
  type?: string;
  fuel?: string;
  brandId?: string;
  modelId?: string;
  dormant?: boolean;
  sort?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  pageSize?: number;
  locationType?: 'PARC'|'SHOWROOM'|'GARAGE'|'';
  assignment?: string;
  presence?: 'physical'|'ordered'|'';
  vehicleOrderId?: string;
  excludeTestDriveReserved?: boolean;
}
export interface VehicleListResult {
  items: Vehicle[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
export const useVehicleListQuery = (filters: VehicleFilters = {}, requestEnabled = true) =>
  useQuery({
    queryKey: [...erpKeys.vehicles, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== "" && value !== false)
          params.set(key, String(value));
      });
      const data = await apiRequest<{
        items: any[];
        total: number;
        page: number;
        pageSize: number; totalPages: number;
      }>(`/vehicles?${params}`);
      return {...data,items:data.items.map(mapVehicle)} satisfies VehicleListResult;
    },
    enabled: enabled() && requestEnabled,
  });
export const useVehiclesQuery = (filters: VehicleFilters = {}, requestEnabled = true) => {
  const query=useVehicleListQuery(filters,requestEnabled);
  return {...query,data:query.data?.items};
};
export interface VehicleFilterOption { id:string; name:string }
export interface VehicleModelFilterOption extends VehicleFilterOption { brandId:string }
export const useVehicleFilterOptionsQuery=(filters:{agencyId?:string;view?:VehicleFilters['view'];brandId?:string;locationType?:string}={},requestEnabled=true)=>useQuery({
  queryKey:[...erpKeys.vehicles,'filter-options',filters],
  queryFn:()=>{const params=new URLSearchParams();Object.entries(filters).forEach(([key,value])=>{if(value)params.set(key,value)});return apiRequest<{brands:VehicleFilterOption[];models:VehicleModelFilterOption[];locations:Array<{id:string;name:string;type:'PARC'|'SHOWROOM'|'GARAGE';agencyId:string;agencyName:string}>}>(`/vehicles/filter-options?${params}`)},
  enabled:enabled()&&requestEnabled,
});
export interface VehicleStats {
  total:number; physical:number; ordered:number; inTransit:number; received:number; preparation:number;
  available:number; availableForSale:number; reserved:number; sold:number; delivered:number; dormant:number; stockValue?:number;
}
export const useVehicleStatsQuery=(agencyId?:string)=>useQuery({
  queryKey:[...erpKeys.vehicles,'stats',agencyId],
  queryFn:()=>apiRequest<VehicleStats>(`/vehicles/stats${agencyId?`?agencyId=${encodeURIComponent(agencyId)}`:''}`),
  enabled:enabled(),
});
export const useVehicleLocationCountsQuery=(agencyId?:string,view:'active'|'sold'|'all'='active')=>useQuery({queryKey:[...erpKeys.vehicles,'location-counts',agencyId,view],queryFn:()=>{const params=new URLSearchParams({view});if(agencyId)params.set('agencyId',agencyId);return apiRequest<{total:number;park:number;showroom:number;garage:number;unassigned:number}>(`/vehicles/location-counts?${params}`)},enabled:enabled()});
export interface VehicleLocationRecord{id:string;agencyId:string;agencyName:string;name:string;type:'PARC'|'SHOWROOM'|'GARAGE';isActive:boolean}
export const useVehicleLocationsQuery=(filters:{agencyId?:string;type?:string;active?:boolean}={},requestEnabled=true)=>useQuery({queryKey:[...erpKeys.vehicles,'locations',filters],queryFn:()=>apiRequest<VehicleLocationRecord[]>(`/vehicle-locations?${pageParams(filters)}`),enabled:enabled()&&requestEnabled});
export const useVehicleTransferAgenciesQuery=(requestEnabled=true)=>useQuery({queryKey:[...erpKeys.vehicles,'transfer-agencies'],queryFn:()=>apiRequest<Array<{id:string;name:string}>>('/vehicle-transfer-agencies'),enabled:enabled()&&requestEnabled});
export const useVehicleTransferLocationsQuery=(agencyId?:string,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.vehicles,'transfer-locations',agencyId],queryFn:()=>apiRequest<VehicleLocationRecord[]>(`/vehicle-transfer-locations?agencyId=${encodeURIComponent(agencyId!)}`),enabled:enabled()&&requestEnabled&&Boolean(agencyId)});
export const useVehicleLocationActions=()=>{const qc=useQueryClient(),done=()=>{void qc.invalidateQueries({queryKey:erpKeys.vehicles})};return{create:useMutation({mutationFn:(body:{agencyId:string;name:string;type:'PARC'|'SHOWROOM'|'GARAGE'})=>apiRequest('/vehicle-locations',{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),update:useMutation({mutationFn:({id,...body}:{id:string;name?:string;isActive?:boolean})=>apiRequest(`/vehicle-locations/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done})}};
export interface VehicleCreateAgency {id:string;name:string;code:string;currencyCode:string;financialAllowed:boolean}
export const useVehicleCreateAgenciesQuery=(requestEnabled=true)=>useQuery({queryKey:[...erpKeys.vehicles,'create-agencies'],queryFn:()=>apiRequest<VehicleCreateAgency[]>('/vehicles/agencies/create'),enabled:enabled()&&requestEnabled});
export const useSalesQuery = (requestEnabled=true) => useQuery({queryKey:erpKeys.sales,queryFn:async()=>(await apiRequest<any[]>('/sales')).map(mapSale),enabled:enabled()&&requestEnabled});
export interface PagedResult<T>{items:T[];total:number;page:number;pageSize:number;totalPages:number}
const pageParams=(filters:Record<string,string|number|boolean|undefined>)=>{const p=new URLSearchParams();Object.entries(filters).forEach(([key,value])=>{if(value!==undefined&&value!==''&&value!==false)p.set(key,String(value))});return p};
export const useSalesPageQuery=(filters:Record<string,string|number|undefined>,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.sales,'page',filters],queryFn:async()=>{const normalized={...filters,status:filters.status?saleStatusToDb[filters.status as keyof typeof saleStatusToDb]??filters.status:undefined};const data=await apiRequest<PagedResult<any>&{summary:{totalRevenue:number;financedCount:number}}>(`/sales?${pageParams(normalized)}`);return{...data,items:data.items.map(mapSale)}},enabled:enabled()&&requestEnabled});
export const useQuotationsQuery = (requestEnabled=true) => useQuery({queryKey:erpKeys.quotations,queryFn:()=>apiRequest<Quotation[]>('/quotations'),enabled:enabled()&&requestEnabled});
export const useQuotationsPageQuery=(filters:Record<string,string|number|undefined>,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.quotations,'page',filters],queryFn:()=>apiRequest<PagedResult<Quotation>>(`/quotations?${pageParams(filters)}`),enabled:enabled()&&requestEnabled});
export const useRepairOrdersQuery = (search="",status="",requestEnabled=true) => useQuery({queryKey:[...erpKeys.repairOrders,search,status],queryFn:async()=>{const p=new URLSearchParams();if(search)p.set('search',search);if(status)p.set('status',status);return(await apiRequest<any[]>(`/repair-orders?${p}`)).map(mapRepair)},enabled:enabled()&&requestEnabled});
export const useActiveRepairOrdersQuery = (requestEnabled=true) => useQuery({queryKey:[...erpKeys.repairOrders,'active'],queryFn:async()=>(await apiRequest<any[]>('/repair-orders?active=true')).map(mapRepair),enabled:enabled()&&requestEnabled});
export const useRepairOrdersPageQuery=(filters:Record<string,string|number|undefined>,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.repairOrders,'page',filters],queryFn:async()=>{const normalized={...filters,status:filters.status?repairOrderStatusToDb[filters.status as keyof typeof repairOrderStatusToDb]??filters.status:undefined};const data=await apiRequest<PagedResult<any>>(`/repair-orders?${pageParams(normalized)}`);return{...data,items:data.items.map(mapRepair)}},enabled:enabled()&&requestEnabled});
export interface RepairOrderStats {total:number;inWorkshop:number;in_progress:number;warranty:number;revenue:number;baysTotal:number;baysOccupied:number}
export const useRepairStatsQuery = () => useQuery({queryKey:["repair-orders","stats"],queryFn:()=>apiRequest<RepairOrderStats>("/repair-orders/stats"),enabled:enabled()});
export const usePartsQuery = (agencyId?:string,filters:{search?:string;categoryId?:string}={},requestEnabled=true) => useQuery({queryKey:[...erpKeys.parts,agencyId,filters],queryFn:async()=>{const p=new URLSearchParams();if(agencyId)p.set('agencyId',agencyId);if(filters.search)p.set('search',filters.search);if(filters.categoryId)p.set('categoryId',filters.categoryId);return(await apiRequest<any[]>(`/parts?${p}`)).map(mapPart);},enabled:enabled()&&Boolean(agencyId)&&requestEnabled});
export const usePartsPageQuery=(agencyId:string|undefined,filters:Record<string,string|number|boolean|undefined>,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.parts,'page',agencyId,filters],queryFn:async()=>{const data=await apiRequest<PagedResult<any>&{summary:{referenceCount:number;stockValue:number|null;knownStockValue:number|null;unknownArticleCount:number|null;valuationIncomplete:boolean|null;lowStockCount:number|null;pendingOrderQuantity:number|null}}>(`/parts?${pageParams({agencyId,...filters})}`);return{...data,items:data.items.map(mapPart)}},enabled:enabled()&&Boolean(agencyId)&&requestEnabled});
export interface PartCategory {id:string;parent_id:string|null;name:string;code:string;description:string|null;is_active:number|boolean}
export const usePartCategoriesQuery=(requestEnabled=true)=>useQuery({queryKey:['part-categories'],queryFn:()=>apiRequest<PartCategory[]>('/part-categories'),enabled:enabled()&&requestEnabled});
export const useSavePartCategory=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:{id?:string;name:string;code:string;parentId:string|null;description:string;isActive:boolean})=>apiRequest(id?`/part-categories/${id}`:'/part-categories',{method:id?'PATCH':'POST',body:JSON.stringify(body)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['part-categories']});void qc.invalidateQueries({queryKey:['part-references']})}})};
export interface PartLocation {id:string;agencyId:string;agencyName:string;name:string;type:'warehouse';address:string;isActive:boolean}
export interface PartLocationAgency {id:string;name:string;code:string}
export const usePartLocationAgenciesQuery=(actorId?:string,requestEnabled=true)=>useQuery({queryKey:['part-location-agencies',actorId],queryFn:()=>apiRequest<PartLocationAgency[]>('/part-locations/agencies'),enabled:enabled()&&requestEnabled&&Boolean(actorId)});
export const usePartLocationsQuery=(agencyId?:string,actorId?:string,requestEnabled=true)=>useQuery({queryKey:['part-locations',actorId,agencyId],queryFn:()=>apiRequest<PartLocation[]>(`/part-locations?targetAgency=${encodeURIComponent(agencyId!)}`),enabled:enabled()&&requestEnabled&&Boolean(agencyId)&&Boolean(actorId)});
export const useSavePartLocation=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,targetAgency,...body}:{id?:string;targetAgency:string;name:string;address:string;isActive:boolean})=>apiRequest(id?`/part-locations/${id}`:`/part-locations?targetAgency=${encodeURIComponent(targetAgency)}`,{method:id?'PATCH':'POST',body:JSON.stringify(body)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['part-locations']});void qc.invalidateQueries({queryKey:['part-references']})}})};
export const usePartReferencesQuery=(agencyId?:string,requestEnabled=true)=>useQuery({queryKey:['part-references',agencyId],queryFn:()=>apiRequest<any>(`/part-references?agencyId=${encodeURIComponent(agencyId!)}`),enabled:enabled()&&requestEnabled&&Boolean(agencyId),staleTime:300_000});
export const usePurchaseOrdersQuery=(agencyId?:string,page=1,pageSize=10,requestEnabled=true)=>useQuery({queryKey:['purchase-orders',agencyId,'page',page,pageSize],queryFn:()=>apiRequest<PagedResult<any>>(`/purchase-orders?agencyId=${encodeURIComponent(agencyId!)}&page=${page}&pageSize=${pageSize}`),enabled:enabled()&&requestEnabled&&Boolean(agencyId)});
export const useSupplierInvoicesQuery=(filters:Record<string,string|number|boolean|undefined>={},requestEnabled=true)=>useQuery({queryKey:['supplier-invoices',filters],queryFn:()=>apiRequest<PagedResult<any>>(`/supplier-invoices?${pageParams(filters)}`),enabled:enabled()&&requestEnabled});
export const useSupplierInvoiceIndicators=(from?:string,to?:string,requestEnabled=true)=>useQuery({queryKey:['supplier-invoices','indicators',from,to],queryFn:()=>apiRequest<any>(`/supplier-invoices/indicators?${pageParams({from,to})}`),enabled:enabled()&&requestEnabled});
export const useSupplierInvoiceOptions=(requestEnabled=true)=>useQuery({queryKey:['supplier-invoices','options'],queryFn:()=>apiRequest<any>('/supplier-invoices/options'),enabled:enabled()&&requestEnabled,staleTime:120_000});
export const useSupplierInvoiceDetail=(id?:string,requestEnabled=true)=>useQuery({queryKey:['supplier-invoices',id],queryFn:()=>apiRequest<any>(`/supplier-invoices/${id}`),enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useSupplierInvoiceActions=()=>{const qc=useQueryClient(),done=()=>void qc.invalidateQueries({queryKey:['supplier-invoices']});return{create:useMutation({mutationFn:(body:any)=>apiRequest<any>('/supplier-invoices',{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),transition:useMutation({mutationFn:({id,action,...body}:any)=>apiRequest(`/supplier-invoices/${id}/${action}`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),budget:useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/supplier-invoices/${id}/budget-link`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),payment:useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/supplier-invoices/${id}/payments`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),credit:useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/supplier-invoices/${id}/credits`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),creditTransition:useMutation({mutationFn:({id,action,...body}:any)=>apiRequest(`/supplier-credits/${id}/${action}`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done})}};
export const usePurchaseOrderDetailQuery=(id?:string,agencyId?:string)=>useQuery({queryKey:['purchase-orders',id,agencyId],queryFn:()=>apiRequest<any>(`/purchase-orders/${id}?agencyId=${encodeURIComponent(agencyId!)}`),enabled:enabled()&&Boolean(id)&&Boolean(agencyId)});
export const useDeliveriesQuery = (
  filters: { search?: string; status?: string; dateFrom?: string; dateTo?: string; assignedUserId?: string; active?: boolean } = {},
  requestEnabled = true,
) =>
  useQuery({
    queryKey: [...erpKeys.deliveries, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, String(value)); });
      return (await apiRequest<any[]>(`/deliveries?${params}`)).map(mapDelivery);
    },
    enabled: enabled() && requestEnabled,
  });
export const useDeliveriesPageQuery=(filters:Record<string,string|number|undefined>,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.deliveries,'page',filters],queryFn:async()=>{const data=await apiRequest<PagedResult<any>>(`/deliveries?${pageParams(filters)}`);return{...data,items:data.items.map(mapDelivery)}},enabled:enabled()&&requestEnabled});
export const useInvoicesQuery = (filters:Record<string,string>={},requestEnabled=true) => useQuery({queryKey:[...erpKeys.invoices,filters],queryFn:async()=>{const p=new URLSearchParams();Object.entries(filters).forEach(([k,v])=>{if(v)p.set(k==='agencyId'?'billingAgencyId':k,v)});return(await apiRequest<any[]>(`/invoices?${p}`)).map(mapInvoice)},enabled:enabled()&&requestEnabled});
export const useInvoicesPageQuery=(filters:Record<string,string|number|undefined>,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.invoices,'page',filters],queryFn:async()=>{const normalized:Record<string,string|number|undefined>={...filters,billingAgencyId:filters.agencyId};delete normalized.agencyId;const data=await apiRequest<PagedResult<any>&{summary:{billed:number;paid?:number;due?:number;overdue?:number}}>(`/invoices?${pageParams(normalized)}`);return{...data,items:data.items.map(mapInvoice)}},enabled:enabled()&&requestEnabled});
export const useInvoiceQuery=(id?:string,agencyId?:string,requestEnabled=true)=>useQuery({queryKey:['invoices',id,agencyId],queryFn:async()=>mapInvoice(await apiRequest<any>(`/invoices/${id}?billingAgencyId=${encodeURIComponent(agencyId!)}`)),enabled:enabled()&&requestEnabled&&Boolean(id)&&Boolean(agencyId)});
export const useInvoicePaymentsQuery=(id:string|undefined,page=1,pageSize=10,requestEnabled=true)=>useQuery({queryKey:['invoices',id,'payments',page,pageSize],queryFn:async()=>{const data=await apiRequest<PagedResult<any>>(`/invoices/${id}/payments?page=${page}&pageSize=${pageSize}`);return{...data,items:data.items.map(x=>({id:s(x.id),paymentNumber:x.payment_number,amount:n(x.amount),refundedAmount:n(x.refunded_amount),refundableRemaining:Math.max(0,n(x.amount)-n(x.refunded_amount)),paymentMethodId:s(x.payment_method_id),paymentMethod:x.payment_method,reference:x.reference??'',status:x.effective_status??x.status,paymentDate:x.payment_date,receivedByName:x.received_by_name??'',treasuryAccountId:x.treasury_account_id==null?undefined:s(x.treasury_account_id),treasuryAccountName:x.treasury_account_name??undefined,treasuryAccountCode:x.treasury_account_code??undefined,attachmentDocumentId:x.attachment_document_id==null?undefined:s(x.attachment_document_id),receiptArchiveAvailable:Boolean(x.receipt_archive_available),receiptArchiveStatus:x.receipt_archive_status??undefined}))}},enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useInvoiceRefundsQuery=(id:string|undefined,page=1,pageSize=10,requestEnabled=true)=>useQuery({queryKey:['invoices',id,'refunds',page,pageSize],queryFn:async()=>{const data=await apiRequest<PagedResult<any>>(`/invoices/${id}/refunds?page=${page}&pageSize=${pageSize}`);return{...data,items:data.items.map(x=>({id:s(x.id),paymentId:s(x.payment_id),creditNoteId:s(x.credit_note_id),amount:n(x.amount),reason:x.reason??'',refundedAt:x.refunded_at,paymentNumber:x.payment_number,creditNoteNumber:x.credit_note_number,refundedByName:x.refunded_by_name??''}))}},enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useInvoiceCreditsQuery=(id:string|undefined,page=1,pageSize=10,requestEnabled=true)=>useQuery({queryKey:['invoices',id,'credit-notes',page,pageSize],queryFn:async()=>{const data=await apiRequest<PagedResult<any>>(`/invoices/${id}/credit-notes?page=${page}&pageSize=${pageSize}`);return{...data,items:data.items.map(x=>({id:s(x.id),creditNoteNumber:x.credit_note_number,amount:n(x.amount),refundedAmount:n(x.refunded_amount),refundableRemaining:Math.max(0,n(x.amount)-n(x.refunded_amount)),reason:x.reason,status:x.status,issueDate:x.issue_date,createdByName:x.created_by_name??'',archiveAvailable:Boolean(x.archive_available),archiveStatus:x.archive_status??undefined}))}},enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useBillingConfigQuery=(agencyId?:string)=>useQuery({queryKey:['billing-config',agencyId],queryFn:()=>apiRequest<{defaultVatRate:number;currencyCode:string}>(`/billing/config?agencyId=${encodeURIComponent(agencyId!)}`),enabled:enabled()&&Boolean(agencyId),staleTime:300_000});
export const useCustomerDetailQuery = (id?: string) =>
  useQuery({
    queryKey: ["customers", id],
    queryFn: async () => mapCustomer(await apiRequest<any>(`/customers/${id}`)),
    enabled: enabled() && Boolean(id),
  });
export const useCustomer360Query = (id?: string,pages:Record<string,number>={},pageSize=7) =>
  useQuery({
    queryKey: ["customers", id, "360",pages,pageSize],
    queryFn: async () => {
      const data = await apiRequest<any>(`/customers/${id}/360?${pageParams({...pages,pageSize})}`);
      const mapPage=(value:any,mapper:(item:any)=>any)=>Array.isArray(value)?value.map(mapper):{...value,items:(value?.items??[]).map(mapper)};
      return {
        ...data,
        customer: mapCustomer(data.customer),
        vehicles: mapPage(data.vehicles,(v: any) => ({
          ...v,
          status:
            vehicleStatusFromDb[v.status as keyof typeof vehicleStatusFromDb] ??
            v.status,
        })),
        sales: mapPage(data.sales,(sale: any) => ({
          ...sale,
          status:
            saleStatusFromDb[sale.status as keyof typeof saleStatusFromDb] ??
            sale.status,
        })),
        repairOrders: mapPage(data.repairOrders,(order: any) => ({
          ...order,
          status:
            repairOrderStatusFromDb[
              order.status as keyof typeof repairOrderStatusFromDb
            ] ?? order.status,
        })),
        invoices: mapPage(data.invoices,(invoice: any) => ({
          ...invoice,
          status:
            invoiceStatusFromDb[
              invoice.status as keyof typeof invoiceStatusFromDb
            ] ?? invoice.status,
        })),
      };
    },
    enabled: enabled() && Boolean(id),
  });
export function useCreateCustomerContact(customerId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: any) =>
      apiRequest(`/customers/${customerId}/contacts`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["customers", customerId, "360"] }),
  });
}
export const useUpdateCustomer=(customerId?:string)=>{const qc=useQueryClient();return useMutation({mutationFn:(body:Record<string,unknown>)=>apiRequest(`/customers/${customerId}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['customers',customerId,'360']});void qc.invalidateQueries({queryKey:erpKeys.customers})}})};
export const useCustomerContactActions=(customerId?:string)=>{const qc=useQueryClient(),done=()=>qc.invalidateQueries({queryKey:['customers',customerId,'360']});return{update:useMutation({mutationFn:({id,...body}:{id:string;firstName:string;lastName:string;roleTitle?:string;email?:string;phone?:string;isPrimary?:boolean})=>apiRequest(`/customers/${customerId}/contacts/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done}),deactivate:useMutation({mutationFn:({id,reason}:{id:string;reason?:string})=>apiRequest(`/customers/${customerId}/contacts/${id}/deactivate`,{method:'POST',body:JSON.stringify({reason})}),onSuccess:done}),reactivate:useMutation({mutationFn:(id:string)=>apiRequest(`/customers/${customerId}/contacts/${id}/reactivate`,{method:'POST'}),onSuccess:done})}};
export const useCustomerContactHistoryQuery=(customerId?:string,contactId?:string)=>useQuery({queryKey:['customers',customerId,'contacts',contactId,'history'],queryFn:()=>apiRequest<any[]>(`/customers/${customerId}/contacts/${contactId}/history`),enabled:enabled()&&Boolean(customerId&&contactId)});
export const useVehicleDetailQuery = (id?: string) =>
  useQuery({
    queryKey: ["vehicles", id],
    queryFn: async () => mapVehicle(await apiRequest<any>(`/vehicles/${id}`)),
    enabled: enabled() && Boolean(id),
  });
export const useVehicle360Query = (id?: string) =>
  useQuery({
    queryKey: ["vehicles", id, "360"],
    queryFn: async () => {
      const data = await apiRequest<any>(`/vehicles/${id}/360`);
      return {
        ...data,
        technicalMissing: {
          fiscalPower: data.vehicle.fiscalPower == null,
          realPower: data.vehicle.realPower == null,
          co2Emissions: data.vehicle.co2Emissions == null,
        },
        vehicle: mapVehicle({
          ...data.vehicle,
          photos: data.images.length?data.images.map((image: any) => image.file_path):data.vehicle.primaryImage?[data.vehicle.primaryImage]:[],
          features: data.features.map((feature: any) => feature.name),
        }),
        images: data.images.map((image: any) => ({
          ...image,
          file_path: assetUrl(image.file_path),
          thumbnail_path: assetUrl(image.thumbnail_path),
        })),
        technicalProfile:data.technicalProfile?{...data.technicalProfile,images:(data.technicalProfile.images??[]).map((image:any)=>({...image,url:assetUrl(image.url),thumbnailUrl:assetUrl(image.thumbnailUrl??image.url)}))}:null,
        documents: data.documents,
      };
    },
    enabled: enabled() && Boolean(id),
  });
export const useVehicleReferencesQuery = (agencyId?:string) =>
  useQuery({
    queryKey: ["vehicle-references",agencyId],
    queryFn: () => apiRequest<any>(`/vehicle-references${agencyId?`?agencyId=${encodeURIComponent(agencyId)}`:''}`),
    enabled: enabled(),
    staleTime: 300_000,
  });
export interface EligibleWarrantyProvider{id:string;code:string;name:string;durationMonths:number;mileageLimit:number|null;terms:string}
export const useEligibleVehicleWarrantyProviders=(requestEnabled=true)=>useQuery({
  queryKey:['vehicle-warranty-providers','eligible'],
  queryFn:()=>apiRequest<EligibleWarrantyProvider[]>('/vehicles/warranty-providers/eligible'),
  enabled:enabled()&&requestEnabled,
  staleTime:300_000,
});
export const usePartDetailQuery = (id?: string,agencyId?:string,requestEnabled=true) =>
  useQuery({
    queryKey: ["parts", id,agencyId],
    queryFn: async () => mapPart(await apiRequest<any>(`/parts/${id}?agencyId=${encodeURIComponent(agencyId!)}`)),
    enabled: enabled() && requestEnabled && Boolean(id)&&Boolean(agencyId),
  });
export const usePartMovementsQuery=(id?:string,agencyId?:string,filters:Record<string,string|number>={},requestEnabled=true)=>useQuery({queryKey:['parts',id,'movements',agencyId,filters],queryFn:()=>{const p=new URLSearchParams({agencyId:agencyId!});Object.entries(filters).forEach(([k,v])=>{if(v!==''&&v!==undefined)p.set(k,String(v))});return apiRequest<PagedResult<any>>(`/parts/${id}/movements?${p}`)},enabled:enabled()&&requestEnabled&&Boolean(id)&&Boolean(agencyId)});
export const useSaleDetailQuery = (id?: string) =>
  useQuery({
    queryKey: ["sales", id],
    queryFn: async () => mapSale(await apiRequest<any>(`/sales/${id}`)),
    enabled: enabled() && Boolean(id),
  });
function mutation<T>(
  path: (v: T) => string,
  method = "POST",
  invalidate: readonly string[],
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: T) =>
      apiRequest(path(v), { method, body: JSON.stringify(v) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: invalidate }),
  });
}
export const useCreateCustomer = () => {const qc=useQueryClient();return useMutation({mutationFn:async(body:any)=>mapCustomer(await apiRequest<any>('/customers',{method:'POST',body:JSON.stringify(body)})),onSuccess:()=>qc.invalidateQueries({queryKey:erpKeys.customers})})};
export const useCreateLead = () =>
  mutation<any>(() => "/leads", "POST", erpKeys.leads);
export interface WarrantySelectionPayload{decision:'UNDETERMINED'|'APPLICABLE'|'NOT_APPLICABLE';durationMonths?:number;mileageLimit?:number|null}
export interface WarrantyProposal{applicable:boolean;explicitlyNotApplicable?:boolean;providerId:string|null;providerCode:string|null;providerName:string|null;durationMonths:number|null;mileageLimit:number|null}
export type CreateSalePayload = { customerId:string;agencyId:string;salespersonId?:string;depositAmount:number;taxMode:'TAXABLE'|'TAX_EXEMPT';priceInputMode:'HT'|'TTC';notes:string;idempotencyKey:string;opportunityId?:string;quotationId?:string } & (
  {vehicleId:string;discount:number;warranty:WarrantySelectionPayload;items?:never} |
  {items:Array<{vehicleId:string;discount:number;warranty:WarrantySelectionPayload}>;vehicleId?:never;discount?:never;warranty?:never;sourceProformaId?:string}
);
export const useCreateSale = () => { const qc=useQueryClient();return useMutation({mutationFn:(body:CreateSalePayload)=>apiRequest('/sales',{method:'POST',body:JSON.stringify(body)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:erpKeys.sales});void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:erpKeys.customers});void qc.invalidateQueries({queryKey:erpKeys.leads});void qc.invalidateQueries({queryKey:erpKeys.quotations})}}); };
export const useUpdateSaleItems=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,items}:{id:string;items:Array<{vehicleId:string;discount:number;warranty?:WarrantySelectionPayload}>})=>apiRequest(`/sales/${id}`,{method:'PATCH',body:JSON.stringify({items})}),onSuccess:(_,input)=>{void qc.invalidateQueries({queryKey:erpKeys.sales});void qc.invalidateQueries({queryKey:[...erpKeys.sales,input.id]});void qc.invalidateQueries({queryKey:erpKeys.vehicles})}})};
export const useSaleSalespersonCandidatesQuery=(agencyId:string,requestEnabled:boolean)=>useQuery({queryKey:['sales','salesperson-candidates',agencyId],queryFn:()=>apiRequest<Array<{id:string;name:string}>>('/sales/salesperson-candidates'),enabled:enabled()&&requestEnabled&&Boolean(agencyId)});
export const useSaleDirectTaxConfigQuery=(agencyId?:string)=>useQuery({queryKey:['sales','direct-tax-config',agencyId],queryFn:()=>apiRequest<{defaultVatRate:number;currencyCode:string;defaultTaxMode:'TAXABLE';defaultPriceInputMode:'HT'}>(`/sales/config/direct-tax?agencyId=${encodeURIComponent(agencyId!)}`),enabled:enabled()&&Boolean(agencyId),staleTime:300_000});
export const useLeadSaleVehiclesQuery=(leadId?:string,agencyId?:string)=>
  useQuery({queryKey:[...erpKeys.leads,'sale-vehicles',leadId,agencyId],
    queryFn:()=>apiRequest<{vehicleIds:string[];vehicleNeeds:Array<{commercialModelId:string;quantity:number}>}>(`/leads/${leadId}/sale-vehicles`),
    enabled:enabled()&&Boolean(leadId&&agencyId)});
export const useVehicleWarrantyProposalQuery=(vehicleId?:string)=>useQuery({queryKey:['vehicle-warranty-proposal',vehicleId],queryFn:()=>apiRequest<WarrantyProposal>(`/vehicles/${vehicleId}/warranty-proposal`),enabled:enabled()&&Boolean(vehicleId)});
export const useSaleVehiclePricingGuardQuery=(vehicleId?:string)=>useQuery({queryKey:['sales','vehicle-pricing-guard',vehicleId],queryFn:()=>apiRequest<{salePrice:number;maxDiscount:number}>(`/sales/vehicles/${vehicleId}/pricing-guard`),enabled:enabled()&&Boolean(vehicleId)});
export const useUpdateSaleWarranty=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:{id:string;vehicleId?:string}&WarrantySelectionPayload)=>apiRequest(`/sales/${id}/warranty`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:(_,input)=>{void qc.invalidateQueries({queryKey:erpKeys.sales});void qc.invalidateQueries({queryKey:[...erpKeys.sales,input.id]})}})};
export type CommercialOrigin='CONCESSION'|'EXTERNAL'|'UNKNOWN';
export type VehicleRelationType='OWNER'|'DRIVER'|'RESPONSIBLE';
export interface ServiceVehicleOption {id:string;vin:string|null;registrationNumber:string|null;label:string;commercialOrigin:CommercialOrigin}
export interface WorkshopVehicleMatch {id:string;vin:string|null;registrationNumber:string|null;brand:string;model:string;version:string;year:number|null;agencyId:string;commercialOrigin:CommercialOrigin;isCommercialStock:boolean}
export interface WorkshopVehicleSearchResponse {items:WorkshopVehicleMatch[];ambiguous:boolean}
export interface WorkshopVehicleSearch {vin?:string;registration?:string;brand?:string;model?:string}
export interface ExternalWorkshopCustomer{id:string;code:string;civility:string;firstName:string;lastName:string;companyName:string;phone:string;email:string;externalOrderCount:number;externalVehicleCount:number;lastExternalOrderAt:string}
export interface ExternalWorkshopCustomerDetail{customer:Pick<ExternalWorkshopCustomer,'id'|'code'|'civility'|'firstName'|'lastName'|'companyName'|'phone'|'email'>;vehicles:Array<{id:string;vin:string|null;registrationNumber:string|null;brand:string;model:string;version:string;externalOrderCount:number;lastExternalOrderAt:string}>;repairOrders:Array<{id:string;orderNumber:string;createdAt:string;status:string;complaint:string;vehicle:{vin:string|null;registrationNumber:string|null;brand:string;model:string;version:string}}>}
export interface AdvisorCandidate {id:string;name:string}
export interface RepairOrderCustomerOption {id:string;code:string;civility:string;firstName:string;lastName:string;companyName:string;phone:string;email:string;agencyId:string}
export const useRepairOrderCustomersQuery=(actorId?:string,filters:{search?:string;customerType?:'individual'|'company'}={},requestEnabled=true)=>useQuery({queryKey:['repair-order-customer-candidates',actorId,filters],queryFn:()=>{const params=new URLSearchParams();if(filters.search?.trim())params.set('search',filters.search.trim());if(filters.customerType)params.set('customerType',filters.customerType);return apiRequest<RepairOrderCustomerOption[]>(`/repair-orders/customer-candidates${params.size?`?${params}`:''}`)},enabled:enabled()&&requestEnabled&&Boolean(actorId)});
export const useAdvisorCandidatesQuery=(agencyId?:string,requestEnabled=true)=>useQuery({queryKey:['repair-order-advisors',agencyId],queryFn:()=>apiRequest<AdvisorCandidate[]>(`/repair-orders/advisor-candidates?targetAgency=${encodeURIComponent(agencyId!)}`),enabled:enabled()&&requestEnabled&&Boolean(agencyId)});
export const useCustomerServiceVehiclesQuery=(customerId?:string,requestEnabled=true)=>useQuery({queryKey:['repair-order-customer-vehicles',customerId],queryFn:()=>apiRequest<ServiceVehicleOption[]>(`/repair-orders/customer-vehicles?customerId=${encodeURIComponent(customerId!)}`),enabled:enabled()&&requestEnabled&&Boolean(customerId)});
export interface InternalLcaVehicleOption {id:string;vin:string;stockNumber:string;mileage:number|null;agencyId:string;status:string;brand:string;model:string;version:string}
export const useInternalLcaVehiclesQuery=(search:string,vehicleId?:string,requestEnabled=true)=>useQuery({queryKey:['repair-order-lca-vehicles',search,vehicleId],queryFn:()=>{const params=new URLSearchParams();if(search.trim())params.set('search',search.trim());if(vehicleId)params.set('vehicleId',vehicleId);return apiRequest<InternalLcaVehicleOption[]>(`/repair-orders/concession-vehicles?${params}`)},enabled:enabled()&&requestEnabled});
export const useExternalWorkshopCustomersQuery=(filters:{search?:string;agencyId?:string;page:number;pageSize:number},requestEnabled=true)=>useQuery({queryKey:[...erpKeys.repairOrders,'external-customers',filters],queryFn:()=>apiRequest<PagedResult<ExternalWorkshopCustomer>>(`/workshop/external-customers?${pageParams(filters)}`),enabled:enabled()&&requestEnabled});
export const useExternalWorkshopCustomerDetailQuery=(customerId?:string,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.repairOrders,'external-customers','detail',customerId],queryFn:()=>apiRequest<ExternalWorkshopCustomerDetail>(`/workshop/external-customers/${encodeURIComponent(customerId!)}`),enabled:enabled()&&requestEnabled&&Boolean(customerId)});
export const useWorkshopVehicleSearchQuery=(criteria:WorkshopVehicleSearch,requestEnabled=true)=>useQuery({queryKey:['workshop-vehicle-search',criteria],queryFn:()=>{const params=new URLSearchParams();Object.entries(criteria).forEach(([key,value])=>{if(value?.trim())params.set(key,value.trim())});return apiRequest<WorkshopVehicleSearchResponse>(`/workshop/vehicles/search?${params}`)},enabled:enabled()&&requestEnabled&&Object.values(criteria).some(value=>value?.trim()),staleTime:30_000});
export const useCreateWorkshopExternalVehicle=()=>{const qc=useQueryClient();return useMutation({mutationFn:(body:{customerId:string;agencyId:string;brand:string;model:string;version?:string;vin?:string;registrationNumber?:string;relationType:VehicleRelationType;confirmRegistrationAmbiguity?:boolean})=>apiRequest<{vehicleId:string;associationId:string}>('/workshop/external-vehicles',{method:'POST',body:JSON.stringify(body)}),onSuccess:(_,body)=>{void qc.invalidateQueries({queryKey:['repair-order-customer-vehicles',body.customerId]});void qc.invalidateQueries({queryKey:['workshop-vehicle-search']})}})};
export const useCreateWorkshopVehicleAssociation=()=>{const qc=useQueryClient();return useMutation({mutationFn:(body:{customerId:string;vehicleId:string;agencyId:string;relationType:VehicleRelationType})=>apiRequest<{associationId:string}>('/workshop/vehicle-associations',{method:'POST',body:JSON.stringify(body)}),onSuccess:(_,body)=>void qc.invalidateQueries({queryKey:['repair-order-customer-vehicles',body.customerId]})})};
export const useCreateRepairOrder=()=>{const qc=useQueryClient();return useMutation({
  mutationFn:(body:unknown)=>apiRequest<any>('/service-diagnostics',{method:'POST',body:JSON.stringify(body)}),
  onSuccess:()=>{void qc.invalidateQueries({queryKey:['service-diagnostics']});void qc.invalidateQueries({queryKey:erpKeys.repairOrders})},
})};
export const useCreateServiceReception=()=>{const qc=useQueryClient();return useMutation({
  mutationFn:(body:unknown)=>apiRequest<{id:string;diagnostics:Array<{id:string;diagnosticNumber:string;vehicleId:string}>}>('/service-receptions',{method:'POST',body:JSON.stringify(body)}),
  onSuccess:()=>{void qc.invalidateQueries({queryKey:['service-diagnostics']});void qc.invalidateQueries({queryKey:erpKeys.repairOrders})},
})};
export interface VehicleWarrantyEligibility{status:'NO_CONTRACT'|'UNDETERMINED'|'NOT_COVERED'|'PENDING_ACTIVATION'|'EXPIRED_BY_DATE'|'MILEAGE_REQUIRED'|'EXPIRED_BY_MILEAGE'|'ELIGIBLE_CONTRACTUALLY';currentMileage:number|null;mileageSource:'RECEPTION'|'RECEPTION_REQUIRED';contract:null|{id:string;decision:string;status:string;providerId:string|null;providerCode:string|null;providerName:string|null;durationMonths:number|null;mileageLimit:number|null;startDate:string|null;expiryDate:string|null;initialMileage:number|null;activatedAt:string|null}}
export const useVehicleWarrantyEligibilityQuery=(vehicleId?:string,mileage?:number|null,requestEnabled=true)=>useQuery({queryKey:['vehicle-warranty-eligibility',vehicleId,mileage],queryFn:()=>apiRequest<VehicleWarrantyEligibility>(`/repair-orders/vehicles/${vehicleId}/warranty-eligibility${mileage==null?'':`?mileage=${mileage}`}`),enabled:enabled()&&requestEnabled&&Boolean(vehicleId)});
export const useRepairTechnicianEmployeesQuery=(repairOrderId?:string,requestEnabled=true)=>useQuery({queryKey:['repair-technician-employees',repairOrderId],queryFn:()=>apiRequest<Array<{id:string;userId:string|null;agencyId:string;name:string}>>(`/repair-orders/${repairOrderId}/technician-employees`),enabled:enabled()&&requestEnabled&&Boolean(repairOrderId)});
export const useAssignInterventionTechnicians=()=>{const qc=useQueryClient();return useMutation({mutationFn:({repairOrderId,interventionId,employeeIds}:{repairOrderId:string;interventionId:string;employeeIds:string[]})=>apiRequest(`/repair-orders/${repairOrderId}/interventions/${interventionId}/technicians`,{method:'PUT',body:JSON.stringify({employeeIds})}),onSuccess:(_,v)=>qc.invalidateQueries({queryKey:['repair-orders',v.repairOrderId]})})};
export const useAssignRepairOrderTechnicians=()=>{const qc=useQueryClient();return useMutation({mutationFn:({repairOrderId,employeeIds}:{repairOrderId:string;employeeIds:string[]})=>apiRequest(`/repair-orders/${repairOrderId}/technicians`,{method:'PUT',body:JSON.stringify({employeeIds})}),onSuccess:(_,v)=>qc.invalidateQueries({queryKey:['repair-orders',v.repairOrderId]})})};
export const useRepairOrderWorkflowActions=()=>{const qc=useQueryClient();const done=(_:unknown,v:{repairOrderId:string})=>{void qc.invalidateQueries({queryKey:['repair-orders',v.repairOrderId]});void qc.invalidateQueries({queryKey:erpKeys.repairOrders})},action=(suffix:string)=>useMutation({mutationFn:({repairOrderId,...body}:{repairOrderId:string;notes?:string})=>apiRequest(`/repair-orders/${repairOrderId}/workflow/${suffix}`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done});return{prepare:action('prepare'),completeWork:action('complete-work'),reconcile:action('reconcile'),finalize:action('finalize'),cancelPartNeed:useMutation({mutationFn:({repairOrderId,requestItemId,...body}:{repairOrderId:string;requestItemId:string;quantity:number;reason:string;requestKey:string})=>apiRequest(`/repair-orders/${repairOrderId}/workflow/part-needs/${requestItemId}/cancel`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),completeTask:useMutation({mutationFn:({repairOrderId,interventionId,...body}:{repairOrderId:string;interventionId:string;actualHours:number})=>apiRequest(`/repair-orders/${repairOrderId}/workflow/tasks/${interventionId}/complete`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done})}};
export const useWarrantyProvidersQuery=(active=true)=>useQuery({queryKey:['warranty-providers'],queryFn:()=>apiRequest<Array<{id:string;code:string;name:string}>>('/warranty-providers'),enabled:enabled()&&active});
export const useWarrantyClaimPayment=()=>{const qc=useQueryClient();return useMutation({mutationFn:({claimId,...body}:{claimId:string;paymentMethodId:string;amount:number;reference?:string;requestKey:string})=>apiRequest(`/warranty-claims/${claimId}/payments`,{method:'POST',body:JSON.stringify(body)}),onSuccess:()=>{qc.invalidateQueries({queryKey:erpKeys.repairOrders});qc.invalidateQueries({queryKey:['reports','warranties']});qc.invalidateQueries({queryKey:['treasury']})}})};
export const useCreateInvoice = () =>
  mutation<any>(() => "/invoices", "POST", erpKeys.invoices);
export function useLeadStageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage, lostReason }: { id: string; stage: string; lostReason?: string }) =>
      apiRequest(`/leads/${id}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage, lostReason }),
      }),
    onSuccess: (_data,input) => {void qc.invalidateQueries({ queryKey: erpKeys.leads });void qc.invalidateQueries({queryKey:[...erpKeys.leads,input.id,'activities']});void qc.invalidateQueries({queryKey:erpKeys.quotations})},
  });
}
export function useVehicleStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason?:string }) =>
      apiRequest(`/vehicles/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status,reason }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: erpKeys.vehicles }),
  });
}
export function useSaleStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason?:string }) =>
      apiRequest(`/sales/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status,reason }),
      }),
    onSettled: () => {void qc.invalidateQueries({ queryKey: erpKeys.sales });void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:erpKeys.invoices});},
  });
}
export function useRetrySaleArchive(){const qc=useQueryClient();return useMutation({mutationFn:(id:string)=>apiRequest<Sale>(`/sales/${id}/archive`,{method:'POST'}),onSettled:(_data,_error,id)=>{void qc.invalidateQueries({queryKey:erpKeys.sales});void qc.invalidateQueries({queryKey:[...erpKeys.sales,id]})}})}
export function useUpdateSale() {
  const qc=useQueryClient();
  return useMutation({mutationFn:({id,...body}:{id:string;notes?:string;salespersonId?:string})=>apiRequest(`/sales/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:(_,input)=>{void qc.invalidateQueries({queryKey:erpKeys.sales});void qc.invalidateQueries({queryKey:[...erpKeys.sales,input.id]})}});
}
export function useRepairStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status,reason }: { id: string; status: string;reason?:string }) =>
      apiRequest(`/repair-orders/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status,reason }),
      }),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: erpKeys.repairOrders });
      qc.invalidateQueries({ queryKey: ["repair-orders", v.id] });
    },
  });
}
export type RepairAbandonmentImpact={repairOrderId:string;status:string;activeSessions:number;completedInterventions:number;openInterventions:number;actualHours:number;consumedParts:number;reservedParts:number;activeSchedules:number;actualItemsTotal:number;invoice:null|{id:string;invoiceNumber:string;status:string;total:number;netInvoiced:number;netCollected:number;balanceDue:number}};
export const useRepairAbandonmentImpactQuery=(id?:string,requestEnabled=false)=>useQuery({queryKey:['repair-orders',id,'abandonment-impact'],queryFn:()=>apiRequest<RepairAbandonmentImpact>(`/repair-orders/${id}/abandonment-impact`),enabled:enabled()&&requestEnabled&&Boolean(id)});
export function useRepairAbandonmentActions(){const qc=useQueryClient(),done=(_:unknown,v:any)=>{void qc.invalidateQueries({queryKey:erpKeys.repairOrders});void qc.invalidateQueries({queryKey:['repair-orders',v.repairOrderId]});void qc.invalidateQueries({queryKey:['repair-orders',v.repairOrderId,'abandonment-impact']});void qc.invalidateQueries({queryKey:['workshop-planning']});void qc.invalidateQueries({queryKey:['workshop-stats']});void qc.invalidateQueries({queryKey:erpKeys.parts})};return{request:useMutation({mutationFn:({repairOrderId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/abandonment`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),finalize:useMutation({mutationFn:({repairOrderId}:any)=>apiRequest(`/repair-orders/${repairOrderId}/abandonment/finalize`,{method:'POST',body:'{}'}),onSuccess:done}),handover:useMutation({mutationFn:({repairOrderId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/abandonment/handover`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done})}}
export function usePartMovement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: any) =>
      apiRequest(`/parts/${id}/movements`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: erpKeys.parts }),
  });
}
export const useCreatePart = () =>
  mutation<any>(() => "/parts", "POST", erpKeys.parts);
export function usePartAction(){const qc=useQueryClient();return useMutation({mutationFn:({id,action,...body}:any)=>apiRequest(`/parts/${id}/${action}`,{method:'POST',body:JSON.stringify(body)}),onSuccess:(_,v:any)=>{void qc.invalidateQueries({queryKey:erpKeys.parts});void qc.invalidateQueries({queryKey:['parts',v.id]})}})}
export function useCreatePurchaseOrder(){const qc=useQueryClient();return useMutation({mutationFn:(body:any)=>apiRequest('/purchase-orders',{method:'POST',body:JSON.stringify(body)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['purchase-orders']});void qc.invalidateQueries({queryKey:erpKeys.parts})}})}
export function usePurchaseOrderStatus(){const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/purchase-orders/${id}/status`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:()=>void qc.invalidateQueries({queryKey:['purchase-orders']})})}
export function useReceivePurchaseOrder(){const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/purchase-orders/${id}/receipts`,{method:'POST',body:JSON.stringify(body)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['purchase-orders']});void qc.invalidateQueries({queryKey:erpKeys.parts});void qc.invalidateQueries({queryKey:['part-quotations']})}})}
export const usePaymentMethodsQuery = (requestEnabled=true) =>
  useQuery({
    queryKey: ["payment-methods"],
    queryFn: () => apiRequest<any[]>("/invoices/payment-methods"),
    enabled: enabled()&&requestEnabled,
    staleTime: 300_000,
  });
export const usePaymentDestinationsQuery=(invoiceId:string,paymentMethodId:string,agencyId?:string,circuit:'billing'|'sav'|'parts'='billing')=>useQuery({
  queryKey:['invoices',invoiceId,'payment-destinations',paymentMethodId,agencyId,circuit],
  queryFn:()=>apiRequest<{invoiceId:string;currencyCode:string;paymentMethod:any;unavailableReason?:string|null;items:Array<{id:string;code:string;name:string;accountType:string;attachmentType:string;agencyId:string|null;currencyCode:string;custody?:'SERVICE'|'CENTRAL';fundKind?:string}>}>(`${circuit==='billing'?'':`/${circuit}`}/invoices/${invoiceId}/payment-destinations?paymentMethodId=${encodeURIComponent(paymentMethodId)}`),
  enabled:enabled()&&Boolean(invoiceId&&paymentMethodId),
});
export function useInvoicePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ invoiceId, circuit='billing', ...body }: any) =>
      apiRequest(`${circuit==='billing'?'':`/${circuit}`}/invoices/${invoiceId}/payments`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSettled: (_data,_error,v) => {void qc.invalidateQueries({ queryKey: erpKeys.invoices });void qc.invalidateQueries({queryKey:['invoices',v.invoiceId]});void qc.invalidateQueries({queryKey:erpKeys.repairOrders});void qc.invalidateQueries({queryKey:['part-sales']});void qc.invalidateQueries({queryKey:['sav','transit']});void qc.invalidateQueries({queryKey:['parts','transit']});void qc.invalidateQueries({queryKey:erpKeys.deliveries});void qc.invalidateQueries({queryKey:['delivery-services']});},
  });
}
export function useBillingAction(){const qc=useQueryClient();return useMutation({mutationFn:({path,method='POST',...body}:any)=>apiRequest(path,{method,body:JSON.stringify(body)}),onSettled:()=>{void qc.invalidateQueries({queryKey:erpKeys.invoices});void qc.invalidateQueries({queryKey:['invoices']});void qc.invalidateQueries({queryKey:erpKeys.sales});void qc.invalidateQueries({queryKey:erpKeys.repairOrders});void qc.invalidateQueries({queryKey:erpKeys.deliveries});void qc.invalidateQueries({queryKey:['delivery-services']})}})}
const mapTechnician=(r:any):Technician=>({id:s(r.id),userId:r.user_id==null?null:s(r.user_id),agencyId:s(r.agency_id),name:r.name??'',specialty:r.specialty??'',employeeCode:r.employee_code??'',hourlyRate:n(r.hourly_rate),availableHoursPerDay:n(r.available_hours_per_day),isActive:Boolean(r.is_active)});
const mapWorkshopBay=(r:any):WorkshopBay=>({id:s(r.id),agencyId:s(r.agency_id),name:r.name??'',bayType:r.bay_type??'',capacity:n(r.capacity),status:r.status,occupiedNow:Boolean(r.occupied_now)});
const mapWorkshopSchedule=(r:any):WorkshopSchedule=>({id:s(r.id),agencyId:s(r.agency_id),technicianId:s(r.technician_id),bayId:s(r.bay_id),repairOrderId:s(r.repair_order_id),interventionId:s(r.intervention_id),startsAt:r.starts_at,endsAt:r.ends_at,status:r.status,orderNumber:r.order_number??'',customerName:r.customer_name??'',vehicleLabel:r.vehicle_label??'',registrationNumber:r.registration_number??'',technicianName:r.technician_name??'',bayName:r.bay_name??'',bayStatus:r.bay_status??'available',bayOccupiedNow:Boolean(r.bay_occupied_now),interventionDescription:r.intervention_description??''});
const mapWorkshopInterventionHistory=(r:any):WorkshopInterventionHistory=>({id:s(r.id),repairOrderId:s(r.repair_order_id),orderNumber:r.order_number??'',description:r.description??'',technicianName:r.technician_name??'',bayNames:r.bay_names??'',startedAt:r.started_at??null,endedAt:r.ended_at??null,durationHours:n(r.duration_hours),status:r.status});
const mapUnavailability=(r:any):TechnicianUnavailability=>({id:s(r.id),technicianId:s(r.technician_id),technicianName:r.technician_name??'',startsAt:r.starts_at,endsAt:r.ends_at,reason:r.reason??'Indisponible'});
export const useTechniciansQuery = (agencyId?:string, requestEnabled=true) =>
  useQuery({
    queryKey: ["technicians",agencyId],
    queryFn: async () => (await apiRequest<any[]>(`/workshop/technicians?agencyId=${encodeURIComponent(agencyId!)}`)).map(mapTechnician),
    enabled: enabled()&&requestEnabled&&Boolean(agencyId),
  });
export const useRepairTechnicianCandidatesQuery=(repairOrderId?:string)=>useQuery({queryKey:['repair-technician-candidates',repairOrderId],queryFn:async()=>(await apiRequest<any[]>(`/repair-orders/${repairOrderId}/technician-candidates`)).map((row:any)=>({id:s(row.id),userId:s(row.userId),agencyId:s(row.agencyId),name:row.name as string})),enabled:enabled()&&Boolean(repairOrderId)});
export interface EffectiveLaborRate {id:string;baseRateId:string;code:string;label:string;hourlyRate:number;source:'concession'|'agency'}
export const useRepairLaborRatesQuery=(repairOrderId?:string)=>useQuery({queryKey:['repair-labor-rates',repairOrderId],queryFn:()=>apiRequest<{rates:EffectiveLaborRate[];currencyCode:string;vatRate:number;allowFlatLabor:boolean}>(`/repair-orders/${repairOrderId}/labor-rates`),enabled:enabled()&&Boolean(repairOrderId)});
export const useRepairAvailablePartsQuery=(repairOrderId?:string,requestEnabled=true)=>useQuery({queryKey:['repair-available-parts',repairOrderId],queryFn:()=>apiRequest<Array<{id:string;reference:string;name:string;salePrice:number;availableStock:number}>>(`/repair-orders/${repairOrderId}/available-parts`),enabled:enabled()&&requestEnabled&&Boolean(repairOrderId)});
export const useRepairPartStocksQuery=(repairOrderId?:string,partId?:string,requestEnabled=true)=>useQuery({queryKey:['repair-part-stocks',repairOrderId,partId],queryFn:()=>apiRequest<Array<{id:string;locationId:string;locationName:string;availableStock:number}>>(`/repair-orders/${repairOrderId}/available-parts/${partId}/stocks`),enabled:enabled()&&requestEnabled&&Boolean(repairOrderId&&partId)});
export type PartsWorkQueueItem={id:string;orderNumber:string;status:string;agencyId:string;agencyName:string;requestedParts:number;activeReservations:number};
export type PartsWorkOrder={id:string;orderNumber:string;status:string;agencyId:string;agencyName:string;items:Array<{id:string;partId:string;partReference:string;description:string;quantity:number;unitPrice:number;reservationId:string|null;reservedQuantity:number;consumedQuantity:number;reservationStatus:string|null}>};
export const usePartsWorkQueueQuery=(requestEnabled=true)=>useQuery({queryKey:['parts-work-queue'],queryFn:()=>apiRequest<PartsWorkQueueItem[]>('/parts-work-queue'),enabled:enabled()&&requestEnabled});
export const usePartsWorkOrderQuery=(repairOrderId?:string,requestEnabled=true)=>useQuery({queryKey:['parts-work-queue',repairOrderId],queryFn:()=>apiRequest<PartsWorkOrder>(`/parts-work-queue/${repairOrderId}`),enabled:enabled()&&requestEnabled&&Boolean(repairOrderId)});
export type InternalPartRequestSummary={id:string;request_number:string;status:string;repair_order_id:string;order_number:string;agency_name:string;line_count:number;requested_quantity:number;prepared_quantity:number;delivered_quantity:number;received_quantity:number};
export type InternalPartRequestDetail=InternalPartRequestSummary&{agency_id:string;items:any[];deliveries:any[];deliveryItems:any[];returns:any[]};
export const useInternalPartRequestsQuery=(requestEnabled=true)=>useQuery({queryKey:['parts-internal-requests'],queryFn:()=>apiRequest<InternalPartRequestSummary[]>('/parts-internal-requests'),enabled:enabled()&&requestEnabled});
export const useInternalPartRequestQuery=(requestId?:string,requestEnabled=true)=>useQuery({queryKey:['parts-internal-requests',requestId],queryFn:()=>apiRequest<InternalPartRequestDetail>(`/parts-internal-requests/${requestId}`),enabled:enabled()&&requestEnabled&&Boolean(requestId)});
export function useInternalPartLogisticsActions(){const qc=useQueryClient(),done=()=>{void qc.invalidateQueries({queryKey:['parts-internal-requests']});void qc.invalidateQueries({queryKey:erpKeys.parts});void qc.invalidateQueries({queryKey:erpKeys.repairOrders})};return{dispatch:useMutation({mutationFn:({requestId,...body}:any)=>apiRequest(`/parts-internal-requests/${requestId}/deliveries`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),receive:useMutation({mutationFn:({deliveryId,...body}:any)=>apiRequest(`/parts-internal-deliveries/${deliveryId}/receive`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),declareReturn:useMutation({mutationFn:({deliveryItemId,...body}:any)=>apiRequest(`/parts-internal-delivery-items/${deliveryItemId}/returns`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),receiveReturn:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/parts-internal-returns/${returnId}/receive`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done})}}
export const useWorkshopBaysQuery = (agencyId?:string, requestEnabled=true) =>
  useQuery({ queryKey: ["workshop-bays",agencyId], queryFn: async () => (await apiRequest<any[]>(`/workshop/bays?agencyId=${encodeURIComponent(agencyId!)}`)).map(mapWorkshopBay), enabled: enabled()&&requestEnabled&&Boolean(agencyId) });
export const useWorkshopPlanningQuery = (agencyId?: string, from?: string, to?: string, filters: { technicianId?: string; bayId?: string; status?: string } = {}, requestEnabled=true) =>
  useQuery({
    queryKey: ["workshop-planning", agencyId, from, to, filters],
    queryFn: async () => { const p=new URLSearchParams({agencyId:agencyId!,from:from!,to:to!});Object.entries(filters).forEach(([k,v])=>v&&p.set(k,v));return (await apiRequest<any[]>(`/workshop/planning?${p}`)).map(mapWorkshopSchedule); },
    enabled: enabled() && requestEnabled && Boolean(agencyId && from && to),
  });
export const useWorkshopInterventionHistoryQuery=(requestEnabled=true)=>useQuery({queryKey:['workshop-intervention-history'],queryFn:async()=>(await apiRequest<any[]>('/workshop/interventions/history')).map(mapWorkshopInterventionHistory),enabled:enabled()&&requestEnabled});
export const useWorkshopInterventionHistoryPageQuery=(page=1,requestEnabled=true)=>useQuery({queryKey:['workshop-intervention-history','page',page],queryFn:async()=>{const data=await apiRequest<PagedResult<any>>(`/workshop/interventions/history?page=${page}&pageSize=7`);return{...data,items:data.items.map(mapWorkshopInterventionHistory)}},enabled:enabled()&&requestEnabled});
export const useWorkshopStatsQuery = (agencyId?: string, from?: string, to?: string, requestEnabled=true) => useQuery({queryKey:["workshop-stats",agencyId,from,to],queryFn:async()=>{const r=await apiRequest<any>(`/workshop/stats?agencyId=${encodeURIComponent(agencyId!)}&from=${from}&to=${to}`);return{technicians:n(r.technicians),bays:n(r.bays),assignments:n(r.assignments),scheduledHours:n(r.scheduled_hours),actualHours:n(r.actual_hours),capacityHours:n(r.capacity_hours),bayCapacityHours:n(r.bay_capacity_hours),technicianOccupationRate:n(r.technician_occupation_rate),bayOccupationRate:n(r.bay_occupation_rate),productivityRate:n(r.productivity_rate)} satisfies WorkshopStats},enabled:enabled()&&requestEnabled&&Boolean(agencyId&&from&&to)});
export const useWorkshopUnavailabilitiesQuery=(agencyId?:string,from?:string,to?:string,technicianId?:string,requestEnabled=true)=>useQuery({queryKey:["workshop-unavailabilities",agencyId,from,to,technicianId],queryFn:async()=>{const p=new URLSearchParams({agencyId:agencyId!,from:from!,to:to!});if(technicianId)p.set('technicianId',technicianId);return(await apiRequest<any[]>(`/workshop/unavailabilities?${p}`)).map(mapUnavailability)},enabled:enabled()&&requestEnabled&&Boolean(agencyId&&from&&to)});
export function useWorkshopScheduleMutation(){const qc=useQueryClient();const done=()=>{qc.invalidateQueries({queryKey:["workshop-planning"]});qc.invalidateQueries({queryKey:["workshop-stats"]});qc.invalidateQueries({queryKey:["technicians"]});qc.invalidateQueries({queryKey:erpKeys.repairOrders})};return{
  update:useMutation({mutationFn:({id,...body}:{id:string;technicianId:string;bayId?:string;startsAt:string;endsAt:string;agencyId?:string})=>apiRequest(`/workshop/schedules/${id}`,{method:"PATCH",body:JSON.stringify(body)}),onSuccess:done}),
  cancel:useMutation({mutationFn:({id,agencyId}:{id:string;agencyId?:string})=>apiRequest(`/workshop/schedules/${id}`,{method:"DELETE",body:JSON.stringify({agencyId})}),onSuccess:done}),
};}
export function useWorkshopUnavailabilityMutation(){const qc=useQueryClient();const done=()=>{qc.invalidateQueries({queryKey:["workshop-unavailabilities"]});qc.invalidateQueries({queryKey:["workshop-planning"]});qc.invalidateQueries({queryKey:["workshop-stats"]});qc.invalidateQueries({queryKey:["technicians"]})};return{create:useMutation({mutationFn:({technicianId,...body}:{technicianId:string;startsAt:string;endsAt:string;reason:string;agencyId?:string})=>apiRequest(`/workshop/technicians/${technicianId}/unavailability`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),remove:useMutation({mutationFn:({id,agencyId}:{id:string;agencyId?:string})=>apiRequest(`/workshop/unavailabilities/${id}`,{method:'DELETE',body:JSON.stringify({agencyId})}),onSuccess:done})}}
const mapShowroom = (r: any) => ({
  id: s(r.id),
  agencyId: s(r.agencyId),
  visitorName: r.visitorName ?? "",
  phone: r.phone ?? "",
  arrivalDateTime: r.arrivalAt,
  interest: r.reason ?? "Achat Véhicule Neuf",
  preferredModel: r.preferredModel ?? "",
  assignedRepName: r.assignedUserName ?? "",
  assignedUserId: s(r.assignedUserId),
  customerId: s(r.customerId),
  leadId: s(r.leadId),
  origin: r.origin === "crm" ? "crm" : "showroom",
  vehicleId: s(r.vehicleId),
  vehicleLabel: r.vehicleLabel ?? "",
  queueNumber: n(r.queueNumber),
  outcome: r.outcome ?? "pending",
  partyHasActiveTestDrive: r.partyHasActiveTestDrive === true,
  hasActiveTestDrive: Boolean(r.hasActiveTestDrive ?? r.activeTestDriveId),
  activeTestDriveVehicleLabel: s(r.activeTestDriveVehicleLabel),
  activeTestDriveId: s(r.activeTestDriveId),
  plannedTestDriveId: s(r.plannedTestDriveId),
  activeTestDriveMileage:
    r.activeTestDriveMileage == null ? null : n(r.activeTestDriveMileage),
  canStartTestDrive: Boolean(r.canStartTestDrive),
  status:
    r.status === "waiting"
      ? "En Attente"
      : r.status === "assigned"
        ? "Affecté"
        : r.status === "in_progress"
          ? (r.hasActiveTestDrive ?? r.activeTestDriveId)
            ? "En Essai"
            : "En Entretien"
          : r.status === "completed"
            ? "Terminé"
            : "Annulé",
  waitTimeMinutes: n(r.waitMinutes),
});
export type ShowroomBoardVisit=ReturnType<typeof mapShowroom>;
export interface ShowroomCounts {waiting:number;assigned:number;inProgress:number;completed:number;cancelled:number}
export interface ShowroomMetrics {total:number;waiting:number;inProgress:number;completed:number;averageWaitMinutes:number;activeAdvisors:number;conversionRate:number;quotations:number}
export interface ShowroomBoardPage extends PagedResult<ShowroomBoardVisit>{counts:ShowroomCounts;metrics:ShowroomMetrics}
export const useShowroomBoardQuery = (filters:{from?:string;to?:string;all?:boolean;search?:string;sortBy?:string;sortOrder?:'asc'|'desc'}={},page=1,pageSize=6,requestEnabled=true) =>
  useQuery({
    queryKey: ["showroom","board",filters,page,pageSize],
    queryFn: async () => {
      const data = await apiRequest<Omit<ShowroomBoardPage,'items'>&{items:Array<Parameters<typeof mapShowroom>[0]>}>(`/showroom?${pageParams({...filters,page,pageSize})}`);
      return {...data,items:data.items.map(mapShowroom)};
    },
    enabled: enabled() && requestEnabled,
  });
export interface ShowroomAgencyOption {id:string;name:string;code:string}
export interface ShowroomSalesCandidate {id:string;name:string;agencyId:string}
export const useShowroomCreateAgenciesQuery=(requestEnabled=true)=>useQuery({queryKey:['showroom','create-agencies'],queryFn:()=>apiRequest<ShowroomAgencyOption[]>('/showroom/agencies/visitor-create'),enabled:enabled()&&requestEnabled});
export const useShowroomSalesCandidatesQuery=(agencyId?:string,requestEnabled=true)=>useQuery({queryKey:['showroom','sales-candidates',agencyId],queryFn:()=>apiRequest<ShowroomSalesCandidate[]>(`/showroom/agencies/${agencyId}/sales-candidates`),enabled:enabled()&&requestEnabled&&Boolean(agencyId)});
export const useShowroomQuery = () =>
  useQuery({
    queryKey: ["showroom"],
    queryFn: async () => {
      const data = await apiRequest<Omit<ShowroomBoardPage,'items'>&{items:Array<Parameters<typeof mapShowroom>[0]>}>("/showroom");
      return data.items.map(mapShowroom);
    },
    enabled: enabled(),
  });
export function useCreateShowroomVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: any) =>
      apiRequest("/showroom", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["showroom"] }),
  });
}
export const useShowroomVisitQuery=(id?:string,requestEnabled=true)=>useQuery({queryKey:['showroom','visit',id],queryFn:async()=>{const data=await apiRequest<{visit:any;testDrives:any[]}>(`/showroom/${id}`);return{...data,visit:mapShowroom(data.visit)}},enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useTestDriveConfigQuery=(requestEnabled=true)=>useQuery({queryKey:['showroom','test-drive-config'],queryFn:()=>apiRequest<{defaultDurationMinutes:number}>('/showroom/test-drive-config'),enabled:enabled()&&requestEnabled});
export function useShowroomActions() {
  const qc = useQueryClient(),
    done = () => qc.invalidateQueries({ queryKey: ["showroom"] });
  const updateVisit=(raw:any)=>qc.setQueryData<any>(["showroom"],current=>{
    const visit=mapShowroom(raw),replace=(items:any[])=>items.map(item=>item.id===visit.id?visit:item);
    if(Array.isArray(current))return replace(current);
    if(current?.visits)return{...current,visits:replace(current.visits)};
    return current;
  });
  return {
    assign: useMutation({
      mutationFn: ({ id, ...body }: any) =>
        apiRequest(`/showroom/${id}/assign`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: visit => { updateVisit(visit);void done(); },
    }),
    takeOver: useMutation({
      mutationFn: ({id,vehicleId}: {id:string;vehicleId:string}) =>
        apiRequest(`/showroom/${id}/take-over`, { method: "PATCH",body:JSON.stringify({vehicleId}) }),
      onSuccess: visit => { updateVisit(visit);void done(); },
    }),
    complete: useMutation({
      mutationFn: ({ id, ...body }: any) =>
        apiRequest(`/showroom/${id}/complete`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: visit => { updateVisit(visit);void done(); },
    }),
    cancel: useMutation({
      mutationFn: ({ id, ...body }: any) =>
        apiRequest(`/showroom/${id}/cancel`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: visit => { updateVisit(visit);void done(); },
    }),
    convert: useMutation({
      mutationFn: ({ id, ...body }: any) =>
        apiRequest<any>(`/showroom/${id}/convert-to-lead`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: done,
    }),
    startDrive: useMutation({
      mutationFn: ({ id, ...body }: any) =>
        apiRequest<any>(`/showroom/${id}/test-drives`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: done,
    }),
    completeDrive: useMutation({
      mutationFn: ({ id, ...body }: any) =>
        apiRequest(`/showroom/test-drives/${id}/complete`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: () => {void done();void qc.invalidateQueries({queryKey:erpKeys.leads});void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:erpKeys.notifications});},
    }),
    cancelDrive: useMutation({
      mutationFn: ({ id, ...body }: any) =>
        apiRequest(`/showroom/test-drives/${id}/cancel`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: done,
    }),
    updateDrive: useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/showroom/test-drives/${id}/schedule`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done}),
    startPlannedDrive: useMutation({mutationFn:(id:string)=>apiRequest(`/showroom/test-drives/${id}/start`,{method:'PATCH'}),onSuccess:()=>{void done();void qc.invalidateQueries({queryKey:erpKeys.leads});void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:erpKeys.notifications});}}),
  };
}
export interface ShowroomDuplicateMatch {id:string;visitorName:string;phone:string|null;status:string;arrivalAt:string;assignedUserName:string|null;agencyId:string;phoneMatch:boolean;nameMatch:boolean;strength:'strong'|'potential'}
export interface ShowroomDetectionResult {customers:any[];leads:any[];recentVisits:ShowroomDuplicateMatch[];matches:ShowroomDuplicateMatch[]}
export const useShowroomDetection = (name:string,phone:string,agencyId?:string,requestEnabled=true) =>
  useQuery({
    queryKey: ["showroom-detect",agencyId,name,phone],
    queryFn: () =>
      apiRequest<ShowroomDetectionResult>(`/showroom/detect?name=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone)}&agencyId=${encodeURIComponent(agencyId!)}`),
    enabled: enabled()&&requestEnabled&&Boolean(agencyId)&&(phone.replace(/\D/g,'').length>=6||name.trim().length>=2),
  });
export const useCreateVehicle = () =>
  mutation<any>(() => "/vehicles", "POST", erpKeys.vehicles);
export const useUpdateVehicle=()=>{
  const qc=useQueryClient();
  return useMutation({
    mutationFn:({id,...body}:{id:string}&Record<string,unknown>)=>apiRequest(`/vehicles/${id}`,{method:'PATCH',body:JSON.stringify(body)}),
    onSuccess:(_,variables)=>{
      qc.invalidateQueries({queryKey:erpKeys.vehicles});
      qc.invalidateQueries({queryKey:['vehicles',variables.id]});
      qc.invalidateQueries({queryKey:['vehicle-warranty-proposal',variables.id]});
      qc.invalidateQueries({queryKey:['dashboard']});
    },
  });
};
export function useVehicleImages() {
  const qc = useQueryClient();
  return {
    add: useMutation({
      mutationFn: ({ id, images }: { id: string; images: any[] }) =>
        apiRequest(`/vehicles/${id}/images`, {
          method: "POST",
          body: JSON.stringify({ images }),
        }),
      onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: erpKeys.vehicles }); qc.invalidateQueries({ queryKey: ["vehicles", v.id] }); qc.invalidateQueries({queryKey:['dashboard']}); },
    }),
    primary: useMutation({
      mutationFn: ({ id, imageId }: { id: string; imageId: string }) =>
        apiRequest(`/vehicles/${id}/images/${imageId}/primary`, {
          method: "PATCH",
        }),
      onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: erpKeys.vehicles }); qc.invalidateQueries({ queryKey: ["vehicles", v.id] }); },
    }),
    remove: useMutation({
      mutationFn: ({ id, imageId }: { id: string; imageId: string }) =>
        apiRequest(`/vehicles/${id}/images/${imageId}`, { method: "DELETE" }),
      onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: erpKeys.vehicles }); qc.invalidateQueries({ queryKey: ["vehicles", v.id] }); },
    }),
  };
}
export const useVehicleLocationChange=()=>{const qc=useQueryClient();return useMutation({mutationFn:({id,...body}:{id:string;toLocationId:string|null;reason:string})=>apiRequest(`/vehicles/${id}/location`,{method:'POST',body:JSON.stringify(body)}),onSuccess:(_,v)=>{void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:['vehicles',v.id]});void qc.invalidateQueries({queryKey:['dashboard']})}})};
export const useVehicleTransfer=()=>{const qc=useQueryClient(),done=()=>{void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:['vehicle-interagency-transfers']});void qc.invalidateQueries({queryKey:['dashboard']})};return{initiate:useMutation({mutationFn:({id,...body}:{id:string;destinationAgencyId:string;reason:string;reference?:string;observations?:string})=>apiRequest(`/vehicles/${id}/interagency-transfers`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),dispatch:useMutation({mutationFn:(id:string)=>apiRequest(`/vehicle-interagency-transfers/${id}/dispatch`,{method:'POST'}),onSuccess:done}),receive:useMutation({mutationFn:({id,locationId}:{id:string;locationId:string})=>apiRequest(`/vehicle-interagency-transfers/${id}/receive`,{method:'POST',body:JSON.stringify({locationId})}),onSuccess:done}),cancel:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/vehicle-interagency-transfers/${id}/cancel`,{method:'POST',body:JSON.stringify({reason})}),onSuccess:done}),confirmReturn:useMutation({mutationFn:({id,locationId}:{id:string;locationId:string})=>apiRequest(`/vehicle-interagency-transfers/${id}/confirm-return`,{method:'POST',body:JSON.stringify({locationId})}),onSuccess:done})}};
export const useVehicleInteragencyTransfersQuery=(filters:{page?:number;pageSize?:number;vehicleId?:string}={},requestEnabled=true)=>useQuery({queryKey:['vehicle-interagency-transfers',filters],queryFn:()=>apiRequest<PagedResult<any>>(`/vehicle-interagency-transfers?${pageParams({page:filters.page??1,pageSize:filters.pageSize??10,vehicleId:filters.vehicleId})}`),enabled:enabled()&&requestEnabled});
export const useCreateUser = () =>
  mutation<any>(() => "/users", "POST", erpKeys.users);
export function useCreateActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: any) =>
      apiRequest("/activities", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["activities"] }),
  });
}
export const useDeliveryDetailQuery = (id?: string,requestEnabled=true) =>
  useQuery({
    queryKey: ["deliveries", id],
    queryFn: () => apiRequest<any>(`/deliveries/${id}`),
    enabled: enabled() && Boolean(id) && requestEnabled,
  });
export const useDeliveryStatsQuery = (requestEnabled=true) =>
  useQuery({ queryKey: ["deliveries", "stats"], queryFn: () => apiRequest<any>("/deliveries/stats"), enabled: enabled()&&requestEnabled });
export const useCreateDelivery = () =>
  mutation<any>(() => "/deliveries", "POST", erpKeys.deliveries);
export const useDeliveryCandidatesQuery = (requestEnabled=true) => useQuery({queryKey:[...erpKeys.deliveries,'candidates'],queryFn:()=>apiRequest<any[]>('/deliveries/candidates'),enabled:enabled()&&requestEnabled});
export const useSaleDeliveryVehiclesQuery=(saleId:string,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.deliveries,'sale-vehicles',saleId],queryFn:()=>apiRequest<Array<{sale_id:string;sale_number:string;vehicle_id:string;vin:string;vehicle_label:string;vehicle_status:string;delivery_id:string|null;delivery_status:string|null}>>(`/deliveries/sale/${saleId}/vehicles`),enabled:enabled()&&requestEnabled&&Boolean(saleId)});
export const useGroupReadyDeliveriesQuery=(requestEnabled=true)=>useQuery({queryKey:[...erpKeys.deliveries,'group-ready'],queryFn:()=>apiRequest<Array<{id:string;delivery_number:string;sale_id:string;sale_number:string;vehicle_id:string;vin:string;mileage:number;vehicle_label:string}>>('/deliveries/group-ready'),enabled:enabled()&&requestEnabled});
export const useDeliveryFinancialAuthorizations=(saleId?:string,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.deliveries,'financial-authorizations',saleId],queryFn:()=>apiRequest<any[]>(`/delivery/financial-authorizations/${saleId}`),enabled:enabled()&&requestEnabled&&Boolean(saleId)});
export const useDeliveryFinancialAuthorizationActions=()=>{const qc=useQueryClient(),refresh=(_:unknown,variables:any)=>{void qc.invalidateQueries({queryKey:erpKeys.deliveries});void qc.invalidateQueries({queryKey:erpKeys.sales});if(variables.saleId)void qc.invalidateQueries({queryKey:[...erpKeys.deliveries,'financial-authorizations',variables.saleId]})};return{
  authorize:useMutation({mutationFn:(body:any)=>apiRequest('/delivery/financial-authorizations',{method:'POST',body:JSON.stringify(body)}),onSuccess:refresh}),
  revoke:useMutation({mutationFn:({authorizationId,...body}:any)=>apiRequest(`/delivery/financial-authorizations/${authorizationId}/revoke`,{method:'POST',body:JSON.stringify(body)}),onSuccess:refresh}),
}};
export const useDeliveryServiceCatalog=(includeInactive=false,requestEnabled=true)=>useQuery({queryKey:['delivery-service-catalog',includeInactive],queryFn:()=>apiRequest<any[]>(`/delivery-services/catalog${includeInactive?'?includeInactive=true':''}`),enabled:enabled()&&requestEnabled});
export const useDeliveryServiceCatalogConfig=(requestEnabled=true)=>useQuery({queryKey:['delivery-service-catalog','config'],queryFn:()=>apiRequest<{defaultVatRate:number;currencyCode:string}>('/delivery-services/catalog/config'),enabled:enabled()&&requestEnabled});
export const useDeliveryServiceCatalogActions=()=>{const qc=useQueryClient(),done=()=>qc.invalidateQueries({queryKey:['delivery-service-catalog']});return{
  create:useMutation({mutationFn:(body:any)=>apiRequest('/delivery-services/catalog',{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),
  update:useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/delivery-services/catalog/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done}),
  status:useMutation({mutationFn:({id,isActive}:any)=>apiRequest(`/delivery-services/catalog/${id}/status`,{method:'PATCH',body:JSON.stringify({isActive})}),onSuccess:done}),
}};
export const useDeliveryServices=(deliveryId?:string,requestEnabled=true)=>useQuery({queryKey:['delivery-services',deliveryId],queryFn:()=>apiRequest<any[]>(`/deliveries/${deliveryId}/services`),enabled:enabled()&&requestEnabled&&Boolean(deliveryId)});
export const useAddDeliveryService=()=>{const qc=useQueryClient();return useMutation({mutationFn:({deliveryId,...body}:any)=>apiRequest(`/deliveries/${deliveryId}/services`,{method:'POST',body:JSON.stringify(body)}),onSuccess:(_,v)=>{void qc.invalidateQueries({queryKey:['delivery-services',v.deliveryId]});void qc.invalidateQueries({queryKey:['deliveries',v.deliveryId]});void qc.invalidateQueries({queryKey:[...erpKeys.deliveries,'financial-authorizations']});void qc.invalidateQueries({queryKey:erpKeys.invoices});void qc.invalidateQueries({queryKey:erpKeys.deliveries})}})};
export const useDeliverySpecialistsQuery=(saleId:string,requestEnabled=true)=>useQuery({queryKey:[...erpKeys.deliveries,'candidates',saleId,'specialists'],queryFn:()=>apiRequest<Array<{id:string;name:string;agencyId:string}>>(`/deliveries/candidates/${saleId}/specialists`),enabled:enabled()&&requestEnabled&&Boolean(saleId)});
export const useDeliveryChecklistConfig=(requestEnabled=true)=>useQuery({queryKey:['delivery-checklist-config'],queryFn:()=>apiRequest<any[]>('/delivery-checklist-config'),enabled:enabled()&&requestEnabled});
export const useDeliveryChecklistConfigActions=()=>{const qc=useQueryClient(),done=()=>qc.invalidateQueries({queryKey:['delivery-checklist-config']});return{
  createCategory:useMutation({mutationFn:(body:any)=>apiRequest('/delivery-checklist-config/categories',{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),
  updateCategory:useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/delivery-checklist-config/categories/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done}),
  categoryStatus:useMutation({mutationFn:({id,isActive}:any)=>apiRequest(`/delivery-checklist-config/categories/${id}/status`,{method:'PATCH',body:JSON.stringify({isActive})}),onSuccess:done}),
  reorderCategories:useMutation({mutationFn:(ids:string[])=>apiRequest('/delivery-checklist-config/categories/reorder',{method:'POST',body:JSON.stringify({ids})}),onSuccess:done}),
  createItem:useMutation({mutationFn:({categoryId,...body}:any)=>apiRequest(`/delivery-checklist-config/categories/${categoryId}/items`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),
  updateItem:useMutation({mutationFn:({id,...body}:any)=>apiRequest(`/delivery-checklist-config/items/${id}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done}),
  itemStatus:useMutation({mutationFn:({id,isActive}:any)=>apiRequest(`/delivery-checklist-config/items/${id}/status`,{method:'PATCH',body:JSON.stringify({isActive})}),onSuccess:done}),
  reorderItems:useMutation({mutationFn:({categoryId,ids}:any)=>apiRequest(`/delivery-checklist-config/categories/${categoryId}/items/reorder`,{method:'POST',body:JSON.stringify({ids})}),onSuccess:done}),
}};
export const useDeliveryApplicableCategories=(deliveryId?:string,requestEnabled=true)=>useQuery({queryKey:['delivery-checklist-applicable',deliveryId],queryFn:()=>apiRequest<any[]>(`/deliveries/${deliveryId}/checklist-applicable-categories`),enabled:enabled()&&requestEnabled&&Boolean(deliveryId)});
export function useDeliveryChecklist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ deliveryId, itemId, ...body }: any) =>
      apiRequest(`/deliveries/${deliveryId}/checklist/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: (_, v: any) => {
      qc.invalidateQueries({ queryKey: erpKeys.deliveries });
      qc.invalidateQueries({ queryKey: ["deliveries", v.deliveryId] });
    },
  });
}
export function useSignDelivery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ deliveryId, ...body }: any) =>
      apiRequest(`/deliveries/${deliveryId}/sign`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (_, v: any) => {
      qc.invalidateQueries({ queryKey: erpKeys.deliveries });
      qc.invalidateQueries({ queryKey: ["deliveries", v.deliveryId] });
    },
  });
}
export function useDeliveryActions() {
  const qc = useQueryClient();
  const done = (_: unknown, value: any) => {
    qc.invalidateQueries({ queryKey: erpKeys.deliveries });
    qc.invalidateQueries({ queryKey: ["deliveries", value.deliveryId] });
  };
  return {
    status: useMutation({ mutationFn: ({ deliveryId, ...body }: any) => apiRequest(`/deliveries/${deliveryId}/status`, { method: "PATCH", body: JSON.stringify(body) }), onSuccess: done }),
    cancel: useMutation({ mutationFn: ({ deliveryId, ...body }: any) => apiRequest(`/deliveries/${deliveryId}/cancel`, { method: "PATCH", body: JSON.stringify(body) }), onSuccess: done }),
    reschedule: useMutation({ mutationFn: ({ deliveryId, ...body }: any) => apiRequest(`/deliveries/${deliveryId}/reschedule`, { method: "PATCH", body: JSON.stringify(body) }), onSuccess: done }),
    addDocument: useMutation({ mutationFn: ({ deliveryId, ...body }: any) => apiRequest(`/deliveries/${deliveryId}/documents`, { method: "POST", body: JSON.stringify(body) }), onSuccess: done }),
    markDocument: useMutation({ mutationFn: ({ deliveryId, documentId, ...body }: any) => apiRequest(`/deliveries/${deliveryId}/documents/${documentId}`, { method: "PATCH", body: JSON.stringify(body) }), onSuccess: done }),
  };
}
export const useRepairDetailQuery = (id?: string) =>
  useQuery({
    queryKey: ["repair-orders", id],
    queryFn: async() => mapRepair(await apiRequest<any>(`/repair-orders/${id}`)),
    enabled: enabled() && Boolean(id),
  });
export function useAddRepairItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ repairOrderId, ...body }: any) =>
      apiRequest(`/repair-orders/${repairOrderId}/items`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (_, v: any) => {
      qc.invalidateQueries({ queryKey: erpKeys.repairOrders });
      qc.invalidateQueries({ queryKey: ["repair-orders", v.repairOrderId] });
      qc.invalidateQueries({ queryKey: erpKeys.parts });
      qc.invalidateQueries({queryKey:['repair-available-parts',v.repairOrderId]});
      qc.invalidateQueries({queryKey:['repair-part-stocks',v.repairOrderId]});
    },
  });
}
export function useAssignRepairOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ repairOrderId, ...body }: {repairOrderId:string;technicianId:string;bayId?:string;interventionId?:string;startsAt:string;endsAt:string}) =>
      apiRequest(`/repair-orders/${repairOrderId}/assign`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {qc.invalidateQueries({ queryKey: erpKeys.repairOrders });qc.invalidateQueries({queryKey:["workshop-planning"]});qc.invalidateQueries({queryKey:["workshop-intervention-history"]});qc.invalidateQueries({queryKey:["workshop-stats"]});},
  });
}
export const useVehicleReturnQuery=(id?:string,requestEnabled=true)=>useQuery({queryKey:['vehicle-return',id],queryFn:()=>apiRequest<any>(`/vehicle-returns/${id}`),enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useVehicleReturnOptions=(id?:string,requestEnabled=true)=>useQuery({queryKey:['vehicle-return-options',id],queryFn:()=>apiRequest<any>(`/vehicle-returns/${id}/options`),enabled:enabled()&&requestEnabled&&Boolean(id)});
export const useVehicleReturnActions=()=>{const qc=useQueryClient(),done=(_:unknown,_error:unknown,v:any)=>{void qc.invalidateQueries({queryKey:['vehicle-return',String(v.returnId??v.id??'')]});void qc.invalidateQueries({queryKey:['vehicle-return-options',String(v.returnId??v.id??'')]});void qc.invalidateQueries({queryKey:['vehicle-returns']});void qc.invalidateQueries({queryKey:erpKeys.deliveries});void qc.invalidateQueries({queryKey:erpKeys.vehicles});void qc.invalidateQueries({queryKey:erpKeys.invoices})};return{
 create:useMutation({mutationFn:(body:any)=>apiRequest<any>('/vehicle-returns',{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 inspect:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/vehicle-returns/${returnId}/inspection`,{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 approve:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/vehicle-returns/${returnId}/approve`,{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 reject:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/vehicle-returns/${returnId}/reject`,{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 addDeduction:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/vehicle-returns/${returnId}/deductions`,{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 resolve:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/vehicle-returns/${returnId}/financial-resolution`,{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 receive:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/vehicle-returns/${returnId}/receive`,{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 stock:useMutation({mutationFn:({returnId,...body}:any)=>apiRequest(`/vehicle-returns/${returnId}/stock-decision`,{method:'POST',body:JSON.stringify(body)}),onSettled:done}),
 close:useMutation({mutationFn:({returnId}:any)=>apiRequest(`/vehicle-returns/${returnId}/close`,{method:'POST'}),onSettled:done}),
 archive:useMutation({mutationFn:({returnId}:any)=>apiRequest(`/vehicle-returns/${returnId}/archive`,{method:'POST'}),onSettled:done}),
 archiveCreditNote:useMutation({mutationFn:({returnId,creditNoteId}:any)=>apiRequest(`/vehicle-returns/${returnId}/credit-notes/${creditNoteId}/archive`,{method:'POST'}),onSettled:done}),
}}

export function useRepairTaxModeMutation(){const qc=useQueryClient();return useMutation({mutationFn:({repairOrderId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/tax-mode`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:(_,value)=>{qc.invalidateQueries({queryKey:['repair-orders',value.repairOrderId]});qc.invalidateQueries({queryKey:erpKeys.repairOrders})}})}
export function useInvoiceRepairOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ repairOrderId }: { repairOrderId: string }) => apiRequest(`/repair-orders/${repairOrderId}/invoice`, { method: "POST" }),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: erpKeys.repairOrders });
      qc.invalidateQueries({ queryKey: ["repair-orders", v.repairOrderId] });
      qc.invalidateQueries({ queryKey: erpKeys.invoices });
    },
  });
}
export function useRepairOrderActions(){const qc=useQueryClient();const done=(_:unknown,v:any)=>{qc.invalidateQueries({queryKey:erpKeys.repairOrders});qc.invalidateQueries({queryKey:['repair-orders',v.repairOrderId]});qc.invalidateQueries({queryKey:['repair-available-parts',v.repairOrderId]});qc.invalidateQueries({queryKey:['repair-part-stocks',v.repairOrderId]});qc.invalidateQueries({queryKey:['repair-technician-candidates',v.repairOrderId]});qc.invalidateQueries({queryKey:['workshop-intervention-history']});};const action=(suffix:string,method='POST')=>useMutation({mutationFn:({repairOrderId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/${suffix}`,{method,body:JSON.stringify(body)}),onSuccess:done});return{inspection:action('inspection'),diagnostic:action('diagnostics'),issueEstimate:action('estimate/issue'),approval:action('approval'),supplement:action('estimate-supplements'),supplementDecision:useMutation({mutationFn:({repairOrderId,supplementId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/estimate-supplements/${supplementId}/decision`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),warranty:action('warranty','PUT'),warrantyDecision:action('warranty/decision'),warrantyAllocations:action('warranty/allocations','PUT'),warrantyConfirm:action('warranty/confirm'),estimateItem:action('estimate-items'),deleteEstimateItem:useMutation({mutationFn:({repairOrderId,itemId}:any)=>apiRequest(`/repair-orders/${repairOrderId}/estimate-items/${itemId}`,{method:'DELETE'}),onSuccess:done}),createEstimateIntervention:useMutation({mutationFn:({repairOrderId,estimateItemId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/estimate-items/${estimateItemId}/intervention`,{method:'POST',body:JSON.stringify(body)}),onSuccess:done}),reserveEstimatePart:useMutation({mutationFn:({repairOrderId,estimateItemId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/estimate-items/${estimateItemId}/reserve`,{method:'POST',body:JSON.stringify(body)}),onSuccess:(data,v)=>{done(data,v);qc.invalidateQueries({queryKey:erpKeys.parts})}}),intervention:action('interventions'),interventionStatus:useMutation({mutationFn:({repairOrderId,interventionId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/interventions/${interventionId}/status`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:done}),startSession:action('sessions/start'),pauseSession:useMutation({mutationFn:({repairOrderId,sessionId}:any)=>apiRequest(`/repair-orders/${repairOrderId}/sessions/${sessionId}/pause`,{method:'PATCH',body:'{}'}),onSuccess:done}),resumeSession:useMutation({mutationFn:({repairOrderId,sessionId}:any)=>apiRequest(`/repair-orders/${repairOrderId}/sessions/${sessionId}/resume`,{method:'PATCH',body:'{}'}),onSuccess:done}),stopSession:useMutation({mutationFn:({repairOrderId,sessionId}:any)=>apiRequest(`/repair-orders/${repairOrderId}/sessions/${sessionId}/stop`,{method:'PATCH',body:'{}'}),onSuccess:done}),reservePart:action('parts/reserve'),reservationStatus:useMutation({mutationFn:({repairOrderId,reservationId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/parts/reservations/${reservationId}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:(data,v)=>{done(data,v);qc.invalidateQueries({queryKey:erpKeys.parts})}}),qualityControl:action('quality-control'),commercialDiscount:action('commercial-discounts'),handover:action('handover'),updateItem:useMutation({mutationFn:({repairOrderId,itemId,...body}:any)=>apiRequest(`/repair-orders/${repairOrderId}/items/${itemId}`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:(data,v)=>{done(data,v);qc.invalidateQueries({queryKey:erpKeys.parts})}}),cancelItem:useMutation({mutationFn:({repairOrderId,itemId}:any)=>apiRequest(`/repair-orders/${repairOrderId}/items/${itemId}`,{method:'DELETE'}),onSuccess:(data,v)=>{done(data,v);qc.invalidateQueries({queryKey:erpKeys.parts})}})}}
