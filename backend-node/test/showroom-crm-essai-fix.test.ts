import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {PoolConnection} from 'mysql2/promise';
import {completeTestDriveVisit} from '../src/modules/showroom/showroom.routes.js';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const routes=read('../src/modules/showroom/showroom.routes.ts');
const migration=read('../database/migrations/052_showroom_visit_origin.sql');
const baseline=read('../database/baseline/001_initial_schema.sql');

test('ORIGIN-01..05 origine explicite, déterministe et sans heuristique',()=>{
  for(const source of[migration,baseline]){
    assert.match(source,/origin ENUM\('showroom','crm'\) NOT NULL DEFAULT 'showroom'/);
    assert.match(source,/crm_test_drive/);
  }
  assert.match(routes,/INSERT INTO showroom_visits[^;]+VALUES\(\?,\?,'showroom'/);
  assert.match(routes,/INSERT INTO showroom_visits[^;]+VALUES\(\?,\?,'crm'/);
  assert.doesNotMatch(routes,/lead_id\s+IS\s+NOT\s+NULL[^;]+origin/i);
  assert.doesNotMatch(routes,/SET\s+origin\s*=/i);
});

test('REC02 clôture la visite associée aux essais CRM et Showroom',async()=>{
  const statements:Array<{sql:string;params:unknown[]}>=[];
  const connection={execute:async(sql:string,params:unknown[]=[])=>{statements.push({sql,params});return[{affectedRows:1},[]]}} as unknown as PoolConnection;
  await completeTestDriveVisit(connection,'10','showroom');
  await completeTestDriveVisit(connection,'20','crm');
  assert.deepEqual(statements.map(row=>row.params),[['showroom','10'],['crm','20']]);
  for(const statement of statements){
    assert.match(statement.sql,/status='completed'/);
    assert.match(statement.sql,/outcome=IF\(\?='crm','crm_test_drive',outcome\)/);
    assert.match(statement.sql,/WHERE id=\? AND status='in_progress'/);
  }
});

test('TX-01..04 retour, activité CRM et clôture partagent la transaction existante',()=>{
  const start=routes.indexOf("patch('/showroom/test-drives/:id/complete'");
  const end=routes.indexOf("post('/showroom/:id/convert-to-lead'",start);
  const handler=routes.slice(start,end);
  assert.match(handler,/withCurrentAgencyBusinessAuthorizationRetry\(request,'showroom\.status\.update',async\(connection/);
  assert.match(handler,/status='completed',mileage_in=\?,returned_at=NOW\(\)/);
  assert.match(handler,/UPDATE vehicles SET mileage=GREATEST/);
  assert.match(handler,/INSERT INTO activities/);
  assert.match(handler,/completeTestDriveVisit\(connection/);
  assert.ok(handler.indexOf('assertTestDriveReturnAllowed(row,mileage)')<handler.indexOf("UPDATE showroom_test_drives SET status='completed'"));
  assert.match(handler,/assertTestDriveReturnAllowed\(row,mileage\)/);
});

test('HIST-01..03 migration additive et conservatrice',()=>{
  assert.doesNotMatch(migration,/UPDATE\s+showroom_visits/i);
  assert.doesNotMatch(migration,/lead_id\s+IS\s+NOT\s+NULL/i);
  assert.doesNotMatch(migration,/DROP|DELETE|TRUNCATE/i);
});

test('RBAC-01..03 permission et scopes existants restent autoritaires',()=>{
  assert.match(routes,/test-drives\/:id\/complete',requireAgencyBusinessPermission\('showroom\.status\.update'\)/);
  assert.match(routes,/level==='OWN'&&String\(row\.advisor_id\)!==context\.userId/);
  for(const level of['AGENCY','OWN'])assert.match(routes,new RegExp(`level==='${level}'`));
  assert.doesNotMatch(routes,/level==='GLOBAL'|level==='CONCESSION'/);
});
