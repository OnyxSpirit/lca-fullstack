import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {createMultiVehicleDeliveredFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_DELIVERY_PROOF_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI PV : contenu propre au VIN et rejeu de signature sans doublon',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleDeliveredFixture();
 const[deliveries]=await pool.execute<RowDataPacket[]>("SELECT d.id,v.vin,d.vehicle_id,d.sale_id FROM deliveries d JOIN vehicles v ON v.id=d.vehicle_id WHERE d.sale_id=? AND d.status='delivered' ORDER BY d.vehicle_id",[fixture.saleId]);
 assert.equal(deliveries.length,3);
 for(const delivery of deliveries){
  const[archives]=await pool.execute<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`delivery:${delivery.id}:finalized:v2`]);assert.equal(archives.length,1);
  const pdf=await readDocumentFile(String(archives[0]!.file_url),archives[0]!.file_hash);
  const extracted=spawnSync('pdftotext',['-layout','-','-'],{input:pdf,maxBuffer:2_000_000});assert.equal(extracted.status,0,extracted.stderr.toString());
  const text=extracted.stdout.toString('utf8');assert.ok(text.includes(String(delivery.vin)),`PV ${delivery.id} sans VIN`);
  for(const other of deliveries.filter(row=>row.id!==delivery.id))assert.ok(!text.includes(String(other.vin)),`PV ${delivery.id} contient le VIN ${other.vin}`);
 }
 const first=deliveries[0]!;
 const replay=await fixture.auth(fixture.api.post(`/api/deliveries/${first.id}/sign`)).send({signerName:'Réceptionnaire 1',consentText:'PV officiel signé manuscritement après remise',mileageAtDelivery:1});
 assert.equal(replay.status,200,replay.text);
 const[counts]=await pool.execute<RowDataPacket[]>("SELECT (SELECT COUNT(*) FROM delivery_signatures WHERE delivery_id=?) signatures,(SELECT COUNT(*) FROM documents WHERE source_key=?) archives",[first.id,`delivery:${first.id}:finalized:v2`]);
 assert.equal(Number(counts[0]!.signatures),1);assert.equal(Number(counts[0]!.archives),1);
});
