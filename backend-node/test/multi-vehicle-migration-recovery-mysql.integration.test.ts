import assert from 'node:assert/strict';
import {test} from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';

const enabled=process.env.MULTI_VEHICLE_MIGRATION_RECOVERY_TEST==='1';
test('VTE-MULTI migration 184 : reprise après DDL appliqué mais journal non validé',{skip:!enabled,timeout:120000},async()=>{
 assert.match(process.env.DB_NAME??'',/^lca_[a-z0-9_]+$/);
 assert.ok(process.env.DB_PASSWORD,'Mot de passe de la base fictive requis');
 const {bootstrapDatabase}=await import('../src/scripts/database-bootstrap.js');
 const {SimulatedMigrationInterruption}=await import('../src/scripts/mysql-migration-runner.js');
 const connection=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
 try{
  const[before]=await connection.query<RowDataPacket[]>('SELECT MAX(version) version FROM schema_migrations');
  assert.equal(Number(before[0]?.version),183);
  await assert.rejects(bootstrapDatabase({faultHook:event=>{if(event.version===184&&event.step===2&&event.phase==='after-statement-before-journal')throw new SimulatedMigrationInterruption('Qualification interruption 184/2')}}),SimulatedMigrationInterruption);
  const[interrupted]=await connection.query<RowDataPacket[]>('SELECT status FROM schema_migration_steps WHERE version=184 AND step_no=2');
  assert.equal(interrupted[0]?.status,'RUNNING');
  const result=await bootstrapDatabase();
  assert.equal(result.version,185);
  const[steps]=await connection.query<RowDataPacket[]>('SELECT version,step_no,status FROM schema_migration_steps WHERE version IN (184,185) ORDER BY version,step_no');
  assert.equal(steps.length,7);
  assert.ok(steps.every(row=>row.status==='APPLIED'));
  const[links]=await connection.query<RowDataPacket[]>("SELECT COUNT(*) count FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='sales' AND column_name='source_proforma_id'");
  assert.equal(Number(links[0]?.count),1);
 }finally{await connection.end()}
});
