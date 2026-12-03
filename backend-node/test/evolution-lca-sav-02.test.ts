import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const root=new URL('../',import.meta.url);
const source=(path:string)=>readFile(new URL(path,root),'utf8');

test('EVOLUTION-LCA-SAV-02 : la migration 139 reste additive et porte les étapes persistées',async()=>{
  const sql=await source('database/migrations/139_sav_sequential_workflow.sql');
  assert.match(sql,/ALTER TABLE service_diagnostics/);
  assert.match(sql,/active_step ENUM\('D02','D03','D04','D05','CLOSED'\)/);
  assert.match(sql,/workflow_step ENUM\('OR01','OR02','OR03','OR04','OR05','COMPLETED'\) NULL/);
  assert.match(sql,/CREATE TABLE service_workflow_history/);
  assert.match(sql,/CREATE TABLE service_diagnostic_technicians/);
  assert.match(sql,/CREATE TABLE repair_order_technicians/);
  assert.doesNotMatch(sql,/DROP TABLE|TRUNCATE TABLE|DELETE FROM schema_migrations|UPDATE schema_migrations/i);
});

test('EVOLUTION-LCA-SAV-02 : les transitions sont serveur, verrouillées et séparées de la décision devis',async()=>{
  const routes=await source('src/modules/workshop/workshop.routes.ts');
  for(const route of ['/service-diagnostics/:id/open','/service-diagnostics/:id/complete','/service-diagnostics/:id/pricing/validate','/service-diagnostics/:id/issue','/service-diagnostics/:id/accept','/service-diagnostics/:id/refuse','/repair-orders/:id/workflow/prepare','/repair-orders/:id/workflow/complete-work','/repair-orders/:id/workflow/reconcile','/repair-orders/:id/workflow/finalize'])assert.ok(routes.includes(route),route);
  assert.match(routes,/serviceAccess\('service\.diagnostic\.decide'\)/);
  assert.match(routes,/FOR UPDATE/);
  assert.match(routes,/La création directe d’un OR est interdite/);
  assert.match(routes,/VALUES\([^\n]+,'received','OR01'/);
  assert.match(routes,/QUALITY_FAILED/);
  assert.match(routes,/QUALITY_PASSED/);
});

test('EVOLUTION-LCA-SAV-02 : les techniciens proviennent exclusivement des employés RH éligibles',async()=>{
  const routes=await source('src/modules/workshop/workshop.routes.ts');
  assert.match(routes,/employee_profiles ep JOIN employee_agency_assignments eaa ON eaa\.employee_profile_id=ep\.id AND eaa\.assignment_status='ACTIVE' WHERE ep\.employment_status='active' AND ep\.is_workshop_technician=TRUE AND eaa\.agency_id=\?/);
  assert.match(routes,/service_diagnostic_technicians/);
  assert.match(routes,/repair_order_technicians/);
});
