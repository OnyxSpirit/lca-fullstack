const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const sup=createRequire(process.cwd()+'/package.json')('supertest');
const load=path=>import(pathToFileURL(process.cwd()+'/'+path).href);
async function run(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 const {createApp}=await load('src/app.ts');
 const {pool,query}=await load('src/config/database.ts');
 const {issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [seed]=await query("SELECT i.agency_id,i.customer_id,i.created_by,u.email FROM invoices i JOIN users u ON u.id=i.created_by WHERE i.service_diagnostic_id IS NOT NULL ORDER BY i.id LIMIT 1");
  assert.ok(seed);
  const agency=String(seed.agency_id),user=String(seed.created_by),suffix=Date.now().toString(36);
  const {accessToken}=await issueMysqlAccessToken({userId:user,email:seed.email,agencyId:agency,twoFactorVerified:true});
  const api=sup(createApp()),add=async(sql,values)=>(await pool.execute(sql,values))[0].insertId;
  const auth=req=>req.set('Authorization','Bearer '+accessToken);
  const create=(item)=>auth(api.post('/api/part-quotations')).send({agencyId:agency,customerId:String(seed.customer_id),idempotencyKey:randomUUID(),taxMode:'TAXABLE',items:[item]});
  const part=async(kind,physical,reserved)=>{
   const id=await add("INSERT INTO parts(reference,name,sale_price,is_active)VALUES(?,?,10000,TRUE)",[kind+suffix,'Pièce '+kind]);
   const location=await add("INSERT INTO locations(agency_id,name,type,is_active)VALUES(?,?,'warehouse',TRUE)",[agency,'Site '+kind+suffix]);
   const stockId=await add('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock,reserved_stock)VALUES(?,?,?,?,?)',[id,agency,location,physical,reserved]);
   return {id:String(id),stockId};
  };
  const sufficient=await part('DISPO',6,0),partial=await part('PARTIEL',3,1);
  const post=async(id,action,body,status)=>{
   const response=await auth(api.post('/api/part-quotations/'+id+'/'+action)).send(body);
   assert.equal(response.status,status,response.text);
   return response;
  };
  for(const spec of [{code:'MAG-006',...sufficient,quantity:4,expected:[6,0,6,0]},{code:'MAG-007',...partial,quantity:4,expected:[3,1,2,2]}]){
   const draft=await create({partId:spec.id,quantity:spec.quantity});
   assert.equal(draft.status,201,draft.text);
   const id=draft.body.id;
   await post(id,'issue',{},200);
   const details=await auth(api.get('/api/part-quotations/'+id));
   assert.equal(details.status,200,details.text);
   const item=details.body.items[0];
   const balances=[item.physical_stock,item.reserved_stock,item.available_stock,item.missing_quantity].map(Number);
   assert.deepEqual(balances,spec.expected);
   const [movements]=await query('SELECT COUNT(*) count FROM part_movements WHERE part_id=? AND agency_id=?',[spec.id,agency]);
   assert.equal(Number(movements.count),0);
   console.log(JSON.stringify({id:spec.code,quantity:spec.quantity,balances,movements:movements.count}));
   if(spec.code==='MAG-007'){
    await post(id,'refuse',{reason:'Délai client incompatible'},200);
    await post(id,'accept',{},409);
    const [row]=await query('SELECT status,refusal_reason,(SELECT COUNT(*) FROM part_customer_orders WHERE quotation_id=q.id) orders FROM part_quotations q WHERE id=?',[id]);
    assert.deepEqual(Object.values(row),['REFUSED','Délai client incompatible','0']);
    console.log(JSON.stringify({id:'MAG-008',row,acceptance:409}));
   }
  }
  const quoted=await create({partId:sufficient.id,quantity:2,discount:1000});
  assert.equal(quoted.status,201,quoted.text);
  const [price]=await query('SELECT subtotal,discount_total,tax_rate_snapshot,tax_total,total FROM part_quotations WHERE id=?',[quoted.body.id]);
  assert.equal(Number(price.subtotal),19000);
  assert.equal(Number(price.discount_total),1000);
  const tax=Math.round(19000*Number(price.tax_rate_snapshot))/100;
  assert.equal(Number(price.tax_total),tax);assert.equal(Number(price.total),19000+tax);
  console.log(JSON.stringify({id:'MAG-009',price}));
  const excessive=await create({partId:sufficient.id,quantity:1,discount:10001});
  assert.equal(excessive.status,400,excessive.text);
  console.log(JSON.stringify({id:'MAG-010',status:excessive.status,message:excessive.body.message}));
 }finally{await pool.end();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
