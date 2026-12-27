import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMultiVehicleCommercialFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_PROFORMA_CONVERSION_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI pro forma émise 2+1 : conversion fidèle, VIN uniques et seconde conversion refusée',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleCommercialFixture();
 const vehicleIds=fixture.vehicleIds,models=fixture.commercialModelIds;
 const[versions]=await pool.execute<RowDataPacket[]>('SELECT version_id FROM commercial_models WHERE id IN (?,?) ORDER BY id',models);assert.equal(versions.length,2);
 const extra=await fixture.auth(fixture.api.post('/api/vehicles')).send({agencyId:fixture.agencyId,locationId:fixture.locationId,vin:`MP${fixture.suffix}`.padEnd(17,'0'),brand:'Marque fictive',model:'Modèle fictif',vehicleType:'new',status:'available',purchasePrice:7000000,salePrice:11000000,catalogPrice:12000000});
 assert.equal(extra.status,201,extra.text);const extraVehicleId=String(extra.body.id);
 await pool.execute('UPDATE vehicles SET version_id=? WHERE id=?',[versions[1]!.version_id,extraVehicleId]);
 const validUntil=new Date(Date.now()+45*86400000).toISOString().slice(0,10);
 const proforma=await fixture.auth(fixture.api.post('/api/proformas')).send({customerId:fixture.customerId,validUntil,clientRequestId:randomUUID(),items:[{commercialModelId:models[0],quantity:2,unitPrice:11000000.01,discount:0.01},{commercialModelId:models[1],quantity:1,unitPrice:11000000,discount:0}]});
 assert.equal(proforma.status,201,proforma.text);const proformaId=String(proforma.body.id);
 const issued=await fixture.auth(fixture.api.post(`/api/proformas/${proformaId}/issue`));assert.equal(issued.status,200,issued.text);
 const[before]=await pool.execute<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total FROM proformas WHERE id=?',[proformaId]);
 const conversion={customerId:fixture.customerId,agencyId:fixture.agencyId,sourceProformaId:proformaId,idempotencyKey:randomUUID(),items:vehicleIds.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))};
 const wrongModel=await fixture.auth(fixture.api.post('/api/sales')).send({...conversion,idempotencyKey:randomUUID(),items:[vehicleIds[0],vehicleIds[2],extraVehicleId].map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
 assert.equal(wrongModel.status,409,wrongModel.text);
 const created=await fixture.auth(fixture.api.post('/api/sales')).send(conversion);assert.equal(created.status,201,created.text);const saleId=String(created.body.id??created.body.saleId);
 const[after]=await pool.execute<RowDataPacket[]>('SELECT source_proforma_id,subtotal,discount_total,tax_total,total FROM sales WHERE id=?',[saleId]);assert.equal(String(after[0]!.source_proforma_id),proformaId);
 for(const column of ['subtotal','discount_total','tax_total','total'])assert.equal(Number(after[0]![column]),Number(before[0]![column]),column);
 const[lines]=await pool.execute<RowDataPacket[]>('SELECT si.vehicle_id,si.source_proforma_item_id,si.commercial_group_ref,v.version_id FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=? ORDER BY v.version_id,si.vehicle_id',[saleId]);
 assert.deepEqual(lines.map(line=>String(line.version_id)),[String(versions[0]!.version_id),String(versions[0]!.version_id),String(versions[1]!.version_id)]);assert.ok(lines.every(line=>line.source_proforma_item_id&&line.commercial_group_ref));
 const duplicate=await fixture.auth(fixture.api.post('/api/sales')).send({...conversion,idempotencyKey:randomUUID()});assert.equal(duplicate.status,409,duplicate.text);
 const[original]=await pool.execute<RowDataPacket[]>('SELECT status,total FROM proformas WHERE id=?',[proformaId]);assert.equal(original[0]!.status,'issued');assert.equal(Number(original[0]!.total),Number(before[0]!.total));
});
