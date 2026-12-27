import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import mysql,{type ResultSetHeader,type RowDataPacket} from 'mysql2/promise';

const enabled=process.env.MULTI_VEHICLE_MIGRATION_MYSQL_TEST==='1';
const tables=['sales','sale_items','invoices','invoice_items','payments','vehicle_warranty_contracts','deliveries','accounting_entries','documents','proformas','proforma_items','leads'] as const;

test('VTE-MULTI migration 184/185 : base vierge et copie historique conservent les données',{skip:!enabled,timeout:600000},async()=>{
 const root183=process.env.MULTI_MIGRATION_ROOT_183,root185=process.env.MULTI_MIGRATION_ROOT_185;
 assert.ok(root183&&root185,'Racines de migrations isolées 183 et 185 requises');
 assert.ok(process.env.DB_PASSWORD,'Mot de passe de la base fictive requis');
 const originalName=process.env.DB_NAME,originalRoot=process.env.DATABASE_ROOT;
 assert.match(originalName??'',/^lca_[a-z0-9_]+$/);
 const stamp=randomUUID().slice(0,8),fresh=process.env.MULTI_MIGRATION_FRESH_DB??`lca_mv_fresh_${stamp}`,history=process.env.MULTI_MIGRATION_HISTORY_DB??`lca_mv_history_${stamp}`;
 assert.match(fresh,/^lca_mv_[a-z0-9_]+$/);assert.match(history,/^lca_mv_[a-z0-9_]+$/);assert.notEqual(fresh,history);
 const db=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),user:process.env.DB_USER,password:process.env.DB_PASSWORD,multipleStatements:true});
 try{
  const {bootstrapDatabase}=await import('../src/scripts/database-bootstrap.js');
  for(const name of [fresh,history]){
   if(name!==process.env.MULTI_MIGRATION_FRESH_DB&&name!==process.env.MULTI_MIGRATION_HISTORY_DB)await db.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
   process.env.DB_NAME=name;process.env.DATABASE_ROOT=root183;
   const base=await bootstrapDatabase();assert.equal(base.version,183);
  }
  process.env.DB_NAME=history;await db.query(`USE \`${history}\``);
  const insert=async(sql:string,params:unknown[]=[])=>String((await db.execute<ResultSetHeader>(sql,params))[0].insertId);
  const concession=await insert('INSERT INTO concessions(name,code,currency_code) VALUES(?,?,?)',['Historique fictif',`MV${stamp}`,'XAF']);
  const agency=await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,'Agence historique',`MA${stamp}`]);
  const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name) VALUES(?,?,?,?)',[`MC${stamp}`,agency,'Client','Historique']);
  const vehicle=await insert('INSERT INTO vehicles(agency_id,vin,identity_brand,identity_model,vehicle_type,status) VALUES(?,?,?,?,?,?)',[agency,`H${stamp}`.padEnd(17,'0'),'Marque fictive','Modèle fictif','new','available']);
  const sale=await insert('INSERT INTO sales(sale_number,customer_id,agency_id) VALUES(?,?,?)',[`MS${stamp}`,customer,agency]);
  await insert('INSERT INTO sale_items(sale_id,vehicle_id,description,quantity,unit_price,line_total) VALUES(?,?,?,1,1000,1000)',[sale,vehicle,'Véhicule historique']);
  const invoice=await insert("INSERT INTO invoices(invoice_number,agency_id,customer_id,sale_id,invoice_type,issue_date,total) VALUES(?,?,?,?,'vehicle',CURRENT_DATE(),1000)",[ `MI${stamp}`,agency,customer,sale]);
  await insert('INSERT INTO invoice_items(invoice_id,vehicle_id,description,quantity,unit_price,line_total) VALUES(?,?,?,1,1000,1000)',[invoice,vehicle,'Véhicule historique']);
  const[methods]=await db.query<RowDataPacket[]>("SELECT id FROM payment_methods WHERE code='CASH' LIMIT 1");assert.equal(methods.length,1);
  await insert('INSERT INTO payments(payment_number,invoice_id,customer_id,payment_method_id,amount) VALUES(?,?,?,?,1000)',[`MP${stamp}`,invoice,customer,methods[0]!.id]);
  await insert('INSERT INTO vehicle_warranty_contracts(sale_id,vehicle_id,customer_id) VALUES(?,?,?)',[sale,vehicle,customer]);
  await insert('INSERT INTO deliveries(delivery_number,sale_id,customer_id,vehicle_id,agency_id) VALUES(?,?,?,?,?)',[`MD${stamp}`,sale,customer,vehicle,agency]);
  const proforma=await insert('INSERT INTO proformas(customer_id,agency_id) VALUES(?,?)',[customer,agency]);
  await insert('INSERT INTO proforma_items(proforma_id,description,quantity,unit_price) VALUES(?,?,1,1000)',[proforma,'Véhicule historique']);
  await insert('INSERT INTO leads(customer_id,agency_id) VALUES(?,?)',[customer,agency]);
  await insert('INSERT INTO documents(file_name,file_url,entity_type,entity_id,agency_id) VALUES(?,?,?,?,?)',[`preuve-${stamp}.pdf`,`/lab/fiction/${stamp}.pdf`,'invoice',invoice,agency]);
  const before=new Map<string,RowDataPacket[]>(),projections=new Map<string,string>();
  for(const table of tables){const[columns]=await db.query<RowDataPacket[]>('SELECT column_name FROM information_schema.columns WHERE table_schema=? AND table_name=? ORDER BY ordinal_position',[history,table]);projections.set(table,columns.map(row=>`\`${String(row.COLUMN_NAME??row.column_name)}\``).join(','));const[rows]=await db.query<RowDataPacket[]>(`SELECT ${projections.get(table)} FROM \`${table}\` ORDER BY id`);before.set(table,rows);}
  assert.ok(before.get('sales')!.length>0);assert.ok(before.get('payments')!.length>0);assert.ok(before.get('deliveries')!.length>0);
  for(const name of [fresh,history]){
   process.env.DB_NAME=name;process.env.DATABASE_ROOT=root185;
   const upgraded=await bootstrapDatabase();assert.equal(upgraded.version,185);
   const[versions]=await db.query<RowDataPacket[]>(`SELECT version FROM \`${name}\`.schema_migrations WHERE version IN (184,185) ORDER BY version`);assert.deepEqual(versions.map(row=>Number(row.version)),[184,185]);
   const[failed]=await db.query<RowDataPacket[]>(`SELECT COUNT(*) count FROM \`${name}\`.schema_migration_steps WHERE status<>'APPLIED'`);assert.equal(Number(failed[0]!.count),0);
   const[columns]=await db.query<RowDataPacket[]>("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema=? AND ((table_name='sale_items' AND column_name IN ('commercial_group_ref','commercial_unit_price','source_proforma_item_id')) OR (table_name='leads' AND column_name='vehicle_needs') OR (table_name='proforma_items' AND column_name='commercial_group_ref'))",[name]);assert.equal(columns.length,5);
  }
  for(const table of tables){
   const[upgraded]=await db.query<RowDataPacket[]>(`SELECT ${projections.get(table)} FROM \`${history}\`.\`${table}\` ORDER BY id`);
   assert.deepEqual(upgraded,before.get(table),`${table} historique modifié`);
  }
  const[indexes]=await db.query<RowDataPacket[]>("SELECT column_name FROM information_schema.statistics WHERE table_schema=? AND table_name='vehicle_warranty_contracts' AND index_name='uq_vwc_sale_vehicle' ORDER BY seq_in_index",[history]);
  assert.deepEqual(indexes.map(row=>String(row.COLUMN_NAME??row.column_name)),['sale_id','vehicle_id']);
 }finally{process.env.DB_NAME=originalName;if(originalRoot===undefined)delete process.env.DATABASE_ROOT;else process.env.DATABASE_ROOT=originalRoot;await db.end();}
});
