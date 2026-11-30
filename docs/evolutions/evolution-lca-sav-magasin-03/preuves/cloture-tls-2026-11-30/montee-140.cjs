const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const fromBackend=createRequire(process.cwd()+'/package.json');
const load=(path)=>import(pathToFileURL(resolve(path)).href);
async function main(){
 const mysql=fromBackend('mysql2/promise');
 const {DB_HOST:host,DB_PORT:port,DB_USER:user,DB_PASSWORD:password,DB_NAME:name}=process.env;
 assert.equal(host+':'+port,'127.0.0.1:33403');
 assert.match(name,/^lca_sav_magasin_03_test_intermediaire_[0-9]+$/);
 const server=await mysql.createConnection({host,port:Number(port),user,password});
 try {
  const [[identity]]=await server.query('SELECT VERSION() version, @@hostname server');
  assert.match(identity.version,/^8\.4\./);
  console.log(JSON.stringify({identity,database:name}));
  await server.query('CREATE DATABASE ?? CHARACTER SET utf8mb4',[name]);
 }finally{await server.end();}
 const {bootstrapDatabase}=await load('src/scripts/database-bootstrap.ts');
 const {SimulatedMigrationInterruption}=await load('src/scripts/mysql-migration-runner.ts');
 process.env.DATABASE_ROOT=process.env.QUALIFICATION_DATABASE_ROOT_140;
 assert.equal((await bootstrapDatabase()).version,140);
 const db=await mysql.createConnection({host,port:Number(port),user,password,database:name});
 const add=async(sql,params=[])=>String((await db.execute(sql,params))[0].insertId);
 try{
  const concession=await add("INSERT INTO concessions(name,code,currency_code)VALUES('Qualification historique','Q139','XAF')");
  const agency=await add("INSERT INTO agencies(concession_id,name,code)VALUES(?,'Agence historique fictive','A139')",[concession]);
  const actor=await add("INSERT INTO users(agency_id,first_name,last_name,email,password_hash)VALUES(?,'Acteur','Historique','historique-139@test.invalid','test-only')",[agency]);
  const customer=await add("INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by)VALUES('CLI-139',?,'Client','Historique',?)",[agency,actor]);
  const vehicle=await add("INSERT INTO vehicles(agency_id,vin,registration_number,commercial_origin,status,identity_brand,identity_model)VALUES(?,'VF1HISTOR13900001','HIS-139','EXTERNAL','sold','Marque','Historique')",[agency]);
  const diagnostic=await add("INSERT INTO service_diagnostics(diagnostic_number,customer_id,vehicle_id,agency_id,advisor_id,vehicle_commercial_origin,mileage_in,complaint,vat_rate_snapshot,created_by,status,active_step)VALUES('DIA-139',?,?,?,?,'EXTERNAL',1000,'Historique fictif',18,?,'RECEIVED','D02')",[customer,vehicle,agency,actor,actor]);
  const invoice=await add("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,tax_total,total,balance_due,currency_code,created_by)VALUES('FAC-139',?,?,'manual','issued',CURDATE(),25000,4500,29500,29500,'XAF',?)",[customer,agency,actor]);
  const [[initial]]=await db.query('SELECT diagnostic_number,customer_id,vehicle_id,status,active_step FROM service_diagnostics WHERE id=?',[diagnostic]);
  console.log(JSON.stringify({avant:initial,invoice}));
  process.env.DATABASE_ROOT=resolve('database');
  let observed=false;
  await assert.rejects(()=>bootstrapDatabase({faultHook:({phase,version,step})=>{
   if(version===142&&step===1&&phase==='after-statement-before-journal'){
    observed=true;throw new SimulatedMigrationInterruption('INTERRUPTION_QUALIFICATION_142');
   }
  }}),/INTERRUPTION_QUALIFICATION_142/);
  assert.equal(observed,true);
  const [[interrupted]]=await db.query('SELECT status FROM schema_migration_steps WHERE version=142 AND step_no=1');
  const [[table]]=await db.query("SELECT COUNT(*) count FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='part_customer_order_reservations'");
  assert.equal(Number(table.count),1);
  console.log(JSON.stringify({interruption:interrupted,objetDDL:table}));
  assert.equal((await bootstrapDatabase()).version,142);
  assert.equal((await bootstrapDatabase()).version,142);
  const [[next]]=await db.query('SELECT diagnostic_number,customer_id,vehicle_id,status,active_step,pricing_mode,diagnostic_fee_total,pricing_accepted_at,quoted_diagnostic_deduction_ht FROM service_diagnostics WHERE id=?',[diagnostic]);
  assert.deepEqual(Object.fromEntries(Object.keys(initial).map(key=>[key,next[key]])),initial);
  assert.deepEqual([next.pricing_mode,next.diagnostic_fee_total,next.pricing_accepted_at,next.quoted_diagnostic_deduction_ht],['UNKNOWN',null,null,'0.00']);
  const [[historicalInvoice]]=await db.query('SELECT subtotal,tax_total,total,balance_due,service_diagnostic_id FROM invoices WHERE id=?',[invoice]);
  assert.deepEqual([historicalInvoice.subtotal,historicalInvoice.tax_total,historicalInvoice.total,historicalInvoice.balance_due,historicalInvoice.service_diagnostic_id],['25000.00','4500.00','29500.00','29500.00',null]);
  const [[steps]]=await db.query("SELECT SUM(status='FAILED_PARTIAL') failed_partial,SUM(status='APPLIED') applied FROM schema_migration_steps WHERE version BETWEEN 140 AND 142");
  assert.equal(Number(steps.failed_partial),0);
  const [[invalidScopes]]=await db.query("SELECT COUNT(*) count FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id WHERE (p.code LIKE 'parts.quotation.%' OR p.code='billing.diagnostic.invoice' OR p.code LIKE 'parts.customer_order.%') AND rp.scope NOT IN('OWN','AGENCY')");
  assert.equal(Number(invalidScopes.count),0);
  console.log(JSON.stringify({apres:next,historicalInvoice,steps,invalidScopes}));
 }finally{await db.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
