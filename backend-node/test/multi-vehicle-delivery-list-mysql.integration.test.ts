import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import type {ResultSetHeader} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {createMultiVehicleSaleFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_DELIVERY_LIST_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI livraison : la liste API porte tous les VIN de la vente et refuse une autre agence',{
 skip:!enabled,timeout:120000,
},async()=>{
 const fixture=await createMultiVehicleSaleFixture({vehicleCount:3});
 const listed=await fixture.auth(fixture.api.get(`/api/deliveries/sale/${fixture.saleId}/vehicles`));
 assert.equal(listed.status,200,listed.text);
 assert.deepEqual(listed.body.map((row:Record<string,unknown>)=>String(row.vehicle_id)).sort((a:string,b:string)=>Number(a)-Number(b)),[...fixture.vehicleIds].sort((a,b)=>Number(a)-Number(b)));
 assert.ok(listed.body.every((row:Record<string,unknown>)=>row.vin&&row.vehicle_status==='reserved'&&row.delivery_id==null));
 const[agency]=await pool.execute<ResultSetHeader>('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[fixture.concessionId,`Autre agence ${fixture.suffix}`,`MQB${fixture.suffix}`]);
 const outsider=await createMysqlActor({label:`Autre livraison ${fixture.suffix}`,agencyId:String(agency.insertId),permissions:[{code:'delivery.schedule',scope:'AGENCY'}]});
 const denied=await fixture.api.get(`/api/deliveries/sale/${fixture.saleId}/vehicles`).set('Authorization',`Bearer ${outsider.accessToken}`);
 assert.equal(denied.status,404,denied.text);
});
