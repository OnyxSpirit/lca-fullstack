import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import supertest from 'supertest';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {createMysqlActor,ensureMysqlHttpAdministrator} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.REC_VN_SAV_01_MYSQL_TEST==='1';
if(enabled)after(async()=>pool.end());
const rows=(sql:string,params:unknown[]=[])=>query<RowDataPacket[]>(sql,params);

test('REC-VN-SAV-01 HTTP/MySQL : ID VN/VO, agence, RBAC et diagnostic unique sans OR',{skip:!enabled,timeout:60000},async()=>{
 const admin=await ensureMysqlHttpAdministrator(['service.diagnostic.create','service.diagnostic.view','service.order.receive']);
 const suffix=randomUUID().replaceAll('-','').slice(0,10),agency=admin.agencyId,api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${admin.accessToken}`);
 const [brand]=await pool.execute<ResultSetHeader>('INSERT INTO brands(name,code)VALUES(?,?)',[`Marque ${suffix}`,`REC${suffix}`]);
 const [model]=await pool.execute<ResultSetHeader>('INSERT INTO models(brand_id,name)VALUES(?,?)',[brand.insertId,'Modèle fictif']);
 const [version]=await pool.execute<ResultSetHeader>('INSERT INTO versions(model_id,name)VALUES(?,?)',[model.insertId,'Version fictive']);
 const vehicles:string[]=[];
 for(const [index,kind] of ['new','used'].entries()){
  const [created]=await pool.execute<ResultSetHeader>("INSERT INTO vehicles(version_id,agency_id,vehicle_type,vin,stock_number,mileage,status,is_commercial_stock,commercial_origin,commercial_origin_source)VALUES(?,?,?,?,?,?,'available',TRUE,'CONCESSION','MANUAL')",[version.insertId,agency,kind,`REC${suffix}${index}`.padEnd(17,'7'),`${kind==='new'?'VN':'VO'}-${suffix}`,120+index]);
  vehicles.push(String(created.insertId));
 }
 const get=(id:string)=>auth(api.get('/api/repair-orders/concession-vehicles')).query({vehicleId:id});
 const before=Number((await rows('SELECT COUNT(*) total FROM service_diagnostics WHERE vehicle_id IN (?,?)',vehicles))[0]!.total);assert.equal(before,0);
 for(const vehicleId of vehicles){const response=await get(vehicleId);assert.equal(response.status,200,response.text);assert.deepEqual(response.body.map((item:{id:string})=>item.id),[vehicleId]);}
 assert.equal(Number((await rows('SELECT COUNT(*) total FROM service_diagnostics WHERE vehicle_id IN (?,?)',vehicles))[0]!.total),0,'La consultation seule ne crée pas de diagnostic');
 const invalid=await get('abc');assert.equal(invalid.status,400,invalid.text);
 const missing=await get('999999999');assert.equal(missing.status,200,missing.text);assert.deepEqual(missing.body,[]);
 const [agencyRow]=await rows('SELECT concession_id FROM agencies WHERE id=?',[agency]);
 const [foreignAgency]=await pool.execute<ResultSetHeader>('INSERT INTO agencies(concession_id,name,code)VALUES(?,?,?)',[agencyRow.concession_id,'Agence de qualification étrangère',`RECX${suffix}`]);
 const foreign=await createMysqlActor({label:'SAV autre agence',agencyId:String(foreignAgency.insertId),permissions:[{code:'service.diagnostic.create',scope:'AGENCY'}]});
 const foreignLookup=await api.get('/api/repair-orders/concession-vehicles').set('Authorization',`Bearer ${foreign.accessToken}`).query({vehicleId:vehicles[0]});assert.equal(foreignLookup.status,200,foreignLookup.text);assert.deepEqual(foreignLookup.body,[]);
 const denied=await createMysqlActor({label:'SAV sans création',agencyId:agency,permissions:[{code:'service.diagnostic.view',scope:'AGENCY'}]});
 const deniedLookup=await api.get('/api/repair-orders/concession-vehicles').set('Authorization',`Bearer ${denied.accessToken}`).query({vehicleId:vehicles[0]});assert.equal(deniedLookup.status,403,deniedLookup.text);
 const payload={interventionOwner:'LCA',originService:'STOCK_VNVO',vehicleId:vehicles[0],advisorId:admin.userId,mileage:120,complaint:'Diagnostic sur VN fictif',requestKey:`rec-${suffix}`};
 const foreignCreate=await api.post('/api/service-diagnostics').set('Authorization',`Bearer ${foreign.accessToken}`).send(payload);assert.ok([403,409].includes(foreignCreate.status),foreignCreate.text);
 const first=await auth(api.post('/api/service-diagnostics')).send(payload);assert.equal(first.status,201,first.text);
 const repeated=await auth(api.post('/api/service-diagnostics')).send(payload);assert.ok([200,201].includes(repeated.status),repeated.text);assert.equal(String(repeated.body.id),String(first.body.id));
 const [diagnostic]=await rows('SELECT vehicle_id,customer_id,intervention_owner,repair_order_id,active_step FROM service_diagnostics WHERE id=?',[first.body.id]);assert.equal(String(diagnostic.vehicle_id),vehicles[0]);assert.equal(diagnostic.customer_id,null);assert.equal(diagnostic.intervention_owner,'LCA');assert.equal(diagnostic.repair_order_id,null);assert.equal(diagnostic.active_step,'D02');
 assert.equal(Number((await rows('SELECT COUNT(*) total FROM service_diagnostics WHERE vehicle_id=?',[vehicles[0]]))[0]!.total),1);
 console.log('REC_VN_SAV_01_EVIDENCE',JSON.stringify({vn:vehicles[0],vo:vehicles[1],diagnostic:String(first.body.id),agency,createdBeforeSubmit:0,ordersBeforeDecision:0}));
});
