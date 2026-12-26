import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import supertest from 'supertest';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.URGENT_SALE_EXACT_TOTAL_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());
const add=async(sql:string,params:unknown[]=[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);

test('LCA-03 — trois VIN : 41 500 000 HT et 49 343 500 TTC enregistrés',{skip:!enabled,timeout:30000},async()=>{
 assert.match(process.env.DB_NAME??'',/isolated|test|multi_api_|^lca_lab_integrations$/i);
 const suffix=randomUUID().replaceAll('-','').slice(0,10),concession=await add('INSERT INTO concessions(name,code) VALUES(?,?)',[`Vente TTC ${suffix}`,`TTC${suffix}`]),agency=await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,'Agence fictive',`ATTC${suffix}`]);
 const actor=await createMysqlActor({label:'Vente TTC fictive',agencyId:agency,permissions:[{code:'sales.create',scope:'AGENCY'}]});
 await pool.execute("INSERT INTO settings(scope_type,scope_id,setting_key,setting_value,updated_by) VALUES('agency',?,'billing.default_vat_rate',JSON_ARRAY(18.9),?)",[agency,actor.userId]);
 const customer=await add('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`CTTC${suffix}`,agency,'Client','Fictif',actor.userId]);
 const columns=await query<RowDataPacket[]>('SHOW COLUMNS FROM vehicles'),names=columns.filter(column=>column.Field!=='id'&&!String(column.Extra).includes('GENERATED')).map(column=>String(column.Field));
 const vehicles:string[]=[];
 for(const [index,source] of [45,52,53].entries()){
  const overrides:Record<string,unknown>={agency_id:agency,vin:`T${index}${randomUUID().replaceAll('-','').slice(0,15).toUpperCase()}`,stock_number:`TTC-${index}-${suffix}`,status:'available',is_commercial_stock:1,sale_price:index===2?11500000:15000000,catalog_price:index===2?11500000:15000000,minimum_price:0,purchase_price:7000000};
  const params=names.filter(name=>Object.hasOwn(overrides,name)).map(name=>overrides[name]);
  const expressions=names.map(name=>Object.hasOwn(overrides,name)?'?':`\`${name}\``).join(',');
  const vehicle=await add(`INSERT INTO vehicles(${names.map(name=>`\`${name}\``).join(',')}) SELECT ${expressions} FROM vehicles WHERE id=?`,[...params,source]);vehicles.push(vehicle);
 }
 const api=supertest(createApp()),body={agencyId:agency,customerId:customer,taxMode:'TAXABLE',priceInputMode:'HT',idempotencyKey:randomUUID(),items:vehicles.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))};
 const created=await api.post('/api/sales').set('Authorization',`Bearer ${actor.accessToken}`).send(body);assert.equal(created.status,201,created.text);
 const saleId=String(created.body.id??created.body.saleId),[sale]=await query<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total,tax_rate_snapshot,status FROM sales WHERE id=?',[saleId]);
 assert.deepEqual([Number(sale.subtotal),Number(sale.discount_total),Number(sale.tax_total),Number(sale.total),Number(sale.tax_rate_snapshot),sale.status],[41500000,0,7843500,49343500,18.9,'reserved']);
 const lines=await query<RowDataPacket[]>('SELECT line_total FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);assert.deepEqual(lines.map(line=>Number(line.line_total)),[17835000,17835000,13673500]);
});
