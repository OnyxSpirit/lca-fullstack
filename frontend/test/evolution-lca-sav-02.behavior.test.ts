import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const root=new URL('../',import.meta.url);
const source=(path:string)=>readFile(new URL(path,root),'utf8');

test('EVOLUTION-LCA-SAV-02 : la réception expose les libellés et validations demandés',async()=>{
  const modal=await source('src/modules/service/NewRepairOrderModal.tsx');
  assert.match(modal,/Ouvrir un nouveau diagnostic/);
  assert.match(modal,/Le prénom est obligatoire/);
  assert.match(modal,/Le téléphone est obligatoire/);
  assert.match(modal,/E-mail \(facultatif\)/);
  assert.match(modal,/Continuer avec un nouveau client/);
  assert.doesNotMatch(modal,/placeholder="Ville"/);
  assert.doesNotMatch(modal,/city:currentAgency/);
  assert.match(modal,/requestKey:receptionRequestKey\.current/);
});

test('EVOLUTION-LCA-SAV-02 : Diagnostics SAV et Devis SAV sont des vues séparées',async()=>{
  const dashboard=await source('src/modules/service/ServiceDashboardPage.tsx');
  const panel=await source('src/modules/service/DiagnosticsPanel.tsx');
  assert.match(dashboard,/\['diagnostics','Diagnostics SAV'/);
  assert.match(dashboard,/\['quotes','Devis SAV'/);
  assert.match(panel,/mode === 'quotes'.*status=QUOTED/);
  assert.match(panel,/mode === 'quotes'.*service\.diagnostic\.decide/s);
  assert.match(panel,/service-diagnostics\/\$\{selected\}\/refuse/);
  assert.match(panel,/active_step === 'D02'/);
  assert.match(panel,/active_step === 'D03'/);
  assert.match(panel,/active_step === 'D04'/);
  assert.match(panel,/active_step === 'D05'/);
});

test('EVOLUTION-LCA-SAV-02 : un OR séquentiel n’affiche qu’une carte opérationnelle dédiée',async()=>{
  const page=await source('src/modules/service/RepairOrderDetailPage.tsx');
  const hooks=await source('src/api/erpHooks.ts');
  assert.match(page,/if\(ro\.workflowStep\)return <SequentialRepairOrder/);
  for(const step of ['OR01','OR02','OR03','OR04','OR05','COMPLETED'])assert.ok(page.includes(step),step);
  assert.match(page,/Une seule carte opérationnelle est active/);
  assert.match(page,/Terminer la tâche/);
  assert.match(hooks,/workflowStep:r\.workflow_step/);
  assert.match(hooks,/workflowTechnicians:\(r\.workflowTechnicians/);
  assert.match(hooks,/technicianAssignments:\(x\.technician_assignments/);
});
