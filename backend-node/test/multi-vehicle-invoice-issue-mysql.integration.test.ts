import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import {PNG} from 'pngjs';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI émission : snapshot VN/VO, archive PDF et facture unique',{
 skip:process.env.MULTI_VEHICLE_ISSUE_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const directory='/tmp/lca-multi-ged-20261210/1/2026/12';
  await mkdir(directory,{recursive:true});
  for(const [name,table,id] of [['signature','user_signature_versions',34],['cachet','service_stamp_versions',27]] as const){
   const image=new PNG({width:40,height:20});
   for(let y=0;y<20;y++)for(let x=0;x<40;x++){const index=(y*40+x)*4;image.data[index]=name==='signature'?28:124;image.data[index+1]=35;image.data[index+2]=40;image.data[index+3]=255}
   const buffer=PNG.sync.write(image),fileName=`fixture-multi-${name}.png`,hash=createHash('sha256').update(buffer).digest('hex');
   await writeFile(`${directory}/${fileName}`,buffer);
   await connection.query(`UPDATE ${table} SET file_url=?,file_hash=? WHERE id=?`,[`ged:1/2026/12/${fileName}`,hash,id]);
  }
  const[rows]=await connection.query<RowDataPacket[]>("SELECT i.id,i.status,s.id sale_id FROM invoices i JOIN sales s ON s.id=i.sale_id JOIN sale_items si ON si.sale_id=s.id WHERE si.vehicle_id=55 AND i.status<>'cancelled' ORDER BY i.id DESC LIMIT 1");
  const invoiceId=String(rows[0]?.id??'');assert.match(invoiceId,/^[1-9]\d*$/);
  const token=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',mockRbac:false});
  const response=await request(createApp()).patch(`/api/invoices/${invoiceId}/status`).set('Authorization',`Bearer ${token}`).send({status:'issued'});
  assert.equal(response.status,200,JSON.stringify(response.body));
  const[items]=await connection.query<RowDataPacket[]>('SELECT ii.vehicle_id,ii.vehicle_nature_snapshot,v.vehicle_type FROM invoice_items ii JOIN vehicles v ON v.id=ii.vehicle_id WHERE ii.invoice_id=? ORDER BY ii.vehicle_id',[invoiceId]);
  assert.equal(items.length,2);
  for(const item of items)assert.equal(item.vehicle_nature_snapshot,item.vehicle_type==='new'?'NEW':'USED');
  const[archives]=await connection.query<RowDataPacket[]>("SELECT file_url,file_hash FROM documents WHERE source_key=? AND is_archived=FALSE",[`invoice:${invoiceId}:issued:v2`]);
  assert.equal(archives.length,1);
  const pdf=await readDocumentFile(String(archives[0]!.file_url),archives[0]!.file_hash);
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  const second=await request(createApp()).patch(`/api/invoices/${invoiceId}/status`).set('Authorization',`Bearer ${token}`).send({status:'issued'});
  assert.equal(second.status,200,JSON.stringify(second.body));
  const[stillOne]=await connection.query<RowDataPacket[]>("SELECT COUNT(*) n FROM documents WHERE source_key=?",[`invoice:${invoiceId}:issued:v2`]);
  assert.equal(Number(stillOne[0]?.n),1);
 }finally{await connection.end();await pool.end()}
});
