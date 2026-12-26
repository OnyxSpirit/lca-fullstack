import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import {PNG} from 'pngjs';
import supertest from 'supertest';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {documentHash,storeDocument} from '../src/modules/documents/document-storage.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.URGENT_SAV_THREE_QUOTE_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());
const add=async(sql:string,params:unknown[]=[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);

test('LCA-05 — devis SAV global de trois véhicules puis trois OR distincts',{skip:!enabled,timeout:60000},async()=>{
 assert.match(process.env.DB_NAME??'',/isolated|test|multi_api_|lca_doc_|^lca_lab_integrations$/i);
 const suffix=randomUUID().replaceAll('-','').slice(0,10),concession=await add('INSERT INTO concessions(code,name) VALUES(?,?)',[`G3${suffix}`,'Concession fictive']),agency=await add('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`A3${suffix}`,'Agence fictive']);
 const actor=await createMysqlActor({label:'Devis SAV global fictif',agencyId:agency,permissions:['service.diagnostic.create','service.diagnostic.view','service.diagnostic.prepare','service.diagnostic.decide','service.order.receive','document.signature.apply','stamp.use'].map(code=>({code,scope:'AGENCY' as const}))});
 const stamp=await add("INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,'WORKSHOP_ESTIMATE',?)",[concession,agency,'Cachet SAV fictif',actor.userId]);
 await pool.execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agency,actor.userId]);
 await pool.execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,actor.roleId,actor.userId]);
 await pool.execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'WORKSHOP_ESTIMATE',?)",[stamp,actor.userId]);
 await pool.execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'WORKSHOP_ESTIMATE','issued',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
 const mark=async(channel:number)=>{const png=new PNG({width:96,height:48});for(let y=10;y<38;y++)for(let x=12;x<84;x++){const position=(y*png.width+x)*4;png.data[position+channel]=175;png.data[position+3]=255}const content=PNG.sync.write(png),saved=await storeDocument({originalName:`marque-${suffix}-${channel}.png`,mimeType:'image/png',buffer:content},agency);return[`ged:${saved.storageKey}`,content.length,documentHash(content)] as const};
 const signature=await mark(2),stampImage=await mark(0);
 await pool.execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[actor.userId,...signature,actor.userId]);
 await pool.execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[stamp,...stampImage,actor.userId]);
 const customer=await add('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`C3${suffix}`,agency,'Client','Flotte',actor.userId]);
 const vehicles:string[]=[];
 for(const index of [1,2,3]){const vin=`V${index}${suffix}123456789012345`.slice(0,17),vehicle=await add("INSERT INTO vehicles(agency_id,commercial_origin,commercial_origin_source,is_commercial_stock,identity_brand,identity_model,vehicle_type,vin,registration_number,mileage,status,created_by) VALUES(?,'EXTERNAL','WORKSHOP',FALSE,'Test',?,'used',?,?,0,'received',?)",[agency,`Modèle ${index}`,vin,`G3-${index}-${suffix}`,actor.userId]);await pool.execute("INSERT INTO customer_vehicles(customer_id,vehicle_id,agency_id,relation_type,source_type,valid_from,created_by) VALUES(?,?,?,'OWNER','MANUAL',NOW(),?)",[customer,vehicle,agency,actor.userId]);vehicles.push(vehicle)}
 const api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${actor.accessToken}`);
 const created=await auth(api.post('/api/service-receptions')).send({customerId:customer,advisorId:actor.userId,requestKey:`g3-${suffix}`,vehicles:vehicles.map((vehicleId,index)=>({vehicleId,mileage:100+index,complaint:`Contrôle ${index+1}`,receptionObservations:`Observation ${index+1}`,expectedVehicleOrigin:'EXTERNAL'}))});assert.equal(created.status,201,created.text);
 const group=String(created.body.id),diagnostics=created.body.diagnostics as Array<{id:string}>;assert.equal(diagnostics.length,3);
 for(const diagnostic of diagnostics){await pool.execute("UPDATE service_diagnostics SET status='FINALIZED',active_step='D05',diagnosis_summary='Diagnostic fictif' WHERE id=?",[diagnostic.id]);await pool.execute("INSERT INTO service_diagnostic_items(diagnostic_id,item_type,description,quantity,unit_price,tax_rate,line_total) VALUES(?,'labor','Prestation fictive',1,100,18,100)",[diagnostic.id])}
 const issued=await auth(api.post(`/api/service-receptions/${group}/issue`)).send({taxMode:'TAXABLE'});assert.equal(issued.status,200,issued.text);
 const pdf=await auth(api.get(`/api/service-receptions/${group}/document`));assert.equal(pdf.status,200,pdf.text);const content=execFileSync('pdftotext',['-','-'],{input:pdf.body}).toString();for(const index of [1,2,3])assert.match(content,new RegExp(`G3-${index}-${suffix}`));
 const images=execFileSync('pdfimages',['-list','-'],{input:pdf.body}).toString().split('\n').filter(line=>/^\s*\d+\s+\d+\s+image\s/.test(line));assert.ok(images.length>=2,'Signature et cachet absents du devis SAV');
 const [archive]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM documents WHERE source_key=?',[`service-reception:${group}:quote-issued:v1`]);assert.equal(Number(archive.total),1);
 const accepted=await auth(api.post(`/api/service-receptions/${group}/accept`)).send({});assert.equal(accepted.status,201,accepted.text);assert.equal(accepted.body.repairOrders.length,3);
 const [orders]=await query<RowDataPacket[]>('SELECT COUNT(DISTINCT repair_order_id) total FROM service_diagnostics WHERE reception_group_id=?',[group]);assert.equal(Number(orders.total),3);
});
