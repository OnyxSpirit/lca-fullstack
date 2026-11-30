const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const sup=createRequire(process.cwd()+'/package.json')('supertest');
const load=path=>import(pathToFileURL(process.cwd()+'/'+path).href);
async function main(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_(reprise|intermediaire)_[0-9]+$/);
 const {createApp}=await load('src/app.ts');
 const {pool,query}=await load('src/config/database.ts');
 const {issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [row]=await query(`SELECT q.id quote,o.id orders,oi.id line,oi.part_id,o.agency_id,q.created_by,u.email,
   st.id stock,st.location_id,r.id reservation
   FROM part_customer_orders o JOIN part_quotations q ON q.id=o.quotation_id JOIN users u ON u.id=q.created_by
   JOIN part_customer_order_items oi ON oi.customer_order_id=o.id
   JOIN part_customer_order_reservations r ON r.customer_order_item_id=oi.id
   JOIN part_stocks st ON st.id=r.part_stock_id WHERE o.status='PARTIALLY_DELIVERED' ORDER BY o.id LIMIT 1`);
  assert.ok(row);
  const agency=String(row.agency_id),api=sup(createApp());
  const {accessToken}=await issueMysqlAccessToken({userId:String(row.created_by),email:row.email,agencyId:agency,twoFactorVerified:true});
  const call=async(method,path,body,status)=>{
   const response=await api[method]('/api'+path).query({agencyId:agency}).set('Authorization','Bearer '+accessToken).send(body);
   assert.equal(response.status,status,response.text);
   return response.body;
  };
  const status=()=>query('SELECT quantity_ordered,quantity_received,quantity_delivered FROM part_customer_order_items WHERE id=?',[row.line]).then(rows=>Object.values(rows[0]).map(Number));
  const order='/part-customer-orders/'+row.orders;
  const initial=await status();
  assert.deepEqual(initial,[4,2,2]);
  console.log(JSON.stringify({id:'LIV-004',commandee:initial[0],livree:initial[2],reliquat:initial[0]-initial[2]}));
  await call('post',order+'/deliveries',{idempotencyKey:randomUUID(),items:[{reservationId:String(row.reservation),quantity:1}]},409);
  assert.deepEqual(await status(),initial);
  console.log(JSON.stringify({id:'LIV-005',status:409,quantites:initial}));
  const [supplier]=await query("SELECT id FROM suppliers WHERE code LIKE 'FS%' AND is_parts_supplier ORDER BY id LIMIT 1");
  const payload={agencyId:agency,supplierId:String(supplier.id),items:[{partId:String(row.part_id),quantity:2,unitPrice:10000,taxRate:18,customerOrderItemId:String(row.line),allocationQuantity:2}]};
  const orderNow=()=>api.post('/api/purchase-orders').query({agencyId:agency}).set('Authorization','Bearer '+accessToken).send(payload);
  const requests=await Promise.all([orderNow(),orderNow()]);
  assert.deepEqual(requests.map(response=>response.status).sort(),[201,409],JSON.stringify(requests.map(response=>response.body)));
  const purchase=requests.find(response=>response.status===201).body;
  console.log(JSON.stringify({id:'APPRO-003',purchase:purchase.id,status:requests.map(x=>x.status)}));
  const base='/purchase-orders/'+purchase.id;
  await call('patch',base+'/status',{status:'sent'},200);
  await call('patch',base+'/status',{status:'confirmed'},200);
  const [item]=await query('SELECT id FROM purchase_order_items WHERE purchase_order_id=?',[purchase.id]);
  const receipt=()=>call('post',base+'/receipts',{agencyId:agency,locationId:String(row.location_id),idempotencyKey:randomUUID(),items:[{itemId:String(item.id),quantity:1}]},201);
  await receipt();
  assert.deepEqual(await status(),[4,3,2]);
  console.log(JSON.stringify({id:'LIV-006',quantites:await status()}));
  await receipt();
  assert.deepEqual(await status(),[4,4,2]);
  console.log(JSON.stringify({id:'LIV-007',quantites:await status()}));
  const reservation=await call('post',order+'/reservations',{customerOrderItemId:String(row.line),partStockId:String(row.stock),quantity:2,idempotencyKey:randomUUID()},201);
  const delivery=await call('post',order+'/deliveries',{idempotencyKey:randomUUID(),items:[{reservationId:String(reservation.id),quantity:2}]},201);
  assert.equal(delivery.status,'DELIVERED');
  const final=await status();
  assert.deepEqual(final,[4,4,4]);
  const [stock]=await query('SELECT current_stock,reserved_stock FROM part_stocks WHERE id=?',[row.stock]);
  assert.deepEqual(Object.values(stock).map(Number),[0,0]);
  console.log(JSON.stringify({id:'LIV-008',quantites:final,reliquat:final[0]-final[2],stock}));
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
