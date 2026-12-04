import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {repairWorkflowActionLabel,repairWorkflowNote,repairWorkflowStepLabel} from '../src/modules/service/repairWorkflowLabels.ts';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('le parcours OR présente les étapes, événements et notes en français',()=>{
  assert.equal(repairWorkflowStepLabel('COMPLETED'),'Terminé');
  for(const step of ['OR01','OR02','OR03','OR04','OR05'])assert.doesNotMatch(repairWorkflowStepLabel(step),/OR0[1-5]/);
  assert.equal(repairWorkflowActionLabel('ORDER_FINALIZED'),'Ordre de réparation finalisé');
  assert.equal(repairWorkflowActionLabel('QUALITY_PASSED'),'Contrôle qualité validé');
  assert.equal(repairWorkflowActionLabel('WORK_COMPLETED'),'Travaux terminés');
  assert.equal(repairWorkflowActionLabel('RECONCILIATION_COMPLETED'),'Rapprochement des pièces terminé');
  assert.equal(repairWorkflowNote('{"actualHours":2,"interventionId":42}'),'Heures réalisées : 2 · Intervention : 42');
  const detail=read('../src/modules/service/RepairOrderDetailPage.tsx');
  assert.match(detail,/repairWorkflowStepLabel\(entry\.toStep\)/);
  assert.match(detail,/repairWorkflowDate\(entry\.changedAt\)/);
});

test('les caisses sont en tableau paginé et les panneaux conservent leurs formulaires',()=>{
  const boxes=read('../src/modules/service/OperationalCashBoxesPanel.tsx');
  const transit=read('../src/modules/service/SavBusinessSections.tsx');
  const panel=read('../src/components/common/ExpandableSection.tsx');
  assert.match(boxes,/<table/);
  for(const title of ['Nom de la caisse','Description','Moyens de paiement acceptés','Solde disponible','Statut','Actions'])assert.ok(boxes.includes(title));
  assert.match(boxes,/useState\(10\)/);
  assert.match(boxes,/ordered\.slice\(/);
  assert.match(boxes,/<ServerPagination/);
  for(const title of ['Créer une caisse','Transférer des fonds vers la comptabilité','Affectation des encaissements','Nouvelle dépense','Factures internes SAV–Magasin','Historique des transferts','Historique des opérations'])assert.ok(boxes.includes(title)||transit.includes(title));
  assert.match(panel,/<details ref=\{details\}/);
  assert.doesNotMatch(panel,/\bopen=\{/);
});
