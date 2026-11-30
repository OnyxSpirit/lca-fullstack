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
 const {createMysqlActor}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [d]=await query("SELECT id,agency_id FROM service_diagnostics WHERE diagnostic_number LIKE 'REC-%' ORDER BY id LIMIT 1");
  const [q]=await query('SELECT id,agency_id FROM part_quotations WHERE agency_id=? ORDER BY id LIMIT 1',[d.agency_id]);
  const [b]=await query('SELECT id FROM agencies WHERE id<>? ORDER BY id LIMIT 1',[d.agency_id]);
  const api=sup(createApp());
  const keys=permissions=>permissions.map(code=>({code,scope:'AGENCY'}));
  const call=(actor,method,path,data={})=>api[method]('/api'+path).set('Authorization','Bearer '+actor.accessToken).send(data);
  const verify=async(id,actor,method,path,body,status)=>{
   const res=await call(actor,method,path,body);
   assert.equal(res.status,status,res.text);
   console.log(JSON.stringify({id,method,path,status:res.status,error:res.body.message}));
  };
  const no=await createMysqlActor({label:'A-lecture',agencyId:String(d.agency_id),permissions:keys(['service.diagnostic.view','parts.quotation.view'])});
  const rows=[
   ['RBAC-002','put','/service-diagnostics/'+d.id+'/pricing',{mode:'FREE'},403],
   ['RBAC-003','post','/service-diagnostics/'+d.id+'/invoice',{},403],
   ['RBAC-004','post','/part-quotations',{agencyId:String(d.agency_id),customerId:'1',idempotencyKey:randomUUID(),items:[]},403],
   ['RBAC-005','post','/part-quotations/'+q.id+'/accept',{},403],
   ['RBAC-006','post','/sav/transit',{agencyId:String(d.agency_id)},403]
  ];
  for(const [id,method,path,body,status] of rows)await verify(id,no,method,path,body,status);
  const foreign=await createMysqlActor({label:'B-vente',agencyId:String(b.id),permissions:keys(['service.diagnostic.view','parts.quotation.view'])});
  await verify('RBAC-007',foreign,'get','/service-diagnostics/'+d.id,{},404);
  await verify('RBAC-008',foreign,'get','/part-quotations/'+q.id,{},403);
  const access=await call(no,'get','/part-quotations/'+q.id);
  assert.equal(access.status,200,access.text);
  await pool.execute('UPDATE roles SET is_active=FALSE WHERE id=?',[no.roleId]);
  await verify('RBAC-009',no,'get','/part-quotations/'+q.id,{},403);
 }finally{await pool.end();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
