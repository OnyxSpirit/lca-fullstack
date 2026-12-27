import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {createMultiVehicleDeliveredFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_RESTITUTIONS_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI restitutions : client 360, ventes/VIN distincts et export CSV français',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleDeliveredFixture();
 const{saleId,customerId,vehicleIds}=fixture;
 const[proforma]=await pool.execute<ResultSetHeader>("INSERT INTO proformas(customer_id,agency_id,responsible_user_id,created_by,status,valid_until) VALUES(?,?,?,?,'draft',DATE_ADD(CURDATE(),INTERVAL 30 DAY))",[customerId,fixture.agencyId,fixture.actor.userId,fixture.actor.userId]);
 const proformaId=String(proforma.insertId);
 const customer=await fixture.auth(fixture.api.get(`/api/customers/${customerId}/360`));assert.equal(customer.status,200,customer.text);
 const vehicles=Array.isArray(customer.body.vehicles)?customer.body.vehicles:customer.body.vehicles.items;
 const ids=new Set(vehicles.map((vehicle:{id:string})=>String(vehicle.id)));
 for(const vehicleId of vehicleIds)assert.ok(ids.has(vehicleId),`VIN ${vehicleId} absent du client 360`);
 const customerSales=Array.isArray(customer.body.sales)?customer.body.sales:customer.body.sales.items;
 assert.equal(customerSales.filter((sale:{id:string})=>String(sale.id)===saleId).length,1);
 const other=await createMysqlActor({label:`Lecture ${fixture.suffix}`,agencyId:fixture.agencyId,permissions:[{code:'sales.view',scope:'OWN'}]});
 const ownRead=await fixture.api.get(`/api/sales/${saleId}`).set('Authorization',`Bearer ${other.accessToken}`);assert.equal(ownRead.status,404,ownRead.text);
 const agencyReader=await createMysqlActor({label:`Agence ${fixture.suffix}`,agencyId:fixture.agencyId,permissions:[{code:'sales.view',scope:'AGENCY'}]});
 const agencyRead=await fixture.api.get(`/api/sales/${saleId}`).set('Authorization',`Bearer ${agencyReader.accessToken}`);assert.equal(agencyRead.status,200,agencyRead.text);
 const[foreignAgency]=await pool.execute<ResultSetHeader>('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[fixture.concessionId,`Agence étrangère ${fixture.suffix}`,`MQF${fixture.suffix}`]);
 const foreign=await createMysqlActor({label:`Étranger ${fixture.suffix}`,agencyId:String(foreignAgency.insertId),permissions:['sales.view','vehicles.view','proformas.view','billing.invoice.view','delivery.view','customers.view'].map(code=>({code,scope:'AGENCY'}))});
 const[delivery]=await pool.execute<RowDataPacket[]>('SELECT id FROM deliveries WHERE sale_id=? ORDER BY id LIMIT 1',[saleId]);assert.equal(delivery.length,1);
 const[invoice]=await pool.execute<RowDataPacket[]>('SELECT id FROM invoices WHERE sale_id=? ORDER BY id LIMIT 1',[saleId]);assert.equal(invoice.length,1);
 for(const path of [`/api/sales/${saleId}`,`/api/vehicles/${vehicleIds[0]}`,`/api/proformas/${proformaId}`,`/api/invoices/${invoice[0]!.id}`,`/api/deliveries/${delivery[0]!.id}`,`/api/customers/${customerId}/360`]){
  const denied=await fixture.api.get(path).set('Authorization',`Bearer ${foreign.accessToken}`);assert.ok([403,404].includes(denied.status),`${path}: ${denied.text}`);
 }
 const year=new Date().getFullYear(),from=`${year}-01-01`,to=`${year+1}-12-31`;
 const[expected]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) sales_count,COALESCE(SUM((SELECT COUNT(*) FROM sale_items si WHERE si.sale_id=s.id AND si.vehicle_id IS NOT NULL)),0) vehicles_sold,COALESCE(SUM(s.total),0) revenue FROM sales s WHERE DATE(s.sold_at) BETWEEN ? AND ? AND s.agency_id=? AND s.status IN ('confirmed','preparation','ready_for_delivery','delivered')",[from,to,fixture.agencyId]);
 const[delivered]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) n FROM deliveries WHERE agency_id=? AND status='delivered' AND DATE(delivered_at) BETWEEN ? AND ?",[fixture.agencyId,from,to]);
 const report=await fixture.auth(fixture.api.get('/api/reports/sales').query({from,to}));assert.equal(report.status,200,report.text);
 assert.equal(report.body.sales_count,Number(expected[0]!.sales_count));assert.equal(report.body.vehicles_sold,Number(expected[0]!.vehicles_sold));assert.equal(report.body.vehicles_delivered,Number(delivered[0]!.n));assert.equal(report.body.revenue,Number(expected[0]!.revenue));assert.ok(report.body.vehicles_sold>report.body.sales_count);
 const csv=await fixture.auth(fixture.api.get('/api/reports/export').query({section:'sales',from,to}));assert.equal(csv.status,200,csv.text);assert.match(csv.headers['content-type'],/text\/csv/);assert.match(csv.text,/Nombre de ventes/);assert.match(csv.text,/Véhicules vendus/);assert.match(csv.text,/Véhicules livrés/);assert.match(csv.headers['content-disposition'],/reporting-ventes-/);
});
