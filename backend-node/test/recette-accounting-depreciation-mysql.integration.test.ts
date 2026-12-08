import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {pool} from '../src/config/database.js';
import {classifyAcquisition,createFixedAsset} from '../src/modules/accounting/accounting-acquisition.service.js';
import {generateSchedule,prepareInstallment,schedule} from '../src/modules/accounting/accounting-depreciation.service.js';
import {validate,post,reverse} from '../src/modules/accounting/accounting-entry.service.js';

test('amortissement linéaire : échéancier, brouillon unique concurrent, comptabilisation et contrepassation',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),c=await pool.getConnection();
 let agencyId='',userId='',movementId='',journalId='',periodId='',assetAccount='',depreciationAccount='',expenseAccount='';
 try{
  await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Amortissement ${stamp}`,`C${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`A${stamp}`]);agencyId=String(ag.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Amortissement',`amort-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[item]:any=await c.execute('INSERT INTO internal_stock_items(agency_id,designation,reference,unit,current_quantity,created_by) VALUES(?,?,?,?,2,?)',[agencyId,'Deux ordinateurs',`MAT-${stamp}`,'pièce',userId]);
  const[movement]:any=await c.execute("INSERT INTO internal_stock_movements(item_id,agency_id,movement_type,quantity,quantity_before,quantity_after,unit_acquisition_cost,total_acquisition_cost,movement_date,supporting_document_reference,performed_by) VALUES(?,?,'entry',2,0,2,300000,600000,'2026-12-01',?,?)",[item.insertId,agencyId,`FACT-${stamp}`,userId]);movementId=String(movement.insertId);
  const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`Y${stamp}`,`Exercice ${stamp}`,'2026-01-01','2026-12-31',userId]);
  const[p]:any=await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[y.insertId,`Période ${stamp}`,'2026-01-01','2026-12-31']);periodId=String(p.insertId);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'MISCELLANEOUS',TRUE,?)",[`J${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);journalId=String(j.insertId);
  for(const [index,klass,kind] of [[0,'2','BALANCE_SHEET'],[1,'2','BALANCE_SHEET'],[2,'6','MANAGEMENT']] as const){
   const[a]:any=await c.execute('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${index}${stamp}`.slice(0,20),`Compte ${index} ${stamp}`,klass,kind,userId]);
   if(index===0)assetAccount=String(a.insertId);else if(index===1)depreciationAccount=String(a.insertId);else expenseAccount=String(a.insertId);
  }
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 try{
  const permissions=new Map([['accounting.entry.create','AGENCY'],['accounting.entry.view','AGENCY'],['accounting.entry.validate','AGENCY'],['accounting.entry.post','AGENCY'],['accounting.entry.reverse','AGENCY']]);
  const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
  await classifyAcquisition(request,movementId,'FIXED_ASSET');
  const asset=await createFixedAsset(request,movementId,{assetCode:`AS${stamp}`,description:'Deux ordinateurs',quantity:2,acquisitionValue:'600000.00',depreciableBase:'600000.00',residualValue:'0.00',inServiceDate:'2026-12-01',usefulLifeMonths:36,depreciationMethod:'LINEAR',depreciationFrequency:'MONTHLY',assetAccountId:assetAccount,depreciationAccountId:depreciationAccount,expenseAccountId:expenseAccount});
  const first=await generateSchedule(request,asset.id,'CURRENT_FULL_PERIOD');assert.equal(first.created,true);assert.equal(first.count,36);
  assert.equal((await generateSchedule(request,asset.id,'CURRENT_FULL_PERIOD')).created,false);
  await assert.rejects(()=>generateSchedule(request,asset.id,'NEXT_FULL_PERIOD'),/autre convention/);
  const plan=await schedule(request,asset.id);assert.equal(plan.installments.length,36);assert.equal(plan.installments[0].due_date,'2026-12-31');assert.equal(plan.installments.at(-1).planned_cumulative,'600000.00');
  const installmentId=String(plan.installments[0].id);
  const concurrent=await Promise.all([prepareInstallment(request,installmentId,{journalId,periodId}),prepareInstallment(request,installmentId,{journalId,periodId})]);
  assert.equal(concurrent[0].entryId,concurrent[1].entryId);assert.equal(concurrent.filter(result=>result.created).length,1);
  const entryId=concurrent[0].entryId;
  const[entries]:any=await pool.execute('SELECT COUNT(*) total,MAX(source_type) sourceType FROM accounting_entries WHERE source_key=?',[`DEPRECIATION_INSTALLMENT:${installmentId}`]);assert.equal(Number(entries[0].total),1);assert.equal(entries[0].sourceType,'DEPRECIATION');
  await validate(request,entryId);await post(request,entryId);
  const posted=await schedule(request,asset.id);assert.equal(posted.installments[0].status,'COMPTABILISÉE');assert.equal(posted.actualCumulative,'16666.67');assert.equal(posted.actualNetBookValue,'583333.33');
  await reverse(request,entryId,{reason:'Correction comptable de qualification',accountingDate:'2026-12-31'});
  const reversed=await schedule(request,asset.id);assert.equal(reversed.installments[0].status,'CONTREPASSÉE');assert.equal(reversed.actualCumulative,'0.00');assert.equal(reversed.actualNetBookValue,'600000.00');
  assert.equal((await prepareInstallment(request,installmentId,{journalId,periodId})).created,false);
  const outsider={...request,agencyRbac:{...request.agencyRbac,activeAgencyId:'999999999'}} as Request;
  await assert.rejects(()=>schedule(outsider,asset.id),/introuvable/);
  const[treasury]:any=await pool.execute("SELECT COUNT(*) total FROM treasury_movements WHERE source_type='DEPRECIATION' AND source_id=?",[entryId]);assert.equal(Number(treasury[0].total),0);
 }finally{await pool.end()}
});
