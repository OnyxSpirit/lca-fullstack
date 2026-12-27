import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehicleSaleFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_SINGLE_CANCEL_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI compatibilité : vente individuelle, annulation et nouvelle réservation du VIN',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleSaleFixture({vehicleCount:2});
 const[vehicleId,secondVehicleId]=fixture.vehicleIds;
 const released=await fixture.auth(fixture.api.patch(`/api/sales/${fixture.saleId}/status`)).send({status:'cancelled',reason:'Libération de la vente fictive initiale'});
 assert.equal(released.status,200,released.text);
 const body={customerId:fixture.customerId,vehicleId,agencyId:fixture.agencyId,idempotencyKey:randomUUID(),discount:0,depositAmount:0,warranty:{decision:'NOT_APPLICABLE'}};
 for(const quantity of [0,-1,1.5]){
  const invalid=await fixture.auth(fixture.api.post('/api/sales')).send({customerId:fixture.customerId,agencyId:fixture.agencyId,idempotencyKey:randomUUID(),items:[{vehicleId,quantity,discount:0,warranty:{decision:'NOT_APPLICABLE'}}]});
  assert.equal(invalid.status,400,invalid.text);
 }
 const created=await fixture.auth(fixture.api.post('/api/sales')).send(body);
 assert.equal(created.status,201,created.text);
 const saleId=String(created.body.id??created.body.saleId);
 const[lines]=await pool.execute<RowDataPacket[]>('SELECT COUNT(*) n FROM sale_items WHERE sale_id=? AND vehicle_id=? AND quantity=1',[saleId,vehicleId]);assert.equal(Number(lines[0]!.n),1);
 const cancelled=await fixture.auth(fixture.api.patch(`/api/sales/${saleId}/status`)).send({status:'cancelled',reason:'Qualification fictive de libération de réservation'});assert.equal(cancelled.status,200,cancelled.text);
 const[state]=await pool.execute<RowDataPacket[]>("SELECT v.status vehicle_status,s.status sale_status,(SELECT COUNT(*) FROM reservations r WHERE r.sale_id=s.id AND r.status='cancelled') cancelled_reservations FROM sales s JOIN vehicles v ON v.id=? WHERE s.id=?",[vehicleId,saleId]);
 assert.equal(state[0]!.sale_status,'cancelled');assert.equal(state[0]!.vehicle_status,'available');assert.equal(Number(state[0]!.cancelled_reservations),1);
 const retry=await fixture.auth(fixture.api.post('/api/sales')).send({...body,idempotencyKey:randomUUID()});assert.equal(retry.status,201,retry.text);assert.notEqual(String(retry.body.id??retry.body.saleId),saleId);
 const nextSaleId=String(retry.body.id??retry.body.saleId);
 const updated=await fixture.auth(fixture.api.patch(`/api/sales/${nextSaleId}`)).send({items:[{vehicleId:secondVehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}]});assert.equal(updated.status,200,updated.text);
 const[adjusted]=await pool.execute<RowDataPacket[]>('SELECT vehicle_id FROM sale_items WHERE sale_id=?',[nextSaleId]);assert.deepEqual(adjusted.map(row=>String(row.vehicle_id)),[secondVehicleId]);
 const[states]=await pool.execute<RowDataPacket[]>('SELECT id,status FROM vehicles WHERE id IN (?,?) ORDER BY id',[vehicleId,secondVehicleId]);assert.deepEqual(states.map(row=>String(row.status)),['available','reserved']);
 const contenders=await Promise.all([0,1].map(()=>fixture.auth(fixture.api.post('/api/sales')).send({...body,idempotencyKey:randomUUID()})));
 assert.deepEqual(contenders.map(result=>result.status).sort(),[201,409],contenders.map(result=>result.text).join('\n'));
 const[concurrent]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) n FROM reservations WHERE vehicle_id=? AND status='confirmed'",[vehicleId]);assert.equal(Number(concurrent[0]!.n),1);
});
