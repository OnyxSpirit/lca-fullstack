import test from 'node:test';
import assert from 'node:assert/strict';
import type {Request} from 'express';
import {pool} from '../src/config/database.ts';
import {prepareClosure,closePeriod} from '../src/modules/accounting/accounting-advanced.service.ts';
import {grantCommonAccountingTestPermissions} from './helpers/common-accounting-grant-fixture.js';

test('une clôture préparée ne ferme pas une période future',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=Date.now().toString(36).toUpperCase(),c=await pool.getConnection();let agencyId='',userId='',futureId='',pastId='';
 try{await c.beginTransaction();const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Concession ${stamp}`,`C${stamp}`]);const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`A${stamp}`]);agencyId=String(ag.insertId);const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Clôture',`closure-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);for(const year of [2013,2126]){const[y]:any=await c.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`Y${year}${stamp}`,`Exercice ${year}`,`${year}-01-01`,`${year}-12-31`,userId]);const[p]:any=await c.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[y.insertId,`Période ${year}`,`${year}-01-01`,`${year}-12-31`]);if(year===2013)pastId=String(p.insertId);else futureId=String(p.insertId)}await c.commit()}catch(error){await c.rollback();throw error}finally{c.release()}
 await grantCommonAccountingTestPermissions(userId,['accounting.control.execute','accounting.closure.manage']);
 const permissions=new Map([['accounting.control.execute','AGENCY'],['accounting.closure.manage','AGENCY']]);
 const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions},rbac:{permissions},query:{},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
 assert.equal((await prepareClosure(request,futureId)).status,'PREPARED');
 await assert.rejects(()=>closePeriod(request,futureId),/avant la fin/);
 const[future]:any=await pool.execute('SELECT status FROM accounting_periods WHERE id=?',[futureId]);assert.equal(future[0].status,'OPEN');
 assert.equal((await prepareClosure(request,pastId)).status,'PREPARED');
 assert.equal((await closePeriod(request,pastId)).status,'CLOSED');
 await pool.end();
});
