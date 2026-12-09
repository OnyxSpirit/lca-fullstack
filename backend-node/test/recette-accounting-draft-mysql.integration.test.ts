import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {pool} from '../src/config/database.js';
import {save,abandonDraft,validate,post,reverse} from '../src/modules/accounting/accounting-entry.service.js';

test('brouillon manuel : modification, abandon, version et protection des écritures définitives',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),c=await pool.getConnection();
 let agencyId='',otherAgencyId='',userId='',journalId='',periodId='',debitAccount='',creditAccount='';
 try{
  await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Brouillon ${stamp}`,`D${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`D${stamp}`]);agencyId=String(ag.insertId);
  const[other]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Autre agence ${stamp}`,`E${stamp}`]);otherAgencyId=String(other.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Brouillon',`draft-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`D${stamp}`,`Exercice ${stamp}`,'2026-01-01','2026-12-31',userId]);
  const[p]:any=await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[y.insertId,`Période ${stamp}`,'2026-01-01','2026-12-31']);periodId=String(p.insertId);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'MISCELLANEOUS',TRUE,?)",[`D${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);journalId=String(j.insertId);
  for(const [index,klass,kind] of [[0,'6','MANAGEMENT'],[1,'4','BALANCE_SHEET']] as const){const[a]:any=await c.execute('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${index}${stamp}`.slice(0,20),`Compte ${index} ${stamp}`,klass,kind,userId]);if(index===0)debitAccount=String(a.insertId);else creditAccount=String(a.insertId)}
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 try{
  const permissions=new Map([['accounting.entry.create','AGENCY'],['accounting.entry.update','AGENCY'],['accounting.entry.validate','AGENCY'],['accounting.entry.post','AGENCY'],['accounting.entry.reverse','AGENCY']]);
  const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
  const body={agencyId,journalId,periodId,accountingDate:'2026-05-01',reference:`BROU-${stamp}`,label:'Écriture initiale',lines:[{accountId:debitAccount,label:'Charge',debit:'100.00',credit:'0.00'},{accountId:creditAccount,label:'Contrepartie',debit:'0.00',credit:'100.00'}]};
  const created=await save(request,null,body);
  const changed={...body,accountingDate:'2026-05-02',reference:`MOD-${stamp}`,label:'Écriture modifiée',lines:[{...body.lines[0],debit:'150.00'},{...body.lines[1],credit:'150.00'}],version:created.version};
  const updated=await save(request,created.id,changed);assert.equal(updated.version,2);
  await assert.rejects(()=>save(request,created.id,changed),/modifié par un autre/);
  const[lines]:any=await pool.execute('SELECT debit,credit FROM accounting_entry_lines WHERE entry_id=? ORDER BY line_order',[created.id]);assert.equal(lines.length,2);assert.equal(lines[0].debit,'150.00');
  const outsider={...request,agencyRbac:{...request.agencyRbac,activeAgencyId:otherAgencyId}} as Request;
  await assert.rejects(()=>abandonDraft(outsider,created.id,{version:2,reason:'Test'}),/agence|périmètre|autorisé/i);
  await assert.rejects(()=>abandonDraft(request,created.id,{version:1,reason:'Test'}),/modifié par un autre/);
  const abandoned=await abandonDraft(request,created.id,{version:2,reason:'Brouillon devenu inutile'});assert.equal(abandoned.status,'CANCELLED');
  await assert.rejects(()=>save(request,created.id,{...changed,version:3}),/Seul un brouillon manuel/);
  await assert.rejects(()=>abandonDraft(request,created.id,{version:3,reason:'Test'}),/Seul un brouillon manuel/);
  const definitive=await save(request,null,{...body,reference:`DEF-${stamp}`});await validate(request,definitive.id);await post(request,definitive.id);
  await assert.rejects(()=>save(request,definitive.id,{...changed,version:3}),/Seul un brouillon manuel/);
  await assert.rejects(()=>abandonDraft(request,definitive.id,{version:3,reason:'Test'}),/Seul un brouillon manuel/);
  const[audits]:any=await pool.execute("SELECT COUNT(*) total FROM audit_logs WHERE entity_type='accounting_entry' AND entity_id=? AND action='CANCEL'",[created.id]);assert.equal(Number(audits[0].total),1);
  const[draftYear]:any=await pool.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,'2098-01-01','2098-12-31','DRAFT',?)",[`F${stamp}`,`Exercice préparatoire ${stamp}`,userId]);
  const[draftPeriod]:any=await pool.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,'2098-01-01','2098-12-31','OPEN')",[draftYear.insertId,`Période préparatoire ${stamp}`]);
  const prepared=await save(request,null,{...body,periodId:String(draftPeriod.insertId),accountingDate:'2098-03-01',reference:`PREP-${stamp}`});
  await validate(request,prepared.id);
  await assert.rejects(()=>post(request,prepared.id),/exercice.*période.*ouverts/i);
  await pool.execute("UPDATE accounting_fiscal_years SET status='OPEN' WHERE id=?",[draftYear.insertId]);
  assert.equal((await post(request,prepared.id)).status,'POSTED');
  await pool.execute("UPDATE accounting_periods SET status='CLOSED' WHERE id=?",[draftPeriod.insertId]);
  await assert.rejects(()=>reverse(request,prepared.id,{reason:'Contrôle de clôture',accountingDate:'2098-03-02'}),/période ouverte/i);
  await assert.rejects(()=>save(request,null,{...body,periodId:String(draftPeriod.insertId),accountingDate:'2098-03-03',reference:`CLOS-${stamp}`}),/période ouverte/i);
 }finally{await pool.end()}
});
