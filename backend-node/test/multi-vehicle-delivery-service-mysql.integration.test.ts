import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {lockActiveSaleInvoice} from '../src/modules/billing/sale-financial-gate.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {createMultiVehicleScheduledFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_DELIVERY_SERVICE_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI livraison : facture complémentaire distincte et solde global contrôlé',{skip:!enabled,timeout:120000},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const f=await createMultiVehicleScheduledFixture();const saleId=f.saleId,deliveryId=f.deliveryIds[0];
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const catalogId=await add("INSERT INTO delivery_service_catalog(concession_id,code,name,default_unit_price,currency_code,tax_mode,tax_rate_snapshot,created_by) VALUES(?,?,?,100000,'XAF','TAX_EXEMPT',0,?)",[f.concessionId,`MDS${f.suffix}`,'Préparation complémentaire fictive',f.actor.userId]);
 const service=await f.auth(f.api.post(`/api/deliveries/${deliveryId}/services`)).send({catalogServiceId:catalogId,quantity:1,clientRequestId:randomUUID()});assert.ok([200,201].includes(service.status),service.text);const serviceInvoiceId=String(service.body.invoiceId);
 const archived=await f.auth(f.api.post(`/api/invoices/${serviceInvoiceId}/archive`));assert.equal(archived.status,200,archived.text);
 const[invoices]=await pool.execute<RowDataPacket[]>("SELECT id,invoice_type,total,balance_due FROM invoices WHERE sale_id=? AND status<>'cancelled' ORDER BY id",[saleId]);assert.equal(invoices.filter(row=>row.invoice_type==='vehicle').length,1);assert.equal(invoices.filter(row=>row.invoice_type==='other').length,1);assert.equal(Number(invoices.find(row=>String(row.id)===serviceInvoiceId)!.total),100000);
 const gate=await pool.getConnection();try{await assert.rejects(()=>lockActiveSaleInvoice(gate,saleId,'delivery'),(error:unknown)=>typeof error==='object'&&error!==null&&'status' in error&&error.status===409)}finally{gate.release()}
 const[archives]=await pool.execute<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`invoice:${serviceInvoiceId}:issued:v2`]);assert.equal(archives.length,1);
 const pdf=await readDocumentFile(String(archives[0]!.file_url),String(archives[0]!.file_hash));const extracted=spawnSync('pdftotext',['-layout','-','-'],{input:pdf,maxBuffer:2_000_000});assert.equal(extracted.status,0,extracted.stderr.toString());assert.match(extracted.stdout.toString('utf8'),/Préparation complémentaire fictive/);
 const paid=await f.auth(f.api.post(`/api/invoices/${serviceInvoiceId}/payments`)).send({paymentMethodId:f.methodId,treasuryAccountId:f.treasuryAccountId,amount:100000,idempotencyKey:randomUUID()});assert.equal(paid.status,201,paid.text);
 const cleared=await pool.getConnection();try{const eligible=await lockActiveSaleInvoice(cleared,saleId,'delivery');assert.equal(eligible.financiallyCleared,true)}finally{cleared.release()}
 const[payments]=await pool.execute<RowDataPacket[]>("SELECT id FROM payments WHERE invoice_id=? AND status='confirmed'",[serviceInvoiceId]);assert.equal(payments.length,1);
 const year=String(new Date().getFullYear()),from=`${year}-01-01`,to=`${year}-12-31`;
 const fiscal=await add("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`MDY${f.suffix}`,`Exercice ${f.suffix}`,from,to,f.actor.userId]);await add("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[fiscal,`Période ${f.suffix}`,from,to]);
 const journal=await add("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`MDJ${f.suffix}`,`Journal ${f.suffix}`,f.actor.userId]);
 const account=async(klass:number,label:string)=>add('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${label}${f.suffix}`.slice(0,20),`Compte ${label}`,klass,klass===7?'MANAGEMENT':'BALANCE_SHEET',f.actor.userId]);
 const receivable=await account(4,'CLI'),revenue=await account(7,'SRV'),cash=await account(5,'CAI');
 await pool.execute('INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,is_active,created_by) VALUES(?,?,?,?,TRUE,?)',[f.treasuryAccountId,cash,f.agencyId,from,f.actor.userId]);
 const scheme=async(eventType:string,invoiceType:string|null,origin:string|null,lines:Array<[string,string,string,string|null,string]>)=>{const id=await add("INSERT INTO accounting_schemes(code,domain_code,condition_invoice_type,condition_invoice_origin,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) VALUES(?,'VENTES',?,?,?,?,?, ?,?,?,'ACTIVE',?)",[`MDS${randomUUID().slice(0,8)}`,invoiceType,origin,eventType,`Schéma ${f.suffix}`,journal,f.agencyId,from,from,f.actor.userId]);for(const[index,[side,component,source,accountId,label]]of lines.entries())await pool.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,?,?,?)',[id,index+1,side,component,source,accountId,label]);};
 await scheme('INVOICE_ISSUED','other','DELIVERY_COMPLEMENT',[['DEBIT','TOTAL','FIXED',receivable,'Client'],['CREDIT','TOTAL','FIXED',revenue,'Service']]);
 await scheme('PAYMENT_CONFIRMED',null,null,[['DEBIT','AMOUNT','TREASURY',null,'Caisse'],['CREDIT','AMOUNT','FIXED',receivable,'Client']]);
 await pool.execute('UPDATE accounting_automation_control SET enabled=TRUE,started_at=? WHERE id=1',[from]);await discover();
 for(const sourceKey of [`INVOICE_ISSUED:${serviceInvoiceId}`,`PAYMENT_CONFIRMED:${payments[0]!.id}`]){const[events]=await pool.execute<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=?',[sourceKey]);assert.equal(events.length,1,sourceKey);const posted=await processEvent(String(events[0]!.id),f.actor.userId);assert.equal(posted.status,'POSTED',`${sourceKey}: ${JSON.stringify(posted)}`);const replay=await processEvent(String(events[0]!.id),f.actor.userId);assert.equal(replay.status,'POSTED');assert.equal(replay.duplicate,true);const[entries]=await pool.execute<RowDataPacket[]>("SELECT e.id,SUM(l.debit) debit,SUM(l.credit) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' GROUP BY e.id",[sourceKey]);assert.equal(entries.length,1);assert.equal(Number(entries[0]!.debit),100000);assert.equal(Number(entries[0]!.credit),100000);}
});
