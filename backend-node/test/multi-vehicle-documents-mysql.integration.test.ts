import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {renderInvoiceDocument,renderProformaDocument,renderSaleOrderDocument} from '../src/modules/documents/commercial-document.js';
import {createMultiVehicleCommercialFixture} from './helpers/multi-vehicle-qualification-fixture.js';

function extract(buffer:Buffer){
 assert.equal(buffer.subarray(0,5).toString(),'%PDF-');
 const result=spawnSync('pdftotext',['-layout','-','-'],{input:buffer,maxBuffer:2_000_000});
 assert.equal(result.status,0,result.stderr.toString());
 return result.stdout.toString('utf8');
}

const enabled=process.env.MULTI_VEHICLE_DOCUMENT_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI vrais PDF : commande et facture gardent les VIN, pro forma les masque, quantités groupées',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleCommercialFixture();
 const validUntil=new Date(Date.now()+45*86400000).toISOString().slice(0,10);
 const proforma=await fixture.auth(fixture.api.post('/api/proformas')).send({customerId:fixture.customerId,validUntil,clientRequestId:randomUUID(),items:[{commercialModelId:fixture.commercialModelIds[0],quantity:2,unitPrice:11000000,discount:0},{commercialModelId:fixture.commercialModelIds[1],quantity:1,unitPrice:11000000,discount:0}]});
 assert.equal(proforma.status,201,proforma.text);
 const issued=await fixture.auth(fixture.api.post(`/api/proformas/${proforma.body.id}/issue`));assert.equal(issued.status,200,issued.text);
 const sale=await fixture.auth(fixture.api.post('/api/sales')).send({customerId:fixture.customerId,agencyId:fixture.agencyId,sourceProformaId:String(proforma.body.id),idempotencyKey:randomUUID(),items:fixture.vehicleIds.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
 assert.equal(sale.status,201,sale.text);const saleId=String(sale.body.id??sale.body.saleId);
 const[physical]=await pool.execute<RowDataPacket[]>('SELECT vehicle_id,description,unit_price,discount FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);assert.equal(physical.length,3);
 const invoice=await fixture.auth(fixture.api.post('/api/invoices')).send({invoiceType:'vehicle',customerId:fixture.customerId,saleId,issueDate:new Date().toISOString().slice(0,10),idempotencyKey:randomUUID(),items:physical.map(row=>({vehicleId:String(row.vehicle_id),description:row.description,quantity:1,unitPrice:Number(row.unit_price),discount:Number(row.discount)}))});
 assert.equal(invoice.status,201,invoice.text);const invoiceId=String(invoice.body.id);
 const orderPdf=extract(await renderSaleOrderDocument(saleId)),invoicePdf=extract(await renderInvoiceDocument(invoiceId));
 const[vins]=await pool.execute<RowDataPacket[]>('SELECT vin FROM vehicles WHERE id IN (?,?,?) ORDER BY id',fixture.vehicleIds);
 for(const[kind,document]of [['commande',orderPdf],['facture',invoicePdf]]as const){for(const row of vins)assert.ok(document.includes(String(row.vin)),`${kind} sans ${row.vin}`);assert.match(document,/\b2\b/,`${kind} sans regroupement de deux véhicules`)}
 const fromSale=await fixture.auth(fixture.api.post(`/api/proformas/from-sale/${saleId}`));assert.equal(fromSale.status,201,fromSale.text);
 const proformaPdf=extract(await renderProformaDocument(String(fromSale.body.id)));
 for(const row of vins)assert.ok(!proformaPdf.includes(String(row.vin)),`VIN ${row.vin} divulgué dans la pro forma`);
 assert.match(proformaPdf,/\b2\b/,'pro forma sans regroupement de deux véhicules');
 const[totals]=await pool.execute<RowDataPacket[]>('SELECT s.total sale_total,p.total proforma_total,i.total invoice_total FROM sales s JOIN proformas p ON p.source_sale_id=s.id JOIN invoices i ON i.sale_id=s.id WHERE s.id=?',[saleId]);
 assert.equal(Number(totals[0]?.sale_total),Number(totals[0]?.proforma_total));assert.equal(Number(totals[0]?.sale_total),Number(totals[0]?.invoice_total));
});
