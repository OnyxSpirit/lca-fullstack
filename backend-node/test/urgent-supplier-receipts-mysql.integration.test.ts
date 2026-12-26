import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import {PNG} from 'pngjs';
import supertest from 'supertest';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {execute,pool,query} from '../src/config/database.js';
import {documentHash,readDocumentFile,storeDocument} from '../src/modules/documents/document-storage.js';
import {issueMysqlAccessToken} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.URGENT_SUPPLIER_RECEIPTS_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());
const add=async(sql:string,params:unknown[]=[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);

test('LCA-04 — huit pièces, reliquat, mouvement et rejeu idempotent',{skip:!enabled,timeout:30000},async()=>{
 assert.match(process.env.DB_NAME??'',/isolated|test|multi_api_|lca_doc_|^lca_lab_integrations$/i);
 const suffix=randomUUID().replaceAll('-','').slice(0,10);
 const concession=await add('INSERT INTO concessions(name,code) VALUES(?,?)',[`Réception fictive ${suffix}`,`REC${suffix}`]);
 const agency=await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,'Agence fictive',`RA${suffix}`]);
 const [role]=await query<RowDataPacket[]>("SELECT id FROM roles WHERE code='SUPER_ADMIN' AND is_system=TRUE AND is_active=TRUE");assert.ok(role);
 const email=`receipt-${suffix}@test.invalid`,user=await add("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active) VALUES(?,'Réception','Fictive',?,'unused',TRUE)",[agency,email]);
 await execute('INSERT INTO user_roles(user_id,role_id) VALUES(?,?)',[user,role.id]);
 const stamp=await add("INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,'PARTS_PURCHASE_RECEIPT',?)",[concession,agency,`Cachet ${suffix}`,user]);
 await execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agency,user]);
 await execute('INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',[stamp,'PARTS_PURCHASE_RECEIPT',user]);
 await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,role.id,user]);
 await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'PARTS_PURCHASE_RECEIPT','received',TRUE,TRUE,?,?)",[concession,agency,stamp,user]);
 const image=new PNG({width:72,height:36});for(let y=7;y<29;y++)for(let x=8;x<64;x++){const offset=(y*image.width+x)*4;image.data[offset]=180;image.data[offset+3]=255}const buffer=PNG.sync.write(image),stored=await storeDocument({originalName:`marque-${suffix}.png`,mimeType:'image/png',buffer},agency),mark=[`ged:${stored.storageKey}`,buffer.length,documentHash(buffer)];
 await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[user,...mark,user]);
 await execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[stamp,...mark,user]);
 const supplier=await add("INSERT INTO suppliers(name,code,is_parts_supplier,is_active) VALUES(?,?,TRUE,TRUE)",["Fournisseur fictif",`FS${suffix}`]);
 const location=await add("INSERT INTO locations(agency_id,name,type,is_active) VALUES(?,?,'warehouse',TRUE)",[agency,'Magasin fictif']);
 const part=await add('INSERT INTO parts(reference,name,sale_price,is_active) VALUES(?,?,0,TRUE)',[`FILTRE-${suffix}`,'Filtre fictif']);
 const session=await issueMysqlAccessToken({userId:user,email,agencyId:agency,twoFactorVerified:true}),api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${session.accessToken}`);
 const blockedOrder=await add("INSERT INTO purchase_orders(order_number,supplier_id,agency_id,created_by,status) VALUES(?,?,?,?,'confirmed')",[`PO-BLOCK-${suffix}`,supplier,agency,user]);
 const blockedItem=await add('INSERT INTO purchase_order_items(purchase_order_id,part_id,quantity_ordered,unit_price,line_total) VALUES(?,?,8,1000,8000)',[blockedOrder,part]);
 await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp]);
 const refused=await auth(api.post(`/api/purchase-orders/${blockedOrder}/receipts`)).query({agencyId:agency}).send({agencyId:agency,locationId:location,idempotencyKey:randomUUID(),items:[{itemId:blockedItem,quantity:8}]});
 assert.equal(refused.status,409,refused.text);assert.match(refused.body.message,/cachet par défaut désactivé/);
 const [unchanged]=await query<RowDataPacket[]>('SELECT quantity_received FROM purchase_order_items WHERE id=?',[blockedItem]);assert.equal(Number(unchanged.quantity_received),0);
 await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp]);
 const run=async(quantity:number[])=>{
  const order=await add("INSERT INTO purchase_orders(order_number,supplier_id,agency_id,created_by,status) VALUES(?,?,?,?,'confirmed')",[`PO-${suffix}-${randomUUID().slice(0,6)}`,supplier,agency,user]);
  const item=await add('INSERT INTO purchase_order_items(purchase_order_id,part_id,quantity_ordered,unit_price,line_total) VALUES(?,?,8,1000,8000)',[order,part]);
  const receive=(amount:number,key:string)=>auth(api.post(`/api/purchase-orders/${order}/receipts`)).query({agencyId:agency}).send({agencyId:agency,locationId:location,idempotencyKey:key,items:[{itemId:item,quantity:amount}]});
  for(const amount of quantity){const key=randomUUID(),result=await receive(amount,key);assert.equal(result.status,201,result.text);const replay=await receive(amount,key);assert.equal(replay.status,200,replay.text);assert.equal(replay.body.id,result.body.id)}
  const [line]=await query<RowDataPacket[]>('SELECT quantity_received FROM purchase_order_items WHERE id=?',[item]);assert.equal(Number(line.quantity_received),8);
  const [purchase]=await query<RowDataPacket[]>('SELECT status FROM purchase_orders WHERE id=?',[order]);assert.equal(purchase.status,'received');
  const movements=await query<RowDataPacket[]>("SELECT quantity FROM part_movements WHERE reference_type='purchase_order' AND reference_id=? ORDER BY id",[order]);assert.deepEqual(movements.map(row=>Number(row.quantity)),quantity);
  const over=await receive(1,randomUUID());assert.equal(over.status,409,over.text);
  return order;
 };
 const full=await run([8]);const partial=await run([3,5]);
 const [stock]=await query<RowDataPacket[]>('SELECT current_stock FROM part_stocks WHERE agency_id=? AND location_id=? AND part_id=?',[agency,location,part]);assert.equal(Number(stock.current_stock),16);
 const [archives]=await query<RowDataPacket[]>("SELECT COUNT(*) total FROM documents WHERE source_key LIKE 'parts-purchase-receipt:%:finalized:v1' AND agency_id=?",[agency]);assert.equal(Number(archives.total),3);
 const files=await query<RowDataPacket[]>("SELECT file_url,file_hash FROM documents WHERE source_key LIKE 'parts-purchase-receipt:%:finalized:v1' AND agency_id=?",[agency]);
 for(const file of files){const pdf=await readDocumentFile(String(file.file_url),file.file_hash);assert.equal(pdf.subarray(0,5).toString(),'%PDF-');assert.match(execFileSync('pdftotext',['-','-'],{input:pdf}).toString(),/RÉCEPTION|RÉception|Réception/);const images=execFileSync('pdfimages',['-list','-'],{input:pdf}).toString().split('\n').filter(line=>/^\s*\d+\s+\d+\s+image\s/.test(line));assert.ok(images.length>=2)}
 assert.notEqual(full,partial);
});
