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
  const [location]=await pool.execute("INSERT INTO locations(agency_id,name,type,is_active) VALUES(?,'Fixture reliquat avant correction','warehouse',TRUE)",[agency]);
  const [stock]=await pool.execute('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock) VALUES(?,?,?,2)',[row.part_id,agency,location.insertId]);
  const response=await call('post',order+'/reservations',{customerOrderItemId:String(row.line),partStockId:String(stock.insertId),quantity:2,idempotencyKey:randomUUID()},409);
  assert.match(response.message,/reliquat non réservé/);
  console.log(JSON.stringify({stockPhysique:2,ligne:row.line,reservation:409,message:response.message}));
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
