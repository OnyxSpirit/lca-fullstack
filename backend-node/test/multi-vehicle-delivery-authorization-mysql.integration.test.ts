import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {lockActiveSaleInvoice} from '../src/modules/billing/sale-financial-gate.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';

test('VTE-MULTI autorisation de solde : exposition globale, garde et reprise idempotente',{
 skip:process.env.MULTI_VEHICLE_DELIVERY_AUTHORIZATION_TEST!=='1',timeout:120000,
},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const db=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync('/tmp/lca-finres-qual-root-20261209','utf8').trim(),database:process.env.DB_NAME});
 try{
  const saleId='32',invoiceId='148';
  const[before]=await db.query<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM invoices x WHERE x.sale_id=i.sale_id AND x.status<>'cancelled') invoice_count,(SELECT COUNT(*) FROM payments p WHERE p.invoice_id=i.id) payment_count FROM invoices i WHERE i.id=? AND i.sale_id=?",[invoiceId,saleId]);assert.equal(before.length,1);assert.ok(Number(before[0]!.balance_due)>0);assert.equal(Number(before[0]!.invoice_count),1);
  const[prior]=await db.query<RowDataPacket[]>("SELECT id FROM delivery_financial_authorizations WHERE sale_id=? AND status='AUTHORIZED'",[saleId]);
  if(!prior.length){const gate=await pool.getConnection();try{await assert.rejects(()=>lockActiveSaleInvoice(gate,saleId,'delivery'),(error:unknown)=>typeof error==='object'&&error!==null&&'status' in error&&error.status===409)}finally{gate.release()}}
  const token=issueTestAccessToken({userId:'185',email:'b31-http-admin-2b32ca63aee1@test.local',agencyId:'1',permissions:[{code:'delivery.financial_override.authorize',scope:'AGENCY'}]});
  const body={saleId,clientRequestId:'316e5ee4-734d-4e29-9c61-3f38212a75bc',reason:'Autorisation fictive du solde global multivéhicule',guaranteeType:'Engagement fictif',balanceDueDate:'2027-01-31'};
  const authorized=await request(createApp()).post('/api/delivery/financial-authorizations').set('Authorization',`Bearer ${token}`).send(body);assert.ok([200,201].includes(authorized.status),JSON.stringify(authorized.body));assert.equal(authorized.body.status,'AUTHORIZED');assert.equal(Number(authorized.body.current_balance_due),Number(before[0]!.balance_due));
  const replay=await request(createApp()).post('/api/delivery/financial-authorizations').set('Authorization',`Bearer ${token}`).send(body);assert.equal(replay.status,200,JSON.stringify(replay.body));assert.equal(String(replay.body.id),String(authorized.body.id));
  const cleared=await pool.getConnection();try{const eligibility=await lockActiveSaleInvoice(cleared,saleId,'delivery');assert.equal(eligibility.financiallyCleared,false);assert.equal(eligibility.coveredByAuthorization,true)}finally{cleared.release()}
  const[after]=await db.query<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM invoices x WHERE x.sale_id=i.sale_id AND x.status<>'cancelled') invoice_count,(SELECT COUNT(*) FROM payments p WHERE p.invoice_id=i.id) payment_count FROM invoices i WHERE i.id=?",[invoiceId]);assert.equal(Number(after[0]!.balance_due),Number(before[0]!.balance_due));assert.equal(Number(after[0]!.invoice_count),1);assert.equal(Number(after[0]!.payment_count),Number(before[0]!.payment_count));
 }finally{await db.end();await pool.end()}
});
