import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI API réelle : trois VIN, une vente, réservations atomiques et idempotence',{
 skip:process.env.MULTI_VEHICLE_API_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const admin=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[existing]=await admin.query<RowDataPacket[]>('SELECT COUNT(*) n FROM sale_items WHERE vehicle_id IN (45,52,53)');
  assert.equal(Number(existing[0]?.n),0,'VIN fictifs déjà liés à une vente');
  await admin.query("UPDATE vehicles SET status='available',is_commercial_stock=1,version_id=CASE WHEN id=52 THEN 2 ELSE version_id END,catalog_price=12000000,sale_price=11000000,minimum_price=0,purchase_price=7000000 WHERE id IN (45,52,53) AND agency_id=1");
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',mockRbac:false});
  const key=randomUUID(),body={customerId:'1',agencyId:'1',idempotencyKey:key,items:['45','52','53'].map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))};
  const created=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const saleId=String(created.body.id??created.body.saleId);
  assert.match(saleId,/^[1-9]\d*$/);
  const[lines]=await admin.query<RowDataPacket[]>('SELECT si.vehicle_id,si.quantity,v.status,v.version_id FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=? ORDER BY si.vehicle_id',[saleId]);
  assert.deepEqual(lines.map(row=>[Number(row.vehicle_id),Number(row.quantity),row.status,Number(row.version_id)]),[[45,1,'reserved',2],[52,1,'reserved',2],[53,1,'reserved',4]]);
  const[header]=await admin.query<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total FROM sales WHERE id=?',[saleId]);
  assert.equal(header.length,1);
  const[reservations]=await admin.query<RowDataPacket[]>("SELECT vehicle_id FROM reservations WHERE sale_id=? AND status='confirmed' ORDER BY vehicle_id",[saleId]);
  assert.deepEqual(reservations.map(row=>Number(row.vehicle_id)),[45,52,53]);
  const replay=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(replay.status,201,JSON.stringify(replay.body));
  assert.equal(String(replay.body.id??replay.body.saleId),saleId);
  const[afterReplay]=await admin.query<RowDataPacket[]>('SELECT COUNT(*) n FROM sale_items WHERE sale_id=?',[saleId]);
  assert.equal(Number(afterReplay[0]?.n),3);
  const duplicate=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({...body,idempotencyKey:randomUUID(),items:[body.items[0],body.items[0]]});
  assert.equal(duplicate.status,400);
  const reserved=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({...body,idempotencyKey:randomUUID(),items:[body.items[0]]});
  assert.equal(reserved.status,409,JSON.stringify(reserved.body));
  const crossAgency=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({...body,agencyId:'2',idempotencyKey:randomUUID()});
  assert.equal(crossAgency.status,403,JSON.stringify(crossAgency.body));
 }finally{await admin.end();await pool.end()}
});
