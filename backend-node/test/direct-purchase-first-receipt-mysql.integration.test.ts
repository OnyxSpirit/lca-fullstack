import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import ExcelJS from 'exceljs';
import {PNG} from 'pngjs';
import {documentHash,readDocumentFile,storeDocument} from '../src/modules/documents/document-storage.js';
import type {RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {execute,pool,query} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.MAG_COR_MYSQL_TEST==='1';
test.after(()=>pool.end());

test('achat direct sur stock neuf, concurrence, reliquat et rollback',{skip:!enabled},async()=>{
 assert.match(process.env.DB_NAME??'',/^(?:lca_rec02_|lca_int_sm_|lca_finres_integrations_test$|lca_finres_fresh_[0-9]{8}$|lca_lab_integrations$)/);
 const suffix=randomUUID().slice(0,8);
 const insert=async(sql:string,params:unknown[])=>String((await execute(sql,params)).insertId);
 const concession=await insert('INSERT INTO concessions(name,code) VALUES(?,?)',['Recette Magasin',`MC${suffix}`]);
 const makeAgency=(code:string)=>insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,code,code]);
 const agency=await makeAgency(`MCA${suffix}`),foreign=await makeAgency(`MCB${suffix}`);
 const makeLocation=(site:string,name:string)=>insert("INSERT INTO locations(agency_id,name,type) VALUES(?,?,'warehouse')",[site,name]);
 const location=await makeLocation(agency,'Magasin de recette'),otherLocation=await makeLocation(foreign,'Magasin hors agence');
 const part=await insert('INSERT INTO parts(reference,name) VALUES(?,?)',[`MC${suffix}`,'Filtre fictif']);
 const permissions=['parts.direct_purchase.create','parts.direct_purchase.receive','parts.direct_purchase.view','parts.inventory.view','parts.stock.view','parts.stock.adjust','parts.purchase_order.receive','parts.purchase_order.view','parts.quotation.create','parts.quotation.view','parts.quotation.decide','parts.quotation.price_override','document.signature.apply','stamp.use','stamp.manage','stamp.view'].map(code=>({code,scope:'AGENCY' as const}));
 const actor=await createMysqlActor({label:'Réception fictive Magasin',agencyId:agency,permissions});
 const http=request(createApp());
 const auth=(call:request.Test)=>call.set('Authorization',`Bearer ${actor.accessToken}`);
 const create=await auth(http.post('/api/part-direct-purchases')).send({agencyId:agency,sellerName:'Fournisseur fictif',purchaseKind:'DIRECT',fundingSource:'SUPPLIER_CREDIT',idempotencyKey:randomUUID(),items:[{partId:part,quantity:30,unitCost:4500}]});
 assert.equal(create.status,201,create.text);
 const purchase=String(create.body.id);
 const details=()=>auth(http.get(`/api/part-direct-purchases/${purchase}`));
 const order=await details();
 assert.equal(order.status,200,order.text);
 const item=String(order.body.items[0].id);
 const receive=(items:unknown[],idempotencyKey=randomUUID())=>auth(http.post(`/api/part-direct-purchases/${purchase}/receipts`)).send({items,idempotencyKey});
 const input={itemId:item,locationId:location,quantity:24};
 const choices=await auth(http.get('/api/part-direct-purchases/receipt-locations'));
 assert.equal(choices.status,200,choices.text);
 assert.deepEqual(choices.body.map((row:{id:string})=>row.id),[location]);
 assert.equal((await receive([{...input,locationId:otherLocation}])).status,400);
 assert.equal((await receive([{...input,quantity:0}])).status,400);
 assert.equal((await receive([input,{...input,itemId:'999999999'}])).status,409);
 const [empty]=await query<RowDataPacket[]>('SELECT COUNT(*) count FROM part_stocks WHERE part_id=?',[part]);
 assert.equal(Number(empty.count),0);
 const replayKey=randomUUID();
 const first=await Promise.all([receive([input],replayKey),receive([input],replayKey)]);
 assert.deepEqual(first.map(response=>response.status).sort(),[200,201],first.map(response=>response.text).join('\n'));
 assert.equal((await receive([{...input,quantity:1}],replayKey)).status,409);
 const partial=await details();
 assert.equal(partial.body.status,'PARTIALLY_RECEIVED');
 assert.equal(Number(partial.body.items[0].quantity_received),24);
 assert.equal((await receive([{...input,quantity:7}])).status,409);
 const final=await receive([{...input,quantity:6}]);
 assert.equal(final.status,201,final.text);
 assert.equal((await details()).body.status,'RECEIVED');
 const [stock]=await query<RowDataPacket[]>('SELECT current_stock FROM part_stocks WHERE part_id=? AND location_id=?',[part,location]);
 assert.equal(Number(stock.current_stock),30);
 const movements=await query<RowDataPacket[]>('SELECT movement_type,quantity FROM part_movements WHERE reference_type=? AND reference_id=? ORDER BY id',['part_direct_purchase',purchase]);
 assert.deepEqual(movements.map(row=>[row.movement_type,Number(row.quantity)]),[['purchase',24],['purchase',6]]);
 const filters={type:'purchase',reference:`MC${suffix}`,destination:'Magasin de recette'};
 const inventory=await auth(http.get('/api/parts-inventory').query(filters));
 assert.equal(inventory.status,200,inventory.text);
 assert.equal(inventory.body.total,2);
 assert.equal(Number(inventory.body.totals.quantity_in),30);
 const filtered=(format:string)=>auth(http.get(`/api/parts-inventory/export-filtered/${format}`).query({...filters,scope:'history'}));
 const csv=await filtered('csv');
 assert.equal(csv.status,200,csv.text);
 assert.equal(csv.text.split('\n').length,3);
 assert.match(csv.text,/Désignation/);
 assert.deepEqual(csv.text.split('\n').slice(1).map(line=>Number(line.split(';')[6].slice(1,-1))),[6,24]);
 const download=(format:string)=>filtered(format).buffer(true).parse((stream,done)=>{
   const chunks:Buffer[]=[];
   stream.on('data',(chunk:Buffer)=>chunks.push(chunk));
   stream.on('end',()=>done(null,Buffer.concat(chunks)));
   stream.on('error',done);
 });
 const xlsx=await download('xlsx');
 assert.equal(xlsx.status,200);
 const workbook=new ExcelJS.Workbook();
 await workbook.xlsx.load(xlsx.body);
 const sheet=workbook.getWorksheet('Inventaire pièces')!;
 assert.equal(sheet.rowCount,3);
 assert.deepEqual([sheet.getCell('G2').value,sheet.getCell('G3').value],[6,24]);
 const pdf=await download('pdf');
 assert.equal(pdf.status,200,pdf.body.toString());
 assert.equal(pdf.headers['content-type'],'application/pdf');
 const inventoryText=spawnSync('pdftotext',['-','-'],{input:pdf.body,encoding:'utf8'});assert.equal(inventoryText.status,0);assert.match(inventoryText.stdout,/FCFA/);
 if(process.env.MAG_COR_PROOF_DIR){
   await writeFile(join(process.env.MAG_COR_PROOF_DIR,'inventaire-pieces.pdf'),pdf.body);
   await writeFile(join(process.env.MAG_COR_PROOF_DIR,'inventaire-pieces.xlsx'),xlsx.body);
   await writeFile(join(process.env.MAG_COR_PROOF_DIR,'inventaire-pieces.csv'),csv.text);
 }
 if(process.env.GED_STORAGE_DIR){
   const stamp=await insert("INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,'PARTS_INVENTORY',?)",[concession,agency,'Cachet fictif',actor.userId]);
   await execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agency,actor.userId]);
   await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'PARTS_INVENTORY',?)",[stamp,actor.userId]);
   await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,actor.roleId,actor.userId]);
   await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'PARTS_INVENTORY','generated',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
   const blocked=await filtered('pdf');
   assert.equal(blocked.status,409,blocked.text);
   assert.match(blocked.text,/signature/i);
   const storeMark=async(name:string,channel:number)=>{
     const image=new PNG({width:100,height:44});
     for(let y=12;y<32;y++)for(let x=15;x<85;x++){
       const position=(y*image.width+x)*4;
       image.data[position+channel]=180;
       image.data[position+3]=255;
     }
     const buffer=PNG.sync.write(image);
     const file=await storeDocument({originalName:name,mimeType:'image/png',buffer},agency);
     return [`ged:${file.storageKey}`,buffer.length,documentHash(buffer)];
   };
   const signature=await storeMark('signature-recette.png',2);
   await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[actor.userId,...signature,actor.userId]);
   assert.equal((await filtered('pdf')).status,409);
   const stampImage=await storeMark('cachet-recette.png',0);
   await execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[stamp,...stampImage,actor.userId]);
   const marked=await download('pdf');
   assert.equal(marked.status,200,marked.body.toString());
   assert.match(marked.body.toString('latin1'),/\/BM \/Multiply/);
   assert.ok((marked.body.toString('latin1').match(/\/Subtype \/Image/g)??[]).length>=2);
   const historicInventory=await auth(http.get('/api/parts/inventory/pdf'));
   assert.equal(historicInventory.status,200,historicInventory.text);
   assert.match(spawnSync('pdftotext',['-','-'],{input:historicInventory.body,encoding:'utf8'}).stdout,/INVENTAIRE DES PIÈCES/);
   if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'inventaire-historique-marques.pdf'),historicInventory.body);
   const isolatedActor=await createMysqlActor({label:'Inventaire autre agence',agencyId:foreign,
     permissions:[{code:'parts.inventory.view',scope:'AGENCY'}]});
   if(/^lca_int_sm_/.test(process.env.DB_NAME??'')){
     const reader=await createMysqlActor({label:'Lecteur inventaire',agencyId:agency,
       permissions:[{code:'parts.inventory.view',scope:'AGENCY'},{code:'stamp.use',scope:'AGENCY'}]});
     await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,reader.roleId,actor.userId]);
     await execute("UPDATE document_mark_policies SET designated_signer_user_id=? WHERE agency_id=? AND document_type='PARTS_INVENTORY'",[actor.userId,agency]);
     const readPdf=()=>http.get('/api/parts-inventory/export-filtered/pdf').set('Authorization',`Bearer ${reader.accessToken}`).query(filters);
     assert.equal((await readPdf()).status,409,'L’ancienne désignation ne doit plus autoriser la signature d’un tiers');
     const oldSelection=await auth(http.put('/api/document-marks/policies/PARTS_INVENTORY')).send({signatureRequired:true,stampRequired:true,defaultStampId:stamp,designatedSignerId:actor.userId});
     assert.equal(oldSelection.status,400,oldSelection.text);
     const configured=await auth(http.put('/api/document-marks/policies/PARTS_INVENTORY')).send({signatureRequired:true,stampRequired:true,defaultStampId:stamp});
     assert.equal(configured.status,200,configured.text);
     assert.equal(Object.hasOwn(configured.body,'designated_signer_user_id'),false);
     const [legacy]=await query<RowDataPacket[]>("SELECT designated_signer_user_id FROM document_mark_policies WHERE agency_id=? AND document_type='PARTS_INVENTORY'",[agency]);
     assert.equal(String(legacy.designated_signer_user_id),actor.userId,'La valeur historique est préservée en base mais neutralisée');
     await execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code='document.signature.apply'",[reader.roleId]);
     await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[reader.userId,...signature,reader.userId]);
     const signedByReader=await readPdf();
     assert.equal(signedByReader.status,200,signedByReader.text);
     assert.ok((signedByReader.body.toString('latin1').match(/\/Subtype \/Image/g)??[]).length>=2);
     await execute('DELETE FROM role_permissions WHERE role_id=? AND permission_id=(SELECT id FROM permissions WHERE code=?)',[reader.roleId,'document.signature.apply']);
     assert.equal((await readPdf()).status,409);
     await execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code='document.signature.apply'",[reader.roleId]);
     if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'inventaire-signataire-automatique.pdf'),signedByReader.body);
     const secondStamp=await insert("INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,'PARTS_INVENTORY',?)",[concession,agency,'Second cachet fictif',actor.userId]);
     await execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[secondStamp,agency,actor.userId]);
     await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'PARTS_INVENTORY',?)",[secondStamp,actor.userId]);
     await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[secondStamp,reader.roleId,actor.userId]);
     await execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[secondStamp,...stampImage,actor.userId]);
     await execute("UPDATE document_mark_policies SET default_stamp_id=NULL WHERE agency_id=? AND document_type='PARTS_INVENTORY'",[agency]);
     const selection=await readPdf();
     assert.equal(selection.status,409,selection.text);
     assert.equal(selection.body.details.code,'STAMP_SELECTION_REQUIRED');
     assert.deepEqual(selection.body.details.stamps.map((candidate:{id:string})=>candidate.id),[stamp,secondStamp]);
     assert.equal((await readPdf().query({stampId:secondStamp})).status,200);
     assert.equal((await readPdf().query({stampId:'999999999999'})).status,403);
   }
   const foreignCsv=await http.get('/api/parts-inventory/export-filtered/csv')
     .set('Authorization',`Bearer ${isolatedActor.accessToken}`).query({...filters,agencyId:agency});
   assert.equal(foreignCsv.status,403,foreignCsv.text);
   const unsignedActor=await createMysqlActor({label:'Inventaire sans délégation de marque',agencyId:agency,
     permissions:[{code:'parts.inventory.view',scope:'AGENCY'}]});
   const unsignedPdf=await http.get('/api/parts-inventory/export-filtered/pdf')
     .set('Authorization',`Bearer ${unsignedActor.accessToken}`).query(filters);
   assert.equal(unsignedPdf.status,403,unsignedPdf.text);
   for(let index=0;index<30;index++){
     await execute(`INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,stock_before,stock_after,reason,performed_by)
       VALUES(?,?,?,'purchase',1,?,?,?,?)`,[part,agency,location,30+index,31+index,`Réception fictive ${index+1}`,actor.userId]);
   }
   const multipage=await download('pdf');
   assert.equal(multipage.status,200,multipage.body.toString());
   assert.ok((multipage.body.toString('latin1').match(/\/Type \/Page\b/g)??[]).length>1);
   if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'inventaire-marques-multipage.pdf'),multipage.body);
   await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'PARTS_MOVEMENT',?)",[stamp,actor.userId]);
   await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'PARTS_MOVEMENT','generated',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
   const adjust=()=>auth(http.post(`/api/parts/${part}/adjustments`)).send({locationId:location,quantity:1,reason:'Ajustement de recette'});
   await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp]);
   assert.equal((await adjust()).status,409);
   const [unchanged]=await query<RowDataPacket[]>('SELECT current_stock FROM part_stocks WHERE part_id=?',[part]);
   assert.equal(Number(unchanged.current_stock),30);
   await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp]);
   const adjustment=await adjust();
   assert.equal(adjustment.status,201,adjustment.text);
   const key=`part-movement:${adjustment.body.movementId}:posted:v1`;
   const [snapshot]=await query<RowDataPacket[]>(`SELECT d.file_hash,d.file_url,ms.signature_version_id,ms.stamp_id
     FROM documents d JOIN document_mark_snapshots ms ON ms.document_id=d.id WHERE d.source_key=?`,[key]);
   assert.ok(snapshot.signature_version_id);
   assert.equal(String(snapshot.stamp_id),stamp);
   const movementPdf=await readDocumentFile(snapshot.file_url,snapshot.file_hash);
   assert.match(movementPdf.toString('latin1'),/\/BM \/Multiply/);
   await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'PARTS_PURCHASE_RECEIPT',?)",[stamp,actor.userId]);
   await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'PARTS_PURCHASE_RECEIPT','confirmed',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
   const supplier=await insert('INSERT INTO suppliers(name,code,is_parts_supplier) VALUES(?,?,TRUE)',['Fournisseur de recette',`FS${suffix}`]);
   const purchaseOrder=await insert("INSERT INTO purchase_orders(order_number,supplier_id,agency_id,status,created_by,subtotal,total) VALUES(?,?,?,'confirmed',?,200,200)",[`BC${suffix}`,supplier,agency,actor.userId]);
   const orderLine=await insert('INSERT INTO purchase_order_items(purchase_order_id,part_id,quantity_ordered,unit_price,line_total) VALUES(?,?,2,100,200)',[purchaseOrder,part]);
   await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'PARTS_PURCHASE_ORDER',?)",[stamp,actor.userId]);
   await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'PARTS_PURCHASE_ORDER','generated',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
   const orderPdfUrl=`/api/parts/purchase-orders/${purchaseOrder}/pdf`;
   const foreignBuyer=await createMysqlActor({label:'Achats autre agence',agencyId:foreign,
     permissions:[{code:'parts.purchase_order.view',scope:'AGENCY'}]});
   assert.equal((await http.get(orderPdfUrl).set('Authorization',`Bearer ${foreignBuyer.accessToken}`)).status,404);
   await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp]);
   assert.equal((await auth(http.get(orderPdfUrl))).status,409);
   await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp]);
   const orderPdf=await auth(http.get(orderPdfUrl)).buffer(true).parse((stream,done)=>{
     const chunks:Buffer[]=[];
     stream.on('data',(chunk:Buffer)=>chunks.push(chunk));
     stream.on('end',()=>done(null,Buffer.concat(chunks)));
     stream.on('error',done);
   });
   assert.equal(orderPdf.status,200,orderPdf.body.toString());
   assert.match(orderPdf.body.toString('latin1'),/\/BM \/Multiply/);
   if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'commande-fournisseur-marques.pdf'),orderPdf.body);
   const receiptKey=randomUUID();
   const receiveSupplier=()=>auth(http.post(`/api/purchase-orders/${purchaseOrder}/receipts`))
     .send({locationId:location,idempotencyKey:receiptKey,items:[{itemId:orderLine,quantity:2}]});
   await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp]);
   assert.equal((await receiveSupplier()).status,409);
   const [blockedLine]=await query<RowDataPacket[]>('SELECT quantity_received FROM purchase_order_items WHERE id=?',[orderLine]);
   assert.equal(Number(blockedLine.quantity_received),0);
   await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp]);
   const received=await receiveSupplier();
   assert.equal(received.status,201,received.text);
   assert.equal(received.body.marks,undefined);
   assert.equal((await receiveSupplier()).status,200);
   const [receiptArchive]=await query<RowDataPacket[]>(`SELECT d.file_hash,d.file_url,ms.signature_version_id,ms.stamp_id
     FROM documents d JOIN document_mark_snapshots ms ON ms.document_id=d.id WHERE d.source_key=?`,[`parts-purchase-receipt:${received.body.id}:finalized:v1`]);
   assert.ok(receiptArchive.signature_version_id);
   assert.equal(String(receiptArchive.stamp_id),stamp);
   const receiptPdf=await readDocumentFile(receiptArchive.file_url,receiptArchive.file_hash);
   assert.match(receiptPdf.toString('latin1'),/\/BM \/Multiply/);
   if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'reception-fournisseur-marques.pdf'),receiptPdf);
   if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'mouvement-marques.pdf'),movementPdf);
   if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'inventaire-marques.pdf'),marked.body);
 }
 const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`CLI${suffix}`,agency,'Client','Fictif',actor.userId]);
 const quoteBody={customerId:customer,taxMode:'TAX_EXEMPT',items:[{partId:part,quantity:2,unitPrice:7500}]};
 const quote=await auth(http.post('/api/part-quotations')).send({...quoteBody,idempotencyKey:randomUUID()});
 assert.equal(quote.status,201,quote.text);
 const quotePath=`/api/part-quotations/${quote.body.id}`;
 const changes={...quoteBody,notes:'Modification de recette',items:[{partId:part,quantity:3,unitPrice:8000,discountPercent:10}]};
 const edit=await auth(http.patch(quotePath)).send(changes);
 assert.equal(edit.status,200,edit.text);
 const refreshed=await auth(http.get(quotePath));
 assert.equal(refreshed.status,200,refreshed.text);
 assert.equal(refreshed.body.quotation_number,quote.body.number);
 assert.equal(Number(refreshed.body.total),21600);
 assert.equal(refreshed.body.notes,changes.notes);
 if(process.env.GED_STORAGE_DIR){
   const [stamp]=await query<RowDataPacket[]>('SELECT id FROM service_stamps WHERE agency_id=?',[agency]);
   await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'PARTS_QUOTATION',?)",[stamp.id,actor.userId]);
   await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'PARTS_QUOTATION','issued',TRUE,TRUE,?,?)",[concession,agency,stamp.id,actor.userId]);
   const issue=()=>auth(http.post(`${quotePath}/issue`));
   await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp.id]);
   assert.equal((await issue()).status,409);
   assert.equal((await auth(http.get(quotePath))).body.status,'DRAFT');
   await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp.id]);
   const issued=await issue();
   assert.equal(issued.status,200,issued.text);
   const [archive]=await query<RowDataPacket[]>(`SELECT d.file_url,d.file_hash,s.signature_version_id,s.stamp_id FROM documents d
     JOIN document_mark_snapshots s ON s.document_id=d.id WHERE d.source_key=?`,[`part-quotation:${quote.body.id}:issued:v1`]);
   assert.ok(archive.signature_version_id);
   assert.equal(String(archive.stamp_id),String(stamp.id));
   const pdf=await readDocumentFile(archive.file_url,archive.file_hash);
   assert.match(pdf.toString('latin1'),/\/BM \/Multiply/);
   const text=spawnSync('pdftotext',['-','-'],{input:pdf,encoding:'utf8'});assert.equal(text.status,0);assert.match(text.stdout,/21 600 FCFA/);
   if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'devis-magasin-marques.pdf'),pdf);
 }else{
   await execute("UPDATE part_quotations SET status='ISSUED' WHERE id=?",[quote.body.id]);
 }
 assert.equal((await auth(http.patch(quotePath)).send(changes)).status,409);
});
