import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';

test('VTE-MULTI comptabilité : facture et deux règlements, écritures équilibrées sans doublon sur schémas fictifs',{
 skip:process.env.MULTI_VEHICLE_ACCOUNTING_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[invoices]=await db.query<RowDataPacket[]>("SELECT i.id,i.total FROM invoices i JOIN sale_items si ON si.sale_id=i.sale_id WHERE si.vehicle_id=45 AND i.status='paid' LIMIT 1");
  assert.equal(invoices.length,1);const invoiceId=String(invoices[0]!.id);
  const[payments]=await db.query<RowDataPacket[]>("SELECT id,amount FROM payments WHERE invoice_id=? AND status='confirmed' ORDER BY id",[invoiceId]);
  assert.equal(payments.length,2);
  const code='QUALMULTI_20261210_NEW';
  const[schemas]=await db.query<RowDataPacket[]>('SELECT id,event_type,agency_id,condition_vehicle_nature,effective_from,status FROM accounting_schemes WHERE code=?',[code]);
  if(!schemas.length){
   const[created]=await db.execute<ResultSetHeader>("INSERT INTO accounting_schemes(code,domain_code,condition_invoice_type,condition_vehicle_nature,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) SELECT ?,'VENTES','vehicle','NEW','INVOICE_ISSUED','Qualification multivéhicule fictive',journal_id,1,'2026-01-01','2026-01-01','ACTIVE',75 FROM accounting_schemes WHERE id=11",[code]);
   assert.equal(created.affectedRows,1);
   await db.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) SELECT ?,line_order,side,amount_component,account_source,account_id,label FROM accounting_scheme_lines WHERE scheme_id=11',[created.insertId]);
  }else{
   assert.equal(schemas.length,1);assert.equal(schemas[0]!.event_type,'INVOICE_ISSUED');assert.equal(Number(schemas[0]!.agency_id),1);assert.equal(schemas[0]!.condition_vehicle_nature,'NEW');assert.equal(schemas[0]!.status,'ACTIVE');
  }
  const paymentCode='QUALMULTI_20261210_PAYMENT';
  const[paymentSchemas]=await db.query<RowDataPacket[]>('SELECT id,event_type,agency_id,status FROM accounting_schemes WHERE code=?',[paymentCode]);
  if(!paymentSchemas.length){
   const[created]=await db.execute<ResultSetHeader>("INSERT INTO accounting_schemes(code,domain_code,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) SELECT ?,'VENTES','PAYMENT_CONFIRMED','Qualification règlements fictifs',journal_id,1,'2026-01-01','2026-01-01','ACTIVE',75 FROM accounting_schemes WHERE id=11",[paymentCode]);
   assert.equal(created.affectedRows,1);
   await db.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,1,'DEBIT','AMOUNT','TREASURY',NULL,'Trésorerie'),(?,2,'CREDIT','AMOUNT','FIXED',16,'Client')",[created.insertId,created.insertId]);
  }else{assert.equal(paymentSchemas.length,1);assert.equal(paymentSchemas[0]!.event_type,'PAYMENT_CONFIRMED');assert.equal(Number(paymentSchemas[0]!.agency_id),1);assert.equal(paymentSchemas[0]!.status,'ACTIVE')}
  const[mappings]=await db.query<RowDataPacket[]>("SELECT id,accounting_account_id FROM accounting_treasury_mappings WHERE treasury_account_id=14 AND agency_id=1 AND effective_from='2026-01-01' AND is_active=1");
  if(!mappings.length)await db.execute("INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,is_active,created_by) VALUES(14,18,1,'2026-01-01',1,75)");
  else{assert.equal(mappings.length,1);assert.equal(Number(mappings[0]!.accounting_account_id),18)}
  await discover();
  for(const sourceKey of [`INVOICE_ISSUED:${invoiceId}`,...payments.map(payment=>`PAYMENT_CONFIRMED:${payment.id}`)]){
   const[events]=await db.query<RowDataPacket[]>('SELECT id,status FROM accounting_integration_events WHERE source_key=?',[sourceKey]);
   assert.equal(events.length,1,sourceKey);
   const eventId=String(events[0]!.id);
   const posted=await processEvent(eventId,'75');
   assert.equal(posted.status,'POSTED',`${sourceKey}: ${JSON.stringify(posted)}`);
   const replay=await processEvent(eventId,'75');
   assert.equal(replay.status,'POSTED');assert.equal(replay.duplicate,true);
   const[entries]=await db.query<RowDataPacket[]>("SELECT e.id,ROUND(SUM(l.debit),2) debit,ROUND(SUM(l.credit),2) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' GROUP BY e.id",[sourceKey]);
   assert.equal(entries.length,1,sourceKey);assert.equal(Number(entries[0]!.debit),Number(entries[0]!.credit),sourceKey);
   if(sourceKey===`INVOICE_ISSUED:${invoiceId}`)assert.equal(Number(entries[0]!.debit),Number(invoices[0]!.total));
  }
  const[totals]=await db.query<RowDataPacket[]>('SELECT SUM(amount) total FROM payments WHERE invoice_id=? AND status=\'confirmed\'',[invoiceId]);
  assert.equal(Number(totals[0]!.total),Number(invoices[0]!.total));
 }finally{await db.end();await pool.end()}
});
