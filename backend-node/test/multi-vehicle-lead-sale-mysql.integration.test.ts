import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehicleCommercialFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_LEAD_SALE_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI prospect sans client : conversion 2+1 VIN et client créé une seule fois',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleCommercialFixture();
 const needs=fixture.commercialModelIds.map((commercialModelId,index)=>({commercialModelId,quantity:index===0?2:1}));
 const lead=await fixture.auth(fixture.api.post('/api/leads')).send({title:`Projet automobile ${fixture.suffix}`,firstName:'Client',lastName:'Multivéhicule',phone:'+242 06 000 00 00',assignedUserId:fixture.actor.userId,vehicleNeeds:needs});
 assert.equal(lead.status,201,lead.text);
 const[leads]=await pool.execute<RowDataPacket[]>('SELECT o.id opportunity_id,l.id lead_id,l.customer_id FROM opportunities o JOIN leads l ON l.id=o.lead_id WHERE l.id=?',[lead.body.id]);
 assert.equal(leads.length,1);assert.equal(leads[0]!.customer_id,null);
 const body={customerId:'',opportunityId:String(leads[0]!.opportunity_id),agencyId:fixture.agencyId,idempotencyKey:randomUUID(),items:fixture.vehicleIds.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))};
 const created=await fixture.auth(fixture.api.post('/api/sales')).send(body);assert.equal(created.status,201,created.text);
 const saleId=String(created.body.id??created.body.saleId);
 const[rows]=await pool.execute<RowDataPacket[]>('SELECT s.customer_id,l.customer_id lead_customer,o.customer_id opportunity_customer,l.status lead_status FROM sales s JOIN opportunities o ON o.id=s.opportunity_id JOIN leads l ON l.id=o.lead_id WHERE s.id=?',[saleId]);
 assert.equal(rows.length,1);assert.equal(String(rows[0]!.customer_id),String(rows[0]!.lead_customer));assert.equal(String(rows[0]!.customer_id),String(rows[0]!.opportunity_customer));assert.equal(rows[0]!.lead_status,'converted');
 const[versions]=await pool.execute<RowDataPacket[]>('SELECT version_id FROM commercial_models WHERE id IN (?,?) ORDER BY id',fixture.commercialModelIds);assert.equal(versions.length,2);
 const[counts]=await pool.execute<RowDataPacket[]>('SELECT v.version_id,COUNT(*) n FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=? GROUP BY v.version_id ORDER BY v.version_id',[saleId]);
 assert.deepEqual(counts.map(row=>[String(row.version_id),Number(row.n)]),[[String(versions[0]!.version_id),2],[String(versions[1]!.version_id),1]]);
 const replay=await fixture.auth(fixture.api.post('/api/sales')).send(body);assert.equal(replay.status,201,replay.text);assert.equal(String(replay.body.id??replay.body.saleId),saleId);
 const[customerCount]=await pool.execute<RowDataPacket[]>('SELECT COUNT(*) n FROM customers WHERE id=?',[rows[0]!.customer_id]);assert.equal(Number(customerCount[0]?.n),1);
});
