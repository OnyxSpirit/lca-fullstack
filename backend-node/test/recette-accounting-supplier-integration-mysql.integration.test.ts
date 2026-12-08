import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {auxiliaries} from '../src/modules/accounting/accounting-advanced.service.js';
import {reverse} from '../src/modules/accounting/accounting-entry.service.js';

test('facture fournisseur : tiers automatique, dette auxiliaire, agence et contrepassation',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),c=await pool.getConnection();let agencyId='',otherAgencyId='',userId='',supplierId='',invoiceId='',payableId='';
 let setupFailed=false;try{await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Fournisseur ${stamp}`,`S${stamp}`]);
  const[a]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`S${stamp}`]);agencyId=String(a.insertId);
  const[o]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Autre agence ${stamp}`,`U${stamp}`]);otherAgencyId=String(o.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Fournisseur',`supplier-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[s]:any=await c.execute('INSERT INTO suppliers(name,code) VALUES(?,?)',[`Fournisseur ${stamp}`,`FS${stamp}`]);supplierId=String(s.insertId);
  const[i]:any=await c.execute("INSERT INTO supplier_invoices(supplier_id,agency_id,concession_id,supplier_reference,invoice_date,received_date,due_date,currency_code,subtotal,tax_total,total,status,created_by) VALUES(?,?,?,?,?,?,?,'XAF',250000,0,250000,'VALIDATED',?)",[supplierId,agencyId,co.insertId,`SF-${stamp}`,'2026-10-15','2026-10-15','2026-11-15',userId]);invoiceId=String(i.insertId);
  const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`S${stamp}`,`Exercice ${stamp}`,'2026-01-01','2026-12-31',userId]);
  await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[y.insertId,`Période ${stamp}`,'2026-01-01','2026-12-31']);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'PURCHASES',TRUE,?)",[`S${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);
  let expenseId='';for(const[index,klass,kind]of [[1,6,'MANAGEMENT'],[2,4,'BALANCE_SHEET']]as const){const[acc]:any=await c.execute('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${index}${stamp}`.slice(0,20),`Compte ${index} ${stamp}`,klass,kind,userId]);if(index===1)expenseId=String(acc.insertId);else payableId=String(acc.insertId)}
  const[scheme]:any=await c.execute("INSERT INTO accounting_schemes(domain_code,event_type,name,journal_id,agency_id,effective_from,status,created_by) VALUES('ACHATS','SUPPLIER_INVOICE_VALIDATED',?,?,?,'2026-01-01','ACTIVE',?)",[`Fournisseurs ${stamp}`,j.insertId,agencyId,userId]);
  await c.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,1,'DEBIT','TOTAL','FIXED',?,'Charge'),(?,2,'CREDIT','TOTAL','FIXED',?,'Fournisseur')",[scheme.insertId,expenseId,scheme.insertId,payableId]);
  await c.commit();
 }catch(error){setupFailed=true;await c.rollback();throw error}finally{c.release();if(setupFailed)await pool.end()}
 try{
  await pool.execute('UPDATE accounting_automation_control SET started_at=DATE_SUB(NOW(),INTERVAL 1 DAY),enabled=TRUE WHERE id=1');await discover();
  const[events]:any=await pool.execute('SELECT id FROM accounting_integration_events WHERE source_key=?',[`SUPPLIER_INVOICE_VALIDATED:${invoiceId}`]);assert.equal(events.length,1);
  const eventId=String(events[0].id),posted=await processEvent(eventId,userId);assert.equal(posted.status,'POSTED');assert.equal((await processEvent(eventId,userId)).duplicate,true);
  const[entries]:any=await pool.execute('SELECT id,third_party_type,third_party_id,third_party_name FROM accounting_entries WHERE source_key=?',[`SUPPLIER_INVOICE_VALIDATED:${invoiceId}`]);assert.equal(entries.length,1);assert.equal(entries[0].third_party_type,'SUPPLIER');assert.equal(String(entries[0].third_party_id),supplierId);
  const permissions=new Map([['accounting.balance.view','AGENCY'],['accounting.entry.reverse','AGENCY']]);
  const r={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},query:{from:'2026-01-01',to:'2026-12-31'},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
  const auxiliary=await auxiliaries(r);assert.equal(Number(auxiliary.items.find(row=>String(row.thirdPartyId)===supplierId&&String(row.accountNumber).startsWith('4'))?.closing),-250000);
  const outsider={...r,agencyRbac:{...r.agencyRbac,activeAgencyId:otherAgencyId}} as Request;assert.equal((await auxiliaries(outsider)).items.some(row=>String(row.thirdPartyId)===supplierId),false);
  const reversal=await reverse(r,String(entries[0].id),{reason:'Contrepassation de qualification fournisseur',accountingDate:'2026-10-15'});assert.ok(reversal.reversalId);
  const[reversed]:any=await pool.execute('SELECT third_party_type,third_party_id FROM accounting_entries WHERE id=?',[reversal.reversalId]);assert.equal(reversed[0].third_party_type,'SUPPLIER');assert.equal(String(reversed[0].third_party_id),supplierId);
  assert.equal(Number((await auxiliaries(r)).items.find(row=>String(row.thirdPartyId)===supplierId&&String(row.accountNumber).startsWith('4'))?.closing),0);
 }finally{await pool.end()}
});
