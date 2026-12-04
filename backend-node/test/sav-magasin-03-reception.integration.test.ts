import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import supertest from 'supertest';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {ensureMysqlHttpAdministrator} from './helpers/mysql-auth-session-fixture.js';

test.after(async()=>{await pool.end()});

test('réception groupée SAV : diagnostics distincts, idempotence, VIN et rollback',{
  skip:process.env.LCA_GROUPED_RECEPTION_QUALIFICATION!=='1',timeout:120000,
},async()=>{
  const admin=await ensureMysqlHttpAdministrator(['service.diagnostic.create','service.order.receive','service.order.assign_advisor','workshop.external_vehicle.create','workshop.vehicle.associations.create','workshop.vehicles.view']);
  const api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${admin.accessToken}`),suffix=randomUUID().replaceAll('-','').slice(0,10);
  const insert=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
  const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name) VALUES(?,?,?,?)',[`GRP${suffix}`,admin.agencyId,'Client','Groupé']);
  const vehicle=await insert("INSERT INTO vehicles(agency_id,commercial_origin,commercial_origin_source,is_commercial_stock,identity_brand,identity_model,vehicle_type,vin,registration_number,mileage,status,created_by) VALUES(?,'EXTERNAL','WORKSHOP',FALSE,'Test','Modèle','used',?,?,0,'received',?)",[admin.agencyId,`A${suffix}123456789012345`.slice(0,17),`TEST-${suffix}`,admin.userId]);
  await pool.execute("INSERT INTO customer_vehicles(customer_id,vehicle_id,agency_id,relation_type,source_type,valid_from,created_by) VALUES(?,?,?,'OWNER','MANUAL',NOW(),?)",[customer,vehicle,admin.agencyId,admin.userId]);
  const secondVin=`B${suffix}123456789012345`.slice(0,17).toUpperCase(),requestKey=`group-${suffix}`;
  const payload={customerId:customer,advisorId:admin.userId,requestKey,vehicles:[
    {vehicleId:vehicle,mileage:12,complaint:'Contrôle individuel A',receptionObservations:'Observation A',expectedVehicleOrigin:'EXTERNAL'},
    {externalVehicle:{brand:'Test',model:'Second',registrationNumber:`NEW-${suffix}`,vin:secondVin,relationType:'OWNER'},mileage:34,complaint:'Contrôle individuel B',receptionObservations:'Observation B',expectedVehicleOrigin:'EXTERNAL'},
  ]};
  const created=await auth(api.post('/api/service-receptions')).send(payload);
  assert.equal(created.status,201,created.text);
  assert.equal(created.body.diagnostics.length,2);
  assert.notEqual(created.body.diagnostics[0].vehicleId,created.body.diagnostics[1].vehicleId);
  const replay=await auth(api.post('/api/service-receptions')).send(payload);
  assert.equal(replay.status,200,replay.text);
  assert.equal(replay.body.id,created.body.id);
  const [diagnostics]=await pool.execute<RowDataPacket[]>('SELECT d.vehicle_id,d.reception_observations,v.vin FROM service_diagnostics d JOIN vehicles v ON v.id=d.vehicle_id WHERE d.reception_group_id=? ORDER BY d.reception_position',[created.body.id]);
  assert.deepEqual(diagnostics.map(item=>item.reception_observations),['Observation A','Observation B']);
  assert.equal(diagnostics[1]?.vin,secondVin);
  const invalid=await auth(api.post('/api/service-receptions')).send({...payload,requestKey:`bad-${suffix}`,vehicles:[payload.vehicles[0],{...payload.vehicles[1],externalVehicle:{...payload.vehicles[1].externalVehicle,vin:'INVALID'}}]});
  assert.equal(invalid.status,400,invalid.text);
  const [failed]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM service_reception_groups WHERE client_request_key=?',[`bad-${suffix}`]);
  assert.equal(Number(failed.total),0);
});
