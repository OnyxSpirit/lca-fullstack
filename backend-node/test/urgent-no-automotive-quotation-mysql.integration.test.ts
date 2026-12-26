import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import supertest from 'supertest';
import type {RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {bootstrapDatabase} from '../src/scripts/database-bootstrap.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.URGENT_AUTOMOTIVE_QUOTATION_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('LCA-06 API devis automobile en lecture historique seule, pro forma et vente directe préservées',{skip:!enabled,timeout:300000},async()=>{
 assert.match(process.env.DB_NAME??'',/isolated|test|multi_api_|integrations/i);
 assert.ok((await bootstrapDatabase()).version>=185);
 const [agency]=await query<RowDataPacket[]>('SELECT id FROM agencies ORDER BY id LIMIT 1');assert.ok(agency);
 const actor=await createMysqlActor({label:'Devis automobile neutralisé',agencyId:String(agency.id),permissions:[
  {code:'quotations.create',scope:'AGENCY'},{code:'quotations.update',scope:'AGENCY'},
  {code:'quotations.validate',scope:'AGENCY'},{code:'quotations.cancel',scope:'AGENCY'},
  {code:'sales.create',scope:'AGENCY'},{code:'proformas.create',scope:'AGENCY'},
 ]});
 const api=supertest(createApp()),auth=(call:supertest.Test)=>call.set('Authorization',`Bearer ${actor.accessToken}`);
 for(const call of [
  api.post('/api/quotations').send({}),
  api.patch('/api/quotations/1').send({}),
  api.post('/api/quotations/1/validate').send({}),
  api.post('/api/quotations/1/cancel').send({}),
  api.post('/api/sales').send({quotationId:'1'}),
  api.post('/api/proformas').send({sourceQuotationId:'1'}),
 ]){
  const response=await auth(call);assert.equal(response.status,410,response.text);
 }
 const directSale=await auth(api.post('/api/sales').send({}));assert.notEqual(directSale.status,410);
 const directProforma=await auth(api.post('/api/proformas').send({}));assert.notEqual(directProforma.status,410);
});
