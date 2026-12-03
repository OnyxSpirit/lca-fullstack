import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const detail=read('src/modules/service/RepairOrderDetailPage.tsx'),quick=read('src/components/layout/QuickActionModal.tsx'),app=read('src/App.tsx');
for(const permission of ['service.order.receive','service.order.diagnose','service.order.approve','service.order.quality_control','service.order.handover','service.order.cancel','service.order.assign_technician','service.documents.view'])test(`action masquée sans ${permission}`,()=>assert.match(detail,new RegExp(permission.replaceAll('.','\\.'))));
test('facturation automatique ne dépend pas d’une action manuelle dans l OR',()=>{assert.doesNotMatch(detail,/Générer facture atelier|billing\.invoice\.create|billing\.invoice\.issue/);assert.match(detail,/facture est générée automatiquement/)});
test('pièces exigent les permissions Parts spécialisées',()=>{
  for(const permission of ['parts.reservation.view','parts.reservation.create','parts.reservation.consume','parts.reservation.release'])assert.match(detail,new RegExp(permission.replaceAll('.','\\.')));
  assert.doesNotMatch(detail,/can\('parts\.stock\.adjust'\)/);
});
test('restitution utilise le booléen financier minimal',()=>assert.match(detail,/financiallyCleared/));
test('Quick Action OR exacte',()=>{assert.match(quick,/service\.order\.create/);assert.doesNotMatch(quick,/service\.create/)});
test('module SAV exact',()=>assert.match(app,/service:'service\.order\.view'/));
test('aucun rôle ne pilote le détail SAV',()=>assert.doesNotMatch(detail,/SERVICE_ADVISOR|SERVICE_MANAGER|WORKSHOP_MANAGER|TECHNICIAN|DIRECTOR|roles\.includes/));

test('Les boutons PDF de l’OR suivent le droit de leur route',()=>{
  assert.match(detail,/can\("service\.documents\.view"\)&&<Button[^\n]+?openBusinessPdf\('repair_order',ro\.id\)/);
  assert.match(detail,/can\("service\.order\.view"\)&&<>[^\n]+?diagnostic-pdf[^\n]+?quality-control-pdf[^\n]+?handover-pdf/);
});
