import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI restitutions : client 360, ventes/VIN distincts et export CSV français',{
 skip:process.env.MULTI_VEHICLE_RESTITUTIONS_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[main]=await db.query<RowDataPacket[]>("SELECT s.id FROM sales s JOIN sale_items si ON si.sale_id=s.id WHERE si.vehicle_id=45 AND s.status='delivered' ORDER BY s.id DESC LIMIT 1");
  assert.equal(main.length,1);const saleId=String(main[0]!.id);
  const permissions=['customers.view','customers.history.view','crm.prospect.view','vehicles.view','sales.view','quotations.view','service.order.view','billing.invoice.view','billing.payment.view','reporting.view','vehicles.financials.view','reporting.export'].map(code=>({code,scope:'AGENCY' as const}));
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions});
  const customer=await request(createApp()).get('/api/customers/1/360').set('Authorization',`Bearer ${token}`);
  assert.equal(customer.status,200,JSON.stringify(customer.body));
  const vehicles=Array.isArray(customer.body.vehicles)?customer.body.vehicles:customer.body.vehicles.items;
  const ids=new Set(vehicles.map((vehicle:{id:string})=>vehicle.id));
  for(const vehicleId of ['45','52','53'])assert.ok(ids.has(vehicleId),`VIN ${vehicleId} absent du client 360`);
  const customerSales=Array.isArray(customer.body.sales)?customer.body.sales:customer.body.sales.items;
  assert.equal(customerSales.filter((sale:{id:string})=>sale.id===saleId).length,1);
  const own=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',permissions:[{code:'sales.view',scope:'OWN'}]});
  const agency=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',permissions:[{code:'sales.view',scope:'AGENCY'}]});
  const ownRead=await request(createApp()).get(`/api/sales/${saleId}`).set('Authorization',`Bearer ${own}`);
  assert.equal(ownRead.status,404,JSON.stringify(ownRead.body));
  const agencyRead=await request(createApp()).get(`/api/sales/${saleId}`).set('Authorization',`Bearer ${agency}`);
  assert.equal(agencyRead.status,200,JSON.stringify(agencyRead.body));
  const foreign=issueTestAccessToken({userId:'4',email:'Saisie-7a1a6871@test.local',agencyId:'7',permissions:['sales.view','vehicles.view','proformas.view','billing.invoice.view','delivery.view','customers.view'].map(code=>({code,scope:'AGENCY'}))});
  const[delivery]=await db.query<RowDataPacket[]>('SELECT id FROM deliveries WHERE sale_id=? ORDER BY id LIMIT 1',[saleId]);assert.equal(delivery.length,1);
  const[proforma]=await db.query<RowDataPacket[]>('SELECT id FROM proformas WHERE agency_id=1 ORDER BY id DESC LIMIT 1');assert.equal(proforma.length,1);
  for(const path of [`/api/sales/${saleId}`,'/api/vehicles/45',`/api/proformas/${proforma[0]!.id}`,'/api/invoices/143',`/api/deliveries/${delivery[0]!.id}`,'/api/customers/1/360']){
   const denied=await request(createApp()).get(path).set('Authorization',`Bearer ${foreign}`);
   assert.ok([403,404].includes(denied.status),`${path}: ${JSON.stringify(denied.body)}`);
  }
  const from='2026-01-01',to='2027-12-31';
  const[expected]=await db.query<RowDataPacket[]>("SELECT COUNT(*) sales_count,COALESCE(SUM((SELECT COUNT(*) FROM sale_items si WHERE si.sale_id=s.id AND si.vehicle_id IS NOT NULL)),0) vehicles_sold,COALESCE(SUM(s.total),0) revenue FROM sales s WHERE DATE(s.sold_at) BETWEEN ? AND ? AND s.agency_id=1 AND s.status IN ('confirmed','preparation','ready_for_delivery','delivered')",[from,to]);
  const[delivered]=await db.query<RowDataPacket[]>("SELECT COUNT(*) n FROM deliveries WHERE agency_id=1 AND status='delivered' AND DATE(delivered_at) BETWEEN ? AND ?",[from,to]);
  const report=await request(createApp()).get('/api/reports/sales').query({from,to}).set('Authorization',`Bearer ${token}`);
  assert.equal(report.status,200,JSON.stringify(report.body));
  assert.equal(report.body.sales_count,Number(expected[0]!.sales_count));
  assert.equal(report.body.vehicles_sold,Number(expected[0]!.vehicles_sold));
  assert.equal(report.body.vehicles_delivered,Number(delivered[0]!.n));
  assert.equal(report.body.revenue,Number(expected[0]!.revenue));
  assert.ok(report.body.vehicles_sold>report.body.sales_count);
  const csv=await request(createApp()).get('/api/reports/export').query({section:'sales',from,to}).set('Authorization',`Bearer ${token}`);
  assert.equal(csv.status,200,csv.text);
  assert.match(csv.headers['content-type'],/text\/csv/);
  assert.match(csv.text,/Nombre de ventes/);assert.match(csv.text,/Véhicules vendus/);assert.match(csv.text,/Véhicules livrés/);
  assert.match(csv.headers['content-disposition'],/reporting-ventes-/);
 }finally{await db.end();await pool.end()}
});
