import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import supertest from 'supertest';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {bootstrapDatabase} from '../src/scripts/database-bootstrap.js';
import {issueMysqlAccessToken} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.URGENT_PAYMENT_DESTINATIONS_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('LCA-02 destinations centrales espèces et virement compatibles sur MySQL 8.4',{skip:!enabled,timeout:300000},async()=>{
 assert.match(process.env.DB_NAME??'',/isolated|test|multi_api_/i);
 assert.ok((await bootstrapDatabase()).version>=185);
 const [invoice]=await query<RowDataPacket[]>("SELECT id,agency_id,currency_code FROM invoices WHERE id=148 AND invoice_type='vehicle' AND status IN ('issued','partially_paid')");assert.ok(invoice,'Facture automobile fictive de qualification absente');
 const [agency]=await query<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=?',[invoice.agency_id]);assert.ok(agency);
 const suffix=randomUUID().slice(0,8),[bank]=await pool.execute<ResultSetHeader>("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,?,'BANK',?,1)",[agency.concession_id,invoice.agency_id,`LCA-URG-BANK-${suffix}`,'Banque centrale fictive',invoice.currency_code]);
 await pool.execute('INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,is_active,created_by,updated_by) VALUES(?,?,?,?,TRUE,1,1)',[agency.concession_id,invoice.agency_id,3,bank.insertId]);
 const [qualifiedActor]=await query<RowDataPacket[]>("SELECT u.id,u.email FROM users u JOIN user_signature_versions s ON s.user_id=u.id AND s.is_active=TRUE WHERE u.id=185 AND u.agency_id=?",[invoice.agency_id]);assert.ok(qualifiedActor,'Signataire fictif de qualification absent');
 const actor=await issueMysqlAccessToken({userId:String(qualifiedActor.id),email:String(qualifiedActor.email),agencyId:String(invoice.agency_id),twoFactorVerified:true});
 const api=supertest(createApp()),get=(method:number)=>api.get(`/api/invoices/${invoice.id}/payment-destinations?paymentMethodId=${method}`).set('Authorization',`Bearer ${actor.accessToken}`);
 const cash=await get(1);assert.equal(cash.status,200,cash.text);assert.ok(cash.body.items.length>0,cash.text);assert.ok(cash.body.items.every((item:any)=>item.accountType==='CASH'));
 const transfer=await get(3);assert.equal(transfer.status,200,transfer.text);assert.ok(transfer.body.items.some((item:any)=>item.id===String(bank.insertId)),transfer.text);assert.ok(transfer.body.items.every((item:any)=>['BANK','OTHER'].includes(item.accountType)));
 assert.ok(cash.body.items.every((item:any)=>item.id!==String(bank.insertId)));
 const unmapped=await get(2);assert.equal(unmapped.status,200,unmapped.text);assert.deepEqual(unmapped.body.items,[]);assert.match(unmapped.body.unavailableReason,/flux automatique actif/);
 const before=Number((await query<RowDataPacket[]>('SELECT balance_due FROM invoices WHERE id=?',[invoice.id]))[0]!.balance_due);
 const pay=async(paymentMethodId:number,treasuryAccountId:string)=>{
  const key=randomUUID(),body={paymentMethodId,treasuryAccountId,amount:1000,idempotencyKey:key,reference:paymentMethodId===3?`VIR-${key.slice(0,8)}`:undefined},response=await api.post(`/api/invoices/${invoice.id}/payments`).set('Authorization',`Bearer ${actor.accessToken}`).send(body);
  assert.equal(response.status,201,response.text);
  const replay=await api.post(`/api/invoices/${invoice.id}/payments`).set('Authorization',`Bearer ${actor.accessToken}`).send(body);assert.equal(replay.status,200,replay.text);
  const [row]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM payments WHERE invoice_id=? AND idempotency_key=?',[invoice.id,key]);assert.equal(Number(row.total),1);
 };
 await pay(1,String(cash.body.items[0].id));
 await pay(3,String(bank.insertId));
 const [after]=await query<RowDataPacket[]>('SELECT balance_due FROM invoices WHERE id=?',[invoice.id]);assert.equal(Number(after.balance_due),before-2000);
});
