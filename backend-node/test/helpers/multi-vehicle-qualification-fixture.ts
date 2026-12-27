import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../../src/app.js';
import {pool} from '../../src/config/database.js';
import {createMysqlActor} from './mysql-auth-session-fixture.js';

export async function createMultiVehicleSaleFixture(options:{vehicleCount:2|3;vehicleTypes?:Array<'new'|'used'>}){
 assert.match(process.env.DB_NAME??'',/^lca_[a-z0-9_]+$/);
 const suffix=randomUUID().slice(0,8).toUpperCase();
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const concessionId=await add('INSERT INTO concessions(name,code,currency_code) VALUES(?,?,?)',[`Vente ${suffix}`,`MQC${suffix}`,'XAF']);
 const agencyId=await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concessionId,`Agence ${suffix}`,`MQA${suffix}`]);
 const actor=await createMysqlActor({label:`Vente ${suffix}`,agencyId,permissions:[
  'sales.create','sales.view','sales.confirm','sales.cancel','sales.update','sales.tax.override','vehicles.create','vehicles.view','vehicles.update','vehicles.financials.view',
  'billing.invoice.create','billing.invoice.view','billing.invoice.update','billing.invoice.issue','billing.invoice.cancel','billing.payment.collect','billing.payment.view','billing.payment.refund',
  'delivery.financial_override.authorize','delivery.schedule','delivery.view','delivery.prepare','delivery.complete',
  'delivery.checklist.view','delivery.checklist.manage','delivery.signature.capture','delivery.service.add','document.signature.apply','stamp.use',
  'proformas.create','proformas.view','proformas.issue','crm.prospect.create','crm.prospect.view','crm.prospect.assign','customers.create','customers.view','customers.history.view',
  'quotations.view','service.order.view','reporting.view','reporting.export',
 ].map(code=>({code,scope:'AGENCY'}))});
 const customerId=await add('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`MQ${suffix}`,agencyId,'Client','Fictif',actor.userId]);
 const locationId=await add("INSERT INTO vehicle_locations(agency_id,name,type,is_active) VALUES(?,?,'PARC',TRUE)",[agencyId,`Parc ${suffix}`]);
 const api=request(createApp()),auth=(call:request.Test)=>call.set('Authorization',`Bearer ${actor.accessToken}`);
 const vehicleIds:string[]=[];
 for(let index=0;index<options.vehicleCount;index++){
  const vin=`MV${index}${suffix}`.padEnd(17,'0');
  const response=await auth(api.post('/api/vehicles')).send({agencyId,locationId,vin,brand:'Marque fictive',model:'Modèle fictif',vehicleType:options.vehicleTypes?.[index]??'new',status:'available',purchasePrice:7000000,salePrice:11000000,catalogPrice:12000000});
  assert.equal(response.status,201,response.text);vehicleIds.push(String(response.body.id));
 }
 const sale=await auth(api.post('/api/sales')).send({customerId,agencyId,idempotencyKey:randomUUID(),items:vehicleIds.map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
 assert.equal(sale.status,201,sale.text);
 const saleId=String(sale.body.id??sale.body.saleId);
 const[physical]=await pool.execute<RowDataPacket[]>('SELECT vehicle_id,description,quantity,unit_price,discount,tax_rate,line_total FROM sale_items WHERE sale_id=? ORDER BY id',[saleId]);
 assert.equal(physical.length,options.vehicleCount);
 return{suffix,concessionId,agencyId,customerId,locationId,actor,api,auth,vehicleIds,saleId,physical};
}

export async function createMultiVehicleInvoiceFixture(sale:Awaited<ReturnType<typeof createMultiVehicleSaleFixture>>){
 const body={invoiceType:'vehicle',customerId:sale.customerId,saleId:sale.saleId,issueDate:new Date().toISOString().slice(0,10),idempotencyKey:randomUUID(),items:sale.physical.map(row=>({vehicleId:String(row.vehicle_id),description:String(row.description),quantity:1,unitPrice:Number(row.unit_price),discount:Number(row.discount)}))};
 const response=await sale.auth(sale.api.post('/api/invoices')).send(body);
 assert.equal(response.status,201,response.text);
 return{invoiceId:String(response.body.id),body};
}

export async function createMultiVehiclePayableFixture(vehicleCount:2|3=3){
 const sale=await createMultiVehicleSaleFixture({vehicleCount});
 const{invoiceId}=await createMultiVehicleInvoiceFixture(sale);
 const issued=await sale.auth(sale.api.patch(`/api/invoices/${invoiceId}/status`)).send({status:'issued'});
 assert.equal(issued.status,200,issued.text);
 const[methods]=await pool.execute<RowDataPacket[]>("SELECT id FROM payment_methods WHERE code='CASH' AND is_active=TRUE LIMIT 1");
 assert.equal(methods.length,1);
 const methodId=String(methods[0]!.id);
 const[account]=await pool.execute<ResultSetHeader>("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,?,'CASH','XAF',?)",[sale.concessionId,sale.agencyId,`MQT${sale.suffix}`,`Caisse ${sale.suffix}`,sale.actor.userId]);
 const treasuryAccountId=String(account.insertId);
 await pool.execute('INSERT INTO treasury_flow_configurations(concession_id,is_ready,activated_at,activated_by) VALUES(?,TRUE,NOW(),?)',[sale.concessionId,sale.actor.userId]);
 await pool.execute('INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,created_by,updated_by) VALUES(?,?,?,?,?,?)',[sale.concessionId,sale.agencyId,methodId,treasuryAccountId,sale.actor.userId,sale.actor.userId]);
 const destinations=await sale.auth(sale.api.get(`/api/invoices/${invoiceId}/payment-destinations?paymentMethodId=${methodId}`));
 assert.equal(destinations.status,200,destinations.text);
 assert.ok(destinations.body.items.some((item:{id:string})=>String(item.id)===treasuryAccountId));
 return{...sale,invoiceId,methodId,treasuryAccountId};
}

export async function createMultiVehicleClearedFixture(vehicleCount:2|3=3){
 const fixture=await createMultiVehiclePayableFixture(vehicleCount);
 const[invoice]=await pool.execute<RowDataPacket[]>('SELECT balance_due FROM invoices WHERE id=?',[fixture.invoiceId]);
 const total=Number(invoice[0]!.balance_due),first=1_000_000;
 for(const amount of [first,total-first]){
  const paid=await fixture.auth(fixture.api.post(`/api/invoices/${fixture.invoiceId}/payments`)).send({paymentMethodId:fixture.methodId,treasuryAccountId:fixture.treasuryAccountId,amount,idempotencyKey:randomUUID()});
  assert.equal(paid.status,201,paid.text);
 }
 for(const status of ['ordered','confirmed','preparation','ready_for_delivery']){
  const changed=await fixture.auth(fixture.api.patch(`/api/sales/${fixture.saleId}/status`)).send({status});
  assert.equal(changed.status,200,`${status}: ${changed.text}`);
 }
 return fixture;
}

export async function createMultiVehicleScheduledFixture(vehicleCount:2|3=3){
 const fixture=await createMultiVehicleClearedFixture(vehicleCount);
 const[category]=await pool.execute<ResultSetHeader>('INSERT INTO delivery_checklist_categories(concession_id,code,name,sort_order,is_active) VALUES(?,?,?,1,TRUE)',[fixture.concessionId,`MQK${fixture.suffix}`,'Contrôle fictif']);
 await pool.execute('INSERT INTO delivery_checklist_items(category_id,code,name,sort_order,is_mandatory,is_active) VALUES(?,?,?,1,TRUE,TRUE)',[category.insertId,`MQV${fixture.suffix}`,'VIN vérifié']);
 const candidates=await fixture.auth(fixture.api.get(`/api/deliveries/candidates/${fixture.saleId}/specialists`));
 assert.equal(candidates.status,200,candidates.text);assert.ok(candidates.body.some((item:{id:string})=>String(item.id)===fixture.actor.userId));
 const scheduledAt=new Date(Date.now()+86400000).toISOString().slice(0,10)+' 10:00:00';
 const deliveryIds:string[]=[];
 for(const vehicleId of fixture.vehicleIds){
  const scheduled=await fixture.auth(fixture.api.post('/api/deliveries')).send({saleId:fixture.saleId,vehicleId,deliverySpecialistId:fixture.actor.userId,scheduledAt,deliveryLocation:'Agence fictive'});
  assert.equal(scheduled.status,201,scheduled.text);deliveryIds.push(String(scheduled.body.id));
 }
 return{...fixture,deliveryIds};
}

export async function createMultiVehicleDeliveredFixture(){
 const fixture=await createMultiVehicleScheduledFixture();
 for(const[index,id]of fixture.deliveryIds.entries()){
  for(const status of ['preparing','quality_control']){
   const changed=await fixture.auth(fixture.api.patch(`/api/deliveries/${id}/status`)).send({status});
   assert.equal(changed.status,200,changed.text);
  }
  const[items]=await pool.execute<RowDataPacket[]>('SELECT ii.id FROM delivery_checklist_item_instances ii JOIN delivery_checklist_category_instances ci ON ci.id=ii.category_instance_id WHERE ci.delivery_id=?',[id]);
  assert.equal(items.length,1);
  const checked=await fixture.auth(fixture.api.patch(`/api/deliveries/${id}/checklist/${items[0]!.id}`)).send({completed:true});
  assert.equal(checked.status,200,checked.text);
  const ready=await fixture.auth(fixture.api.patch(`/api/deliveries/${id}/status`)).send({status:'ready'});
  assert.equal(ready.status,200,ready.text);
  const signed=await fixture.auth(fixture.api.post(`/api/deliveries/${id}/sign`)).send({signerName:`Réceptionnaire ${index+1}`,consentText:'PV officiel signé manuscritement après remise',mileageAtDelivery:index+1});
  assert.equal(signed.status,200,signed.text);
 }
 return fixture;
}

export async function createMultiVehicleCommercialFixture(){
 const fixture=await createMultiVehicleSaleFixture({vehicleCount:3});
 const released=await fixture.auth(fixture.api.patch(`/api/sales/${fixture.saleId}/status`)).send({status:'cancelled',reason:'Préparation fictive des modèles commerciaux'});
 assert.equal(released.status,200,released.text);
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const brand=await add('INSERT INTO brands(name,code) VALUES(?,?)',[`Marque ${fixture.suffix}`,`MQB${fixture.suffix}`]);
 const commercialModelIds:string[]=[];
 for(let index=0;index<2;index++){
  const model=await add('INSERT INTO models(brand_id,name,code) VALUES(?,?,?)',[brand,`Modèle ${index} ${fixture.suffix}`,`MQM${index}${fixture.suffix}`]);
  const version=await add('INSERT INTO versions(model_id,name,code) VALUES(?,?,?)',[model,`Version ${index} ${fixture.suffix}`,`MQV${index}${fixture.suffix}`]);
  commercialModelIds.push(await add("INSERT INTO commercial_models(version_id,vehicle_type,catalog_price,created_by) VALUES(?,'new',11000000,?)",[version,fixture.actor.userId]));
  const assigned=index===0?fixture.vehicleIds.slice(0,2):fixture.vehicleIds.slice(2);
  for(const vehicleId of assigned)await pool.execute('UPDATE vehicles SET version_id=? WHERE id=?',[version,vehicleId]);
 }
 return{...fixture,commercialModelIds};
}
