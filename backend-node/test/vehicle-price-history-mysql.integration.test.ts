import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import supertest from 'supertest';
import type{ResultSetHeader,RowDataPacket}from'mysql2/promise';
import{createApp}from'../src/app.js';
import{pool,query}from'../src/config/database.js';
import{ensureMysqlHttpAdministrator}from'./helpers/mysql-auth-session-fixture.js';

const enabled=process.env.LCA_VEHICLE_PRICE_HISTORY_HTTP_TEST==='1';
if(enabled)after(async()=>pool.end());

test('VNVO-03 HTTP/MySQL : seul un prix effectivement modifié produit un événement',{skip:!enabled,timeout:60_000},async()=>{
 const admin=await ensureMysqlHttpAdministrator(['vehicles.view','vehicles.update','vehicles.financials.view']);
 const suffix=randomUUID().replaceAll('-','').slice(0,10);
 const [created]=await pool.execute<ResultSetHeader>("INSERT INTO vehicles(agency_id,stock_number,vin,identity_brand,identity_model,commercial_origin,is_commercial_stock,status,sale_price,minimum_price) VALUES(?,?,?,?,?,'CONCESSION',TRUE,'available',?,?)",[admin.agencyId,`PRIX-${suffix}`,`PRIX${suffix}`.padEnd(17,'7'),'Marque fictive','Modèle fictif',8500000,8000000]);
 const id=String(created.insertId),api=supertest(createApp()),patch=(body:object)=>api.patch(`/api/vehicles/${id}`).set('Authorization',`Bearer ${admin.accessToken}`).send(body),count=async()=>Number((await query<RowDataPacket[]>('SELECT COUNT(*) total FROM vehicle_price_history WHERE vehicle_id=?',[id]))[0]!.total);
 assert.equal(await count(),0);
 let response=await patch({salePrice:8500000,minimumPrice:8000000});assert.equal(response.status,200,response.text);assert.equal(await count(),0);
 response=await patch({salePrice:8400000});assert.equal(response.status,200,response.text);assert.equal(await count(),1);
 response=await patch({minimumPrice:7900000});assert.equal(response.status,200,response.text);assert.equal(await count(),2);
 const history=await query<RowDataPacket[]>('SELECT old_sale_price,new_sale_price,old_minimum_price,new_minimum_price FROM vehicle_price_history WHERE vehicle_id=? ORDER BY id',[id]);
 assert.deepEqual(history.map(row=>[Number(row.old_sale_price),Number(row.new_sale_price),Number(row.old_minimum_price),Number(row.new_minimum_price)]),[[8500000,8400000,8000000,8000000],[8400000,8400000,8000000,7900000]]);
 const concurrent=await Promise.all([patch({salePrice:8300000}),patch({salePrice:8300000})]);
 assert.deepEqual(concurrent.map(item=>item.status),[200,200],concurrent.map(item=>item.text).join('\n'));
 assert.equal(await count(),3,'Deux PATCH simultanés identiques ne créent qu’une variation');
 const finalHistory=await query<RowDataPacket[]>('SELECT old_sale_price,new_sale_price,old_minimum_price,new_minimum_price FROM vehicle_price_history WHERE vehicle_id=? ORDER BY id',[id]);
 assert.deepEqual(finalHistory.slice(0,2),history);
 assert.deepEqual([Number(finalHistory[2]!.old_sale_price),Number(finalHistory[2]!.new_sale_price)],[8400000,8300000]);
});
