import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PNG} from 'pngjs';
import {documentHash,storeDocument} from '../src/modules/documents/document-storage.js';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import supertest from 'supertest';
import {getEffectiveBusinessSettings} from '../src/modules/settings/setting-resolver.js';
import {createApp} from '../src/app.js';
import {execute,pool,query} from '../src/config/database.js';
import {issueMysqlAccessToken} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.RUN_SAV_MAGASIN_03_MYSQL==='1';
const insert=async(sql:string,params:unknown[]=[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
test.after(async()=>{await pool.end()});

test('SAV-MAGASIN-03 — devis Magasin HTTP/MySQL, rupture, concurrence, PDF GED et cloisonnement',{skip:!enabled,timeout:120000},async()=>{
 const suffix=randomUUID().replaceAll('-','').slice(0,10),concession=await insert('INSERT INTO concessions(name,code,currency_code)VALUES(?,?,?)',[`Qualification SAV Magasin ${suffix}`,`QSM${suffix}`,'XAF']),agencyA=await insert('INSERT INTO agencies(concession_id,name,code)VALUES(?,?,?)',[concession,'Agence qualification A',`QSMA${suffix}`]),agencyB=await insert('INSERT INTO agencies(concession_id,name,code)VALUES(?,?,?)',[concession,'Agence qualification B',`QSMB${suffix}`]);
 const[system]=await query<RowDataPacket[]>("SELECT id FROM roles WHERE code='SUPER_ADMIN' AND is_system=TRUE AND is_active=TRUE"),email=`sav-magasin-${suffix}@test.invalid`,user=await insert("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active)VALUES(?,'Qualification','Polyvalent',?,'inutilisé',TRUE)",[agencyA,email]);assert.ok(system);await execute('INSERT INTO user_roles(user_id,role_id)VALUES(?,?)',[user,system.id]);
 const stamp=await insert('INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,?,?)',[concession,agencyA,`Cachet Magasin ${suffix}`,'PARTS_QUOTATION',user]);
 await execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agencyA,user]);
 await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,system.id,user]);
 for(const [type,trigger] of [['PARTS_QUOTATION','issued'],['PARTS_PURCHASE_RECEIPT','received'],['PARTS_MOVEMENT','posted'],['INVOICE','issued'],['WORKSHOP_ESTIMATE','issued'],['WORKSHOP_DIAGNOSTIC_QUOTE','issued'],['WORKSHOP_DIAGNOSTIC_REPORT','issued']] as const){await execute('INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',[stamp,type,user]);await execute('INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,?,?,TRUE,TRUE,?,?)',[concession,agencyA,type,trigger,stamp,user]);}
 const image=async(name:string,color:number)=>{const png=new PNG({width:72,height:36});for(let y=7;y<29;y++)for(let x=8;x<64;x++){const offset=(y*png.width+x)*4;png.data[offset+color]=170;png.data[offset+3]=255;}const buffer=PNG.sync.write(png),stored=await storeDocument({originalName:name,mimeType:'image/png',buffer},agencyA);return[`ged:${stored.storageKey}`,buffer.length,documentHash(buffer)] as const};
 const signature=await image('signature-magasin-fictive.png',2),stampImage=await image('cachet-magasin-fictif.png',0);
 await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[user,...signature,user]);
 await execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[stamp,...stampImage,user]);
 const customerA=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by)VALUES(?,?,?,?,?)',[`CLIA${suffix}`,agencyA,'Client','Magasin',user]),customerB=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by)VALUES(?,?,?,?,?)',[`CLIB${suffix}`,agencyB,'Client','Hors agence',user]),part=await insert('INSERT INTO parts(reference,name,sale_price,is_active)VALUES(?,?,?,TRUE)',[`RUP-${suffix}`,'Pièce volontairement sans stock',25000]);
 const{accessToken}=await issueMysqlAccessToken({userId:user,email,agencyId:agencyA,twoFactorVerified:true}),api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${accessToken}`),payload={agencyId:agencyA,customerId:customerA,idempotencyKey:randomUUID(),taxMode:'TAXABLE',items:[{partId:part,quantity:4}]};
 const inactivePart=await insert('INSERT INTO parts(reference,name,sale_price,is_active) VALUES(?,?,?,FALSE)',[`INACT-${suffix}`,'Pièce inactive',25000]);
 const invalidQuotes=[
  {id:'MAG-011',items:[],status:400,message:/au moins une pièce/},
  {id:'MAG-012',items:[{partId:inactivePart,quantity:1}],status:409,message:/Pièce inactive ou introuvable/},
  {id:'MAG-013',items:[{partId:part,quantity:0}],status:400,message:/Quantité invalide/},
  {id:'MAG-014',items:[{partId:part,quantity:1.5}],status:400,message:/Quantité invalide/},
  {id:'MAG-015',items:[{partId:part,quantity:1},{partId:inactivePart,quantity:1}],status:409,message:/Pièce inactive ou introuvable/},
 ];
 for (const {id,items,status,message} of invalidQuotes) {
  const refused=await auth(api.post('/api/part-quotations')).send({...payload,items,idempotencyKey:randomUUID()});
  assert.equal(refused.status,status,refused.text);
  assert.match(refused.body.message,message);
  const [persisted]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_quotations WHERE agency_id=?',[agencyA]);
  assert.equal(Number(persisted.total),0);
  console.log(JSON.stringify({id,status:refused.status,quotations:0}));
 }
 const created=await auth(api.post('/api/part-quotations')).send(payload);assert.equal(created.status,201,created.text);const quoteId=String(created.body.id),replay=await auth(api.post('/api/part-quotations')).send(payload);assert.equal(replay.status,200,replay.text);assert.equal(replay.body.id,quoteId);assert.equal(replay.body.duplicate,true);
 const detail=await auth(api.get(`/api/part-quotations/${quoteId}`));assert.equal(detail.status,200,detail.text);assert.equal(Number(detail.body.items[0].available_stock),0);assert.equal(Number(detail.body.items[0].missing_quantity),4);
 const draftPdf=await auth(api.get(`/api/part-quotations/${quoteId}/document`));
 assert.equal(draftPdf.status,409,draftPdf.text);
 assert.match(draftPdf.body.message,/émis avant consultation/);
 const [draftArchives]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM documents WHERE source_key=?',[`part-quotation:${quoteId}:issued:v1`]);
 assert.equal(Number(draftArchives.total),0);
 console.log(JSON.stringify({id:'MAG-016',status:409,archives:0}));
 const draftAcceptance=await auth(api.post(`/api/part-quotations/${quoteId}/accept`)).send({});
 assert.equal(draftAcceptance.status,409,draftAcceptance.text);
 assert.match(draftAcceptance.body.message,/Seul un devis émis/);
 const [draftState]=await query<RowDataPacket[]>('SELECT status,(SELECT COUNT(*) FROM part_customer_orders WHERE quotation_id=?) orders FROM part_quotations WHERE id=?',[quoteId,quoteId]);
 assert.deepEqual([draftState.status,Number(draftState.orders)],['DRAFT',0]);
 console.log(JSON.stringify({id:'MAG-017',status:409,orders:0}));
 const draftRefusal=await auth(api.post(`/api/part-quotations/${quoteId}/refuse`)).send({reason:'Tarif refusé'});
 assert.equal(draftRefusal.status,409,draftRefusal.text);
 assert.match(draftRefusal.body.message,/Seul un devis émis peut être refusé/);
 const [afterDraftRefusal]=await query<RowDataPacket[]>('SELECT status,refusal_reason FROM part_quotations WHERE id=?',[quoteId]);
 assert.deepEqual([afterDraftRefusal.status,afterDraftRefusal.refusal_reason],['DRAFT',null]);
 console.log(JSON.stringify({id:'MAG-018',status:409,draftPreserved:true}));
 const fetchQuotePdf=()=>auth(api.get(`/api/part-quotations/${quoteId}/document`).buffer(true).parse((response,done)=>{const chunks:Buffer[]=[];response.on('data',chunk=>chunks.push(Buffer.from(chunk)));response.on('end',()=>done(null,Buffer.concat(chunks)))}));
 const issue=await auth(api.post(`/api/part-quotations/${quoteId}/issue`)).send({});assert.equal(issue.status,200,issue.text);const pdf=await fetchQuotePdf();assert.equal(pdf.status,200,pdf.text);assert.match(String(pdf.headers['content-type']),/application\/pdf/);assert.equal((pdf.body as Buffer).subarray(0,4).toString(),'%PDF');
 const readQuoteArchive=()=>query<RowDataPacket[]>('SELECT id,file_hash FROM documents WHERE source_key=?',[`part-quotation:${quoteId}:issued:v1`]);
 const issuedArchive=await readQuoteArchive();
 assert.equal(issuedArchive.length,1);
 const repeatedIssue=await auth(api.post(`/api/part-quotations/${quoteId}/issue`)).send({});
 assert.equal(repeatedIssue.status,200,repeatedIssue.text);
 assert.equal(repeatedIssue.body.duplicate,true);
 assert.deepEqual(await readQuoteArchive(),issuedArchive);
 console.log(JSON.stringify({id:'MAG-021',status:200,duplicate:true,sameArchive:true}));
 const emptyRefusal=await auth(api.post(`/api/part-quotations/${quoteId}/refuse`)).send({reason:'  '});
 assert.equal(emptyRefusal.status,400,emptyRefusal.text);
 assert.match(emptyRefusal.body.message,/motif du refus est obligatoire/);
 const [afterEmptyRefusal]=await query<RowDataPacket[]>('SELECT status,refusal_reason FROM part_quotations WHERE id=?',[quoteId]);
 assert.deepEqual([afterEmptyRefusal.status,afterEmptyRefusal.refusal_reason],['ISSUED',null]);
 console.log(JSON.stringify({id:'MAG-019',status:400,issuedPreserved:true}));
 const race=await Promise.all([auth(api.post(`/api/part-quotations/${quoteId}/accept`)).send({}),auth(api.post(`/api/part-quotations/${quoteId}/accept`)).send({})]);assert.deepEqual(race.map(response=>response.status).sort(),[200,201]);const orders=await query<RowDataPacket[]>('SELECT id FROM part_customer_orders WHERE quotation_id=?',[quoteId]);assert.equal(orders.length,1);assert.equal(Number((await query<RowDataPacket[]>('SELECT COUNT(*) total FROM purchase_orders WHERE agency_id=?',[agencyA]))[0]!.total),0);
 const repeatedAcceptance=await auth(api.post(`/api/part-quotations/${quoteId}/accept`)).send({});
 assert.equal(repeatedAcceptance.status,200,repeatedAcceptance.text);
 assert.equal(repeatedAcceptance.body.duplicate,true);
 assert.equal(String(repeatedAcceptance.body.id),String(orders[0]!.id));
 assert.deepEqual(await query<RowDataPacket[]>('SELECT id FROM part_customer_orders WHERE quotation_id=?',[quoteId]),orders);
 console.log(JSON.stringify({id:'MAG-024',status:200,sameOrder:true}));
 const acceptedPdf=await fetchQuotePdf();
 assert.equal(acceptedPdf.status,200,acceptedPdf.text);
 assert.equal(acceptedPdf.headers['content-type'],pdf.headers['content-type']);
 assert.deepEqual(acceptedPdf.body,pdf.body);
 assert.deepEqual(await readQuoteArchive(),issuedArchive);
 console.log(JSON.stringify({id:'MAG-023',status:200,samePdf:true,sameArchive:true}));
 const lateIssue=await auth(api.post(`/api/part-quotations/${quoteId}/issue`)).send({});
 assert.equal(lateIssue.status,409,lateIssue.text);
 assert.match(lateIssue.body.message,/Seul un brouillon peut être émis/);
 const [afterLateIssue]=await query<RowDataPacket[]>('SELECT status FROM part_quotations WHERE id=?',[quoteId]);
 assert.equal(afterLateIssue.status,'ACCEPTED');
 assert.deepEqual(await readQuoteArchive(),issuedArchive);
 console.log(JSON.stringify({id:'MAG-022',status:409,acceptedPreserved:true,sameArchive:true}));
 const lateRefusal=await auth(api.post(`/api/part-quotations/${quoteId}/refuse`)).send({reason:'Refus après acceptation'});
 assert.equal(lateRefusal.status,409,lateRefusal.text);
 const [acceptedState]=await query<RowDataPacket[]>('SELECT status,refusal_reason FROM part_quotations WHERE id=?',[quoteId]);
 assert.deepEqual([acceptedState.status,acceptedState.refusal_reason],['ACCEPTED',null]);
 assert.deepEqual(await query<RowDataPacket[]>('SELECT id FROM part_customer_orders WHERE quotation_id=?',[quoteId]),orders);
 console.log(JSON.stringify({id:'MAG-020',status:409,acceptedPreserved:true,sameOrder:true}));
 const customerOrderId=String(orders[0]!.id),[customerOrderItem]=await query<RowDataPacket[]>('SELECT id FROM part_customer_order_items WHERE customer_order_id=?',[customerOrderId]),supplier=await insert("INSERT INTO suppliers(name,code,is_parts_supplier,is_active)VALUES(?,?,TRUE,TRUE)",["Fournisseur qualification",`FS${suffix}`]),location=await insert("INSERT INTO locations(agency_id,name,type,is_active)VALUES(?,?,'warehouse',TRUE)",[agencyA,`Magasin ${suffix}`]);
 const orderedItems=await query<RowDataPacket[]>('SELECT part_id,quantity_ordered FROM part_customer_order_items WHERE customer_order_id=?',[customerOrderId]);
 assert.deepEqual(orderedItems.map(line=>[String(line.part_id),Number(line.quantity_ordered)]),[[part,4]]);
 console.log(JSON.stringify({id:'MAG-025',lines:1,quantity:4,samePart:true}));
 const purchase=await auth(api.post('/api/purchase-orders')).query({agencyId:agencyA}).send({agencyId:agencyA,supplierId:supplier,items:[{partId:part,quantity:2,unitPrice:10000,taxRate:18,customerOrderItemId:String(customerOrderItem.id),allocationQuantity:2}]});assert.equal(purchase.status,201,purchase.text);const purchaseId=String(purchase.body.id),[purchaseItem]=await query<RowDataPacket[]>('SELECT id FROM purchase_order_items WHERE purchase_order_id=?',[purchaseId]);
 const receive = (quantity: number, idempotencyKey: string, locationId = location) => auth(api.post(`/api/purchase-orders/${purchaseId}/receipts`)).query({agencyId:agencyA}).send({agencyId:agencyA,locationId,idempotencyKey,items:[{itemId:String(purchaseItem.id),quantity}]});
 const readReceipts = async () => {
  const [row] = await query<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM purchase_order_receipts WHERE purchase_order_id=?) receipts,(SELECT quantity_received FROM part_customer_order_items WHERE id=?) received,(SELECT COUNT(*) FROM part_movements WHERE reference_type='purchase_order' AND reference_id=? AND part_id=?) movements",[purchaseId,customerOrderItem.id,purchaseId,part]);
  return [Number(row.receipts),Number(row.received),Number(row.movements)];
 };
 const draftReceipt = await receive(2,randomUUID());
 assert.equal(draftReceipt.status,409,draftReceipt.text);
 assert.match(draftReceipt.body.message,/Cette commande ne peut pas être réceptionnée/);
 assert.deepEqual(await readReceipts(),[0,0,0]);
 console.log(JSON.stringify({id:'LIV-018',status:draftReceipt.status,receipts:0,received:0,movements:0}));
 for (const status of ['sent','confirmed']) {
  const transition = await auth(api.patch(`/api/purchase-orders/${purchaseId}/status`)).query({agencyId:agencyA}).send({status});
  assert.equal(transition.status,200,transition.text);
 }
 const otherLocation = await insert("INSERT INTO locations(agency_id,name,type,is_active) VALUES(?,?,'warehouse',TRUE)",[agencyB,`Magasin extérieur ${suffix}`]);
 const foreignReceipt = await receive(2,randomUUID(),otherLocation);
 assert.equal(foreignReceipt.status,400,foreignReceipt.text);
 assert.match(foreignReceipt.body.message,/emplacement n'appartient pas à l'agence/);
 assert.deepEqual(await readReceipts(),[0,0,0]);
 console.log(JSON.stringify({id:'LIV-014',status:foreignReceipt.status,receipts:0,received:0,movements:0}));
 const missingReceiptKey = await receive(2,'');
 assert.equal(missingReceiptKey.status,400,missingReceiptKey.text);
 assert.match(missingReceiptKey.body.message,/Clé d’idempotence de réception requise/);
 assert.deepEqual(await readReceipts(),[0,0,0]);
 console.log(JSON.stringify({id:'LIV-015',status:missingReceiptKey.status,receipts:0,received:0,movements:0}));
 for (const [caseId,quantity] of [['LIV-019',0],['LIV-020',-1]] as const) {
  const rejected = await receive(quantity,randomUUID());
  assert.equal(rejected.status,400,rejected.text);
  assert.deepEqual(await readReceipts(),[0,0,0]);
  console.log(JSON.stringify({id:caseId,quantity,status:rejected.status,receipts:0,received:0,movements:0}));
 }
 const unknownLineReceipt = await auth(api.post(`/api/purchase-orders/${purchaseId}/receipts`)).query({agencyId:agencyA}).send({
  agencyId:agencyA,locationId:location,idempotencyKey:randomUUID(),
  items:[{itemId:'9007199254740991',quantity:1}],
 });
 assert.equal(unknownLineReceipt.status,404,unknownLineReceipt.text);
 assert.match(unknownLineReceipt.body.message,/Ligne de commande introuvable/);
 assert.deepEqual(await readReceipts(),[0,0,0]);
 console.log(JSON.stringify({id:'LIV-021',status:unknownLineReceipt.status,receipts:0,received:0,movements:0}));
 const atomicReceipt = await auth(api.post(`/api/purchase-orders/${purchaseId}/receipts`)).query({agencyId:agencyA}).send({
  agencyId:agencyA,locationId:location,idempotencyKey:randomUUID(),
  items:[{itemId:String(purchaseItem.id),quantity:1},{itemId:String(purchaseItem.id),quantity:2}],
 });
 assert.equal(atomicReceipt.status,409,atomicReceipt.text);
 assert.match(atomicReceipt.body.message,/Quantité reçue supérieure/);
 assert.deepEqual(await readReceipts(),[0,0,0]);
 const [rolledBackStock] = await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_stocks WHERE part_id=? AND agency_id=?',[part,agencyA]);
 assert.equal(Number(rolledBackStock.total),0);
 console.log(JSON.stringify({id:'LIV-016',status:atomicReceipt.status,receipts:0,received:0,movements:0,stockRows:0}));
 const tooMany = await receive(3,randomUUID());
 assert.equal(tooMany.status,409,tooMany.text);
 assert.match(tooMany.body.message,/Quantité reçue supérieure/);
 assert.deepEqual(await readReceipts(),[0,0,0]);
 console.log(JSON.stringify({id:'LIV-012',status:tooMany.status,receipts:0,received:0,movements:0}));
 const receiptKey = randomUUID();
 const receipt = await receive(2,receiptKey);
 assert.equal(receipt.status,201,receipt.text);
 const [customerReceiptState]=await query<RowDataPacket[]>('SELECT quantity_ordered,quantity_received,quantity_delivered FROM part_customer_order_items WHERE id=?',[customerOrderItem.id]);
 assert.deepEqual([Number(customerReceiptState.quantity_ordered),Number(customerReceiptState.quantity_received),Number(customerReceiptState.quantity_delivered)],[4,2,0]);
 console.log(JSON.stringify({id:'LIV-001-RELIQUAT',ordered:4,received:2,delivered:0}));
 const receiptReplay = await receive(2,receiptKey);
 assert.equal(receiptReplay.status,200,receiptReplay.text);
 assert.equal(receiptReplay.body.id,receipt.body.id);
 assert.deepEqual(await readReceipts(),[1,2,1]);
 const [stock] = await query<RowDataPacket[]>('SELECT id,current_stock,reserved_stock FROM part_stocks WHERE part_id=? AND agency_id=? AND location_id=?',[part,agencyA,location]);
 assert.equal(Number(stock.current_stock),2);
 console.log(JSON.stringify({id:'LIV-013',status:receiptReplay.status,sameReceipt:true,receipts:1,received:2,movements:1,stock:2}));
 const orderPath = `/api/part-customer-orders/${customerOrderId}`;
 const reserve = (body: object) => auth(api.post(orderPath + '/reservations')).send(body);
 const deliver = (body: object) => auth(api.post(orderPath + '/deliveries')).send(body);
 const readStock = async () => {
  const [state] = await query<RowDataPacket[]>('SELECT current_stock,reserved_stock FROM part_stocks WHERE id=?',[stock.id]);
  return [Number(state.current_stock),Number(state.reserved_stock)];
 };
 const proof = (id: string, details: object) => console.log(JSON.stringify({id,...details}));
 const reservationInput = {customerOrderItemId:String(customerOrderItem.id),partStockId:String(stock.id),quantity:2,idempotencyKey:randomUUID()};
 const malformedReservations = [
  {id:'APPRO-011',quantity:0,idempotencyKey:randomUUID()},
  {id:'APPRO-012',quantity:1,idempotencyKey:''},
 ];
 for (const {id,quantity,idempotencyKey} of malformedReservations) {
  const response = await reserve({...reservationInput,quantity,idempotencyKey});
  assert.equal(response.status,400,response.text);
  const [state] = await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_customer_order_reservations WHERE customer_order_item_id=?',[customerOrderItem.id]);
  assert.equal(Number(state.total),0);
  assert.deepEqual(await readStock(),[2,0]);
  proof(id,{status:response.status,reservations:0,stock:[2,0]});
 }
 const otherPart = await insert('INSERT INTO parts(reference,name,sale_price,is_active) VALUES(?,?,?,TRUE)',[`AUTRE-${suffix}`,'Autre référence de qualification',10000]);
 const wrongPartStock = await insert('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock,reserved_stock) VALUES(?,?,?,?,0)',[otherPart,agencyA,location,6]);
 const foreignStock = await insert('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock,reserved_stock) VALUES(?,?,?,?,0)',[part,agencyB,otherLocation,6]);
 const refusedReservations = [
  {caseId:'APPRO-009',changes:{partStockId:wrongPartStock,quantity:1},message:/Stock disponible insuffisant/},
  {caseId:'RBAC-011',changes:{partStockId:foreignStock,quantity:1},message:/Stock disponible insuffisant/},
  {caseId:'APPRO-010',changes:{quantity:5},message:/Quantité supérieure au reliquat non réservé/},
 ];
 for (const {caseId,changes,message} of refusedReservations) {
  const rejected = await reserve({...reservationInput,...changes,idempotencyKey:randomUUID()});
  assert.equal(rejected.status,409,rejected.text);
  assert.match(rejected.body.message,message);
  const [state] = await query<RowDataPacket[]>('SELECT quantity_reserved FROM part_customer_order_items WHERE id=?',[customerOrderItem.id]);
  const [reservations] = await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_customer_order_reservations WHERE customer_order_item_id=?',[customerOrderItem.id]);
  const candidates = await query<RowDataPacket[]>('SELECT current_stock,reserved_stock FROM part_stocks WHERE id IN (?,?) ORDER BY id',[wrongPartStock,foreignStock]);
  assert.deepEqual([Number(state.quantity_reserved),Number(reservations.total)],[0,0]);
  assert.deepEqual(await readStock(),[2,0]);
  assert.deepEqual(candidates.map(row=>[Number(row.current_stock),Number(row.reserved_stock)]),[[6,0],[6,0]]);
  proof(caseId,{status:rejected.status,reservations:0,orderedStock:[2,0],alternateStocks:[[6,0],[6,0]]});
 }
 const insufficient = await reserve({...reservationInput,quantity:3,idempotencyKey:randomUUID()});
 assert.equal(insufficient.status,409,insufficient.text);
 assert.match(insufficient.body.message,/Stock disponible insuffisant/);
 assert.deepEqual(await readStock(),[2,0]);
 proof('APPRO-006',{status:insufficient.status,stock:await readStock()});
 const reserving = await Promise.all([reservationInput,{...reservationInput,idempotencyKey:randomUUID()}].map(async input=>({input,response:await reserve(input)})));
 assert.deepEqual(reserving.map(attempt=>attempt.response.status).sort(),[201,409]);
 const winner = reserving.find(attempt=>attempt.response.status===201)!;
 const reservation = winner.response;
 assert.equal(reservation.status,201,reservation.text);
 const [reservedRows] = await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_customer_order_reservations WHERE customer_order_item_id=?',[customerOrderItem.id]);
 assert.equal(Number(reservedRows.total),1);
 assert.deepEqual(await readStock(),[2,2]);
 proof('APPRO-008',{statuses:[201,409],reservations:1,stock:await readStock()});
 const reserveReplay = await reserve(winner.input);
 assert.equal(reserveReplay.status,200,reserveReplay.text);
 assert.equal(reserveReplay.body.id,reservation.body.id);
 assert.deepEqual(await readStock(),[2,2]);
 proof('APPRO-007',{status:reserveReplay.status,stock:await readStock(),sameReservation:true});
 const deliveryInput = {idempotencyKey:randomUUID(),items:[{reservationId:String(reservation.body.id),quantity:1}]};
 const rejectedKey = randomUUID();
 const oversized = await deliver({idempotencyKey:rejectedKey,items:[{reservationId:String(reservation.body.id),quantity:3}]});
 assert.equal(oversized.status,409,oversized.text);
 assert.match(oversized.body.message,/supérieure au reliquat réservé/);
 assert.deepEqual(await readStock(),[2,2]);
 const [aborted] = await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_customer_order_deliveries WHERE customer_order_id=? AND idempotency_key=?',[customerOrderId,rejectedKey]);
 assert.equal(Number(aborted.total),0);
 proof('LIV-009',{status:oversized.status,created:0,stock:await readStock()});
 const atomicDeliveryKey = randomUUID();
 const atomicDelivery = await deliver({idempotencyKey:atomicDeliveryKey,items:[
  {reservationId:String(reservation.body.id),quantity:1},
  {reservationId:String(reservation.body.id),quantity:2},
 ]});
 assert.equal(atomicDelivery.status,409,atomicDelivery.text);
 assert.match(atomicDelivery.body.message,/supérieure au reliquat réservé/);
 assert.deepEqual(await readStock(),[2,2]);
 const [deliveryRollback] = await query<RowDataPacket[]>(
  "SELECT (SELECT COUNT(*) FROM part_customer_order_deliveries WHERE customer_order_id=?) deliveries,(SELECT COUNT(*) FROM part_movements WHERE reference_type='part_customer_delivery' AND part_id=?) movements,(SELECT quantity_delivered FROM part_customer_order_reservations WHERE id=?) delivered",
  [customerOrderId,part,reservation.body.id],
 );
 assert.deepEqual([Number(deliveryRollback.deliveries),Number(deliveryRollback.movements),Number(deliveryRollback.delivered)],[0,0,0]);
 proof('LIV-017',{status:atomicDelivery.status,deliveries:0,movements:0,delivered:0,stock:await readStock()});
 const deliveryOne = await deliver(deliveryInput);
 assert.equal(deliveryOne.status,201,deliveryOne.text);
 assert.equal(deliveryOne.body.status,'PARTIALLY_DELIVERED');
 const deliveryReplay = await deliver(deliveryInput);
 assert.equal(deliveryReplay.status,200,deliveryReplay.text);
 assert.equal(deliveryReplay.body.id,deliveryOne.body.id);
 assert.deepEqual(await readStock(),[1,1]);
 const [movements] = await query<RowDataPacket[]>("SELECT COUNT(*) total FROM part_movements WHERE reference_type='part_customer_delivery' AND reference_id=?",[deliveryOne.body.id]);
 assert.equal(Number(movements.total),1);
 proof('LIV-010',{status:deliveryReplay.status,sameDelivery:true,movements:1,stock:await readStock()});
 const delivering = await Promise.all([1,2].map(()=>deliver({...deliveryInput,idempotencyKey:randomUUID()})));
 assert.deepEqual(delivering.map(attempt=>attempt.status).sort(),[201,409]);
 const deliveryTwo = delivering.find(attempt=>attempt.status===201)!;
 assert.deepEqual(await readStock(),[0,0]);
 const [deliveryRows] = await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_customer_order_deliveries WHERE customer_order_id=?',[customerOrderId]);
 assert.equal(Number(deliveryRows.total),2);
 assert.equal(Number((await query<RowDataPacket[]>("SELECT COUNT(*) total FROM part_movements WHERE reference_type='part_customer_delivery' AND reference_id IN (?,?)",[deliveryOne.body.id,deliveryTwo.body.id]))[0]!.total),2);
 proof('LIV-011',{statuses:[201,409],deliveries:2,movements:2,stock:await readStock()});
 const [customerRemainder]=await query<RowDataPacket[]>('SELECT quantity_ordered,quantity_received,quantity_delivered FROM part_customer_order_items WHERE id=?',[customerOrderItem.id]);
 const ordered=Number(customerRemainder.quantity_ordered);
 const delivered=Number(customerRemainder.quantity_delivered);
 assert.deepEqual([ordered,Number(customerRemainder.quantity_received),delivered],[4,2,2]);
 proof('LIV-004',{ordered,delivered,remaining:ordered-delivered});
 const foreign=await auth(api.post('/api/part-quotations')).send({...payload,customerId:customerB,idempotencyKey:randomUUID()});assert.equal(foreign.status,409,foreign.text);
 const[archive]=await query<RowDataPacket[]>("SELECT file_name,mime_type,file_hash FROM documents WHERE source_key=?",[`part-quotation:${quoteId}:issued:v1`]);assert.ok(archive);assert.match(String(archive.file_name),/^devis-magasin-/);assert.equal(archive.mime_type,'application/pdf');assert.match(String(archive.file_hash),/^[a-f0-9]{64}$/);
 const vehicle=await insert("INSERT INTO vehicles(agency_id,vin,registration_number,commercial_origin,status,identity_brand,identity_model)VALUES(?,?,?,'EXTERNAL','sold','Marque qualification','Modèle qualification')",[agencyA,`QSM${suffix}ABCDEFG`.slice(0,17).replace(/[IOQ]/g,'X'),`QSM-${suffix}`]),diagnostic=async(label:string)=>insert("INSERT INTO service_diagnostics(diagnostic_number,customer_id,vehicle_id,agency_id,advisor_id,vehicle_commercial_origin,mileage_in,complaint,vat_rate_snapshot,created_by,status,active_step)VALUES(?,?,?,?,?,'EXTERNAL',1000,?,18,?,'RECEIVED','D02')",[`DIA-${label}-${suffix}`,customerA,vehicle,agencyA,user,`Diagnostic ${label}`,user]);
 const acceptDiagnosticPricing=async(diagnosticId:string)=>{const path=`/api/service-diagnostics/${diagnosticId}/diagnostic-quote`;const issued=await auth(api.post(`${path}/issue`)).send({});assert.equal(issued.status,201,issued.text);const accepted=await auth(api.post(`${path}/decide`)).send({decision:'ACCEPTED',note:'Accord de qualification'});assert.equal(accepted.status,200,accepted.text)};
 const unopened=await diagnostic('GARDE'),diagnosticPath=`/api/service-diagnostics/${unopened}`;
 const prematureActions=[
  {id:'DIAG-008',path:'/open',body:{},message:/conditions tarifaires.*acceptées/},
  {id:'DIAG-009',path:'/complete',body:{diagnosisSummary:'Contrôle fictif'},message:/diagnostic technique n’est pas actif/},
  {id:'DIAG-010',path:'/close-without-repair',body:{reason:'Sans réparation'},message:/refus du devis de diagnostic ou un diagnostic réalisé/},
 ];
 for (const {id,path,body,message} of prematureActions) {
  const response=await auth(api.post(diagnosticPath+path)).send(body);
  assert.equal(response.status,409,response.text);
  assert.match(response.body.message,message);
  const [state]=await query<RowDataPacket[]>('SELECT status,active_step,diagnostic_completed_at,no_repair_closed_at FROM service_diagnostics WHERE id=?',[unopened]);
  assert.deepEqual([state.status,state.active_step,state.diagnostic_completed_at,state.no_repair_closed_at],['RECEIVED','D02',null,null]);
  proof(id,{status:response.status,step:state.active_step,completed:false,closed:false});
 }
 const freeId=await diagnostic('GRATUIT'),free=await auth(api.put(`/api/service-diagnostics/${freeId}/pricing`)).send({mode:'FREE',amountHT:0,deductible:false,taxMode:'TAXABLE'});assert.equal(free.status,200,free.text);assert.equal(free.body.total,0);const freeInvoice=await auth(api.post(`/api/service-diagnostics/${freeId}/invoice`)).send({});assert.equal(freeInvoice.status,409,freeInvoice.text);
 const beforeDiagnosticDecision=await auth(api.post(`/api/service-diagnostics/${freeId}/open`)).send({});assert.equal(beforeDiagnosticDecision.status,409,beforeDiagnosticDecision.text);assert.match(beforeDiagnosticDecision.body.message,/conditions tarifaires.*acceptées/);
 await acceptDiagnosticPricing(freeId);
 const unassigned=await auth(api.post(`/api/service-diagnostics/${freeId}/open`)).send({});
 assert.equal(unassigned.status,409,unassigned.text);
 assert.match(unassigned.body.message,/Affectez au moins un technicien/);
 const [unassignedState]=await query<RowDataPacket[]>('SELECT active_step,status,pricing_accepted_at FROM service_diagnostics WHERE id=?',[freeId]);
 assert.deepEqual([unassignedState.active_step,unassignedState.status],['D02','RECEIVED']);
 assert.ok(unassignedState.pricing_accepted_at);
 proof('DIAG-011',{status:unassigned.status,step:'D02',pricingAccepted:true});
 await execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D04',diagnostic_completed_at=NOW() WHERE id=?",[freeId]);
 const readAgencyArchives=()=>query<RowDataPacket[]>('SELECT id,source_key,file_hash FROM documents WHERE agency_id=? ORDER BY id',[agencyA]);
 const archivesBeforeRefusal=await readAgencyArchives();
 const completedFreeInvoice=await auth(api.post(`/api/service-diagnostics/${freeId}/invoice`)).send({});
 assert.equal(completedFreeInvoice.status,409,completedFreeInvoice.text);
 const [freeInvoices]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM invoices WHERE service_diagnostic_id=?',[freeId]);
 assert.equal(Number(freeInvoices.total),0);
 assert.deepEqual(await readAgencyArchives(),archivesBeforeRefusal);
 const [freeDiagnosticAfterRefusal]=await query<RowDataPacket[]>('SELECT active_step,status,pricing_mode,diagnostic_fee_total FROM service_diagnostics WHERE id=?',[freeId]);
 assert.deepEqual([freeDiagnosticAfterRefusal.active_step,freeDiagnosticAfterRefusal.status,freeDiagnosticAfterRefusal.pricing_mode,Number(freeDiagnosticAfterRefusal.diagnostic_fee_total)],['D04','FINALIZED','FREE',0]);
 proof('FACT-013-STATE',{step:'D04',finalized:true,free:true,total:0});
 proof('FACT-013-GED',{agencyArchivesUnchanged:true});
 proof('FACT-013',{status:completedFreeInvoice.status,step:'D04',invoices:0});
 const freeWithAmount=await diagnostic('GRATUIT-OPTIONS');
 const normalizedFree=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'FREE',amountHT:25000,deductible:true,taxMode:'TAXABLE',
 });
 assert.equal(normalizedFree.status,200,normalizedFree.text);
 const [freePricing]=await query<RowDataPacket[]>('SELECT pricing_mode,diagnostic_fee_ht,diagnostic_fee_tax,diagnostic_fee_total,diagnostic_fee_deductible FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([freePricing.pricing_mode,Number(freePricing.diagnostic_fee_ht),Number(freePricing.diagnostic_fee_tax),Number(freePricing.diagnostic_fee_total),Number(freePricing.diagnostic_fee_deductible)],['FREE',0,0,0,0]);
 proof('DIAG-012',{status:normalizedFree.status,mode:'FREE',ht:0,tax:0,total:0,deductible:false});
 const repriced=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:10000,deductible:true,taxMode:'TAXABLE',
 });
 assert.equal(repriced.status,200,repriced.text);
 const [paidPricing]=await query<RowDataPacket[]>('SELECT active_step,pricing_mode,diagnostic_fee_ht,diagnostic_fee_tax,diagnostic_fee_total,diagnostic_fee_deductible FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([paidPricing.active_step,paidPricing.pricing_mode,Number(paidPricing.diagnostic_fee_ht),Number(paidPricing.diagnostic_fee_tax),Number(paidPricing.diagnostic_fee_total),Number(paidPricing.diagnostic_fee_deductible)],['D02','PAID',10000,1800,11800,1]);
 proof('DIAG-013',{status:repriced.status,step:'D02',mode:'PAID',ht:10000,tax:1800,total:11800,deductible:true});
 const nonDeductible=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:10000,deductible:false,taxMode:'TAXABLE',
 });
 assert.equal(nonDeductible.status,200,nonDeductible.text);
 const [nonDeductiblePricing]=await query<RowDataPacket[]>('SELECT diagnostic_fee_total,diagnostic_fee_deductible FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([Number(nonDeductiblePricing.diagnostic_fee_total),Number(nonDeductiblePricing.diagnostic_fee_deductible)],[11800,0]);
 proof('DED-007',{status:nonDeductible.status,total:11800,deductible:false});
 const restoredDeduction=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:10000,deductible:true,taxMode:'TAXABLE',
 });
 assert.equal(restoredDeduction.status,200,restoredDeduction.text);
 const [restoredPricing]=await query<RowDataPacket[]>('SELECT diagnostic_fee_total,diagnostic_fee_deductible FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([Number(restoredPricing.diagnostic_fee_total),Number(restoredPricing.diagnostic_fee_deductible)],[11800,1]);
 proof('DED-008',{status:restoredDeduction.status,total:11800,deductible:true});
 const returnedToFree=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({mode:'FREE'});
 assert.equal(returnedToFree.status,200,returnedToFree.text);
 const [resetPricing]=await query<RowDataPacket[]>('SELECT active_step,pricing_mode,diagnostic_fee_ht,diagnostic_fee_tax,diagnostic_fee_total,diagnostic_fee_deductible FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([resetPricing.active_step,resetPricing.pricing_mode,Number(resetPricing.diagnostic_fee_ht),Number(resetPricing.diagnostic_fee_tax),Number(resetPricing.diagnostic_fee_total),Number(resetPricing.diagnostic_fee_deductible)],['D02','FREE',0,0,0,0]);
 proof('DIAG-014',{status:returnedToFree.status,step:'D02',mode:'FREE',ht:0,tax:0,total:0,deductible:false});
 const invalidMode=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({mode:'OTHER',amountHT:10000});
 assert.equal(invalidMode.status,400,invalidMode.text);
 assert.match(invalidMode.body.message,/Choisissez un diagnostic gratuit ou payant/);
 const [unchangedPricing]=await query<RowDataPacket[]>('SELECT active_step,pricing_mode,diagnostic_fee_ht,diagnostic_fee_tax,diagnostic_fee_total,diagnostic_fee_deductible FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual(unchangedPricing,resetPricing);
 proof('DIAG-015',{status:invalidMode.status,pricingUnchanged:true});
 const unjustifiedExemption=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:10000,taxMode:'TAX_EXEMPT',
 });
 assert.equal(unjustifiedExemption.status,400,unjustifiedExemption.text);
 assert.match(unjustifiedExemption.body.message,/Justification fiscale/);
 const [afterExemptionRefusal]=await query<RowDataPacket[]>('SELECT active_step,pricing_mode,diagnostic_fee_ht,diagnostic_fee_tax,diagnostic_fee_total,diagnostic_fee_deductible FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual(afterExemptionRefusal,resetPricing);
 proof('FISC-007',{status:unjustifiedExemption.status,pricingUnchanged:true});
 const taxJustification='Justification fiscale de qualification';
 const exempt=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:10000,taxMode:'TAX_EXEMPT',taxJustification,
 });
 assert.equal(exempt.status,200,exempt.text);
 const [exemptPricing]=await query<RowDataPacket[]>('SELECT tax_mode,tax_justification,diagnostic_fee_tax,diagnostic_fee_total FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([exemptPricing.tax_mode,exemptPricing.tax_justification,Number(exemptPricing.diagnostic_fee_tax),Number(exemptPricing.diagnostic_fee_total)],['TAX_EXEMPT',taxJustification,0,10000]);
 proof('FISC-008',{status:exempt.status,tax:0,total:10000,justificationPersisted:true});
 const taxableAgain=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:10000,taxMode:'TAXABLE',
 });
 assert.equal(taxableAgain.status,200,taxableAgain.text);
 const [taxablePricing]=await query<RowDataPacket[]>('SELECT tax_mode,tax_justification,diagnostic_fee_tax,diagnostic_fee_total FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([taxablePricing.tax_mode,taxablePricing.tax_justification,Number(taxablePricing.diagnostic_fee_tax),Number(taxablePricing.diagnostic_fee_total)],['TAXABLE',null,1800,11800]);
 proof('FISC-009',{status:taxableAgain.status,tax:1800,total:11800,justificationCleared:true});
 const fractionalPricing=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:1000.07,taxMode:'TAXABLE',
 });
 assert.equal(fractionalPricing.status,200,fractionalPricing.text);
 const [fractional]=await query<RowDataPacket[]>('SELECT diagnostic_fee_ht,diagnostic_fee_tax,diagnostic_fee_total FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([Number(fractional.diagnostic_fee_ht),Number(fractional.diagnostic_fee_tax),Number(fractional.diagnostic_fee_total)],[1000.07,180.01,1180.08]);
 proof('FISC-010',{status:fractionalPricing.status,ht:1000.07,tax:180.01,total:1180.08});
 const minimalPricing=await auth(api.put(`/api/service-diagnostics/${freeWithAmount}/pricing`)).send({
  mode:'PAID',amountHT:0.01,taxMode:'TAXABLE',
 });
 assert.equal(minimalPricing.status,200,minimalPricing.text);
 const [minimal]=await query<RowDataPacket[]>('SELECT pricing_mode,diagnostic_fee_ht,diagnostic_fee_tax,diagnostic_fee_total FROM service_diagnostics WHERE id=?',[freeWithAmount]);
 assert.deepEqual([minimal.pricing_mode,Number(minimal.diagnostic_fee_ht),Number(minimal.diagnostic_fee_tax),Number(minimal.diagnostic_fee_total)],['PAID',0.01,0,0.01]);
 proof('FISC-011',{status:minimalPricing.status,mode:'PAID',ht:0.01,tax:0,total:0.01});
 const paidId=await diagnostic('PAYANT'),priced=await auth(api.put(`/api/service-diagnostics/${paidId}/pricing`)).send({mode:'PAID',amountHT:25000,deductible:true,taxMode:'TAXABLE'});assert.equal(priced.status,200,priced.text);assert.equal(Number(priced.body.taxRate),18);assert.equal(Number(priced.body.tax),4500);assert.equal(Number(priced.body.total),29500);await acceptDiagnosticPricing(paidId);await execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D04',diagnostic_completed_at=NOW() WHERE id=?",[paidId]);
 const lateReprice=await auth(api.put(`/api/service-diagnostics/${paidId}/pricing`)).send({mode:'FREE'});
 assert.equal(lateReprice.status,409,lateReprice.text);
 assert.match(lateReprice.body.message,/conditions tarifaires sont figées/);
 const [frozen]=await query<RowDataPacket[]>('SELECT active_step,pricing_mode,diagnostic_fee_total FROM service_diagnostics WHERE id=?',[paidId]);
 assert.deepEqual([frozen.active_step,frozen.pricing_mode,Number(frozen.diagnostic_fee_total)],['D04','PAID',29500]);
 proof('DIAG-016',{status:lateReprice.status,step:'D04',total:29500});
 const unknownDiagnosticId='9007199254740991';
 const missingDiagnosticInvoice=await auth(api.post(`/api/service-diagnostics/${unknownDiagnosticId}/invoice`)).send({});
 assert.equal(missingDiagnosticInvoice.status,404,missingDiagnosticInvoice.text);
 assert.match(missingDiagnosticInvoice.body.message,/Diagnostic introuvable/);
 const [missingInvoices]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM invoices WHERE service_diagnostic_id=?',[unknownDiagnosticId]);
 assert.equal(Number(missingInvoices.total),0);
 proof('FACT-006',{status:missingDiagnosticInvoice.status,invoices:0});
 await execute("INSERT INTO settings(scope_type,scope_id,setting_key,setting_value,updated_by) VALUES('agency',?,'billing.default_vat_rate',JSON_ARRAY(20),?)",[agencyA,user]);
 const effectiveAgencyRate=Number((await getEffectiveBusinessSettings(agencyA)).vatRate);
 assert.equal(effectiveAgencyRate,20);
 const invoiceRace=await Promise.all([auth(api.post(`/api/service-diagnostics/${paidId}/invoice`)).send({}),auth(api.post(`/api/service-diagnostics/${paidId}/invoice`)).send({})]);assert.deepEqual(invoiceRace.map(response=>response.status).sort(),[200,201]);const invoices=await query<RowDataPacket[]>('SELECT id,repair_order_id,total,balance_due FROM invoices WHERE service_diagnostic_id=?',[paidId]);assert.equal(invoices.length,1);assert.equal(invoices[0]!.repair_order_id,null);assert.equal(Number(invoices[0]!.total),29500);assert.equal(Number(invoices[0]!.balance_due),29500);
 const readInvoiceArchive=()=>query<RowDataPacket[]>('SELECT id,file_hash FROM documents WHERE source_key=?',[`invoice:${invoices[0]!.id}:issued:v2`]);
 const archiveBeforeReplay=await readInvoiceArchive();
 assert.equal(archiveBeforeReplay.length,1);
 assert.match(String(archiveBeforeReplay[0]!.file_hash),/^[a-f0-9]{64}$/);
 const replayedInvoice=await auth(api.post(`/api/service-diagnostics/${paidId}/invoice`)).send({});
 assert.equal(replayedInvoice.status,200,replayedInvoice.text);
 assert.equal(replayedInvoice.body.duplicate,true);
 assert.equal(String(replayedInvoice.body.id),String(invoices[0]!.id));
 const afterReplay=await query<RowDataPacket[]>('SELECT id,repair_order_id,total,balance_due FROM invoices WHERE service_diagnostic_id=?',[paidId]);
 assert.deepEqual(afterReplay,invoices);
 assert.deepEqual(await readInvoiceArchive(),archiveBeforeReplay);
 proof('FACT-007-GED',{archiveCount:1,sameIdentityAndHash:true});
 proof('FACT-007',{status:replayedInvoice.status,sameInvoice:true,invoices:1,balance:29500});
 const invoiceLines=await query<RowDataPacket[]>('SELECT quantity,unit_price,tax_rate,tax_amount,line_total,source_type,source_id FROM invoice_items WHERE invoice_id=?',[invoices[0]!.id]);
 assert.equal(invoiceLines.length,1);
 const [diagnosticLine]=invoiceLines;
 assert.deepEqual([Number(diagnosticLine.quantity),Number(diagnosticLine.unit_price),Number(diagnosticLine.tax_rate),Number(diagnosticLine.tax_amount),Number(diagnosticLine.line_total),diagnosticLine.source_type,String(diagnosticLine.source_id)],[1,25000,18,4500,25000,'SERVICE_DIAGNOSTIC',paidId]);
 proof('FACT-008',{lines:1,ht:25000,taxRate:18,tax:4500,linkedToDiagnostic:true});
 const [invoiceSnapshot]=await query<RowDataPacket[]>('SELECT tax_rate_snapshot,tax_total FROM invoices WHERE id=?',[invoices[0]!.id]);
 assert.deepEqual([Number(invoiceSnapshot.tax_rate_snapshot),Number(invoiceSnapshot.tax_total)],[18,4500]);
 proof('FACT-011',{agencyRate:effectiveAgencyRate,invoiceRate:18,tax:4500});
 const [invoiceOwnership]=await query<RowDataPacket[]>('SELECT customer_id,agency_id,currency_code FROM invoices WHERE id=?',[invoices[0]!.id]);
 assert.deepEqual([String(invoiceOwnership.customer_id),String(invoiceOwnership.agency_id),invoiceOwnership.currency_code],[customerA,agencyA,'XAF']);
 proof('FACT-012',{customerMatches:true,agencyMatches:true,currency:'XAF'});
 const exemptDiagnostic=await diagnostic('FACT-EXONERE');
 const exemptTariff=await auth(api.put(`/api/service-diagnostics/${exemptDiagnostic}/pricing`)).send({
  mode:'PAID',amountHT:10000,taxMode:'TAX_EXEMPT',taxJustification,
 });
 assert.equal(exemptTariff.status,200,exemptTariff.text);
 await acceptDiagnosticPricing(exemptDiagnostic);
 await execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D04',diagnostic_completed_at=NOW() WHERE id=?",[exemptDiagnostic]);
 const exemptInvoice=await auth(api.post(`/api/service-diagnostics/${exemptDiagnostic}/invoice`)).send({});
 assert.equal(exemptInvoice.status,201,exemptInvoice.text);
 const [exemptState]=await query<RowDataPacket[]>('SELECT i.tax_mode,i.tax_total,i.total,i.balance_due,d.tax_justification FROM invoices i JOIN service_diagnostics d ON d.id=i.service_diagnostic_id WHERE i.id=?',[exemptInvoice.body.id]);
 assert.deepEqual([exemptState.tax_mode,Number(exemptState.tax_total),Number(exemptState.total),Number(exemptState.balance_due),exemptState.tax_justification],['TAX_EXEMPT',0,10000,10000,taxJustification]);
 proof('FACT-009',{status:exemptInvoice.status,tax:0,total:10000,balance:10000,diagnosticJustificationPreserved:true});
 const exemptLines=await query<RowDataPacket[]>('SELECT tax_rate,tax_amount,line_total FROM invoice_items WHERE invoice_id=?',[exemptInvoice.body.id]);
 assert.equal(exemptLines.length,1);
 const [exemptLine]=exemptLines;
 assert.deepEqual([Number(exemptLine.tax_rate),Number(exemptLine.tax_amount),Number(exemptLine.line_total)],[0,0,10000]);
 proof('FACT-010',{lines:1,taxRate:0,tax:0,lineTotal:10000});
});
