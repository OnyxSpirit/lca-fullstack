import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {pool} from '../src/config/database.js';
import {saveJournal,journalHistory,saveMapping,mappingHistory,mappings} from '../src/modules/accounting/accounting.service.js';

test('historiques des journaux et liaisons : création, modification, auteur et cloisonnement',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),c=await pool.getConnection();let agencyId='',otherAgencyId='',userId='',treasuryId='',firstAccount='',secondAccount='';
 try{await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Historique ${stamp}`,`J${stamp}`]);
  const[a]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`J${stamp}`]);agencyId=String(a.insertId);
  const[o]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Autre agence ${stamp}`,`K${stamp}`]);otherAgencyId=String(o.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Historique',`journal-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[t]:any=await c.execute("INSERT INTO treasury_accounts(concession_id,agency_id,code,name,account_type,currency_code,created_by) VALUES(?,?,?,?,'BANK','XAF',?)",[co.insertId,agencyId,`B${stamp}`,`Banque ${stamp}`,userId]);treasuryId=String(t.insertId);
  for(const index of [1,2]){const[account]:any=await c.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,5,'BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1",[`5${index}${stamp}`.slice(0,20),`Banque ${index} ${stamp}`,userId]);if(index===1)firstAccount=String(account.insertId);else secondAccount=String(account.insertId)}
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 try{
  const permissions=new Map([['accounting.journal.manage','AGENCY'],['accounting.journal.view','AGENCY'],['accounting.mapping.manage','AGENCY'],['accounting.mapping.view','AGENCY']]);
  const r={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
  const journal=await saveJournal(r,null,{code:`J${stamp}`.slice(0,12),name:`Journal ${stamp}`,journalType:'BANK'});
  await saveJournal(r,journal.id,{code:`J${stamp}`.slice(0,12),name:`Journal modifié ${stamp}`,journalType:'BANK',isActive:true});
  const journalEvents=await journalHistory(journal.id);assert.equal(journalEvents.length,2);assert.deepEqual(journalEvents.map(x=>x.action),['UPDATE','CREATE']);assert.equal(String(journalEvents[0].userId),userId);assert.ok(journalEvents[0].createdAt);
  const mapping=await saveMapping(r,null,{treasuryAccountId:treasuryId,accountingAccountId:firstAccount,agencyId,effectiveFrom:'2026-01-01'});
  await saveMapping(r,mapping.id,{treasuryAccountId:treasuryId,accountingAccountId:secondAccount,agencyId,effectiveFrom:'2026-02-01',isActive:true});
  const history=await mappingHistory(r,mapping.id);assert.equal(history.length,2);assert.deepEqual(history.map(x=>x.action),['UPDATE','CREATE']);assert.equal(String(history[0].userId),userId);assert.ok(history[0].oldValues);assert.ok(history[0].newValues);
  const visible=await mappings(r);assert.equal(visible.some(row=>String(row.id)===mapping.id),true);assert.equal(String(visible.find(row=>String(row.id)===mapping.id)?.accountingAccountId),secondAccount);
  const outsider={...r,agencyRbac:{...r.agencyRbac,activeAgencyId:otherAgencyId}} as Request;
  await assert.rejects(()=>mappingHistory(outsider,mapping.id),/introuvable/);
  await assert.rejects(()=>saveMapping(outsider,mapping.id,{treasuryAccountId:treasuryId,accountingAccountId:firstAccount,agencyId:otherAgencyId,effectiveFrom:'2026-03-01'}),/agence|périmètre/i);
  assert.equal((await mappings(outsider)).some(row=>String(row.id)===mapping.id),false);
 }finally{await pool.end()}
});
