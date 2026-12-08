import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {pool} from '../src/config/database.js';
import {applyHistoricalThirdParty,previewHistoricalThirdParties} from '../src/modules/accounting/accounting-third-party-backfill.service.js';

test('rattachement historique client et fournisseur : prévisualisation, agence, audit et idempotence',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),c=await pool.getConnection();
 let agencyId='',otherAgencyId='',userId='',entryId='',customerEntryId='',customerId='',unknownId='',supplierId='';
 try{
  await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Régularisation ${stamp}`,`R${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`R${stamp}`]);agencyId=String(ag.insertId);
  const[other]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Autre agence ${stamp}`,`S${stamp}`]);otherAgencyId=String(other.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Historique',`history-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[s]:any=await c.execute('INSERT INTO suppliers(name,code) VALUES(?,?)',[`Fournisseur ${stamp}`,`F${stamp}`]);supplierId=String(s.insertId);
  const[si]:any=await c.execute("INSERT INTO supplier_invoices(supplier_id,agency_id,concession_id,supplier_reference,invoice_date,received_date,due_date,currency_code,subtotal,tax_total,total,status,created_by) VALUES(?,?,?,?,?,?,?,'XAF',100000,0,100000,'VALIDATED',?)",[supplierId,agencyId,co.insertId,`F-${stamp}`,'2026-01-15','2026-01-15','2026-02-15',userId]);
  const[customer]:any=await c.execute('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`C-${stamp}`,agencyId,'Client','Historique',userId]);customerId=String(customer.insertId);
  const[invoice]:any=await c.execute("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,created_by) VALUES(?,?,?,'manual','issued','2026-01-15',100000,0,0,100000,100000,'XAF',?)",[`C-${stamp}`,customerId,agencyId,userId]);
  const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`H${stamp}`,`Exercice ${stamp}`,'2026-01-01','2026-12-31',userId]);
  const[p]:any=await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[y.insertId,`Période ${stamp}`,'2026-01-01','2026-12-31']);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'MISCELLANEOUS',TRUE,?)",[`H${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);
  const[entry]:any=await c.execute("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,entry_number,draft_reference,label,accounting_date,status,source_type,source_id,created_by) VALUES(?,?,?,?,?,?,?,'2026-01-15','POSTED','SUPPLIER_INVOICE',?,?)",[j.insertId,y.insertId,p.insertId,agencyId,`H-${stamp}`,`H-${stamp}`,'Facture fournisseur historique',si.insertId,userId]);entryId=String(entry.insertId);
  const[customerEntry]:any=await c.execute("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,entry_number,draft_reference,label,accounting_date,status,source_type,source_id,created_by) VALUES(?,?,?,?,?,?,?,'2026-01-15','POSTED','INVOICE',?,?)",[j.insertId,y.insertId,p.insertId,agencyId,`C-${stamp}`,`C-${stamp}`,'Facture client historique',invoice.insertId,userId]);customerEntryId=String(customerEntry.insertId);
  const[unknown]:any=await c.execute("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,entry_number,draft_reference,label,accounting_date,status,source_type,source_id,created_by) VALUES(?,?,?,?,?,?,?,'2026-01-15','POSTED','SUPPLIER_INVOICE',?,?)",[j.insertId,y.insertId,p.insertId,agencyId,`U-${stamp}`,`U-${stamp}`,'Source absente','999999999',userId]);unknownId=String(unknown.insertId);
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 try{
  const permissions=new Map([['accounting.balance.view','AGENCY'],['accounting.entry.update','AGENCY']]);
  const request={query:{page:'1',pageSize:'20'},user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
  const preview=await previewHistoricalThirdParties(request),certain=preview.items.find(item=>item.id===entryId),blocked=preview.items.find(item=>item.id===unknownId);
  assert.equal(certain?.status,'CERTAIN');assert.equal(certain?.thirdParty?.id,supplierId);assert.equal(blocked?.status,'BLOCKED');
  const customerCandidate=preview.items.find(item=>item.id===customerEntryId);assert.equal(customerCandidate?.status,'CERTAIN');assert.equal(customerCandidate?.thirdParty?.id,customerId);
  await assert.rejects(()=>applyHistoricalThirdParty(request,entryId,'999999999'),/ne correspond plus/);
  const outsider={...request,agencyRbac:{...request.agencyRbac,activeAgencyId:otherAgencyId}} as Request;
  await assert.rejects(()=>applyHistoricalThirdParty(outsider,entryId,supplierId),/introuvable/);
  await assert.rejects(()=>applyHistoricalThirdParty(request,unknownId,supplierId),/ne correspond plus/);
  const result=await applyHistoricalThirdParty(request,entryId,supplierId);assert.equal(result.attached,true);
  const customerResult=await applyHistoricalThirdParty(request,customerEntryId,customerId);assert.equal(customerResult.attached,true);
  await assert.rejects(()=>applyHistoricalThirdParty(request,entryId,supplierId),/non admissible/);
  const[entries]:any=await pool.execute('SELECT entry_number,accounting_date,third_party_type,third_party_id,third_party_name FROM accounting_entries WHERE id=?',[entryId]);
  assert.equal(entries[0].third_party_type,'SUPPLIER');assert.equal(String(entries[0].third_party_id),supplierId);assert.equal(entries[0].entry_number,`H-${stamp}`);assert.equal(entries[0].accounting_date,'2026-01-15');
  const[customerRows]:any=await pool.execute('SELECT third_party_type,third_party_id,entry_number,accounting_date FROM accounting_entries WHERE id=?',[customerEntryId]);assert.equal(customerRows[0].third_party_type,'CUSTOMER');assert.equal(String(customerRows[0].third_party_id),customerId);assert.equal(customerRows[0].entry_number,`C-${stamp}`);assert.equal(customerRows[0].accounting_date,'2026-01-15');
  const[audits]:any=await pool.execute("SELECT COUNT(*) total FROM audit_logs WHERE entity_type='accounting_entry' AND entity_id=? AND action='HISTORICAL_THIRD_PARTY_ATTACH'",[entryId]);assert.equal(Number(audits[0].total),1);
  assert.equal((await previewHistoricalThirdParties(request)).items.some(item=>item.id===entryId),false);
 }finally{await pool.end()}
});
