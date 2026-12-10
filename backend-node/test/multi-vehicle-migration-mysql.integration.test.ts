import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';

const enabled=process.env.MULTI_VEHICLE_MIGRATION_MYSQL_TEST==='1';
const source='lca_finres_fresh_20261209',fresh='lca_multi_fresh_20261210',history='lca_multi_history_20261210';
const tables=['sales','sale_items','invoices','invoice_items','payments','vehicle_warranty_contracts','deliveries','accounting_entries','documents','proformas','proforma_items','leads'] as const;

test('VTE-MULTI migration 184/185 : base vierge et copie historique conservent les données',{skip:!enabled,timeout:120000},async()=>{
 const passwordFile=process.env.MULTI_QUAL_PASSWORD_FILE;
 assert.equal(passwordFile,'/tmp/lca-finres-qual-root-20261209');
 const connection=await mysql.createConnection({host:'127.0.0.1',port:32768,user:'root',password:readFileSync(passwordFile,'utf8').trim()});
 try{
  for(const database of [fresh,history]){
   const[versions]=await connection.query<RowDataPacket[]>(`SELECT version FROM \`${database}\`.schema_migrations WHERE version IN (184,185) ORDER BY version`);
   assert.deepEqual(versions.map(row=>Number(row.version)),[184,185]);
   const[failed]=await connection.query<RowDataPacket[]>(`SELECT COUNT(*) count FROM \`${database}\`.schema_migration_steps WHERE status<>'APPLIED'`);
   assert.equal(Number(failed[0]?.count),0);
   const[columns]=await connection.query<RowDataPacket[]>(`SELECT table_name,column_name FROM information_schema.columns WHERE table_schema=? AND ((table_name='sale_items' AND column_name IN ('commercial_group_ref','commercial_unit_price','source_proforma_item_id')) OR (table_name='leads' AND column_name='vehicle_needs') OR (table_name='proforma_items' AND column_name='commercial_group_ref'))`,[database]);
   assert.equal(columns.length,5);
  }
  for(const table of tables){
   const[columns]=await connection.query<RowDataPacket[]>(`SELECT column_name FROM information_schema.columns WHERE table_schema=? AND table_name=? ORDER BY ordinal_position`,[source,table]);
   const projection=columns.map(row=>`\`${String(row.COLUMN_NAME??row.column_name)}\``).join(',');
   const[original]=await connection.query<RowDataPacket[]>(`SELECT ${projection} FROM \`${source}\`.\`${table}\` ORDER BY id`);
   const[upgraded]=await connection.query<RowDataPacket[]>(`SELECT ${projection} FROM \`${history}\`.\`${table}\` ORDER BY id`);
   assert.deepEqual(upgraded,original,`${table} historique modifié`);
  }
  const[indexes]=await connection.query<RowDataPacket[]>(`SELECT index_name,column_name FROM information_schema.statistics WHERE table_schema=? AND table_name='vehicle_warranty_contracts' AND index_name='uq_vwc_sale_vehicle' ORDER BY seq_in_index`,[history]);
  assert.deepEqual(indexes.map(row=>String(row.COLUMN_NAME??row.column_name)),['sale_id','vehicle_id']);
 }finally{await connection.end()}
});
