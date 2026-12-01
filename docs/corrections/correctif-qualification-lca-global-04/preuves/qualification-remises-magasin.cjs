const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const load=file=>import(pathToFileURL(process.cwd()+'/'+file).href);
const supertest=createRequire(process.cwd()+'/package.json')('supertest');
async function main(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 assert.equal(process.env.DB_HOST+':'+process.env.DB_PORT,'127.0.0.1:33403');
 const {createApp}=await load('src/app.ts');
 const {query,pool}=await load('src/config/database.ts');
 const {createMysqlActor}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [concession]=await query('SELECT id FROM concessions ORDER BY id LIMIT 1');
  const suffix=Date.now().toString(36),insert=async(sql,args)=>String((await pool.execute(sql,args))[0].insertId);
  const agencyId=await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession.id,'Remises de recette','RRM'+suffix]);
  const permissions=['parts.quotation.create','parts.sale.create'].map(code=>({code,scope:'AGENCY'}));
  const actor=await createMysqlActor({label:'Remises '+suffix,agencyId,twoFactorVerified:true,permissions});
  const customerId=await insert("INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,'Recette','Remise',?)",['RRM'+suffix,agencyId,actor.userId]);
  const parts=await Promise.all([250000,100000].map((price,index)=>insert('INSERT INTO parts(reference,name,sale_price) VALUES(?,?,?)',['RRM'+suffix+index,'Pièce remise '+index,price])));
  const stockIds=await Promise.all(parts.map(id=>insert('INSERT INTO part_stocks(part_id,agency_id,current_stock) VALUES(?,?,10)',[id,agencyId])));
  const items=[{partId:parts[0],partStockId:stockIds[0],quantity:1,discountPercent:10},{partId:parts[1],partStockId:stockIds[1],quantity:1,discount:15000}];
  const api=supertest(createApp());
  const http=(path,body)=>api.post('/api'+path).set('Authorization','Bearer '+actor.accessToken).send(body);
  const quote=await http('/part-quotations',{agencyId,customerId,idempotencyKey:randomUUID(),items,globalDiscountPercent:10});
  assert.equal(quote.status,201,quote.text);
  const [quoted]=await query('SELECT subtotal,discount_total,tax_total,total,tax_rate_snapshot FROM part_quotations WHERE id=?',[quote.body.id]);
  assert.deepEqual([Number(quoted.subtotal),Number(quoted.discount_total)],[279000,71000]);
  const sale=await http('/part-sales',{agencyId,customerId,idempotencyKey:randomUUID(),items,globalDiscountPercent:10});
  assert.equal(sale.status,201,sale.text);
  const [invoice]=await query('SELECT subtotal,discount_total,tax_total,total FROM invoices WHERE id=?',[sale.body.invoiceId]);
  assert.deepEqual([Number(invoice.subtotal),Number(invoice.discount_total)],[350000,71000]);
  assert.equal(Number(invoice.total),279000+Number(invoice.tax_total));
  const lines=await query('SELECT discount,tax_amount,line_total FROM invoice_items WHERE invoice_id=? ORDER BY id',[sale.body.invoiceId]);
  assert.deepEqual(lines.map(line=>Number(line.discount)),[47500,23500]);
  assert.equal(Number(invoice.tax_total),Number(quoted.tax_total));
  const invalidSale=await http('/part-sales',{agencyId,customerId,idempotencyKey:randomUUID(),items,globalDiscountPercent:10,globalDiscount:1000});
  assert.equal(invalidSale.status,400,invalidSale.text);
  const persisted=await query('SELECT reserved_stock FROM part_stocks WHERE id IN (?,?) ORDER BY id',stockIds);
  assert.deepEqual(persisted.map(line=>Number(line.reserved_stock)),[1,1]);
  console.log(JSON.stringify({case:'COR-01 Magasin',quote:quote.status,sale:sale.status,invalid:invalidSale.status,quoteTotals:quoted,invoice,lineDiscounts:lines.map(line=>line.discount),stockReservations:persisted}));
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
