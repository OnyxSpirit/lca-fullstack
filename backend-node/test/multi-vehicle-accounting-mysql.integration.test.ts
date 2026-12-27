import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {createMultiVehiclePayableFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_ACCOUNTING_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI comptabilité : facture et deux règlements, écritures équilibrées sans doublon sur schémas fictifs',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehiclePayableFixture();
 const{invoiceId,agencyId,actor}=fixture;
 const[invoices]=await pool.execute<RowDataPacket[]>('SELECT total,tax_total,balance_due FROM invoices WHERE id=?',[invoiceId]);
 assert.equal(invoices.length,1);
 const total=Number(invoices[0]!.balance_due),first=Math.floor(total/2);
 for(const amount of [first,total-first]){
  const paid=await fixture.auth(fixture.api.post(`/api/invoices/${invoiceId}/payments`)).send({paymentMethodId:fixture.methodId,treasuryAccountId:fixture.treasuryAccountId,amount,idempotencyKey:randomUUID()});
  assert.equal(paid.status,201,paid.text);
 }
 const[payments]=await pool.execute<RowDataPacket[]>("SELECT id,amount FROM payments WHERE invoice_id=? AND status='confirmed' ORDER BY id",[invoiceId]);assert.equal(payments.length,2);
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const stamp=fixture.suffix,yearCode=String(new Date().getFullYear()),from=`${yearCode}-01-01`,to=`${yearCode}-12-31`;
 const year=await add("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`MQY${stamp}`,`Exercice ${stamp}`,from,to,actor.userId]);
 await add("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[year,`Période ${stamp}`,from,to]);
 const journal=await add("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`MQJ${stamp}`,`Journal ${stamp}`,actor.userId]);
 const account=async(klass:number,label:string)=>add('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${label}${stamp}`.slice(0,20),`Compte ${label} ${stamp}`,klass,klass===7?'MANAGEMENT':'BALANCE_SHEET',actor.userId]);
 const receivable=await account(4,'CLI'),revenue=await account(7,'VN'),tax=await account(4,'TVA'),cash=await account(5,'CAI');
 await pool.execute('INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,is_active,created_by) VALUES(?,?,?,?,TRUE,?)',[fixture.treasuryAccountId,cash,agencyId,from,actor.userId]);
 const scheme=async(eventType:string,invoiceType:string|null,nature:string|null,lines:Array<[string,string,string,string|null,string]>)=>{
  const id=await add("INSERT INTO accounting_schemes(code,domain_code,event_type,name,journal_id,agency_id,effective_from,activation_date,status,condition_invoice_type,condition_vehicle_nature,created_by) VALUES(?,'VENTES',?,?,?, ?,?,?,'ACTIVE',?,?,?)",[`MQS${randomUUID().slice(0,8)}`,eventType,`Schéma ${stamp}`,journal,agencyId,from,from,invoiceType,nature,actor.userId]);
  for(const[index,[side,component,source,accountId,label]]of lines.entries())await pool.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,?,?,?)',[id,index+1,side,component,source,accountId,label]);
 };
 await scheme('INVOICE_ISSUED','vehicle','NEW',[['DEBIT','TOTAL','FIXED',receivable,'Client'],['CREDIT','VEHICLE_NEW_HT','FIXED',revenue,'Vente VN'],['CREDIT','TAX','FIXED',tax,'Taxe']]);
 await scheme('PAYMENT_CONFIRMED',null,null,[['DEBIT','AMOUNT','TREASURY',null,'Caisse'],['CREDIT','AMOUNT','FIXED',receivable,'Client réglé']]);
 await pool.execute("UPDATE accounting_automation_control SET enabled=TRUE,started_at=? WHERE id=1",[from]);
 await discover();
 for(const sourceKey of [`INVOICE_ISSUED:${invoiceId}`,...payments.map(payment=>`PAYMENT_CONFIRMED:${payment.id}`)]){
  const[events]=await pool.execute<RowDataPacket[]>('SELECT id,status FROM accounting_integration_events WHERE source_key=?',[sourceKey]);assert.equal(events.length,1,sourceKey);
  const posted=await processEvent(String(events[0]!.id),actor.userId);assert.equal(posted.status,'POSTED',`${sourceKey}: ${JSON.stringify(posted)}`);
  const replay=await processEvent(String(events[0]!.id),actor.userId);assert.equal(replay.status,'POSTED');assert.equal(replay.duplicate,true);
  const[entries]=await pool.execute<RowDataPacket[]>("SELECT e.id,ROUND(SUM(l.debit),2) debit,ROUND(SUM(l.credit),2) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' GROUP BY e.id",[sourceKey]);
  assert.equal(entries.length,1,sourceKey);assert.equal(Number(entries[0]!.debit),Number(entries[0]!.credit),sourceKey);
  if(sourceKey===`INVOICE_ISSUED:${invoiceId}`)assert.equal(Number(entries[0]!.debit),Number(invoices[0]!.total));
 }
 const[totals]=await pool.execute<RowDataPacket[]>("SELECT SUM(amount) total FROM payments WHERE invoice_id=? AND status='confirmed'",[invoiceId]);assert.equal(Number(totals[0]!.total),Number(invoices[0]!.total));
});
