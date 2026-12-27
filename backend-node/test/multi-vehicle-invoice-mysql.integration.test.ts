import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehicleInvoiceFixture,createMultiVehicleSaleFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_INVOICE_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI API réelle : facture principale unique et montants par VIN identiques à la vente',{
 skip:!enabled,timeout:120000,
},async()=>{
 const fixture=await createMultiVehicleSaleFixture({vehicleCount:3});
 const{saleId,physical}=fixture;
  const[sales]=await pool.execute<RowDataPacket[]>('SELECT * FROM sales WHERE id=?',[saleId]);
  assert.equal(sales.length,1);
  const sale=sales[0]!;
  assert.equal(physical.length,3);
  const{invoiceId,body}=await createMultiVehicleInvoiceFixture(fixture);
  const[invoices]=await pool.execute<RowDataPacket[]>('SELECT * FROM invoices WHERE id=?',[invoiceId]);
  assert.equal(invoices.length,1);
  for(const column of ['subtotal','discount_total','tax_total','total'])assert.equal(Number(invoices[0]![column]),Number(sale[column]),column);
  const[items]=await pool.execute<RowDataPacket[]>('SELECT vehicle_id,quantity,unit_price,discount,tax_rate,line_total FROM invoice_items WHERE invoice_id=? ORDER BY vehicle_id',[invoiceId]);
  assert.deepEqual(items.map(row=>String(row.vehicle_id)),[...fixture.vehicleIds].sort((a,b)=>Number(a)-Number(b)));
  const physicalByVin=new Map(physical.map(row=>[String(row.vehicle_id),row]));
  for(const item of items){const source=physicalByVin.get(String(item.vehicle_id))!;for(const column of ['quantity','unit_price','discount','tax_rate','line_total'])assert.equal(Number(item[column]),Number(source[column]),`${item.vehicle_id} ${column}`)}
  const duplicate=await fixture.auth(fixture.api.post('/api/invoices')).send({...body,idempotencyKey:`second-${fixture.suffix}`});
  assert.equal(duplicate.status,409,JSON.stringify(duplicate.body));
  const[count]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) n FROM invoices WHERE sale_id=? AND status<>'cancelled'",[saleId]);
  assert.equal(Number(count[0]?.n),1);
});
