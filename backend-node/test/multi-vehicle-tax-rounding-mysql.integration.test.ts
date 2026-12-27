import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehicleCommercialFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_TAX_ROUNDING_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI fiscalité : pro forma quantité 2, TVA 18 %, remise et centimes identiques à la facture',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleCommercialFixture();
 const ids=fixture.vehicleIds.slice(0,2),modelId=fixture.commercialModelIds[0];
 const validUntil=new Date(Date.now()+45*86400000).toISOString().slice(0,10);
 const proforma=await fixture.auth(fixture.api.post('/api/proformas')).send({customerId:fixture.customerId,validUntil,clientRequestId:randomUUID(),taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18,items:[{commercialModelId:modelId,quantity:2,unitPrice:12345678.91,discount:0.03}]});
 assert.equal(proforma.status,201,proforma.text);const proformaId=String(proforma.body.id);
 const issued=await fixture.auth(fixture.api.post(`/api/proformas/${proformaId}/issue`));assert.equal(issued.status,200,issued.text);
 const created=await fixture.auth(fixture.api.post('/api/sales')).send({customerId:fixture.customerId,agencyId:fixture.agencyId,sourceProformaId:proformaId,idempotencyKey:randomUUID(),items:ids.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
 assert.equal(created.status,201,created.text);const saleId=String(created.body.id??created.body.saleId);
 const[amounts]=await pool.execute<RowDataPacket[]>('SELECT p.subtotal p_subtotal,p.discount_total p_discount,p.tax_total p_tax,p.total p_total,s.subtotal,s.discount_total,s.tax_total,s.total FROM proformas p JOIN sales s ON s.source_proforma_id=p.id WHERE s.id=?',[saleId]);assert.equal(amounts.length,1);
 for(const[key,source]of [['subtotal','p_subtotal'],['discount_total','p_discount'],['tax_total','p_tax'],['total','p_total']] as const)assert.equal(Number(amounts[0]![key]),Number(amounts[0]![source]),key);
 assert.equal(Number(amounts[0]!.discount_total),0.03);assert.ok(Number(amounts[0]!.tax_total)>0);
 const[physical]=await pool.execute<RowDataPacket[]>('SELECT vehicle_id,description,quantity,unit_price,discount,line_total FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);assert.equal(physical.length,2);
 const invoice=await fixture.auth(fixture.api.post('/api/invoices')).send({invoiceType:'vehicle',customerId:fixture.customerId,saleId,issueDate:new Date().toISOString().slice(0,10),idempotencyKey:randomUUID(),items:physical.map(line=>({vehicleId:String(line.vehicle_id),description:line.description,quantity:1,unitPrice:Number(line.unit_price),discount:Number(line.discount)}))});
 assert.equal(invoice.status,201,invoice.text);
 const[charged]=await pool.execute<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total FROM invoices WHERE id=?',[invoice.body.id]);
 for(const key of ['subtotal','discount_total','tax_total','total'])assert.equal(Number(charged[0]![key]),Number(amounts[0]![key]),key);
 const[lineTotals]=await pool.execute<RowDataPacket[]>('SELECT SUM(line_total) total,SUM(tax_amount) tax FROM invoice_items WHERE invoice_id=?',[invoice.body.id]);assert.equal(Number(lineTotals[0]!.total),Number(amounts[0]!.total));assert.equal(Number(lineTotals[0]!.tax),Number(amounts[0]!.tax_total));
});
