import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {renderInvoiceDocument,renderProformaDocument,renderSaleOrderDocument} from '../src/modules/documents/commercial-document.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

function extract(buffer:Buffer){
 assert.equal(buffer.subarray(0,5).toString(),'%PDF-');
 const result=spawnSync('pdftotext',['-layout','-','-'],{input:buffer,maxBuffer:2_000_000});
 assert.equal(result.status,0,result.stderr.toString());
 return result.stdout.toString('utf8');
}

test('VTE-MULTI vrais PDF : commande et facture gardent les VIN, pro forma les masque, quantités groupées',{
 skip:process.env.MULTI_VEHICLE_DOCUMENT_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[sales]=await connection.query<RowDataPacket[]>('SELECT s.id FROM sales s JOIN sale_items si ON si.sale_id=s.id WHERE si.vehicle_id=45 ORDER BY s.id DESC LIMIT 1');
  const saleId=String(sales[0]?.id??'');assert.match(saleId,/^[1-9]\d*$/);
  const[invoices]=await connection.query<RowDataPacket[]>('SELECT id FROM invoices WHERE sale_id=? AND status<>\'cancelled\' ORDER BY id DESC LIMIT 1',[saleId]);
  const invoiceId=String(invoices[0]?.id??'');assert.match(invoiceId,/^[1-9]\d*$/);
  const order=extract(await renderSaleOrderDocument(saleId));
  const invoice=extract(await renderInvoiceDocument(invoiceId));
  for(const [kind,document] of [['commande',order],['facture',invoice]] as const){
   for(const vin of ['OPS6f6fc146VIN','AB4e48e7a8VIN','UX03786ff88dVIN'])assert.ok(document.includes(vin),`${kind} sans ${vin}`);
   assert.match(document,/\b2\b/,`${kind} sans regroupement de deux véhicules`);
  }
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:[{code:'proformas.create',scope:'AGENCY'},{code:'vehicles.view',scope:'AGENCY'}]});
  const created=await request(createApp()).post(`/api/proformas/from-sale/${saleId}`).set('Authorization',`Bearer ${token}`);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const proformaId=String(created.body.id);assert.match(proformaId,/^[1-9]\d*$/);
  const proforma=extract(await renderProformaDocument(proformaId));
  for(const vin of ['OPS6f6fc146VIN','AB4e48e7a8VIN','UX03786ff88dVIN'])assert.ok(!proforma.includes(vin),`VIN ${vin} divulgué dans la pro forma`);
  assert.match(proforma,/\b2\b/,'pro forma sans regroupement de deux véhicules');
  const[totals]=await connection.query<RowDataPacket[]>('SELECT s.total sale_total,p.total proforma_total,i.total invoice_total FROM sales s JOIN proformas p ON p.source_sale_id=s.id JOIN invoices i ON i.sale_id=s.id WHERE s.id=?',[saleId]);
  assert.equal(Number(totals[0]?.sale_total),Number(totals[0]?.proforma_total));
  assert.equal(Number(totals[0]?.sale_total),Number(totals[0]?.invoice_total));
 }finally{await connection.end();await pool.end()}
});
