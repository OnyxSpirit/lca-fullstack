const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const { randomUUID } = require('node:crypto');
const fromBackend = createRequire(process.cwd() + '/package.json');
const sup = fromBackend('supertest');
const load = (path) => import(pathToFileURL(process.cwd() + '/' + path).href);
async function run() {
  assert.match(process.env.DB_NAME, /^lca_sav_magasin_03_test_reprise_[0-9]+$/);
  const { createApp } = await load('src/app.ts');
  const { pool, query } = await load('src/config/database.ts');
  const { issueMysqlAccessToken } = await load('test/helpers/mysql-auth-session-fixture.ts');
  try {
    const [invoice] = await query(`SELECT i.id,i.agency_id,i.created_by,u.email,a.concession_id
      FROM invoices i JOIN users u ON u.id=i.created_by JOIN agencies a ON a.id=i.agency_id
      WHERE i.service_diagnostic_id IS NOT NULL AND i.repair_order_id IS NULL`);
    assert.ok(invoice);
    const [method] = await query('SELECT id FROM payment_methods WHERE is_active AND NOT requires_attachment AND NOT requires_reference ORDER BY id LIMIT 1');
    assert.ok(method);
    const [stored] = await query("SELECT id FROM treasury_accounts WHERE code='QUAL-SAV03' AND concession_id=?", [invoice.concession_id]);
    let account = stored?.id;
    if (!account) {
      const [created] = await pool.execute("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY','QUAL-SAV03','Caisse fictive SAV','CASH','XAF',?)", [invoice.concession_id, invoice.agency_id, invoice.created_by]);
      account = created.insertId;
      await pool.execute('INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,is_active,created_by,updated_by) VALUES(?,?,?,?,TRUE,?,?)', [invoice.concession_id,invoice.agency_id,method.id,account,invoice.created_by,invoice.created_by]);
      await pool.execute('INSERT INTO treasury_flow_configurations(concession_id,is_ready,activated_at) VALUES(?,TRUE,NOW()) ON DUPLICATE KEY UPDATE is_ready=TRUE,activated_at=NOW()', [invoice.concession_id]);
    }
    const {accessToken} = await issueMysqlAccessToken({userId:String(invoice.created_by),email:invoice.email,agencyId:String(invoice.agency_id),twoFactorVerified:true});
    const api=sup(createApp());
    const auth = request => request.set('Authorization','Bearer '+accessToken);
    const payment = (amount,idempotencyKey) => auth(api.post('/api/invoices/'+invoice.id+'/payments')).send({amount,idempotencyKey,paymentMethodId:String(method.id),treasuryAccountId:String(account)});
    const partial=await payment(10000,'qual-sav03-partiel'), replay=await payment(10000,'qual-sav03-partiel');
    assert.ok([200,201].includes(partial.status),partial.text);
    assert.equal(replay.status,200,replay.text);
    assert.equal(replay.body.id,partial.body.id);
    assert.equal(replay.body.duplicate,true);
    const final=await payment(19500,'qual-sav03-solde');
    assert.ok([200,201].includes(final.status),final.text);
    assert.equal(final.body.balanceDue,0,final.text);
    const over=await payment(1,randomUUID()); assert.equal(over.status,409,over.text);
    const [paymentRows] = await query("SELECT COUNT(*) quantity,SUM(amount) amount FROM payments WHERE invoice_id=? AND status='confirmed'", [invoice.id]);
    assert.deepEqual([Number(paymentRows.quantity),Number(paymentRows.amount)],[2,29500]);
    const [treasury] = await query("SELECT COUNT(*) quantity,SUM(amount) amount FROM treasury_movements WHERE source_type='PAYMENT' AND source_id IN (?,?) AND direction='IN'", [partial.body.id,final.body.id]);
    assert.deepEqual([Number(treasury.quantity),Number(treasury.amount)],[2,29500]);
    console.log(JSON.stringify({partial:partial.status,replay:replay.status,final:final.status,overpayment:over.status,payments:paymentRows,treasury}));
    const balance=await auth(api.get('/api/sav/transit'));
    assert.equal(balance.status,200,balance.text);
    const payload={agencyId:String(invoice.agency_id),paymentMethodId:String(method.id),destinationAccountId:String(account),amount:29500,idempotencyKey:'qual-sav03-transit'};
    const initiate=await auth(api.post('/api/sav/transit')).send(payload);
    console.log(JSON.stringify({before:balance.body.balances,initiate:initiate.status,message:initiate.body.message}));
    assert.equal(initiate.status,201,initiate.text);
    assert.equal(balance.body.balances.find(row=>row.agencyId===String(invoice.agency_id))?.available,29500);
    const duplicate=await auth(api.post('/api/sav/transit')).send(payload);
    assert.equal(duplicate.status,200,duplicate.text);
    assert.equal(duplicate.body.id,initiate.body.id);
    const decision=await auth(api.post('/api/sav/transit/'+initiate.body.id+'/decision')).send({decision:'CONFIRME'});
    assert.equal(decision.status,200,decision.text);
    const [transfer]=await query('SELECT status,initiated_by,decided_by,initiated_at,decided_at,amount FROM sav_transit_transfers WHERE id=?',[initiate.body.id]);
    assert.equal(transfer.status,'CONFIRME');
    assert.equal(String(transfer.initiated_by),String(invoice.created_by));
    assert.equal(String(transfer.decided_by),String(invoice.created_by));
    assert.ok(transfer.initiated_at&&transfer.decided_at);
    const after=await auth(api.get('/api/sav/transit'));assert.equal(after.status,200,after.text);
    assert.equal(after.body.balances.find(row=>row.agencyId===String(invoice.agency_id))?.available,0);
    console.log(JSON.stringify({duplicate:duplicate.status,decision:decision.status,transfer,after:after.body.balances}));
  } finally { await pool.end(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
