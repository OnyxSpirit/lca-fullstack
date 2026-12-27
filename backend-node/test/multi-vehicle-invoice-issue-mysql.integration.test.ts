import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {createMultiVehicleInvoiceFixture,createMultiVehicleSaleFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_ISSUE_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI émission : snapshot VN/VO, archive PDF et facture unique',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleSaleFixture({vehicleCount:2,vehicleTypes:['new','used']});
 const{invoiceId}=await createMultiVehicleInvoiceFixture(fixture);
 const response=await fixture.auth(fixture.api.patch(`/api/invoices/${invoiceId}/status`)).send({status:'issued'});
 assert.equal(response.status,200,response.text);
 const[items]=await pool.execute<RowDataPacket[]>('SELECT ii.vehicle_id,ii.vehicle_nature_snapshot,v.vehicle_type FROM invoice_items ii JOIN vehicles v ON v.id=ii.vehicle_id WHERE ii.invoice_id=? ORDER BY ii.vehicle_id',[invoiceId]);
 assert.equal(items.length,2);
 for(const item of items)assert.equal(item.vehicle_nature_snapshot,item.vehicle_type==='new'?'NEW':'USED');
 const[archives]=await pool.execute<RowDataPacket[]>("SELECT file_url,file_hash FROM documents WHERE source_key=? AND is_archived=FALSE",[`invoice:${invoiceId}:issued:v2`]);
 assert.equal(archives.length,1);
 const pdf=await readDocumentFile(String(archives[0]!.file_url),archives[0]!.file_hash);
 assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 const second=await fixture.auth(fixture.api.patch(`/api/invoices/${invoiceId}/status`)).send({status:'issued'});
 assert.equal(second.status,200,second.text);
 const[stillOne]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) n FROM documents WHERE source_key=?",[`invoice:${invoiceId}:issued:v2`]);
 assert.equal(Number(stillOne[0]?.n),1);
});
