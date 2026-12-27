import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.MULTI_VEHICLE_API_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI API réelle : trois VIN, une vente, réservations atomiques et idempotence',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.match(process.env.DB_NAME??'',/^lca_[a-z0-9_]+$/);
 const suffix=randomUUID().slice(0,8).toUpperCase();
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const concession=await add('INSERT INTO concessions(name,code,currency_code) VALUES(?,?,?)',[`Vente fictive ${suffix}`,`MAPI${suffix}`,'XAF']);
 const agency=await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,`Agence ${suffix}`,`MAPI${suffix}`]);
 const otherAgency=await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,`Autre agence ${suffix}`,`MAPB${suffix}`]);
 const actor=await createMysqlActor({label:`Vente multivéhicule ${suffix}`,agencyId:agency,permissions:[
  'sales.create','sales.view','vehicles.create','vehicles.view','vehicles.update','vehicles.financials.view',
 ].map(code=>({code,scope:'AGENCY'}))});
 const customer=await add('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`MAP${suffix}`,agency,'Client','Fictif',actor.userId]);
 const location=await add("INSERT INTO vehicle_locations(agency_id,name,type,is_active) VALUES(?,?,'PARC',TRUE)",[agency,`Parc ${suffix}`]);
 const api=request(createApp()),auth=(call:request.Test)=>call.set('Authorization',`Bearer ${actor.accessToken}`);
 const vehicleIds:string[]=[];
 for(let index=0;index<3;index++){
  const vin=`MA${index}${suffix}`.padEnd(17,'0');
  const response=await auth(api.post('/api/vehicles')).send({agencyId:agency,locationId:location,vin,brand:'Marque fictive',model:'Modèle fictif',vehicleType:'new',status:'available',purchasePrice:7000000,salePrice:11000000,catalogPrice:12000000});
  assert.equal(response.status,201,response.text);vehicleIds.push(String(response.body.id));
 }
 const key=randomUUID(),body={customerId:customer,agencyId:agency,idempotencyKey:key,items:vehicleIds.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))};
 const created=await auth(api.post('/api/sales')).send(body);
 assert.equal(created.status,201,created.text);
 const saleId=String(created.body.id??created.body.saleId);assert.match(saleId,/^[1-9]\d*$/);
 const[lines]=await pool.execute<RowDataPacket[]>('SELECT si.vehicle_id,si.quantity,v.status FROM sale_items si JOIN vehicles v ON v.id=si.vehicle_id WHERE si.sale_id=? ORDER BY si.vehicle_id',[saleId]);
 assert.deepEqual(lines.map(row=>[String(row.vehicle_id),Number(row.quantity),row.status]),[...vehicleIds].sort((a,b)=>Number(a)-Number(b)).map(id=>[id,1,'reserved']));
 const[header]=await pool.execute<RowDataPacket[]>('SELECT subtotal,discount_total,tax_total,total FROM sales WHERE id=?',[saleId]);assert.equal(header.length,1);
 assert.ok(Number(header[0]!.subtotal)>0);
 assert.equal(Number(header[0]!.total),Number(header[0]!.subtotal)-Number(header[0]!.discount_total)+Number(header[0]!.tax_total));
 const[reservations]=await pool.execute<RowDataPacket[]>("SELECT vehicle_id FROM reservations WHERE sale_id=? AND status='confirmed' ORDER BY vehicle_id",[saleId]);
 assert.deepEqual(reservations.map(row=>String(row.vehicle_id)),[...vehicleIds].sort((a,b)=>Number(a)-Number(b)));
 const replay=await auth(api.post('/api/sales')).send(body);assert.equal(replay.status,201,replay.text);assert.equal(String(replay.body.id??replay.body.saleId),saleId);
 const[afterReplay]=await pool.execute<RowDataPacket[]>('SELECT COUNT(*) n FROM sale_items WHERE sale_id=?',[saleId]);assert.equal(Number(afterReplay[0]?.n),3);
 const duplicate=await auth(api.post('/api/sales')).send({...body,idempotencyKey:randomUUID(),items:[body.items[0],body.items[0]]});assert.equal(duplicate.status,400,duplicate.text);
 const reserved=await auth(api.post('/api/sales')).send({...body,idempotencyKey:randomUUID(),items:[body.items[0]]});assert.equal(reserved.status,409,reserved.text);
 const crossAgency=await auth(api.post('/api/sales')).send({...body,agencyId:otherAgency,idempotencyKey:randomUUID()});assert.equal(crossAgency.status,403,crossAgency.text);
});
