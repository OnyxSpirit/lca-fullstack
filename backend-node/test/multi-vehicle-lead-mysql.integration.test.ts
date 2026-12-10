import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI prospection : besoins 2+1 persistés et relus via API',{
 skip:process.env.MULTI_VEHICLE_LEAD_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  await connection.query("INSERT INTO commercial_models(version_id,vehicle_type,catalog_price,created_by) VALUES (2,'new',11000000,75),(4,'new',11000000,75) ON DUPLICATE KEY UPDATE version_id=VALUES(version_id)");
  const[models]=await connection.query<RowDataPacket[]>('SELECT id,version_id FROM commercial_models WHERE version_id IN (2,4) ORDER BY version_id');
  assert.equal(models.length,2);
  const needs=models.map((model,index)=>({commercialModelId:String(model.id),quantity:index===0?2:1}));
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:[{code:'crm.prospect.create',scope:'AGENCY'},{code:'crm.prospect.update',scope:'AGENCY'},{code:'crm.prospect.view',scope:'AGENCY'},{code:'sales.create',scope:'AGENCY'},{code:'vehicles.view',scope:'AGENCY'}]});
  const created=await request(createApp()).post('/api/leads').set('Authorization',`Bearer ${token}`).send({title:'Projet automobile fictif',firstName:'Client',lastName:'Multivéhicule',phone:'+242 06 000 00 00',vehicleNeeds:needs});
  assert.equal(created.status,201,JSON.stringify(created.body));
  const leadId=String(created.body.id);assert.match(leadId,/^[1-9]\d*$/);
  assert.deepEqual(created.body.vehicleNeeds,needs);
  const[stored]=await connection.query<RowDataPacket[]>('SELECT vehicle_needs FROM leads WHERE id=?',[leadId]);
  assert.deepEqual(JSON.parse(typeof stored[0]?.vehicle_needs==='string'?stored[0].vehicle_needs:JSON.stringify(stored[0]?.vehicle_needs)),needs);
  const reloaded=await request(createApp()).get(`/api/leads/${leadId}/sale-vehicles`).set('Authorization',`Bearer ${token}`);
  assert.equal(reloaded.status,200,JSON.stringify(reloaded.body));
  assert.deepEqual(reloaded.body.vehicleNeeds,needs);
 }finally{await connection.end();await pool.end()}
});
