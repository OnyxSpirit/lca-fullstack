import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI compatibilité : vente individuelle, annulation et nouvelle réservation du VIN',{
 skip:process.env.MULTI_VEHICLE_SINGLE_CANCEL_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[columns]=await db.query<RowDataPacket[]>('SHOW COLUMNS FROM vehicles');
  const names=columns.filter(column=>column.Field!=='id'&&!String(column.Extra).includes('GENERATED')).map(column=>String(column.Field));
  const vin=`MS${randomUUID().replaceAll('-','').slice(0,15).toUpperCase()}`;
  const stock=`SINGLE-${randomUUID().slice(0,10).toUpperCase()}`;
  const overrides:Record<string,string|number>={vin,stock_number:stock,status:'available',is_commercial_stock:1};
  const expression=names.map(column=>Object.hasOwn(overrides,column)?'?':`\`${column}\``).join(',');
  const parameters=names.filter(column=>Object.hasOwn(overrides,column)).map(column=>overrides[column]!);
  const[clone]=await db.execute<ResultSetHeader>(`INSERT INTO vehicles(${names.map(column=>`\`${column}\``).join(',')}) SELECT ${expression} FROM vehicles WHERE id=45`,[...parameters]);
  const vehicleId=String(clone.insertId);
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:['sales.create','sales.view','sales.cancel','sales.update'].map(code=>({code,scope:'AGENCY'}))});
  const body={customerId:'1',vehicleId,agencyId:'1',idempotencyKey:randomUUID(),discount:0,depositAmount:0,warranty:{decision:'NOT_APPLICABLE'}};
  for(const quantity of [0,-1,1.5]){const invalid=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({customerId:'1',agencyId:'1',idempotencyKey:randomUUID(),items:[{vehicleId,quantity,discount:0,warranty:{decision:'NOT_APPLICABLE'}}]});assert.equal(invalid.status,400,JSON.stringify(invalid.body))}
  const created=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const saleId=String(created.body.id??created.body.saleId);
  const[lines]=await db.query<RowDataPacket[]>('SELECT COUNT(*) n FROM sale_items WHERE sale_id=? AND vehicle_id=? AND quantity=1',[saleId,vehicleId]);
  assert.equal(Number(lines[0]!.n),1);
  const cancelled=await request(createApp()).patch(`/api/sales/${saleId}/status`).set('Authorization',`Bearer ${token}`).send({status:'cancelled',reason:'Qualification fictive de libération de réservation'});
  assert.equal(cancelled.status,200,JSON.stringify(cancelled.body));
  const[state]=await db.query<RowDataPacket[]>("SELECT v.status vehicle_status,s.status sale_status,(SELECT COUNT(*) FROM reservations r WHERE r.sale_id=s.id AND r.status='cancelled') cancelled_reservations FROM sales s JOIN vehicles v ON v.id=? WHERE s.id=?",[vehicleId,saleId]);
  assert.equal(state[0]!.sale_status,'cancelled');assert.equal(state[0]!.vehicle_status,'available');assert.equal(Number(state[0]!.cancelled_reservations),1);
  const retry=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({...body,idempotencyKey:randomUUID()});
  assert.equal(retry.status,201,JSON.stringify(retry.body));assert.notEqual(String(retry.body.id??retry.body.saleId),saleId);
  const secondOverrides={...overrides,vin:`MS${randomUUID().replaceAll('-','').slice(0,15).toUpperCase()}`,stock_number:`SINGLE-${randomUUID().slice(0,10).toUpperCase()}`};
  const secondParameters=names.filter(column=>Object.hasOwn(secondOverrides,column)).map(column=>secondOverrides[column as keyof typeof secondOverrides]);
  const[second]=await db.execute<ResultSetHeader>(`INSERT INTO vehicles(${names.map(column=>`\`${column}\``).join(',')}) SELECT ${expression} FROM vehicles WHERE id=52`,secondParameters);
  const nextSaleId=String(retry.body.id??retry.body.saleId);
  const updated=await request(createApp()).patch(`/api/sales/${nextSaleId}`).set('Authorization',`Bearer ${token}`).send({items:[{vehicleId:String(second.insertId),discount:0,warranty:{decision:'NOT_APPLICABLE'}}]});
  assert.equal(updated.status,200,JSON.stringify(updated.body));
  const[adjusted]=await db.query<RowDataPacket[]>('SELECT vehicle_id FROM sale_items WHERE sale_id=?',[nextSaleId]);
  assert.deepEqual(adjusted.map(row=>String(row.vehicle_id)),[String(second.insertId)]);
  const[states]=await db.query<RowDataPacket[]>('SELECT id,status FROM vehicles WHERE id IN (?,?) ORDER BY id',[vehicleId,second.insertId]);
  assert.deepEqual(states.map(row=>String(row.status)),['available','reserved']);
  const contenders=await Promise.all([0,1].map(()=>request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({...body,idempotencyKey:randomUUID()})));
  assert.deepEqual(contenders.map(result=>result.status).sort(),[201,409],contenders.map(result=>JSON.stringify(result.body)).join('\n'));
  const[concurrent]=await db.query<RowDataPacket[]>("SELECT COUNT(*) n FROM reservations WHERE vehicle_id=? AND status='confirmed'",[vehicleId]);
  assert.equal(Number(concurrent[0]!.n),1);
 }finally{await db.end();await pool.end()}
});
