import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {lockActiveSaleInvoice} from '../src/modules/billing/sale-financial-gate.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI livraison : facture complémentaire distincte et solde global contrôlé',{
 skip:process.env.MULTI_VEHICLE_DELIVERY_SERVICE_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const invoiceId='149',saleId='33';
  const payer=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',mockRbac:false});
  const pay=async(id:string,key:string)=>{
   const[rows]=await db.query<RowDataPacket[]>('SELECT balance_due FROM invoices WHERE id=?',[id]);const amount=Number(rows[0]!.balance_due);if(amount<=0)return;
   const destinations=await request(createApp()).get(`/api/invoices/${id}/payment-destinations?paymentMethodId=1`).set('Authorization',`Bearer ${payer}`);assert.equal(destinations.status,200,JSON.stringify(destinations.body));
   const paid=await request(createApp()).post(`/api/invoices/${id}/payments`).set('Authorization',`Bearer ${payer}`).send({paymentMethodId:'1',treasuryAccountId:String(destinations.body.items[0].id),amount,idempotencyKey:key});assert.equal(paid.status,201,JSON.stringify(paid.body));
  };
  await pay(invoiceId,'MULTI-SERVICE-MAIN-149-20261210');
  const seller=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:['sales.confirm','sales.view','delivery.schedule'].map(code=>({code,scope:'AGENCY'}))});
  const statuses=['reserved','ordered','confirmed','preparation','ready_for_delivery'];
  const[initial]=await db.query<RowDataPacket[]>('SELECT status FROM sales WHERE id=?',[saleId]);
  for(const status of statuses.slice(statuses.indexOf(String(initial[0]!.status))+1)){const changed=await request(createApp()).patch(`/api/sales/${saleId}/status`).set('Authorization',`Bearer ${seller}`).send({status});assert.equal(changed.status,200,`${status}: ${JSON.stringify(changed.body)}`)}
  const[vehicle]=await db.query<RowDataPacket[]>('SELECT vehicle_id FROM sale_items WHERE sale_id=? ORDER BY id LIMIT 1',[saleId]);assert.equal(vehicle.length,1);
  const candidates=await request(createApp()).get(`/api/deliveries/candidates/${saleId}/specialists`).set('Authorization',`Bearer ${seller}`);assert.equal(candidates.status,200,JSON.stringify(candidates.body));assert.ok(candidates.body.length>0);
  const[planned]=await db.query<RowDataPacket[]>('SELECT id FROM deliveries WHERE sale_id=? AND vehicle_id=? AND status<>\'cancelled\'',[saleId,vehicle[0]!.vehicle_id]);
  let deliveryId=String(planned[0]?.id??'');
  if(!deliveryId){const created=await request(createApp()).post('/api/deliveries').set('Authorization',`Bearer ${seller}`).send({saleId,vehicleId:String(vehicle[0]!.vehicle_id),deliverySpecialistId:String(candidates.body[0].id),scheduledAt:'2026-12-11 10:00:00',deliveryLocation:'Agence fictive'});assert.equal(created.status,201,JSON.stringify(created.body));deliveryId=String(created.body.id)}
  const code='MULTI-SERVICE-TEST-20261210';const[catalog]=await db.query<RowDataPacket[]>('SELECT id FROM delivery_service_catalog WHERE code=?',[code]);let catalogId=String(catalog[0]?.id??'');
  if(!catalogId){const[created]=await db.execute<ResultSetHeader>("INSERT INTO delivery_service_catalog(concession_id,code,name,default_unit_price,currency_code,tax_mode,tax_rate_snapshot,created_by) VALUES(1,?,'Préparation complémentaire fictive',100000,'XAF','TAX_EXEMPT',0,185)",[code]);catalogId=String(created.insertId)}
  const specialist=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',permissions:['delivery.service.add','document.signature.apply','stamp.use'].map(code=>({code,scope:'AGENCY'}))});
  const service=await request(createApp()).post(`/api/deliveries/${deliveryId}/services`).set('Authorization',`Bearer ${specialist}`).send({catalogServiceId:catalogId,quantity:1,clientRequestId:'1ad24fec-070d-4a30-ac1b-8043a42138ea'});
  assert.ok([200,201].includes(service.status),JSON.stringify(service.body));const serviceInvoiceId=String(service.body.invoiceId);
  const archived=await request(createApp()).post(`/api/invoices/${serviceInvoiceId}/archive`).set('Authorization',`Bearer ${payer}`);assert.equal(archived.status,200,JSON.stringify(archived.body));
  const[invoices]=await db.query<RowDataPacket[]>("SELECT id,invoice_type,total,balance_due FROM invoices WHERE sale_id=? AND status<>'cancelled' ORDER BY id",[saleId]);assert.equal(invoices.filter(row=>row.invoice_type==='vehicle').length,1);assert.equal(invoices.filter(row=>row.invoice_type==='other').length,1);assert.equal(Number(invoices.find(row=>String(row.id)===serviceInvoiceId)!.total),100000);
  if(Number(invoices.find(row=>String(row.id)===serviceInvoiceId)!.balance_due)>0){const gate=await pool.getConnection();try{await assert.rejects(()=>lockActiveSaleInvoice(gate,saleId,'delivery'),(error:unknown)=>typeof error==='object'&&error!==null&&'status' in error&&error.status===409)}finally{gate.release()}}
  const[archives]=await db.query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`invoice:${serviceInvoiceId}:issued:v2`]);assert.equal(archives.length,1);
  const pdf=await readDocumentFile(String(archives[0]!.file_url),archives[0]!.file_hash);const text=spawnSync('pdftotext',['-layout','-','-'],{input:pdf,maxBuffer:2_000_000});assert.equal(text.status,0,text.stderr.toString());assert.match(text.stdout.toString('utf8'),/Préparation complémentaire fictive/);
  await pay(serviceInvoiceId,'MULTI-SERVICE-EXTRA-20261210');
  const cleared=await pool.getConnection();try{const eligibility=await lockActiveSaleInvoice(cleared,saleId,'delivery');assert.equal(eligibility.financiallyCleared,true)}finally{cleared.release()}
  const schemeCode='QUALMULTI_20261210_DELIVERY';const[schemes]=await db.query<RowDataPacket[]>('SELECT id FROM accounting_schemes WHERE code=?',[schemeCode]);
  if(!schemes.length){const[scheme]=await db.execute<ResultSetHeader>("INSERT INTO accounting_schemes(code,domain_code,condition_invoice_type,condition_invoice_origin,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) SELECT ?,'VENTES','other','DELIVERY_COMPLEMENT','INVOICE_ISSUED','Qualification service livraison fictive',journal_id,1,'2026-01-01','2026-01-01','ACTIVE',75 FROM accounting_schemes WHERE id=13",[schemeCode]);assert.equal(scheme.affectedRows,1);
   await db.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) SELECT ?,line_order,side,amount_component,account_source,account_id,label FROM accounting_scheme_lines WHERE scheme_id=13',[scheme.insertId]);}
  await discover();const[payments]=await db.query<RowDataPacket[]>("SELECT id FROM payments WHERE invoice_id=? AND status='confirmed'",[serviceInvoiceId]);assert.equal(payments.length,1);
  for(const sourceKey of [`INVOICE_ISSUED:${serviceInvoiceId}`,`PAYMENT_CONFIRMED:${payments[0]!.id}`]){
   const[events]=await db.query<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=?',[sourceKey]);assert.equal(events.length,1,sourceKey);
   const posted=await processEvent(String(events[0]!.id),'75');assert.equal(posted.status,'POSTED',`${sourceKey}: ${JSON.stringify(posted)}`);
   const[entries]=await db.query<RowDataPacket[]>("SELECT e.id,SUM(l.debit) debit,SUM(l.credit) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' GROUP BY e.id",[sourceKey]);assert.equal(entries.length,1);assert.equal(Number(entries[0]!.debit),100000);assert.equal(Number(entries[0]!.credit),100000);
  }
 }finally{await db.end();await pool.end()}
});
