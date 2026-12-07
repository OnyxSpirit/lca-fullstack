import test from 'node:test';
import assert from 'node:assert/strict';
import type {Request} from 'express';
import {pool} from '../src/config/database.ts';
import {saveScheme,toggleScheme,schemeDetail,schemeHistory} from '../src/modules/accounting/accounting-integration.service.ts';

test('les schémas rejettent doublons et chevauchements et conservent leur historique',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=Date.now().toString(36).toUpperCase(),c=await pool.getConnection();
 let agencyId='',userId='',journalId='',debitId='',creditId='';
 try{
  await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Concession ${stamp}`,`C${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`A${stamp}`]);agencyId=String(ag.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Schémas',`scheme-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`J${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);journalId=String(j.insertId);
  const[d]:any=await c.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'4','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`41${stamp}`.slice(0,20),`Client ${stamp}`,userId]);debitId=String(d.insertId);
  const[k]:any=await c.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'7','MANAGEMENT',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`70${stamp}`.slice(0,20),`Produit ${stamp}`,userId]);creditId=String(k.insertId);
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
 const body=(code:string,name:string,from:string,to?:string)=>({code,domainCode:'VENTES',eventType:'INVOICE_ISSUED',name,journalId,effectiveFrom:from,effectiveTo:to,lines:[{side:'DEBIT',amountComponent:'TOTAL',accountSource:'FIXED',accountId:debitId,label:'Client'},{side:'CREDIT',amountComponent:'TOTAL',accountSource:'FIXED',accountId:creditId,label:'Vente'}]});
 const first=await saveScheme(request,body(`A${stamp}`,`Schéma ${stamp}`,'2026-01-01','2026-06-30'));
 await assert.rejects(()=>saveScheme(request,body(`A${stamp}`,`Autre ${stamp}`,'2026-07-01')),/code de schéma existe déjà/i);
 await assert.rejects(()=>saveScheme(request,body(`B${stamp}`,`Schéma ${stamp}`,'2026-07-01')),/intitulé/i);
 await assert.rejects(()=>saveScheme(request,body(`C${stamp}`,`Chevauchement ${stamp}`,'2026-06-30')),/Chevauchement/i);
 const second=await saveScheme(request,body(`D${stamp}`,`Suite ${stamp}`,'2026-07-01'));
 assert.equal((await schemeDetail(request,first.id)).lines.length,2);
 await toggleScheme(request,first.id,false);
 await toggleScheme(request,first.id,true);
 const history=await schemeHistory(request,first.id);
 assert.deepEqual(history.map(x=>x.action).slice(0,3),['ACTIVATE','DEACTIVATE','CREATE']);
 const[rows]:any=await pool.execute('SELECT code,status FROM accounting_schemes WHERE id IN (?,?) ORDER BY id',[first.id,second.id]);
 assert.equal(rows.length,2);assert.equal(rows[0].status,'ACTIVE');
 await pool.end();
});
