import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI API réelle : facture principale unique et montants par VIN identiques à la vente',{
 skip:process.env.MULTI_VEHICLE_INVOICE_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[sales]=await connection.query<RowDataPacket[]>('SELECT s.* FROM sales s JOIN sale_items si ON si.sale_id=s.id WHERE si.vehicle_id=45 ORDER BY s.id DESC LIMIT 1');
  assert.equal(sales.length,1);
  const sale=sales[0]!,saleId=String(sale.id);
  const[physical]=await connection.query<RowDataPacket[]>('SELECT vehicle_id,description,quantity,unit_price,discount,tax_rate,line_total FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);
  assert.equal(physical.length,3);
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',mockRbac:false});
  const body={invoiceType:'vehicle',customerId:'1',saleId,issueDate:new Date().toISOString().slice(0,10),idempotencyKey:randomUUID(),items:physical.map(row=>({vehicleId:String(row.vehicle_id),description:row.description,quantity:1,unitPrice:Number(row.unit_price),discount:Number(row.discount)}))};
  const created=await request(createApp()).post('/api/invoices').set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const invoiceId=String(created.body.id);
  const[invoices]=await connection.query<RowDataPacket[]>('SELECT * FROM invoices WHERE id=?',[invoiceId]);
  assert.equal(invoices.length,1);
  for(const column of ['subtotal','discount_total','tax_total','total'])assert.equal(Number(invoices[0]![column]),Number(sale[column]),column);
  const[items]=await connection.query<RowDataPacket[]>('SELECT vehicle_id,quantity,unit_price,discount,tax_rate,line_total FROM invoice_items WHERE invoice_id=? ORDER BY vehicle_id',[invoiceId]);
  assert.deepEqual(items.map(row=>String(row.vehicle_id)),['45','52','53']);
  const physicalByVin=new Map(physical.map(row=>[String(row.vehicle_id),row]));
  for(const item of items){const source=physicalByVin.get(String(item.vehicle_id))!;for(const column of ['quantity','unit_price','discount','tax_rate','line_total'])assert.equal(Number(item[column]),Number(source[column]),`${item.vehicle_id} ${column}`)}
  const duplicate=await request(createApp()).post('/api/invoices').set('Authorization',`Bearer ${token}`).send({...body,idempotencyKey:randomUUID()});
  assert.equal(duplicate.status,409,JSON.stringify(duplicate.body));
  const[count]=await connection.query<RowDataPacket[]>("SELECT COUNT(*) n FROM invoices WHERE sale_id=? AND status<>'cancelled'",[saleId]);
  assert.equal(Number(count[0]?.n),1);
 }finally{await connection.end();await pool.end()}
});
