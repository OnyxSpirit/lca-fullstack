import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI deux règlements : solde global nul sans seconde facture',{
 skip:process.env.MULTI_VEHICLE_PAYMENT_SETTLE_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[rows]=await connection.query<RowDataPacket[]>("SELECT i.id,i.sale_id,i.balance_due,i.status FROM invoices i JOIN sale_items si ON si.sale_id=i.sale_id WHERE si.vehicle_id=45 AND i.status='partially_paid' ORDER BY i.id DESC LIMIT 1");
  const invoice=rows[0]!;assert.ok(invoice);const invoiceId=String(invoice.id),saleId=String(invoice.sale_id),amount=Number(invoice.balance_due);
  const token=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',mockRbac:false});
  const destinations=await request(createApp()).get(`/api/invoices/${invoiceId}/payment-destinations?paymentMethodId=1`).set('Authorization',`Bearer ${token}`);
  assert.equal(destinations.status,200,JSON.stringify(destinations.body));assert.ok(destinations.body.items.length>0);
  const paid=await request(createApp()).post(`/api/invoices/${invoiceId}/payments`).set('Authorization',`Bearer ${token}`).send({paymentMethodId:'1',treasuryAccountId:String(destinations.body.items[0].id),amount,idempotencyKey:randomUUID()});
  assert.equal(paid.status,201,JSON.stringify(paid.body));
  const[after]=await connection.query<RowDataPacket[]>('SELECT status,amount_paid,balance_due,total FROM invoices WHERE id=?',[invoiceId]);
  assert.equal(after[0]!.status,'paid');assert.equal(Number(after[0]!.balance_due),0);assert.equal(Number(after[0]!.amount_paid),Number(after[0]!.total));
  const[sale]=await connection.query<RowDataPacket[]>('SELECT balance_due,deposit_amount FROM sales WHERE id=?',[saleId]);assert.equal(Number(sale[0]!.balance_due),0);assert.equal(Number(sale[0]!.deposit_amount),Number(after[0]!.total));
  const[counts]=await connection.query<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM payments WHERE invoice_id=?) payments,(SELECT COUNT(*) FROM invoices WHERE sale_id=? AND status<>'cancelled') invoices",[invoiceId,saleId]);
  assert.equal(Number(counts[0]!.payments),2);assert.equal(Number(counts[0]!.invoices),1);
 }finally{await connection.end();await pool.end()}
});
