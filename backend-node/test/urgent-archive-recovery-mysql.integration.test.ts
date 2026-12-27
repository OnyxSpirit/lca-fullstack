import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {after,test} from 'node:test';
import supertest from 'supertest';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {readDocumentFile} from '../src/modules/documents/document-storage.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {installFictitiousDocumentMarks} from './helpers/mandatory-document-mark-fixture.js';

const enabled=process.env.URGENT_ARCHIVE_RECOVERY_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('LCA-10 — reprise d’un reçu absent sans second règlement ni mouvement',{skip:!enabled,timeout:30000},async()=>{
 assert.match(process.env.DB_NAME??'',/test|isolated|integrations/i);
 const suffix=randomUUID().replaceAll('-','').slice(0,12);
 const insert=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const concession=await insert('INSERT INTO concessions(code,name) VALUES(?,?)',[`AR${suffix}`,'Concession de qualification archivage']);
 const agency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`ARA${suffix}`,'Agence de qualification archivage']);
 const actor=await createMysqlActor({label:'Reprise reçu',agencyId:agency,permissions:['billing.invoice.view','billing.payment.view','billing.payment.collect','document.signature.apply','stamp.use'].map(code=>({code,scope:'AGENCY' as const}))});
 await installFictitiousDocumentMarks({agencyId:agency,actorId:actor.userId,roleId:actor.roleId,types:[['PAYMENT_RECEIPT','confirmed']]});
 const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`ARC${suffix}`,agency,'Client','Archivage',actor.userId]);
 const invoice=await insert("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,total,amount_paid,balance_due,currency_code,created_by) VALUES(?,?,?,'manual','partially_paid',CURDATE(),10000,10000,4000,6000,'XAF',?)",[`ARF${suffix}`,customer,agency,actor.userId]);
 const [method]=await query<RowDataPacket[]>("SELECT id FROM payment_methods WHERE code='CASH'");assert.ok(method);
 const account=await insert("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,?,'CASH','XAF',?)",[concession,agency,`ART${suffix}`,'Caisse de qualification archivage',actor.userId]);
 const paymentId=await insert("INSERT INTO payments(payment_number,invoice_id,customer_id,payment_method_id,treasury_account_id,received_by,amount,payment_date,status,idempotency_key) VALUES(?,?,?,?,?,?,4000,CURDATE(),'confirmed',?)",[`ARR${suffix}`,invoice,customer,method.id,account,actor.userId,`AR${suffix}`]);
 await pool.execute("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,payment_method_id,source_type,source_id,event_type,created_by) VALUES(?,'IN',4000,'XAF',CURDATE(),'Règlement fictif',?,'PAYMENT',?,'COLLECTED',?)",[account,method.id,paymentId,actor.userId]);
 const [payment]=await query<RowDataPacket[]>("SELECT p.id,p.invoice_id,p.amount,p.status,d.id document_id FROM payments p LEFT JOIN documents d ON d.source_key=CONCAT('payment:',p.id,':confirmed:v1') WHERE p.id=?",[paymentId]);assert.ok(payment);assert.equal(payment.document_id,null);
 const before=await query<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM payments WHERE invoice_id=i.id) payments,(SELECT COUNT(*) FROM treasury_movements WHERE source_type='PAYMENT' AND source_id=?) movements FROM invoices i WHERE i.id=?",[payment.id,payment.invoice_id]);assert.deepEqual([Number(before[0]?.payments),Number(before[0]?.movements)],[1,1]);
 const api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${actor.accessToken}`);
 const recovered=await auth(api.post(`/api/payments/${payment.id}/receipt/archive`)).send({});assert.equal(recovered.status,200,recovered.text);assert.equal(recovered.body.created,true);
 const replay=await auth(api.post(`/api/payments/${payment.id}/receipt/archive`)).send({});assert.equal(replay.status,200,replay.text);assert.equal(replay.body.created,false);
 const [document]=await query<RowDataPacket[]>('SELECT file_url,file_hash FROM documents WHERE source_key=?',[`payment:${payment.id}:confirmed:v1`]);assert.ok(document);
 const pdf=await readDocumentFile(String(document.file_url),String(document.file_hash));assert.equal(pdf.subarray(0,4).toString(),'%PDF');assert.match(String(spawnSync('pdftotext',['-','-'],{input:pdf}).stdout),/REÇU|Reçu|RÈGLEMENT|Règlement/);
 const after=await query<RowDataPacket[]>("SELECT i.balance_due,(SELECT COUNT(*) FROM payments WHERE invoice_id=i.id) payments,(SELECT COUNT(*) FROM treasury_movements WHERE source_type='PAYMENT' AND source_id=?) movements FROM invoices i WHERE i.id=?",[payment.id,payment.invoice_id]);assert.deepEqual(after,before);
});
