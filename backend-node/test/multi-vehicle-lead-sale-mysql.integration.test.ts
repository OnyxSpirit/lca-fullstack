import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket, type ResultSetHeader} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI prospect sans client : conversion 2+1 VIN et client créé une seule fois',{
 skip:process.env.MULTI_VEHICLE_LEAD_SALE_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[leads]=await connection.query<RowDataPacket[]>("SELECT o.id opportunity_id,l.id lead_id,l.customer_id FROM opportunities o JOIN leads l ON l.id=o.lead_id WHERE o.title='Projet automobile fictif' ORDER BY o.id DESC LIMIT 1");
  assert.equal(leads.length,1);assert.equal(leads[0]!.customer_id,null);
  const[columns]=await connection.query<RowDataPacket[]>('SHOW COLUMNS FROM vehicles');
  const names=columns.filter(column=>column.Field!=='id'&&!String(column.Extra).includes('GENERATED')).map(column=>String(column.Field));
  const vehicleIds:string[]=[];
  for(const sourceId of [45,52,53]){
   const vin=`MV${randomUUID().replaceAll('-','').slice(0,15).toUpperCase()}`,stock=`MULTI-${randomUUID().slice(0,10).toUpperCase()}`;
   const expression=names.map(column=>column==='vin'||column==='stock_number'||column==='status'?'?':`\`${column}\``).join(',');
   const[created]=await connection.execute<ResultSetHeader>(`INSERT INTO vehicles(${names.map(column=>`\`${column}\``).join(',')}) SELECT ${expression} FROM vehicles WHERE id=?`,[...names.filter(column=>['vin','stock_number','status'].includes(column)).map(column=>column==='vin'?vin:column==='stock_number'?stock:'available'),sourceId]);
   assert.ok(created.insertId>0);vehicleIds.push(String(created.insertId));
  }
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:[{code:'sales.create',scope:'AGENCY'},{code:'customers.create',scope:'AGENCY'}]});
  const body={customerId:'',opportunityId:String(leads[0]!.opportunity_id),agencyId:'1',idempotencyKey:randomUUID(),items:vehicleIds.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))};
  const created=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const saleId=String(created.body.id??created.body.saleId);
  const[rows]=await connection.query<RowDataPacket[]>('SELECT s.customer_id,l.customer_id lead_customer,o.customer_id opportunity_customer,l.status lead_status FROM sales s JOIN opportunities o ON o.id=s.opportunity_id JOIN leads l ON l.id=o.lead_id WHERE s.id=?',[saleId]);
  assert.equal(rows.length,1);assert.equal(String(rows[0]!.customer_id),String(rows[0]!.lead_customer));assert.equal(String(rows[0]!.customer_id),String(rows[0]!.opportunity_customer));assert.equal(rows[0]!.lead_status,'converted');
  const[counts]=await connection.query<RowDataPacket[]>('SELECT v.version_id,COUNT(*) n FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=? GROUP BY v.version_id ORDER BY v.version_id',[saleId]);
  assert.deepEqual(counts.map(row=>[Number(row.version_id),Number(row.n)]),[[2,2],[4,1]]);
  const replay=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(replay.status,201,JSON.stringify(replay.body));assert.equal(String(replay.body.id??replay.body.saleId),saleId);
  const[customerCount]=await connection.query<RowDataPacket[]>('SELECT COUNT(*) n FROM customers WHERE id=?',[rows[0]!.customer_id]);assert.equal(Number(customerCount[0]?.n),1);
 }finally{await connection.end();await pool.end()}
});
