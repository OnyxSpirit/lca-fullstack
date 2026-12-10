import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI progression : trois VIN confirmés puis prêts sans nouvelle créance',{
 skip:process.env.MULTI_VEHICLE_PROGRESS_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[rows]=await connection.query<RowDataPacket[]>('SELECT sale_id FROM sale_items WHERE vehicle_id=45 ORDER BY id DESC LIMIT 1');const saleId=String(rows[0]?.sale_id??'');assert.match(saleId,/^[1-9]\d*$/);
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',permissions:[{code:'sales.confirm',scope:'AGENCY'},{code:'sales.view',scope:'AGENCY'}]});
  for(const status of ['ordered','confirmed','preparation','ready_for_delivery']){
   const response=await request(createApp()).patch(`/api/sales/${saleId}/status`).set('Authorization',`Bearer ${token}`).send({status});
   assert.equal(response.status,200,`${status}: ${JSON.stringify(response.body)}`);
  }
  const[physical]=await connection.query<RowDataPacket[]>('SELECT v.status FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=?',[saleId]);
  assert.equal(physical.length,3);assert.ok(physical.every(row=>row.status==='sold'));
  const[financial]=await connection.query<RowDataPacket[]>("SELECT s.status,s.balance_due,(SELECT COUNT(*) FROM invoices i WHERE i.sale_id=s.id AND i.status<>'cancelled') invoices FROM sales s WHERE s.id=?",[saleId]);
  assert.equal(financial[0]!.status,'ready_for_delivery');assert.equal(Number(financial[0]!.balance_due),0);assert.equal(Number(financial[0]!.invoices),1);
  const[archive]=await connection.query<RowDataPacket[]>('SELECT COUNT(*) n FROM documents WHERE source_key=?',[`sale:${saleId}:confirmed:v2`]);assert.equal(Number(archive[0]?.n),1);
 }finally{await connection.end();await pool.end()}
});
