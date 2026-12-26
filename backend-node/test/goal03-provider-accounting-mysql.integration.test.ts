import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';

const enabled=process.env.GOAL03_PROVIDER_ACCOUNTING_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());
test('GOAL-03 : personnes physiques et morales, dette et paiement prestataire sans double dépense',{skip:!enabled,timeout:120000},async()=>{
 const stamp=randomUUID().slice(0,8).toUpperCase(),insert=async(sql:string,p:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,p))[0].insertId);
 const concession=await insert('INSERT INTO concessions(name,code) VALUES(?,?)',[`Prestataires ${stamp}`,`P${stamp}`]);
 const agency=await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,`Agence ${stamp}`,`PA${stamp}`]);
 const user=await insert('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agency,'Test','Prestataire',`provider-${stamp}@test.invalid`,'fixture']);
 const year=await insert("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,'2026-01-01','2026-12-31','OPEN',?)",[`Y${stamp}`,`Exercice ${stamp}`,user]);
 await insert("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,'2026-01-01','2026-12-31','OPEN')",[year,`Période ${stamp}`]);
 const journal=await insert("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'PURCHASES',TRUE,?)",[`J${stamp}`,`Journal ${stamp}`,user]);
 const account=async(klass:number,tag:string)=>insert('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${tag}${stamp}`.slice(0,20),`Compte ${tag} ${stamp}`,klass,klass===6?'MANAGEMENT':'BALANCE_SHEET',user]);
 const expense=await account(6,'CHG'),providerDebt=await account(4,'DET'),withholding=await account(4,'RET'),bank=await account(5,'BAN');
 const recognition=await insert("INSERT INTO accounting_schemes(domain_code,event_type,name,journal_id,agency_id,effective_from,status,created_by) VALUES('PRESTATAIRES','PROVIDER_REMUNERATION_VALIDATED',?,?,?,'2026-01-01','ACTIVE',?)",[`Constatation ${stamp}`,journal,agency,user]);
 const payment=await insert("INSERT INTO accounting_schemes(domain_code,event_type,name,journal_id,agency_id,effective_from,status,created_by) VALUES('PRESTATAIRES','PROVIDER_PAYMENT_POSTED',?,?,?,'2026-01-01','ACTIVE',?)",[`Paiement ${stamp}`,journal,agency,user]);
 for(const[scheme,order,side,component,accountId]of [[recognition,1,'DEBIT','GROSS',expense],[recognition,2,'CREDIT','WITHHOLDING',withholding],[recognition,3,'CREDIT','NET_PAYABLE',providerDebt],[payment,1,'DEBIT','AMOUNT',providerDebt],[payment,2,'CREDIT','AMOUNT',bank]] as const)
  await pool.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,'FIXED',?,?)",[scheme,order,side,component,accountId,component]);
 const budget=await insert("INSERT INTO budgets(scope_type,agency_id,label,initial_amount,start_date,end_date,created_by) VALUES('agency',?, ?,1000,'2026-01-01','2026-12-31',?)",[agency,`Budget ${stamp}`,user]);
 const treasury=await insert("INSERT INTO treasury_accounts(concession_id,agency_id,code,name,account_type,currency_code,created_by) VALUES(?,?,?,?,'BANK','XAF',?)",[concession,agency,`BANK${stamp}`,`Banque ${stamp}`,user]);
 const category=await insert('INSERT INTO treasury_categories(concession_id,code,name,created_by) VALUES(?,?,?,?)',[concession,`CAT${stamp}`,`Catégorie ${stamp}`,user]);
 const createProvider=async(kind:'INDIVIDUAL'|'COMPANY',tag:string)=>{
  const identity=await insert('INSERT INTO personnel_identities(identity_code,identity_type,concession_id,first_name,last_name,company_name,created_by) VALUES(?,?,?,?,?,?,?)',[`ID${tag}${stamp}`,kind,concession,kind==='INDIVIDUAL'?'Alice':null,kind==='INDIVIDUAL'?'Fictive':null,kind==='COMPANY'?'Société fictive':null,user]);
  const profile=await insert('INSERT INTO provider_profiles(personnel_identity_id,provider_code,created_by) VALUES(?,?,?)',[identity,`PR${tag}${stamp}`,user]);
  const assignment=await insert("INSERT INTO provider_agency_assignments(provider_profile_id,agency_id,starts_on,created_by) VALUES(?,?,'2026-01-01',?)",[profile,agency,user]);
  const contract=await insert("INSERT INTO provider_contracts(provider_profile_id,provider_assignment_id,agency_id,concession_id,reference,service_subject,start_date,compensation_mode,contractual_amount,status,created_by) VALUES(?,?,?,?,?,?,'2026-01-01','FIXED',100,'ACTIVE',?)",[profile,assignment,agency,concession,`C${tag}${stamp}`,'Service fictif',user]);
  const expenseId=await insert("INSERT INTO budget_expenses(budget_id,label,amount,expense_date,reference,approval_status,created_by) VALUES(?,?,90,'2026-03-01',?,'approved',?)",[budget,`Prestation ${tag}`,`E${tag}${stamp}`,user]);
  const remuneration=await insert("INSERT INTO provider_remunerations(provider_profile_id,provider_contract_id,provider_assignment_id,agency_id,concession_id,source_kind,generation_key,gross_amount,withholding_amount,withholding_reason,budget_expense_id,status,prepared_by,validated_by,validated_at) VALUES(?,?,?, ?,?,'FIXED',?,100,10,'Retenue fictive',?,'VALIDATED',?,?,NOW())",[profile,contract,assignment,agency,concession,`FIXED:${tag}`,expenseId,user,user]);
  return{profile,remuneration,expenseId};
 };
 await pool.execute("UPDATE accounting_automation_control SET started_at='2026-01-01',enabled=TRUE WHERE id=1");
 const person=await createProvider('INDIVIDUAL','P'),company=await createProvider('COMPANY','M');
 const count=await discover();assert.ok(count>=2);
 for(const item of [person,company]){
  const[events]=await pool.execute<RowDataPacket[]>("SELECT id FROM accounting_integration_events WHERE source_key=?",[`PROVIDER_REMUNERATION_VALIDATED:${item.remuneration}`]);
  assert.equal(events.length,1);
  const posted=await processEvent(String(events[0]!.id),user);assert.equal(posted.status,'POSTED',JSON.stringify(posted));
  const[lines]=await pool.execute<RowDataPacket[]>('SELECT SUM(debit) debit,SUM(credit) credit FROM accounting_entry_lines WHERE entry_id=?',[posted.entryId]);
  assert.equal(Number(lines[0]!.debit),100);assert.equal(Number(lines[0]!.credit),100);
  const[party]=await pool.execute<RowDataPacket[]>('SELECT third_party_type,third_party_id FROM accounting_entries WHERE id=?',[posted.entryId]);
  assert.equal(party[0]!.third_party_type,'OTHER');assert.equal(String(party[0]!.third_party_id),item.profile);
 }
 const instrument=await insert("INSERT INTO provider_payment_instruments(provider_profile_id,instrument_type,label,created_by) VALUES(?,'CASH','Espèces fictives',?)",[person.profile,user]);
 const disbursement=await insert("INSERT INTO budget_expense_disbursements(budget_expense_id,treasury_account_id,amount,currency_code,treasury_category_id,beneficiary,description,value_date,client_request_id,created_by) VALUES(?,?,40,'XAF',?,'Prestataire fictif','Acompte fictif','2026-03-02',?,?)",[person.expenseId,treasury,category,randomUUID(),user]);
 await insert("INSERT INTO provider_remuneration_payment_snapshots(provider_remuneration_id,budget_expense_disbursement_id,provider_payment_instrument_id,instrument_type,label_snapshot,payment_reference,created_by) VALUES(?,?,?,'CASH','Espèces fictives',?,?)",[person.remuneration,disbursement,instrument,`PAY${stamp}`,user]);
 await insert("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,source_type,source_id,event_type,created_by) VALUES(?,'OUT',40,'XAF','2026-03-02','Acompte fictif','BUDGET_EXPENSE_DISBURSEMENT',?,'POSTED',?)",[treasury,disbursement,user]);
 await discover();
 const[generic]=await pool.execute<RowDataPacket[]>("SELECT id FROM accounting_integration_events WHERE source_type='BUDGET_DISBURSEMENT' AND source_id=?",[disbursement]);assert.equal(generic.length,0);
 const[paymentEvents]=await pool.execute<RowDataPacket[]>("SELECT id FROM accounting_integration_events WHERE source_key=?",[`PROVIDER_PAYMENT_POSTED:${disbursement}`]);assert.equal(paymentEvents.length,1);
 const paid=await processEvent(String(paymentEvents[0]!.id),user);assert.equal(paid.status,'POSTED',JSON.stringify(paid));
 const[paidLines]=await pool.execute<RowDataPacket[]>('SELECT SUM(debit) debit,SUM(credit) credit FROM accounting_entry_lines WHERE entry_id=?',[paid.entryId]);assert.equal(Number(paidLines[0]!.debit),40);assert.equal(Number(paidLines[0]!.credit),40);
 assert.equal((await processEvent(String(paymentEvents[0]!.id),user)).duplicate,true);
});
