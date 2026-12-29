import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import test from 'node:test';
import {PNG} from 'pngjs';
import supertest from 'supertest';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {documentHash,storeDocument} from '../src/modules/documents/document-storage.js';
import {createOperationalCashBox} from '../src/modules/treasury/operational-cash-boxes.service.js';

if(process.env.LCA_GROUPED_QUOTE_QUALIFICATION==='1')test.after(async()=>pool.end());
test('devis SAV global : émission archivée, décision atomique et un OR par véhicule',{skip:process.env.LCA_GROUPED_QUOTE_QUALIFICATION!=='1',timeout:120000},async()=>{
  const suffix=randomUUID().replaceAll('-','').slice(0,10),insert=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
  const concession=await insert('INSERT INTO concessions(code,name) VALUES(?,?)',[`GQ${suffix}`,'Concession de qualification']),agency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`GQ${suffix}`,'Agence de qualification']);
  const actor=await createMysqlActor({label:'Devis groupé',agencyId:agency,permissions:['service.diagnostic.create','service.diagnostic.view','service.diagnostic.prepare','service.diagnostic.decide','service.order.receive','service.order.view','service.order.quality_control','service.order.ready','service.billing.view','service.billing.collect','service.transit.view','service.transit.initiate','service.transit.confirm','service.transit.resolve','billing.invoice.view','document.signature.apply','stamp.use'].map(code=>({code,scope:'AGENCY' as const}))});
  const image=async(name:string,channel:number)=>{const png=new PNG({width:96,height:48});for(let y=10;y<38;y++)for(let x=12;x<84;x++){const offset=(y*png.width+x)*4;png.data[offset+channel]=175;png.data[offset+3]=255}const buffer=PNG.sync.write(png),stored=await storeDocument({originalName:name,mimeType:'image/png',buffer},agency);return[`ged:${stored.storageKey}`,buffer.length,documentHash(buffer)] as const};
  const stamp=await insert('INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,?,?)',[concession,agency,'Cachet de qualification','WORKSHOP_ESTIMATE',actor.userId]);
  await pool.execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agency,actor.userId]);
  await pool.execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,actor.roleId,actor.userId]);
  await pool.execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_ESTIMATE',?)",[stamp,actor.userId]);
  await pool.execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'WORKSHOP_ESTIMATE','issued',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
  for(const documentType of ['WORKSHOP_QUALITY_CONTROL','INVOICE']){
    await pool.execute('INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',[stamp,documentType,actor.userId]);
    await pool.execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,?,'issued',TRUE,TRUE,?,?)",[concession,agency,documentType,stamp,actor.userId]);
  }
  const signatureFile=await image('signature-devis-groupe.png',2),stampFile=await image('cachet-devis-groupe.png',0);
  await pool.execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[actor.userId,...signatureFile,actor.userId]);
  await pool.execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[stamp,...stampFile,actor.userId]);
  const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`GQC${suffix}`,agency,'Client','Groupé',actor.userId]);
  const vehicles=[];
  for(const index of [1,2]){
    const vehicle=await insert("INSERT INTO vehicles(agency_id,commercial_origin,commercial_origin_source,is_commercial_stock,identity_brand,identity_model,vehicle_type,vin,registration_number,mileage,status,created_by) VALUES(?,'EXTERNAL','WORKSHOP',FALSE,'Test',?,'used',?,?,0,'received',?)",[agency,`Modèle ${index}`,`V${index}${suffix}123456789012345`.slice(0,17),`GQ-${index}-${suffix}`,actor.userId]);
    await pool.execute("INSERT INTO customer_vehicles(customer_id,vehicle_id,agency_id,relation_type,source_type,valid_from,created_by) VALUES(?,?,?,'OWNER','MANUAL',NOW(),?)",[customer,vehicle,agency,actor.userId]);vehicles.push(vehicle);
  }
  const api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${actor.accessToken}`);
  const created=await auth(api.post('/api/service-receptions')).send({customerId:customer,advisorId:actor.userId,requestKey:`gq-${suffix}`,vehicles:vehicles.map((vehicleId,index)=>({vehicleId,mileage:100+index,complaint:`Contrôle ${index+1}`,receptionObservations:`Observation ${index+1}`,expectedVehicleOrigin:'EXTERNAL'}))});
  assert.equal(created.status,201,created.text);const groupId=String(created.body.id),diagnostics=created.body.diagnostics as Array<{id:string}>;
  const early=await auth(api.post(`/api/service-receptions/${groupId}/issue`)).send({taxMode:'TAXABLE'});assert.equal(early.status,409,early.text);
  for(const diagnostic of diagnostics){
    await pool.execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D05',diagnosis_summary='Diagnostic individuel confirmé' WHERE id=?",[diagnostic.id]);
    await pool.execute("INSERT INTO service_diagnostic_items(diagnostic_id,item_type,description,quantity,unit_price,tax_rate,line_total) VALUES(?,'labor','Prestation confirmée',1,100,18,100)",[diagnostic.id]);
    assert.equal((await auth(api.post(`/api/service-diagnostics/${diagnostic.id}/issue`)).send({taxMode:'TAXABLE'})).status,409);
  }
  const taxExempt=await auth(api.post(`/api/service-receptions/${groupId}/issue`)).send({taxMode:'TAX_EXEMPT',taxJustification:'Dérogation interdite'});assert.equal(taxExempt.status,400,taxExempt.text);assert.match(taxExempt.text,/TVA est obligatoire/);
  const issued=await auth(api.post(`/api/service-receptions/${groupId}/issue`)).send({taxMode:'TAXABLE'});assert.equal(issued.status,200,issued.text);
  assert.equal((await auth(api.post(`/api/service-receptions/${groupId}/issue`)).send({taxMode:'TAXABLE'})).status,200);
  const pdf=await auth(api.get(`/api/service-receptions/${groupId}/document`));assert.equal(pdf.status,200,pdf.text);assert.equal(pdf.headers['content-type'],'application/pdf');
  const quoteText=execFileSync('pdftotext',['-','-'],{input:pdf.body}).toString();assert.match(quoteText,/Devis SAV global/);for(const index of [1,2])assert.match(quoteText,new RegExp(`GQ-${index}-${suffix}`));assert.match(quoteText,/DÉTAIL\s+Référence\s+Désignation/);assert.match(quoteText,/RÉCAPITULATIF FINANCIER/);assert.match(quoteText,/TOTAL TTC/);assert.ok(quoteText.indexOf('RÉCAPITULATIF FINANCIER')>quoteText.indexOf('DÉTAIL'));assert.ok(quoteText.indexOf('VALIDATION OFFICIELLE')>quoteText.indexOf('RÉCAPITULATIF FINANCIER'));
  const quotePages=quoteText.split('\f').filter(page=>page.trim());
  assert.equal(quotePages.length,1,'deux véhicules et deux lignes doivent tenir sur une page A4, validation comprise');
  assert.match(quoteText,/VALIDITÉ\s+30 jours calendaires/);assert.match(quoteText,/VALABLE JUSQU’AU/);
  for(const page of quotePages){for(const heading of page.matchAll(/VÉHICULE ([12]) —/g))assert.match(page.slice(heading.index),/Total TTC :/,'le titre du véhicule doit rester avec son contenu');assert.ok(page.trim().length>50,'aucune page blanche injustifiée')}
  if(process.env.LCA_DOCUMENT_CONTROL_DIR){await mkdir(process.env.LCA_DOCUMENT_CONTROL_DIR,{recursive:true});await writeFile(join(process.env.LCA_DOCUMENT_CONTROL_DIR,'devis-sav-multivehicules.pdf'),pdf.body)}
  const [documents]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM documents WHERE source_key=?',[`service-reception:${groupId}:quote-issued:v1`]);assert.equal(Number(documents.total),1);
  const [snapshots]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM document_mark_snapshots s JOIN documents d ON d.id=s.document_id WHERE d.source_key=?',[`service-reception:${groupId}:quote-issued:v1`]);assert.equal(Number(snapshots.total),1);
  const [original]=await query<RowDataPacket[]>('SELECT file_hash FROM documents WHERE source_key=?',[`service-reception:${groupId}:quote-issued:v1`]);assert.ok(original);
  await pool.execute('UPDATE service_reception_groups SET quoted_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 31 DAY) WHERE id=?',[groupId]);
  const expiredGroup=await auth(api.get(`/api/service-receptions/${groupId}`));assert.equal(expiredGroup.body.quoteValidity.isExpired,true);
  const expiredAcceptance=await auth(api.post(`/api/service-receptions/${groupId}/accept`)).send({});assert.equal(expiredAcceptance.status,409);assert.match(expiredAcceptance.body.message,/Ce devis a expiré/);
  const [ordersAfterExpiry]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM service_diagnostics WHERE reception_group_id=? AND repair_order_id IS NOT NULL',[groupId]);assert.equal(Number(ordersAfterExpiry.total),0);
  assert.equal((await auth(api.get(`/api/service-receptions/${groupId}/document`))).status,200);
  await pool.execute('UPDATE service_reception_groups SET quoted_at=UTC_TIMESTAMP() WHERE id=?',[groupId]);
  const refused=await auth(api.post(`/api/service-receptions/${groupId}/refuse`)).send({reason:'Conditions à revoir'});assert.equal(refused.status,200,refused.text);
  const [beforeRevisionOrders]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM service_diagnostics WHERE reception_group_id=? AND repair_order_id IS NOT NULL',[groupId]);assert.equal(Number(beforeRevisionOrders.total),0);
  const revised=await auth(api.post(`/api/service-receptions/${groupId}/quote/revise`)).send({reason:'Nouvelle présentation du chiffrage'});assert.equal(revised.status,200,revised.text);assert.equal(revised.body.revision,2);
  assert.equal((await auth(api.post(`/api/service-receptions/${groupId}/accept`)).send({})).status,409,'Une nouvelle décision exige un nouveau devis archivé');
  assert.equal((await auth(api.get(`/api/service-receptions/${groupId}/document`))).status,409,'Le brouillon révisé ne présente pas l’ancien devis comme courant');
  assert.equal((await auth(api.get(`/api/service-diagnostics/${diagnostics[0].id}/document`))).status,409,'Le dossier individuel ne doit pas présenter l’ancienne version comme courante');
  const previous=await auth(api.get(`/api/service-receptions/${groupId}/quote/revisions/1/pdf`));assert.equal(previous.status,200);assert.equal(previous.headers['content-type'],'application/pdf');
  for(const diagnostic of diagnostics)assert.equal((await auth(api.post(`/api/service-diagnostics/${diagnostic.id}/pricing/validate`)).send({})).status,200);
  const reissued=await auth(api.post(`/api/service-receptions/${groupId}/issue`)).send({taxMode:'TAXABLE'});assert.equal(reissued.status,200,reissued.text);assert.notEqual(reissued.body.quotationNumber,issued.body.quotationNumber);
  const currentThroughDiagnostic=await auth(api.get(`/api/service-diagnostics/${diagnostics[0].id}/document`));assert.equal(currentThroughDiagnostic.status,200,currentThroughDiagnostic.text);assert.match(execFileSync('pdftotext',['-','-'],{input:currentThroughDiagnostic.body}).toString(),new RegExp(String(reissued.body.quotationNumber)));
  const [newArchive]=await query<RowDataPacket[]>('SELECT file_hash FROM documents WHERE source_key=?',[`service-reception:${groupId}:quote-issued:v2`]);assert.ok(newArchive);
  const [preserved]=await query<RowDataPacket[]>('SELECT file_hash FROM documents WHERE source_key=?',[`service-reception:${groupId}:quote-issued:v1`]);assert.equal(preserved.file_hash,original.file_hash);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Brazzaville',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const lastDayIssue=new Date(`${today}T00:00:00Z`);lastDayIssue.setUTCDate(lastDayIssue.getUTCDate()-30);
  await pool.execute('UPDATE service_reception_groups SET quoted_at=? WHERE id=?',[`${lastDayIssue.toISOString().slice(0,10)} 12:00:00`,groupId]);
  const lastDayGroup=await auth(api.get(`/api/service-receptions/${groupId}`));assert.equal(lastDayGroup.body.quoteValidity.validUntilDate,today);assert.equal(lastDayGroup.body.quoteValidity.isExpired,false);
  const accepted=await auth(api.post(`/api/service-receptions/${groupId}/accept`)).send({});assert.equal(accepted.status,201,accepted.text);assert.equal(accepted.body.repairOrders.length,2);
  await pool.execute('UPDATE service_reception_groups SET quoted_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 31 DAY) WHERE id=?',[groupId]);
  assert.equal((await auth(api.post(`/api/service-receptions/${groupId}/accept`)).send({})).status,200);
  const [orders]=await query<RowDataPacket[]>('SELECT COUNT(DISTINCT repair_order_id) total FROM service_diagnostics WHERE reception_group_id=?',[groupId]);assert.equal(Number(orders.total),2);
  for(const diagnostic of diagnostics)assert.equal((await auth(api.post(`/api/service-diagnostics/${diagnostic.id}/accept`)).send({})).status,409);
  const orderIds=accepted.body.repairOrders.map((order:{id:string})=>String(order.id));
  for(const orderId of orderIds){
    await pool.execute("UPDATE repair_orders SET status='quality_control',workflow_step='OR04' WHERE id=?",[orderId]);
    await pool.execute("INSERT INTO repair_order_items(repair_order_id,item_type,description,quantity,unit_price,tax_rate,line_total) VALUES(?,'labor','Prestation réellement réalisée',1,100,18,100)",[orderId]);
    const controlled=await auth(api.post(`/api/repair-orders/${orderId}/quality-control`)).send({result:'passed',plannedWorkCompleted:true,defectCorrected:true,noLeaks:true,levelsChecked:true,cleanlinessChecked:true});assert.equal(controlled.status,201,controlled.text);
    const [premature]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM invoices WHERE service_reception_group_id=?',[groupId]);assert.equal(Number(premature.total),0);
  }
  const firstFinalized=await auth(api.post(`/api/repair-orders/${orderIds[0]}/workflow/finalize`)).send({});assert.equal(firstFinalized.status,200,firstFinalized.text);
  const [beforeLast]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM invoices WHERE service_reception_group_id=?',[groupId]);assert.equal(Number(beforeLast.total),0);
  const lastFinalized=await auth(api.post(`/api/repair-orders/${orderIds[1]}/workflow/finalize`)).send({});assert.equal(lastFinalized.status,200,lastFinalized.text);
  const invoices=await query<RowDataPacket[]>('SELECT id,total,tax_total FROM invoices WHERE service_reception_group_id=?',[groupId]);assert.equal(invoices.length,1);assert.equal(Number(invoices[0].total),236);assert.equal(Number(invoices[0].tax_total),36);
  assert.equal((await auth(api.post(`/api/repair-orders/${orderIds[1]}/workflow/finalize`)).send({})).status,200);
  const [invoiceCount]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM invoices WHERE service_reception_group_id=?',[groupId]);assert.equal(Number(invoiceCount.total),1);
  const listed=await auth(api.get('/api/sav/invoices')).query({pageSize:100});assert.equal(listed.status,200,listed.text);assert.ok(listed.body.items.some((item:{id:string})=>item.id===String(invoices[0].id)));
  const invoiceId=String(invoices[0].id),pdfInvoice=await auth(api.get(`/api/sav/invoices/${invoiceId}/pdf`));assert.equal(pdfInvoice.status,200,pdfInvoice.text);
  const invoiceText=execFileSync('pdftotext',['-','-'],{input:pdfInvoice.body}).toString();assert.match(invoiceText,/Sous-total véhicule/);for(const index of [1,2])assert.match(invoiceText,new RegExp(`GQ-${index}-${suffix}`));
  if(process.env.LCA_DOCUMENT_CONTROL_DIR)await writeFile(join(process.env.LCA_DOCUMENT_CONTROL_DIR,'facture-sav-multivehicules.pdf'),pdfInvoice.body);
  const [method]=await query<RowDataPacket[]>("SELECT id FROM payment_methods WHERE code='CASH' AND is_active=TRUE LIMIT 1");assert.ok(method);
  const connection=await pool.getConnection();let accountId:string;
  try{await connection.beginTransaction();const box=await createOperationalCashBox(connection,{agencyId:agency,domain:'SAV',name:`Caisse SAV ${suffix}`,description:null,methodIds:[String(method.id)],isActive:true,actorId:actor.userId});accountId=box.treasuryAccountId;await connection.commit()}catch(error){await connection.rollback();throw error}finally{connection.release()}
  const destinations=await auth(api.get(`/api/sav/invoices/${invoiceId}/payment-destinations`)).query({paymentMethodId:String(method.id)});assert.equal(destinations.status,200,destinations.text);assert.ok(destinations.body.items.some((item:{id:string})=>item.id===accountId!));
  const paymentBody={paymentMethodId:String(method.id),treasuryAccountId:accountId!,amount:100,idempotencyKey:`gq-pay1-${suffix}`};
  const firstPayment=await auth(api.post(`/api/sav/invoices/${invoiceId}/payments`)).send(paymentBody);assert.equal(firstPayment.status,201,firstPayment.text);
  const secondPayment=await auth(api.post(`/api/sav/invoices/${invoiceId}/payments`)).send({...paymentBody,amount:136,idempotencyKey:`gq-pay2-${suffix}`});assert.equal(secondPayment.status,201,secondPayment.text);
  const [settled]=await query<RowDataPacket[]>('SELECT status,amount_paid,balance_due FROM invoices WHERE id=?',[invoiceId]);assert.deepEqual([settled.status,Number(settled.amount_paid),Number(settled.balance_due)],['paid',236,0]);
  const [agencyCurrency]=await query<RowDataPacket[]>('SELECT c.currency_code FROM concessions c JOIN agencies a ON a.concession_id=c.id WHERE a.id=?',[agency]);
  const central=await insert("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,'Compte de qualification SAV','CASH',?,?)",[concession,agency,`GQ-CENTRAL-${suffix}`,agencyCurrency.currency_code,actor.userId]);
  await pool.execute('INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,created_by,updated_by) VALUES(?,?,?,?,?,?)',[concession,agency,method.id,central,actor.userId,actor.userId]);
  const transferBody={agencyId:agency,sourceAccountId:accountId!,paymentMethodId:String(method.id),destinationAccountId:central,amount:100,idempotencyKey:`gq-transfer-${suffix}`};
  const transfer=await auth(api.post('/api/sav/transit')).send(transferBody);assert.equal(transfer.status,201,transfer.text);
  const [debited]=await query<RowDataPacket[]>("SELECT SUM(CASE WHEN direction='IN' THEN amount ELSE -amount END) balance FROM treasury_movements WHERE account_id=? AND status='POSTED'",[accountId!]);assert.equal(Number(debited.balance),136);
  const confirmed=await auth(api.post(`/api/sav/transit/${transfer.body.id}/decision`)).send({decision:'CONFIRME'});assert.equal(confirmed.status,200,confirmed.text);
  const [afterConfirm]=await query<RowDataPacket[]>("SELECT SUM(CASE WHEN direction='IN' THEN amount ELSE -amount END) balance FROM treasury_movements WHERE account_id=? AND status='POSTED'",[accountId!]);assert.equal(Number(afterConfirm.balance),136);
  const cancelled=await auth(api.post('/api/sav/transit')).send({...transferBody,amount:20,idempotencyKey:`gq-cancel-${suffix}`});assert.equal(cancelled.status,201,cancelled.text);
  assert.equal((await auth(api.post(`/api/sav/transit/${cancelled.body.id}/cancel`)).send({reason:'Annulation technique'})).status,200);
  const [restored]=await query<RowDataPacket[]>("SELECT SUM(CASE WHEN direction='IN' THEN amount ELSE -amount END) balance FROM treasury_movements WHERE account_id=? AND status='POSTED'",[accountId!]);assert.equal(Number(restored.balance),136);
});
