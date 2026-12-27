import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehiclePayableFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_PAYMENT_SETTLE_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI deux règlements : solde global nul sans seconde facture',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehiclePayableFixture();
 const{invoiceId,saleId,methodId,treasuryAccountId}=fixture;
 const[initial]=await pool.execute<RowDataPacket[]>('SELECT balance_due FROM invoices WHERE id=?',[invoiceId]);
 const initialBalance=Number(initial[0]!.balance_due);
 const first=await fixture.auth(fixture.api.post(`/api/invoices/${invoiceId}/payments`)).send({paymentMethodId:methodId,treasuryAccountId,amount:1_000_000,idempotencyKey:randomUUID()});
 assert.equal(first.status,201,first.text);
 const[partial]=await pool.execute<RowDataPacket[]>('SELECT balance_due,status FROM invoices WHERE id=?',[invoiceId]);
 assert.equal(partial[0]!.status,'partially_paid');assert.equal(Number(partial[0]!.balance_due),initialBalance-1_000_000);
 const destinations=await fixture.auth(fixture.api.get(`/api/invoices/${invoiceId}/payment-destinations?paymentMethodId=${methodId}`));
 assert.equal(destinations.status,200,destinations.text);assert.ok(destinations.body.items.some((item:{id:string})=>String(item.id)===treasuryAccountId));
 const amount=Number(partial[0]!.balance_due);
 const paid=await fixture.auth(fixture.api.post(`/api/invoices/${invoiceId}/payments`)).send({paymentMethodId:methodId,treasuryAccountId,amount,idempotencyKey:randomUUID()});
 assert.equal(paid.status,201,paid.text);
 const[after]=await pool.execute<RowDataPacket[]>('SELECT status,amount_paid,balance_due,total FROM invoices WHERE id=?',[invoiceId]);
 assert.equal(after[0]!.status,'paid');assert.equal(Number(after[0]!.balance_due),0);assert.equal(Number(after[0]!.amount_paid),Number(after[0]!.total));
 const[sale]=await pool.execute<RowDataPacket[]>('SELECT balance_due,deposit_amount FROM sales WHERE id=?',[saleId]);assert.equal(Number(sale[0]!.balance_due),0);assert.equal(Number(sale[0]!.deposit_amount),Number(after[0]!.total));
 const[counts]=await pool.execute<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM payments WHERE invoice_id=?) payments,(SELECT COUNT(*) FROM invoices WHERE sale_id=? AND status<>'cancelled') invoices",[invoiceId,saleId]);
 assert.equal(Number(counts[0]!.payments),2);assert.equal(Number(counts[0]!.invoices),1);
});
