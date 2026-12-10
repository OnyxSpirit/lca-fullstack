import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {lockActiveSaleInvoice} from '../src/modules/billing/sale-financial-gate.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI facture mixte VN/VO : snapshots et ventilation comptable par nature',{
 skip:process.env.MULTI_VEHICLE_MIXED_NATURE_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[columns]=await db.query<RowDataPacket[]>('SHOW COLUMNS FROM vehicles');const names=columns.filter(column=>column.Field!=='id'&&!String(column.Extra).includes('GENERATED')).map(column=>String(column.Field));
  const vehicleIds:string[]=[];
  for(const[sourceId,nature]of [[45,'new'],[53,'used']] as const){
   const overrides:Record<string,string>={vin:`MM${randomUUID().replaceAll('-','').slice(0,15).toUpperCase()}`,stock_number:`MIX-${randomUUID().slice(0,10).toUpperCase()}`,status:'available',vehicle_type:nature};
   const expression=names.map(column=>Object.hasOwn(overrides,column)?'?':`\`${column}\``).join(',');const parameters=names.filter(column=>Object.hasOwn(overrides,column)).map(column=>overrides[column]!);
   const[created]=await db.execute<ResultSetHeader>(`INSERT INTO vehicles(${names.map(column=>`\`${column}\``).join(',')}) SELECT ${expression} FROM vehicles WHERE id=?`,[...parameters,sourceId]);vehicleIds.push(String(created.insertId));
  }
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:['sales.create','sales.view','sales.tax.override','billing.invoice.create','billing.invoice.view'].map(code=>({code,scope:'AGENCY'}))});
  const sale=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({customerId:'1',agencyId:'1',taxMode:'TAX_EXEMPT',priceInputMode:'HT',idempotencyKey:randomUUID(),items:vehicleIds.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
  assert.equal(sale.status,201,JSON.stringify(sale.body));const saleId=String(sale.body.id??sale.body.saleId);
  const[lines]=await db.query<RowDataPacket[]>('SELECT vehicle_id,description,unit_price,discount FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);assert.equal(lines.length,2);
  const invoice=await request(createApp()).post('/api/invoices').set('Authorization',`Bearer ${token}`).send({invoiceType:'vehicle',customerId:'1',saleId,issueDate:new Date().toISOString().slice(0,10),idempotencyKey:randomUUID(),items:lines.map(line=>({vehicleId:String(line.vehicle_id),description:line.description,quantity:1,unitPrice:Number(line.unit_price),discount:Number(line.discount)}))});
  assert.equal(invoice.status,201,JSON.stringify(invoice.body));const invoiceId=String(invoice.body.id);
  const issuer=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',mockRbac:false});
  const issued=await request(createApp()).patch(`/api/invoices/${invoiceId}/status`).set('Authorization',`Bearer ${issuer}`).send({status:'issued'});assert.equal(issued.status,200,JSON.stringify(issued.body));
  const gate=await pool.getConnection();try{await assert.rejects(()=>lockActiveSaleInvoice(gate,saleId,'preparation'),(error:unknown)=>typeof error==='object'&&error!==null&&'status' in error&&error.status===409)}finally{gate.release()}
  const[items]=await db.query<RowDataPacket[]>('SELECT vehicle_nature_snapshot,line_total FROM invoice_items WHERE invoice_id=? ORDER BY vehicle_id',[invoiceId]);assert.deepEqual(items.map(item=>item.vehicle_nature_snapshot).sort(),['NEW','USED']);
  const[header]=await db.query<RowDataPacket[]>('SELECT total,tax_total FROM invoices WHERE id=?',[invoiceId]);assert.equal(Number(header[0]!.tax_total),0);
  const code='QUALMULTI_20261210_MIXED';const[existing]=await db.query<RowDataPacket[]>('SELECT id FROM accounting_schemes WHERE code=?',[code]);
  if(!existing.length){const[scheme]=await db.execute<ResultSetHeader>("INSERT INTO accounting_schemes(code,domain_code,condition_invoice_type,condition_vehicle_nature,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) SELECT ?,'VENTES','vehicle','MIXED','INVOICE_ISSUED','Qualification mixte fictive',journal_id,1,'2026-01-01','2026-01-01','ACTIVE',75 FROM accounting_schemes WHERE id=11",[code]);assert.equal(scheme.affectedRows,1);
   await db.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,1,'DEBIT','TOTAL','FIXED',16,'Client'),(?,2,'CREDIT','VEHICLE_NEW_HT','FIXED',27,'Vente VN'),(?,3,'CREDIT','VEHICLE_USED_HT','FIXED',28,'Vente VO')",[scheme.insertId,scheme.insertId,scheme.insertId]);}
  await discover();const[events]=await db.query<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=?',[`INVOICE_ISSUED:${invoiceId}`]);assert.equal(events.length,1);
  const posted=await processEvent(String(events[0]!.id),'75');assert.equal(posted.status,'POSTED',JSON.stringify(posted));
  const[entries]=await db.query<RowDataPacket[]>("SELECT l.account_id,l.debit,l.credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' ORDER BY l.line_order",[`INVOICE_ISSUED:${invoiceId}`]);
  assert.equal(entries.length,3);assert.equal(Number(entries[0]!.debit),Number(header[0]!.total));assert.deepEqual(entries.slice(1).map(row=>Number(row.account_id)),[27,28]);
  assert.equal(entries.slice(1).reduce((sum,row)=>sum+Number(row.credit),0),Number(header[0]!.total));
 }finally{await db.end();await pool.end()}
});
