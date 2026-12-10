import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI pro forma émise 2+1 : conversion fidèle, VIN uniques et seconde conversion refusée',{
 skip:process.env.MULTI_VEHICLE_PROFORMA_CONVERSION_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[columns]=await db.query<RowDataPacket[]>('SHOW COLUMNS FROM vehicles');
  const names=columns.filter(column=>column.Field!=='id'&&!String(column.Extra).includes('GENERATED')).map(column=>String(column.Field));
  const vehicleIds:string[]=[];
  for(const sourceId of [45,52,53,53]){
   const vin=`MP${randomUUID().replaceAll('-','').slice(0,15).toUpperCase()}`,stock=`PRO-${randomUUID().slice(0,10).toUpperCase()}`;
   const expression=names.map(column=>['vin','stock_number','status'].includes(column)?'?':`\`${column}\``).join(',');
   const[created]=await db.execute<ResultSetHeader>(`INSERT INTO vehicles(${names.map(column=>`\`${column}\``).join(',')}) SELECT ${expression} FROM vehicles WHERE id=?`,[vin,stock,'available',sourceId]);
   vehicleIds.push(String(created.insertId));
  }
  const[models]=await db.query<RowDataPacket[]>('SELECT id,version_id FROM commercial_models WHERE version_id IN (2,4) ORDER BY version_id');assert.equal(models.length,2);
  const permissions=['proformas.create','proformas.view','proformas.issue','vehicles.view','sales.create'].map(code=>({code,scope:'AGENCY' as const}));
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions});
  const proforma=await request(createApp()).post('/api/proformas').set('Authorization',`Bearer ${token}`).send({customerId:'1',validUntil:'2027-01-31',clientRequestId:randomUUID(),items:[{commercialModelId:String(models[0]!.id),quantity:2,unitPrice:11000000.01,discount:0.01},{commercialModelId:String(models[1]!.id),quantity:1,unitPrice:11000000,discount:0}]});
  assert.equal(proforma.status,201,JSON.stringify(proforma.body));
  const proformaId=String(proforma.body.id);
  const issued=await request(createApp()).post(`/api/proformas/${proformaId}/issue`).set('Authorization',`Bearer ${token}`);
  assert.equal(issued.status,200,JSON.stringify(issued.body));
  const[before]=await db.query<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total FROM proformas WHERE id=?',[proformaId]);
  const conversion={customerId:'1',agencyId:'1',sourceProformaId:proformaId,idempotencyKey:randomUUID(),items:vehicleIds.slice(0,3).map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))};
  const wrongModel=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({...conversion,idempotencyKey:randomUUID(),items:[vehicleIds[0],vehicleIds[2],vehicleIds[3]].map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
  assert.equal(wrongModel.status,409,JSON.stringify(wrongModel.body));
  const created=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send(conversion);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const saleId=String(created.body.id??created.body.saleId);
  const[after]=await db.query<RowDataPacket[]>('SELECT source_proforma_id,subtotal,discount_total,tax_total,total FROM sales WHERE id=?',[saleId]);assert.equal(String(after[0]!.source_proforma_id),proformaId);
  for(const column of ['subtotal','discount_total','tax_total','total'])assert.equal(Number(after[0]![column]),Number(before[0]![column]),column);
  const[lines]=await db.query<RowDataPacket[]>('SELECT si.vehicle_id,si.source_proforma_item_id,si.commercial_group_ref,v.version_id FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=? ORDER BY v.version_id,si.vehicle_id',[saleId]);
  assert.deepEqual(lines.map(line=>Number(line.version_id)),[2,2,4]);assert.ok(lines.every(line=>line.source_proforma_item_id&&line.commercial_group_ref));
  const duplicate=await request(createApp()).post('/api/sales').set('Authorization',`Bearer ${token}`).send({...conversion,idempotencyKey:randomUUID()});assert.equal(duplicate.status,409,JSON.stringify(duplicate.body));
  const[original]=await db.query<RowDataPacket[]>('SELECT status,total FROM proformas WHERE id=?',[proformaId]);assert.equal(original[0]!.status,'issued');assert.equal(Number(original[0]!.total),Number(before[0]!.total));
 }finally{await db.end();await pool.end()}
});
