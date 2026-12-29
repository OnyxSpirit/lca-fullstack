import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {PNG} from 'pngjs';
import {businessArchiveTestHooks} from '../src/modules/documents/business-document.service.js';
import {documentHash,readDocumentFile,storeDocument} from '../src/modules/documents/document-storage.js';
import test from 'node:test';
import request from 'supertest';
import type {RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {execute,pool,query} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {createPartValuationPolicy,partValuationReport,regularizePartValuationOpening} from '../src/modules/parts/part-valuation.service.js';

const enabled=process.env.SAV_INTERNAL_RETURN_MYSQL_TEST==='1';
if(enabled)test.after(()=>pool.end());

const cases=[
  {title:'Filtre, TVA et espèces — véhicule extérieur',origin:'EXTERNAL',taxable:false,actualHours:1.5,quoteTotal:708,invoiceTotal:413,accountType:'CASH',paymentLabel:'Espèces',cancelOne:true},
  {title:'Courroie, TVA et virement — véhicule client de la concession',origin:'CONCESSION',taxable:true,actualHours:3,quoteTotal:708,invoiceTotal:472,accountType:'BANK',paymentLabel:'Virement',cancelOne:false},
] as const;

for(const scenario of cases)test(`SAV de la réception à la restitution — ${scenario.title}`,{skip:!enabled},async()=>{
  assert.match(process.env.DB_NAME??'',/^(?:lca_int_sm_|lca_stab03$|lca_finres_integrations_test$|lca_finres_fresh_20261209$|lca_doc_signatures_20261211$|lca_fin01_test$|lca_lab_integrations$|lca_01b_fresh$)/);
  const suffix=randomUUID().slice(0,8);
  const insert=async(sql:string,params:unknown[])=>String((await execute(sql,params)).insertId);
  const concession=await insert('INSERT INTO concessions(code,name) VALUES(?,?)',[`RS${suffix}`,'Concession fictive']);
  const agency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`RS${suffix}`,'Agence fictive']);
  const actor=await createMysqlActor({label:'Logistique SAV fictive',agencyId:agency,permissions:[
    'document.signature.apply','stamp.use','parts.reservation.consume','parts.reservation.release','parts.internal_request.view',
    'service.diagnostic.create','service.diagnostic.prepare','service.diagnostic.view','service.diagnostic.decide','service.tax.override','service.order.receive','service.order.advance','service.order.ready','service.order.assign_technician','workshop.plan','workshop.assign_technician','workshop.assign_bay','workshop.bay.manage','workshop.session.track','service.order.view','service.documents.view','service.order.quality_control','service.order.handover','service.parts.receive','service.parts.return','service.order.invoice','billing.invoice.create','billing.invoice.issue',
    'billing.invoice.view','billing.payment.view','billing.payment.collect','service.billing.collect','parts.sale.collect','billing.payment.cancel','service.transit.view','service.transit.configure','service.transit.initiate','service.transit.confirm','parts.transit.view','parts.transit.configure','parts.sale.create','service.journal.view','service.reporting.view',
  ].map(code=>({code,scope:'AGENCY' as const}))});
  const initialStamp=await insert('INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,?,?)',[concession,agency,'Cachet SAV de qualification','WORKSHOP_ESTIMATE',actor.userId]);
  await execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[initialStamp,agency,actor.userId]);
  await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[initialStamp,actor.roleId,actor.userId]);
  await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_ESTIMATE',?)",[initialStamp,actor.userId]);
  await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_DIAGNOSTIC_QUOTE',?),(?,'WORKSHOP_DIAGNOSTIC_REPORT',?),(?,'WORKSHOP_DIAGNOSTIC_RECORD',?)",[initialStamp,actor.userId,initialStamp,actor.userId,initialStamp,actor.userId]);
  await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_QUALITY_CONTROL',?),(?,'INVOICE',?),(?,'WORKSHOP_HANDOVER',?)",[initialStamp,actor.userId,initialStamp,actor.userId,initialStamp,actor.userId]);
  await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'WORKSHOP_ESTIMATE','issued',TRUE,TRUE,?,?)",[concession,agency,initialStamp,actor.userId]);
  await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'WORKSHOP_DIAGNOSTIC_QUOTE','issued',TRUE,TRUE,?,?),(?,?,'WORKSHOP_DIAGNOSTIC_REPORT','issued',TRUE,TRUE,?,?),(?,?,'WORKSHOP_DIAGNOSTIC_RECORD','generated',TRUE,TRUE,?,?)",[concession,agency,initialStamp,actor.userId,concession,agency,initialStamp,actor.userId,concession,agency,initialStamp,actor.userId]);
  await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'WORKSHOP_QUALITY_CONTROL','passed',TRUE,TRUE,?,?),(?,?,'INVOICE','issued',TRUE,TRUE,?,?)",[concession,agency,initialStamp,actor.userId,concession,agency,initialStamp,actor.userId]);
  await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'WORKSHOP_HANDOVER','closed',TRUE,TRUE,?,?)",[concession,agency,initialStamp,actor.userId]);
  const image=async(name:string,channel:number)=>{const png=new PNG({width:96,height:48});for(let y=10;y<38;y++)for(let x=12;x<84;x++){const offset=(y*png.width+x)*4;png.data[offset+channel]=175;png.data[offset+3]=255;}const buffer=PNG.sync.write(png),stored=await storeDocument({originalName:name,mimeType:'image/png',buffer},agency);return [`ged:${stored.storageKey}`,buffer.length,documentHash(buffer)] as const};
  const initialSignature=await image('signature-initiale-sav-fictive.png',2),initialStampImage=await image('cachet-initial-sav-fictif.png',0);
  await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[actor.userId,...initialSignature,actor.userId]);
  await execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[initialStamp,...initialStampImage,actor.userId]);
  const warehouseActor=await createMysqlActor({label:'Magasin fictif',agencyId:agency,permissions:[
    'parts.reservation.view','parts.reservation.create','parts.internal_request.view','parts.internal_delivery.dispatch','parts.return.receive','parts.sav_pricing.view','parts.sav_pricing.price','document.signature.apply','stamp.use',
  ].map(code=>({code,scope:'AGENCY' as const}))});
  const accountingActor=await createMysqlActor({label:'Comptabilité fictive',agencyId:agency,permissions:[
    'service.transit.view','service.transit.confirm','service.transit.resolve',
  ].map(code=>({code,scope:'AGENCY' as const}))});
  await execute(`INSERT INTO settings(scope_type,scope_id,setting_key,setting_value,updated_by)
    VALUES('agency',?,'billing.default_vat_rate',JSON_ARRAY(18),?)`,[agency,actor.userId]);
  const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',
    [`RSC${suffix}`,agency,'Client','Fictif',actor.userId]);
  const vehicle=await insert(`INSERT INTO vehicles(agency_id,stock_number,vin,registration_number,commercial_origin,
    identity_brand,identity_model,is_commercial_stock,status) VALUES(?,?,?,?,?,?,?,FALSE,?)`,
    [agency,`RSV${suffix}`,`VF1SAV999${suffix.toUpperCase()}`,`REC-${suffix}`,scenario.origin,'Marque fictive','Modèle fictif',scenario.origin==='CONCESSION'?'sold':'available']);
  const technician=await insert(`INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,
    position_title,hire_date,employment_status,is_workshop_technician,created_by,user_id)
    VALUES(?,?,?, ?,?,'Technicien Atelier',CURDATE(),'active',TRUE,?,?)`,
    [concession,agency,'Technicien','Fictif',`TECH-${suffix}`,actor.userId,actor.userId]);
  await insert('INSERT INTO employee_agency_assignments(employee_profile_id,agency_id,created_by) VALUES(?,?,?)',[technician,agency,actor.userId]);
  const part=await insert('INSERT INTO parts(reference,name,sale_price) VALUES(?,?,100)',[`RSP${suffix}`,'Pièce atelier fictive']);
  const laborRate=await insert('INSERT INTO workshop_labor_rates(concession_id,code,label,hourly_rate,created_by) VALUES(?,?,?,?,?)',[concession,`RSL${suffix}`,'Main-d’œuvre fictive',100,actor.userId]);
  const warehouse=await insert("INSERT INTO locations(agency_id,name,type) VALUES(?,?,'warehouse')",[agency,'Magasin fictif']);
  const stock=await insert('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock) VALUES(?,?,?,10)',[part,agency,warehouse]);
  const valuationConnection=await pool.getConnection();try{await valuationConnection.beginTransaction();const policy=await createPartValuationPolicy(valuationConnection,agency,part,actor.userId,{method:'FIFO',inventoryRegime:'PERIODIC'});const[opening]=await valuationConnection.execute<RowDataPacket[]>('SELECT id FROM part_valuation_openings WHERE policy_id=?',[policy.policyId]);await regularizePartValuationOpening(valuationConnection,agency,part,String(opening[0]!.id),actor.userId,50,`Justificatif fictif ${suffix}`);await valuationConnection.commit()}catch(error){await valuationConnection.rollback();throw error}finally{valuationConnection.release()}
  const api=request(createApp());
  const auth=(call:request.Test,session=actor)=>call.set('Authorization',`Bearer ${session.accessToken}`);
  const post=async(path:string,body:Record<string,unknown>,status:number)=>{
    const response=await auth(api.post(path)).send(body);
    assert.equal(response.status,status,`${path} — ${response.text}`);
    return response.body;
  };
  const put=async(path:string,body:Record<string,unknown>)=>{
    const response=await auth(api.put(path)).send(body);
    assert.equal(response.status,200,`${path} — ${response.text}`);
  };
  const reception=await post('/api/service-diagnostics',{
    customerId:customer,vehicleId:vehicle,mileage:1000,complaint:'Contrôle fictif du filtre atelier',requestKey:randomUUID(),
  },201);
  const diagnosticId=String(reception.id),diagnosticPath=`/api/service-diagnostics/${diagnosticId}`;
  const catalogue=await auth(api.get(`${diagnosticPath}/quotation-parts`)).query({search:`RSP${suffix}`});
  assert.equal(catalogue.status,200,catalogue.text);
  assert.deepEqual(catalogue.body,[{id:part,reference:`RSP${suffix}`,name:'Pièce atelier fictive',availableStock:10}]);
  const catalogueDenied=await auth(api.get(`${diagnosticPath}/quotation-parts`),accountingActor);
  assert.equal(catalogueDenied.status,403,catalogueDenied.text);
  await put(`${diagnosticPath}/technicians`,{employeeIds:[technician]});
  await put(`${diagnosticPath}/pricing`,{mode:'FREE'});
  await post(`${diagnosticPath}/diagnostic-quote/issue`,{},201);
  await post(`${diagnosticPath}/diagnostic-quote/decide`,{decision:'ACCEPTED'},200);
  await post(`${diagnosticPath}/open`,{},200);
  await post(`${diagnosticPath}/complete`,{diagnosisSummary:'Contrôle fictif du filtre atelier',controlsPerformed:'Contrôle du filtre',diagnosticResults:'Filtre à remplacer',causeStatus:'UNDETERMINED',recommendations:'Remplacer le filtre'},200);
  await post(`${diagnosticPath}/items`,{itemType:'part',partId:part,description:'Pièce atelier fictive',quantity:4},201);
  await post(`${diagnosticPath}/items`,{itemType:'labor',laborRateId:laborRate,description:scenario.taxable?'Remplacement de la courroie':'Remplacement du filtre',quantity:2,unitPrice:100},201);
  const pricingRequest=await post(`${diagnosticPath}/store-pricing/send`,{},201);
  const pricedRequest=await auth(api.get(`/api/sav-pricing-requests/${pricingRequest.id}`),warehouseActor);
  assert.equal(pricedRequest.status,200,pricedRequest.text);
  const pricingItemId=String(pricedRequest.body.items[0].id);
  const pricedItem=await auth(api.patch(`/api/sav-pricing-requests/${pricingRequest.id}/items/${pricingItemId}`),warehouseActor).send({unitPriceHT:100,taxRate:18});
  assert.equal(pricedItem.status,200,pricedItem.text);
  const returnedPricing=await auth(api.post(`/api/sav-pricing-requests/${pricingRequest.id}/return`),warehouseActor).send({});
  assert.equal(returnedPricing.status,200,returnedPricing.text);
  await post(`${diagnosticPath}/pricing/validate`,{},200);
  const estimateIssued=await post(`${diagnosticPath}/issue`,{taxMode:'TAXABLE'},200);
  const accepted=await post(`${diagnosticPath}/accept`,{},201);
  const order=String(accepted.id),need=String(accepted.requestId),orderPath=`/api/repair-orders/${order}`;
  assert.ok(accepted.requestId);
  const [requestedItem]=await query<RowDataPacket[]>(`SELECT id,estimate_item_id,part_id,quantity_requested
    FROM sav_part_request_items WHERE request_id=?`,[need]);
  assert.deepEqual([String(requestedItem.part_id),Number(requestedItem.quantity_requested)],[part,4]);
  const estimate=String(requestedItem.estimate_item_id),needLine=String(requestedItem.id);
  const [orderReference]=await query<RowDataPacket[]>('SELECT order_number,workflow_step FROM repair_orders WHERE id=?',[order]);
  assert.equal(orderReference.workflow_step,'OR01');
  const deniedRequest=await auth(api.get(`/api/parts-internal-requests/${need}`),accountingActor);
  assert.equal(deniedRequest.status,403,deniedRequest.text);
  const warehouseRequest=await auth(api.get(`/api/parts-internal-requests/${need}`),warehouseActor);
  assert.equal(warehouseRequest.status,200,warehouseRequest.text);
  const available=await auth(api.get(`${orderPath}/available-parts/${part}/stocks`),warehouseActor);
  assert.equal(available.status,200,available.text);
  assert.equal(available.body.find((row:{id:string})=>row.id===stock)?.availableStock,10);
  const [quoteOnIssue]=await query<RowDataPacket[]>('SELECT file_hash FROM documents WHERE source_key=?',[`service-diagnostic:${diagnosticId}:quote-issued:v1`]);
  assert.ok(quoteOnIssue.file_hash);
  await post(`${orderPath}/workflow/prepare`,{notes:'Préparation des travaux de recette'},200);
  const [task]=await query<RowDataPacket[]>('SELECT id FROM interventions WHERE repair_order_id=?',[order]);
  assert.ok(task);
  const bay=await post('/api/workshop/bays',{name:'Pont fictif de recette',capacity:1},201);
  const schedule=await post(`${orderPath}/assign`,{
    technicianId:`u:${actor.userId}`,interventionId:String(task.id),bayId:bay.id,
    startsAt:'2026-12-03 08:00:00',endsAt:'2026-12-03 10:00:00',
  },201);
  const session=await post(`${orderPath}/sessions/start`,{
    technicianId:`u:${actor.userId}`,interventionId:String(task.id),bayId:bay.id,
  },201);
  await post(`${orderPath}/workflow/tasks/${task.id}/complete`,{actualHours:scenario.actualHours},409);
  await post(`${orderPath}/workflow/complete-work`,{},409);
  const reserve=await auth(api.post(`/api/repair-orders/${order}/estimate-items/${estimate}/reserve`),warehouseActor).send({partStockId:stock});
  assert.equal(reserve.status,201,reserve.text);
  const dispatch=(quantity:number)=>auth(api.post(`/api/parts-internal-requests/${need}/deliveries`),warehouseActor).send({
    idempotencyKey:randomUUID(),items:[{requestItemId:needLine,reservationId:String(reserve.body.id),quantity}],
  });
  const deliveredItems=[];
  const deliveryIds:string[]=[];
  for(let index=0;index<2;index++){
    const deliveredQuantity=scenario.cancelOne&&index===1?1:2;
    const dispatched=await dispatch(deliveredQuantity);
    assert.equal(dispatched.status,201,dispatched.text);
    deliveryIds.push(String(dispatched.body.id));
    const [item]=await query<RowDataPacket[]>('SELECT id FROM sav_part_delivery_items WHERE delivery_id=?',[dispatched.body.id]);
    const received=await auth(api.post(`/api/parts-internal-deliveries/${dispatched.body.id}/receive`))
      .send({idempotencyKey:randomUUID(),items:[{deliveryItemId:String(item.id),quantityReceived:deliveredQuantity}]});
    assert.equal(received.status,201,received.text);
    deliveredItems.push(String(item.id));
  }
  const consume=(quantity:number)=>auth(api.patch(`/api/repair-orders/${order}/parts/reservations/${reserve.body.id}`)).send({status:'consumed',quantity});
  const beforeReturn=await consume(2);
  assert.equal(beforeReturn.status,200,beforeReturn.text);
  const declare=(deliveryItemId:string,conditionCode:string)=>auth(api.post(`/api/parts-internal-delivery-items/${deliveryItemId}/returns`))
    .send({idempotencyKey:randomUUID(),quantity:1,conditionCode});
  const returns=await Promise.all(scenario.cancelOne?[declare(deliveredItems[0],'GOOD')]:[declare(deliveredItems[0],'GOOD'),declare(deliveredItems[1],'DAMAGED')]);
  assert.deepEqual(returns.map(result=>result.status),scenario.cancelOne?[201]:[201,201],returns.map(result=>result.text).join('\n'));
  const excessive=await consume(1);
  assert.equal(excessive.status,409,excessive.text);
  const decide=(returnId:string,decision:string)=>auth(api.post(`/api/parts-internal-returns/${returnId}/receive`),warehouseActor).send({decision});
  if(!scenario.cancelOne){assert.equal((await decide(returns[1].body.id,'RESTOCKED')).status,409);assert.equal((await decide(returns[1].body.id,'QUARANTINED')).status,200)}
  assert.equal((await decide(returns[0].body.id,'RESTOCKED')).status,200);
  assert.equal((await decide(returns[0].body.id,'RESTOCKED')).body.duplicate,true);
  const valuedReturn=await partValuationReport(agency,part);const returnMovements=valuedReturn.movements.filter(row=>Number(row.quantity)>0);assert.equal(returnMovements.length,1);assert.equal(returnMovements[0]!.totalCost,50);
  const [remaining]=await query<RowDataPacket[]>('SELECT current_stock,reserved_stock FROM part_stocks WHERE id=?',[stock]);
  assert.deepEqual([Number(remaining.current_stock),Number(remaining.reserved_stock)],scenario.cancelOne?[8,1]:[7,0]);
  const [quantities]=await query<RowDataPacket[]>(
    'SELECT quantity_delivered,quantity_received,quantity_consumed,quantity_returned FROM sav_part_request_items WHERE id=?',[needLine]);
  assert.deepEqual(Object.values(quantities).map(Number),scenario.cancelOne?[3,3,2,1]:[4,4,2,2]);

  if(process.env.GED_STORAGE_DIR){
    const context='PARTS_INTERNAL_REQUEST';
    const stamp=initialStamp;
    await execute('INSERT IGNORE INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agency,actor.userId]);
    await execute('INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',[stamp,context,actor.userId]);
    await execute('INSERT IGNORE INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,actor.roleId,actor.userId]);
    await execute(`INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by)
      VALUES(?,?,?,'generated',TRUE,TRUE,?,?)`,[concession,agency,context,stamp,actor.userId]);
    const url=`/api/parts-internal-requests/${need}/pdf`;
    await execute('UPDATE user_signature_versions SET is_active=FALSE,revoked_at=NOW(),revoked_by=? WHERE user_id=? AND is_active=TRUE',[actor.userId,actor.userId]);
    await execute('UPDATE service_stamp_versions SET is_active=FALSE,revoked_at=NOW(),revoked_by=? WHERE stamp_id=? AND is_active=TRUE',[actor.userId,stamp]);
    assert.equal((await auth(api.get(url))).status,409);
    const saveMark=async(name:string,channel:number)=>{
      const png=new PNG({width:96,height:48});
      for(let y=10;y<38;y++)for(let x=12;x<84;x++){
        const offset=(y*png.width+x)*4;
        png.data[offset+channel]=175;
        png.data[offset+3]=255;
      }
      const buffer=PNG.sync.write(png),stored=await storeDocument({originalName:name,mimeType:'image/png',buffer},agency);
      return [`ged:${stored.storageKey}`,buffer.length,documentHash(buffer)];
    };
    const signature=await saveMark('signature-fictive.png',2),stampImage=await saveMark('cachet-fictif.png',0);
    await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,2,?,'image/png',?,?,?)",[actor.userId,...signature,actor.userId]);
    assert.equal((await auth(api.get(url))).status,409);
    await execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,2,?,'image/png',?,?,?)",[stamp,...stampImage,actor.userId]);
    await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,warehouseActor.roleId,actor.userId]);
    const warehouseSignature=await saveMark('signature-magasin-fictive.png',1);
    await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[warehouseActor.userId,...warehouseSignature,actor.userId]);
    const downloadPdf=(path:string)=>auth(api.get(path)).buffer(true).parse((stream,done)=>{
      const chunks:Buffer[]=[];
      stream.on('data',(chunk:Buffer)=>chunks.push(chunk));
      stream.on('end',()=>done(null,Buffer.concat(chunks)));
      stream.on('error',done);
    });
    const pdf=await downloadPdf(url);
    assert.equal(pdf.status,200,pdf.body.toString());
    assert.match(pdf.body.toString('latin1'),/\/BM \/Multiply/);
    assert.ok((pdf.body.toString('latin1').match(/\/Subtype \/Image/g)??[]).length>=2);
    if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'demande-interne-marques.pdf'),pdf.body);
    const neighboringAgency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',
      [concession,`VOIS-${suffix}`,'Agence voisine fictive']);
    const neighboringActor=await createMysqlActor({label:'Magasin agence voisine',agencyId:neighboringAgency,
      permissions:[{code:'parts.internal_request.view',scope:'AGENCY'}]});
    const documents=[
      {type:'PARTS_INTERNAL_DELIVERY',path:`/api/parts-internal-deliveries/${deliveryIds[0]}/pdf`,file:'livraison-interne-sav-marques.pdf'},
      {type:'PARTS_INTERNAL_RETURN',path:`/api/parts-internal-returns/${returns[scenario.cancelOne?0:1].body.id}/pdf`,file:'retour-interne-sav-marques.pdf'},
    ];
    for(const doc of documents){
      await execute('INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',[stamp,doc.type,actor.userId]);
      await execute(`INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by)
        VALUES(?,?,?,'generated',TRUE,TRUE,?,?)`,[concession,agency,doc.type,stamp,actor.userId]);
      const denied=await auth(api.get(doc.path),accountingActor);
      assert.equal(denied.status,403,denied.text);
      const outOfAgency=await auth(api.get(doc.path),neighboringActor);
      assert.equal(outOfAgency.status,404,outOfAgency.text);
      const viewedByIssuer=await auth(api.get(doc.path),warehouseActor);
      assert.equal(viewedByIssuer.status,200,viewedByIssuer.text);
      const marked=await downloadPdf(doc.path);
      assert.equal(marked.status,200,marked.body.toString());
      assert.ok((viewedByIssuer.body.toString('latin1').match(/\/Subtype \/Image/g)??[]).length>=2);
      assert.match(marked.body.toString('latin1'),/\/BM \/Multiply/);
      assert.ok((marked.body.toString('latin1').match(/\/Subtype \/Image/g)??[]).length>=2);
      if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,doc.file),marked.body);
    }
    const diagnosticContext='WORKSHOP_DIAGNOSTIC_RECORD';
    await execute('INSERT IGNORE INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',[stamp,diagnosticContext,actor.userId]);
    await execute(`INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by)
      VALUES(?,?,?,'generated',TRUE,TRUE,?,?) ON DUPLICATE KEY UPDATE default_stamp_id=VALUES(default_stamp_id),is_active=TRUE`,[concession,agency,diagnosticContext,stamp,actor.userId]);
    const diagnosticUrl=`/api/repair-orders/${order}/diagnostic-pdf`;
    await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp]);
    assert.equal((await auth(api.get(diagnosticUrl))).status,409);
    await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp]);
    const diagnostic=await downloadPdf(diagnosticUrl);
    assert.equal(diagnostic.status,200,diagnostic.body.toString());
    assert.match(diagnostic.body.toString('latin1'),/\/BM \/Multiply/);
    if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'diagnostic-atelier-marques.pdf'),diagnostic.body);
    await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'REPAIR_ORDER',?)",[stamp,actor.userId]);
    await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'REPAIR_ORDER','generated',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
    const orderDocument=await downloadPdf(`/api/repair-orders/${order}/pdf`);
    assert.equal(orderDocument.status,200,orderDocument.text);
    assert.match(orderDocument.body.toString('latin1'),/\/BM \/Multiply/);
    if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'ordre-reparation-marques.pdf'),orderDocument.body);

    await execute("INSERT IGNORE INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_ESTIMATE',?)",[stamp,actor.userId]);
    await execute(`INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by)
      VALUES(?,?,'WORKSHOP_ESTIMATE','issued',TRUE,TRUE,?,?) ON DUPLICATE KEY UPDATE default_stamp_id=VALUES(default_stamp_id)`,[concession,agency,stamp,actor.userId]);
    const draft=await insert(`INSERT INTO service_diagnostics(diagnostic_number,customer_id,vehicle_id,agency_id,advisor_id,mileage_in,complaint,
      vat_rate_snapshot,created_by,status,active_step) VALUES(?,?,?,?,?,1000,'Chiffrage fictif de recette',18,?,'FINALIZED','D05')`,
      [`DIA-RS-${suffix}`,customer,vehicle,agency,actor.userId,actor.userId]);
    await execute(`INSERT INTO service_diagnostic_items(diagnostic_id,item_type,part_id,description,quantity,unit_price,tax_rate,line_total)
      VALUES(?,'part',?,'Pièce atelier fictive',4,100,18,400)`,[draft,part]);
    const issue=()=>auth(api.post(`/api/service-diagnostics/${draft}/issue`)).send({taxMode:'TAXABLE'});
    await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp]);
    const blocked=await issue();
    assert.equal(blocked.status,409,blocked.text);
    assert.match(blocked.body.message,/cachet par défaut désactivé/);
    const [stillDraft]=await query<RowDataPacket[]>('SELECT status,quotation_number FROM service_diagnostics WHERE id=?',[draft]);
    assert.deepEqual([stillDraft.status,stillDraft.quotation_number],['FINALIZED',null]);
    await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp]);
    businessArchiveTestHooks.beforeBusinessPdfRender=async title=>{
      if(title==='Devis SAV')throw new Error('Indisponibilité temporaire de la génération PDF');
    };
    try{
      const interrupted=await issue();
      assert.equal(interrupted.status,503,interrupted.text);
      const pending=await auth(api.get(`/api/service-diagnostics/${draft}/document`));
      assert.equal(pending.status,503,pending.text);
    }finally{
      delete businessArchiveTestHooks.beforeBusinessPdfRender;
    }
    const [issuedBeforeRetry]=await query<RowDataPacket[]>('SELECT quotation_number FROM service_diagnostics WHERE id=?',[draft]);
    const issued=await issue();
    assert.equal(issued.status,200,issued.text);
    assert.ok(issued.body.quotationNumber);
    assert.equal(issued.body.quotationNumber,issuedBeforeRetry.quotation_number);
    const sourceKey=`service-diagnostic:${draft}:quote-issued:v1`;
    const [quoteArchive]=await query<RowDataPacket[]>(`SELECT d.file_url,d.file_hash,s.signature_version_id,s.stamp_version_id FROM documents d
      JOIN document_mark_snapshots s ON s.document_id=d.id WHERE d.source_key=?`,[sourceKey]);
    assert.ok(quoteArchive.signature_version_id&&quoteArchive.stamp_version_id);
    await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp]);
    const replay=await issue();
    assert.equal(replay.status,200,replay.text);
    assert.equal(replay.body.quotationNumber,issued.body.quotationNumber);
    const quote=await downloadPdf(`/api/service-diagnostics/${draft}/document`);
    assert.equal(quote.status,200,quote.body.toString());
    assert.deepEqual(quote.body,await readDocumentFile(quoteArchive.file_url,quoteArchive.file_hash));
    assert.match(quote.body.toString('latin1'),/\/BM \/Multiply/);
    await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp]);
    if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'devis-sav-marques.pdf'),quote.body);
  }

  const stop=await auth(api.patch(`${orderPath}/sessions/${session.id}/stop`)).send({});
  assert.equal(stop.status,200,stop.text);
  const [timeEntry]=await query<RowDataPacket[]>(
    'SELECT COUNT(*) total FROM time_entries WHERE repair_order_id=? AND work_session_id=?',[order,session.id]);
  assert.equal(Number(timeEntry.total),1);
  await post(`${orderPath}/workflow/tasks/${task.id}/complete`,{actualHours:scenario.actualHours},200);
  const [slot]=await query<RowDataPacket[]>('SELECT status,bay_id FROM schedules WHERE id=?',[schedule.id]);
  assert.deepEqual([slot.status,String(slot.bay_id)],['completed',String(bay.id)]);
  await post(`${orderPath}/workflow/complete-work`,{notes:'Remplacement du filtre terminé'},200);
  if(scenario.cancelOne){
    await post(`${orderPath}/workflow/reconcile`,{},409);
    const cancelPath=`${orderPath}/workflow/part-needs/${needLine}/cancel`,requestKey=randomUUID(),body={quantity:1,reason:'Besoin devenu inutile après diagnostic',requestKey};
    const forbidden=await auth(api.post(cancelPath),warehouseActor).send(body);
    assert.equal(forbidden.status,403,forbidden.text);
    await post(cancelPath,body,409);
    const release=await auth(api.patch(`${orderPath}/parts/reservations/${reserve.body.id}`)).send({status:'released'});
    assert.equal(release.status,200,release.text);
    await post(cancelPath,body,200);
    await post(cancelPath,body,200);
    await post(cancelPath,{...body,reason:'Motif modifié'},409);
    const [cancelled]=await query<RowDataPacket[]>('SELECT quantity_cancelled FROM sav_part_request_items WHERE id=?',[needLine]);
    assert.equal(Number(cancelled.quantity_cancelled),1);
    const [trace]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM sav_part_need_cancellations WHERE request_item_id=?',[needLine]);
    assert.equal(Number(trace.total),1);
    await assert.rejects(()=>execute('UPDATE sav_part_request_items SET quantity_cancelled=quantity_requested WHERE id=?',[needLine]));
  }
  await post(`${orderPath}/workflow/reconcile`,{notes:'Deux pièces utilisées et deux retournées'},200);
  const quality=()=>auth(api.post(`/api/repair-orders/${order}/quality-control`)).send({
    result:'passed',plannedWorkCompleted:true,defectCorrected:true,noLeaks:true,levelsChecked:true,cleanlinessChecked:true,
  });
  if(process.env.GED_STORAGE_DIR){
    const [stamp]=await query<RowDataPacket[]>('SELECT id FROM service_stamps WHERE agency_id=?',[agency]);
    await execute("INSERT IGNORE INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_QUALITY_CONTROL',?)",[stamp.id,actor.userId]);
    await execute(`INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by)
      VALUES(?,?,'WORKSHOP_QUALITY_CONTROL','confirmed',TRUE,TRUE,?,?) ON DUPLICATE KEY UPDATE default_stamp_id=VALUES(default_stamp_id),is_active=TRUE`,[concession,agency,stamp.id,actor.userId]);
    await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp.id]);
    assert.equal((await quality()).status,409);
    const [unchanged]=await query<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=?',[order]);
    assert.equal(unchanged.status,'quality_control');
    await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp.id]);
  }
  if(process.env.GED_STORAGE_DIR){
    const [stamp]=await query<RowDataPacket[]>('SELECT id FROM service_stamps WHERE agency_id=?',[agency]);
    for(const [documentType,status] of [['PAYMENT_RECEIPT','confirmed']]){
      await execute('INSERT IGNORE INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',
        [stamp.id,documentType,actor.userId]);
      await execute(`INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,
        signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,?,?,TRUE,TRUE,?,?) ON DUPLICATE KEY UPDATE default_stamp_id=VALUES(default_stamp_id),is_active=TRUE`,
        [concession,agency,documentType,status,stamp.id,actor.userId]);
    }
  }
  const validated=await quality();
  assert.equal(validated.status,201,validated.text);
  const [officialArchive]=await query<RowDataPacket[]>(`SELECT d.file_url,d.file_hash,s.signature_version_id,s.stamp_version_id FROM documents d JOIN document_mark_snapshots s ON s.document_id=d.id WHERE d.source_key LIKE ?`,[`repair-order:${order}:official-summary:quality-control:%:v1`]);
  assert.ok(officialArchive?.signature_version_id&&officialArchive.stamp_version_id,'La fiche OR doit conserver signature et cachet officiels');
  const officialPdf=await readDocumentFile(officialArchive.file_url,officialArchive.file_hash);
  assert.equal(officialPdf.subarray(0,5).toString(),'%PDF-');
  const officialView=await auth(api.get(`${orderPath}/official-summary/pdf`));
  assert.equal(officialView.status,200,officialView.text);
  assert.deepEqual(officialView.body,officialPdf);
  const officialText=spawnSync('pdftotext',['-','-'],{input:officialPdf,encoding:'utf8'});
  assert.equal(officialText.status,0,officialText.stderr);
  for(const label of ['ÉQUIPE TECHNIQUE','DURÉES PRÉVUES ET RÉELLES','RAPPROCHEMENT DES PIÈCES','CONTRÔLE QUALITÉ','VALIDATION OFFICIELLE'])assert.ok(officialText.stdout.includes(label),label);
  if(scenario.actualHours>2)assert.match(officialText.stdout,/réelle 3 h/);
  if(scenario.cancelOne)assert.match(officialText.stdout,/Besoin devenu inutile après diagnostic/);
  const officialPages=spawnSync('pdfinfo',['-'],{input:officialPdf,encoding:'utf8'});
  assert.equal(officialPages.status,0,officialPages.stderr);
  assert.match(officialPages.stdout,/Pages:\s+[1-9]\d*/);
  const [officialCount]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM documents WHERE source_key LIKE ?',[`repair-order:${order}:official-summary:quality-control:%:v1`]);
  assert.equal(Number(officialCount.total),1);
  if(process.env.GED_STORAGE_DIR){
    const [archive]=await query<RowDataPacket[]>(`SELECT d.file_url,d.file_hash,s.signature_version_id,s.stamp_id FROM documents d
      JOIN document_mark_snapshots s ON s.document_id=d.id WHERE d.source_key LIKE ?`,[`repair-order:${order}:quality-control:%:v1`]);
    assert.ok(archive.signature_version_id&&archive.stamp_id);
    const pdf=await readDocumentFile(archive.file_url,archive.file_hash);
    assert.match(pdf.toString('latin1'),/\/BM \/Multiply/);
    const reread=await auth(api.get(`/api/repair-orders/${order}/quality-control-pdf`));
    assert.equal(reread.status,200);
    assert.deepEqual(reread.body,pdf);
    if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'controle-qualite-marques.pdf'),pdf);
  }
  const issued=await query<RowDataPacket[]>(
    "SELECT id,invoice_type,total FROM invoices WHERE repair_order_id=? AND status<>'cancelled'",[order]);
  assert.equal(issued.length,1);
  assert.equal(issued[0].invoice_type,'workshop');
  const finalTotal=scenario.invoiceTotal;
  assert.equal(Number(issued[0].total),finalTotal);
  const [laborLine]=await query<RowDataPacket[]>(`SELECT ii.quantity,ii.unit_price
    FROM invoice_items ii JOIN repair_order_items item ON item.id=ii.repair_order_item_id
    WHERE ii.invoice_id=? AND item.item_type='labor'`,[issued[0].id]);
  assert.deepEqual([Number(laborLine.quantity),Number(laborLine.unit_price)],[Math.min(scenario.actualHours,2),100]);
  const [worked]=await query<RowDataPacket[]>('SELECT actual_hours FROM interventions WHERE id=?',[task.id]);
  assert.equal(Number(worked.actual_hours),scenario.actualHours);
  const [unchangedQuote]=await query<RowDataPacket[]>('SELECT quotation_number,total FROM service_diagnostics WHERE id=?',[diagnosticId]);
  assert.deepEqual([unchangedQuote.quotation_number,Number(unchangedQuote.total)],[estimateIssued.quotationNumber,scenario.quoteTotal]);
  await post(`${orderPath}/workflow/finalize`,{notes:'Récapitulatif vérifié'},200);
  const [invoiceLine]=await query<RowDataPacket[]>('SELECT quantity,unit_price FROM invoice_items WHERE invoice_id=? AND part_id=?',[issued[0].id,part]);
  assert.deepEqual([Number(invoiceLine.quantity),Number(invoiceLine.unit_price)],[2,100]);
  const [sold]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_sales WHERE agency_id=?',[agency]);
  assert.equal(Number(sold.total),0);
  const centralAccount=await insert(`INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by)
    VALUES(?,?,'AGENCY',?,?,?, 'XAF',?)`,[concession,agency,`T${suffix}`,`Compte ${scenario.paymentLabel} fictif`,scenario.accountType,actor.userId]);
  const [activeMethod]=await query<RowDataPacket[]>('SELECT id,name FROM payment_methods WHERE code=? AND is_active=TRUE',
    [scenario.accountType==='CASH'?'CASH':'BANK_TRANSFER']);
  assert.ok(activeMethod,'moyen de paiement standard actif requis');
  const method=String(activeMethod.id);
  await execute('INSERT INTO treasury_flow_configurations(concession_id,is_ready,activated_at,activated_by) VALUES(?,TRUE,NOW(),?)',
    [concession,actor.userId]);
  await execute(`INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,created_by,updated_by)
    VALUES(?,?,?,?,?,?)`,[concession,agency,method,centralAccount,actor.userId,actor.userId]);
  const cashBox=await auth(api.post('/api/operational-finance/SAV/cash-boxes')).send({
    name:`Caisse SAV ${scenario.paymentLabel} ${suffix}`,description:'Qualification multicaisse',paymentMethodIds:[method],isActive:true,
  });
  assert.equal(cashBox.status,201,cashBox.text);
  const sourceAccount=String(cashBox.body.treasuryAccountId);
  const collect=(amount:number)=>auth(api.post(`/api/sav/invoices/${issued[0].id}/payments`))
    .send({paymentMethodId:method,treasuryAccountId:sourceAccount,amount,reference:scenario.accountType==='BANK'?`VIR-${randomUUID()}`:undefined,idempotencyKey:randomUUID()});
  const requestTransfer=(amount:number)=>auth(api.post('/api/sav/transit')).send({
    agencyId:agency,paymentMethodId:method,sourceAccountId:sourceAccount,destinationAccountId:centralAccount,amount,idempotencyKey:randomUUID(),
  });
  const prepayment=await collect(100);
  assert.equal(prepayment.status,201,prepayment.text);
  const pending=await requestTransfer(100);
  assert.equal(pending.status,201,pending.text);
  const cancelPayment=()=>auth(api.post(`/api/payments/${prepayment.body.id}/cancel`)).send({
    reason:'Annulation de recette SAV',idempotencyKey:randomUUID(),
  });
  const protectedPayment=await cancelPayment();
  assert.equal(protectedPayment.status,409,protectedPayment.text);
  const returned=await auth(api.post(`/api/sav/transit/${pending.body.id}/cancel`),accountingActor).send({reason:'Fonds restitués'});
  assert.equal(returned.status,200,returned.text);
  const cancelled=await cancelPayment();
  assert.equal(cancelled.status,201,cancelled.text);
  const stale=await auth(api.post(`/api/sav/transit/${pending.body.id}/decision`),accountingActor).send({decision:'CONFIRME'});
  assert.equal(stale.status,409,stale.text);
  assert.equal((await requestTransfer(1)).status,409);

  const payment=await collect(finalTotal);
  assert.equal(payment.status,201,payment.text);
  assert.equal(payment.body.balanceDue,0);
  const sav=await auth(api.get('/api/operational-finance/SAV/cash-boxes'));
  assert.equal(sav.status,200,sav.text);
  assert.equal(Number(sav.body.find((box:{id:string})=>box.id===cashBox.body.id)?.balance),finalTotal);
  const parts=await auth(api.get('/api/parts/transit'));
  assert.equal(parts.status,200,parts.text);
  assert.deepEqual(parts.body.balances,[]);
  const transfer=await requestTransfer(finalTotal);
  assert.equal(transfer.status,201,transfer.text);
  const confirmed=await auth(api.post(`/api/sav/transit/${transfer.body.id}/decision`)).send({decision:'CONFIRME'});
  assert.equal(confirmed.status,200,confirmed.text);
  const reconciled=await auth(api.get('/api/operational-finance/SAV/cash-boxes'));
  assert.equal(reconciled.status,200,reconciled.text);
  assert.equal(Number(reconciled.body.find((box:{id:string})=>box.id===cashBox.body.id)?.balance),0);
  const sourceMovements=await query<RowDataPacket[]>('SELECT direction,amount FROM treasury_movements WHERE account_id=? ORDER BY id',[sourceAccount]);
  assert.deepEqual(sourceMovements.map(row=>[row.direction,Number(row.amount)]),[['IN',100],['OUT',100],['IN',100],['OUT',100],['IN',finalTotal],['OUT',finalTotal]]);
  const centralMovements=await query<RowDataPacket[]>('SELECT direction,amount FROM treasury_movements WHERE account_id=? ORDER BY id',[centralAccount]);
  assert.deepEqual(centralMovements.map(row=>[row.direction,Number(row.amount)]),[['IN',finalTotal]]);
  const handover=()=>auth(api.post(`/api/repair-orders/${order}/handover`)).send({customerName:'Client Fictif',mileageOut:1250});
  if(process.env.GED_STORAGE_DIR){
    const [stamp]=await query<RowDataPacket[]>('SELECT id FROM service_stamps WHERE agency_id=?',[agency]);
    await execute("INSERT IGNORE INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_HANDOVER',?)",[stamp.id,actor.userId]);
    await execute(`INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by)
      VALUES(?,?,'WORKSHOP_HANDOVER','closed',TRUE,TRUE,?,?) ON DUPLICATE KEY UPDATE default_stamp_id=VALUES(default_stamp_id),is_active=TRUE`,[concession,agency,stamp.id,actor.userId]);
    await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp.id]);
    assert.equal((await handover()).status,409);
    const [unclosed]=await query<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=?',[order]);
    assert.equal(unclosed.status,'invoiced');
    await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp.id]);
  }
  const closed=await handover();
  assert.equal(closed.status,201,closed.text);
  assert.equal((await handover()).status,200);
  const [handoverRow]=await query<RowDataPacket[]>('SELECT COUNT(*) total,MAX(mileage_out) mileage FROM repair_order_handovers WHERE repair_order_id=?',[order]);
  assert.deepEqual([Number(handoverRow.total),Number(handoverRow.mileage)],[1,1250]);
  const [orderRow]=await query<RowDataPacket[]>('SELECT status FROM repair_orders WHERE id=?',[order]);
  assert.equal(orderRow.status,'closed');
  if(process.env.GED_STORAGE_DIR){
    const [archive]=await query<RowDataPacket[]>(`SELECT d.file_url,d.file_hash,s.signature_version_id,s.stamp_id FROM documents d
      JOIN document_mark_snapshots s ON s.document_id=d.id WHERE d.source_key LIKE ?`,[`repair-order:${order}:handover:%:v1`]);
    assert.ok(archive.signature_version_id&&archive.stamp_id);
    const pdf=await readDocumentFile(archive.file_url,archive.file_hash);
    assert.match(pdf.toString('latin1'),/\/BM \/Multiply/);
    const reread=await auth(api.get(`/api/repair-orders/${order}/handover-pdf`));
    assert.equal(reread.status,200);
    assert.deepEqual(reread.body,pdf);
    if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,'restitution-atelier-marques.pdf'),pdf);
  }
  const reporting=await auth(api.get('/api/sav/reporting'));
  assert.equal(reporting.status,200,reporting.text);
  assert.equal(Number(reporting.body.activity.closed_orders),1);
  assert.equal(Number(reporting.body.commercial.quote_amount),scenario.quoteTotal);
  assert.deepEqual(
    ['billed','collected','receivables'].map(key=>Number(reporting.body.billing[key])),
    [finalTotal,finalTotal,0],
  );
  assert.deepEqual(reporting.body.paymentMethods,[{method:String(activeMethod.name),amount:finalTotal}]);
  const confirmedJournal=await auth(api.get('/api/sav/journal')).query({type:'TRANSFERT_CONFIRME'});
  assert.equal(confirmedJournal.status,200,confirmedJournal.text);
  assert.equal(confirmedJournal.body.total,1);
  assert.equal(confirmedJournal.body.items[0].amount,finalTotal);
  const quoteAfterHandover=await auth(api.get(`${diagnosticPath}/document`));
  assert.equal(quoteAfterHandover.status,200);
  assert.equal(documentHash(quoteAfterHandover.body),quoteOnIssue.file_hash);
  if(process.env.GED_STORAGE_DIR){
    const suffixe= scenario.taxable ? '-tva' : '';
    const partsCashBox=await auth(api.post('/api/operational-finance/PARTS/cash-boxes')).send({
      name:`Caisse Magasin ${scenario.paymentLabel} ${suffix}`,description:'Qualification multicaisse',paymentMethodIds:[method],isActive:true,
    });
    assert.equal(partsCashBox.status,201,partsCashBox.text);
    const saleInput={
      customerId:customer,taxMode:'EXEMPT',idempotencyKey:randomUUID(),
      items:[{partId:part,partStockId:stock,quantity:1}],
    };
    const [stamp]=await query<RowDataPacket[]>('SELECT id FROM service_stamps WHERE agency_id=?',[agency]);
    const [beforeSale]=await query<RowDataPacket[]>('SELECT reserved_stock FROM part_stocks WHERE id=?',[stock]);
    await execute('UPDATE service_stamps SET is_active=FALSE WHERE id=?',[stamp.id]);
    await post('/api/part-sales',saleInput,409);
    const [blockedSale]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM part_sales WHERE agency_id=?',[agency]);
    const [blockedStock]=await query<RowDataPacket[]>('SELECT reserved_stock FROM part_stocks WHERE id=?',[stock]);
    assert.deepEqual([Number(blockedSale.total),blockedStock.reserved_stock],[0,beforeSale.reserved_stock]);
    await execute('UPDATE service_stamps SET is_active=TRUE WHERE id=?',[stamp.id]);
    businessArchiveTestHooks.beforeBusinessPdfRender=async title=>{
      if(title==='Facture client')throw new Error('Rendu de facture temporairement indisponible');
    };
    try{
      await post('/api/part-sales',saleInput,503);
    }finally{
      delete businessArchiveTestHooks.beforeBusinessPdfRender;
    }
    const [createdSale]=await query<RowDataPacket[]>('SELECT invoice_id FROM part_sales WHERE agency_id=?',[agency]);
    const sale=await post('/api/part-sales',saleInput,200);
    assert.equal(sale.invoiceId,String(createdSale.invoice_id));
    const [afterReplay]=await query<RowDataPacket[]>('SELECT reserved_stock FROM part_stocks WHERE id=?',[stock]);
    assert.equal(Number(afterReplay.reserved_stock),Number(beforeSale.reserved_stock)+1);
    const partsPayment=await post(`/api/parts/invoices/${sale.invoiceId}/payments`,{
      paymentMethodId:method,treasuryAccountId:String(partsCashBox.body.treasuryAccountId),amount:100,
      reference:scenario.accountType==='BANK'?`VIR-MAG-${randomUUID()}`:undefined,idempotencyKey:randomUUID(),
    },201);
    const partsAfter=await auth(api.get('/api/operational-finance/PARTS/cash-boxes'));
    assert.equal(partsAfter.status,200,partsAfter.text);
    assert.equal(Number(partsAfter.body.find((box:{id:string})=>box.id===partsCashBox.body.id)?.balance),100);
    const savAfter=await auth(api.get('/api/operational-finance/SAV/cash-boxes'));
    assert.equal(savAfter.status,200,savAfter.text);
    assert.equal(Number(savAfter.body.find((box:{id:string})=>box.id===cashBox.body.id)?.balance),0);
    const documentReader=await createMysqlActor({
      label:'Lecteur des documents émis',agencyId:agency,
      permissions:['billing.invoice.view','billing.payment.view'].map(code=>({code,scope:'AGENCY' as const})),
    });
    const financialDocuments=[
      {key:`invoice:${issued[0].id}:issued:v2`,file:`facture-chaine-sav${suffixe}.pdf`,path:`/api/invoices/${issued[0].id}/pdf`},
      {key:`payment:${payment.body.id}:confirmed:v1`,file:`recu-chaine-sav${suffixe}.pdf`,path:`/api/payments/${payment.body.id}/receipt`},
      {key:`invoice:${sale.invoiceId}:issued:v2`,file:`facture-vente-magasin${suffixe}.pdf`,path:`/api/invoices/${sale.invoiceId}/pdf`},
      {key:`payment:${partsPayment.id}:confirmed:v1`,file:`recu-vente-magasin${suffixe}.pdf`,path:`/api/payments/${partsPayment.id}/receipt`},
    ];
    for(const {key,file,path} of financialDocuments){
      const [archive]=await query<RowDataPacket[]>(`SELECT d.file_url,d.file_hash,s.signer_user_id,s.signature_version_id,s.stamp_version_id
        FROM documents d JOIN document_mark_snapshots s ON s.document_id=d.id WHERE d.source_key=?`,[key]);
      assert.ok(archive?.signature_version_id&&archive.stamp_version_id,key);
      const pdf=await readDocumentFile(archive.file_url,archive.file_hash);
      assert.match(pdf.toString('latin1'),/\/BM \/Multiply/);
      assert.ok((pdf.toString('latin1').match(/\/Subtype \/Image/g)??[]).length>=2);
      assert.equal(String(archive.signer_user_id),actor.userId);
      const allowed=await auth(api.get(path),documentReader);
      assert.equal(allowed.status,200,allowed.text);
      assert.deepEqual(allowed.body,pdf);
      const denied=await auth(api.get(path),warehouseActor);
      assert.equal(denied.status,403,denied.text);
      if(process.env.MAG_COR_PROOF_DIR)await writeFile(join(process.env.MAG_COR_PROOF_DIR,file),pdf);
    }
    const savReader=await createMysqlActor({label:'Lecteur facturation SAV',agencyId:agency,permissions:[{code:'service.billing.view',scope:'AGENCY'}]});
    const list=await auth(api.get('/api/sav/invoices').query({page:1,pageSize:10}),savReader);
    assert.equal(list.status,200,list.text);
    assert.ok(list.body.items.some((item:{id:string})=>item.id===String(issued[0].id)));
    assert.equal((await auth(api.get(`/api/invoices/${issued[0].id}/pdf`),savReader)).status,403);
    assert.equal((await auth(api.get(`/api/sav/invoices/${issued[0].id}/pdf`),warehouseActor)).status,403);
    const [beforePdf]=await query<RowDataPacket[]>('SELECT COUNT(*) documents FROM documents WHERE source_key=?',[`invoice:${issued[0].id}:issued:v2`]);
    const [invoiceBefore]=await query<RowDataPacket[]>('SELECT status,total,amount_paid,balance_due FROM invoices WHERE id=?',[issued[0].id]);
    const savPdf=await auth(api.get(`/api/sav/invoices/${issued[0].id}/pdf`),savReader).buffer(true).parse((stream,done)=>{const chunks:Buffer[]=[];stream.on('data',(chunk:Buffer)=>chunks.push(chunk));stream.on('end',()=>done(null,Buffer.concat(chunks)));stream.on('error',done)});
    assert.equal(savPdf.status,200,savPdf.text);
    assert.match(String(savPdf.headers['content-disposition']),/inline; filename="facture-sav-/);
    const [issuedArchive]=await query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`invoice:${issued[0].id}:issued:v2`]);
    assert.deepEqual(savPdf.body,await readDocumentFile(issuedArchive.file_url,issuedArchive.file_hash));
    const [afterPdf]=await query<RowDataPacket[]>('SELECT COUNT(*) documents FROM documents WHERE source_key=?',[`invoice:${issued[0].id}:issued:v2`]);
    const [invoiceAfter]=await query<RowDataPacket[]>('SELECT status,total,amount_paid,balance_due FROM invoices WHERE id=?',[issued[0].id]);
    assert.equal(Number(afterPdf.documents),Number(beforePdf.documents));
    assert.deepEqual(invoiceAfter,invoiceBefore);
    const partsDenied=await auth(api.get(`/api/sav/invoices/${sale.invoiceId}/pdf`),savReader);
    assert.equal(partsDenied.status,404);
    const foreignAgency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`RF${suffix}`,'Agence étrangère fictive']);
    const foreignReader=await createMysqlActor({label:'Lecteur SAV autre agence',agencyId:foreignAgency,permissions:[{code:'service.billing.view',scope:'AGENCY'}]});
    assert.equal((await auth(api.get(`/api/sav/invoices/${issued[0].id}/pdf`),foreignReader)).status,404);
    assert.equal((await auth(api.get('/api/sav/invoices').query({page:1,pageSize:10}),foreignReader)).body.total,0);
  }
  const [requestReference]=await query<RowDataPacket[]>('SELECT request_number FROM sav_part_requests WHERE id=?',[need]);
  const [invoiceReference]=await query<RowDataPacket[]>('SELECT invoice_number FROM invoices WHERE id=?',[issued[0].id]);
  console.info('Parcours atelier rapproché',{
    diagnostic:reception.diagnosticNumber,
    devis:estimateIssued.quotationNumber,
    ordre:orderReference.order_number,
    demande:requestReference.request_number,
    facture:invoiceReference.invoice_number,
    montant:finalTotal,
    transfert:transfer.body.id,
  });
});
