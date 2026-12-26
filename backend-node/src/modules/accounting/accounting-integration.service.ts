import type {Request} from 'express';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {pool,query,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {writeAudit} from '../activity/audit-writer.js';
import {cents} from './accounting-entry.service.js';
import {pageMeta,paged,standardPageRequest} from '../../shared/pagination.js';
import {assertCommonAccountingPermission} from './accounting-common-authorization.js';

const eventLabels:Record<string,string>={INVOICE_ISSUED:'Facture client émise',PAYMENT_CONFIRMED:'Encaissement client confirmé',PAYMENT_CANCELLED:'Règlement client annulé',CREDIT_NOTE_ISSUED:'Avoir client émis',PAYMENT_REFUNDED:'Remboursement client',SUPPLIER_INVOICE_VALIDATED:'Facture fournisseur validée',SUPPLIER_CREDIT_VALIDATED:'Avoir fournisseur validé',SUPPLIER_PAYMENT_POSTED:'Règlement fournisseur',PROVIDER_REMUNERATION_VALIDATED:'Prestation validée',PROVIDER_PAYMENT_POSTED:'Règlement prestataire',HR_REMUNERATION_VALIDATED:'Rémunération validée',HR_REMUNERATION_PAYMENT_POSTED:'Rémunération payée',HR_SOCIAL_PAYMENT_POSTED:'Cotisations réglées',BUDGET_DISBURSEMENT_POSTED:'Décaissement budgétaire',TREASURY_MANUAL_POSTED:'Mouvement de trésorerie',OPERATIONAL_TRANSFER_DEPARTED:'Départ de fonds de caisse',OPERATIONAL_TRANSFER_RECEIVED:'Réception de fonds en transit',OPERATIONAL_TRANSFER_CANCELLED:'Restitution de fonds en transit',OPERATIONAL_EXPENSE_POSTED:'Dépense de caisse opérationnelle',OPERATIONAL_RECOVERY_OUT:'Retour de fonds depuis la trésorerie centrale',OPERATIONAL_RECOVERY_IN:'Retour de fonds vers la caisse opérationnelle'};
const scope=(r:Request,alias='e')=>{const p=r.rbac?.permissions.get('accounting.integration.view'),a=String(r.agencyRbac?.activeAgencyId??r.user?.agencyId??'');return{sql:`${alias}.agency_id=?`,params:[a]}};
const message=(e:unknown)=>e instanceof Error?e.message.slice(0,1000):'Erreur comptable non reconnue';
const invoiceComponents=['VEHICLE_HT','VEHICLE_NEW_HT','VEHICLE_USED_HT','PART_HT','ACCESSORY_HT','LABOR_HT','DIAGNOSTIC_HT','DELIVERY_HT','OTHER_HT'] as const;
const signedCents=(value:unknown)=>{const raw=String(value);return raw.startsWith('-')?-cents(raw.slice(1)):cents(raw)};
const moneyCents=(value:bigint)=>`${value/100n}.${String(value%100n).padStart(2,'0')}`;
async function invoiceLineComponents(c:PoolConnection,invoiceId:string,agencyId:string,netExpected:bigint,taxExpected:bigint){
 const [items]=await c.execute<RowDataPacket[]>(`SELECT i.source_type,i.vehicle_id,i.vehicle_nature_snapshot,i.part_id,r.item_type,CAST(ROUND(i.quantity*i.unit_price-i.discount,2) AS CHAR) net_ht,i.tax_amount
   FROM invoice_items i JOIN invoices invoice ON invoice.id=i.invoice_id AND invoice.agency_id=?
   LEFT JOIN repair_order_items r ON r.id=i.repair_order_item_id WHERE i.invoice_id=? ORDER BY i.id`,[agencyId,invoiceId]);
 if(!items.length)throw new HttpError(409,'Ventilation impossible : la facture ne contient aucune ligne source');
 const amounts:Record<string,bigint>=Object.fromEntries(invoiceComponents.map(key=>[key,0n]));let net=0n,tax=0n;
 for(const item of items){
  const source=String(item.source_type??''),nature=String(item.item_type??'');
  if(item.vehicle_id&&!['NEW','USED'].includes(String(item.vehicle_nature_snapshot??'')))throw new HttpError(409,'Nature VN/VO absente de la facture historique : régularisation comptable requise');
  const key=source==='SERVICE_DIAGNOSTIC'||source==='DIAGNOSTIC_DEDUCTION'?'DIAGNOSTIC_HT':source==='DELIVERY_SERVICE'?'DELIVERY_HT':item.vehicle_id?'VEHICLE_HT':nature==='accessory'?'ACCESSORY_HT':nature==='part'||item.part_id?'PART_HT':nature==='labor'||nature==='labor_flat'?'LABOR_HT':'OTHER_HT';
  const value=signedCents(item.net_ht),itemTax=signedCents(item.tax_amount);amounts[key]=(amounts[key]??0n)+value;
  if(item.vehicle_id)amounts[`VEHICLE_${item.vehicle_nature_snapshot}_HT`]=(amounts[`VEHICLE_${item.vehicle_nature_snapshot}_HT`]??0n)+value;
  net+=value;tax+=itemTax;
 }
 if(net!==netExpected||tax!==taxExpected)throw new HttpError(409,'Ventilation impossible : les lignes HT et TVA ne correspondent pas aux montants conservés sur la facture');
 return Object.fromEntries(Object.entries(amounts).map(([key,value])=>[key.toLowerCase(),value]));
}
export async function sourceThirdParty(c:PoolConnection,e:RowDataPacket){
 const source=String(e.source_type),sourceId=String(e.source_id),agencyId=String(e.agency_id);
 let rows:RowDataPacket[],type:'CUSTOMER'|'SUPPLIER'|'OTHER';
 if(source==='INVOICE'||source==='PAYMENT'||source==='CREDIT_NOTE'||source==='PAYMENT_REFUND'){
  type='CUSTOMER';
  const from=source==='INVOICE'?'invoices i':source==='PAYMENT'?'payments p JOIN invoices i ON i.id=p.invoice_id':source==='CREDIT_NOTE'?'credit_notes n JOIN invoices i ON i.id=n.invoice_id':'payment_refunds pr JOIN invoices i ON i.id=pr.invoice_id';
  const sourceAlias=source==='INVOICE'?'i':source==='PAYMENT'?'p':source==='CREDIT_NOTE'?'n':'pr';
  [rows]=await c.execute<RowDataPacket[]>(`SELECT customer.id,COALESCE(NULLIF(customer.company_name,''),TRIM(CONCAT_WS(' ',customer.first_name,customer.last_name))) name FROM ${from} JOIN customers customer ON customer.id=i.customer_id WHERE ${sourceAlias}.id=? AND i.agency_id=?`,[sourceId,agencyId]);
 }else if(source==='SUPPLIER_INVOICE'||source==='SUPPLIER_CREDIT'){
  type='SUPPLIER';
  const from=source==='SUPPLIER_INVOICE'?'supplier_invoices source':'supplier_credit_notes source JOIN supplier_invoices invoice ON invoice.id=source.supplier_invoice_id AND invoice.agency_id=source.agency_id AND invoice.supplier_id=source.supplier_id';
  [rows]=await c.execute<RowDataPacket[]>(`SELECT supplier.id,supplier.name FROM ${from} JOIN suppliers supplier ON supplier.id=source.supplier_id WHERE source.id=? AND source.agency_id=?`,[sourceId,agencyId]);
 }else if(source==='SUPPLIER_DISBURSEMENT'){
  type='SUPPLIER';
  [rows]=await c.execute<RowDataPacket[]>(`SELECT supplier.id,supplier.name FROM budget_expense_disbursements disbursement
    JOIN supplier_invoices invoice ON invoice.budget_expense_id=disbursement.budget_expense_id AND invoice.status='VALIDATED'
    JOIN suppliers supplier ON supplier.id=invoice.supplier_id
    JOIN treasury_accounts account ON account.id=disbursement.treasury_account_id AND account.concession_id=invoice.concession_id AND (account.agency_id=invoice.agency_id OR account.agency_id IS NULL)
    WHERE disbursement.id=? AND invoice.agency_id=?`,[sourceId,agencyId]);
 }else if(source==='PROVIDER_REMUNERATION'||source==='PROVIDER_DISBURSEMENT'){
  type='OTHER';
  const from=source==='PROVIDER_REMUNERATION'
   ?'provider_remunerations remuneration'
   :'budget_expense_disbursements disbursement JOIN provider_remunerations remuneration ON remuneration.budget_expense_id=disbursement.budget_expense_id';
  const alias=source==='PROVIDER_REMUNERATION'?'remuneration':'disbursement';
  [rows]=await c.execute<RowDataPacket[]>(`SELECT profile.id,COALESCE(NULLIF(identity.company_name,''),TRIM(CONCAT_WS(' ',identity.first_name,identity.last_name))) name
   FROM ${from} JOIN provider_profiles profile ON profile.id=remuneration.provider_profile_id
   JOIN personnel_identities identity ON identity.id=profile.personnel_identity_id
   WHERE ${alias}.id=? AND remuneration.agency_id=?`,[sourceId,agencyId]);
 }else return null;
 if(rows.length!==1||!rows[0]?.id||!String(rows[0].name??'').trim())throw new HttpError(409,'Le tiers de l’opération source est introuvable ou ambigu dans cette agence');
 return{type,id:String(rows[0].id),name:String(rows[0].name)};
}


export async function discover(runner:Pick<PoolConnection,'execute'>=pool){
 const statements=[
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'INVOICE',i.id,'INVOICE_ISSUED',CONCAT('INVOICE_ISSUED:',i.id),i.agency_id,i.issue_date,i.currency_code,i.invoice_number,CONCAT('Facture client ',i.invoice_number),JSON_OBJECT('total',i.total,'subtotal',i.subtotal-COALESCE(i.discount_total,0),'tax',i.tax_total,'discount',COALESCE(i.discount_total,0)),i.created_by FROM invoices i WHERE i.status IN('issued','partially_paid','paid','overdue') AND i.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'PAYMENT',p.id,'PAYMENT_CONFIRMED',CONCAT('PAYMENT_CONFIRMED:',p.id),i.agency_id,DATE(p.payment_date),i.currency_code,p.payment_number,CONCAT('Encaissement ',p.payment_number),JSON_OBJECT('amount',p.amount,'treasuryAccountId',tm.account_id),p.received_by FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN treasury_movements tm ON tm.source_type='PAYMENT' AND tm.source_id=CAST(p.id AS CHAR) COLLATE utf8mb4_unicode_ci AND tm.event_type='CONFIRMED' AND tm.status='POSTED' WHERE p.status='confirmed' AND NOT EXISTS(SELECT 1 FROM payment_cancellations pc WHERE pc.payment_id=p.id) AND p.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'CREDIT_NOTE',n.id,'CREDIT_NOTE_ISSUED',CONCAT('CREDIT_NOTE_ISSUED:',n.id),i.agency_id,n.issue_date,i.currency_code,n.credit_note_number,CONCAT('Avoir client ',n.credit_note_number),JSON_OBJECT('amount',n.amount,'total',n.amount),n.created_by FROM credit_notes n JOIN invoices i ON i.id=n.invoice_id WHERE n.status IN('issued','applied') AND n.issue_date>=DATE((SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE))`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'PAYMENT_REFUND',r.id,'PAYMENT_REFUNDED',CONCAT('PAYMENT_REFUNDED:',r.id),i.agency_id,DATE(r.refunded_at),i.currency_code,CONCAT('REM-',r.id),CONCAT('Remboursement client ',r.id),JSON_OBJECT('amount',r.amount,'treasuryAccountId',tm.account_id),r.refunded_by FROM payment_refunds r JOIN invoices i ON i.id=r.invoice_id JOIN treasury_movements tm ON tm.source_type='PAYMENT_REFUND' AND tm.source_id=CAST(r.id AS CHAR) COLLATE utf8mb4_unicode_ci AND tm.event_type='REFUNDED' AND tm.status='POSTED' WHERE r.refunded_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'PAYMENT_CANCELLATION',pc.id,'PAYMENT_CANCELLED',CONCAT('PAYMENT_CANCELLED:',pc.id),i.agency_id,DATE(pc.cancelled_at),i.currency_code,CONCAT('ANN-',p.payment_number),CONCAT('Annulation règlement ',p.payment_number),JSON_OBJECT('amount',p.amount,'treasuryAccountId',tm.account_id,'originalPaymentId',p.id),pc.cancelled_by FROM payment_cancellations pc JOIN payments p ON p.id=pc.payment_id JOIN invoices i ON i.id=pc.invoice_id JOIN treasury_movements tm ON tm.source_type='PAYMENT_CANCELLATION' AND tm.source_id=CAST(pc.id AS CHAR) COLLATE utf8mb4_unicode_ci AND tm.event_type='CANCELLED' AND tm.status='POSTED' WHERE pc.cancelled_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'SUPPLIER_INVOICE',s.id,'SUPPLIER_INVOICE_VALIDATED',CONCAT('SUPPLIER_INVOICE_VALIDATED:',s.id),s.agency_id,s.invoice_date,s.currency_code,s.supplier_reference,CONCAT('Facture fournisseur ',s.supplier_reference),JSON_OBJECT('total',s.total,'subtotal',s.subtotal,'tax',s.tax_total),s.validated_by FROM supplier_invoices s WHERE s.status='VALIDATED' AND s.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'SUPPLIER_CREDIT',n.id,'SUPPLIER_CREDIT_VALIDATED',CONCAT('SUPPLIER_CREDIT_VALIDATED:',n.id),n.agency_id,n.credit_date,s.currency_code,n.reference,CONCAT('Avoir fournisseur ',n.reference),JSON_OBJECT('amount',n.amount,'total',n.amount),n.validated_by FROM supplier_credit_notes n JOIN supplier_invoices s ON s.id=n.supplier_invoice_id WHERE n.status='VALIDATED' AND n.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'SUPPLIER_DISBURSEMENT',d.id,'SUPPLIER_PAYMENT_POSTED',CONCAT('SUPPLIER_PAYMENT_POSTED:',d.id),invoice.agency_id,d.value_date,d.currency_code,COALESCE(d.reference,CONCAT('RF-',d.id)),CONCAT('Règlement fournisseur ',invoice.supplier_reference),JSON_OBJECT('amount',d.amount,'treasuryAccountId',d.treasury_account_id,'supplierInvoiceId',invoice.id,'budgetExpenseId',d.budget_expense_id),d.created_by
   FROM budget_expense_disbursements d JOIN supplier_invoices invoice ON invoice.budget_expense_id=d.budget_expense_id AND invoice.status='VALIDATED'
   JOIN treasury_accounts account ON account.id=d.treasury_account_id AND account.concession_id=invoice.concession_id AND (account.agency_id=invoice.agency_id OR account.agency_id IS NULL)
   JOIN treasury_movements movement ON movement.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND movement.source_id=CAST(d.id AS CHAR) COLLATE utf8mb4_unicode_ci AND movement.event_type='POSTED' AND movement.status='POSTED'
   WHERE movement.reversal_of_id IS NULL AND d.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)
   AND NOT EXISTS(SELECT 1 FROM accounting_integration_events old WHERE old.source_type='BUDGET_DISBURSEMENT' AND old.source_id=d.id)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'HR_REMUNERATION',remuneration.id,'HR_REMUNERATION_VALIDATED',CONCAT('HR_REMUNERATION_VALIDATED:',remuneration.id),remuneration.agency_id,remuneration.period_end,remuneration.currency_code,CONCAT('REM-',remuneration.id),'Rémunération validée',JSON_OBJECT('gross',remuneration.gross_amount,'employer_contribution',remuneration.employer_contribution_amount,'net_payable',remuneration.payable_amount,'social_payable',remuneration.employee_contribution_amount+remuneration.employer_contribution_amount,'leave_deduction',remuneration.leave_deduction_amount),remuneration.validated_by
   FROM hr_remunerations remuneration WHERE remuneration.validation_status='VALIDATED' AND remuneration.agency_id IS NOT NULL AND remuneration.deleted_at IS NULL AND remuneration.validated_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'HR_DISBURSEMENT',disbursement.id,'HR_REMUNERATION_PAYMENT_POSTED',CONCAT('HR_REMUNERATION_PAYMENT_POSTED:',disbursement.id),remuneration.agency_id,disbursement.value_date,disbursement.currency_code,CONCAT('REM-PAY-',disbursement.id),'Règlement de rémunération',JSON_OBJECT('amount',disbursement.amount,'treasuryAccountId',disbursement.treasury_account_id,'remunerationId',remuneration.id),disbursement.created_by
   FROM budget_expense_disbursements disbursement JOIN hr_remunerations remuneration ON remuneration.budget_expense_id=disbursement.budget_expense_id AND remuneration.validation_status='VALIDATED' AND remuneration.agency_id IS NOT NULL AND remuneration.deleted_at IS NULL
   JOIN treasury_accounts account ON account.id=disbursement.treasury_account_id AND account.concession_id=remuneration.concession_id AND (account.agency_id=remuneration.agency_id OR account.agency_id IS NULL)
   JOIN treasury_movements movement ON movement.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND movement.source_id=CAST(disbursement.id AS CHAR) COLLATE utf8mb4_unicode_ci AND movement.event_type='POSTED' AND movement.status='POSTED'
   WHERE disbursement.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)
   AND NOT EXISTS(SELECT 1 FROM accounting_integration_events old WHERE old.source_type='BUDGET_DISBURSEMENT' AND old.source_id=disbursement.id)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'HR_SOCIAL_DISBURSEMENT',disbursement.id,'HR_SOCIAL_PAYMENT_POSTED',CONCAT('HR_SOCIAL_PAYMENT_POSTED:',disbursement.id),remuneration.agency_id,disbursement.value_date,disbursement.currency_code,CONCAT('SOC-PAY-',disbursement.id),'Règlement de cotisations',JSON_OBJECT('amount',disbursement.amount,'treasuryAccountId',disbursement.treasury_account_id,'remunerationId',remuneration.id),disbursement.created_by
   FROM budget_expense_disbursements disbursement JOIN hr_social_obligations obligation ON obligation.budget_expense_id=disbursement.budget_expense_id
   JOIN hr_remunerations remuneration ON remuneration.id=obligation.remuneration_id AND remuneration.validation_status='VALIDATED' AND remuneration.agency_id IS NOT NULL AND remuneration.deleted_at IS NULL
   JOIN treasury_accounts account ON account.id=disbursement.treasury_account_id AND account.concession_id=remuneration.concession_id AND (account.agency_id=remuneration.agency_id OR account.agency_id IS NULL)
   JOIN treasury_movements movement ON movement.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND movement.source_id=CAST(disbursement.id AS CHAR) COLLATE utf8mb4_unicode_ci AND movement.event_type='POSTED' AND movement.status='POSTED'
   WHERE disbursement.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)
   AND NOT EXISTS(SELECT 1 FROM accounting_integration_events old WHERE old.source_type='BUDGET_DISBURSEMENT' AND old.source_id=disbursement.id)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'PROVIDER_REMUNERATION',remuneration.id,'PROVIDER_REMUNERATION_VALIDATED',CONCAT('PROVIDER_REMUNERATION_VALIDATED:',remuneration.id),remuneration.agency_id,DATE(remuneration.validated_at),remuneration.currency,CONCAT('PREM-',remuneration.id),'Prestation validée',JSON_OBJECT('gross',remuneration.gross_amount,'withholding',remuneration.withholding_amount,'net_payable',remuneration.net_amount),remuneration.validated_by
   FROM provider_remunerations remuneration WHERE remuneration.status='VALIDATED' AND remuneration.validated_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)
   AND NOT EXISTS(SELECT 1 FROM budget_expense_disbursements d JOIN accounting_integration_events old ON old.source_type='BUDGET_DISBURSEMENT' AND old.source_id=CAST(d.id AS CHAR) COLLATE utf8mb4_unicode_ci WHERE d.budget_expense_id=remuneration.budget_expense_id)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'PROVIDER_DISBURSEMENT',disbursement.id,'PROVIDER_PAYMENT_POSTED',CONCAT('PROVIDER_PAYMENT_POSTED:',disbursement.id),remuneration.agency_id,disbursement.value_date,disbursement.currency_code,COALESCE(disbursement.reference,CONCAT('PREM-PAY-',disbursement.id)),'Règlement prestataire',JSON_OBJECT('amount',disbursement.amount,'treasuryAccountId',disbursement.treasury_account_id,'remunerationId',remuneration.id),disbursement.created_by
   FROM provider_remuneration_payment_snapshots snapshot JOIN budget_expense_disbursements disbursement ON disbursement.id=snapshot.budget_expense_disbursement_id
   JOIN provider_remunerations remuneration ON remuneration.id=snapshot.provider_remuneration_id AND remuneration.budget_expense_id=disbursement.budget_expense_id AND remuneration.status='VALIDATED'
   JOIN treasury_accounts account ON account.id=disbursement.treasury_account_id AND account.concession_id=remuneration.concession_id AND (account.agency_id=remuneration.agency_id OR account.agency_id IS NULL)
   JOIN treasury_movements movement ON movement.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND movement.source_id=CAST(disbursement.id AS CHAR) COLLATE utf8mb4_unicode_ci AND movement.event_type='POSTED' AND movement.status='POSTED'
   WHERE movement.reversal_of_id IS NULL AND disbursement.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)
   AND NOT EXISTS(SELECT 1 FROM accounting_integration_events old WHERE old.source_type='BUDGET_DISBURSEMENT' AND old.source_id=disbursement.id)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'BUDGET_DISBURSEMENT',d.id,'BUDGET_DISBURSEMENT_POSTED',CONCAT('BUDGET_DISBURSEMENT_POSTED:',d.id),a.agency_id,d.value_date,d.currency_code,COALESCE(d.reference,CONCAT('DEC-',d.id)),d.description,JSON_OBJECT('amount',d.amount,'treasuryAccountId',d.treasury_account_id),d.created_by FROM budget_expense_disbursements d JOIN treasury_accounts a ON a.id=d.treasury_account_id JOIN treasury_movements m ON m.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND m.source_id=CAST(d.id AS CHAR) COLLATE utf8mb4_unicode_ci AND m.event_type='POSTED' WHERE m.reversal_of_id IS NULL AND a.agency_id IS NOT NULL AND d.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE) AND NOT EXISTS(SELECT 1 FROM supplier_invoices invoice WHERE invoice.budget_expense_id=d.budget_expense_id) AND NOT EXISTS(SELECT 1 FROM hr_remunerations remuneration WHERE remuneration.budget_expense_id=d.budget_expense_id) AND NOT EXISTS(SELECT 1 FROM hr_social_obligations obligation WHERE obligation.budget_expense_id=d.budget_expense_id) AND NOT EXISTS(SELECT 1 FROM provider_remunerations remuneration WHERE remuneration.budget_expense_id=d.budget_expense_id)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'OPERATIONAL_TRANSFER',m.id,CONCAT('OPERATIONAL_TRANSFER_',m.event_type),CONCAT('OPERATIONAL_TRANSFER:',m.id),otp.agency_id,m.value_date,m.currency_code,COALESCE(m.reference,CONCAT('TR-',otp.id)),m.description,JSON_OBJECT('amount',m.amount,'treasuryAccountId',m.account_id,'transferId',otp.transfer_id,'domain',otp.domain),m.created_by
   FROM treasury_movements m JOIN operational_transfer_postings otp ON m.id IN(otp.departure_movement_id,otp.receipt_movement_id,otp.return_movement_id)
   WHERE m.source_type='OPERATIONAL_TRANSFER' AND m.status='POSTED' AND m.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'OPERATIONAL_EXPENSE',e.id,'OPERATIONAL_EXPENSE_POSTED',CONCAT('OPERATIONAL_EXPENSE:',e.id),e.agency_id,DATE(e.created_at),m.currency_code,e.reference,CONCAT('Dépense ',e.reference),JSON_OBJECT('amount',e.amount,'treasuryAccountId',e.treasury_account_id,'domain',e.domain),e.created_by
   FROM operational_expenses e JOIN treasury_movements m ON m.id=e.treasury_movement_id
   WHERE m.status='POSTED' AND e.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'OPERATIONAL_RECOVERY',m.id,CONCAT('OPERATIONAL_RECOVERY_',m.direction),CONCAT('OPERATIONAL_RECOVERY:',m.id),r.agency_id,m.value_date,m.currency_code,COALESCE(m.reference,CONCAT('RET-',m.id)),CONCAT('Retour de fonds ',m.id),JSON_OBJECT('amount',m.amount,'treasuryAccountId',m.account_id,'domain',r.domain),m.created_by
   FROM treasury_movements m JOIN treasury_transfers t ON t.id=m.transfer_id
   JOIN (SELECT st.agency_id,'SAV' domain,sr.treasury_transfer_id FROM sav_transit_recoveries sr JOIN sav_transit_transfers st ON st.id=sr.transfer_id
         UNION ALL SELECT pt.agency_id,'PARTS' domain,pr.treasury_transfer_id FROM parts_transit_recoveries pr JOIN parts_transit_transfers pt ON pt.id=pr.transfer_id) r ON r.treasury_transfer_id=t.id
   WHERE m.status='POSTED' AND m.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE)`,
  `INSERT IGNORE INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by)
   SELECT 'TREASURY_MOVEMENT',m.id,'TREASURY_MANUAL_POSTED',CONCAT('TREASURY_MANUAL_POSTED:',m.id),a.agency_id,m.value_date,m.currency_code,COALESCE(m.reference,CONCAT('MVT-',m.id)),m.description,JSON_OBJECT('amount',m.amount,'treasuryAccountId',m.account_id,'direction',m.direction),m.created_by FROM treasury_movements m JOIN treasury_accounts a ON a.id=m.account_id WHERE m.status='POSTED' AND m.transfer_id IS NULL AND m.reversal_of_id IS NULL AND a.agency_id IS NOT NULL AND m.created_at>=(SELECT started_at FROM accounting_automation_control WHERE id=1 AND enabled=TRUE) AND m.source_type NOT IN('PAYMENT','PAYMENT_REFUND','PAYMENT_CANCELLATION','BUDGET_EXPENSE_DISBURSEMENT','OPERATIONAL_TRANSFER','OPERATIONAL_EXPENSE')`
 ];
 let discovered=0;for(const sql of statements){const[result]=await runner.execute<any>(sql);discovered+=Number(result.affectedRows??0)}return discovered;
}

async function accountFor(c:PoolConnection,line:RowDataPacket,payload:any,date:string,agencyId:string){if(line.account_source==='FIXED')return String(line.account_id);if(line.account_source==='OPERATIONAL_TRANSIT'){const domain=String(payload.domain??'');if(!['SAV','PARTS'].includes(domain))throw new HttpError(409,'Le service du fonds en transit est absent de l’événement');const [transit]=await c.execute<RowDataPacket[]>(`SELECT accounting_account_id FROM accounting_operational_transit_mappings WHERE agency_id=? AND domain=? AND is_active=TRUE AND effective_from<=? AND(effective_to IS NULL OR effective_to>=?) ORDER BY effective_from DESC LIMIT 1 FOR UPDATE`,[agencyId,domain,date,date]);if(!transit[0])throw new HttpError(409,'Aucune liaison comptable de transit active pour ce service et cette date');return String(transit[0].accounting_account_id)}const treasury=String(payload.treasuryAccountId??'');const[rows]=await c.execute<RowDataPacket[]>(`SELECT m.accounting_account_id FROM accounting_treasury_mappings m JOIN treasury_accounts t ON t.id=m.treasury_account_id JOIN agencies active_agency ON active_agency.id=? AND active_agency.concession_id=t.concession_id WHERE m.treasury_account_id=? AND(m.agency_id=? OR m.agency_id IS NULL) AND(t.agency_id=? OR t.agency_id IS NULL) AND m.is_active=TRUE AND m.effective_from<=? AND(m.effective_to IS NULL OR m.effective_to>=?) ORDER BY (m.agency_id IS NOT NULL) DESC,m.effective_from DESC LIMIT 1 FOR UPDATE`,[agencyId,treasury,agencyId,agencyId,date,date]);if(!rows[0])throw new HttpError(409,'Aucune liaison comptable active pour le compte de trésorerie dans cette agence');return String(rows[0].accounting_account_id)}

async function processPaymentCancellation(c:PoolConnection,e:RowDataPacket,eventId:string,attempt:number,actorId?:string){
 const payload=typeof e.payload==='string'?JSON.parse(e.payload):e.payload,originalPaymentId=String(payload?.originalPaymentId??'');
 if(!originalPaymentId)throw new HttpError(409,"L'encaissement d'origine est absent de l'événement d'annulation");
 const[originalEvents]=await c.execute<RowDataPacket[]>("SELECT * FROM accounting_integration_events WHERE source_key=? FOR UPDATE",[`PAYMENT_CONFIRMED:${originalPaymentId}`]),originalEvent=originalEvents[0];
 if(!originalEvent||originalEvent.status!=='POSTED'||!originalEvent.accounting_entry_id){
  if(originalEvent){await c.execute("UPDATE accounting_integration_events SET status='IGNORED',processed_at=NOW(),next_attempt_at=NULL,last_error=? WHERE id=?",["Encaissement annulé avant comptabilisation",originalEvent.id])}
  await c.execute("UPDATE accounting_integration_events SET status='POSTED',accounting_entry_id=NULL,processed_at=NOW(),last_error=NULL WHERE id=?",[eventId]);
  await c.execute("INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,actor_id) VALUES(?,?,'POSTED',?,?)",[eventId,attempt,"Aucune contrepassation requise : encaissement non comptabilisé",actorId??null]);
  return{id:eventId,status:'POSTED',entryId:null,duplicate:false,noAccountingEntry:true};
 }
 const[entries]=await c.execute<RowDataPacket[]>("SELECT ae.*,j.code journal_code FROM accounting_entries ae JOIN accounting_journals j ON j.id=ae.journal_id WHERE ae.id=? FOR UPDATE",[originalEvent.accounting_entry_id]),original=entries[0];
 if(!original)throw new HttpError(409,"L'écriture comptable d'encaissement est introuvable");
 const[existing]=await c.execute<RowDataPacket[]>('SELECT id,entry_number FROM accounting_entries WHERE reversal_of_id=? FOR UPDATE',[original.id]);
 if(existing[0]){const entryId=String(existing[0].id);await c.execute("UPDATE accounting_integration_events SET status='POSTED',accounting_entry_id=?,processed_at=NOW(),last_error=NULL WHERE id=?",[entryId,eventId]);await c.execute("INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,accounting_entry_id,actor_id) VALUES(?,?,'DUPLICATE',?,?,?)",[eventId,attempt,'Contrepassation existante retrouvée',entryId,actorId??null]);return{id:eventId,status:'POSTED',entryId,entryNumber:existing[0].entry_number,duplicate:true}}
 if(original.status!=='POSTED')throw new HttpError(409,"L'écriture comptable d'encaissement n'est plus contrepassable");
 const[periods]=await c.execute<RowDataPacket[]>("SELECT p.*,y.code year_code FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE ? BETWEEN p.start_date AND p.end_date AND p.status='OPEN' AND y.status='OPEN' ORDER BY p.start_date LIMIT 1 FOR UPDATE",[e.event_date]),period=periods[0];
 if(!period)throw new HttpError(409,"Aucune période comptable ouverte ne couvre la date d'annulation");
 const creator=String(actorId??e.created_by??'');if(!creator)throw new HttpError(409,"Aucun acteur ne peut être associé à la contrepassation");
 await c.execute(`UPDATE accounting_match_batches m JOIN accounting_entry_lines l ON l.id=m.debit_line_id OR l.id=m.credit_line_id
  SET m.undone_by=?,m.undone_at=NOW(),m.undo_reason=? WHERE l.entry_id=? AND m.undone_at IS NULL`,[creator,`Annulation du règlement : ${e.reference}`,original.id]);
 const[result]=await c.execute<any>("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,draft_reference,label,accounting_date,currency_code,status,external_reference,source_type,source_id,source_key,third_party_type,third_party_id,third_party_name,reversal_of_id,reversal_reason,created_by,validated_by,posted_by,validated_at,posted_at) VALUES(?,?,?,?,?,?,?,?,'POSTED',?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())",[original.journal_id,period.fiscal_year_id,period.id,e.agency_id,e.reference,e.label,e.event_date,e.currency_code,e.reference,e.source_type,e.source_id,e.source_key,original.third_party_type,original.third_party_id,original.third_party_name,original.id,e.label,creator,creator,creator]),entryId=String(result.insertId);
 await c.execute("INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit,currency_code,due_date,third_party_type,third_party_id,third_party_name) SELECT ?,line_order,account_id,agency_id,CONCAT('Contrepassation — ',label),credit,debit,currency_code,due_date,third_party_type,third_party_id,third_party_name FROM accounting_entry_lines WHERE entry_id=?",[entryId,original.id]);
 await c.execute('INSERT INTO accounting_sequences(journal_id,fiscal_year_id,last_number) VALUES(?,?,0) ON DUPLICATE KEY UPDATE last_number=last_number',[original.journal_id,period.fiscal_year_id]);const[seq]=await c.execute<RowDataPacket[]>('SELECT last_number FROM accounting_sequences WHERE journal_id=? AND fiscal_year_id=? FOR UPDATE',[original.journal_id,period.fiscal_year_id]),next=Number(seq[0]!.last_number)+1,number=`${original.journal_code}-${period.year_code}-${String(next).padStart(6,'0')}`;await c.execute('UPDATE accounting_sequences SET last_number=? WHERE journal_id=? AND fiscal_year_id=?',[next,original.journal_id,period.fiscal_year_id]);await c.execute('UPDATE accounting_entries SET entry_number=? WHERE id=?',[number,entryId]);
 await c.execute("UPDATE accounting_entries SET status='REVERSED',reversed_by_id=?,reversal_reason=?,version=version+1 WHERE id=?",[entryId,e.label,original.id]);
 await c.execute("UPDATE accounting_integration_events SET status='POSTED',accounting_entry_id=?,processed_at=NOW(),last_error=NULL WHERE id=?",[entryId,eventId]);await c.execute("INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,accounting_entry_id,actor_id) VALUES(?,?,'POSTED',?,?,?)",[eventId,attempt,`Contrepassation ${number} comptabilisée`,entryId,actorId??null]);
 await c.execute("INSERT INTO audit_logs(user_id,agency_id,concession_id,context_mode,module,entity_type,entity_id,action,new_values) SELECT ?,a.id,a.concession_id,'EXPLICIT','accounting','accounting_integration_event',?,'REVERSE',JSON_OBJECT('entryId',?,'reversalOfId',?,'sourceKey',?) FROM agencies a WHERE a.id=?",[creator,eventId,entryId,original.id,e.source_key,e.agency_id]);return{id:eventId,status:'POSTED',entryId,entryNumber:number,duplicate:false};
}

export async function processEvent(eventId:string,actorId?:string){return transactionWithDeadlockRetry(async c=>{
 const[events]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_integration_events WHERE id=? FOR UPDATE',[eventId]),e=events[0];if(!e)throw new HttpError(404,'Événement comptable introuvable');if(e.status==='POSTED')return{id:eventId,status:'POSTED',entryId:String(e.accounting_entry_id),duplicate:true};
 const attempt=Number(e.attempts)+1;await c.execute("UPDATE accounting_integration_events SET status='PROCESSING',attempts=? WHERE id=?",[attempt,eventId]);
 try{
  if(e.source_type==='TREASURY_MOVEMENT'){
    const[movements]=await c.execute<RowDataPacket[]>('SELECT reversal_of_id FROM treasury_movements WHERE id=? FOR UPDATE',[e.source_id]);
    const originalId=movements[0]?.reversal_of_id;
    if(originalId){
      const[originalEntry]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_entries WHERE source_type='TREASURY_MOVEMENT' AND source_id=? AND agency_id=? AND status='POSTED' AND reversed_by_id IS NULL LIMIT 1 FOR UPDATE",[originalId,e.agency_id]);
      if(!originalEntry[0]){
        const reason='Contrepassation financière sans écriture originale à inverser : couple neutralisé';
        await c.execute("UPDATE accounting_integration_events SET status='IGNORED',processed_at=NOW(),next_attempt_at=NULL,last_error=? WHERE id=?",[reason,eventId]);
        await c.execute("INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,actor_id) VALUES(?,?,'IGNORED',?,?)",[eventId,attempt,reason,actorId??null]);
        return{id:eventId,status:'IGNORED',duplicate:false};
      }
    }
    const[reversed]=await c.execute<RowDataPacket[]>('SELECT id FROM treasury_movements WHERE reversal_of_id=? LIMIT 1 FOR UPDATE',[e.source_id]);
    if(reversed[0]){
      await c.execute("UPDATE accounting_integration_events SET status='IGNORED',processed_at=NOW(),next_attempt_at=NULL,last_error=? WHERE id=?",['Mouvement déjà contrepassé avant sa comptabilisation : traiter le couple original et inverse ensemble',eventId]);
      await c.execute("INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,actor_id) VALUES(?,?,'IGNORED',?,?)",[eventId,attempt,'Mouvement déjà contrepassé avant sa comptabilisation',actorId??null]);
      return{id:eventId,status:'IGNORED',duplicate:false};
    }
  }
  if(e.event_type==='PAYMENT_CANCELLED')return await processPaymentCancellation(c,e,eventId,attempt,actorId);
  if(String(e.currency_code)!=='XAF')throw new HttpError(409,'La comptabilisation automatique en devise étrangère exige un taux validé');
  const eventPayload=typeof e.payload==='string'?JSON.parse(e.payload):e.payload;
  if(e.event_type==='INVOICE_ISSUED'){
    const[typed]=await c.execute<RowDataPacket[]>('SELECT invoice_type FROM invoices WHERE id=? AND agency_id=?',[e.source_id,e.agency_id]);
    if(!typed[0])throw new HttpError(409,'La facture source est introuvable dans cette agence');
    eventPayload.invoiceType=typed[0].invoice_type;
    const[natures]=await c.execute<RowDataPacket[]>(`SELECT COUNT(*) total,
      SUM(vehicle_nature_snapshot='NEW') new_count,SUM(vehicle_nature_snapshot='USED') used_count
      FROM invoice_items WHERE invoice_id=? AND vehicle_id IS NOT NULL`,[e.source_id]);
    if(Number(natures[0]?.total)>Number(natures[0]?.new_count??0)+Number(natures[0]?.used_count??0))
      throw new HttpError(409,'Nature VN/VO absente de la facture historique : régularisation comptable requise');
    eventPayload.vehicleNature=Number(natures[0]?.new_count)>0&&Number(natures[0]?.used_count)>0?'MIXED':Number(natures[0]?.new_count)>0?'NEW':Number(natures[0]?.used_count)>0?'USED':null;
    const[delivery]=await c.execute<RowDataPacket[]>(`SELECT item.id FROM invoice_items item JOIN invoices invoice ON invoice.id=item.invoice_id AND invoice.agency_id=?
      WHERE item.invoice_id=? AND item.source_type='DELIVERY_SERVICE' LIMIT 1`,[e.agency_id,e.source_id]);
    eventPayload.invoiceOrigin=delivery[0]?'DELIVERY_COMPLEMENT':'STANDARD';
  }
  if(e.event_type==='SUPPLIER_INVOICE_VALIDATED'||e.event_type==='SUPPLIER_CREDIT_VALIDATED'){
    const from=e.event_type==='SUPPLIER_INVOICE_VALIDATED'?'supplier_invoices invoice':'supplier_credit_notes note JOIN supplier_invoices invoice ON invoice.id=note.supplier_invoice_id AND invoice.agency_id=note.agency_id';
    const source=e.event_type==='SUPPLIER_INVOICE_VALIDATED'?'invoice':'note';
    const[kinds]=await c.execute<RowDataPacket[]>(`SELECT invoice.invoice_kind FROM ${from} WHERE ${source}.id=? AND invoice.agency_id=?`,[e.source_id,e.agency_id]);
    if(!kinds[0])throw new HttpError(409,'Facture fournisseur source introuvable dans cette agence');
    eventPayload.supplierKind=kinds[0].invoice_kind;
  }
  if(e.event_type==='HR_REMUNERATION_VALIDATED'){
    const[remunerations]=await c.execute<RowDataPacket[]>(`SELECT gross_amount,employer_contribution_amount,employee_contribution_amount,payable_amount,leave_deduction_amount
      FROM hr_remunerations WHERE id=? AND agency_id=? AND validation_status='VALIDATED' AND deleted_at IS NULL`,[e.source_id,e.agency_id]);
    const remuneration=remunerations[0];if(!remuneration)throw new HttpError(409,'Rémunération définitive introuvable dans cette agence');
    const gross=cents(remuneration.gross_amount),employer=cents(remuneration.employer_contribution_amount),employee=cents(remuneration.employee_contribution_amount),net=cents(remuneration.payable_amount),leave=cents(remuneration.leave_deduction_amount),social=employee+employer;
    if(gross+employer!==net+social+leave)throw new HttpError(409,'Montants de rémunération définitive incohérents : régularisation requise');
    Object.assign(eventPayload,{gross:moneyCents(gross),employer_contribution:moneyCents(employer),net_payable:moneyCents(net),social_payable:moneyCents(social),leave_deduction:moneyCents(leave)});
  }
  if(e.event_type==='HR_REMUNERATION_PAYMENT_POSTED'||e.event_type==='HR_SOCIAL_PAYMENT_POSTED'){
    const remunerationId=String(eventPayload.remunerationId??'');
    const[recognition]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_entries WHERE source_key=? AND agency_id=? AND status='POSTED' AND reversed_by_id IS NULL",[`HR_REMUNERATION_VALIDATED:${remunerationId}`,e.agency_id]);
    if(!recognition[0])throw new HttpError(409,'Dette salariale ou sociale non constatée : régularisation requise avant apurement');
  }
  if(e.event_type==='PROVIDER_REMUNERATION_VALIDATED'){
    const[remunerations]=await c.execute<RowDataPacket[]>("SELECT gross_amount,withholding_amount,net_amount FROM provider_remunerations WHERE id=? AND agency_id=? AND status='VALIDATED'",[e.source_id,e.agency_id]);
    const remuneration=remunerations[0];if(!remuneration)throw new HttpError(409,'Prestation validée introuvable dans cette agence');
    const gross=cents(remuneration.gross_amount),withholding=cents(remuneration.withholding_amount),net=cents(remuneration.net_amount);
    if(gross!==withholding+net)throw new HttpError(409,'Dette prestataire incohérente : régularisation requise');
    Object.assign(eventPayload,{gross:moneyCents(gross),withholding:moneyCents(withholding),net_payable:moneyCents(net)});
  }
  if(e.event_type==='PROVIDER_PAYMENT_POSTED'){
    const remunerationId=String(eventPayload.remunerationId??'');
    const[recognition]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_entries WHERE source_key=? AND agency_id=? AND status='POSTED' AND reversed_by_id IS NULL",[`PROVIDER_REMUNERATION_VALIDATED:${remunerationId}`,e.agency_id]);
    if(!recognition[0])throw new HttpError(409,'Dette prestataire non constatée : régularisation requise avant apurement');
  }
  const currentDate=new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Brazzaville'});
  const[eligible]=await c.execute<RowDataPacket[]>(`SELECT s.*,j.code journal_code FROM accounting_schemes s JOIN accounting_journals j ON j.id=s.journal_id AND j.is_active=TRUE WHERE s.event_type=? AND s.status='ACTIVE' AND s.effective_from<=? AND(s.effective_to IS NULL OR s.effective_to>=?) AND(s.activation_date IS NULL OR (s.activation_date<=? AND s.activation_date<=?)) AND(s.agency_id=? OR s.agency_id IS NULL) ORDER BY (s.agency_id IS NOT NULL) DESC,s.effective_from DESC,s.version DESC FOR UPDATE`,[e.event_type,e.event_date,e.event_date,e.event_date,currentDate,e.agency_id]);
  const schemes=eligible.filter(s=>(s.condition_domain==null||s.condition_domain===eventPayload.domain)&&(s.condition_direction==null||s.condition_direction===eventPayload.direction)&&(s.condition_invoice_type==null||s.condition_invoice_type===eventPayload.invoiceType)&&(s.condition_vehicle_nature==null||s.condition_vehicle_nature===eventPayload.vehicleNature)&&(s.condition_invoice_origin==null||s.condition_invoice_origin===eventPayload.invoiceOrigin)&&(s.condition_supplier_kind==null||s.condition_supplier_kind===eventPayload.supplierKind));const scheme=schemes[0],competitor=schemes[1];if(!scheme)throw new HttpError(409,'Aucun schéma comptable actif ne couvre cet événement et ses conditions');if(competitor&&String(scheme.agency_id??'')===String(competitor.agency_id??''))throw new HttpError(409,'Plusieurs schémas comptables concurrents couvrent cet événement');
  const[definitions]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_scheme_lines WHERE scheme_id=? ORDER BY line_order FOR UPDATE',[scheme.id]);if(definitions.length<2)throw new HttpError(409,'Le schéma comptable doit comporter au moins deux lignes');
  const payload=eventPayload,lines=[] as any[];let debit=0n,credit=0n;
  if(e.event_type==='INVOICE_ISSUED'){
   const[invoices]=await c.execute<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total FROM invoices WHERE id=? AND agency_id=?',[e.source_id,e.agency_id]);
   if(!invoices[0])throw new HttpError(409,'La facture source est introuvable dans cette agence');
   const invoice=invoices[0],net=cents(invoice.subtotal)-cents(invoice.discount_total??0);
   if(net<0n)throw new HttpError(409,'La remise dépasse le montant hors taxe de la facture');
   payload.subtotal=`${net/100n}.${String(net%100n).padStart(2,'0')}`;
   payload.total=invoice.total;payload.tax=invoice.tax_total;
   if(definitions.some(line=>invoiceComponents.includes(String(line.amount_component) as typeof invoiceComponents[number])))Object.assign(payload,await invoiceLineComponents(c,String(e.source_id),String(e.agency_id),net,cents(invoice.tax_total)));
  }
  if(e.event_type==='CREDIT_NOTE_ISSUED'){
   const[notes]=await c.execute<RowDataPacket[]>('SELECT note.amount FROM credit_notes note JOIN invoices invoice ON invoice.id=note.invoice_id AND invoice.agency_id=? WHERE note.id=?',[e.agency_id,e.source_id]);
   if(!notes[0])throw new HttpError(409,'Avoir client source introuvable dans cette agence');
   const[allocations]=await c.execute<RowDataPacket[]>('SELECT net_ht,tax_amount,total_amount,economic_nature FROM customer_credit_allocations WHERE credit_note_id=? ORDER BY invoice_item_id',[e.source_id]);
   if(!allocations.length||allocations.some(row=>row.economic_nature==='UNKNOWN'))throw new HttpError(409,'Ventilation de l’avoir d’origine absente ou nature économique inconnue : régularisation requise');
   const amounts:Record<string,bigint>=Object.fromEntries(invoiceComponents.map(key=>[key,0n]));let net=0n,tax=0n,total=0n;
   for(const row of allocations){const itemNet=cents(row.net_ht),itemTax=cents(row.tax_amount);net+=itemNet;tax+=itemTax;total+=cents(row.total_amount);const nature=String(row.economic_nature);const key=`${nature}_HT`;amounts[key]=(amounts[key]??0n)+itemNet;if(nature.startsWith('VEHICLE_'))amounts.VEHICLE_HT=(amounts.VEHICLE_HT??0n)+itemNet}
   if(total!==cents(notes[0].amount)||total!==net+tax)throw new HttpError(409,'Ventilation de l’avoir incohérente avec son montant conservé');
   payload.amount=moneyCents(total);payload.total=moneyCents(total);payload.subtotal=moneyCents(net);payload.tax=moneyCents(tax);Object.assign(payload,Object.fromEntries(Object.entries(amounts).map(([key,value])=>[key.toLowerCase(),value])));
  }
  if(e.event_type==='SUPPLIER_CREDIT_VALIDATED'){
   const[notes]=await c.execute<RowDataPacket[]>('SELECT amount FROM supplier_credit_notes WHERE id=? AND agency_id=?',[e.source_id,e.agency_id]);
   if(!notes[0])throw new HttpError(409,'Avoir fournisseur source introuvable dans cette agence');
   const[allocations]=await c.execute<RowDataPacket[]>('SELECT net_ht,tax_amount,total_amount,invoice_kind FROM supplier_credit_allocations WHERE credit_note_id=? ORDER BY supplier_invoice_line_id',[e.source_id]);
   if(!allocations.length)throw new HttpError(409,'Ventilation de l’avoir fournisseur absente : régularisation requise');
   let net=0n,tax=0n,total=0n;for(const row of allocations){net+=cents(row.net_ht);tax+=cents(row.tax_amount);total+=cents(row.total_amount)}
   if(total!==cents(notes[0].amount)||total!==net+tax)throw new HttpError(409,'Ventilation de l’avoir fournisseur incohérente avec son montant conservé');
   payload.amount=moneyCents(total);payload.total=moneyCents(total);payload.subtotal=moneyCents(net);payload.tax=moneyCents(tax);payload.supplierKind=allocations[0]!.invoice_kind;
  }
  for(const d of definitions){const raw=payload[String(d.amount_component).toLowerCase()];if(raw==null)throw new HttpError(409,`Le montant ${d.amount_component} est absent de l’événement`);const category=invoiceComponents.includes(String(d.amount_component) as typeof invoiceComponents[number]),signed=category?typeof raw==='bigint'?raw:signedCents(raw):cents(raw),value=signed<0n?-signed:signed;if(value===0n)continue;const accountId=await accountFor(c,d,payload,e.event_date,String(e.agency_id)),side=signed<0n?(d.side==='DEBIT'?'CREDIT':'DEBIT'):d.side;if(side==='DEBIT')debit+=value;else credit+=value;lines.push({...d,side,accountId,value:moneyCents(value)})}
  if(lines.length<2||debit!==credit||debit===0n)throw new HttpError(409,'Le schéma produit une écriture déséquilibrée ou vide');
  const[periods]=await c.execute<RowDataPacket[]>(`SELECT p.*,y.code year_code FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE ? BETWEEN p.start_date AND p.end_date AND p.status='OPEN' AND y.status='OPEN' ORDER BY p.start_date LIMIT 1 FOR UPDATE`,[e.event_date]),period=periods[0];if(!period)throw new HttpError(409,'Aucune période comptable ouverte ne couvre la date de l’événement');
  const ids=[...new Set(lines.map(x=>x.accountId))],[accounts]=await c.query<RowDataPacket[]>(`SELECT id,is_active,is_postable FROM accounting_accounts WHERE id IN(${ids.map(()=>'?').join(',')}) FOR UPDATE`,ids);if(accounts.length!==ids.length||accounts.some(x=>!x.is_active||!x.is_postable))throw new HttpError(409,'Le schéma utilise un compte inactif ou non imputable');
  const creator=String(actorId??e.created_by??'');if(!creator)throw new HttpError(409,'Aucun acteur ne peut être associé à l’écriture automatique');
  const thirdParty=await sourceThirdParty(c,e);
  let entryId:string;try{const[result]=await c.execute<any>("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,draft_reference,label,accounting_date,currency_code,status,external_reference,source_type,source_id,source_key,third_party_type,third_party_id,third_party_name,created_by,validated_by,posted_by,validated_at,posted_at) VALUES(?,?,?,?,?,?,?,?,'POSTED',?,?,?,?,?,?,?,?,?,?,NOW(),NOW())",[scheme.journal_id,period.fiscal_year_id,period.id,e.agency_id,e.reference,e.label,e.event_date,e.currency_code,e.reference,e.source_type,e.source_id,e.source_key,thirdParty?.type??null,thirdParty?.id??null,thirdParty?.name??null,creator,creator,creator]);entryId=String(result.insertId)}catch(error:any){if(error?.code!=='ER_DUP_ENTRY')throw error;const[existing]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_entries WHERE source_key=?',[e.source_key]);if(!existing[0])throw error;entryId=String(existing[0].id);await c.execute("UPDATE accounting_integration_events SET status='POSTED',accounting_entry_id=?,processed_at=NOW(),last_error=NULL WHERE id=?",[entryId,eventId]);await c.execute("INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,accounting_entry_id,actor_id) VALUES(?,?,'DUPLICATE','Écriture existante retrouvée',?,?)",[eventId,attempt,entryId,actorId??null]);return{id:eventId,status:'POSTED',entryId,duplicate:true}}
  for(let i=0;i<lines.length;i++){const x=lines[i];await c.execute("INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit,currency_code) VALUES(?,?,?,?,?,?,?,?)",[entryId,i+1,x.accountId,e.agency_id,x.label,x.side==='DEBIT'?x.value:'0.00',x.side==='CREDIT'?x.value:'0.00',e.currency_code])}
  await c.execute('INSERT INTO accounting_sequences(journal_id,fiscal_year_id,last_number) VALUES(?,?,0) ON DUPLICATE KEY UPDATE last_number=last_number',[scheme.journal_id,period.fiscal_year_id]);const[seq]=await c.execute<RowDataPacket[]>('SELECT last_number FROM accounting_sequences WHERE journal_id=? AND fiscal_year_id=? FOR UPDATE',[scheme.journal_id,period.fiscal_year_id]),next=Number(seq[0]!.last_number)+1,number=`${scheme.journal_code}-${period.year_code}-${String(next).padStart(6,'0')}`;await c.execute('UPDATE accounting_sequences SET last_number=? WHERE journal_id=? AND fiscal_year_id=?',[next,scheme.journal_id,period.fiscal_year_id]);await c.execute('UPDATE accounting_entries SET entry_number=? WHERE id=?',[number,entryId]);
  await c.execute("UPDATE accounting_integration_events SET status='POSTED',accounting_entry_id=?,processed_at=NOW(),last_error=NULL WHERE id=?",[entryId,eventId]);await c.execute("INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,accounting_entry_id,actor_id) VALUES(?,?,'POSTED',?,?,?)",[eventId,attempt,`Écriture ${number} comptabilisée`,entryId,actorId??null]);await c.execute("INSERT INTO audit_logs(user_id,agency_id,concession_id,context_mode,module,entity_type,entity_id,action,new_values) SELECT ?,a.id,a.concession_id,'EXPLICIT','accounting','accounting_integration_event',?,'POST',JSON_OBJECT('entryId',?,'sourceKey',?) FROM agencies a WHERE a.id=?",[creator,eventId,entryId,e.source_key,e.agency_id]);return{id:eventId,status:'POSTED',entryId,entryNumber:number,duplicate:false};
 }catch(error){const text=message(error),regularize=/schéma|liaison|compte|période|montant|acteur|tiers|nature VN\/VO|ventilation/i.test(text),status=regularize?'REGULARIZE':'FAILED';await c.execute('UPDATE accounting_integration_events SET status=?,last_error=?,next_attempt_at=NULL WHERE id=?',[status,text,eventId]);await c.execute('INSERT INTO accounting_integration_attempts(event_id,attempt_number,status,message,actor_id) VALUES(?,?,?,?,?)',[eventId,attempt,status,text,actorId??null]);return{id:eventId,status,error:text}}
 })}

export async function processPending(limit=20){await discover();const rows=await query<RowDataPacket[]>("SELECT id FROM accounting_integration_events WHERE status='PENDING' OR(status='FAILED' AND next_attempt_at<=NOW()) ORDER BY id LIMIT ?",[limit]);for(const row of rows)await processEvent(String(row.id));return rows.length}
export async function listEvents(r:Request){const s=scope(r),requested=standardPageRequest(r.query as Record<string,unknown>),where=[s.sql],params:any[]=[...s.params];if(r.query.status){where.push('e.status=?');params.push(String(r.query.status))}if(r.query.eventType){where.push('e.event_type=?');params.push(String(r.query.eventType))}if(r.query.search){where.push('(e.reference LIKE ? OR e.label LIKE ? OR e.source_key LIKE ?)');params.push(...Array(3).fill(`%${String(r.query.search).slice(0,100)}%`))}const from=`FROM accounting_integration_events e JOIN agencies a ON a.id=e.agency_id WHERE ${where.join(' AND ')}`,[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,params),meta=pageMeta(count?.total,requested),items=await query<RowDataPacket[]>(`SELECT e.id,e.source_type sourceType,e.source_id sourceId,e.event_type eventType,e.reference,e.label,e.event_date eventDate,e.status,e.attempts,e.last_error lastError,e.accounting_entry_id entryId,e.updated_at updatedAt,a.name agencyName ${from} ORDER BY e.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);return paged(items,count?.total,meta)}
export async function retry(r:Request,id:string){const agencyId=String(r.agencyRbac?.activeAgencyId??'');const rows=await query<RowDataPacket[]>('SELECT agency_id,status FROM accounting_integration_events WHERE id=? AND agency_id=?',[id,agencyId]);if(!rows[0])throw new HttpError(404,'Événement comptable introuvable dans cette agence');if(!['FAILED','REGULARIZE','PENDING'].includes(rows[0].status))throw new HttpError(409,'Seul un traitement en attente ou en erreur peut être relancé');return processEvent(id,r.user!.sub)}

export async function historicalPreview(r:Request){
 const agencyId=String(r.agencyRbac?.activeAgencyId??''),from=schemeDate(r.query.from,'Date de début'),to=schemeDate(r.query.to,'Date de fin'),eventType=String(r.query.eventType??'').trim();
 if(!agencyId)throw new HttpError(403,'Agence active requise');
 if(to<from)throw new HttpError(400,'La date de fin précède la date de début');
 if(eventType&&!eventLabels[eventType])throw new HttpError(400,'Type d’événement inconnu');
 const conditions=['e.agency_id=?','e.event_date BETWEEN ? AND ?'],params:any[]=[agencyId,from,to];
 if(eventType){conditions.push('e.event_type=?');params.push(eventType)}
 const where=conditions.join(' AND ');
 const [rows]=await pool.execute<RowDataPacket[]>(`SELECT e.status,COUNT(*) total,SUM(e.accounting_entry_id IS NOT NULL) withEntry,SUM(e.source_type='TREASURY_MOVEMENT' AND EXISTS(SELECT 1 FROM treasury_movements reverse_movement WHERE reverse_movement.reversal_of_id=e.source_id)) reversedSource FROM accounting_integration_events e WHERE ${where} GROUP BY e.status`,params);
 const [sample]=await pool.execute<RowDataPacket[]>(`SELECT e.id,e.event_type eventType,e.event_date eventDate,e.reference,e.status,e.accounting_entry_id entryId,e.last_error lastError FROM accounting_integration_events e WHERE ${where} ORDER BY e.event_date,e.id LIMIT 100`,params);
 return{agencyId,from,to,eventType:eventType||null,summary:rows,items:sample,sampled:sample.length===100,readOnly:true};
}

export async function listSchemes(r:Request){
 const requested=standardPageRequest(r.query as Record<string,unknown>),agencyId=String(r.agencyRbac?.activeAgencyId??r.user?.agencyId??''),search=String(r.query.search??'').trim().slice(0,100),status=String(r.query.status??'').trim();
 const where=['(s.agency_id IS NULL OR s.agency_id=?)'],params:any[]=[agencyId];
 if(search){where.push('(s.code LIKE ? OR s.name LIKE ? OR s.domain_code LIKE ? OR s.event_type LIKE ?)');params.push(...Array(4).fill(`%${search}%`))}
 if(status){where.push('s.status=?');params.push(status)}
 const from=`FROM accounting_schemes s JOIN accounting_journals j ON j.id=s.journal_id LEFT JOIN agencies a ON a.id=s.agency_id WHERE ${where.join(' AND ')}`;
 const[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,params),meta=pageMeta(count?.total,requested);
 const items=await query<RowDataPacket[]>(`SELECT s.id,s.code,s.domain_code domainCode,s.condition_domain conditionDomain,s.condition_direction conditionDirection,s.condition_invoice_type conditionInvoiceType,s.condition_vehicle_nature conditionVehicleNature,s.condition_invoice_origin conditionInvoiceOrigin,s.condition_supplier_kind conditionSupplierKind,s.activation_date activationDate,s.event_type eventType,s.name,s.agency_id agencyId,a.name agencyName,s.effective_from effectiveFrom,s.effective_to effectiveTo,s.status,s.version,j.id journalId,j.code journalCode,j.name journalName,(SELECT COUNT(*) FROM accounting_scheme_lines l WHERE l.scheme_id=s.id) lineCount ${from} ORDER BY s.event_type,s.effective_from DESC,s.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
 return paged(items,count?.total,meta);
}
const auditScheme=(c:PoolConnection,r:Request,id:string,agencyId:string|null,action:string,oldValues?:unknown,newValues?:unknown)=>writeAudit(c,r,{module:'accounting',entityType:'accounting_scheme',entityId:id,action,oldValues,newValues,context:agencyId?{mode:'EXPLICIT',agencyId}:{mode:'GLOBAL',note:'Schéma comptable central'}});
const schemeDate=(raw:unknown,label:string)=>{const value=String(raw??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(`${value}T00:00:00Z`))||new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)!==value)throw new HttpError(400,`${label} invalide`);return value};
const storedDate=(raw:unknown)=>raw instanceof Date?raw.toISOString().slice(0,10):String(raw).slice(0,10);
async function assertNoSchemeOverlap(c:PoolConnection,eventType:string,agencyId:string|null,from:string,to:string|null,conditionDomain:string|null,conditionDirection:string|null,conditionInvoiceType:string|null,conditionVehicleNature:string|null,conditionInvoiceOrigin:string|null,conditionSupplierKind:string|null,exceptId:string|null=null){
 const[rows]=await c.execute<RowDataPacket[]>(`SELECT id,code,name,condition_domain,condition_direction,condition_invoice_type,condition_vehicle_nature,condition_invoice_origin,condition_supplier_kind FROM accounting_schemes WHERE event_type=? AND agency_id <=> ? AND status='ACTIVE' AND effective_from<=COALESCE(?,'9999-12-31') AND COALESCE(effective_to,'9999-12-31')>=? AND (? IS NULL OR id<>?) FOR UPDATE`,[eventType,agencyId,to,from,exceptId,exceptId]);
 const conflict=rows.find(row=>(!row.condition_domain||!conditionDomain||row.condition_domain===conditionDomain)&&(!row.condition_direction||!conditionDirection||row.condition_direction===conditionDirection)&&(!row.condition_invoice_type||!conditionInvoiceType||row.condition_invoice_type===conditionInvoiceType)&&(!row.condition_vehicle_nature||!conditionVehicleNature||row.condition_vehicle_nature===conditionVehicleNature)&&(!row.condition_invoice_origin||!conditionInvoiceOrigin||row.condition_invoice_origin===conditionInvoiceOrigin)&&(!row.condition_supplier_kind||!conditionSupplierKind||row.condition_supplier_kind===conditionSupplierKind));
 if(conflict)throw new HttpError(409,`Chevauchement avec le schéma actif ${String(conflict.code??conflict.name)}`);
}
export async function schemeDetail(r:Request,id:string){
 const agencyId=String(r.agencyRbac?.activeAgencyId??'');
 const[rows]=await pool.execute<RowDataPacket[]>(`SELECT s.*,j.code journalCode,j.name journalName,a.name agencyName FROM accounting_schemes s JOIN accounting_journals j ON j.id=s.journal_id LEFT JOIN agencies a ON a.id=s.agency_id WHERE s.id=? AND (s.agency_id=? OR s.agency_id IS NULL)`,[id,agencyId]);
 const scheme=rows[0];if(!scheme)throw new HttpError(404,'Schéma comptable introuvable');
 const[lines]=await pool.execute<RowDataPacket[]>(`SELECT l.line_order lineOrder,l.side,l.amount_component amountComponent,l.account_source accountSource,l.label,a.number accountNumber,a.label accountLabel FROM accounting_scheme_lines l LEFT JOIN accounting_accounts a ON a.id=l.account_id WHERE l.scheme_id=? ORDER BY l.line_order`,[id]);
 return{...scheme,lines};
}
export async function schemeHistory(r:Request,id:string){
 await schemeDetail(r,id);
 const[rows]=await pool.execute<RowDataPacket[]>(`SELECT a.id,a.action,a.old_values oldValues,a.new_values newValues,a.created_at createdAt,a.user_id userId,u.first_name firstName,u.last_name lastName FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id WHERE a.module='accounting' AND a.entity_type='accounting_scheme' AND a.entity_id=? ORDER BY a.id DESC LIMIT 100`,[id]);
 return rows;
}
export async function saveScheme(r:Request,b:any){
 if(!eventLabels[String(b.eventType)])throw new HttpError(400,'Type d’événement comptable inconnu');
 if(!Array.isArray(b.lines)||b.lines.length<2)throw new HttpError(400,'Le schéma doit comporter au moins deux lignes');
 const code=String(b.code??'').trim().toUpperCase(),name=String(b.name??'').trim(),domain=String(b.domainCode??'').trim().toUpperCase(),conditionDomain=String(b.conditionDomain??'').trim().toUpperCase()||null,conditionDirection=String(b.conditionDirection??'').trim().toUpperCase()||null,conditionInvoiceType=String(b.conditionInvoiceType??'').trim().toLowerCase()||null,conditionVehicleNature=String(b.conditionVehicleNature??'').trim().toUpperCase()||null,conditionInvoiceOrigin=String(b.conditionInvoiceOrigin??'').trim().toUpperCase()||null,conditionSupplierKind=String(b.conditionSupplierKind??'').trim().toUpperCase()||null;
 if(!/^[A-Z0-9][A-Z0-9_-]{1,59}$/.test(code))throw new HttpError(400,'Code de schéma invalide');
 if(!name||name.length>160)throw new HttpError(400,'Intitulé de schéma invalide');
 if(!domain||domain.length>60)throw new HttpError(400,'Domaine métier invalide');if(conditionDomain&&(!String(b.eventType).startsWith('OPERATIONAL_')||!['SAV','PARTS'].includes(conditionDomain)))throw new HttpError(400,'Condition de service incompatible avec cet événement');if(conditionDirection&&(String(b.eventType)!=='TREASURY_MANUAL_POSTED'||!['IN','OUT'].includes(conditionDirection)))throw new HttpError(400,'Condition de sens incompatible avec cet événement');if(conditionInvoiceType&&(String(b.eventType)!=='INVOICE_ISSUED'||!['vehicle','workshop','parts','accessories','other','manual'].includes(conditionInvoiceType)))throw new HttpError(400,'Condition de type de facture incompatible avec cet événement');if(b.lines.some((line:any)=>line.accountSource==='OPERATIONAL_TRANSIT')&&(!conditionDomain||!String(b.eventType).startsWith('OPERATIONAL_')))throw new HttpError(400,'La liaison de transit exige un événement et un service opérationnels explicites');
 if(conditionVehicleNature&&(String(b.eventType)!=='INVOICE_ISSUED'||!['NEW','USED','MIXED'].includes(conditionVehicleNature)))throw new HttpError(400,'Condition VN/VO incompatible avec cet événement');
 if(conditionInvoiceOrigin&&(String(b.eventType)!=='INVOICE_ISSUED'||!['STANDARD','DELIVERY_COMPLEMENT'].includes(conditionInvoiceOrigin)))throw new HttpError(400,'Origine de facture incompatible avec cet événement');
 if(conditionSupplierKind&&(!['SUPPLIER_INVOICE_VALIDATED','SUPPLIER_CREDIT_VALIDATED'].includes(String(b.eventType))||!['GOODS','SERVICE'].includes(conditionSupplierKind)))throw new HttpError(400,'Nature de facture fournisseur incompatible avec cet événement');
 const from=schemeDate(b.effectiveFrom,'Date de début'),to=b.effectiveTo?schemeDate(b.effectiveTo,'Date de fin'):null;
 if(to&&to<from)throw new HttpError(400,'La date de fin précède la date de début');
 const activeAgencyId=String(r.agencyRbac?.activeAgencyId??'');if(!activeAgencyId)throw new HttpError(403,'Agence active requise');
 const operational=String(b.eventType).startsWith('OPERATIONAL_');
 if(b.agencyId&&String(b.agencyId)!==activeAgencyId)throw new HttpError(403,'Schéma hors agence active');
 if(b.global===true&&operational)throw new HttpError(403,'Schéma opérationnel global non autorisé');
 const agencyId=b.global===true?null:activeAgencyId;
 try{return await transactionWithDeadlockRetry(async c=>{
  if(b.global===true)await assertCommonAccountingPermission(r,'accounting.scheme.manage',c);
  await c.execute('SELECT id FROM accounting_automation_control WHERE id=1 FOR UPDATE');
  const[duplicates]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_schemes WHERE LOWER(TRIM(name))=LOWER(?) AND agency_id <=> ? LIMIT 1 FOR UPDATE',[name,agencyId]);
  if(duplicates[0])throw new HttpError(409,'Un schéma porte déjà cet intitulé dans ce périmètre');
  for (const accountId of new Set<string>(b.lines.filter((line:any)=>(line.accountSource??'FIXED')==='FIXED').map((line:any)=>String(line.accountId??'')))) {
    const [accounts] = await c.execute<RowDataPacket[]>('SELECT id,is_active,is_postable FROM accounting_accounts WHERE id=? FOR UPDATE',[accountId]);
    if (!accounts[0]?.is_active || !accounts[0]?.is_postable)
      throw new HttpError(409,'Un schéma comptable exige un compte actif et imputable pour chaque ligne à compte fixe');
  }
  const[result]=await c.execute<any>("INSERT INTO accounting_schemes(code,domain_code,condition_domain,condition_direction,condition_invoice_type,condition_vehicle_nature,condition_invoice_origin,condition_supplier_kind,event_type,name,journal_id,agency_id,effective_from,effective_to,status,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'DRAFT',?)",[code,domain,conditionDomain,conditionDirection,conditionInvoiceType,conditionVehicleNature,conditionInvoiceOrigin,conditionSupplierKind,String(b.eventType),name,String(b.journalId),agencyId,from,to,r.user!.sub]);
  const id=String(result.insertId);
  for(let i=0;i<b.lines.length;i++){const x=b.lines[i];await c.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,?,?,?)',[id,i+1,x.side,x.amountComponent,x.accountSource??'FIXED',x.accountId||null,String(x.label)])}
  await auditScheme(c,r,id,agencyId,'CREATE',null,{code,name,domain,conditionDomain,conditionDirection,conditionInvoiceType,conditionVehicleNature,conditionInvoiceOrigin,conditionSupplierKind,eventType:String(b.eventType),from,to,lineCount:b.lines.length,status:'DRAFT'});
  return{id};
 })}catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Ce code de schéma existe déjà');throw error}
}
export async function toggleScheme(r:Request,id:string,active:boolean,activationDateRaw?:unknown){
 const agencyId=String(r.agencyRbac?.activeAgencyId??'');
 return transactionWithDeadlockRetry(async c=>{
  await c.execute('SELECT id FROM accounting_automation_control WHERE id=1 FOR UPDATE');
  const[rows]=await c.execute<RowDataPacket[]>(`SELECT * FROM accounting_schemes WHERE id=? AND (agency_id=? OR agency_id IS NULL) FOR UPDATE`,[id,agencyId]);
  const current=rows[0];if(!current)throw new HttpError(404,'Schéma comptable introuvable dans ce périmètre');
  if(current.agency_id==null)await assertCommonAccountingPermission(r,'accounting.scheme.manage',c);
  const next=active?'ACTIVE':'INACTIVE';if(current.status===next)return{success:true,changed:false};
  let activatedOn:string|null=null;
  if(active){
    const activationDate=schemeDate(activationDateRaw,'Date de mise en service');
    activatedOn=activationDate;
    const tomorrow=new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Africa/Brazzaville'});
    if(activationDate<tomorrow)throw new HttpError(409,'La mise en service prospective doit commencer au plus tôt demain ; la reprise historique est une opération distincte');
    if(current.effective_to&&activationDate>storedDate(current.effective_to))throw new HttpError(409,'La mise en service est postérieure à la fin du schéma');
    await assertNoSchemeOverlap(c,String(current.event_type),current.agency_id==null?null:String(current.agency_id),storedDate(current.effective_from),current.effective_to?storedDate(current.effective_to):null,current.condition_domain??null,current.condition_direction??null,current.condition_invoice_type??null,current.condition_vehicle_nature??null,current.condition_invoice_origin??null,current.condition_supplier_kind??null,id);
    const[journals]=await c.execute<RowDataPacket[]>('SELECT is_active FROM accounting_journals WHERE id=? FOR SHARE',[current.journal_id]);
    if(!journals[0]?.is_active)throw new HttpError(409,'Le journal du schéma doit être actif');
    const[lines]=await c.execute<RowDataPacket[]>('SELECT side,amount_component,account_source FROM accounting_scheme_lines WHERE scheme_id=? ORDER BY line_order FOR UPDATE',[id]);
    if(lines.length<2||!lines.some(line=>line.side==='DEBIT')||!lines.some(line=>line.side==='CREDIT'))throw new HttpError(409,'Le schéma exige au moins un débit et un crédit');
    const available:Record<string,string[]>={INVOICE_ISSUED:['TOTAL','SUBTOTAL','TAX',...invoiceComponents],SUPPLIER_INVOICE_VALIDATED:['TOTAL','SUBTOTAL','TAX'],CREDIT_NOTE_ISSUED:['TOTAL','AMOUNT','SUBTOTAL','TAX',...invoiceComponents],SUPPLIER_CREDIT_VALIDATED:['TOTAL','AMOUNT','SUBTOTAL','TAX'],HR_REMUNERATION_VALIDATED:['GROSS','EMPLOYER_CONTRIBUTION','NET_PAYABLE','SOCIAL_PAYABLE','LEAVE_DEDUCTION']};
    const sources=available[String(current.event_type)]??['AMOUNT'];
    if(lines.some(line=>!sources.includes(String(line.amount_component))))throw new HttpError(409,'Une source de montant est absente de cet événement');
    if(lines.some(line=>invoiceComponents.includes(String(line.amount_component) as typeof invoiceComponents[number]))){
      const categorySide=current.event_type==='CREDIT_NOTE_ISSUED'?'DEBIT':'CREDIT';
      if(lines.some(line=>line.amount_component==='SUBTOTAL')||lines.some(line=>invoiceComponents.includes(String(line.amount_component) as typeof invoiceComponents[number])&&line.side!==categorySide))throw new HttpError(409,'La ventilation des lignes exige le sens comptable adéquat et exclut le sous-total agrégé');
      if(new Set(lines.filter(line=>invoiceComponents.includes(String(line.amount_component) as typeof invoiceComponents[number])).map(line=>line.amount_component)).size!==lines.filter(line=>invoiceComponents.includes(String(line.amount_component) as typeof invoiceComponents[number])).length)throw new HttpError(409,'Une nature de ligne ne peut apparaître qu’une fois dans le schéma');
      if(lines.some(line=>line.amount_component==='VEHICLE_HT')&&lines.some(line=>['VEHICLE_NEW_HT','VEHICLE_USED_HT'].includes(String(line.amount_component))))throw new HttpError(409,'La ventilation VN/VO ne peut être cumulée avec le total véhicule HT');
    }
    if(lines.some(line=>line.account_source==='OPERATIONAL_TRANSIT')){
      if(!current.condition_domain)throw new HttpError(409,'La liaison de transit exige un service explicite');
      const[transit]=await c.execute<RowDataPacket[]>(`SELECT m.id FROM accounting_operational_transit_mappings m JOIN accounting_accounts a ON a.id=m.accounting_account_id AND a.is_active=TRUE AND a.is_postable=TRUE WHERE m.agency_id=? AND m.domain=? AND m.is_active=TRUE AND m.effective_from<=? AND(m.effective_to IS NULL OR m.effective_to>=?) LIMIT 1 FOR SHARE`,[current.agency_id,current.condition_domain,activationDate,activationDate]);
      if(!transit[0])throw new HttpError(409,'Liaison comptable de transit active requise à la mise en service');
    }
    const [fixedAccounts]=await c.execute<RowDataPacket[]>('SELECT a.id,a.is_active,a.is_postable FROM accounting_scheme_lines l JOIN accounting_accounts a ON a.id=l.account_id WHERE l.scheme_id=? AND l.account_source=\'FIXED\' FOR UPDATE',[id]);
    if(fixedAccounts.some(account=>!account.is_active||!account.is_postable))throw new HttpError(409,'Un schéma comptable exige un compte actif et imputable pour chaque ligne à compte fixe');
    await c.execute('UPDATE accounting_schemes SET activation_date=? WHERE id=?',[activationDate,id]);
  }
  await c.execute('UPDATE accounting_schemes SET status=?,version=version+1,updated_by=? WHERE id=?',[next,r.user!.sub,id]);
  await auditScheme(c,r,id,current.agency_id==null?null:String(current.agency_id),active?'ACTIVATE':'DEACTIVATE',{status:current.status,activationDate:current.activation_date?storedDate(current.activation_date):null},{status:next,activationDate:activatedOn??(current.activation_date?storedDate(current.activation_date):null)});
  return{success:true,changed:true};
 });
}
export const integrationEventLabels=eventLabels;

let timer:NodeJS.Timeout|undefined;export function startAccountingIntegrationWorker(){if(timer)return;const run=()=>processPending().catch(error=>console.error('Échec du traitement des intégrations comptables',error));void run();timer=setInterval(run,20000);timer.unref()}
