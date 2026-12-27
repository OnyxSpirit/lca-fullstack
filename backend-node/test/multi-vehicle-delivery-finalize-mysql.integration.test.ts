import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {createMultiVehicleScheduledFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_DELIVERY_FINALIZE_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI livraison partielle puis complète : checklist et PV propres à chaque VIN',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleScheduledFixture();
 const{saleId,deliveryIds}=fixture;
 const[rows]=await pool.execute<RowDataPacket[]>('SELECT d.id,d.vehicle_id,d.sale_id,v.mileage FROM deliveries d JOIN vehicles v ON v.id=d.vehicle_id WHERE d.sale_id=? ORDER BY d.vehicle_id',[saleId]);
 assert.equal(rows.length,3);
 const firstId=String(rows[0]!.id);
 const premature=await fixture.auth(fixture.api.post(`/api/deliveries/${firstId}/sign`)).send({signerName:'Réceptionnaire fictif A',consentText:'PV manuscrit à signer',mileageAtDelivery:1});
 assert.equal(premature.status,409,premature.text);
 for(const row of rows){
  const id=String(row.id);assert.ok(deliveryIds.includes(id));
  for(const status of ['preparing','quality_control']){const changed=await fixture.auth(fixture.api.patch(`/api/deliveries/${id}/status`)).send({status});assert.equal(changed.status,200,`${id} ${status}: ${changed.text}`)}
  const[items]=await pool.execute<RowDataPacket[]>('SELECT ii.id FROM delivery_checklist_item_instances ii JOIN delivery_checklist_category_instances ci ON ci.id=ii.category_instance_id WHERE ci.delivery_id=?',[id]);
  assert.equal(items.length,1);
  const blocked=await fixture.auth(fixture.api.patch(`/api/deliveries/${id}/status`)).send({status:'ready'});assert.equal(blocked.status,409,blocked.text);
  const completed=await fixture.auth(fixture.api.patch(`/api/deliveries/${id}/checklist/${items[0]!.id}`)).send({completed:true});assert.equal(completed.status,200,completed.text);
  const ready=await fixture.auth(fixture.api.patch(`/api/deliveries/${id}/status`)).send({status:'ready'});assert.equal(ready.status,200,ready.text);
 }
 const readyList=await fixture.auth(fixture.api.get('/api/deliveries/group-ready'));
 assert.equal(readyList.status,200,readyList.text);assert.equal(readyList.body.filter((row:Record<string,unknown>)=>String(row.sale_id)===saleId).length,3);
 for(const[index,row]of rows.entries()){
  const id=String(row.id),mileage=Number(row.mileage)+index+1;
  const signed=await fixture.auth(fixture.api.post(`/api/deliveries/${id}/sign`)).send({signerName:`Réceptionnaire fictif ${index+1}`,consentText:'PV officiel signé manuscritement après remise',mileageAtDelivery:mileage});
  assert.equal(signed.status,200,`${id}: ${signed.text}`);
  const[archive]=await pool.execute<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`delivery:${id}:finalized:v2`]);assert.equal(archive.length,1);
  const pdf=await readDocumentFile(String(archive[0]!.file_url),archive[0]!.file_hash);assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  const[sale]=await pool.execute<RowDataPacket[]>('SELECT status FROM sales WHERE id=?',[saleId]);assert.equal(sale[0]!.status,index===rows.length-1?'delivered':'ready_for_delivery');
  const[delivered]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) n FROM deliveries WHERE sale_id=? AND status='delivered'",[saleId]);assert.equal(Number(delivered[0]!.n),index+1);
 }
 const[financial]=await pool.execute<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM invoices WHERE sale_id=? AND status<>'cancelled') invoices,(SELECT COUNT(*) FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.sale_id=?) payments",[saleId,saleId]);assert.equal(Number(financial[0]!.invoices),1);assert.equal(Number(financial[0]!.payments),2);
});
