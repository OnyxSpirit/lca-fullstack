const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const sup=createRequire(process.cwd()+'/package.json')('supertest');
const load=path=>import(pathToFileURL(process.cwd()+'/'+path).href);
async function main(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 const {createApp}=await load('src/app.ts');
 const {pool,query}=await load('src/config/database.ts');
 const {issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [seed]=await query('SELECT q.agency_id,q.customer_id,q.created_by,u.email FROM part_quotations q JOIN users u ON u.id=q.created_by ORDER BY q.id LIMIT 1');
  const [supplier]=await query("SELECT id FROM suppliers WHERE code LIKE 'FS%' AND is_parts_supplier ORDER BY id LIMIT 1");
  const agency=String(seed.agency_id),api=sup(createApp()),suffix=Date.now().toString(36);
  const add=async(sql,args)=>String((await pool.execute(sql,args))[0].insertId);
  const part=await add("INSERT INTO parts(reference,name,sale_price,is_active)VALUES(?,'Stock et réception indépendants',25000,TRUE)",['MIX'+suffix]);
  const location=await add("INSERT INTO locations(agency_id,name,type,is_active)VALUES(?,?,'warehouse',TRUE)",[agency,'Stock initial '+suffix]);
  const stock=await add('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock)VALUES(?,?,?,2)',[part,agency,location]);
  const {accessToken}=await issueMysqlAccessToken({userId:String(seed.created_by),email:seed.email,agencyId:agency,twoFactorVerified:true});
  const request=(verb,path,data)=>api[verb]('/api'+path).query({agencyId:agency}).set('Authorization','Bearer '+accessToken).send(data);
  const call=async(verb,path,data,status)=>{const res=await request(verb,path,data);assert.equal(res.status,status,res.text);return res.body;};
  const quote=await call('post','/part-quotations',{agencyId:agency,customerId:String(seed.customer_id),idempotencyKey:randomUUID(),items:[{partId:part,quantity:4}]},201);
  await call('post','/part-quotations/'+quote.id+'/issue',{},200);
  const order=await call('post','/part-quotations/'+quote.id+'/accept',{},201);
  const [line]=await query('SELECT id FROM part_customer_order_items WHERE customer_order_id=?',[order.id]);
  await call('post','/part-customer-orders/'+order.id+'/reservations',{customerOrderItemId:String(line.id),partStockId:stock,quantity:2,idempotencyKey:randomUUID()},201);
  const makePurchase=(quantity)=>({agencyId:agency,supplierId:String(supplier.id),items:[{partId:part,quantity,unitPrice:10000,taxRate:18,customerOrderItemId:String(line.id),allocationQuantity:quantity}]});
  const purchase=await call('post','/purchase-orders',makePurchase(2),201);
  const base='/purchase-orders/'+purchase.id;
  await call('patch',base+'/status',{status:'sent'},200);
  await call('patch',base+'/status',{status:'confirmed'},200);
  const [item]=await query('SELECT id FROM purchase_order_items WHERE purchase_order_id=?',[purchase.id]);
  await call('post',base+'/receipts',{agencyId:agency,locationId:location,idempotencyKey:randomUUID(),items:[{itemId:String(item.id),quantity:1}]},201);
  const extra=await request('post','/purchase-orders',makePurchase(1));
  console.log(JSON.stringify({id:'APPRO-004',reservedBeforeReceipt:2,received:1,awaiting:1,extra:extra.status}));
  assert.equal(extra.status,process.env.QUALIFICATION_EXPECT_MIXED_FAILURE==='1'?201:409,extra.text);
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
