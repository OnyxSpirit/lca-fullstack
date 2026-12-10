import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI facture brouillon : rejet des changements de VIN/prix et métadonnées modifiables',{
 skip:process.env.MULTI_VEHICLE_INVOICE_GUARD_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[existing]=await connection.query<RowDataPacket[]>('SELECT COUNT(*) n FROM sale_items WHERE vehicle_id IN (55,56)');
  assert.equal(Number(existing[0]?.n),0);
  await connection.query("UPDATE vehicles SET status='available',is_commercial_stock=1,catalog_price=12000000,sale_price=11000000,minimum_price=0,purchase_price=7000000 WHERE id IN (55,56) AND agency_id=1");
  const salesToken=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',mockRbac:false});
  const saleResponse=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${salesToken}`).send({customerId:'1',agencyId:'1',idempotencyKey:randomUUID(),items:['55','56'].map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
  assert.equal(saleResponse.status,201,JSON.stringify(saleResponse.body));
  const saleId=String(saleResponse.body.id??saleResponse.body.saleId);
  const[physical]=await connection.query<RowDataPacket[]>('SELECT vehicle_id,description,quantity,unit_price,discount FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);
  const lines=physical.map(row=>({vehicleId:String(row.vehicle_id),description:String(row.description),quantity:Number(row.quantity),unitPrice:Number(row.unit_price),discount:Number(row.discount)}));
  const issueDate=new Date().toISOString().slice(0,10);
  const invoiceResponse=await request(createApp()).post('/api/invoices').set('Authorization',`Bearer ${salesToken}`).send({invoiceType:'vehicle',customerId:'1',saleId,issueDate,idempotencyKey:randomUUID(),items:lines});
  assert.equal(invoiceResponse.status,201,JSON.stringify(invoiceResponse.body));
  const invoiceId=String(invoiceResponse.body.id);
  const changed=await request(createApp()).patch(`/api/invoices/${invoiceId}`).set('Authorization',`Bearer ${salesToken}`).send({issueDate,items:[{...lines[0],unitPrice:1},lines[1]]});
  assert.equal(changed.status,409,JSON.stringify(changed.body));
  const metadata=await request(createApp()).patch(`/api/invoices/${invoiceId}`).set('Authorization',`Bearer ${salesToken}`).send({issueDate,notes:'Facture de la vente fictive',items:lines});
  assert.equal(metadata.status,200,JSON.stringify(metadata.body));
  const[after]=await connection.query<RowDataPacket[]>('SELECT unit_price FROM invoice_items WHERE invoice_id=? ORDER BY id',[invoiceId]);
  assert.deepEqual(after.map(row=>Number(row.unit_price)),lines.map(line=>line.unitPrice));
  const[header]=await connection.query<RowDataPacket[]>('SELECT total FROM invoices WHERE id=?',[invoiceId]);
  const[sale]=await connection.query<RowDataPacket[]>('SELECT total FROM sales WHERE id=?',[saleId]);
  assert.equal(Number(header[0]?.total),Number(sale[0]?.total));
 }finally{await connection.end();await pool.end()}
});
