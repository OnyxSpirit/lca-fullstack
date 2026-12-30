import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test,{after} from 'node:test';
import supertest from 'supertest';
import type{ResultSetHeader,RowDataPacket}from'mysql2/promise';
import{createApp}from'../src/app.js';
import{pool,query}from'../src/config/database.js';
import{ensureMysqlHttpAdministrator}from'./helpers/mysql-auth-session-fixture.js';

const enabled=process.env.STAB_LCA05_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('STAB-LCA-05 : Toyota, Hyundai, puis Toyota pour un seul client et trois diagnostics',{skip:!enabled,timeout:120000},async()=>{
 assert.equal(process.env.DB_NAME,'lca_stab05');
 const admin=await ensureMysqlHttpAdministrator(['service.diagnostic.create','service.order.receive','service.order.assign_advisor','service.order.view','customers.view','workshop.external_vehicle.create','workshop.vehicle.associations.create','workshop.vehicles.view']);
 const api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${admin.accessToken}`),tag=randomUUID().replaceAll('-','').slice(0,10).toUpperCase();
 const customer=String((await pool.execute<ResultSetHeader>('INSERT INTO customers(customer_code,agency_id,first_name,last_name) VALUES(?,?,?,?)',[`ST5${tag}`,admin.agencyId,'Client','Extérieur']))[0].insertId);
 const firstVin=`T${tag}123456789012345`.slice(0,17),secondVin=`H${tag}123456789012345`.slice(0,17);
 const vehicle=async(brand:string,model:string,prefix:string,vin:string)=>{const created=await auth(api.post('/api/workshop/external-vehicles')).send({customerId:customer,agencyId:admin.agencyId,brand,model,registrationNumber:`${prefix}-${tag}`,vin,relationType:'OWNER'});assert.equal(created.status,201,created.text);return String(created.body.vehicleId)};
 const receive=async(key:string,vehicleId:string,mileage:number)=>{const created=await auth(api.post('/api/service-diagnostics')).send({customerId:customer,vehicleId,advisorId:admin.userId,requestKey:`ST5-${key}-${tag}`,mileage,complaint:`Diagnostic ${key}`,receptionObservations:'Réception fictive',expectedVehicleOrigin:'EXTERNAL'});assert.equal(created.status,201,created.text);return created.body};
 const toyotaId=await vehicle('Toyota','Corolla','T',firstVin),toyota=await receive('toyota-1',toyotaId,100);
 const hyundaiId=await vehicle('Hyundai','Tucson','H',secondVin),hyundai=await receive('hyundai',hyundaiId,200);assert.notEqual(toyotaId,hyundaiId);
 const returnToyota=await receive('toyota-2',toyotaId,150);
 const diagnostics=await query<RowDataPacket[]>('SELECT vehicle_id,mileage_in FROM service_diagnostics WHERE customer_id=? AND id IN (?,?,?) ORDER BY id',[customer,toyota.id,hyundai.id,returnToyota.id]);assert.deepEqual(diagnostics.map(row=>String(row.vehicle_id)),[toyotaId,hyundaiId,toyotaId]);assert.deepEqual(diagnostics.map(row=>Number(row.mileage_in)),[100,200,150]);
 const associations=await query<RowDataPacket[]>("SELECT DISTINCT vehicle_id FROM customer_vehicles WHERE customer_id=? AND is_current=TRUE",[customer]);assert.deepEqual(new Set(associations.map(row=>String(row.vehicle_id))),new Set([toyotaId,hyundaiId]));
 const [orders]=await query<RowDataPacket[]>('SELECT COUNT(*) amount FROM repair_orders WHERE customer_id=?',[customer]);assert.equal(Number(orders.amount),0);
 const listing=await auth(api.get('/api/workshop/external-customers').query({search:`ST5${tag}`}));assert.equal(listing.status,200,listing.text);assert.equal(listing.body.total,1);assert.equal(listing.body.items[0].externalVehicleCount,2);
 const detail=await auth(api.get(`/api/workshop/external-customers/${customer}`));assert.equal(detail.status,200,detail.text);assert.equal(detail.body.vehicles.length,2);assert.equal(detail.body.repairOrders.length,0);
});
