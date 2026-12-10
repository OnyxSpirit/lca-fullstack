import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI PV : contenu propre au VIN et rejeu de signature sans doublon',{
 skip:process.env.MULTI_VEHICLE_DELIVERY_PROOF_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[deliveries]=await db.query<RowDataPacket[]>("SELECT d.id,v.vin,d.vehicle_id,d.sale_id FROM deliveries d JOIN vehicles v ON v.id=d.vehicle_id WHERE d.vehicle_id IN (45,52,53) AND d.status='delivered' ORDER BY d.vehicle_id");
  assert.equal(deliveries.length,3);
  for(const delivery of deliveries){
   const[archives]=await db.query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`delivery:${delivery.id}:finalized:v2`]);assert.equal(archives.length,1);
   const pdf=await readDocumentFile(String(archives[0]!.file_url),archives[0]!.file_hash);
   const extracted=spawnSync('pdftotext',['-layout','-','-'],{input:pdf,maxBuffer:2_000_000});assert.equal(extracted.status,0,extracted.stderr.toString());
   const text=extracted.stdout.toString('utf8');assert.ok(text.includes(String(delivery.vin)),`PV ${delivery.id} sans VIN`);
   for(const other of deliveries.filter(row=>row.id!==delivery.id))assert.ok(!text.includes(String(other.vin)),`PV ${delivery.id} contient le VIN ${other.vin}`);
  }
  const first=deliveries[0]!,token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',mockRbac:false});
  const replay=await request(createApp()).post(`/api/deliveries/${first.id}/sign`).set('Authorization',`Bearer ${token}`).send({signerName:'Réceptionnaire fictif 1',consentText:'PV officiel signé manuscritement après remise',mileageAtDelivery:1});
  assert.equal(replay.status,200,JSON.stringify(replay.body));
  const[counts]=await db.query<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM delivery_signatures WHERE delivery_id=?) signatures,(SELECT COUNT(*) FROM documents WHERE source_key=?) archives",[first.id,`delivery:${first.id}:finalized:v2`]);
  assert.equal(Number(counts[0]!.signatures),1);assert.equal(Number(counts[0]!.archives),1);
 }finally{await db.end();await pool.end()}
});
