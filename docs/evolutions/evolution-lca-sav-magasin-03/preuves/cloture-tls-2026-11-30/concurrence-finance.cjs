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
  const [fixture]=await query(`SELECT i.id,i.agency_id,i.created_by,u.email,i.balance_due,p.payment_method_id,p.treasury_account_id
   FROM invoices i JOIN users u ON u.id=i.created_by JOIN payments p ON p.invoice_id=i.id
   JOIN payment_methods m ON m.id=p.payment_method_id
   WHERE i.service_diagnostic_id IN (SELECT id FROM service_diagnostics WHERE diagnostic_number LIKE 'REC-PARTIEL-%') AND i.balance_due>=1000 AND m.code='CASH' ORDER BY i.id DESC LIMIT 1`);
  assert.ok(fixture);
  const agencyId=String(fixture.agency_id);
  const {accessToken}=await issueMysqlAccessToken({userId:String(fixture.created_by),email:fixture.email,agencyId,twoFactorVerified:true});
  const api=sup(createApp());
  const post=(path,body)=>api.post('/api'+path).set('Authorization','Bearer '+accessToken).send(body);
  const race=async(path,body)=>{
   const results=await Promise.all([post(path,body),post(path,body)]);
   assert.deepEqual(results.map(r=>r.status).sort(),[200,201],JSON.stringify(results.map(r=>r.body)));
   assert.equal(results[0].body.id,results[1].body.id);
   return{responses:results.map(r=>r.status),id:results[0].body.id};
  };
  const paymentMethodId=String(fixture.payment_method_id),treasuryAccountId=String(fixture.treasury_account_id);
  const amount=1000;
  const payment=await race('/invoices/'+fixture.id+'/payments',{amount,paymentMethodId,treasuryAccountId,idempotencyKey:randomUUID()});
  const [invoice]=await query('SELECT balance_due FROM invoices WHERE id=?',[fixture.id]);
  assert.equal(Number(invoice.balance_due),Number(fixture.balance_due)-amount);
  const [cash]=await query("SELECT COUNT(*) quantity,SUM(amount) amount FROM treasury_movements WHERE source_type='PAYMENT' AND source_id=?",[payment.id]);
  assert.deepEqual([Number(cash.quantity),Number(cash.amount)],[1,amount]);
  console.log(JSON.stringify({id:'CPT-008',invoice:fixture.id,payment,balanceBefore:fixture.balance_due,balanceAfter:invoice.balance_due,cash}));
  const key=randomUUID();
  const transfer=await race('/sav/transit',{agencyId,amount,paymentMethodId,destinationAccountId:treasuryAccountId,idempotencyKey:key});
  const [persisted]=await query('SELECT COUNT(*) quantity,SUM(amount) amount FROM sav_transit_transfers WHERE agency_id=? AND idempotency_key=?',[agencyId,key]);
  assert.deepEqual([Number(persisted.quantity),Number(persisted.amount)],[1,amount]);
  const confirmation=await post('/sav/transit/'+transfer.id+'/decision',{decision:'CONFIRME'});
  assert.equal(confirmation.status,200,confirmation.text);
  console.log(JSON.stringify({id:'CPT-009',transfer,persisted,confirmation:confirmation.status}));
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
