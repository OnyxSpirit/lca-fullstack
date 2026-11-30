const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const mysql=createRequire(process.cwd()+'/package.json')('mysql2/promise');
async function main(){
 const rows=fs.readFileSync(process.env.QUALIFICATION_UPGRADE_LOG,'utf8').split('\n').filter(line=>line.startsWith('{')).map(line=>JSON.parse(line));
 const [{database,identity},{avant,invoice},{interruption,objetDDL}]=rows;
 assert.match(database,/^lca_sav_magasin_03_test_upgrade_[0-9]+$/);
 assert.equal(interruption.status,'RUNNING');assert.equal(Number(objetDDL.count),1);
 const {DB_HOST:host,DB_PORT:port,DB_USER:user,DB_PASSWORD:password}=process.env;
 assert.equal(host+':'+port,'127.0.0.1:33403');
 process.env.DB_NAME=database;
 const {bootstrapDatabase}=await import(pathToFileURL(resolve('src/scripts/database-bootstrap.ts')).href);
 const replays=await Promise.all([bootstrapDatabase(),bootstrapDatabase()]);
 assert.ok(replays.every(x=>x.version===142&&x.state==='VERSIONED'));
 const db=await mysql.createConnection({host,port:Number(port),user,password,database});
 try{
  const [[server]]=await db.query('SELECT VERSION() version, @@hostname server');
  assert.deepEqual(server,identity);
  const [[after]]=await db.query('SELECT diagnostic_number,customer_id,vehicle_id,status,active_step,pricing_mode,diagnostic_fee_total,pricing_accepted_at,quoted_diagnostic_deduction_ht FROM service_diagnostics WHERE diagnostic_number=?',[avant.diagnostic_number]);
  assert.deepEqual(Object.fromEntries(Object.keys(avant).map(key=>[key,after[key]])),avant);
  assert.deepEqual([after.pricing_mode,after.diagnostic_fee_total,after.pricing_accepted_at,after.quoted_diagnostic_deduction_ht],['UNKNOWN',null,null,'0.00']);
  const [[historic]]=await db.query('SELECT subtotal,tax_total,total,balance_due,service_diagnostic_id FROM invoices WHERE id=?',[invoice]);
  assert.deepEqual(Object.values(historic),['25000.00','4500.00','29500.00','29500.00',null]);
  const [[steps]]=await db.query("SELECT SUM(status='FAILED_PARTIAL') failed_partial,SUM(status='APPLIED') applied FROM schema_migration_steps WHERE version BETWEEN 140 AND 142");
  assert.equal(Number(steps.failed_partial),0);
  const [[invalidScopes]]=await db.query("SELECT COUNT(*) count FROM role_permissions rp JOIN permissions p ON p.id=rp.permission_id WHERE (p.code LIKE 'parts.quotation.%' OR p.code='billing.diagnostic.invoice' OR p.code LIKE 'parts.customer_order.%') AND rp.scope NOT IN('OWN','AGENCY')");
  assert.equal(Number(invalidScopes.count),0);
  const invalid=await db.query("SELECT COUNT(*) count FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE() AND constraint_name IN ('fk_invoice_service_diagnostic','fk_part_customer_reservation_item')");
  assert.equal(Number(invalid[0][0].count),2);
  console.log(JSON.stringify({database,replays,after,historic,steps,invalidScopes,foreignKeys:invalid[0][0].count}));
 }finally{await db.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
