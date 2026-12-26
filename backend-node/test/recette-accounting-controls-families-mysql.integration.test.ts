import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {pool} from '../src/config/database.js';
import {runControls,controlDetail,prepareCarryforward} from '../src/modules/accounting/accounting-advanced.service.js';

test('contrôles comptables : six familles d’anomalies et report préparatoire chronologique',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),c=await pool.getConnection();let agencyId='',userId='',firstYear='',secondYear='';
 try{await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Contrôles ${stamp}`,`T${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`T${stamp}`]);agencyId=String(ag.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Contrôles',`families-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`A${stamp}`,`Exercice 2025 ${stamp}`,'2025-01-01','2025-12-31',userId]);firstYear=String(y.insertId);
  const[p]:any=await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[firstYear,`Période 2025 ${stamp}`,'2025-01-01','2025-12-31']);
  const[y2]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`B${stamp}`,`Exercice 2026 ${stamp}`,'2026-01-01','2026-12-31',userId]);secondYear=String(y2.insertId);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'MISCELLANEOUS',TRUE,?)",[`T${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);
  const[a]:any=await c.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,4,'BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1",[`4${stamp}`.slice(0,20),`Compte tiers ${stamp}`,userId]);
  const[e]:any=await c.execute("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,draft_reference,label,accounting_date,status,source_type,source_id,created_by) VALUES(?,?,?,?,?,?,'2026-01-15','REVERSED','SUPPLIER_INVOICE','999999999',?)",[j.insertId,firstYear,p.insertId,agencyId,`T-${stamp}`,'Écriture irrégulière fictive',userId]);
  await c.execute("INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit) VALUES(?,1,?,?,'Ligne déséquilibrée',100,0)",[e.insertId,a.insertId,agencyId]);
  await c.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,status,created_by) VALUES('INVOICE',?,'INVOICE_ISSUED',?,?,'2025-12-01','XAF',?,'Facture non intégrée',JSON_OBJECT('total',100),'REGULARIZE',?)",[stamp,`CTRL-${stamp}`,agencyId,`FAC-${stamp}`,userId]);
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 try{
  const permissions=new Map([['accounting.control.execute','AGENCY'],['accounting.control.view','AGENCY'],['accounting.carryforward.manage','AGENCY']]);
  const r={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},query:{},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
  const run=await runControls(r),detail=await controlDetail(r,run.id),codes=new Set(detail.anomalies.map((item:any)=>item.control_code));
  for(const code of ['UNBALANCED','UNINTEGRATED_EVENT','MISSING_NUMBER','MISSING_THIRD_PARTY','CLOSED_DATE_MISMATCH','REVERSAL_MISMATCH'])assert.equal(codes.has(code),true,`Contrôle manquant : ${code}`);
  assert.equal(run.status,'FAIL');
  const [systemRoles]:any=await pool.execute("SELECT id FROM roles WHERE code='SUPER_ADMIN' AND is_system=TRUE AND is_active=TRUE LIMIT 1");
  await pool.execute('INSERT INTO user_roles(user_id,role_id) VALUES(?,?)',[userId,systemRoles[0].id]);
  const central={...r,agencyRbac:{...r.agencyRbac!,isSuperAdmin:true}} as Request;
  await assert.rejects(()=>prepareCarryforward(central,secondYear,firstYear),/exercices doivent être consécutifs/);
  const prepared=await prepareCarryforward(central,firstYear,secondYear);assert.equal(prepared.status,'BLOCKED');assert.match(prepared.blockingReason,/source non clôturé/);
  const[records]:any=await pool.execute('SELECT COUNT(*) total,MAX(status) status FROM accounting_carryforward_runs WHERE source_fiscal_year_id=? AND destination_fiscal_year_id=?',[firstYear,secondYear]);assert.equal(Number(records[0].total),1);assert.equal(records[0].status,'BLOCKED');
  assert.equal((await prepareCarryforward(central,firstYear,secondYear)).status,'BLOCKED');
  const[again]:any=await pool.execute('SELECT COUNT(*) total FROM accounting_carryforward_runs WHERE source_fiscal_year_id=? AND destination_fiscal_year_id=?',[firstYear,secondYear]);assert.equal(Number(again[0].total),1);
 }finally{await pool.end()}
});
