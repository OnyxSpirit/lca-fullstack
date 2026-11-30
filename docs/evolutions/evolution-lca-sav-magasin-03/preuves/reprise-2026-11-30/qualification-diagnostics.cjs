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
  const unpaid=await make('IMPAYE');
  for(const [amount,id] of [[0,'FISC-001'],[-1,'FISC-002'],['montant invalide','FISC-003']]){
   const invalid=await call('put',unpaid,'pricing',{mode:'PAID',amountHT:amount,taxMode:'TAXABLE'});
   assert.equal(invalid.status,400,invalid.text);
   log(id,{amount,status:invalid.status,message:invalid.body.message});
  }
  const priced=await price(unpaid,25000);
  assert.equal(priced.total,29500);
  await need('post',unpaid,'invoice',{},409);
  log('FACT-003',{prestationAcceptee:true,realisation:false,status:409});
  await advance(unpaid);
  const [before]=await query('SELECT diagnostic_completed_at,(SELECT COUNT(*) FROM invoices WHERE service_diagnostic_id=d.id) invoices FROM service_diagnostics d WHERE id=?',[unpaid]);
  assert.ok(before.diagnostic_completed_at);assert.equal(Number(before.invoices),0);
  log('DIAG-004',{...before,step:'D04'});
  const pending=await need('post',unpaid,'invoice',{},201);
  const quote=await issue(unpaid,labor(250000));
  assert.deepEqual([quote.subtotal,quote.quoted_diagnostic_deduction_ht,quote.tax_total,quote.total],['250000.00','25000.00','40500.00','265500.00']);
  const [accepted,replay]=await Promise.all([call('post',unpaid,'accept'),call('post',unpaid,'accept')]);
  assert.deepEqual([accepted.status,replay.status].sort(),[200,201]);assert.equal(accepted.body.id,replay.body.id);
  const [order]=await query('SELECT workflow_step,estimated_total,diagnostic_deduction_ht,diagnostic_deduction_source_id FROM repair_orders WHERE id=?',[accepted.body.id]);
  const [receivable]=await query('SELECT total,balance_due FROM invoices WHERE id=?',[pending.id]);
  assert.deepEqual([order.workflow_step,order.estimated_total,order.diagnostic_deduction_ht,String(order.diagnostic_deduction_source_id),receivable.balance_due],['OR01','265500.00','25000.00',unpaid,'29500.00']);
  log('DED-001',{quote,order,receivable});
  log('SAV-001',{concurrent:[accepted.status,replay.status],orderId:accepted.body.id,step:order.workflow_step});
  const capped=await make('PLAFOND');
  await price(capped,25000);await advance(capped);
  const cappedQuote=await issue(capped,labor(10000));
  assert.deepEqual([cappedQuote.quoted_diagnostic_deduction_ht,cappedQuote.total],['10000.00','0.00']);
  log('DED-002',{quote:cappedQuote});
  const refused=await make('REFUSE');
  await price(refused,25000,false);await advance(refused);
  const refusedQuote=await issue(refused,{itemType:'part',partId:part,quantity:4,unitPrice:25000,description:'Pièce SAV sans stock'});
  assert.deepEqual([refusedQuote.quoted_diagnostic_deduction_ht,refusedQuote.total],['0.00','118000.00']);
  const [stocks]=await query('SELECT COUNT(*) count FROM part_stocks WHERE part_id=? AND agency_id=?',[part,agency]);assert.equal(Number(stocks.count),0);
  log('SAV-002',{quote:refusedQuote,quantity:4,stocks:stocks.count});
  await need('post',refused,'refuse',{reason:'Devis refusé par le client fictif'},200);
  const refusedInvoice=await need('post',refused,'invoice',{},201);
  const [retained]=await query('SELECT i.total,i.balance_due,i.repair_order_id,d.status FROM invoices i JOIN service_diagnostics d ON d.id=i.service_diagnostic_id WHERE i.id=?',[refusedInvoice.id]);
  assert.deepEqual([retained.total,retained.balance_due,retained.repair_order_id,retained.status],['29500.00','29500.00',null,'REFUSED']);
  log('FACT-004',{quote:refusedQuote,invoice:retained});
  const closed=await make('SANS-REPARATION');
  await price(closed,12000,false);await advance(closed);
  await need('post',closed,'close-without-repair',{reason:'Diagnostic seul'},200);
  const standalone=await need('post',closed,'invoice',{},201);
  const [closedRow]=await query('SELECT d.active_step,d.no_repair_reason,d.quotation_number,i.total,i.balance_due,i.repair_order_id FROM service_diagnostics d JOIN invoices i ON i.service_diagnostic_id=d.id WHERE i.id=?',[standalone.id]);
  assert.deepEqual(Object.values(closedRow),['CLOSED','Diagnostic seul',null,'14160.00','14160.00',null]);
  log('FACT-005',{invoice:closedRow});
 }finally{await pool.end();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
