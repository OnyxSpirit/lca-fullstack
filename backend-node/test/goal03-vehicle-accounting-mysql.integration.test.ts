import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {processEvent} from '../src/modules/accounting/accounting-integration.service.js';

const enabled=process.env.GOAL03_VEHICLE_ACCOUNTING_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());
test('GOAL-03 : ventilation VN/VO mixte, complément de livraison et rejet de nature absente',{skip:!enabled,timeout:120000},async()=>{
 const stamp=randomUUID().slice(0,8).toUpperCase(),insert=async(sql:string,p:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,p))[0].insertId);
 const concession=await insert('INSERT INTO concessions(name,code) VALUES(?,?)',[`Vente ${stamp}`,`V${stamp}`]);
 const agency=await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,`Agence ${stamp}`,`VA${stamp}`]);
 const user=await insert('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agency,'Test','Vente',`vente-${stamp}@test.invalid`,'fixture']);
 const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`CLI${stamp}`,agency,'Client','Fictif',user]);
 const year=await insert("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,'2026-01-01','2026-12-31','OPEN',?)",[`Y${stamp}`,`Exercice ${stamp}`,user]);
 await insert("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,'2026-01-01','2026-12-31','OPEN')",[year,`Période ${stamp}`]);
 const journal=await insert("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`J${stamp}`,`Journal ${stamp}`,user]);
 const account=async(klass:number,tag:string)=>insert('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${tag}${stamp}`.slice(0,20),`Compte ${tag} ${stamp}`,klass,klass===4?'BALANCE_SHEET':'MANAGEMENT',user]);
 const receivable=await account(4,'CLI'),newRevenue=await account(7,'VN'),usedRevenue=await account(7,'VO'),deliveryRevenue=await account(7,'LIV');
 const scheme=async(origin:string,nature:string|null)=>insert("INSERT INTO accounting_schemes(domain_code,event_type,name,journal_id,agency_id,effective_from,status,condition_invoice_type,condition_vehicle_nature,condition_invoice_origin,created_by) VALUES('VENTES','INVOICE_ISSUED',?,?,?,'2026-01-01','ACTIVE','vehicle',?,?,?)",[`${origin} ${stamp}`,journal,agency,nature,origin,user]);
 const mixed=await scheme('STANDARD','MIXED');
 for(const[order,side,component,accountId]of [[1,'DEBIT','TOTAL',receivable],[2,'CREDIT','VEHICLE_NEW_HT',newRevenue],[3,'CREDIT','VEHICLE_USED_HT',usedRevenue]] as const)
  await pool.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,? ,\'FIXED\',?,?)',[mixed,order,side,component,accountId,component]);
 const delivery=await scheme('DELIVERY_COMPLEMENT',null);
 for(const[order,side,component,accountId]of [[1,'DEBIT','TOTAL',receivable],[2,'CREDIT','DELIVERY_HT',deliveryRevenue]] as const)
  await pool.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,? ,\'FIXED\',?,?)',[delivery,order,side,component,accountId,component]);
 const vehicle=async(tag:string,type:string)=>insert('INSERT INTO vehicles(agency_id,identity_brand,identity_model,vehicle_type,vin,stock_number) VALUES(?,?,?,?,?,?)',[agency,'Marque fictive','Modèle fictif',type,`${tag}${stamp}`.padEnd(17,'0'),`${tag}${stamp}`]);
 const vn=await vehicle('VN','new'),vo=await vehicle('VO','used');
 const invoice=async(tag:string,total:string)=>insert("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,due_date,subtotal,total,balance_due,currency_code,created_by) VALUES(?,?,?,'vehicle','issued','2026-11-01','2026-11-30',?,?,?,'XAF',?)",[`${tag}${stamp}`,customer,agency,total,total,total,user]);
 const mixedInvoice=await invoice('MIX','300');
 await pool.execute("INSERT INTO invoice_items(invoice_id,vehicle_id,vehicle_nature_snapshot,description,quantity,unit_price,line_total,source_type,source_id) VALUES(?,?,'NEW','VN fictif',1,100,100,'GOAL03_VN',?),(?,?,'USED','VO fictif',1,200,200,'GOAL03_VO',?)",[mixedInvoice,vn,Number(mixedInvoice)*10+1,mixedInvoice,vo,Number(mixedInvoice)*10+2]);
 const event=async(invoiceId:string,tag:string,total:string)=>insert("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,status,created_by) VALUES('INVOICE',?,'INVOICE_ISSUED',?,?,'2026-11-01','XAF',?,?,JSON_OBJECT('total',?),'PENDING',?)",[invoiceId,`INVOICE_ISSUED:${invoiceId}`,agency,`${tag}${stamp}`,`Facture ${tag}`,total,user]);
 const mixedEvent=await event(mixedInvoice,'MIX','300'),posted=await processEvent(mixedEvent,user);
 assert.equal(posted.status,'POSTED',JSON.stringify(posted));assert.equal((await processEvent(mixedEvent,user)).duplicate,true);
 const[ventilation]=await pool.execute<RowDataPacket[]>('SELECT account_id,SUM(credit) credit FROM accounting_entry_lines WHERE entry_id=? GROUP BY account_id',[posted.entryId]);
 assert.equal(Number(ventilation.find(x=>String(x.account_id)===newRevenue)?.credit),100);
 assert.equal(Number(ventilation.find(x=>String(x.account_id)===usedRevenue)?.credit),200);
 const deliveryInvoice=await invoice('LIV','50');
 await pool.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,line_total,source_type,source_id) VALUES(?,'Livraison fictive',1,50,50,'DELIVERY_SERVICE',?)",[deliveryInvoice,Number(deliveryInvoice)*10+3]);
 const deliveryEvent=await event(deliveryInvoice,'LIV','50'),deliveryPosted=await processEvent(deliveryEvent,user);
 assert.equal(deliveryPosted.status,'POSTED',JSON.stringify(deliveryPosted));
 const[deliveryLines]=await pool.execute<RowDataPacket[]>('SELECT credit FROM accounting_entry_lines WHERE entry_id=? AND account_id=?',[deliveryPosted.entryId,deliveryRevenue]);assert.equal(Number(deliveryLines[0]?.credit),50);
 const historicalInvoice=await invoice('OLD','10');
 await pool.execute("INSERT INTO invoice_items(invoice_id,vehicle_id,description,quantity,unit_price,line_total,source_type,source_id) VALUES(?,?,'Nature historique inconnue',1,10,10,'GOAL03_OLD',?)",[historicalInvoice,vn,Number(historicalInvoice)*10+4]);
 const historicalEvent=await event(historicalInvoice,'OLD','10'),blocked=await processEvent(historicalEvent,user);
 assert.equal(blocked.status,'REGULARIZE');assert.match(String(blocked.error),/Nature VN\/VO absente/);
});
