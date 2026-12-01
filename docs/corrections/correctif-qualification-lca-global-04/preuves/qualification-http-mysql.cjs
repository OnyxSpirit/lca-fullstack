const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const {randomUUID}=require('node:crypto');
const load=path=>import(pathToFileURL(process.cwd()+'/'+path).href);
const supertest=createRequire(process.cwd()+'/package.json')('supertest');
async function main(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 assert.equal(process.env.DB_HOST+':'+process.env.DB_PORT,'127.0.0.1:33403');
 const {createApp}=await load('src/app.ts');
 const {query,pool}=await load('src/config/database.ts');
 const {issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [admin]=await query('SELECT id,email,agency_id FROM users WHERE email=?',[process.env.ADMIN_EMAIL]);
  assert.ok(admin);
  const agencyId=String(admin.agency_id), userId=String(admin.id);
  const {accessToken}=await issueMysqlAccessToken({userId,email:admin.email,agencyId,twoFactorVerified:true});
  const api=supertest(createApp());
  const http=(method,path)=>api[method]('/api'+path).set('Authorization','Bearer '+accessToken);
  const suffix=Date.now().toString(36);
  const payload={name:'Fournisseur fictif '+suffix,phone:'060000000',isPartsSupplier:true,isVehicleSupplier:false};
  const historicalContact='Contact historique fictif '+suffix;
  const original=await http('post','/suppliers').send({...payload,contactName:historicalContact});
  assert.equal(original.status,201,original.text);
  const [supplier]=await query('SELECT id FROM suppliers WHERE name=?',[payload.name]);
  assert.ok(supplier);
  const orderNumber='REC-G04-'+suffix;
  await pool.execute('INSERT INTO purchase_orders (order_number,supplier_id,agency_id,created_by) VALUES (?,?,?,?)',[orderNumber,supplier.id,agencyId,userId]);
  const saved=await http('patch','/suppliers/'+supplier.id).send({...payload,phone:'060000001'});
  assert.equal(saved.status,200,saved.text);
  const [row]=await query('SELECT contact_name,phone FROM suppliers WHERE id=?',[supplier.id]);
  assert.deepEqual([row.contact_name,row.phone],[historicalContact,'060000001']);
  const noContact=await http('post','/suppliers').send({...payload,name:payload.name+' nouveau'});
  assert.equal(noContact.status,201,noContact.text);
  console.log(JSON.stringify({case:'COR-06',create:noContact.status,update:saved.status,...row}));
  const [created]=await query('SELECT contact_name,phone,code FROM suppliers WHERE id=?',[noContact.body.id]);
  assert.ok(noContact.body.code);
  assert.deepEqual([created.contact_name,created.phone,created.code],[null,payload.phone,noContact.body.code]);
  console.log(JSON.stringify({case:'G04-102',http:noContact.status,...created}));
  const search=await http('get','/suppliers').query({search:historicalContact});
  assert.equal(search.status,200,search.text);
  assert.deepEqual(search.body.map(entry=>String(entry.id)),[String(supplier.id)]);
  assert.equal(search.body[0].contact_name,historicalContact);
  console.log(JSON.stringify({case:'G04-103',http:search.status,matches:search.body.length}));
  const [order]=await query('SELECT po.supplier_id,po.status,s.code FROM purchase_orders po JOIN suppliers s ON s.id=po.supplier_id WHERE po.order_number=?',[orderNumber]);
  assert.deepEqual([String(order.supplier_id),order.status,order.code],[String(supplier.id),'draft',original.body.code]);
  console.log(JSON.stringify({case:'G04-104',orderNumber,...order}));
  if(process.argv.includes('--fournisseurs'))return;
  const [commercial]=await query(`SELECT ua.user_id FROM user_agencies ua JOIN users u ON u.id=ua.user_id AND u.is_active=TRUE WHERE ua.agency_id=? AND ua.status='ACTIVE' AND EXISTS(SELECT 1 FROM user_agency_roles uar JOIN roles r ON r.id=uar.role_id AND r.is_active=TRUE AND r.is_system=FALSE JOIN role_permissions rp ON rp.role_id=r.id AND rp.scope IN('OWN','AGENCY') JOIN permissions p ON p.id=rp.permission_id AND p.is_active=TRUE WHERE uar.user_agency_id=ua.id AND p.code IN('sales.create','crm.prospect.update')) LIMIT 1`,[agencyId]);
  let lead;
  for(const fixture of [
   {key:'complet',budget:25000000,probability:75,notes:Array.from({length:100},(_,i)=>'Note '+(i+1)+': échange de qualification.').join('\n')},
   {key:'zero',budget:0,probability:0,notes:''},
   {key:'partiel',budget:null,probability:null,notes:''}
  ]){
   let prospect;
   if(commercial){
    const created=await http('post','/leads').send({prospectType:'individual',firstName:'Client',lastName:'Recette '+fixture.key,email:fixture.key+'-'+suffix+'@test.invalid',title:'Toyota de recette',assignedUserId:String(commercial.user_id),notes:fixture.notes,expectedValue:fixture.budget,probability:fixture.probability});
    assert.equal(created.status,201,created.text);
    prospect=created.body;
   }else{
    const [inserted]=await pool.execute("INSERT INTO leads(agency_id,created_by,status,priority,lead_type,first_name,last_name,email,notes) VALUES(?,?,'new','medium','individual','Client',?,?,?)",[agencyId,userId,'Recette '+fixture.key,fixture.key+'-'+suffix+'@test.invalid',fixture.notes||null]);
    const [opportunity]=await pool.execute("INSERT INTO opportunities(lead_id,title,stage,expected_value,probability) VALUES(?,'Toyota de recette','new',?,?)",[inserted.insertId,fixture.budget,fixture.probability]);
    prospect={id:inserted.insertId,opportunityId:opportunity.insertId};
   }
   if(fixture.key==='complet')lead=prospect;
   const pdf=await http('get','/leads/'+prospect.id+'/official-pdf').buffer(true).parse((res,done)=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>done(null,Buffer.concat(chunks)));});
   assert.equal(pdf.status,200);
   assert.equal(pdf.body.subarray(0,4).toString(),'%PDF');
   await writeFile(join(process.env.LCA_GLOBAL04_PROOF,'fiche-prospect-'+fixture.key+'.pdf'),pdf.body);
   const [state]=await query('SELECT o.expected_value,o.probability,CHAR_LENGTH(l.notes) notes FROM leads l JOIN opportunities o ON o.lead_id=l.id WHERE l.id=?',[prospect.id]);
   console.log(JSON.stringify({case:'PDF-'+fixture.key,lead:prospect.id,fixture:commercial?'HTTP':'SQL',...state}));
  }
  const [vehicle]=await query("SELECT v.id FROM vehicles v JOIN versions ver ON v.version_id=ver.id WHERE v.agency_id=? AND v.archived_at IS NULL AND v.is_commercial_stock=TRUE AND v.status='available' ORDER BY v.id LIMIT 1",[agencyId]);
  if(!vehicle){console.log(JSON.stringify({case:'COR-14',result:'Aucun véhicule éligible préexistant pour cette agence'}));return;}
  const save=await http('post','/proformas').send({opportunityId:lead.opportunityId,items:[{vehicleId:String(vehicle.id),quantity:1}],clientRequestId:randomUUID()});
  assert.equal(save.status,201,save.text);
  const [proforma]=await query('SELECT id,source_quotation_id FROM proformas WHERE id=?',[save.body.id]);assert.equal(proforma.source_quotation_id,null);
  console.log(JSON.stringify({case:'COR-14/COR-24',http:201,vehicle:vehicle.id,proforma:proforma.id,sourceQuotation:proforma.source_quotation_id}));
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
