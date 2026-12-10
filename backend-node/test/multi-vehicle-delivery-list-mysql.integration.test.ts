import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI livraison : la liste API porte tous les VIN de la vente et refuse une autre agence',{
 skip:process.env.MULTI_VEHICLE_DELIVERY_LIST_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[rows]=await connection.query<RowDataPacket[]>('SELECT sale_id FROM sale_items WHERE vehicle_id=45 ORDER BY id DESC LIMIT 1');
  const saleId=String(rows[0]?.sale_id??'');assert.match(saleId,/^[1-9]\d*$/);
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:[{code:'delivery.schedule',scope:'AGENCY'}]});
  const listed=await request(createApp()).get(`/api/deliveries/sale/${saleId}/vehicles`).set('Authorization',`Bearer ${token}`);
  assert.equal(listed.status,200,JSON.stringify(listed.body));
  assert.deepEqual(listed.body.map((row:Record<string,unknown>)=>String(row.vehicle_id)).sort(),['45','52','53']);
  assert.ok(listed.body.every((row:Record<string,unknown>)=>row.vin&&row.vehicle_status==='reserved'&&row.delivery_id==null));
  const other=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'2',permissions:[{code:'delivery.schedule',scope:'AGENCY'}]});
  const denied=await request(createApp()).get(`/api/deliveries/sale/${saleId}/vehicles`).set('Authorization',`Bearer ${other}`);
  assert.equal(denied.status,404,JSON.stringify(denied.body));
 }finally{await connection.end();await pool.end()}
});
