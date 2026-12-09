import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {pool} from '../src/config/database.js';
import {discover,processEvent,retry} from '../src/modules/accounting/accounting-integration.service.js';
import {ledger,balance,auxiliaries} from '../src/modules/accounting/accounting-advanced.service.js';

test('facture 30 M moins 0,5 M, deux règlements et relance après ouverture de période',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),c=await pool.getConnection();
 let agencyId='',userId='',customerId='',invoiceId='',futureInvoiceId='',paymentIds:string[]=[],journalId='',fiscalYearId='',customerAccount='',revenueAccount='',bankAccount='',treasuryId='',baseYear=0,futureYear=0,futureDate='';
 let setupFailed=false;try{await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Facture ${stamp}`,`I${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`I${stamp}`]);agencyId=String(ag.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Facture',`invoice-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[customer]:any=await c.execute('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`C-${stamp}`,agencyId,'Client','Référence',userId]);customerId=String(customer.insertId);
  const[latest]:any=await c.execute('SELECT MAX(YEAR(end_date)) latest FROM accounting_fiscal_years');baseYear=Math.max(2026,Number(latest[0].latest??2025)+1);
  const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'DRAFT',?)",[`I${stamp}`,`Exercice ${baseYear} ${stamp}`,`${baseYear}-01-01`,`${baseYear}-12-31`,userId]);fiscalYearId=String(y.insertId);
  await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[y.insertId,`Période ${baseYear} ${stamp}`,`${baseYear}-01-01`,`${baseYear}-12-31`]);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`I${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);journalId=String(j.insertId);
  for(const [index,klass,kind] of [[1,4,'BALANCE_SHEET'],[2,7,'MANAGEMENT'],[3,5,'BALANCE_SHEET']] as const){const[a]:any=await c.execute('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${index}${stamp}`.slice(0,20),`Compte ${index} ${stamp}`,klass,kind,userId]);if(index===1)customerAccount=String(a.insertId);else if(index===2)revenueAccount=String(a.insertId);else bankAccount=String(a.insertId)}
  const[t]:any=await c.execute("INSERT INTO treasury_accounts(concession_id,agency_id,code,name,account_type,currency_code,created_by) VALUES(?,?,?,?,'BANK','XAF',?)",[co.insertId,agencyId,`TR${stamp}`,`Banque ${stamp}`,userId]);treasuryId=String(t.insertId);
  await c.execute('INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,created_by) VALUES(?,?,?,?,?)',[treasuryId,bankAccount,agencyId,`${baseYear}-01-01`,userId]);
  const[method]:any=await c.execute('INSERT INTO payment_methods(name,code) VALUES(?,?)',[`Test ${stamp}`,`TEST${stamp}`]);
  const[inv]:any=await c.execute("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,created_by) VALUES(?,?,?,'manual','partially_paid',?,30000000,500000,0,29500000,19500000,'XAF',?)",[`FAC-${stamp}`,customerId,agencyId,`${baseYear}-11-12`,userId]);invoiceId=String(inv.insertId);
  for(const[index,value]of [9500000,500000].entries()){
   const[p]:any=await c.execute("INSERT INTO payments(payment_number,invoice_id,customer_id,payment_method_id,received_by,amount,payment_date,status) VALUES(?,?,?,?,?,?,?,'confirmed')",[`PAY${index}-${stamp}`,invoiceId,customerId,method.insertId,userId,value,`${baseYear}-11-13 12:00:00`]);paymentIds.push(String(p.insertId));
   await c.execute("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,payment_method_id,source_type,source_id,event_type,created_by) VALUES(?,'IN',?,'XAF',?,?,?, 'PAYMENT',?,'CONFIRMED',?)",[treasuryId,value,`${baseYear}-11-13`,`Encaissement ${index}`,method.insertId,String(p.insertId),userId]);
  }
  futureYear=baseYear+1;futureDate=`${futureYear}-01-15`;
  const[future]:any=await c.execute("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,created_by) VALUES(?,?,?,'manual','issued',?,1000,0,0,1000,1000,'XAF',?)",[`FUT-${stamp}`,customerId,agencyId,futureDate,userId]);futureInvoiceId=String(future.insertId);
  await c.commit();
 }catch(error){setupFailed=true;await c.rollback();throw error}finally{c.release();if(setupFailed)await pool.end()}
 try{
  await pool.execute('UPDATE accounting_automation_control SET started_at=DATE_SUB(NOW(),INTERVAL 1 DAY),enabled=TRUE WHERE id=1');
  assert.ok(await discover()>=4);
  const event=async(key:string)=>{const[rows]:any=await pool.execute('SELECT id,status FROM accounting_integration_events WHERE source_key=?',[key]);assert.equal(rows.length,1);return String(rows[0].id)};
  const invoiceEvent=await event(`INVOICE_ISSUED:${invoiceId}`);
  assert.equal((await processEvent(invoiceEvent,userId)).status,'REGULARIZE');
  const permissions=new Map([['accounting.integration.retry','AGENCY'],['accounting.ledger.view','AGENCY'],['accounting.balance.view','AGENCY']]);
  const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},query:{from:`${baseYear}-01-01`,to:`${baseYear}-12-31`},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
  const[schema]:any=await pool.execute("INSERT INTO accounting_schemes(domain_code,event_type,name,journal_id,agency_id,effective_from,status,created_by) VALUES('VENTES','INVOICE_ISSUED',?,?,?,?,'ACTIVE',?)",[`Factures ${stamp}`,journalId,agencyId,`${baseYear}-01-01`,userId]);
  await pool.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,1,'DEBIT','TOTAL','FIXED',?,'Client'),(?,2,'CREDIT','SUBTOTAL','FIXED',?,'Vente')",[schema.insertId,customerAccount,schema.insertId,revenueAccount]);
  const[receiptSchema]:any=await pool.execute("INSERT INTO accounting_schemes(domain_code,event_type,name,journal_id,agency_id,effective_from,status,created_by) VALUES('VENTES','PAYMENT_CONFIRMED',?,?,?,?,'ACTIVE',?)",[`Règlements ${stamp}`,journalId,agencyId,`${baseYear}-01-01`,userId]);
  await pool.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,1,'DEBIT','AMOUNT','TREASURY',NULL,'Banque'),(?,2,'CREDIT','AMOUNT','FIXED',?,'Client')",[receiptSchema.insertId,receiptSchema.insertId,customerAccount]);
  assert.equal((await retry(request,invoiceEvent)).status,'REGULARIZE');
  const[beforeOpen]:any=await pool.execute('SELECT COUNT(*) total FROM accounting_entries WHERE source_key=?',[`INVOICE_ISSUED:${invoiceId}`]);assert.equal(Number(beforeOpen[0].total),0);
  await pool.execute("UPDATE accounting_fiscal_years SET status='OPEN' WHERE id=?",[fiscalYearId]);
  assert.equal((await retry(request,invoiceEvent)).status,'POSTED');
  assert.equal((await processEvent(invoiceEvent,userId)).duplicate,true);
  for(const paymentId of paymentIds){const id=await event(`PAYMENT_CONFIRMED:${paymentId}`);assert.equal((await processEvent(id,userId)).status,'POSTED');assert.equal((await processEvent(id,userId)).duplicate,true)}
  const[entryRows]:any=await pool.execute("SELECT source_type,source_id,third_party_id,COUNT(*) total FROM accounting_entries WHERE (source_type='INVOICE' AND source_id=?) OR (source_type='PAYMENT' AND source_id IN (?,?)) GROUP BY source_type,source_id,third_party_id",[invoiceId,...paymentIds]);assert.equal(entryRows.length,3);assert.ok(entryRows.every((row:any)=>Number(row.total)===1&&String(row.third_party_id)===customerId));
  const[invoice]:any=await pool.execute('SELECT subtotal,discount_total,tax_total,total,balance_due FROM invoices WHERE id=?',[invoiceId]);assert.equal(Number(invoice[0].subtotal)-Number(invoice[0].discount_total)+Number(invoice[0].tax_total),29500000);assert.equal(Number(invoice[0].balance_due),19500000);
  const[paid]:any=await pool.execute('SELECT SUM(amount) total FROM payments WHERE invoice_id=? AND status=\'confirmed\'',[invoiceId]);assert.equal(Number(paid[0].total),10000000);assert.equal(Number(invoice[0].total)-Number(paid[0].total),19500000);
  const[customerLedger]:any=await pool.execute("SELECT SUM(l.debit-l.credit) balance FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id WHERE e.agency_id=? AND l.account_id=? AND e.source_type IN('INVOICE','PAYMENT')",[agencyId,customerAccount]);assert.equal(Number(customerLedger[0].balance),19500000);
  assert.equal(Number((await auxiliaries(request)).items.find(row=>String(row.thirdPartyId)===customerId&&String(row.accountNumber).startsWith('4'))?.closing),19500000);
  const balanceRows=await balance(request);assert.equal(Number(balanceRows.items.find(row=>String(row.accountId)===customerAccount)?.closing),19500000);
  const ledgerRows=await ledger(request);assert.equal(ledgerRows.items.filter(row=>String(row.accountId)===customerAccount).length,3);
  const futureEvent=await event(`INVOICE_ISSUED:${futureInvoiceId}`);assert.equal((await processEvent(futureEvent,userId)).status,'REGULARIZE');
  const[year]:any=await pool.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`F${stamp}`,`Exercice ${futureYear} ${stamp}`,`${futureYear}-01-01`,`${futureYear}-12-31`,userId]);
  await pool.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[year.insertId,`Période ${futureYear} ${stamp}`,`${futureYear}-01-01`,`${futureYear}-12-31`]);
  assert.equal((await retry(request,futureEvent)).status,'POSTED');assert.equal((await processEvent(futureEvent,userId)).duplicate,true);
  const[futureEntries]:any=await pool.execute('SELECT COUNT(*) total FROM accounting_entries WHERE source_key=?',[`INVOICE_ISSUED:${futureInvoiceId}`]);assert.equal(Number(futureEntries[0].total),1);
 }finally{await pool.end()}
});
