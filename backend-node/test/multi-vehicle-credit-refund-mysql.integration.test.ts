import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {createMultiVehicleClearedFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_CREDIT_REFUND_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI avoir partiel ventilé sur un VIN et remboursement partiel sans doublon',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleClearedFixture();
 const{invoiceId,agencyId,actor}=fixture;
 const[items]=await pool.execute<RowDataPacket[]>('SELECT id,vehicle_id,vehicle_nature_snapshot FROM invoice_items WHERE invoice_id=? ORDER BY id',[invoiceId]);
 assert.equal(items.length,3);assert.ok(items.every(item=>item.vehicle_nature_snapshot==='NEW'));
 const[payments]=await pool.execute<RowDataPacket[]>("SELECT id,amount FROM payments WHERE invoice_id=? AND status='confirmed' ORDER BY id",[invoiceId]);assert.equal(payments.length,2);
 const amount=100000,noteBody={amount,reason:'Correction fictive partielle d’un seul VIN',issueDate:new Date().toISOString().slice(0,10),idempotencyKey:randomUUID(),allocations:[{invoiceItemId:String(items[0]!.id),grossHt:amount,discountAmount:0,taxAmount:0}]};
 const note=await fixture.auth(fixture.api.post(`/api/invoices/${invoiceId}/credit-notes`)).send(noteBody);
 assert.ok([200,201].includes(note.status),note.text);const creditNoteId=String(note.body.id);
 const[allocation]=await pool.execute<RowDataPacket[]>('SELECT invoice_item_id,total_amount,economic_nature FROM customer_credit_allocations WHERE credit_note_id=?',[creditNoteId]);
 assert.equal(allocation.length,1);assert.equal(String(allocation[0]!.invoice_item_id),String(items[0]!.id));assert.equal(Number(allocation[0]!.total_amount),amount);assert.equal(allocation[0]!.economic_nature,'VEHICLE_NEW');
 const refundBody={creditNoteId,amount,reason:'Remboursement fictif de l’avoir partiel',idempotencyKey:randomUUID()};
 const refund=await fixture.auth(fixture.api.post(`/api/payments/${payments[0]!.id}/refund`)).send(refundBody);
 assert.ok([200,201].includes(refund.status),refund.text);
 const replay=await fixture.auth(fixture.api.post(`/api/payments/${payments[0]!.id}/refund`)).send(refundBody);
 assert.equal(replay.status,200,replay.text);assert.equal(String(replay.body.id),String(refund.body.id));
 const[totals]=await pool.execute<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM credit_notes WHERE invoice_id=? AND status IN ('issued','applied')) credit_count,(SELECT COUNT(*) FROM payment_refunds WHERE invoice_id=?) refund_count,i.total,i.amount_paid,i.balance_due FROM invoices i WHERE i.id=?",[invoiceId,invoiceId,invoiceId]);
 assert.equal(Number(totals[0]!.credit_count),1);assert.equal(Number(totals[0]!.refund_count),1);assert.equal(Number(totals[0]!.amount_paid),Number(totals[0]!.total)-amount);assert.equal(Number(totals[0]!.balance_due),0);
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const stamp=fixture.suffix,yearCode=String(new Date().getFullYear()),from=`${yearCode}-01-01`,to=`${yearCode}-12-31`;
 const year=await add("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`MCY${stamp}`,`Exercice avoir ${stamp}`,from,to,actor.userId]);
 await add("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[year,`Période ${stamp}`,from,to]);
 const journal=await add("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`MCJ${stamp}`,`Journal ${stamp}`,actor.userId]);
 const account=async(klass:number,label:string)=>add('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${label}${stamp}`.slice(0,20),`Compte ${label} ${stamp}`,klass,klass===7?'MANAGEMENT':'BALANCE_SHEET',actor.userId]);
 const receivable=await account(4,'CLI'),revenue=await account(7,'VN'),cash=await account(5,'CAI');
 await pool.execute('INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,is_active,created_by) VALUES(?,?,?,?,TRUE,?)',[fixture.treasuryAccountId,cash,agencyId,from,actor.userId]);
 for(const[eventType,name,lines]of [
  ['CREDIT_NOTE_ISSUED','Avoir multivéhicule fictif',[[1,'DEBIT','VEHICLE_NEW_HT','FIXED',revenue,'Retour VN'],[2,'CREDIT','TOTAL','FIXED',receivable,'Client']]],
  ['PAYMENT_REFUNDED','Remboursement fictif',[[1,'DEBIT','AMOUNT','FIXED',receivable,'Client'],[2,'CREDIT','AMOUNT','TREASURY',null,'Trésorerie']]],
 ] as const){
  const scheme=await add("INSERT INTO accounting_schemes(code,domain_code,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) VALUES(?,'VENTES',?,?,?,?,?,?,'ACTIVE',?)",[`MCS${randomUUID().slice(0,8)}`,eventType,name,journal,agencyId,from,from,actor.userId]);
  for(const[lineOrder,side,component,source,accountId,label]of lines)await pool.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,?,?,?)',[scheme,lineOrder,side,component,source,accountId,label]);
 }
 await pool.execute('UPDATE accounting_automation_control SET enabled=TRUE,started_at=? WHERE id=1',[from]);
 await discover();
 for(const sourceKey of [`CREDIT_NOTE_ISSUED:${creditNoteId}`,`PAYMENT_REFUNDED:${refund.body.id}`]){
  const[events]=await pool.execute<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=?',[sourceKey]);assert.equal(events.length,1,sourceKey);
  const posted=await processEvent(String(events[0]!.id),actor.userId);assert.equal(posted.status,'POSTED',`${sourceKey}: ${JSON.stringify(posted)}`);
  const replayAccounting=await processEvent(String(events[0]!.id),actor.userId);assert.equal(replayAccounting.status,'POSTED');assert.equal(replayAccounting.duplicate,true);
  const[entries]=await pool.execute<RowDataPacket[]>("SELECT e.id,SUM(l.debit) debit,SUM(l.credit) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' GROUP BY e.id",[sourceKey]);assert.equal(entries.length,1);assert.equal(Number(entries[0]!.debit),amount);assert.equal(Number(entries[0]!.credit),amount);
 }
 for(const[sourceKey,label]of [[`credit-note:${creditNoteId}:issued:v1`,/avoir/i],[`payment-refund:${refund.body.id}:finalized:v1`,/remboursement/i]] as const){
  const[archives]=await pool.execute<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[sourceKey]);assert.equal(archives.length,1);
  const pdf=await readDocumentFile(String(archives[0]!.file_url),String(archives[0]!.file_hash));assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  const extracted=spawnSync('pdftotext',['-layout','-','-'],{input:pdf,maxBuffer:2_000_000});assert.equal(extracted.status,0,extracted.stderr.toString());assert.match(extracted.stdout.toString('utf8'),label);
 }
});
