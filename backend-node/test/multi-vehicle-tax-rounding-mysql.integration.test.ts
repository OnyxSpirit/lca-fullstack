import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI fiscalité : pro forma quantité 2, TVA 18 %, remise et centimes identiques à la facture',{
 skip:process.env.MULTI_VEHICLE_TAX_ROUNDING_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[columns]=await db.query<RowDataPacket[]>('SHOW COLUMNS FROM vehicles');const names=columns.filter(column=>column.Field!=='id'&&!String(column.Extra).includes('GENERATED')).map(column=>String(column.Field));
  const ids:string[]=[];
  for(const sourceId of [45,52]){
   const vin=`MT${randomUUID().replaceAll('-','').slice(0,15).toUpperCase()}`,stock=`TAX-${randomUUID().slice(0,10).toUpperCase()}`;
   const expression=names.map(column=>['vin','stock_number','status'].includes(column)?'?':`\`${column}\``).join(',');
   const[result]=await db.execute<ResultSetHeader>(`INSERT INTO vehicles(${names.map(column=>`\`${column}\``).join(',')}) SELECT ${expression} FROM vehicles WHERE id=?`,[vin,stock,'available',sourceId]);ids.push(String(result.insertId));
  }
  const[model]=await db.query<RowDataPacket[]>('SELECT id FROM commercial_models WHERE version_id=2');assert.equal(model.length,1);
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:['proformas.create','proformas.view','proformas.issue','vehicles.view','sales.create','sales.tax.override','billing.invoice.create'].map(code=>({code,scope:'AGENCY'}))});
  const proforma=await request(createApp()).post('/api/proformas').set('Authorization',`Bearer ${token}`).send({customerId:'1',validUntil:'2027-01-31',clientRequestId:randomUUID(),taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18,items:[{commercialModelId:String(model[0]!.id),quantity:2,unitPrice:12345678.91,discount:0.03}]});
  assert.equal(proforma.status,201,JSON.stringify(proforma.body));const proformaId=String(proforma.body.id);
  const issued=await request(createApp()).post(`/api/proformas/${proformaId}/issue`).set('Authorization',`Bearer ${token}`);assert.equal(issued.status,200,JSON.stringify(issued.body));
  const created=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({customerId:'1',agencyId:'1',sourceProformaId:proformaId,idempotencyKey:randomUUID(),items:ids.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
  assert.equal(created.status,201,JSON.stringify(created.body));const saleId=String(created.body.id??created.body.saleId);
  const[amounts]=await db.query<RowDataPacket[]>('SELECT p.subtotal p_subtotal,p.discount_total p_discount,p.tax_total p_tax,p.total p_total,s.subtotal,s.discount_total,s.tax_total,s.total FROM proformas p JOIN sales s ON s.source_proforma_id=p.id WHERE s.id=?',[saleId]);assert.equal(amounts.length,1);
  for(const[key,source]of [['subtotal','p_subtotal'],['discount_total','p_discount'],['tax_total','p_tax'],['total','p_total']] as const)assert.equal(Number(amounts[0]![key]),Number(amounts[0]![source]),key);
  assert.equal(Number(amounts[0]!.discount_total),0.03);assert.ok(Number(amounts[0]!.tax_total)>0);
  const[physical]=await db.query<RowDataPacket[]>('SELECT vehicle_id,description,quantity,unit_price,discount,line_total FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);assert.equal(physical.length,2);
  const invoice=await request(createApp()).post('/api/invoices').set('Authorization',`Bearer ${token}`).send({invoiceType:'vehicle',customerId:'1',saleId,issueDate:new Date().toISOString().slice(0,10),idempotencyKey:randomUUID(),items:physical.map(line=>({vehicleId:String(line.vehicle_id),description:line.description,quantity:1,unitPrice:Number(line.unit_price),discount:Number(line.discount)}))});
  assert.equal(invoice.status,201,JSON.stringify(invoice.body));
  const[charged]=await db.query<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total FROM invoices WHERE id=?',[invoice.body.id]);
  for(const key of ['subtotal','discount_total','tax_total','total'])assert.equal(Number(charged[0]![key]),Number(amounts[0]![key]),key);
  const[lineTotals]=await db.query<RowDataPacket[]>('SELECT SUM(line_total) total,SUM(tax_amount) tax FROM invoice_items WHERE invoice_id=?',[invoice.body.id]);assert.equal(Number(lineTotals[0]!.total),Number(amounts[0]!.total));assert.equal(Number(lineTotals[0]!.tax),Number(amounts[0]!.tax_total));
 }finally{await db.end();await pool.end()}
});
