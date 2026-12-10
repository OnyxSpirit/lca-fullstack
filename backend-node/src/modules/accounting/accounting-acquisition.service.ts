import type {Request} from 'express';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {pool,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {writeAudit} from '../activity/audit-writer.js';
import {assertAgencyPermission} from '../rbac/agency-authorization.js';
import {cents} from './accounting-entry.service.js';

const id=(value:unknown)=>{const result=String(value??'');if(!/^\d+$/.test(result))throw new HttpError(400,'Identifiant invalide');return result};
const day=(value:unknown)=>{const result=String(value??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(result)||Number.isNaN(Date.parse(`${result}T00:00:00Z`)))throw new HttpError(400,'Date de mise en service invalide');return result};
const amount=(value:unknown)=>{const n=cents(value);return `${n/100n}.${String(n%100n).padStart(2,'0')}`};
async function manage(r:Request){const scope=await assertAgencyPermission(r,'accounting.entry.create');if(scope!=='AGENCY'&&!r.agencyRbac?.isSuperAdmin)throw new HttpError(403,'La qualification patrimoniale exige le scope AGENCY');return String(r.agencyRbac!.activeAgencyId)}
async function acquisition(c:PoolConnection,r:Request,movementId:string){
 const[rows]=await c.execute<RowDataPacket[]>(`SELECT m.*,i.designation,i.reference item_reference FROM internal_stock_movements m JOIN internal_stock_items i ON i.id=m.item_id WHERE m.id=? FOR UPDATE`,[movementId]);
 const row=rows[0];if(!row||row.movement_type!=='entry'||row.total_acquisition_cost==null)throw new HttpError(404,'Acquisition valorisée introuvable');
 if(String(row.agency_id)!==String(r.agencyRbac?.activeAgencyId??''))throw new HttpError(403,'Acquisition hors agence active');
 return row;
}
const audit=(c:PoolConnection,r:Request,movementId:string,agencyId:string,action:string,oldValues?:unknown,newValues?:unknown)=>writeAudit(c,r,{module:'accounting',entityType:'accounting_acquisition',entityId:movementId,action,oldValues,newValues,context:{mode:'EXPLICIT',agencyId}});

export async function classifyAcquisition(r:Request,movementIdRaw:string,treatmentRaw:unknown){
 await manage(r);const movementId=id(movementIdRaw),treatment=String(treatmentRaw??'');
 if(!['EXPENSE','STOCK','FIXED_ASSET'].includes(treatment))throw new HttpError(400,'Qualification comptable invalide');
 return transactionWithDeadlockRetry(async c=>{
  const movement=await acquisition(c,r,movementId);
  const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_acquisition_decisions WHERE movement_id=? FOR UPDATE',[movementId]),prior=rows[0];
  if(prior?.treatment===treatment)return{movementId,treatment,changed:false};
  if(prior?.accounting_entry_id)throw new HttpError(409,'Une écriture est déjà associée à cette acquisition');
  const[assets]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_fixed_assets WHERE acquisition_movement_id=? LIMIT 1',[movementId]);
  if(assets[0])throw new HttpError(409,'Cette acquisition possède déjà une immobilisation comptable');
  if(prior)await c.execute('UPDATE accounting_acquisition_decisions SET treatment=?,classified_by=?,classified_at=NOW() WHERE movement_id=?',[treatment,r.user!.sub,movementId]);
  else await c.execute('INSERT INTO accounting_acquisition_decisions(movement_id,agency_id,treatment,classified_by) VALUES(?,?,?,?)',[movementId,movement.agency_id,treatment,r.user!.sub]);
  await audit(c,r,movementId,String(movement.agency_id),'CLASSIFY',{treatment:prior?.treatment??null},{treatment});
  return{movementId,treatment,changed:true};
 });
}
export async function linkAcquisitionEntry(r:Request,movementIdRaw:string,entryIdRaw:string){
 await manage(r);const movementId=id(movementIdRaw),entryId=id(entryIdRaw);
 return transactionWithDeadlockRetry(async c=>{
  const movement=await acquisition(c,r,movementId);
  const[decisions]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_acquisition_decisions WHERE movement_id=? FOR UPDATE',[movementId]);
  const decision=decisions[0];if(!decision)throw new HttpError(409,'Qualifier d’abord le traitement comptable de cette acquisition');
  if(movement.accounting_reference)throw new HttpError(409,'Une référence comptable externe est déjà associée à cette acquisition');
  if(decision.accounting_entry_id){if(String(decision.accounting_entry_id)===entryId)return{movementId,entryId,changed:false};throw new HttpError(409,'Une autre écriture est déjà associée à cette acquisition')}
  const[entries]=await c.execute<RowDataPacket[]>('SELECT id,agency_id,status,entry_number,draft_reference,source_type,source_id,currency_code FROM accounting_entries WHERE id=? FOR UPDATE',[entryId]),entry=entries[0];
  if(!entry||String(entry.agency_id)!==String(movement.agency_id)||entry.status==='CANCELLED'||entry.status==='REVERSED')throw new HttpError(404,'Écriture comptable éligible introuvable dans cette agence');
  if(entry.source_type==='SUPPLIER_INVOICE'){
   const[invoices]=await c.execute<RowDataPacket[]>(`SELECT invoice.id,invoice.supplier_reference,invoice.total,invoice.currency_code FROM supplier_invoices invoice
     WHERE invoice.id=? AND invoice.agency_id=? AND invoice.status='VALIDATED' FOR SHARE`,[entry.source_id,movement.agency_id]);
   const invoice=invoices[0];
   if(!invoice||entry.status!=='POSTED'||String(invoice.supplier_reference)!==String(movement.supporting_document_reference??'')||cents(invoice.total)!==cents(movement.total_acquisition_cost)||String(invoice.currency_code)!==String(entry.currency_code))
    throw new HttpError(409,'La facture fournisseur comptabilisée ne correspond pas à la référence et au coût de cette acquisition');
   const expectedClass={FIXED_ASSET:'2',STOCK:'3',EXPENSE:'6'}[String(decision.treatment)];
   const[lines]=await c.execute<RowDataPacket[]>(`SELECT COALESCE(SUM(CASE WHEN account.account_class=? THEN line.debit-line.credit ELSE 0 END),0) qualifying,
     COALESCE(SUM(line.debit),0) debit,COALESCE(SUM(line.credit),0) credit
     FROM accounting_entry_lines line JOIN accounting_accounts account ON account.id=line.account_id WHERE line.entry_id=?`,[expectedClass??'',entryId]);
   if(cents(lines[0]?.qualifying??0)!==cents(movement.total_acquisition_cost)||cents(lines[0]?.debit??0)!==cents(lines[0]?.credit??0))
    throw new HttpError(409,'La facture fournisseur ne porte pas le coût dans la classe comptable de cette acquisition');
  }else if(entry.source_type!=='MANUAL')throw new HttpError(409,'Écriture source incompatible avec cette acquisition');
  const[otherLinks]=await c.execute<RowDataPacket[]>('SELECT movement_id FROM accounting_acquisition_decisions WHERE accounting_entry_id=? LIMIT 1 FOR UPDATE',[entryId]);
  if(otherLinks[0])throw new HttpError(409,'Cette écriture est déjà associée à une autre acquisition');
  await c.execute('UPDATE accounting_acquisition_decisions SET accounting_entry_id=?,linked_by=?,linked_at=NOW() WHERE movement_id=?',[entryId,r.user!.sub,movementId]);
  await audit(c,r,movementId,String(movement.agency_id),'LINK_ENTRY',null,{entryId,entryNumber:entry.entry_number??null,draftReference:entry.draft_reference});
  return{movementId,entryId,changed:true};
 });
}
export async function availableAcquisitionEntries(r:Request,movementIdRaw:string){
 const movementId=id(movementIdRaw),agencyId=String(r.agencyRbac?.activeAgencyId??'');
 const[rows]=await pool.execute<RowDataPacket[]>(`SELECT m.id FROM internal_stock_movements m WHERE m.id=? AND m.agency_id=? AND m.movement_type='entry' AND m.total_acquisition_cost IS NOT NULL`,[movementId,agencyId]);
 if(!rows[0])throw new HttpError(404,'Acquisition valorisée introuvable');
 const[entries]=await pool.execute<RowDataPacket[]>(`SELECT e.id,e.entry_number entryNumber,e.draft_reference draftReference,e.label,e.accounting_date accountingDate,e.status,j.code journalCode,(SELECT SUM(l.debit) FROM accounting_entry_lines l WHERE l.entry_id=e.id) totalDebit FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id WHERE e.agency_id=? AND (e.source_type='MANUAL' OR (e.source_type='SUPPLIER_INVOICE' AND e.status='POSTED' AND EXISTS(SELECT 1 FROM supplier_invoices invoice JOIN internal_stock_movements movement ON movement.id=? WHERE invoice.id=e.source_id AND invoice.agency_id=e.agency_id AND invoice.status='VALIDATED' AND invoice.supplier_reference=movement.supporting_document_reference AND invoice.total=movement.total_acquisition_cost))) AND e.status IN('DRAFT','VALIDATED','POSTED') AND NOT EXISTS(SELECT 1 FROM accounting_acquisition_decisions d WHERE d.accounting_entry_id=e.id) ORDER BY e.accounting_date DESC,e.id DESC LIMIT 100`,[agencyId,movementId]);
 return entries;
}
export async function createFixedAsset(r:Request,movementIdRaw:string,body:any){
 await manage(r);const movementId=id(movementIdRaw),code=String(body.assetCode??'').trim().toUpperCase(),description=String(body.description??'').trim();
 if(!/^[A-Z0-9][A-Z0-9_-]{1,79}$/.test(code)||!description||description.length>255)throw new HttpError(400,'Code ou désignation d’immobilisation invalide');
 const quantity=Number(body.quantity);if(!Number.isFinite(quantity)||quantity<=0||Math.round(quantity*1000)!==quantity*1000)throw new HttpError(400,'Quantité invalide');
 const value=cents(body.acquisitionValue),base=cents(body.depreciableBase),residual=cents(body.residualValue??0);
 if(value<=0n||base+residual>value)throw new HttpError(400,'Valeur, base amortissable ou valeur résiduelle incohérente');
 const inServiceDate=body.inServiceDate?day(body.inServiceDate):null;
 const accountIds=[body.assetAccountId,body.depreciationAccountId,body.expenseAccountId].map(x=>x?id(x):null);
 const usefulLife=body.usefulLifeMonths?Number(body.usefulLifeMonths):null;
 if(usefulLife!==null&&(!Number.isInteger(usefulLife)||usefulLife<1||usefulLife>1200))throw new HttpError(400,'Durée d’amortissement invalide');
 const method=body.depreciationMethod?String(body.depreciationMethod):null,frequency=body.depreciationFrequency?String(body.depreciationFrequency):null;
 if(method&&!['LINEAR'].includes(method))throw new HttpError(400,'Méthode non validée dans cette version');
 if(frequency&&!['MONTHLY','QUARTERLY','YEARLY'].includes(frequency))throw new HttpError(400,'Périodicité invalide');
 return transactionWithDeadlockRetry(async c=>{
  const movement=await acquisition(c,r,movementId);
  const[decisions]=await c.execute<RowDataPacket[]>('SELECT treatment FROM accounting_acquisition_decisions WHERE movement_id=? FOR UPDATE',[movementId]);
  if(decisions[0]?.treatment!=='FIXED_ASSET')throw new HttpError(409,'Cette acquisition doit être qualifiée en immobilisation');
  const[existing]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(quantity),0) quantity,COALESCE(SUM(acquisition_value),0) value FROM accounting_fixed_assets WHERE acquisition_movement_id=?',[movementId]);
  if(Number(existing[0]?.quantity??0)+quantity>Number(movement.quantity)||cents(existing[0]?.value??0)+value>cents(movement.total_acquisition_cost))throw new HttpError(409,'Le regroupement dépasse la quantité ou la valeur de l’acquisition RH');
  for(const[index,accountId]of accountIds.entries()){if(!accountId)continue;const[accounts]=await c.execute<RowDataPacket[]>('SELECT id,account_class,is_active,is_postable FROM accounting_accounts WHERE id=? FOR UPDATE',[accountId]);if(!accounts[0]?.is_active||!accounts[0]?.is_postable)throw new HttpError(409,'Compte comptable inactif ou non imputable');if(Number(accounts[0].account_class)!==(index===2?6:2))throw new HttpError(409,'Classe comptable incompatible avec la fonction du compte sélectionné')}
  let result:any;try{[result]=await c.execute<any>('INSERT INTO accounting_fixed_assets(acquisition_movement_id,agency_id,asset_code,description,quantity,acquisition_value,depreciable_base,residual_value,in_service_date,asset_account_id,depreciation_account_id,expense_account_id,useful_life_months,depreciation_method,depreciation_frequency,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[movementId,movement.agency_id,code,description,quantity.toFixed(3),amount(body.acquisitionValue),amount(body.depreciableBase),amount(body.residualValue??0),inServiceDate,...accountIds,usefulLife,method,frequency,r.user!.sub])}catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Code d’immobilisation déjà utilisé');throw error}
  const assetId=String(result.insertId);
  await audit(c,r,movementId,String(movement.agency_id),'CREATE_ASSET',null,{assetId,code,quantity,acquisitionValue:amount(body.acquisitionValue),inServiceDate});
  return{id:assetId};
 });
}
export async function acquisitionAssets(r:Request,movementIdRaw:string){
 const movementId=id(movementIdRaw),agencyId=String(r.agencyRbac?.activeAgencyId??'');
 const[rows]=await pool.execute<RowDataPacket[]>(`SELECT fa.*,aa.number assetAccountNumber,da.number depreciationAccountNumber,ea.number expenseAccountNumber FROM accounting_fixed_assets fa LEFT JOIN accounting_accounts aa ON aa.id=fa.asset_account_id LEFT JOIN accounting_accounts da ON da.id=fa.depreciation_account_id LEFT JOIN accounting_accounts ea ON ea.id=fa.expense_account_id WHERE fa.acquisition_movement_id=? AND fa.agency_id=? ORDER BY fa.id`,[movementId,agencyId]);
 return rows;
}
