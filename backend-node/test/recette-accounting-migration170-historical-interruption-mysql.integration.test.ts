import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pool} from '../src/config/database.js';
import {executeResilientMigration,SimulatedMigrationInterruption} from '../src/scripts/mysql-migration-runner.js';

test('migration 170 sur copie historique : DDL appliqué avant journal puis reprise contrôlée',{
  skip:process.env.RUN_DEMARRAGE_MIGRATIONS_MYSQL!=='1',
},async()=>{
  const connection=await pool.getConnection();
  try{
    const [before]:any=await connection.execute('SELECT MAX(version) AS version FROM schema_migrations');
    assert.equal(Number(before[0].version),169);
    const migration={version:170,name:'170_accounting_journal_unique_name.sql',sql:readFileSync(new URL('../database/migrations/170_accounting_journal_unique_name.sql',import.meta.url),'utf8')};
    await assert.rejects(
      ()=>executeResilientMigration(connection,migration,event=>{
        if(event.phase==='after-statement-before-journal'&&event.step===3)throw new SimulatedMigrationInterruption('Interruption contrôlée après index unique');
      },false),
      SimulatedMigrationInterruption,
    );
    const [index]:any=await connection.execute("SELECT COUNT(*) AS total FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='accounting_journals' AND index_name='uq_accounting_journal_name'");
    assert.equal(Number(index[0].total),1);
    const [running]:any=await connection.execute('SELECT status FROM schema_migration_steps WHERE version=170 AND step_no=3');
    assert.equal(running[0].status,'RUNNING');
    await executeResilientMigration(connection,migration,undefined,false);
    const [steps]:any=await connection.execute('SELECT step_no,status FROM schema_migration_steps WHERE version=170 ORDER BY step_no');
    assert.deepEqual(steps.map((row:any)=>[Number(row.step_no),row.status]),[[1,'APPLIED'],[2,'APPLIED'],[3,'APPLIED']]);
    const [duplicates]:any=await connection.execute('SELECT COUNT(*) AS total FROM (SELECT LOWER(TRIM(name)) normalized_name FROM accounting_journals GROUP BY LOWER(TRIM(name)) HAVING COUNT(*)>1) groups_with_duplicates');
    assert.equal(Number(duplicates[0].total),0);
  }finally{
    connection.release();
    await pool.end();
  }
});
