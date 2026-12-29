// Types definition for AutoCore ERP Automotive Dealership Portal

export type UserRole =
  | 'SUPER_ADMIN'
  | 'DIRECTION'
  | 'SALES_MANAGER'
  | 'SALES_REP'
  | 'RECEPTIONIST'
  | 'SERVICE_MANAGER'
  | 'SERVICE_ADVISOR'
  | 'WORKSHOP_CHIEF'
  | 'TECHNICIAN'
  | 'PARTS_MANAGER'
  | 'WAREHOUSE_CLERK'
  | 'DELIVERY_MANAGER'
  | 'ACCOUNTANT'
  | (string & {});

export type PermissionAction =
  | 'view'
  | 'create'
  | 'update'
  | 'delete'
  | 'validate'
  | 'cancel'
  | 'export'
  | 'print'
  | 'approve'
  | 'assign';

export type PermissionScope = 'groupe' | 'agence' | 'departement' | 'equipe' | 'utilisateur';
export type EffectivePermissionScope = 'OWN' | 'AGENCY';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roles: UserRole[];
  primaryRole: UserRole;
  /** Code serveur, y compris les rôles personnalisés qui ne font pas partie du jeu historique. */
  roleCode?: string;
  isSystemSuperAdmin?: boolean;
  /** Permissions effectivement calculées côté serveur, indexées par leur code canonique. */
  permissions?: Record<string, EffectivePermissionScope | null>;
  roleTitle: string;
  avatar: string;
  agencyId: string;
  agencyName: string;
  department: string;
  phone: string;
  status: 'active' | 'inactive';
  password?: string;
}

export interface Agency {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  isMain: boolean;
  isActive: boolean;
}

// CRM & Prospects
export type LeadStage =
  | 'NOUVEAU'
  | 'CONTACTE'
  | 'QUALIFIE'
  | 'RDV'
  | 'ESSAI'
  | 'OFFRE'
  | 'NEGOCIATION'
  | 'GAGNE'
  | 'PERDU';

export interface Lead {
  id: string;
  civility: 'M.' | 'Mme' | 'Société';
  firstName: string;
  lastName: string;
  company?: string;
  email: string;
  phone: string;
  source: 'Web' | 'Passage Showroom' | 'Téléphone' | 'Parrainage' | 'Campagne Marketing' | 'LeBonCoin';
  stage: LeadStage;
  targetVehicle: string;
  vehicleNeeds?: Array<{commercialModelId:string;quantity:number}>;
  targetBudget: number;
  assignedToId: string;
  assignedToName: string;
  createdById?: string;
  createdByName?: string;
  agencyId: string;
  priority: 'Basse' | 'Moyenne' | 'Haute' | 'Urgente';
  nextActionDate?: string;
  nextActionNote?: string;
  estimatedCloseDate?: string;
  notes: string;
  createdAt: string;
  opportunityId?: string;
  canStartTestDrive?: boolean;
  activeAppointment?: {id:string;scheduledAt:string;durationMinutes:number;subject:string}|null;
  hasActiveTestDrive?: boolean;
  testDriveStatus?: 'planned' | 'in_progress' | 'completed' | 'cancelled' | null;
  testDriveReturnedAt?: string;
  canCreateQuotation?: boolean;
  customerId?: string;
  lostReason?: string;
  isArchived?: boolean;
  archivedAt?: string;
  archiveReason?: string;
  reactivatedAt?: string;
  updatedAt: string;
  score: number; // 0-100 qualification score persisted as opportunities.probability
  commercialProgress: number | null;
  commercialProgressState: 'ACTIVE' | 'WON' | 'LOST' | 'UNAVAILABLE';
  saleAssociation: {state:'NONE'}|{state:'INACCESSIBLE'}|{state:'ACCESSIBLE';id:string;number:string;status:string};
}

export interface CrmActivity {id:string;leadId:string;opportunityId?:string;assignedUserId:string;assignedUserName:string;createdById?:string;createdByName?:string;type:string;subject:string;description:string;status:string;dueAt?:string;completedAt?:string;createdAt:string}
export type BusinessArchiveStatus='AVAILABLE'|'MISSING_RECORD'|'FILE_MISSING'|'INTEGRITY_ERROR'|'STORAGE_UNAVAILABLE'|'HISTORICAL_ONLY'|'ARCHIVING'|'FAILED';
export interface QuotationItem{id:string;vehicleId?:string|null;commercialModelId?:string|null;description:string;quantity:number;unitPrice:number;discount:number;taxRate:number;lineTotal:number;availability?:string|null}
export interface Quotation {id:string;quotationNumber:string;opportunityId:string;customerId:string;customerName:string;agencyId:string;salespersonId:string;salespersonName:string;createdById?:string;createdByName?:string;status:string;validUntil?:string;subtotal:number;discountTotal:number;taxTotal:number;total:number;taxMode:'TAXABLE'|'TAX_EXEMPT';priceInputMode:'HT'|'TTC';taxRate:number;currencyCode:string;identitySnapshot?:unknown;archiveAvailable:boolean;archiveStatus:BusinessArchiveStatus;notes:string;createdAt:string;vehicleId:string;vehicleLabel:string;stockNumber:string;items?:QuotationItem[]}

// Customer 360
export interface Customer {
  id: string;
  code: string;
  civility: 'M.' | 'Mme' | 'Société';
  firstName: string;
  lastName: string;
  company?: string;
  siret?: string;
  email: string;
  phone: string;
  mobile: string;
  address: string;
  zipCode: string;
  city: string;
  country?: string;
  type: 'Particulier' | 'Professionnel' | 'Flotte';
  salesRepId: string;
  salesRepName: string;
  agencyId: string;
  agencyName?: string;
  createdById?: string;
  createdByName?: string;
  segment?: string;
  score?: number;
  clientSince: string;
  totalRevenue: number;
  openBalance: number;
  rating: 'VIP' | 'Régulier' | 'Occasionnel' | 'Contentieux';
  notes: string;
}

// Vehicle & Stock
export type VehicleStatus =
  | 'COMMANDE'
  | 'EN_TRANSIT'
  | 'RECEPTIONNE'
  | 'PREPARATION'
  | 'DISPONIBLE'
  | 'DEMONSTRATION'
  | 'RESERVE'
  | 'VENDU'
  | 'LIVRE';

export type FuelType =
  | 'Essence'
  | 'Diesel'
  | 'Hybride'
  | 'Hybride Rechargeable'
  | 'Électrique'
  | 'GPL / Bioéthanol';

export type TransmissionType = 'Automatique' | 'Manuelle' | 'Double Débrayage';

export interface Vehicle {
  id: string;
  stockNumber: string;
  vin: string;
  registrationNumber: string;
  brand: string;
  model: string;
  version: string;
  versionId?: string;
  vehicleOrderId?: string|null;
  type: 'Neuf' | 'Occasion' | 'Démo' | 'Véhicule de Courtoisie';
  bodyType: 'Berline' | 'SUV' | 'Break' | 'Coupé' | 'Citadine' | 'Utilitaire';
  year: number;
  firstRegistrationDate: string;
  mileage: number;
  color: string;
  interiorColor: string;
  fuel: FuelType;
  transmission: TransmissionType;
  fiscalPower: number; // CV fiscaux
  realPower: number; // Ch
  co2Emissions: number; // g/km
  status: VehicleStatus;
  location: string;
  locationType?: 'PARC'|'SHOWROOM'|'GARAGE';
  locationActive?: boolean;
  agencyId: string;
  agencyName: string;
  currencyCode: string;
  stockDays: number;
  // Financials
  purchasePriceHT?: number;
  refurbishCostHT?: number; // Frais de remise en état
  otherCostsHT?: number;
  /** Canonical vehicle commercial amounts, stored excluding tax. */
  catalogPriceHT: number;
  sellingPriceHT: number;
  minimumPriceHT?: number;
  /** @deprecated Compatibility aliases; values are HT despite the old name. */
  catalogPriceTTC: number;
  /** @deprecated Compatibility alias; value is HT despite the old name. */
  sellingPriceTTC: number;
  /** @deprecated Compatibility alias; value is HT despite the old name. */
  minimumPriceTTC?: number;
  targetMarginHT?: number;
  // Photos & media
  photos: string[];
  features: string[];
  supplier: string;
  supplierId?: string;
  locationId?: string;
  engine?: string;
  notes?: string;
  transportCost?: number;
  administrativeCost?: number;
  additionalCosts?: number;
  hasReceptionDefect: boolean;
  receptionDefectDescription?: string;
  receptionInitialSalePrice?: number;
  receptionDefectDiscount?: number;
  receptionDefectDiscountReason?: string;
  assignedCustomerId?: string;
  assignedSaleId?: string;
  createdAt: string;
  warrantyAssignment?: null|{hasWarranty:boolean;providerId?:string;providerCode?:string;providerName?:string;durationMonths?:number|null;mileageLimit?:number|null;terms?:string|null;assignedAt?:string};
}

// Sales
export type SaleStatus =
  | 'DEVIS'
  | 'RESERVATION'
  | 'COMMANDE'
  | 'FINANCEMENT_EN_ATTENTE'
  | 'FINANCEMENT_VALIDE'
  | 'PREPARATION'
  | 'PRET_LIVRAISON'
  | 'LIVRE'
  | 'ANNULE';

export interface Sale {
  id: string;
  saleNumber: string;
  sourceProformaId?:string;
  customerId: string;
  customerName: string;
  vehicleId: string;
  vehicleLabel: string;
  commercialGroups?:Array<{description:string;quantity:number;unitPrice:number;discount:number;taxRate:number;lineTotal:number;vins:string[]}>;
  vehicleItems?:Array<{id:string;vehicleId:string;vehicleLabel:string;vin:string;stockNumber:string;status:string;unitPrice:number;discount:number;lineTotal:number;warrantyDecision:string}>;
  vehicleCount?:number;
  deliveredCount?:number;
  salesRepId: string;
  salesRepName: string;
  agencyId: string;
  agencyName: string;
  status: SaleStatus;
  vehiclePriceTTC: number;
  optionsTotalTTC: number;
  discountTTC: number;
  tradeInValueTTC?: number; // Reprise
  tradeInVehicleDetails?: string;
  registrationFeesTTC: number;
  administrativeFeesTTC: number;
  totalSaleTTC: number;
  taxMode: 'TAXABLE'|'TAX_EXEMPT';
  priceInputMode: 'HT'|'TTC';
  taxRate: number;
  currencyCode?: string;
  depositPaidTTC: number;
  remainingBalanceTTC: number;
  invoiceId?: string;
  financialStatus?: string;
  financiallyCleared: boolean;
  archiveAvailable: boolean;
  archiveStatus?:BusinessArchiveStatus;
  financingType: 'Comptant' | 'Crédit Classique' | 'LOA' | 'LLD';
  financingPartner?: string;
  financingAmount?: number;
  monthlyPayment?: number;
  durationMonths?: number;
  contractDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate?: string;
  notes: string;
  warranty: {decision:'UNDETERMINED'|'APPLICABLE'|'NOT_APPLICABLE';status:'PENDING_DECISION'|'NOT_APPLICABLE'|'PENDING_ACTIVATION'|'ACTIVE';providerId?:string;providerCode?:string;providerName?:string;durationMonths?:number;mileageLimit?:number;startDate?:string;expiryDate?:string;initialMileage?:number;activatedAt?:string};
}

// Service / SAV / Repair Order (OR)
export type RepairOrderStatus =
  | 'PLANIFIE'
  | 'RECEPTIONNE'
  | 'DIAGNOSTIC'
  | 'ATTENTE_VALIDATION'
  | 'EN_COURS'
  | 'CONTROLE_QUALITE'
  | 'PRET'
  | 'FACTURE'
  | 'LIVRE'
  | 'CLOTURE'
  | 'ANNULE'
  | 'ABANDON_EN_COURS'
  | 'ABANDONNE';

export interface ServiceOperation {
  id: string;
  code: string;
  description: string;
  estimatedHours: number;
  actualHours: number;
  hourlyRateHT: number;
  technicianId?: string;
  status: 'A_Faire' | 'En_Cours' | 'Termine';
}

export interface ServicePartUsage {
  id?: string;
  partId: string;
  partReference: string;
  description: string;
  quantity: number;
  unitPriceHT: number;
  discount: number;
  taxRate: number;
  totalHT: number;
}

export interface RepairOrderInspection {id:string;fuelLevel:string;cleanliness:string;bodyworkDamage:string;itemsInVehicle:string;mileage:number|null;observations:string;customerSignature:string;inspectedBy:string;inspectedAt:string;}
export interface RepairOrderDiagnostic {id:string;technicianId:string;technicianName:string;diagnosis:string;recommendations:string;estimatedHours:number;diagnosedAt:string;}
export interface RepairApproval {id:string;approved:boolean;approvedAmount:number|null;customerName:string;signatureData:string;notes:string;recordedByName:string;recordedAt:string;}
export interface RepairEstimateItem {id:string;itemType:'part'|'labor'|'labor_flat';partId:string;partReference:string;description:string;quantity:number;unitPrice:number;discount:number;taxRate:number;lineTotal:number;interventionId:string;interventionTechnicianId:string;interventionStatus:string;actualHours:number;reservationId:string;reservedQuantity:number;consumedQuantity:number;reservationStatus:string;actualItemId:string;actualQuantity:number;}
export interface RepairEstimateSupplement {id:string;supplementNumber:string;status:'DRAFT'|'SUBMITTED'|'APPROVED'|'REJECTED';reason:string;submittedAmount:number;customerName:string;decisionNotes:string;createdAt:string;decidedAt:string|null;items:Array<{id:string;itemType:'part'|'labor'|'labor_flat';partId:string;partReference:string;description:string;quantity:number;unitPrice:number;discount:number;taxRate:number;lineTotal:number}>;}
export interface RepairIntervention {id:string;technicianId:string;technicianName:string;description:string;interventionType:string;plannedHours:number;actualHours:number;unitPrice:number;lineTotal:number;status:'planned'|'assigned'|'in_progress'|'completed'|'cancelled';technicianAssignments?:Array<{employeeId:string;name:string}>;}
export interface WorkSession {id:string;technicianId:string;technicianName:string;interventionId:string;bayId:string;startedAt:string;endedAt:string|null;status:'running'|'paused'|'completed'|'cancelled';}
export interface PartReservation {id:string;partId:string;partReference:string;partName:string;locationName:string;quantity:number;status:'reserved'|'consumed'|'released';createdAt:string;}
export interface RepairPartReconciliation {id:string;requestId:string;estimateItemId:string;partId:string;reference:string;name:string;requested:number;delivered:number;received:number;consumed:number;returned:number;cancelled:number;activeReserved:number;}
export interface RepairQualityControl {id:string;plannedWorkCompleted:boolean;defectCorrected:boolean;roadTestPerformed:boolean;noLeaks:boolean;levelsChecked:boolean;cleanlinessChecked:boolean;result:'passed'|'failed';reason:string;observations:string;controlledByName:string;controlledAt:string;}
export interface RepairOrderHistory {id:string;oldStatus:string|null;newStatus:string;reason:string;changedByName:string;changedAt:string;}

export interface RepairOrder {
  id: string;
  interventionOwner?: 'CUSTOMER'|'LCA';
  orNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  vehicleId?: string;
  vehicleVin: string;
  vehiclePlate: string;
  vehicleModel: string;
  mileage: number;
  advisorId: string; // Réceptionnaire
  advisorName: string;
  technicianId?: string;
  technicianName?: string;
  bayNumber?: string;
  agencyId: string;
  status: RepairOrderStatus;
  workflowStep?: 'OR01'|'OR02'|'OR03'|'OR04'|'OR05'|'COMPLETED'|null;
  workflowTechnicians?: Array<{id:string;name:string;assignedAt:string}>;
  preparationNotes?: string|null;
  priorDiagnostic?: {id:string;diagnosticNumber:string;complaint:string;receptionObservations?:string;controlsPerformed?:string;anomaliesFound?:string;diagnosticResults?:string;causeStatus?:string;causeDetails?:string;diagnosisSummary?:string;recommendations?:string;technicalObservations?:string;structuredRecommendations?:Array<{kind:string;description:string;quantity:number|null}>} | null;
  workflowHistory?: Array<{id:string;fromStep:string|null;toStep:string;actionCode:string;note:string|null;changedByName:string;changedAt:string}>;
  appointmentDate: string;
  promisedCompletionDate: string;
  actualCompletionDate?: string;
  receptionChecklist: {
    fuelLevel: string; // "1/4", "1/2", etc.
    cleanliness: string;
    bodyworkDamage: string;
    itemsInVehicle: string;
  };
  inspection?: RepairOrderInspection|null;
  diagnostics?: RepairOrderDiagnostic[];
  approvals?: RepairApproval[];
  customerApproval:{required:boolean;decided:boolean;decision:'APPROVED'|'REJECTED'|null;canDecide:boolean;blockReason:string|null;submittedAmount:number};
  estimateItems: RepairEstimateItem[];
  taxMode:'TAXABLE'|'TAX_EXEMPT';
  taxRateSnapshot:number;
  taxJustification:string;
  supplements: RepairEstimateSupplement[];
  estimateSummary:{gross:number;discount:number;subtotal:number;tax:number;total:number;currencyCode:string;byType?:Record<string,{gross:number;discount:number;subtotal:number;tax:number;total:number}>};
  interventions?: RepairIntervention[];
  sessions?: WorkSession[];
  reservations?: PartReservation[];
  partReconciliation?: RepairPartReconciliation[];
  qualityControls?: RepairQualityControl[];
  history?: RepairOrderHistory[];
  handover?: {customerName:string;mileageOut:number|null;observations:string;signatureData:string;handedOverAt:string}|null;
  invoice?: {id:string;invoiceNumber:string;subtotal:number;taxTotal:number;total:number;amountPaid:number;balanceDue:number;status:string}|null;
  financiallyCleared:boolean;
  workStarted:boolean;
  actualBillable:{expectedItems:number;confirmedItems:number;confirmed:boolean};
  symptomsReported: string;
  diagnosticNotes: string;
  operations: ServiceOperation[];
  parts: ServicePartUsage[];
  laborItems?: Array<{id:string;itemType:'labor'|'labor_flat';interventionId:string;description:string;quantity:number;unitPrice:number;discount:number;taxRate:number;lineTotal:number}>;
  financialSummary:{gross:number;discount:number;subtotal:number;tax:number;total:number;currencyCode:string};
  estimatedTotalTTC: number;
  finalTotalTTC: number;
  warrantyCovered: boolean;
  warrantyReference?: string;
  warranty?: {id:string;version:number;coverageMode:'FULL'|'PARTIAL'|null;decisionStatus:'PENDING'|'APPROVED'|'REJECTED';allocationStatus:'UNALLOCATED'|'DRAFT'|'CONFIRMED'|'LEGACY_UNALLOCATED';providerId?:string|null;providerCode?:string|null;providerName?:string|null;authorizationReference?:string|null;decisionComment?:string|null;decidedAt?:string|null;decidedByName?:string|null;allocations:Array<{repairOrderItemId:string;manufacturerShareHT:number;manufacturerTotal:number;customerTotal:number;description:string;itemType:string;lineTotal:number;taxRate:number;itemStatus:string}>;summary:{realTotal:number;manufacturerTotal:number;customerTotal:number};claim?:{id:string;claimNumber:string;status:string;total:number;amountReceived:number;balanceDue:number}|null}|null;
  vehicleWarranty?: {status:'NO_CONTRACT'|'UNDETERMINED'|'NOT_COVERED'|'PENDING_ACTIVATION'|'EXPIRED_BY_DATE'|'MILEAGE_REQUIRED'|'EXPIRED_BY_MILEAGE'|'ELIGIBLE_CONTRACTUALLY';currentMileage:number|null;mileageSource:string;contract:null|{id:string;decision:string;status:string;providerId:string|null;providerCode:string|null;providerName:string|null;durationMonths:number|null;mileageLimit:number|null;startDate:string|null;expiryDate:string|null;initialMileage:number|null;activatedAt:string|null}}|null;
  courtesyCarAssigned?: string;
  createdAt: string;
}

// Workshop & Bays
export interface WorkshopBay {
  id: string;
  name: string;
  agencyId: string;
  bayType: string;
  capacity: number;
  status: 'available' | 'occupied' | 'maintenance' | 'inactive';
  occupiedNow: boolean;
}

export interface Technician {
  id: string;
  userId: string | null;
  agencyId: string;
  name: string;
  specialty: string;
  employeeCode: string;
  hourlyRate: number;
  availableHoursPerDay: number;
  isActive: boolean;
}

export interface WorkshopSchedule {
  id: string;
  agencyId: string;
  technicianId: string;
  bayId: string;
  repairOrderId: string;
  interventionId: string;
  startsAt: string;
  endsAt: string;
  status: 'planned' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  orderNumber: string;
  customerName: string;
  vehicleLabel: string;
  registrationNumber: string;
  technicianName: string;
  bayName: string;
  bayStatus: WorkshopBay['status'];
  bayOccupiedNow: boolean;
  interventionDescription: string;
}

export interface WorkshopInterventionHistory {
  id: string;
  repairOrderId: string;
  orderNumber: string;
  description: string;
  technicianName: string;
  bayNames: string;
  startedAt: string | null;
  endedAt: string | null;
  durationHours: number;
  status: 'planned' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
}

export interface TechnicianUnavailability {
  id: string;
  technicianId: string;
  technicianName: string;
  startsAt: string;
  endsAt: string;
  reason: string;
}

export interface WorkshopStats {
  technicians: number;
  bays: number;
  assignments: number;
  scheduledHours: number;
  actualHours: number;
  capacityHours: number;
  bayCapacityHours: number;
  technicianOccupationRate: number;
  bayOccupationRate: number;
  productivityRate: number;
}

// Spare Parts (Magasin pièces)
export type PartStockStatus = 'NORMAL' | 'FAIBLE' | 'RUPTURE' | 'DORMANT';

export interface SparePart {
  id: string;
  reference: string;
  oemReference: string;
  name: string;
  category: string;
  categoryId: string;
  supplier: string;
  supplierId: string;
  brand: string;
  description: string;
  locationBin: string; // e.g. "A-04-2"
  stockQuantity: number;
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  minStockAlert: number;
  maxStockLevel: number;
  pendingOrderQuantity: number;
  purchasePriceHT: number;
  sellingPriceHT: number;
  tvaRate: number;
  marginRate: number;
  status: PartStockStatus;
  lastRestockedDate: string;
  compatibilityList: string[];
  stocks?: Array<{id:string;agencyId:string;agencyName:string;locationId:string;locationName:string;physicalStock:number;reservedStock:number;availableStock:number;minStock:number;maxStock:number}>;
  orders?: Array<{id:string;orderNumber:string;status:string;expectedAt:string;quantityOrdered:number;quantityReceived:number;pendingQuantity:number}>;
}

export interface PartStockMovement {
  id: string;
  partId: string;
  type: 'Entrée Fournisseur' | 'Sortie Atelier (OR)' | 'Vente Comptoir' | 'Inventaire / Correction' | 'Retour Fournisseur';
  quantity: number;
  unitPriceHT: number;
  referenceDoc: string; // OR #, Bon de livraison, Facture
  date: string;
  operator: string;
}

// Deliveries
export type DeliveryStatus =
  | 'EN_PREPARATION'
  | 'CONTROLE_QUALITE_EN_COURS'
  | 'VALIDE_POUR_LIVRAISON'
  | 'RDV_CONFIRME'
  | 'EN_COURS_DE_LIVRAISON'
  | 'LIVRE_SIGNE'
  | 'REPORTE'
  | 'ANNULE';

export interface DeliveryChecklist {
  cleaningInterior: boolean;
  cleaningExterior: boolean;
  aestheticCheck: boolean;
  mechanicalCheck: boolean;
  documentsComplete: boolean;
  accessoriesFitted: boolean;
  fuelOrBatteryCharged: boolean;
  finalQualitySignoff: boolean;
  customerHandoverBriefing: boolean;
  customerSignature: boolean;
}

export interface Delivery {
  id: string;
  deliveryNumber: string;
  saleId: string;
  saleNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  vehicleId: string;
  vehicleLabel: string;
  vehicleVin: string;
  vehiclePlate: string;
  salesRepName: string;
  deliverySpecialistName: string;
  agencyId: string;
  deliveryDate: string;
  deliveryTimeSlot: string;
  status: DeliveryStatus;
  checklist: DeliveryChecklist;
  notes: string;
  customerRating?: number;
  checklistProgress?: { total: number; completed: number };
  rawStatus?: string;
  deliveryLocation?: string;
}

// Billing & Invoices
export type InvoiceType = 'FACTURE_VENTE_VN_VO' | 'FACTURE_ATELIER_SAV' | 'FACTURE_PIECES' | 'FACTURE_MANUELLE' | 'FACTURE_COMPLEMENTAIRE_LIVRAISON';
export type InvoiceStatus =
  | 'BROUILLON'
  | 'EN_ATTENTE'
  | 'VALIDEE'
  | 'PARTIELLEMENT_PAYEE'
  | 'PAYEE'
  | 'EN_RETARD'
  | 'ANNULEE';

export type PaymentMethod = string;

export interface Invoice {
  id: string;
  invoiceNumber: string;
  type: InvoiceType;
  customerId: string;
  customerName: string;
  relatedDocNumber: string; // Sale # or OR #
  repairOrderId?: string;
  collectionCircuit?: 'BILLING' | 'SAV' | 'PARTS';
  issueDate: string;
  dueDate: string;
  amountHT: number;
  amountTVA: number;
  amountTTC: number;
  paidAmountTTC: number;
  remainingAmountTTC: number;
  status: InvoiceStatus;
  paymentMethod?: PaymentMethod;
  paymentDate?: string;
  pdfUrl?: string;
  agencyId?: string;
  agencyName?: string;
  currencyCode?: string;
  notes?: string;
  items?: InvoiceLine[];
  payments?: InvoicePayment[];
  creditNotes?: CreditNote[];
  archiveAvailable?: boolean;
  archiveStatus?: BusinessArchiveStatus;
}
export interface InvoiceLine{id:string;description:string;quantity:number;unitPrice:number;discount:number;taxRate:number;taxAmount:number;lineTotal:number}
export interface InvoicePayment{id:string;paymentNumber:string;amount:number;refundedAmount:number;refundableRemaining:number;paymentMethodId:string;paymentMethod:string;reference:string;status:string;paymentDate:string;receivedByName:string;treasuryAccountId?:string;treasuryAccountName?:string;treasuryAccountCode?:string;attachmentDocumentId?:string;receiptArchiveAvailable?:boolean;receiptArchiveStatus?:BusinessArchiveStatus}
export interface CreditNote{id:string;creditNoteNumber:string;amount:number;refundedAmount:number;refundableRemaining:number;reason:string;status:string;issueDate:string;createdByName:string;archiveAvailable?:boolean;archiveStatus?:BusinessArchiveStatus}

// Showroom Visitors
export interface ShowroomVisitor {
  id: string;
  visitorName: string;
  phone: string;
  arrivalDateTime: string;
  interest: 'Achat Véhicule Neuf' | 'Achat Occasion' | 'Essai Véhicule' | 'Reprise / Estimation' | 'SAV / Atelier' | 'Livraison';
  preferredModel?: string;
  assignedRepName?: string;
  status: 'En Attente' | 'Affecté' | 'En Entretien' | 'En Essai' | 'Terminé' | 'Annulé';
  waitTimeMinutes: number;
}

// Notifications
export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: 'Commercial' | 'SAV' | 'Atelier' | 'Stock' | 'Finance' | 'Système';
  timestamp: string;
  isRead: boolean;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  linkRoute?: string;
}

// Timeline unified event
export interface TimelineEvent {
  id: string;
  type: 'prospect_created' | 'contact' | 'appointment' | 'test_drive' | 'quote' | 'sale' | 'delivery' | 'service_booking' | 'repair_order' | 'invoice' | 'payment';
  title: string;
  description: string;
  date: string;
  author: string;
  badgeText?: string;
  badgeColor?: string;
}
