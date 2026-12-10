import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI livraison partielle puis complète : checklist et PV propres à chaque VIN',{
 skip:process.env.MULTI_VEHICLE_DELIVERY_FINALIZE_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 assert.equal(process.env.GED_STORAGE_DIR,'/tmp/lca-multi-ged-20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const[permissions]=await db.query<RowDataPacket[]>("SELECT id,code FROM permissions WHERE code IN ('delivery.view','delivery.prepare','delivery.checklist.view','delivery.checklist.manage','delivery.signature.capture','delivery.complete')");
  for(const permission of permissions)await db.execute("INSERT IGNORE INTO role_permissions(role_id,permission_id,scope) VALUES(58,?,'AGENCY')",[permission.id]);
  const[category]=await db.execute<ResultSetHeader>("INSERT INTO delivery_checklist_categories(concession_id,code,name,sort_order,is_active) VALUES(1,'MULTI_TEST','Contrôle fictif multivéhicule',1,TRUE)");
  await db.execute("INSERT INTO delivery_checklist_items(category_id,code,name,sort_order,is_mandatory,is_active) VALUES(?,'MULTI_VIN','VIN vérifié',1,TRUE,TRUE)",[category.insertId]);
  const[rows]=await db.query<RowDataPacket[]>("SELECT d.id,d.vehicle_id,d.sale_id,v.mileage FROM deliveries d JOIN vehicles v ON v.id=d.vehicle_id WHERE d.vehicle_id IN (45,52,53) AND d.status='planned' ORDER BY d.vehicle_id");
  assert.equal(rows.length,3);const saleId=String(rows[0]!.sale_id);
  const token=issueTestAccessToken({userId:'75',email:'b31-http-admin-4dbf68a43e5d@test.local',agencyId:'1',mockRbac:false});
  const app=createApp();
  const firstId=String(rows[0]!.id);
  const premature=await request(app).post(`/api/deliveries/${firstId}/sign`).set('Authorization',`Bearer ${token}`).send({signerName:'Réceptionnaire fictif A',consentText:'PV manuscrit à signer',mileageAtDelivery:1});
  assert.equal(premature.status,409,JSON.stringify(premature.body));
  for(const row of rows){
   const id=String(row.id);
   for(const status of ['preparing','quality_control']){const changed=await request(app).patch(`/api/deliveries/${id}/status`).set('Authorization',`Bearer ${token}`).send({status});assert.equal(changed.status,200,`${id} ${status}: ${JSON.stringify(changed.body)}`)}
   const[items]=await db.query<RowDataPacket[]>('SELECT ii.id FROM delivery_checklist_item_instances ii JOIN delivery_checklist_category_instances ci ON ci.id=ii.category_instance_id WHERE ci.delivery_id=?',[id]);
   assert.equal(items.length,1);
   const blocked=await request(app).patch(`/api/deliveries/${id}/status`).set('Authorization',`Bearer ${token}`).send({status:'ready'});
   assert.equal(blocked.status,409,JSON.stringify(blocked.body));
   const completed=await request(app).patch(`/api/deliveries/${id}/checklist/${items[0]!.id}`).set('Authorization',`Bearer ${token}`).send({completed:true});assert.equal(completed.status,200,JSON.stringify(completed.body));
   const ready=await request(app).patch(`/api/deliveries/${id}/status`).set('Authorization',`Bearer ${token}`).send({status:'ready'});assert.equal(ready.status,200,JSON.stringify(ready.body));
  }
  const readyList=await request(app).get('/api/deliveries/group-ready').set('Authorization',`Bearer ${token}`);
  assert.equal(readyList.status,200,JSON.stringify(readyList.body));assert.equal(readyList.body.filter((row:Record<string,unknown>)=>String(row.sale_id)===saleId).length,3);
  for(const[index,row]of rows.entries()){
   const id=String(row.id),mileage=Number(row.mileage)+index+1;
   const signed=await request(app).post(`/api/deliveries/${id}/sign`).set('Authorization',`Bearer ${token}`).send({signerName:`Réceptionnaire fictif ${index+1}`,consentText:'PV officiel signé manuscritement après remise',mileageAtDelivery:mileage});
   assert.equal(signed.status,200,`${id}: ${JSON.stringify(signed.body)}`);
   const[archive]=await db.query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`delivery:${id}:finalized:v2`]);assert.equal(archive.length,1);
   const pdf=await readDocumentFile(String(archive[0]!.file_url),archive[0]!.file_hash);assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
   const[sale]=await db.query<RowDataPacket[]>('SELECT status FROM sales WHERE id=?',[saleId]);assert.equal(sale[0]!.status,index===rows.length-1?'delivered':'ready_for_delivery');
   const[delivered]=await db.query<RowDataPacket[]>('SELECT COUNT(*) n FROM deliveries WHERE sale_id=? AND status=\'delivered\'',[saleId]);assert.equal(Number(delivered[0]!.n),index+1);
  }
  const[financial]=await db.query<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM invoices WHERE sale_id=? AND status<>'cancelled') invoices,(SELECT COUNT(*) FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.sale_id=?) payments",[saleId,saleId]);assert.equal(Number(financial[0]!.invoices),1);assert.equal(Number(financial[0]!.payments),2);
 }finally{await db.end();await pool.end()}
});
