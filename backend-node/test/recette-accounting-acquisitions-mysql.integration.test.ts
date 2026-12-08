import test from 'node:test';
import assert from 'node:assert/strict';
import type {Request} from 'express';
import {pool} from '../src/config/database.ts';
import {classifyAcquisition,createFixedAsset,linkAcquisitionEntry,acquisitionAssets,availableAcquisitionEntries} from '../src/modules/accounting/accounting-acquisition.service.ts';

test('qualification d’une acquisition RH, immobilisation et liaison interne sans double comptabilisation',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=Date.now().toString(36).toUpperCase(),c=await pool.getConnection();let agencyId='',userId='',movementId='',secondMovementId='',entryId='';
 try{
  await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Concession ${stamp}`,`C${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`A${stamp}`]);agencyId=String(ag.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Acquisition',`asset-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[item]:any=await c.execute('INSERT INTO internal_stock_items(agency_id,designation,reference,unit,current_quantity,created_by) VALUES(?,?,?,?,2,?)',[agencyId,'Ordinateurs',`MAT-${stamp}`,'pièce',userId]);
  const[movement]:any=await c.execute("INSERT INTO internal_stock_movements(item_id,agency_id,movement_type,quantity,quantity_before,quantity_after,unit_acquisition_cost,total_acquisition_cost,movement_date,supporting_document_reference,performed_by) VALUES(?,?,'entry',2,0,2,300000,600000,'2026-12-01',?,?)",[item.insertId,agencyId,`FACT-${stamp}`,userId]);movementId=String(movement.insertId);
  const[second]:any=await c.execute("INSERT INTO internal_stock_movements(item_id,agency_id,movement_type,quantity,quantity_before,quantity_after,unit_acquisition_cost,total_acquisition_cost,movement_date,supporting_document_reference,performed_by) VALUES(?,?,'entry',1,2,3,300000,300000,'2026-12-02',?,?)",[item.insertId,agencyId,`FACT2-${stamp}`,userId]);secondMovementId=String(second.insertId);
  const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`FY${stamp}`,`Exercice ${stamp}`,'2026-01-01','2026-12-31',userId]);
  const[p]:any=await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[y.insertId,`Période ${stamp}`,'2026-01-01','2026-12-31']);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'PURCHASES',TRUE,?)",[`J${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);
  const[e]:any=await c.execute("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,draft_reference,label,accounting_date,currency_code,status,source_type,created_by) VALUES(?,?,?,?,?,?,'2026-12-01','XAF','DRAFT','MANUAL',?)",[j.insertId,y.insertId,p.insertId,agencyId,`ACQ-${stamp}`,'Acquisition de deux ordinateurs',userId]);entryId=String(e.insertId);
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions:new Map([['accounting.entry.create','AGENCY'],['accounting.entry.view','AGENCY']])},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
 assert.equal((await classifyAcquisition(request,movementId,'FIXED_ASSET')).treatment,'FIXED_ASSET');
 const asset=await createFixedAsset(request,movementId,{assetCode:`AS${stamp}`,description:'Deux ordinateurs',quantity:2,acquisitionValue:'600000.00',depreciableBase:'600000.00',residualValue:'0.00',inServiceDate:'2026-12-01',usefulLifeMonths:36,depreciationMethod:'LINEAR',depreciationFrequency:'MONTHLY'});
 assert.ok(asset.id);assert.equal((await acquisitionAssets(request,movementId)).length,1);
 await assert.rejects(()=>createFixedAsset(request,movementId,{assetCode:`BS${stamp}`,description:'Doublon',quantity:1,acquisitionValue:'300000.00',depreciableBase:'300000.00'}),/dépasse/);
 await assert.rejects(()=>classifyAcquisition(request,movementId,'EXPENSE'),/immobilisation/);
 assert.equal((await availableAcquisitionEntries(request,movementId)).some(row=>String(row.id)===entryId),true);
 assert.equal((await linkAcquisitionEntry(request,movementId,entryId)).changed,true);
 assert.equal((await linkAcquisitionEntry(request,movementId,entryId)).changed,false);
 await classifyAcquisition(request,secondMovementId,'EXPENSE');
 await assert.rejects(()=>linkAcquisitionEntry(request,secondMovementId,entryId),/déjà associée à une autre acquisition/);
 assert.equal((await availableAcquisitionEntries(request,secondMovementId)).some(row=>String(row.id)===entryId),false);
 const[rows]:any=await pool.execute('SELECT accounting_entry_id FROM accounting_acquisition_decisions WHERE movement_id=?',[movementId]);assert.equal(String(rows[0].accounting_entry_id),entryId);
 const[entries]:any=await pool.execute('SELECT COUNT(*) total FROM accounting_entries WHERE id=?',[entryId]);assert.equal(Number(entries[0].total),1);
 await pool.end();
});
