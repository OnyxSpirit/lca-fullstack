import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI TVA 18 % : avoir partiel sur un VIN, remboursement et centimes conservés',{
 skip:process.env.MULTI_VEHICLE_TAX_CREDIT_REFUND_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const invoiceId='146';const[header]=await db.query<RowDataPacket[]>('SELECT sale_id,status,total,tax_total FROM invoices WHERE id=?',[invoiceId]);assert.equal(header.length,1);assert.ok(Number(header[0]!.tax_total)>0);
  const issuer=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',mockRbac:false});
  if(header[0]!.status==='draft'){const issued=await request(createApp()).patch(`/api/invoices/${invoiceId}/status`).set('Authorization',`Bearer ${issuer}`).send({status:'issued'});assert.equal(issued.status,200,JSON.stringify(issued.body))}
  const[paidBefore]=await db.query<RowDataPacket[]>("SELECT id FROM payments WHERE invoice_id=? AND status='confirmed' ORDER BY id",[invoiceId]);
  if(!paidBefore.length){const destinations=await request(createApp()).get(`/api/invoices/${invoiceId}/payment-destinations?paymentMethodId=1`).set('Authorization',`Bearer ${issuer}`);assert.equal(destinations.status,200,JSON.stringify(destinations.body));
   const paid=await request(createApp()).post(`/api/invoices/${invoiceId}/payments`).set('Authorization',`Bearer ${issuer}`).send({paymentMethodId:'1',treasuryAccountId:String(destinations.body.items[0].id),amount:Number(header[0]!.total),idempotencyKey:'MULTI-TAX-PAY-146-20261210'});assert.equal(paid.status,201,JSON.stringify(paid.body))}
  const[payments]=await db.query<RowDataPacket[]>("SELECT id,amount FROM payments WHERE invoice_id=? AND status='confirmed' ORDER BY id",[invoiceId]);assert.equal(payments.length,1);
  const[item]=await db.query<RowDataPacket[]>('SELECT id,vehicle_id,tax_amount FROM invoice_items WHERE invoice_id=? ORDER BY id LIMIT 1',[invoiceId]);assert.equal(item.length,1);assert.ok(Number(item[0]!.tax_amount)>180);
  const token=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',permissions:['billing.invoice.cancel','billing.payment.refund','billing.payment.view','billing.invoice.view'].map(code=>({code,scope:'AGENCY'}))});
  const note=await request(createApp()).post(`/api/invoices/${invoiceId}/credit-notes`).set('Authorization',`Bearer ${token}`).send({amount:1180,reason:'Avoir fiscal fictif sur un VIN',issueDate:new Date().toISOString().slice(0,10),idempotencyKey:'MULTI-TAX-CREDIT-146-20261210',allocations:[{invoiceItemId:String(item[0]!.id),grossHt:1000,discountAmount:0,taxAmount:180}]});assert.ok([200,201].includes(note.status),JSON.stringify(note.body));const noteId=String(note.body.id);
  const[allocation]=await db.query<RowDataPacket[]>('SELECT invoice_item_id,net_ht,tax_amount,total_amount FROM customer_credit_allocations WHERE credit_note_id=?',[noteId]);assert.equal(allocation.length,1);assert.equal(String(allocation[0]!.invoice_item_id),String(item[0]!.id));assert.equal(Number(allocation[0]!.net_ht),1000);assert.equal(Number(allocation[0]!.tax_amount),180);assert.equal(Number(allocation[0]!.total_amount),1180);
  const refund=await request(createApp()).post(`/api/payments/${payments[0]!.id}/refund`).set('Authorization',`Bearer ${token}`).send({creditNoteId:noteId,amount:1180,reason:'Remboursement fiscal fictif',idempotencyKey:'MULTI-TAX-REFUND-146-20261210'});assert.ok([200,201].includes(refund.status),JSON.stringify(refund.body));
  const[after]=await db.query<RowDataPacket[]>("SELECT i.total,i.tax_total,i.amount_paid,i.balance_due,(SELECT COUNT(*) FROM invoices x WHERE x.sale_id=i.sale_id AND x.invoice_type='vehicle' AND x.status<>'cancelled') vehicle_invoices,(SELECT COUNT(*) FROM payment_refunds pr WHERE pr.invoice_id=i.id) refunds FROM invoices i WHERE i.id=?",[invoiceId]);assert.equal(Number(after[0]!.total),Number(header[0]!.total));assert.equal(Number(after[0]!.tax_total),Number(header[0]!.tax_total));assert.equal(Number(after[0]!.amount_paid),Number(header[0]!.total)-1180);assert.equal(Number(after[0]!.balance_due),0);assert.equal(Number(after[0]!.vehicle_invoices),1);assert.equal(Number(after[0]!.refunds),1);
  for(const[code,side]of [['QUALMULTI_20261210_NEW','CREDIT'],['QUALMULTI_20261210_CREDIT','DEBIT']] as const){
   const[schemas]=await db.query<RowDataPacket[]>('SELECT id FROM accounting_schemes WHERE code=? AND agency_id=1 AND status=\'ACTIVE\'',[code]);assert.equal(schemas.length,1);
   const[lines]=await db.query<RowDataPacket[]>('SELECT id,account_id FROM accounting_scheme_lines WHERE scheme_id=? AND amount_component=\'TAX\'',[schemas[0]!.id]);
   if(!lines.length)await db.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,3,?,'TAX','FIXED',26,'TVA')",[schemas[0]!.id,side]);
   else{assert.equal(lines.length,1);assert.equal(Number(lines[0]!.account_id),26)}
  }
  await discover();
  for(const[sourceKey,expected]of [[`INVOICE_ISSUED:${invoiceId}`,Number(header[0]!.total)],[`PAYMENT_CONFIRMED:${payments[0]!.id}`,Number(header[0]!.total)],[`CREDIT_NOTE_ISSUED:${noteId}`,1180],[`PAYMENT_REFUNDED:${refund.body.id}`,1180]] as const){
   const[events]=await db.query<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=?',[sourceKey]);assert.equal(events.length,1,sourceKey);
   const posted=await processEvent(String(events[0]!.id),'75');assert.equal(posted.status,'POSTED',`${sourceKey}: ${JSON.stringify(posted)}`);
   const replayAccounting=await processEvent(String(events[0]!.id),'75');assert.equal(replayAccounting.status,'POSTED');assert.equal(replayAccounting.duplicate,true);
   const[entries]=await db.query<RowDataPacket[]>("SELECT e.id,SUM(l.debit) debit,SUM(l.credit) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' GROUP BY e.id",[sourceKey]);assert.equal(entries.length,1,sourceKey);assert.equal(Number(entries[0]!.debit),expected);assert.equal(Number(entries[0]!.credit),expected);
  }
  const[vinRows]=await db.query<RowDataPacket[]>('SELECT v.vin FROM invoice_items ii JOIN vehicles v ON v.id=ii.vehicle_id WHERE ii.invoice_id=?',[invoiceId]);assert.equal(vinRows.length,2);
  for(const[sourceKey,fragments]of [[`invoice:${invoiceId}:issued:v2`,['TVA 18 %','4 444 444,40 FCFA','29 135 802,19 FCFA',...vinRows.map(row=>String(row.vin))]],[`credit-note:${noteId}:issued:v1`,['Avoir client','1 180 FCFA']]] as const){
   const[archives]=await db.query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[sourceKey]);assert.equal(archives.length,1);
   const pdf=await readDocumentFile(String(archives[0]!.file_url),archives[0]!.file_hash);const extracted=spawnSync('pdftotext',['-layout','-','-'],{input:pdf,maxBuffer:2_000_000});assert.equal(extracted.status,0,extracted.stderr.toString());
   const content=extracted.stdout.toString('utf8');for(const fragment of fragments)assert.ok(content.includes(fragment),`${sourceKey} sans ${fragment}`);
  }
 }finally{await db.end();await pool.end()}
});
