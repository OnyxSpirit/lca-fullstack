import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI règlement partiel : créance globale et reçu unique sans nouvelle facture',{
 skip:process.env.MULTI_VEHICLE_PAYMENT_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[rows]=await connection.query<RowDataPacket[]>('SELECT i.id,i.sale_id,i.total,i.balance_due FROM invoices i JOIN sale_items si ON si.sale_id=i.sale_id WHERE si.vehicle_id=45 AND i.status=\'issued\' ORDER BY i.id DESC LIMIT 1');
  const invoice=rows[0]!;assert.ok(invoice);
  const invoiceId=String(invoice.id),saleId=String(invoice.sale_id);
  const token=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',mockRbac:false});
  const destinations=await request(createApp()).get(`/api/invoices/${invoiceId}/payment-destinations?paymentMethodId=1`).set('Authorization',`Bearer ${token}`);
  assert.equal(destinations.status,200,JSON.stringify(destinations.body));
  assert.ok(destinations.body.items.length>0,'Destination de trésorerie fictive absente');
  const before=Number(invoice.balance_due),amount=1_000_000,key=randomUUID();
  const body={paymentMethodId:'1',treasuryAccountId:String(destinations.body.items[0].id),amount,idempotencyKey:key};
  const paid=await request(createApp()).post(`/api/invoices/${invoiceId}/payments`).set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(paid.status,201,JSON.stringify(paid.body));
  const[payment]=await connection.query<RowDataPacket[]>('SELECT id,amount,status FROM payments WHERE invoice_id=? AND idempotency_key=?',[invoiceId,key]);
  assert.equal(payment.length,1);assert.equal(Number(payment[0]!.amount),amount);
  const[financial]=await connection.query<RowDataPacket[]>('SELECT status,amount_paid,balance_due FROM invoices WHERE id=?',[invoiceId]);
  assert.equal(financial[0]!.status,'partially_paid');assert.equal(Number(financial[0]!.balance_due),before-amount);
  const[sale]=await connection.query<RowDataPacket[]>('SELECT balance_due FROM sales WHERE id=?',[saleId]);assert.equal(Number(sale[0]!.balance_due),before-amount);
  const[mainInvoices]=await connection.query<RowDataPacket[]>("SELECT COUNT(*) n FROM invoices WHERE sale_id=? AND invoice_type='vehicle' AND status<>'cancelled'",[saleId]);assert.equal(Number(mainInvoices[0]?.n),1);
  const[receipts]=await connection.query<RowDataPacket[]>('SELECT COUNT(*) n FROM documents WHERE source_key=?',[`payment:${payment[0]!.id}:confirmed:v1`]);assert.equal(Number(receipts[0]?.n),1);
  const replay=await request(createApp()).post(`/api/invoices/${invoiceId}/payments`).set('Authorization',`Bearer ${token}`).send(body);
  assert.equal(replay.status,200,JSON.stringify(replay.body));
  const[count]=await connection.query<RowDataPacket[]>('SELECT COUNT(*) n FROM payments WHERE invoice_id=? AND idempotency_key=?',[invoiceId,key]);assert.equal(Number(count[0]?.n),1);
 }finally{await connection.end();await pool.end()}
});
