import type{Request}from'express';import type{RowDataPacket}from'mysql2/promise';import{query}from'../../config/database.js';import{HttpError}from'../../shared/http-error.js';
export const ENTITY_TYPES=['customer','proforma','vehicle','sale','invoice','payment','repair_order','delivery','delivery_financial_authorization','supplier','supplier_invoice','supplier_credit_note','purchase_order','purchase_receipt','expense','budget','employee','employee_contract','employee_leave','employee_bonus','provider_contract','treasury_manual_operation','operational_expense','budget_expense_disbursement','fiscal_obligation']as const;export type DocumentEntityType=typeof ENTITY_TYPES[number];
type Entity={entityType:DocumentEntityType;entityId:string;agencyId:string|null;concessionId:string|null;agencyName:string|null;label:string;businessId:string};export type GedPermission='ged.view'|'ged.upload'|'ged.archive';type Scope='OWN'|'AGENCY';
const POLICIES:Record<DocumentEntityType,string[]>={customer:['customers.view'],proforma:['proformas.view'],vehicle:['vehicles.view'],sale:['sales.view'],invoice:['billing.invoice.view'],payment:['billing.payment.view'],repair_order:['service.order.view','workshop.view'],delivery:['delivery.view'],delivery_financial_authorization:['delivery.view','delivery.financial_override.authorize'],supplier:['parts.suppliers.view'],supplier_invoice:['supplier.invoice.view'],supplier_credit_note:['supplier.invoice.view'],purchase_order:['parts.purchase_order.view'],purchase_receipt:['parts.purchase_order.view'],expense:['hr.expense.view','hr.expense.create'],budget:['hr.budget.view'],employee:['hr.employees.view'],employee_contract:['hr.contract.view'],employee_leave:['hr.leave.view'],employee_bonus:['hr.bonus.view'],provider_contract:['hr.provider.contract.view'],treasury_manual_operation:['treasury.view'],operational_expense:['service.transit.view','parts.transit.view'],budget_expense_disbursement:['hr.expense.view'],fiscal_obligation:['fiscal.obligation.view']};
const simple=(table:string,num:string,prefix:string)=>({sql:`SELECT x.id,x.agency_id,a.concession_id,a.name agency_name,CONCAT('${prefix} ',x.${num}) label,x.${num} business_id FROM ${table} x JOIN agencies a ON a.id=x.agency_id WHERE x.id=?`,search:`SELECT x.id,x.agency_id,a.concession_id,a.name agency_name,CONCAT('${prefix} ',x.${num}) label,x.${num} business_id FROM ${table} x JOIN agencies a ON a.id=x.agency_id WHERE x.${num} LIKE ?`});
const configs:Record<DocumentEntityType,{sql:string;search:string}>={
 proforma:{sql:`SELECT p.id,p.agency_id,a.concession_id,a.name agency_name,CONCAT('Pro forma ',COALESCE(p.proforma_number,CONCAT('brouillon #',p.id))) label,COALESCE(p.proforma_number,CONCAT('BROUILLON-',p.id)) business_id FROM proformas p JOIN agencies a ON a.id=p.agency_id WHERE p.id=?`,search:`SELECT p.id,p.agency_id,a.concession_id,a.name agency_name,CONCAT('Pro forma ',COALESCE(p.proforma_number,CONCAT('brouillon #',p.id))) label,COALESCE(p.proforma_number,CONCAT('BROUILLON-',p.id)) business_id FROM proformas p JOIN agencies a ON a.id=p.agency_id WHERE COALESCE(p.proforma_number,CONCAT('BROUILLON-',p.id)) LIKE ?`},
 customer:{sql:`SELECT c.id,c.agency_id,a.concession_id,a.name agency_name,COALESCE(NULLIF(c.company_name,''),CONCAT_WS(' ',c.first_name,c.last_name)) label,c.customer_code business_id FROM customers c JOIN agencies a ON a.id=c.agency_id WHERE c.id=?`,search:`SELECT c.id,c.agency_id,a.concession_id,a.name agency_name,CONCAT(COALESCE(NULLIF(c.company_name,''),CONCAT_WS(' ',c.first_name,c.last_name)),' — ',c.customer_code) label,c.customer_code business_id FROM customers c JOIN agencies a ON a.id=c.agency_id WHERE CONCAT_WS(' ',c.customer_code,c.first_name,c.last_name,c.company_name,c.phone) LIKE ?`},
 vehicle:{sql:`SELECT v.id,v.agency_id,a.concession_id,a.name agency_name,CONCAT_WS(' · ',v.registration_number,v.vin,CONCAT(b.name,' ',m.name)) label,COALESCE(v.stock_number,v.vin) business_id FROM vehicles v JOIN versions ve ON ve.id=v.version_id JOIN models m ON m.id=ve.model_id JOIN brands b ON b.id=m.brand_id JOIN agencies a ON a.id=v.agency_id WHERE v.id=?`,search:`SELECT v.id,v.agency_id,a.concession_id,a.name agency_name,CONCAT_WS(' · ',v.stock_number,v.registration_number,v.vin,CONCAT(b.name,' ',m.name)) label,COALESCE(v.stock_number,v.vin) business_id FROM vehicles v JOIN versions ve ON ve.id=v.version_id JOIN models m ON m.id=ve.model_id JOIN brands b ON b.id=m.brand_id JOIN agencies a ON a.id=v.agency_id WHERE CONCAT_WS(' ',v.stock_number,v.registration_number,v.vin,b.name,m.name) LIKE ?`},
 sale:simple('sales','sale_number','Vente'),invoice:simple('invoices','invoice_number','Facture'),payment:{sql:`SELECT p.id,i.agency_id,a.concession_id,a.name agency_name,CONCAT('Règlement ',p.payment_number) label,p.payment_number business_id FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN agencies a ON a.id=i.agency_id WHERE p.id=?`,search:`SELECT p.id,i.agency_id,a.concession_id,a.name agency_name,CONCAT('Règlement ',p.payment_number) label,p.payment_number business_id FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN agencies a ON a.id=i.agency_id WHERE p.payment_number LIKE ?`},repair_order:simple('repair_orders','order_number','OR'),delivery:simple('deliveries','delivery_number','Livraison'),
 delivery_financial_authorization:{sql:`SELECT fa.id,fa.agency_id,fa.concession_id,a.name agency_name,CONCAT('Autorisation livraison avec solde #',fa.id,' · ',s.sale_number) label,CONCAT('DEL-FIN-',LPAD(fa.id,6,'0')) business_id FROM delivery_financial_authorizations fa JOIN sales s ON s.id=fa.sale_id JOIN agencies a ON a.id=fa.agency_id WHERE fa.id=?`,search:`SELECT fa.id,fa.agency_id,fa.concession_id,a.name agency_name,CONCAT('Autorisation livraison avec solde #',fa.id,' · ',s.sale_number) label,CONCAT('DEL-FIN-',LPAD(fa.id,6,'0')) business_id FROM delivery_financial_authorizations fa JOIN sales s ON s.id=fa.sale_id JOIN agencies a ON a.id=fa.agency_id WHERE CONCAT_WS(' ',fa.id,s.sale_number,fa.guarantee_reference,fa.reason) LIKE ?`},
 supplier:{sql:`SELECT s.id,NULL agency_id,NULL concession_id,NULL agency_name,CONCAT(s.name,' — ',s.code) label,s.code business_id FROM suppliers s WHERE s.id=?`,search:`SELECT s.id,NULL agency_id,NULL concession_id,NULL agency_name,CONCAT(s.name,' — ',s.code) label,s.code business_id FROM suppliers s WHERE CONCAT_WS(' ',s.name,s.code,s.contact_name) LIKE ?`},
 supplier_invoice:{sql:`SELECT si.id,si.agency_id,si.concession_id,a.name agency_name,CONCAT('Facture fournisseur ',si.supplier_reference,' · ',s.name) label,si.supplier_reference business_id FROM supplier_invoices si JOIN suppliers s ON s.id=si.supplier_id JOIN agencies a ON a.id=si.agency_id WHERE si.id=?`,search:`SELECT si.id,si.agency_id,si.concession_id,a.name agency_name,CONCAT('Facture fournisseur ',si.supplier_reference,' · ',s.name) label,si.supplier_reference business_id FROM supplier_invoices si JOIN suppliers s ON s.id=si.supplier_id JOIN agencies a ON a.id=si.agency_id WHERE CONCAT_WS(' ',si.supplier_reference,s.name,s.code) LIKE ?`},
 supplier_credit_note:{sql:`SELECT cn.id,cn.agency_id,cn.concession_id,a.name agency_name,CONCAT('Avoir fournisseur ',cn.reference,' · ',s.name) label,cn.reference business_id FROM supplier_credit_notes cn JOIN suppliers s ON s.id=cn.supplier_id JOIN agencies a ON a.id=cn.agency_id WHERE cn.id=?`,search:`SELECT cn.id,cn.agency_id,cn.concession_id,a.name agency_name,CONCAT('Avoir fournisseur ',cn.reference,' · ',s.name) label,cn.reference business_id FROM supplier_credit_notes cn JOIN suppliers s ON s.id=cn.supplier_id JOIN agencies a ON a.id=cn.agency_id WHERE CONCAT_WS(' ',cn.reference,s.name,s.code) LIKE ?`},
 purchase_order:{sql:`SELECT po.id,po.agency_id,a.concession_id,a.name agency_name,CONCAT('Commande fournisseur ',po.order_number) label,po.order_number business_id FROM purchase_orders po JOIN agencies a ON a.id=po.agency_id WHERE po.id=?`,search:`SELECT po.id,po.agency_id,a.concession_id,a.name agency_name,CONCAT('Commande fournisseur ',po.order_number) label,po.order_number business_id FROM purchase_orders po JOIN agencies a ON a.id=po.agency_id WHERE po.order_number LIKE ?`},
 purchase_receipt:{sql:`SELECT por.id,por.agency_id,a.concession_id,a.name agency_name,CONCAT('Réception fournisseur ',por.receipt_number) label,por.receipt_number business_id FROM purchase_order_receipts por JOIN agencies a ON a.id=por.agency_id WHERE por.id=?`,search:`SELECT por.id,por.agency_id,a.concession_id,a.name agency_name,CONCAT('Réception fournisseur ',por.receipt_number) label,por.receipt_number business_id FROM purchase_order_receipts por JOIN agencies a ON a.id=por.agency_id WHERE por.receipt_number LIKE ?`},
 expense:{sql:`SELECT e.id,b.agency_id,COALESCE(b.concession_id,a.concession_id) concession_id,a.name agency_name,CONCAT(e.label,' — ',COALESCE(e.reference,CONCAT('DEP-',LPAD(e.id,6,'0')))) label,COALESCE(e.reference,CONCAT('DEP-',LPAD(e.id,6,'0'))) business_id FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies a ON a.id=b.agency_id WHERE e.id=?`,search:`SELECT e.id,b.agency_id,COALESCE(b.concession_id,a.concession_id) concession_id,a.name agency_name,CONCAT(e.label,' — ',COALESCE(e.reference,CONCAT('DEP-',LPAD(e.id,6,'0')))) label,COALESCE(e.reference,CONCAT('DEP-',LPAD(e.id,6,'0'))) business_id FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies a ON a.id=b.agency_id WHERE CONCAT_WS(' ',e.label,e.reference,e.id) LIKE ?`},
 budget:{sql:`SELECT b.id,b.agency_id,COALESCE(b.concession_id,a.concession_id) concession_id,a.name agency_name,CONCAT(b.label,' — BUD-',LPAD(b.id,6,'0')) label,CONCAT('BUD-',LPAD(b.id,6,'0')) business_id FROM budgets b LEFT JOIN agencies a ON a.id=b.agency_id WHERE b.id=?`,search:`SELECT b.id,b.agency_id,COALESCE(b.concession_id,a.concession_id) concession_id,a.name agency_name,CONCAT(b.label,' — BUD-',LPAD(b.id,6,'0')) label,CONCAT('BUD-',LPAD(b.id,6,'0')) business_id FROM budgets b LEFT JOIN agencies a ON a.id=b.agency_id WHERE CONCAT_WS(' ',b.label,b.id) LIKE ?`},
 employee:{sql:`SELECT ep.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT_WS(' · ',ep.employee_number,ep.first_name,ep.last_name) label,ep.employee_number business_id FROM employee_profiles ep LEFT JOIN agencies a ON a.id=ep.agency_id WHERE ep.id=?`,search:`SELECT ep.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT_WS(' · ',ep.employee_number,ep.first_name,ep.last_name) label,ep.employee_number business_id FROM employee_profiles ep LEFT JOIN agencies a ON a.id=ep.agency_id WHERE CONCAT_WS(' ',ep.employee_number,ep.first_name,ep.last_name,ep.email) LIKE ?`},
 employee_contract:{sql:`SELECT ec.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT(ec.reference,' · ',ep.employee_number,' · ',ep.first_name,' ',ep.last_name) label,ec.reference business_id FROM employee_contracts ec JOIN employee_profiles ep ON ep.id=ec.employee_profile_id LEFT JOIN agencies a ON a.id=ep.agency_id WHERE ec.id=?`,search:`SELECT ec.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT(ec.reference,' · ',ep.employee_number,' · ',ep.first_name,' ',ep.last_name) label,ec.reference business_id FROM employee_contracts ec JOIN employee_profiles ep ON ep.id=ec.employee_profile_id LEFT JOIN agencies a ON a.id=ep.agency_id WHERE CONCAT_WS(' ',ec.reference,ep.employee_number,ep.first_name,ep.last_name,ec.type_name_snapshot) LIKE ?`},
 employee_leave:{sql:`SELECT l.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT(l.type_label_snapshot,' · ',ep.employee_number,' · ',l.start_date,'/',l.end_date) label,CONCAT('LEAVE-',LPAD(l.id,6,'0')) business_id FROM employee_leaves l JOIN employee_profiles ep ON ep.id=l.employee_profile_id LEFT JOIN agencies a ON a.id=ep.agency_id WHERE l.id=?`,search:`SELECT l.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT(l.type_label_snapshot,' · ',ep.employee_number,' · ',ep.first_name,' ',ep.last_name) label,CONCAT('LEAVE-',LPAD(l.id,6,'0')) business_id FROM employee_leaves l JOIN employee_profiles ep ON ep.id=l.employee_profile_id LEFT JOIN agencies a ON a.id=ep.agency_id WHERE CONCAT_WS(' ',l.type_label_snapshot,ep.employee_number,ep.first_name,ep.last_name) LIKE ?`},
 employee_bonus:{sql:`SELECT b.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT(b.type_label_snapshot,' · ',ep.employee_number,' · ',b.reference_date) label,CONCAT('BONUS-',LPAD(b.id,6,'0')) business_id FROM employee_bonuses b JOIN employee_profiles ep ON ep.id=b.employee_profile_id LEFT JOIN agencies a ON a.id=ep.agency_id WHERE b.id=?`,search:`SELECT b.id,ep.agency_id,ep.concession_id,a.name agency_name,CONCAT(b.type_label_snapshot,' · ',ep.employee_number,' · ',ep.first_name,' ',ep.last_name) label,CONCAT('BONUS-',LPAD(b.id,6,'0')) business_id FROM employee_bonuses b JOIN employee_profiles ep ON ep.id=b.employee_profile_id LEFT JOIN agencies a ON a.id=ep.agency_id WHERE CONCAT_WS(' ',b.type_label_snapshot,ep.employee_number,ep.first_name,ep.last_name) LIKE ?`},
 provider_contract:{sql:`SELECT pc.id,pc.agency_id,pc.concession_id,a.name agency_name,CONCAT(pc.reference,' · ',pc.service_subject,' · ',pp.provider_code) label,pc.reference business_id FROM provider_contracts pc JOIN provider_profiles pp ON pp.id=pc.provider_profile_id JOIN agencies a ON a.id=pc.agency_id WHERE pc.id=?`,search:`SELECT pc.id,pc.agency_id,pc.concession_id,a.name agency_name,CONCAT(pc.reference,' · ',pc.service_subject,' · ',pp.provider_code) label,pc.reference business_id FROM provider_contracts pc JOIN provider_profiles pp ON pp.id=pc.provider_profile_id JOIN agencies a ON a.id=pc.agency_id WHERE CONCAT_WS(' ',pc.reference,pc.service_subject,pp.provider_code) LIKE ?`},
 operational_expense:{sql:`SELECT e.id,e.agency_id,a.concession_id,a.name agency_name,e.domain,CONCAT('Dépense ',e.reference) label,e.reference business_id FROM operational_expenses e JOIN agencies a ON a.id=e.agency_id WHERE e.id=?`,search:`SELECT e.id,e.agency_id,a.concession_id,a.name agency_name,e.domain,CONCAT('Dépense ',e.reference) label,e.reference business_id FROM operational_expenses e JOIN agencies a ON a.id=e.agency_id WHERE e.reference LIKE ?`},
 treasury_manual_operation:{sql:`SELECT o.id,o.agency_id,o.concession_id,a.name agency_name,CONCAT(IF(o.direction='IN','Entrée manuelle','Sortie manuelle'),' #',o.id,' · ',o.description) label,CONCAT('TREAS-MAN-',LPAD(o.id,6,'0')) business_id FROM treasury_manual_operations o LEFT JOIN agencies a ON a.id=o.agency_id WHERE o.id=?`,search:`SELECT o.id,o.agency_id,o.concession_id,a.name agency_name,CONCAT(IF(o.direction='IN','Entrée manuelle','Sortie manuelle'),' #',o.id,' · ',o.description) label,CONCAT('TREAS-MAN-',LPAD(o.id,6,'0')) business_id FROM treasury_manual_operations o LEFT JOIN agencies a ON a.id=o.agency_id WHERE CONCAT_WS(' ',o.id,o.description,o.reference,o.counterparty) LIKE ?`},
 budget_expense_disbursement:{sql:`SELECT d.id,b.agency_id,COALESCE(b.concession_id,a.concession_id) concession_id,a.name agency_name,CONCAT('Décaissement dépense #',d.budget_expense_id,' · ',d.description) label,CONCAT('BUD-TREAS-',LPAD(d.id,6,'0')) business_id FROM budget_expense_disbursements d JOIN budget_expenses e ON e.id=d.budget_expense_id JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies a ON a.id=b.agency_id WHERE d.id=?`,search:`SELECT d.id,b.agency_id,COALESCE(b.concession_id,a.concession_id) concession_id,a.name agency_name,CONCAT('Décaissement dépense #',d.budget_expense_id,' · ',d.description) label,CONCAT('BUD-TREAS-',LPAD(d.id,6,'0')) business_id FROM budget_expense_disbursements d JOIN budget_expenses e ON e.id=d.budget_expense_id JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies a ON a.id=b.agency_id WHERE CONCAT_WS(' ',d.id,d.budget_expense_id,d.description,d.reference,d.beneficiary) LIKE ?`},
 fiscal_obligation:{sql:`SELECT o.id,o.agency_id,o.concession_id,a.name agency_name,CONCAT(t.label,' · ',o.reference) label,o.reference business_id FROM fiscal_obligations o JOIN fiscal_tax_types t ON t.id=o.tax_type_id JOIN agencies a ON a.id=o.agency_id WHERE o.id=?`,search:`SELECT o.id,o.agency_id,o.concession_id,a.name agency_name,CONCAT(t.label,' · ',o.reference) label,o.reference business_id FROM fiscal_obligations o JOIN fiscal_tax_types t ON t.id=o.tax_type_id JOIN agencies a ON a.id=o.agency_id WHERE CONCAT_WS(' ',o.reference,t.code,t.label) LIKE ?`}};
export function entityType(v:unknown):DocumentEntityType{if(typeof v!=='string'||!ENTITY_TYPES.includes(v as DocumentEntityType))throw new HttpError(400,'Type d’entité invalide');return v as DocumentEntityType}
const has=(r:Request,p:string)=>Boolean(r.rbac?.permissions.has(p)),rank:Record<Scope,number>={OWN:0,AGENCY:1};export function assertEntityRole(r:Request,t:DocumentEntityType){if(!POLICIES[t].some(p=>has(r,p)))throw new HttpError(403,'Accès interdit à ce type de dossier')}export function allowedEntityTypes(r:Request){return ENTITY_TYPES.filter(t=>POLICIES[t].some(p=>has(r,p)))}
const permissionScope=(r:Request,p:string):Scope|undefined=>{const granted=r.rbac?.permissions.get(p)as Scope|undefined;return granted&&r.agencyRbac?.isSuperAdmin?'AGENCY':granted},businessScope=(r:Request,t:DocumentEntityType)=>POLICIES[t].map(p=>permissionScope(r,p)).filter((x):x is Scope=>Boolean(x)).sort((a,b)=>rank[b]-rank[a])[0];
async function actorConcession(r:Request){const[x]=await query<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=?',[r.user?.agencyId]);return x?String(x.concession_id):null}async function allows(r:Request,s:Scope|undefined,a:string|null,c:string|null,o?:string|null){if(!s)return false;if(s==='OWN')return o!=null&&o===String(r.user?.sub);if(s==='AGENCY')return a!=null&&a===String(r.user?.agencyId);return false}
async function scoped(r:Request,row:RowDataPacket,p:GedPermission,owner?:string|null){const t=entityType(row.entity_type),a=row.agency_id==null?null:String(row.agency_id),c=row.concession_id==null?null:String(row.concession_id);if(t==='operational_expense'&&r.agencyRbac?.permissions.get(row.domain==='SAV'?'service.transit.view':'parts.transit.view')!=='AGENCY')throw new HttpError(403,'Justificatif hors du service autorisé');if(!await allows(r,permissionScope(r,p),a,c,owner)||!await allows(r,businessScope(r,t),a,c))throw new HttpError(403,'Ressource documentaire hors périmètre')}
const mapped=(t:DocumentEntityType,x:RowDataPacket):Entity=>({entityType:t,entityId:String(x.id),agencyId:x.agency_id==null?null:String(x.agency_id),concessionId:x.concession_id==null?null:String(x.concession_id),agencyName:x.agency_name??null,label:x.label,businessId:x.business_id});
export async function resolveDocumentEntity(r:Request,t:DocumentEntityType,value:string,p:GedPermission='ged.view',owner?:string|null){if(!/^\d+$/.test(value))throw new HttpError(400,'Identifiant d’entité invalide');assertEntityRole(r,t);const[x]=await query<RowDataPacket[]>(configs[t].sql,[value]);if(!x)throw new HttpError(404,'Entité introuvable');x.entity_type=t;await scoped(r,x,p,owner??(p==='ged.upload'?r.user?.sub:null));return mapped(t,x)}
export async function assertStockDocumentMutationAllowed(t:DocumentEntityType|null|undefined,value:unknown){if(t!=='vehicle'||value==null)return;const[row]=await query<RowDataPacket[]>('SELECT status FROM vehicles WHERE id=?',[String(value)]);if(row&&['sold','delivered'].includes(String(row.status)))throw new HttpError(409,'Le dossier GED Stock d’un véhicule vendu ou livré est verrouillé')}
export async function resolveMutableDocumentEntity(r:Request,t:DocumentEntityType,value:string,p:GedPermission='ged.upload'){const entity=await resolveDocumentEntity(r,t,value,p);await assertStockDocumentMutationAllowed(t,value);return entity}
export async function searchEntities(r:Request,t:DocumentEntityType,q:string,p:GedPermission='ged.upload'){assertEntityRole(r,t);const out=[];for(let offset=0;out.length<15;offset+=50){const rows=await query<RowDataPacket[]>(`SELECT * FROM (${configs[t].search}) e ORDER BY e.label,e.id LIMIT 50 OFFSET ?`,[`%${q}%`,offset]);for(const x of rows){x.entity_type=t;try{await scoped(r,x,p,p==='ged.upload'?r.user?.sub:null);out.push(mapped(t,x))}catch(e){if(!(e instanceof HttpError)||e.status!==403)throw e}if(out.length===15)break}if(rows.length<50)break}return out}
export async function standaloneContext(r:Request,p:GedPermission){const a=String(r.user?.agencyId??''),[x]=await query<RowDataPacket[]>('SELECT id,concession_id,name FROM agencies WHERE id=?',[a]);if(!x)throw new HttpError(400,'Agence utilisateur introuvable');if(!await allows(r,permissionScope(r,p),a,String(x.concession_id),r.user?.sub))throw new HttpError(403,'Périmètre GED insuffisant');return{agencyId:a,concessionId:String(x.concession_id),agencyName:x.name}}
function sqlScope(s:Scope|undefined,r:Request,params:unknown[],own:boolean){if(s==='AGENCY'){params.push(r.user?.agencyId);return'd.agency_id=?'}if(s==='OWN'&&own){params.push(r.user?.sub);return'd.uploaded_by=?'}return'1=0'}
const businessArchives = [
  { prefix: 'proforma:', suffix: ':issued:v1', table: 'proformas',
    permission: 'proformas.view', ownerColumn: 'responsible_user_id' },
  { prefix: 'service-diagnostic:', suffix: ':quote-issued:v1', table: 'service_diagnostics',
    permission: 'service.diagnostic.view', ownerColumn: 'advisor_id' },
  { prefix: 'part-quotation:', suffix: ':issued:v1', table: 'part_quotations',
    permission: 'parts.quotation.view', ownerColumn: null },
  { prefix: 'repair-order:', suffix: ':estimate-issued:v1', table: 'repair_orders',
    permission: 'service.documents.view', ownerColumn: 'advisor_id', kind: 'estimate-issued' },
  { prefix: 'repair-order:', suffix: ':quality-control:', table: 'repair_orders',
    permission: 'service.order.view', ownerColumn: 'advisor_id', kind: 'quality-control',
    recordTable: 'repair_quality_controls' },
  { prefix: 'repair-order:', suffix: ':handover:', table: 'repair_orders',
    permission: 'service.order.view', ownerColumn: 'advisor_id', kind: 'handover',
    recordTable: 'repair_order_handovers' },
] as const;

function businessArchiveMatch(archive: typeof businessArchives[number]) {
  const kind = 'kind' in archive
    ? ` AND SUBSTRING_INDEX(SUBSTRING_INDEX(d.source_key,':',3),':',-1)='${archive.kind}'`
    : '';
  return `(d.origin='generated' AND LEFT(COALESCE(d.source_key,''),${archive.prefix.length})='${archive.prefix}'${kind})`;
}

function businessArchiveScope(r:Request,ged:GedPermission,params:unknown[],archive:typeof businessArchives[number]){
  const scope=permissionScope(r,archive.permission);
  if(scope!=='AGENCY'&&(scope!=='OWN'||!archive.ownerColumn))return '1=0';
  const access=sqlScope(permissionScope(r,ged),r,params,true);
  params.push(r.user?.agencyId);
  if(scope==='OWN')params.push(r.user?.sub);
  const canonicalKey = 'recordTable' in archive
    ? `EXISTS(SELECT 1 FROM ${archive.recordTable} revision
       WHERE revision.repair_order_id=source.id
         AND d.source_key=CONCAT('${archive.prefix}',source.id,'${archive.suffix}',revision.id,':v1'))`
    : `d.source_key=CONCAT('${archive.prefix}',source.id,'${archive.suffix}')`;
  return `(${access} AND EXISTS(
    SELECT 1 FROM ${archive.table} source
    WHERE source.id=CAST(SUBSTRING_INDEX(SUBSTRING_INDEX(d.source_key,':',2),':',-1) AS UNSIGNED)
      AND ${canonicalKey}
      AND source.agency_id=d.agency_id AND source.agency_id=?
      ${scope==='OWN'?`AND source.${archive.ownerColumn}=?`:''}
  ))`;
}

export function documentAccessPredicate(r:Request,p:GedPermission){
  const params:unknown[]=[],ged=permissionScope(r,p),parts:string[]=[];
  for(const t of ENTITY_TYPES){
    const business=businessScope(r,t);
    if(!business)continue;
    params.push(t);
    const domainFilter=t==='operational_expense'
      ? ` AND EXISTS(SELECT 1 FROM operational_expenses oe WHERE oe.id=CAST(d.entity_id AS UNSIGNED) AND (${[
          ...(r.agencyRbac?.permissions.get('service.transit.view')==='AGENCY'?["oe.domain='SAV'"]:[]),
          ...(r.agencyRbac?.permissions.get('parts.transit.view')==='AGENCY'?["oe.domain='PARTS'"]:[]),
        ].join(' OR ')||'FALSE'}))`
      :'';
    parts.push(`(d.entity_type=?${domainFilter} AND ${sqlScope(ged,r,params,true)} AND ${sqlScope(business,r,params,false)})`);
  }
  params.push(String(r.user?.sub??''));
  parts.push(`(d.entity_type IS NULL AND d.entity_id IS NULL AND (COALESCE(d.source_key,'') NOT LIKE 'op-expense-staged:%' OR d.uploaded_by=?) AND ${sqlScope(ged,r,params,true)})`);
  const archiveMatches=businessArchives.map(businessArchiveMatch).join(' OR ');
  const archives=businessArchives.map(archive=>
    `(${businessArchiveMatch(archive)} AND ${businessArchiveScope(r,p,params,archive)})`);
  return {clause:`((NOT (${archiveMatches}) AND (${parts.join(' OR ')})) OR ${archives.join(' OR ')})`,params};
}

export async function getAccessibleDocument(r:Request,value:string,p:GedPermission='ged.view',archived=false){
  if(!/^\d+$/.test(value))throw new HttpError(400,'Identifiant documentaire invalide');
  const [doc]=await query<RowDataPacket[]>(`SELECT d.*,CONCAT_WS(' ',u.first_name,u.last_name) uploaded_by_name
    FROM documents d LEFT JOIN users u ON u.id=d.uploaded_by WHERE d.id=?`,[value]);
  if(!doc)throw new HttpError(404,'Document introuvable');
  const owner=doc.uploaded_by==null?null:String(doc.uploaded_by);
  const agency=doc.agency_id==null?null:String(doc.agency_id);
  const concession=doc.concession_id==null?null:String(doc.concession_id);
  let entity:Entity|null=null;
  const archive=doc.origin==='generated'
    ? businessArchives.find(candidate=>{
      const key=String(doc.source_key??'');
      return key.startsWith(candidate.prefix)&&(!('kind' in candidate)||key.split(':')[2]===candidate.kind);
    })
    : undefined;
  if(archive){
    const params:unknown[]=[value];
    const access=businessArchiveScope(r,p,params,archive);
    const [allowed]=await query<RowDataPacket[]>(`SELECT d.id FROM documents d WHERE d.id=? AND ${access}`,params);
    if(!allowed)throw new HttpError(403,'Ressource documentaire hors périmètre');
  }else if(doc.entity_type&&doc.entity_id){
    entity=await resolveDocumentEntity(r,entityType(doc.entity_type),String(doc.entity_id),p,owner);
  }else if(String(doc.source_key??'').startsWith('op-expense-staged:')&&owner!==String(r.user?.sub??'')){
    throw new HttpError(403,'Justificatif en cours de dépôt réservé à son auteur');
  }else if(!await allows(r,permissionScope(r,p),agency,concession,owner)){
    throw new HttpError(403,'Ressource documentaire hors périmètre');
  }
  if(doc.is_archived&&!archived)throw new HttpError(404,'Document introuvable');
  if(doc.is_archived&&p==='ged.view'&&!await allows(r,permissionScope(r,'ged.archive'),agency,concession,owner)){
    throw new HttpError(403,'Accès aux archives interdit');
  }
  return {doc,entity};
}
export async function getMutableAccessibleDocument(r:Request,value:string,p:GedPermission,archived=true){const result=await getAccessibleDocument(r,value,p,archived);await assertStockDocumentMutationAllowed(result.doc.entity_type?entityType(result.doc.entity_type):null,result.doc.entity_id);return result}
