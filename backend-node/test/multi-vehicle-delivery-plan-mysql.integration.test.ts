import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehicleClearedFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_DELIVERY_PLAN_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI planification : trois dossiers de livraison individuels sans facture supplémentaire',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleClearedFixture();
 const{saleId,vehicleIds}=fixture;
 const candidates=await fixture.auth(fixture.api.get(`/api/deliveries/candidates/${saleId}/specialists`));
 assert.equal(candidates.status,200,candidates.text);assert.ok(candidates.body.length>0);
 const specialist=String(candidates.body[0].id),scheduledAt=new Date(Date.now()+86400000).toISOString().slice(0,10)+' 10:00:00';
 for(const vehicleId of vehicleIds){
  const scheduled=await fixture.auth(fixture.api.post('/api/deliveries')).send({saleId,vehicleId,deliverySpecialistId:specialist,scheduledAt,deliveryLocation:'Agence fictive'});
  assert.equal(scheduled.status,201,`${vehicleId}: ${scheduled.text}`);
 }
 const[deliveries]=await pool.execute<RowDataPacket[]>("SELECT id,vehicle_id,status FROM deliveries WHERE sale_id=? AND status<>'cancelled' ORDER BY vehicle_id",[saleId]);
 assert.deepEqual(deliveries.map(row=>[String(row.vehicle_id),row.status]),[...vehicleIds].sort((a,b)=>Number(a)-Number(b)).map(id=>[id,'planned']));
 const[financial]=await pool.execute<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM invoices WHERE sale_id=? AND status<>'cancelled') invoices,(SELECT COUNT(*) FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.sale_id=?) payments",[saleId,saleId]);
 assert.equal(Number(financial[0]!.invoices),1);assert.equal(Number(financial[0]!.payments),2);
 const duplicate=await fixture.auth(fixture.api.post('/api/deliveries')).send({saleId,vehicleId:vehicleIds[0],deliverySpecialistId:specialist,scheduledAt});
 assert.equal(duplicate.status,409,duplicate.text);
});
