import test from 'node:test';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pool} from '../src/config/database.js';
import {ensureMigrationStepJournal,executeResilientMigration,SimulatedMigrationInterruption} from '../src/scripts/mysql-migration-runner.js';

test('migration 173 : reprise après premier DDL appliqué avant journal, postconditions exactes',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const c=await pool.getConnection();
 const schema=`lca_migration173_${randomUUID().replaceAll('-','').slice(0,12)}`;
 try{
  await c.query('CREATE DATABASE '+schema);
  await c.query('USE '+schema);
  await c.query('CREATE TABLE agencies(id BIGINT UNSIGNED PRIMARY KEY) ENGINE=InnoDB');
  await c.query('CREATE TABLE users(id BIGINT UNSIGNED PRIMARY KEY) ENGINE=InnoDB');
  await c.query('CREATE TABLE accounting_fixed_assets(id BIGINT UNSIGNED PRIMARY KEY) ENGINE=InnoDB');
  await c.query('CREATE TABLE accounting_entries(id BIGINT UNSIGNED PRIMARY KEY) ENGINE=InnoDB');
  await ensureMigrationStepJournal(c);
  const migration={version:173,name:'173_accounting_depreciation_schedule.sql',sql:readFileSync(new URL('../database/migrations/173_accounting_depreciation_schedule.sql',import.meta.url),'utf8')};
  await assert.rejects(()=>executeResilientMigration(c,migration,event=>{if(event.phase==='after-statement-before-journal'&&event.step===1)throw new SimulatedMigrationInterruption('Interruption contrôlée')},false),SimulatedMigrationInterruption);
  const[before]:any=await c.execute('SELECT status FROM schema_migration_steps WHERE version=173 AND step_no=1');assert.equal(before[0].status,'RUNNING');
  const[existing]:any=await c.execute("SELECT COUNT(*) total FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='accounting_depreciation_schedules'");assert.equal(Number(existing[0].total),1);
  await executeResilientMigration(c,migration,undefined,false);
  const[after]:any=await c.execute('SELECT step_no,status FROM schema_migration_steps WHERE version=173 ORDER BY step_no');assert.deepEqual(after.map((row:any)=>[Number(row.step_no),row.status]),[[1,'APPLIED'],[2,'APPLIED']]);
  await executeResilientMigration(c,migration,undefined,false);
  const[second]:any=await c.execute('SELECT COUNT(*) total FROM schema_migration_steps WHERE version=173');assert.equal(Number(second[0].total),2);
 }finally{await c.query('USE '+process.env.DB_NAME);await c.query('DROP DATABASE IF EXISTS '+schema);c.release();await pool.end()}
});
