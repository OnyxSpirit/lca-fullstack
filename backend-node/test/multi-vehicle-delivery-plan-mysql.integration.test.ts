import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI planification : trois dossiers de livraison individuels sans facture supplémentaire',{
 skip:process.env.MULTI_VEHICLE_DELIVERY_PLAN_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[rows]=await connection.query<RowDataPacket[]>('SELECT sale_id FROM sale_items WHERE vehicle_id=45 ORDER BY id DESC LIMIT 1');const saleId=String(rows[0]?.sale_id??'');assert.match(saleId,/^[1-9]\d*$/);
  await connection.query("INSERT IGNORE INTO role_permissions(role_id,permission_id,scope) VALUES(58,93,'AGENCY')");
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:[{code:'delivery.schedule',scope:'AGENCY'}]});
  const candidates=await request(createApp()).get(`/api/deliveries/candidates/${saleId}/specialists`).set('Authorization',`Bearer ${token}`);
  assert.equal(candidates.status,200,JSON.stringify(candidates.body));assert.ok(candidates.body.length>0);
  const specialist=String(candidates.body[0].id);
  for(const vehicleId of ['45','52','53']){
   const scheduled=await request(createApp()).post('/api/deliveries').set('Authorization',`Bearer ${token}`).send({saleId,vehicleId,deliverySpecialistId:specialist,scheduledAt:'2026-12-11 10:00:00',deliveryLocation:'Agence fictive'});
   assert.equal(scheduled.status,201,`${vehicleId}: ${JSON.stringify(scheduled.body)}`);
  }
  const[deliveries]=await connection.query<RowDataPacket[]>("SELECT id,vehicle_id,status FROM deliveries WHERE sale_id=? AND status<>'cancelled' ORDER BY vehicle_id",[saleId]);
  assert.deepEqual(deliveries.map(row=>[Number(row.vehicle_id),row.status]),[[45,'planned'],[52,'planned'],[53,'planned']]);
  const[financial]=await connection.query<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM invoices WHERE sale_id=? AND status<>'cancelled') invoices,(SELECT COUNT(*) FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.sale_id=?) payments",[saleId,saleId]);
  assert.equal(Number(financial[0]!.invoices),1);assert.equal(Number(financial[0]!.payments),2);
  const duplicate=await request(createApp()).post('/api/deliveries').set('Authorization',`Bearer ${token}`).send({saleId,vehicleId:'45',deliverySpecialistId:specialist,scheduledAt:'2026-12-11 10:00:00'});
  assert.equal(duplicate.status,409,JSON.stringify(duplicate.body));
 }finally{await connection.end();await pool.end()}
});
