import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {archiveInvoice} from '../src/modules/documents/business-document.service.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {installFictitiousDocumentMarks} from './helpers/mandatory-document-mark-fixture.js';

const enabled=process.env.FINALISATION_SALE_PAYMENTS_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());
const insert=async(sql:string,values:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,values))[0].insertId);

test('FIN vente : facture soldée et historique paginé des règlements réels',{skip:!enabled,timeout:120000},async()=>{
  assert.match(String(process.env.DB_NAME),/lca_fin01_test|lca_goal04_upgrade_test|isolated|integrations/i);
  const suffix=randomUUID().slice(0,8),concession=await insert('INSERT INTO concessions(code,name) VALUES(?,?)',[`V${suffix}`,'Concession de qualification vente']),agency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`VA${suffix}`,'Agence de qualification vente']);
  const actor=await createMysqlActor({label:'Qualification règlements vente',agencyId:agency,permissions:['sales.view','billing.invoice.view','billing.payment.view','billing.payment.collect','document.signature.apply','stamp.use'].map(code=>({code,scope:'AGENCY' as const}))});
  await installFictitiousDocumentMarks({agencyId:agency,actorId:actor.userId,roleId:actor.roleId,types:[['INVOICE','issued'],['PAYMENT_RECEIPT','confirmed']]});
  const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`VC${suffix}`,agency,'Client','Vente',actor.userId]);
  const vehicle=await insert("INSERT INTO vehicles(agency_id,vin,status,identity_brand,identity_model) VALUES(?,?,'sold','Marque','Modèle')",[agency,`VF1VENTE${suffix.toUpperCase()}`]);
  const sale=await insert("INSERT INTO sales(sale_number,customer_id,agency_id,status,created_by) VALUES(?,?,?,'confirmed',?)",[`VEN-${suffix}`,customer,agency,actor.userId]);
  await pool.execute('INSERT INTO sale_items(sale_id,vehicle_id,description) VALUES(?,?,?)',[sale,vehicle,'Véhicule de qualification']);
  const invoice=await insert("INSERT INTO invoices(invoice_number,customer_id,agency_id,sale_id,invoice_type,status,issue_date,subtotal,tax_total,total,amount_paid,balance_due,currency_code,created_by) VALUES(?,?,?,?,'vehicle','issued',CURDATE(),100000,18000,118000,0,118000,'XAF',?)",[`FAC-V-${suffix}`,customer,agency,sale,actor.userId]);
  await pool.execute('INSERT INTO invoice_items(invoice_id,vehicle_id,description,quantity,unit_price,tax_rate,tax_amount,line_total) VALUES(?,?,?,1,100000,18,18000,100000)',[invoice,vehicle,'Véhicule de qualification']);
  await archiveInvoice(invoice,actor.userId);
  const [method]=await query<RowDataPacket[]>("SELECT id FROM payment_methods WHERE code='CASH'");assert.ok(method);
  const treasury=await insert("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,?,'CASH','XAF',?)",[concession,agency,`CV${suffix}`,'Caisse vente de qualification',actor.userId]);
  await pool.execute('INSERT INTO treasury_flow_configurations(concession_id,is_ready,activated_at,activated_by) VALUES(?,TRUE,NOW(),?)',[concession,actor.userId]);
  await pool.execute('INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,created_by,updated_by) VALUES(?,?,?,?,?,?)',[concession,agency,method.id,treasury,actor.userId,actor.userId]);
  const api=request(createApp()),auth=(call:request.Test)=>call.set('Authorization',`Bearer ${actor.accessToken}`);
  const payment=await auth(api.post(`/api/invoices/${invoice}/payments`)).send({paymentMethodId:String(method.id),treasuryAccountId:treasury,amount:118000,idempotencyKey:`VEN-${suffix}`});assert.equal(payment.status,201,payment.text);
  const [bill]=await query<RowDataPacket[]>('SELECT status,amount_paid,balance_due FROM invoices WHERE id=?',[invoice]);assert.deepEqual([bill.status,Number(bill.amount_paid),Number(bill.balance_due)],['paid',118000,0]);
  const [saleRow]=await query<RowDataPacket[]>('SELECT balance_due FROM sales WHERE id=?',[sale]);assert.equal(Number(saleRow.balance_due),0);
  const detail=await auth(api.get(`/api/sales/${sale}`));assert.equal(detail.status,200,detail.text);assert.equal(Number(detail.body.invoice_amount_paid),118000);assert.equal(Number(detail.body.invoice_balance_due),0);
  const history=await auth(api.get(`/api/invoices/${invoice}/payments`)).query({page:1,pageSize:10});assert.equal(history.status,200,history.text);assert.equal(history.body.total,1);assert.equal(String(history.body.items[0].id),String(payment.body.id));assert.equal(Number(history.body.items[0].amount),118000);
});
