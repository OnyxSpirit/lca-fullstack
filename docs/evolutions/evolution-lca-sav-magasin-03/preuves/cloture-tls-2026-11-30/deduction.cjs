const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const fromBackend=createRequire(process.cwd()+'/package.json'),sup=fromBackend('supertest');
const load=path=>import(pathToFileURL(process.cwd()+'/'+path).href);
async function run(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 const {createApp}=await load('src/app.ts');
 const {pool,query}=await load('src/config/database.ts');
 const {issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
 const api=sup(createApp()),add=async(sql,values=[])=>String((await pool.execute(sql,values))[0].insertId);
 const log=(id,observed)=>console.log(JSON.stringify({id,...observed}));
 try{
  const [seed]=await query(`SELECT d.agency_id,d.vehicle_id,d.customer_id,d.created_by,u.email,a.concession_id
   FROM service_diagnostics d JOIN users u ON u.id=d.created_by JOIN agencies a ON a.id=d.agency_id
   WHERE d.diagnostic_number LIKE 'DIA-PAYANT-%' ORDER BY d.id LIMIT 1`);
  assert.ok(seed);
  const actor=String(seed.created_by),agency=String(seed.agency_id),suffix=Date.now().toString(36);
  const {accessToken}=await issueMysqlAccessToken({userId:actor,email:seed.email,agencyId:agency,twoFactorVerified:true});
  const technician=await add("INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,position_title,hire_date,employment_status,is_workshop_technician,created_by) VALUES(?,?,'Agent','Recette',?,'Technicien',CURDATE(),'active',TRUE,?)",[seed.concession_id,agency,'REC'+suffix,actor]);
  const part=await add("INSERT INTO parts(reference,name,sale_price,is_active)VALUES(?,'Pièce SAV sans stock',25000,TRUE)",['SAVRUP'+suffix]);
  const make=label=>add("INSERT INTO service_diagnostics(diagnostic_number,customer_id,vehicle_id,agency_id,advisor_id,vehicle_commercial_origin,mileage_in,complaint,vat_rate_snapshot,created_by,status,active_step)VALUES(?,?,?,?,?,'EXTERNAL',1000,?,18,?,'RECEIVED','D02')",['REC-'+label+'-'+suffix,seed.customer_id,seed.vehicle_id,agency,actor,'Diagnostic '+label,actor]);
  const call=(method,id,path,value={})=>api[method]('/api/service-diagnostics/'+id+'/'+path).set('Authorization','Bearer '+accessToken).send(value);
  const need=async(method,id,path,value,status)=>{const response=await call(method,id,path,value);assert.equal(response.status,status,response.text);return response.body;};
  const price=(id,amount,deductible=true)=>need('put',id,'pricing',{mode:'PAID',amountHT:amount,deductible,taxMode:'TAXABLE'},200);
  const advance=async(id)=>{
   await need('put',id,'technicians',{employeeIds:[technician]},200);
   const opened=await need('post',id,'open',{},200);assert.equal(opened.activeStep,'D03');
   const completed=await need('post',id,'complete',{diagnosisSummary:'Contrôle effectué'},200);assert.equal(completed.activeStep,'D04');
  };
  const issue=async(id,item)=>{
   await need('post',id,'items',item,201);
   await need('post',id,'pricing/validate',{},200);
   await need('post',id,'issue',{taxMode:'TAXABLE'},200);
   const [quote]=await query('SELECT quotation_number,subtotal,tax_total,total,quoted_diagnostic_deduction_ht FROM service_diagnostics WHERE id=?',[id]);assert.ok(quote.quotation_number);
   return quote;
  };
  const labor=unitPrice=>({itemType:'labor',quantity:1,unitPrice,description:'Prestation de réparation'});
  const [mapping]=await query("SELECT m.payment_method_id method,m.treasury_account_id account FROM treasury_account_mappings m JOIN payment_methods pm ON pm.id=m.payment_method_id WHERE m.agency_id=? AND m.is_active=TRUE AND pm.code='CASH' LIMIT 1",[agency]);
  assert.ok(mapping);
  for(const spec of [
   {code:'DED-003',label:'REGLE',paid:29500,deductible:true,expected:25000},
   {code:'DED-004',label:'PARTIEL',paid:10000,deductible:true,expected:25000},
   {code:'DED-005',label:'INDEPENDANT',paid:29500,deductible:false,expected:0},
  ]){
   const diagnostic=await make(spec.label);
   await price(diagnostic,25000,spec.deductible);
   await advance(diagnostic);
   const invoice=await need('post',diagnostic,'invoice',{},201);
   const paid=await api.post('/api/invoices/'+invoice.id+'/payments').set('Authorization','Bearer '+accessToken).send({
    amount:spec.paid,idempotencyKey:randomUUID(),paymentMethodId:String(mapping.method),treasuryAccountId:String(mapping.account)
   });
   assert.equal(paid.status,201,paid.text);
   const quote=await issue(diagnostic,labor(250000));
   const accepted=await need('post',diagnostic,'accept',{},201);
   const [order]=await query("SELECT diagnostic_deduction_ht,diagnostic_deduction_source_id,estimated_total FROM repair_orders WHERE id=?",[accepted.id]);
   const [receivable]=await query("SELECT total,amount_paid,balance_due FROM invoices WHERE id=?",[invoice.id]);
   const expectedRepair=(250000-spec.expected)*1.18;
   assert.equal(Number(quote.quoted_diagnostic_deduction_ht),spec.expected);
   assert.equal(Number(order.diagnostic_deduction_ht),spec.expected);
   assert.equal(order.diagnostic_deduction_source_id&&String(order.diagnostic_deduction_source_id),spec.deductible?diagnostic:null);
   assert.equal(Number(order.estimated_total),expectedRepair);
   assert.deepEqual(Object.values(receivable).map(Number),[29500,spec.paid,29500-spec.paid]);
   log(spec.code,{quote,order,receivable});
  }
 }finally{await pool.end();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
