import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehiclePayableFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_PROGRESS_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI progression : trois VIN confirmés puis prêts sans nouvelle créance',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehiclePayableFixture();
 const{saleId,invoiceId,methodId,treasuryAccountId}=fixture;
 const[invoice]=await pool.execute<RowDataPacket[]>('SELECT balance_due FROM invoices WHERE id=?',[invoiceId]);
 const paid=await fixture.auth(fixture.api.post(`/api/invoices/${invoiceId}/payments`)).send({paymentMethodId:methodId,treasuryAccountId,amount:Number(invoice[0]!.balance_due),idempotencyKey:randomUUID()});
 assert.equal(paid.status,201,paid.text);
 for(const status of ['ordered','confirmed','preparation','ready_for_delivery']){
  const response=await fixture.auth(fixture.api.patch(`/api/sales/${saleId}/status`)).send({status});
  assert.equal(response.status,200,`${status}: ${response.text}`);
 }
 const[physical]=await pool.execute<RowDataPacket[]>('SELECT v.status FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=?',[saleId]);
 assert.equal(physical.length,3);assert.ok(physical.every(row=>row.status==='sold'));
 const[financial]=await pool.execute<RowDataPacket[]>("SELECT s.status,s.balance_due,(SELECT COUNT(*) FROM invoices i WHERE i.sale_id=s.id AND i.status<>'cancelled') invoices FROM sales s WHERE s.id=?",[saleId]);
 assert.equal(financial[0]!.status,'ready_for_delivery');assert.equal(Number(financial[0]!.balance_due),0);assert.equal(Number(financial[0]!.invoices),1);
 const[archive]=await pool.execute<RowDataPacket[]>('SELECT COUNT(*) n FROM documents WHERE source_key=?',[`sale:${saleId}:confirmed:v2`]);assert.equal(Number(archive[0]?.n),1);
});
