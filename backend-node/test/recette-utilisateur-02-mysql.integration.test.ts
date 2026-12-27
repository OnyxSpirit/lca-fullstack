import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,before,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';
import {documentHash,storeDocument} from '../src/modules/documents/document-storage.js';
import {createServer} from 'node:https';
import type {AddressInfo} from 'node:net';
import WebSocket from 'ws';
import {createRealtimeServer} from '../src/realtime/socket.js';
import request from 'supertest';
import type {RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {execute,pool,query} from '../src/config/database.js';
import {assignMysqlAgencyRole,createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.LCA_REC02_MYSQL_TEST==='1';
const suffix=randomUUID().slice(0,8);
const codes=['showroom.view','showroom.visitor.create','showroom.visitor.update','showroom.status.update',
 'crm.test_drive.create','crm.prospect.update','proformas.view','proformas.cancel','vehicles.view','customers.view','proformas.create','proformas.issue',
 'proformas.export','document.signature.apply','stamp.use'];
const insert=async(sql:string,params:unknown[])=>String((await execute(sql,params)).insertId);
let agency:string,otherAgency:string,concession:string;
let advisor:Awaited<ReturnType<typeof createMysqlActor>>;
let ownAdvisor:typeof advisor;
let otherAdvisor:typeof advisor;
let http:ReturnType<typeof request>;
let realtime:ReturnType<typeof createRealtimeServer>;
const sockets:Array<{socket:WebSocket;events:Array<[string,unknown]>}>=[];
const auth=(call:request.Test,actor=advisor)=>call.set('Authorization',`Bearer ${actor.accessToken}`);
const expectStatus=(response:request.Response,status:number)=>assert.equal(response.status,status,response.text);

before(async()=>{
 if(!enabled)return;
 assert.match(process.env.DB_NAME??'',/^lca_rec02_/);
 const [schema]=await query<RowDataPacket[]>('SELECT DATABASE() schema_name, VERSION() version, (SELECT MAX(version) FROM schema_migrations) migration');
 assert.equal(schema.schema_name,process.env.DB_NAME);
 assert.match(schema.version,/^8\.4\./);
 assert.equal(Number(schema.migration),Number(process.env.LCA_REC02_EXPECTED_SCHEMA_VERSION??144));
 concession=await insert('INSERT INTO concessions(name,code) VALUES(?,?)',['Concession fictive REC02',`R2${suffix}`]);
 agency=await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,'Agence fictive A',`R2A${suffix}`]);
 otherAgency=await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,'Agence fictive B',`R2B${suffix}`]);
 advisor=await createMysqlActor({label:'REC02 conseiller',agencyId:agency,permissions:codes.map(code=>({code,scope:'AGENCY'}))});
 ownAdvisor=await createMysqlActor({label:'REC02 droits propres',agencyId:agency,permissions:codes.map(code=>({code,scope:'OWN'}))});
 otherAdvisor=await createMysqlActor({label:'REC02 autre agence',agencyId:otherAgency,permissions:codes.map(code=>({code,scope:'AGENCY'}))});
 const app=createApp();
 http=request(app);
 const certificate=readFileSync(process.env.LCA_REC02_TLS_CERT!);
 const server=createServer({cert:certificate,key:readFileSync(process.env.LCA_REC02_TLS_KEY!)},app);
 realtime=createRealtimeServer(server);
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const port=(server.address() as AddressInfo).port;
 for(const actor of [advisor,ownAdvisor,otherAdvisor]){
  const socket=new WebSocket(`wss://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`,{ca:certificate,rejectUnauthorized:true});
  const events:Array<[string,unknown]>=[];
  sockets.push({socket,events});
  await new Promise<void>((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(new Error('Connexion WSS non confirmée')),5000);
   socket.once('error',reject);
   socket.on('message',raw=>{
    const message=raw.toString();
    if(message.startsWith('0'))socket.send(`40/realtime,${JSON.stringify({token:actor.accessToken})}`);
    else if(message==='2')socket.send('3');
    else if(message.startsWith('40/realtime,')){
     socket.send('42/realtime,1["agency:refresh",{}]');
    }else if(message.startsWith('43/realtime,1')){
     clearTimeout(timeout);resolve();
    }else if(message.startsWith('42/realtime,'))events.push(JSON.parse(message.slice('42/realtime,'.length)));
   });
  });
 }
});
after(async()=>{
 if(enabled){
  for(const {socket} of sockets)socket.close();
  if(realtime)await realtime.io.close();
  await pool.end();
 }
});
async function expectAgencyEvent(event:string){
 const deadline=Date.now()+5000;
 while(Date.now()<deadline&&!sockets.slice(0,2).every(client=>client.events.some(([name])=>name===event))){
  await new Promise(resolve=>setTimeout(resolve,15));
 }
 assert.ok(sockets.slice(0,2).every(client=>client.events.some(([name])=>name===event)),event);
 assert.ok(!sockets[2]!.events.some(([name])=>name===event),event);
 for(const client of sockets)client.events.length=0;
}

test('Pro formas avec snapshot volumineux, quatre statuts, pagination et agences',{skip:!enabled},async()=>{
 const client=await insert('INSERT INTO customers(agency_id,customer_code,first_name,last_name,assigned_user_id) VALUES(?,?,?,?,?)',[agency,`C${suffix}`,'Émilie','Fixture REC02',advisor.userId]);
 const otherClient=await insert('INSERT INTO customers(agency_id,customer_code,first_name,last_name,assigned_user_id) VALUES(?,?,?,?,?)',[otherAgency,`D${suffix}`,'Autre','Fixture REC02',otherAdvisor.userId]);
 const make=(owner:typeof advisor,site:string,customer:string,status:string)=>insert(
  'INSERT INTO proformas(customer_id,agency_id,responsible_user_id,created_by,status,valid_until) VALUES(?,?,?,?,?,DATE_ADD(CURRENT_DATE,INTERVAL 1 DAY))',[customer,site,owner.userId,owner.userId,status]);
 const empty=await auth(http.get('/api/proformas'));
 expectStatus(empty,200);assert.equal(empty.body.total,0);assert.deepEqual(empty.body.items,[]);
 const drafts=[await make(advisor,agency,client,'draft')];
 const single=await auth(http.get('/api/proformas'));
 expectStatus(single,200);assert.equal(single.body.total,1);assert.equal(single.body.items[0].id,drafts[0]);
 for(let i=1;i<9;i++)drafts.push(await make(advisor,agency,client,'draft'));
 const issued=await make(advisor,agency,client,'issued');
 await execute("UPDATE proformas SET document_identity_snapshot=JSON_OBJECT('logoBase64',REPEAT('A',275000)) WHERE id=?",[issued]);
 for(const status of ['expired','cancelled'])await make(advisor,agency,client,status);
 await make(ownAdvisor,agency,client,'draft');
 await make(otherAdvisor,otherAgency,otherClient,'draft');
 const reproduction=await pool.getConnection();
 try{
  const [settings]=await reproduction.query<RowDataPacket[]>('SELECT @@SESSION.sort_buffer_size size');
  try{
   await reproduction.query('SET SESSION sort_buffer_size=262144');
  await assert.rejects(reproduction.execute(`SELECT p.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,
   c.customer_code,c.customer_type,c.phone customer_phone,c.email customer_email,c.address customer_address,
   CONCAT_WS(' ',u.first_name,u.last_name) responsible_name
   FROM proformas p JOIN customers c ON c.id=p.customer_id LEFT JOIN users u ON u.id=p.responsible_user_id
   WHERE p.agency_id=? ORDER BY p.created_at DESC,p.id DESC LIMIT ? OFFSET ?`,[agency,10,0]),{code:'ER_OUT_OF_SORTMEMORY'});
  }finally{
   await reproduction.query('SET SESSION sort_buffer_size=?',[Number(settings[0].size)]);
  }
 }finally{reproduction.release()}
 for(const [path,expected] of [['',13],['&status=all',13],['&status=ALL',13],['&status=',13],['&status=draft',10],['&status=issued',1],['&status=expired',1],['&status=cancelled',1],['&search=Fixture',13],['&search=introuvable',0]] as const){
  const res=await auth(http.get('/api/proformas?pageSize=100'+path));
  expectStatus(res,200);assert.equal(res.body.total,expected);assert.equal(res.body.items.length,expected);
 }
 for(const size of [10,20,50,100]){
  const res=await auth(http.get('/api/proformas').query({pageSize:size}));
  expectStatus(res,200);assert.equal(res.body.pageSize,size);assert.equal(res.body.items.length,Math.min(size,13));
 }
 const historical=await auth(http.get('/api/proformas').query({sortOrder:'desc',page:1,pageSize:10}));
 expectStatus(historical,200);
 const row=historical.body.items.find((item:{id:string})=>item.id===issued);
 assert.equal(row?.status,'issued');
 assert.ok(!Object.hasOwn(row,'document_identity_snapshot'));
 const detail=await auth(http.get(`/api/proformas/${issued}`));
 expectStatus(detail,200);
 assert.equal(detail.body.document_identity_snapshot.logoBase64.length,275000);
 const nullStatus=await auth(http.get('/api/proformas?status=null'));
 expectStatus(nullStatus,400);
 const last=await auth(http.get('/api/proformas?pageSize=10&page=2'));
 expectStatus(last,200);assert.equal(last.body.items.length,3);
 const own=await auth(http.get('/api/proformas'),ownAdvisor);
 expectStatus(own,200);assert.equal(own.body.total,1);
 const neighbour=await auth(http.get('/api/proformas'),otherAdvisor);
 expectStatus(neighbour,200);assert.equal(neighbour.body.total,1);
 await assignMysqlAgencyRole({userId:advisor.userId,agencyId:otherAgency,roleId:advisor.roleId,primary:false});
 expectStatus(await auth(http.put('/api/rbac/agency-context').send({agencyId:otherAgency})),200);
 const switched=await auth(http.get('/api/proformas'));
 expectStatus(switched,200);assert.equal(switched.body.total,1);
 assert.ok(switched.body.items.every((item:{agency_id:string})=>String(item.agency_id)===otherAgency));
 expectStatus(await auth(http.put('/api/rbac/agency-context').send({agencyId:agency})),200);
 const cancelled=await auth(http.post(`/api/proformas/${drafts[0]}/cancel`).send({reason:'Annulation fictive REC02'}));
 expectStatus(cancelled,200);
 await expectAgencyEvent('proformas:changed');
 for(const [filter,total] of [['all',13],['cancelled',2],['draft',9]] as const){
  const res=await auth(http.get('/api/proformas').query({status:filter,pageSize:100}));
  expectStatus(res,200);assert.equal(res.body.total,total);
 }
});

test('REC02 trois départs, double retour idempotent et visite terminée',{skip:!enabled},async()=>{
 for(const mode of ['crm','planned','immediate']){
  const vehicle=await insert("INSERT INTO vehicles(agency_id,stock_number,identity_brand,identity_model,status,mileage) VALUES(?,?,?,?,'available',15)",[agency,`R2-${suffix}-${mode}`,'GAC','EMKOO']);
  const customer=await insert('INSERT INTO customers(agency_id,customer_code,first_name,last_name,assigned_user_id) VALUES(?,?,?,?,?)',[agency,`C-${suffix}-${mode}`,'Client',mode,advisor.userId]);
  const payload={vehicleId:vehicle,mileageOut:15,licenseNumber:'Permis fictif REC02'};
  let visit:string,drive:string;
  if(mode==='crm'){
   const lead=await insert('INSERT INTO leads(agency_id,customer_id,assigned_user_id,created_by,first_name,last_name) VALUES(?,?,?,?,?,?)',[agency,customer,advisor.userId,advisor.userId,'Prospect','REC02']);
   const opportunity=await insert("INSERT INTO opportunities(lead_id,customer_id,assigned_user_id,title,stage) VALUES(?,?,?,?,'appointment')",[lead,customer,advisor.userId,'Projet REC02']);
   const activity=await insert("INSERT INTO activities(customer_id,lead_id,opportunity_id,assigned_user_id,created_by,type,subject) VALUES(?,?,?,?,?,'appointment',?)",[customer,lead,opportunity,advisor.userId,advisor.userId,'Rendez-vous fictif']);
   await insert('INSERT INTO follow_ups(lead_id,opportunity_id,assigned_user_id,activity_id,scheduled_at) VALUES(?,?,?,?,NOW())',[lead,opportunity,advisor.userId,activity]);
   const result=await auth(http.post(`/api/showroom/crm/leads/${lead}/test-drives`).send(payload));
   expectStatus(result,201);assert.equal(result.body.status,'in_progress');visit=result.body.visitId;drive=result.body.id;
  }else{
   const created=await auth(http.post('/api/showroom').send({agencyId:agency,customerId:customer,visitorName:`Visiteur ${mode}`,reason:'Essai Véhicule'}));
   expectStatus(created,201);visit=created.body.id;
   expectStatus(await auth(http.patch(`/api/showroom/${visit}/take-over`).send({vehicleId:vehicle})),200);
   const result=await auth(http.post(`/api/showroom/${visit}/test-drives`).send({...payload,...(mode==='planned'?{scheduledAt:new Date(Date.now()+3_600_000).toISOString()}:{} )}));
   expectStatus(result,201);assert.equal(result.body.status,mode==='planned'?'planned':'in_progress');drive=result.body.id;
   if(mode==='planned'){
    const detail=await auth(http.get(`/api/showroom/${visit}`));
    expectStatus(detail,200);assert.equal(detail.body.visit.plannedTestDriveId,drive);
    expectStatus(await auth(http.patch(`/api/showroom/test-drives/${drive}/start`)),200);
   }
  }
  const stock=()=>auth(http.get('/api/vehicles').query({status:'available',excludeTestDriveReserved:true,search:`R2-${suffix}-${mode}`}));
  const reserved=await stock();
  expectStatus(reserved,200);assert.equal(reserved.body.total,0);
  const before=await auth(http.get(`/api/showroom/${visit}`));
  expectStatus(before,200);assert.equal(before.body.visit.activeTestDriveId,drive);
  const close=(actor:typeof advisor=advisor)=>auth(http.patch(`/api/showroom/test-drives/${drive}/complete`).send({mileageIn:20}),actor);
  expectStatus(await close(otherAdvisor),404);
  expectStatus(await close(ownAdvisor),404);
  if(mode==='immediate'){
   const getConnection=pool.getConnection.bind(pool);
   pool.getConnection=async()=>{
    const connection=await getConnection(),run=connection.execute.bind(connection);
    connection.execute=((sql:string,values:unknown[])=>{
     if(sql.includes("UPDATE showroom_visits SET status='completed'"))throw new Error('Panne fictive avant la clôture de la visite');
     return run(sql,values as never);
    }) as typeof connection.execute;
    const release=connection.release.bind(connection);
    connection.release=()=>{connection.execute=run;release()};
    return connection;
   };
   try{expectStatus(await close(),500)}finally{pool.getConnection=getConnection}
   const [partial]=await query<RowDataPacket[]>(`SELECT td.status drive_status,sv.status visit_status,v.mileage
    FROM showroom_test_drives td JOIN showroom_visits sv ON sv.id=td.visit_id JOIN vehicles v ON v.id=td.vehicle_id WHERE td.id=?`,[drive]);
   assert.deepEqual([partial.drive_status,partial.visit_status,Number(partial.mileage)],['in_progress','in_progress',15]);
  }
  const results=await Promise.all([close(),close()]);
  results.forEach(result=>{expectStatus(result,200);assert.equal(result.body.visitCompleted,true)});
  assert.equal(results[0]!.body.returnedAt,results[1]!.body.returnedAt);
  await expectAgencyEvent('showroom:test-drive-completed');
  const [state]=await query<RowDataPacket[]>(`SELECT td.status drive_status,sv.status visit_status,v.status vehicle_status,v.mileage,
    (SELECT COUNT(*) FROM activities a WHERE a.customer_id=? AND a.type='test_drive' AND a.status='completed') returns_count
    FROM showroom_test_drives td JOIN showroom_visits sv ON sv.id=td.visit_id JOIN vehicles v ON v.id=td.vehicle_id WHERE td.id=?`,[customer,drive]);
  assert.deepEqual([state.drive_status,state.visit_status,state.vehicle_status,Number(state.mileage),Number(state.returns_count)],['completed','completed','available',20,1]);
  const available=await stock();
  expectStatus(available,200);assert.equal(available.body.total,1);assert.equal(available.body.items[0].id,vehicle);
  expectStatus(await auth(http.post(`/api/showroom/${visit}/test-drives`).send(payload)),409);
  expectStatus(await auth(http.patch(`/api/showroom/${visit}/take-over`).send({vehicleId:vehicle})),409);
  expectStatus(await auth(http.patch(`/api/showroom/test-drives/${drive}/start`)),409);
 }
});

test('REC02 caractéristiques et marques réelles sur une pro forma archivée',{skip:!enabled},async()=>{
 const customer=await insert('INSERT INTO customers(agency_id,customer_code,first_name,last_name,assigned_user_id,notes) VALUES(?,?,?,?,?,?)',
  [agency,`PDF-${suffix}`,'Émilie','Recette',advisor.userId,'Premier échange à Brazzaville.\nDeuxième paragraphe avec accents.']);
 const vehicle=await insert(`INSERT INTO vehicles(agency_id,stock_number,identity_brand,identity_model,mileage,
   sale_price,body_type,fuel_type,color,interior_color,technical_overrides)
   VALUES(?,?,?,?,15,1000000,'SUV','Essence','Bleu','Noire',?)`,
  [agency,`PDF-${suffix}`,'GAC','EMKOO',JSON.stringify({displacement_cc:1500,ventilated_front_discs:false,additional_specs:[{label:'Essai de mesure',value:0,unit:'mm'}]})]);
 const signature=await sharp({create:{width:360,height:100,channels:3,background:'#154471'}}).jpeg().toBuffer();
 const stampImage=await sharp({create:{width:220,height:220,channels:3,background:'#41672d'}}).jpeg().toBuffer();
 const signatureFile=await storeDocument({originalName:'signature-recette.jpg',mimeType:'image/jpeg',buffer:signature},agency);
 const stampFile=await storeDocument({originalName:'cachet-recette.jpg',mimeType:'image/jpeg',buffer:stampImage},agency);
 const signatureVersion=await insert(`INSERT INTO user_signature_versions
   (user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/jpeg',?,?,?)`,
  [advisor.userId,`ged:${signatureFile.storageKey}`,signature.length,documentHash(signature),advisor.userId]);
 const stamp=await insert(`INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by)
   VALUES(?,?,'Cachet fictif REC02','DELIVERY_REPORT',?)`,[concession,agency,advisor.userId]);
 const stampVersion=await insert(`INSERT INTO service_stamp_versions
   (stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/jpeg',?,?,?)`,
  [stamp,`ged:${stampFile.storageKey}`,stampImage.length,documentHash(stampImage),advisor.userId]);
 await execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agency,advisor.userId]);
 await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'PROFORMA',?)",[stamp,advisor.userId]);
 await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,advisor.roleId,advisor.userId]);
 await execute(`INSERT INTO document_mark_policies
   (concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by)
   VALUES(?,?,'PROFORMA','issued',TRUE,TRUE,?,?)`,[concession,agency,stamp,advisor.userId]);

 const create=await auth(http.post('/api/proformas').send({
  customerId:customer,validUntil:'2099-01-01',items:[{vehicleId:vehicle,quantity:1,unitPrice:1000000}],
 }));
 expectStatus(create,201);
 const id=String(create.body.id);
 const issue=await auth(http.post(`/api/proformas/${id}/issue`).send({}));
 expectStatus(issue,200);
 assert.equal(issue.body.status,'issued');
 const pdf=(path:string)=>auth(http.get(path));
 const [official,unit,client]=await Promise.all([
  pdf(`/api/proformas/${id}/pdf`),pdf(`/api/documents/business/vehicle/${vehicle}/pdf`),pdf(`/api/customers/${customer}/official-pdf`),
 ]);
 for(const response of [official,unit,client]){
  expectStatus(response,200);
  assert.equal(response.body.subarray(0,5).toString(),'%PDF-');
 }
 const [archive]=await query<RowDataPacket[]>(`SELECT d.file_hash,m.signature_version_id,m.stamp_version_id
   FROM documents d JOIN document_mark_snapshots m ON m.document_id=d.id WHERE d.source_key=?`,[`proforma:${id}:issued:v1`]);
 assert.deepEqual([archive.file_hash,String(archive.signature_version_id),String(archive.stamp_version_id)],
  [documentHash(official.body),signatureVersion,stampVersion]);
 await execute("UPDATE vehicles SET color='Rouge' WHERE id=?",[vehicle]);
 const repeated=await pdf(`/api/proformas/${id}/pdf`);
 expectStatus(repeated,200);
 assert.deepEqual(repeated.body,official.body);
 expectStatus(await auth(http.post(`/api/proformas/${id}/cancel`).send({reason:'Annulation après émission'})),409);
 const path=process.env.LCA_REC02_PDF_PROOF_DIR;
 if(path)await Promise.all([
  writeFile(join(path,'pro-forma-archivee-http.pdf'),official.body),
  writeFile(join(path,'fiche-vehicule-http.pdf'),unit.body),
  writeFile(join(path,'fiche-client-http.pdf'),client.body),
 ]);
});
