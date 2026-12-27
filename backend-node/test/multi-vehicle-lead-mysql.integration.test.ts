import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.MULTI_VEHICLE_LEAD_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI prospection : besoins 2+1 persistés et relus via API',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.match(process.env.DB_NAME??'',/^lca_[a-z0-9_]+$/);
 const suffix=randomUUID().slice(0,8).toUpperCase();
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const concession=await add('INSERT INTO concessions(name,code) VALUES(?,?)',[`Prospection ${suffix}`,`MLC${suffix}`]);
 const agency=await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,`Agence ${suffix}`,`MLA${suffix}`]);
 const actor=await createMysqlActor({label:`Prospection ${suffix}`,agencyId:agency,permissions:[
  'crm.prospect.create','crm.prospect.update','crm.prospect.view','sales.create','vehicles.view',
 ].map(code=>({code,scope:'AGENCY'}))});
 const brand=await add('INSERT INTO brands(name,code) VALUES(?,?)',[`Marque ${suffix}`,`MLB${suffix}`]);
 const model=await add('INSERT INTO models(brand_id,name,code) VALUES(?,?,?)',[brand,`Modèle ${suffix}`,`MLM${suffix}`]);
 const versions=[];
 for(let index=0;index<2;index++)versions.push(await add('INSERT INTO versions(model_id,name,code) VALUES(?,?,?)',[model,`Version ${index} ${suffix}`,`MLV${index}${suffix}`]));
 const models=[];
 for(const version of versions)models.push(await add("INSERT INTO commercial_models(version_id,vehicle_type,catalog_price,created_by) VALUES(?,'new',11000000,?)",[version,actor.userId]));
 assert.equal(models.length,2);
 const needs=models.map((id,index)=>({commercialModelId:id,quantity:index===0?2:1}));
 const api=request(createApp()),auth=(call:request.Test)=>call.set('Authorization',`Bearer ${actor.accessToken}`);
 const created=await auth(api.post('/api/leads')).send({title:`Projet automobile ${suffix}`,firstName:'Client',lastName:'Multivéhicule',phone:'+242 06 000 00 00',vehicleNeeds:needs});
 assert.equal(created.status,201,created.text);
 const leadId=String(created.body.id);assert.match(leadId,/^[1-9]\d*$/);assert.deepEqual(created.body.vehicleNeeds,needs);
 const[stored]=await pool.execute<RowDataPacket[]>('SELECT vehicle_needs FROM leads WHERE id=?',[leadId]);
 assert.deepEqual(JSON.parse(typeof stored[0]?.vehicle_needs==='string'?stored[0].vehicle_needs:JSON.stringify(stored[0]?.vehicle_needs)),needs);
 const reloaded=await auth(api.get(`/api/leads/${leadId}/sale-vehicles`));assert.equal(reloaded.status,200,reloaded.text);
 assert.deepEqual(reloaded.body.vehicleNeeds,needs);
});
