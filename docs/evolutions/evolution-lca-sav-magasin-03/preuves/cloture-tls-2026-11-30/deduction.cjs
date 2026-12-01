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
  const emptyQuote=await make('DEVIS-VIDE');
  await price(emptyQuote,25000);
  await advance(emptyQuote);
  const rejectedEmptyQuote=await need('post',emptyQuote,'pricing/validate',{},409);
  assert.match(rejectedEmptyQuote.message,/chiffrage est vide/);
  const [emptyState]=await query('SELECT active_step,quotation_number FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual([emptyState.active_step,emptyState.quotation_number],['D04',null]);
  log('SAV-009',{status:409,step:emptyState.active_step,quotation:null});
  await need('post',emptyQuote,'items',{itemType:'labor',quantity:1,unitPrice:50000,description:'Main-d’œuvre'},201);
  await need('post',emptyQuote,'accept',{},409);
  const [beforeIssue]=await query('SELECT active_step,quotation_number,repair_order_id FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual([beforeIssue.active_step,beforeIssue.quotation_number,beforeIssue.repair_order_id],['D04',null,null]);
  log('SAV-010',{status:409,step:beforeIssue.active_step,quotation:null,order:null});
  await need('post',emptyQuote,'refuse',{reason:'Refus avant émission'},409);
  const [afterRefusal]=await query('SELECT active_step,quotation_number,repair_order_id FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual(afterRefusal,beforeIssue);
  log('SAV-011',{status:409,step:afterRefusal.active_step,quotation:null,order:null});
  await need('get',emptyQuote,'document',{},409);
  log('SAV-017',{status:409,documentUnavailable:true});
  const issue=async(id,item)=>{
   await need('post',id,'items',item,201);
   await need('post',id,'pricing/validate',{},200);
   const [validatedState]=await query('SELECT active_step,quotation_number FROM service_diagnostics WHERE id=?',[id]);
   assert.deepEqual([validatedState.active_step,validatedState.quotation_number],['D05',null]);
   if(id===emptyQuote)log('SAV-018',{step:'D05',quotation:null});
   await need('post',id,'issue',{taxMode:'TAXABLE'},200);
   const [quote]=await query('SELECT quotation_number,subtotal,tax_total,total,quoted_diagnostic_deduction_ht FROM service_diagnostics WHERE id=?',[id]);assert.ok(quote.quotation_number);
   return quote;
  };
  const labor=unitPrice=>({itemType:'labor',quantity:1,unitPrice,description:'Prestation de réparation'});
  const issuedForRefusal=await issue(emptyQuote,labor(50000));
  await need('post',emptyQuote,'refuse',{reason:'  '},400);
  const [issuedAfterRefusal]=await query('SELECT status,quotation_number,repair_order_id FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual([issuedAfterRefusal.status,issuedAfterRefusal.quotation_number,issuedAfterRefusal.repair_order_id],['QUOTED',issuedForRefusal.quotation_number,null]);
  log('SAV-012',{status:400,issuedPreserved:true,order:null});
  await need('post',emptyQuote,'issue',{taxMode:'TAXABLE'},200);
  const [reissued]=await query('SELECT quotation_number,subtotal,tax_total,total,quoted_diagnostic_deduction_ht FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual(reissued,issuedForRefusal);
  log('SAV-013',{status:200,sameNumber:true,sameAmounts:true});
  const acceptedQuote=await need('post',emptyQuote,'accept',{},201);
  await need('post',emptyQuote,'refuse',{reason:'Refus après acceptation'},409);
  const [afterLateRefusal]=await query('SELECT status,repair_order_id FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual([afterLateRefusal.status,String(afterLateRefusal.repair_order_id)],['ACCEPTED',String(acceptedQuote.id)]);
  log('SAV-014',{status:409,acceptedPreserved:true,sameOrder:true});
  const repeatedAcceptance=await need('post',emptyQuote,'accept',{},200);
  assert.equal(String(repeatedAcceptance.id),String(acceptedQuote.id));
  const [afterReplay]=await query('SELECT status,repair_order_id FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual(afterReplay,afterLateRefusal);
  log('SAV-015',{status:200,sameOrder:true,acceptedPreserved:true});
  await need('post',emptyQuote,'issue',{taxMode:'TAXABLE'},409);
  const [afterLateIssue]=await query('SELECT status,quotation_number,repair_order_id FROM service_diagnostics WHERE id=?',[emptyQuote]);
  assert.deepEqual([afterLateIssue.status,afterLateIssue.quotation_number,String(afterLateIssue.repair_order_id)],['ACCEPTED',issuedForRefusal.quotation_number,String(acceptedQuote.id)]);
  log('SAV-016',{status:409,sameNumber:true,sameOrder:true});
  const declined=await make('DEVIS-REFUSE');
  await price(declined,25000);
  await advance(declined);
  await issue(declined,labor(50000));
  await need('post',declined,'refuse',{reason:'Devis refusé par le client'},200);
  await need('post',declined,'accept',{},409);
  const [declinedState]=await query('SELECT status,repair_order_id FROM service_diagnostics WHERE id=?',[declined]);
  assert.deepEqual([declinedState.status,declinedState.repair_order_id],['REFUSED',null]);
  log('SAV-019',{status:409,refusedPreserved:true,order:null});
  await need('post',declined,'issue',{taxMode:'TAXABLE'},409);
  const [afterRefusedIssue]=await query('SELECT status,repair_order_id FROM service_diagnostics WHERE id=?',[declined]);
  assert.deepEqual(afterRefusedIssue,declinedState);
  log('SAV-020',{status:409,refusedPreserved:true,order:null});
  const [mapping]=await query("SELECT m.payment_method_id method,m.treasury_account_id account FROM treasury_account_mappings m JOIN payment_methods pm ON pm.id=m.payment_method_id WHERE m.agency_id=? AND m.is_active=TRUE AND pm.code='CASH' LIMIT 1",[agency]);
  assert.ok(mapping);
  for(const spec of [
   {code:'DED-002-OR',label:'PLAFOND',paid:0,deductible:true,expected:10000,repairHT:10000},
   {code:'DED-011',label:'EGALITE',paid:0,deductible:true,expected:25000,repairHT:25000},
   {code:'DED-012',label:'MIXTE',paid:0,deductible:true,expected:25000,repairHT:75000,mixed:true},
   {code:'DED-013',label:'PIECES',paid:0,deductible:true,expected:25000,repairHT:50000,partsOnly:true},
   {code:'DED-014',label:'PIECES-INDEPENDANT',paid:0,deductible:false,expected:0,repairHT:50000,partsOnly:true},
   {code:'DED-015',label:'PIECES-PLAFOND',paid:0,deductible:true,expected:10000,repairHT:10000,partsOnly:true},
   {code:'DED-003',label:'REGLE',paid:29500,deductible:true,expected:25000},
   {code:'DED-004',label:'PARTIEL',paid:10000,deductible:true,expected:25000},
   {code:'DED-009',label:'INDEPENDANT-OUVERT',paid:0,deductible:false,expected:0},
   {code:'DED-010',label:'INDEPENDANT-PARTIEL',paid:10000,deductible:false,expected:0},
   {code:'DED-005',label:'INDEPENDANT',paid:29500,deductible:false,expected:0},
  ]){
   const diagnostic=await make(spec.label);
   await price(diagnostic,25000,spec.deductible);
   await advance(diagnostic);
   const invoice=await need('post',diagnostic,'invoice',{},201);
   if(spec.paid>0){
    const paid=await api.post('/api/invoices/'+invoice.id+'/payments').set('Authorization','Bearer '+accessToken).send({
     amount:spec.paid,idempotencyKey:randomUUID(),paymentMethodId:String(mapping.method),treasuryAccountId:String(mapping.account)
    });
    assert.equal(paid.status,201,paid.text);
   }
   const repairHT=spec.repairHT??250000;
   if(spec.mixed){
    await need('post',diagnostic,'items',{itemType:'part',partId:part,quantity:1,unitPrice:25000,description:'Pièce sans stock'},201);
   }
   const item=spec.partsOnly
    ? {itemType:'part',partId:part,quantity:2,unitPrice:repairHT/2,description:'Pièces sans stock'}
    : labor(spec.mixed?repairHT-25000:repairHT);
   const quote=await issue(diagnostic,item);
   const accepted=await need('post',diagnostic,'accept',{},201);
   const [order]=await query("SELECT diagnostic_deduction_ht,diagnostic_deduction_source_id,estimated_total FROM repair_orders WHERE id=?",[accepted.id]);
   const [receivable]=await query("SELECT total,amount_paid,balance_due FROM invoices WHERE id=?",[invoice.id]);
   const expectedRepair=(repairHT-spec.expected)*1.18;
   assert.equal(Number(quote.quoted_diagnostic_deduction_ht),spec.expected);
   assert.equal(Number(order.diagnostic_deduction_ht),spec.expected);
   assert.equal(order.diagnostic_deduction_source_id&&String(order.diagnostic_deduction_source_id),spec.deductible?diagnostic:null);
   assert.equal(Number(order.estimated_total),expectedRepair);
   assert.equal(Number(quote.total),expectedRepair);
   assert.deepEqual(Object.values(receivable).map(Number),[29500,spec.paid,29500-spec.paid]);
   if(spec.mixed){
    const laborLines=await query("SELECT quantity,unit_price FROM repair_order_estimate_items WHERE repair_order_id=? AND item_type='labor'",[accepted.id]);
    assert.deepEqual(laborLines.map(line=>[Number(line.quantity),Number(line.unit_price)]),[[1,50000]]);
    log('DED-012-MAIN-OEUVRE',{quantity:1,unitPrice:50000});
   }
   if(spec.mixed||spec.partsOnly){
    const transferred=await query("SELECT quantity,unit_price FROM repair_order_estimate_items WHERE repair_order_id=? AND part_id=? AND item_type='part'",[accepted.id,part]);
    const expectedLine=spec.mixed?[1,25000]:[2,repairHT/2];
    assert.deepEqual(transferred.map(line=>[Number(line.quantity),Number(line.unit_price)]),[expectedLine]);
    log(spec.code+'-LIGNE',{quantity:expectedLine[0],unitPrice:expectedLine[1]});
    const [stockEffects]=await query('SELECT (SELECT COUNT(*) FROM part_stocks WHERE part_id=?) stocks,(SELECT COUNT(*) FROM part_movements WHERE part_id=?) movements,(SELECT COUNT(*) FROM purchase_order_items WHERE part_id=?) purchases',[part,part,part]);
    assert.deepEqual(Object.values(stockEffects).map(Number),[0,0,0]);
    log(spec.code+'-STOCK',{stocks:0,movements:0,purchases:0});
   }
   log(spec.code,{quote,order,receivable});
  }
 }finally{await pool.end();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
