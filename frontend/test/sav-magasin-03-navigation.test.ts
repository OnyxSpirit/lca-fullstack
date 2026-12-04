import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {canNavigateWithPermissions} from '../src/navigation/permissions.ts';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('la caisse Magasin reste accessible depuis son module, sans section comptable distincte',()=>{
  const navigation=read('../src/modules/treasury/TreasuryWorkspace.tsx');
  const routes=read('../src/App.tsx');
  const parts=read('../src/modules/parts/SparePartsPage.tsx');
  assert.doesNotMatch(navigation,/label:'Transit Magasin'/);
  assert.match(routes,/path="treasury\/parts-transit"[^\n]*PermissionGuard permission="parts\.transit\.view"[^\n]*Navigate to="\/parts\/transit"/);
  assert.match(routes,/path="parts\/transit"[^\n]*PermissionGuard permission="parts\.transit\.view"[^\n]*PartsTransitSection/);
  assert.match(routes,/path="service\/transit"[^\n]*PermissionGuard permission="service\.transit\.view"[^\n]*SavTransitSection/);
  assert.match(parts,/activeTab==='transit'/);
});

test('la création SAV unique et les caisses accessibles uniquement depuis les modules',()=>{
  const sav=read('../src/modules/service/SavBusinessSections.tsx');
  const boxes=read('../src/modules/service/OperationalCashBoxesPanel.tsx');
  const sidebar=read('../src/components/layout/Sidebar.tsx');
  const app=read('../src/App.tsx');
  assert.doesNotMatch(sav,/La caisse SAV n’est pas configurée|Créer la caisse SAV/);
  assert.match(sav,/<OperationalCashBoxesPanel domain=\{domain\}/);
  assert.match(boxes,/Caisses \{domain==='sav'\?'SAV':'Magasin'\}/);
  assert.match(boxes,/Nom de la caisse/);
  assert.match(boxes,/Moyens de paiement acceptés/);
  assert.doesNotMatch(sidebar,/label: 'Caisse de transit SAV'|label: 'Caisse de transit Magasin'/);
  assert.match(app,/path="service"[^\n]*TransitModuleGuard module="service" transitPermission="service\.transit\.view"/);
  assert.match(app,/path="parts"[^\n]*TransitModuleGuard module="parts" transitPermission="parts\.transit\.view"/);
  assert.equal(canNavigateWithPermissions({'service.transit.view':'AGENCY'},'/service'),true);
  assert.equal(canNavigateWithPermissions({'parts.transit.view':'AGENCY'},'/parts'),true);
  assert.equal(canNavigateWithPermissions({'service.transit.view':'AGENCY'},'/parts'),false);
  assert.equal(canNavigateWithPermissions({'parts.transit.view':'AGENCY'},'/service'),false);
});

test('les caisses de service sont visibles mais sans actions comptables directes',()=>{
  const page=read('../src/modules/treasury/TreasuryPage.tsx');
  const service=read('../../backend-node/src/modules/treasury/treasury.service.ts');
  assert.match(service,/END operational_domain/);
  assert.match(page,/canManageAccounts && !a\.operational_domain/);
  assert.match(page,/a\.is_active && !a\.operational_domain/);
  assert.match(service,/await assertOrdinaryTreasuryAccount\(c,String\(a\.id\)\)/);
});
