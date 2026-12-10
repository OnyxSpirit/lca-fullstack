import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI avoir partiel ventilé sur un VIN et remboursement partiel sans doublon',{
 skip:process.env.MULTI_VEHICLE_CREDIT_REFUND_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const invoiceId='143';
  const[items]=await db.query<RowDataPacket[]>('SELECT id,vehicle_id,vehicle_nature_snapshot FROM invoice_items WHERE invoice_id=? ORDER BY id',[invoiceId]);assert.equal(items.length,3);
  const[payments]=await db.query<RowDataPacket[]>("SELECT id,amount FROM payments WHERE invoice_id=? AND status='confirmed' ORDER BY id",[invoiceId]);assert.equal(payments.length,2);
  const token=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',permissions:['billing.invoice.cancel','billing.payment.refund','billing.payment.view','billing.invoice.view'].map(code=>({code,scope:'AGENCY'}))});
  const noteBody={amount:100000,reason:'Correction fictive partielle d’un seul VIN',issueDate:new Date().toISOString().slice(0,10),idempotencyKey:'MULTI-CREDIT-143-20261210',allocations:[{invoiceItemId:String(items[0]!.id),grossHt:100000,discountAmount:0,taxAmount:0}]};
  const note=await request(createApp()).post(`/api/invoices/${invoiceId}/credit-notes`).set('Authorization',`Bearer ${token}`).send(noteBody);
  assert.ok([200,201].includes(note.status),JSON.stringify(note.body));const creditNoteId=String(note.body.id);
  const[allocation]=await db.query<RowDataPacket[]>('SELECT invoice_item_id,total_amount,economic_nature FROM customer_credit_allocations WHERE credit_note_id=?',[creditNoteId]);assert.equal(allocation.length,1);assert.equal(String(allocation[0]!.invoice_item_id),String(items[0]!.id));assert.equal(Number(allocation[0]!.total_amount),100000);assert.equal(allocation[0]!.economic_nature,'VEHICLE_NEW');
  const refundBody={creditNoteId,amount:100000,reason:'Remboursement fictif de l’avoir partiel',idempotencyKey:'MULTI-REFUND-143-20261210'};
  const refund=await request(createApp()).post(`/api/payments/${payments[0]!.id}/refund`).set('Authorization',`Bearer ${token}`).send(refundBody);
  assert.ok([200,201].includes(refund.status),JSON.stringify(refund.body));
  const replay=await request(createApp()).post(`/api/payments/${payments[0]!.id}/refund`).set('Authorization',`Bearer ${token}`).send(refundBody);assert.equal(replay.status,200,JSON.stringify(replay.body));assert.equal(String(replay.body.id),String(refund.body.id));
  const[totals]=await db.query<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM credit_notes WHERE invoice_id=? AND status IN ('issued','applied')) credit_count,(SELECT COUNT(*) FROM payment_refunds WHERE invoice_id=?) refund_count,i.total,i.amount_paid,i.balance_due FROM invoices i WHERE i.id=?",[invoiceId,invoiceId,invoiceId]);
  assert.equal(Number(totals[0]!.credit_count),1);assert.equal(Number(totals[0]!.refund_count),1);assert.equal(Number(totals[0]!.amount_paid),Number(totals[0]!.total)-100000);assert.equal(Number(totals[0]!.balance_due),0);
  for(const[key,eventType,name,lines]of [
   ['QUALMULTI_20261210_CREDIT','CREDIT_NOTE_ISSUED','Avoir multivéhicule fictif',[[1,'DEBIT','VEHICLE_NEW_HT','FIXED',27,'Retour VN'],[2,'CREDIT','TOTAL','FIXED',16,'Client']]],
   ['QUALMULTI_20261210_REFUND','PAYMENT_REFUNDED','Remboursement fictif',[[1,'DEBIT','AMOUNT','FIXED',16,'Client'],[2,'CREDIT','AMOUNT','TREASURY',null,'Trésorerie']]],
  ] as const){
   const[existing]=await db.query<RowDataPacket[]>('SELECT id,event_type,status FROM accounting_schemes WHERE code=?',[key]);
   if(!existing.length){const[scheme]=await db.execute<ResultSetHeader>("INSERT INTO accounting_schemes(code,domain_code,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) SELECT ?,'VENTES',?,?,journal_id,1,'2026-01-01','2026-01-01','ACTIVE',75 FROM accounting_schemes WHERE id=11",[key,eventType,name]);assert.equal(scheme.affectedRows,1);
    for(const[lineOrder,side,component,source,accountId,label]of lines)await db.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,?,?,?)',[scheme.insertId,lineOrder,side,component,source,accountId,label]);
   }else{assert.equal(existing.length,1);assert.equal(existing[0]!.event_type,eventType);assert.equal(existing[0]!.status,'ACTIVE')}
  }
  const[mapping]=await db.query<RowDataPacket[]>("SELECT id FROM accounting_treasury_mappings WHERE treasury_account_id=14 AND agency_id=1 AND effective_from='2026-01-01' AND is_active=1");
  if(!mapping.length)await db.execute("INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,is_active,created_by) VALUES(14,18,1,'2026-01-01',1,75)");
  await discover();
  for(const sourceKey of [`CREDIT_NOTE_ISSUED:${creditNoteId}`,`PAYMENT_REFUNDED:${refund.body.id}`]){
   const[events]=await db.query<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=?',[sourceKey]);assert.equal(events.length,1,sourceKey);
   const posted=await processEvent(String(events[0]!.id),'75');assert.equal(posted.status,'POSTED',`${sourceKey}: ${JSON.stringify(posted)}`);
   const replayAccounting=await processEvent(String(events[0]!.id),'75');assert.equal(replayAccounting.status,'POSTED');assert.equal(replayAccounting.duplicate,true);
   const[entries]=await db.query<RowDataPacket[]>("SELECT e.id,SUM(l.debit) debit,SUM(l.credit) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' GROUP BY e.id",[sourceKey]);assert.equal(entries.length,1);assert.equal(Number(entries[0]!.debit),100000);assert.equal(Number(entries[0]!.credit),100000);
  }
  for(const[sourceKey,label]of [[`credit-note:${creditNoteId}:issued:v1`,/avoir/i],[`payment-refund:${refund.body.id}:finalized:v1`,/remboursement/i]] as const){
   const[archives]=await db.query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[sourceKey]);assert.equal(archives.length,1);
   const pdf=await readDocumentFile(String(archives[0]!.file_url),archives[0]!.file_hash);assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
   const extracted=spawnSync('pdftotext',['-layout','-','-'],{input:pdf,maxBuffer:2_000_000});assert.equal(extracted.status,0,extracted.stderr.toString());assert.match(extracted.stdout.toString('utf8'),label);
  }
 }finally{await db.end();await pool.end()}
});
