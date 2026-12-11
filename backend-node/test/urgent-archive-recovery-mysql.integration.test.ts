import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {after,test} from 'node:test';
import supertest from 'supertest';
import type {RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {issueMysqlAccessToken} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.URGENT_ARCHIVE_RECOVERY_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('LCA-10 — reprise d’un reçu absent sans second règlement ni mouvement',{skip:!enabled,timeout:30000},async()=>{
 assert.equal(process.env.DB_NAME,'lca_multi_api_20261210');
 const [user]=await query<RowDataPacket[]>('SELECT id,email,agency_id FROM users WHERE id=185');assert.ok(user);
 const session=await issueMysqlAccessToken({userId:String(user.id),email:String(user.email),agencyId:String(user.agency_id),twoFactorVerified:true});
 const [payment]=await query<RowDataPacket[]>("SELECT p.id,p.invoice_id,p.amount,p.status,d.id document_id FROM payments p LEFT JOIN documents d ON d.source_key=CONCAT('payment:',p.id,':confirmed:v1') WHERE p.id=36");assert.ok(payment,'Le règlement fictif de qualification est requis');
 const before=await query<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM payments WHERE invoice_id=i.id) payments,(SELECT COUNT(*) FROM treasury_movements WHERE source_type='PAYMENT' AND source_id=?) movements FROM invoices i WHERE i.id=?",[payment.id,payment.invoice_id]);
 const api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${session.accessToken}`);
 const recovered=await auth(api.post(`/api/payments/${payment.id}/receipt/archive`)).send({});assert.equal(recovered.status,200,recovered.text);assert.equal(recovered.body.created,payment.document_id==null);
 const replay=await auth(api.post(`/api/payments/${payment.id}/receipt/archive`)).send({});assert.equal(replay.status,200,replay.text);assert.equal(replay.body.created,false);
 const [document]=await query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`payment:${payment.id}:confirmed:v1`]);assert.ok(document);
 const pdf=await readDocumentFile(String(document.file_url),String(document.file_hash));assert.equal(pdf.subarray(0,4).toString(),'%PDF');assert.match(String(spawnSync('pdftotext',['-','-'],{input:pdf}).stdout),/REÇU|Reçu|RÈGLEMENT|Règlement/);
 const after=await query<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM payments WHERE invoice_id=i.id) payments,(SELECT COUNT(*) FROM treasury_movements WHERE source_type='PAYMENT' AND source_id=?) movements FROM invoices i WHERE i.id=?",[payment.id,payment.invoice_id]);assert.deepEqual(after,before);
});
