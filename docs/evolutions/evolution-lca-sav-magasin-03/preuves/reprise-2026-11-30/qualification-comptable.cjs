const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const sup=createRequire(process.cwd()+'/package.json')('supertest');
const load=(path)=>import(pathToFileURL(process.cwd()+'/'+path).href);
async function main(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 const {pool,query}=await load('src/config/database.ts');
 const {discover,processEvent}=await load('src/modules/accounting/accounting-integration.service.ts');
 const add=async(sql,values=[])=>String((await pool.execute(sql,values))[0].insertId);
 try{
  const [inventory]=await query("SELECT DATABASE() base,VERSION() version,(SELECT MAX(version) FROM schema_migrations) niveau,(SELECT COUNT(*) FROM schema_migration_steps WHERE status='FAILED_PARTIAL') failed_partial");
  assert.equal(inventory.base,process.env.DB_NAME);assert.equal(Number(inventory.failed_partial),0);assert.equal(Number(inventory.niveau),142);
  console.log(JSON.stringify({migration:inventory}));
  const [invoice]=await query('SELECT id,agency_id,created_by,total,balance_due FROM invoices WHERE service_diagnostic_id IS NOT NULL AND repair_order_id IS NULL ORDER BY id LIMIT 1');
  assert.equal(Number(invoice.balance_due),0);
  const payments=await query("SELECT id,amount FROM payments WHERE invoice_id=? AND status='confirmed' ORDER BY id",[invoice.id]);
  assert.equal(payments.length,2);
  const actor=String(invoice.created_by),agency=String(invoice.agency_id),stamp=Date.now().toString(36).toUpperCase();
  const [period]=await query("SELECT p.id FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE CURDATE() BETWEEN p.start_date AND p.end_date AND p.status='OPEN' AND y.status='OPEN' LIMIT 1");
  if(!period){
   const year=await add("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,'2026-01-01','2026-12-31','OPEN',?)",['Q'+stamp,'Exercice fictif SAV',actor]);
   await add("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,'Période fictive SAV','2026-01-01','2026-12-31','OPEN')",[year]);
  }
  const [existingJournal]=await query("SELECT id FROM accounting_journals WHERE name='Journal fictif SAV' ORDER BY id LIMIT 1");
  let journal=String(existingJournal?.id??'');
  if(!journal){
  journal=await add("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by)VALUES(?,?,'SALES',TRUE,?)",['Q'+stamp,'Journal fictif SAV',actor]);
  const account=(prefix,label,group,type)=>add("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?,?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1",[prefix+stamp,label,group,type,actor]);
  const receivable=await account('41','Créance client fictive','4','BALANCE_SHEET'),sale=await account('70','Prestation fictive','7','MANAGEMENT'),tax=await account('44','TVA fictive','4','BALANCE_SHEET'),cash=await account('57','Caisse fictive','5','BALANCE_SHEET');
  const scheme=async(event,defs)=>{
   const id=await add("INSERT INTO accounting_schemes(domain_code,event_type,name,journal_id,agency_id,effective_from,status,created_by)VALUES('VENTES',?,?,?,?,'2026-01-01','ACTIVE',?)",[event,'Qualification '+event,journal,agency,actor]);
   for(const [index,[side,amount,accountId,label]] of defs.entries()){
    await add("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label)VALUES(?,?,?,?,'FIXED',?,?)",[id,index+1,side,amount,accountId,label]);
   }
  };
  await scheme('INVOICE_ISSUED',[['DEBIT','TOTAL',receivable,'Créance'],['CREDIT','SUBTOTAL',sale,'Prestation'],['CREDIT','TAX',tax,'TVA']]);
  await scheme('PAYMENT_CONFIRMED',[['DEBIT','AMOUNT',cash,'Caisse'],['CREDIT','AMOUNT',receivable,'Créance soldée']]);
  }
  await pool.execute("UPDATE accounting_automation_control SET started_at=TIMESTAMP(CURDATE()), enabled=TRUE WHERE id=1");
  await discover();
  const references=[['INVOICE_ISSUED:'+invoice.id,29500],...payments.map(p=>['PAYMENT_CONFIRMED:'+p.id,Number(p.amount)])];
  for(const [source,expected] of references){
   const [event]=await query('SELECT id FROM accounting_integration_events WHERE source_key=?',[source]);
   assert.ok(event,source);
   const result=await processEvent(String(event.id),actor);
   assert.equal(result.status,'POSTED',JSON.stringify(result));
   const replay=await processEvent(String(event.id),actor);
   assert.equal(replay.duplicate,true);
   assert.equal(replay.entryId,result.entryId);
   const rows=await query("SELECT e.entry_number,e.status,SUM(l.debit) debit,SUM(l.credit) credit,COUNT(*) line_count FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? GROUP BY e.id",[source]);
   assert.equal(rows.length,1);
   assert.deepEqual([Number(rows[0].debit),Number(rows[0].credit)],[expected,expected]);
   console.log(JSON.stringify({source,rows:rows[0],replay:replay.duplicate}));
  }
  const ledger=await query('SELECT a.label,SUM(l.debit) debit,SUM(l.credit) credit FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.journal_id=? GROUP BY a.id ORDER BY a.number',[journal]);
  const client=ledger.find(row=>row.label==='Créance client fictive');
  assert.deepEqual([Number(client.debit),Number(client.credit)],[29500,29500]);
  const [transit]=await query("SELECT COUNT(*) quantity,SUM(amount) total FROM sav_transit_transfers WHERE agency_id=? AND status='CONFIRME'",[agency]);
  assert.deepEqual([Number(transit.quantity),Number(transit.total)],[1,29500]);
  const movements=await query("SELECT source_type,COUNT(*) quantity,SUM(amount) total FROM treasury_movements WHERE account_id=(SELECT id FROM treasury_accounts WHERE code='QUAL-SAV03' AND agency_id=?) GROUP BY source_type",[agency]);
  assert.equal(movements.length,1);assert.equal(movements[0].source_type,'PAYMENT');assert.deepEqual([Number(movements[0].quantity),Number(movements[0].total)],[2,29500]);
  console.log(JSON.stringify({ledger,transit,movements}));
  const {createApp}=await load('src/app.ts');
  const {issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
  const [user]=await query('SELECT email FROM users WHERE id=?',[actor]);
  const {accessToken}=await issueMysqlAccessToken({userId:actor,email:user.email,agencyId:agency,twoFactorVerified:true});
  const api=sup(createApp());
  const get=(path)=>api.get('/api/accounting/advanced/'+path).query({agencyId:agency,journalId:journal}).set('Authorization','Bearer '+accessToken);
  const [book,balance,journals]=await Promise.all(['ledger','balance','journals'].map(get));
  for(const response of [book,balance,journals])assert.equal(response.status,200,response.text);
  assert.equal(book.body.total,7);
  assert.deepEqual([Number(book.body.totals.debit),Number(book.body.totals.credit)],[59000,59000]);
  assert.equal(Number(balance.body.items.find(row=>row.accountLabel==='Créance client fictive').closing),0);
  assert.equal(journals.body.length,1);
  assert.deepEqual([Number(journals.body[0].entryCount),journals.body[0].sequenceStatus],[3,'CONTINUOUS']);
  console.log(JSON.stringify({HTTP:{grandLivre:book.body.totals,balance:balance.body.items,journal:journals.body[0]}}));
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
