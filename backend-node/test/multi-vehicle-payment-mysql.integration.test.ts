import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehiclePayableFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_PAYMENT_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI règlement partiel : créance globale et reçu unique sans nouvelle facture',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehiclePayableFixture();
 const{invoiceId,saleId,methodId,treasuryAccountId}=fixture;
 const[invoices]=await pool.execute<RowDataPacket[]>('SELECT balance_due FROM invoices WHERE id=?',[invoiceId]);
 const before=Number(invoices[0]!.balance_due),amount=1_000_000,key=randomUUID();
 const body={paymentMethodId:methodId,treasuryAccountId,amount,idempotencyKey:key};
 const paid=await fixture.auth(fixture.api.post(`/api/invoices/${invoiceId}/payments`)).send(body);
 assert.equal(paid.status,201,paid.text);
 const[payment]=await pool.execute<RowDataPacket[]>('SELECT id,amount,status FROM payments WHERE invoice_id=? AND idempotency_key=?',[invoiceId,key]);
 assert.equal(payment.length,1);assert.equal(Number(payment[0]!.amount),amount);
 const[financial]=await pool.execute<RowDataPacket[]>('SELECT status,amount_paid,balance_due FROM invoices WHERE id=?',[invoiceId]);
 assert.equal(financial[0]!.status,'partially_paid');assert.equal(Number(financial[0]!.balance_due),before-amount);
 const[sale]=await pool.execute<RowDataPacket[]>('SELECT balance_due FROM sales WHERE id=?',[saleId]);assert.equal(Number(sale[0]!.balance_due),before-amount);
 const[mainInvoices]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) n FROM invoices WHERE sale_id=? AND invoice_type='vehicle' AND status<>'cancelled'",[saleId]);assert.equal(Number(mainInvoices[0]?.n),1);
 const[receipts]=await pool.execute<RowDataPacket[]>('SELECT COUNT(*) n FROM documents WHERE source_key=?',[`payment:${payment[0]!.id}:confirmed:v1`]);assert.equal(Number(receipts[0]?.n),1);
 const replay=await fixture.auth(fixture.api.post(`/api/invoices/${invoiceId}/payments`)).send(body);
 assert.equal(replay.status,200,replay.text);
 const[count]=await pool.execute<RowDataPacket[]>('SELECT COUNT(*) n FROM payments WHERE invoice_id=? AND idempotency_key=?',[invoiceId,key]);assert.equal(Number(count[0]?.n),1);
});
