import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehicleInvoiceFixture,createMultiVehicleSaleFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_INVOICE_GUARD_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI facture brouillon : rejet des changements de VIN/prix et métadonnées modifiables',{
 skip:!enabled,timeout:120000,
},async()=>{
 const fixture=await createMultiVehicleSaleFixture({vehicleCount:2});
 const{saleId,physical}=fixture;
 const lines=physical.map(row=>({vehicleId:String(row.vehicle_id),description:String(row.description),quantity:Number(row.quantity),unitPrice:Number(row.unit_price),discount:Number(row.discount)}));
 const{invoiceId,body}=await createMultiVehicleInvoiceFixture(fixture);
 const issueDate=body.issueDate;
  const changed=await fixture.auth(fixture.api.patch(`/api/invoices/${invoiceId}`)).send({issueDate,items:[{...lines[0],unitPrice:1},lines[1]]});
  assert.equal(changed.status,409,JSON.stringify(changed.body));
  const metadata=await fixture.auth(fixture.api.patch(`/api/invoices/${invoiceId}`)).send({issueDate,notes:'Facture de la vente fictive',items:lines});
  assert.equal(metadata.status,200,JSON.stringify(metadata.body));
  const[after]=await pool.execute<RowDataPacket[]>('SELECT unit_price FROM invoice_items WHERE invoice_id=? ORDER BY id',[invoiceId]);
  assert.deepEqual(after.map(row=>Number(row.unit_price)),lines.map(line=>line.unitPrice));
  const[header]=await pool.execute<RowDataPacket[]>('SELECT total FROM invoices WHERE id=?',[invoiceId]);
  const[sale]=await pool.execute<RowDataPacket[]>('SELECT total FROM sales WHERE id=?',[saleId]);
  assert.equal(Number(header[0]?.total),Number(sale[0]?.total));
});
