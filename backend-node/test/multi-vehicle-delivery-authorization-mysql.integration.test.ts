import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {lockActiveSaleInvoice} from '../src/modules/billing/sale-financial-gate.js';
import {createMultiVehiclePayableFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_DELIVERY_AUTHORIZATION_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI autorisation de solde : exposition globale, garde et reprise idempotente',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehiclePayableFixture();
 const{saleId,invoiceId}=fixture;
 const[before]=await pool.execute<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM invoices x WHERE x.sale_id=i.sale_id AND x.status<>'cancelled') invoice_count,(SELECT COUNT(*) FROM payments p WHERE p.invoice_id=i.id) payment_count FROM invoices i WHERE i.id=? AND i.sale_id=?",[invoiceId,saleId]);
 assert.equal(before.length,1);assert.ok(Number(before[0]!.balance_due)>0);assert.equal(Number(before[0]!.invoice_count),1);
 const gate=await pool.getConnection();
 try{await assert.rejects(()=>lockActiveSaleInvoice(gate,saleId,'delivery'),(error:unknown)=>typeof error==='object'&&error!==null&&'status' in error&&error.status===409)}finally{gate.release()}
 const body={saleId,clientRequestId:randomUUID(),reason:'Autorisation fictive du solde global multivéhicule',guaranteeType:'Engagement fictif',balanceDueDate:new Date(Date.now()+45*86400000).toISOString().slice(0,10)};
 const authorized=await fixture.auth(fixture.api.post('/api/delivery/financial-authorizations')).send(body);
 assert.ok([200,201].includes(authorized.status),authorized.text);assert.equal(authorized.body.status,'AUTHORIZED');assert.equal(Number(authorized.body.current_balance_due),Number(before[0]!.balance_due));
 const replay=await fixture.auth(fixture.api.post('/api/delivery/financial-authorizations')).send(body);
 assert.equal(replay.status,200,replay.text);assert.equal(String(replay.body.id),String(authorized.body.id));
 const cleared=await pool.getConnection();try{const eligibility=await lockActiveSaleInvoice(cleared,saleId,'delivery');assert.equal(eligibility.financiallyCleared,false);assert.equal(eligibility.coveredByAuthorization,true)}finally{cleared.release()}
 const[after]=await pool.execute<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM invoices x WHERE x.sale_id=i.sale_id AND x.status<>'cancelled') invoice_count,(SELECT COUNT(*) FROM payments p WHERE p.invoice_id=i.id) payment_count FROM invoices i WHERE i.id=?",[invoiceId]);
 assert.equal(Number(after[0]!.balance_due),Number(before[0]!.balance_due));assert.equal(Number(after[0]!.invoice_count),1);assert.equal(Number(after[0]!.payment_count),Number(before[0]!.payment_count));
});
