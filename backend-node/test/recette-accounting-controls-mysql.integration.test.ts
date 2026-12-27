import test from 'node:test';
import assert from 'node:assert/strict';
import type {Request} from 'express';
import {pool} from '../src/config/database.ts';
import {runControls,controlRuns,controlDetail} from '../src/modules/accounting/accounting-advanced.service.ts';

test('chaque contrôle persiste, détaille les événements non intégrés et reste cloisonné',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=Date.now().toString(36).toUpperCase(),c=await pool.getConnection();let agencyId='',userId='';
 try{await c.beginTransaction();const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Concession ${stamp}`,`C${stamp}`]);const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`A${stamp}`]);agencyId=String(ag.insertId);const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Contrôles',`control-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);await c.commit()}catch(error){await c.rollback();throw error}finally{c.release()}
 const permissions=new Map([['accounting.control.execute','AGENCY'],['accounting.control.view','AGENCY']]);
 const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},query:{}} as unknown as Request;
 const clean=await runControls(request);assert.equal(clean.status,'PASS');assert.equal(clean.anomalyCount,0);
 assert.equal((await controlRuns(request)).some(row=>String(row.id)===clean.id),true);
 assert.equal((await controlDetail(request,clean.id)).anomalies.length,0);
 await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,status,created_by) VALUES('INVOICE',?,'INVOICE_ISSUED',?,?,'2026-12-01','XAF',?,'Facture non intégrée',JSON_OBJECT('total',100),'REGULARIZE',?)",[stamp,`TEST-CONTROL-${stamp}`,agencyId,`FAC-${stamp}`,userId]);
 const failing=await runControls(request);assert.equal(failing.status,'WARNING');assert.ok(failing.anomalyCount>=1);
 const details=await controlDetail(request,failing.id);assert.equal(details.anomalies.some((row:any)=>row.control_code==='UNINTEGRATED_EVENT'),true);
 const other={...request,agencyRbac:{activeAgencyId:'999999999',isSuperAdmin:false,permissions}} as unknown as Request;
 await assert.rejects(()=>controlDetail(other,failing.id),/introuvable/);
 await pool.end();
});
