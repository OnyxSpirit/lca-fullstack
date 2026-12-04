import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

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

test('les caisses de service sont visibles mais sans actions comptables directes',()=>{
  const page=read('../src/modules/treasury/TreasuryPage.tsx');
  const service=read('../../backend-node/src/modules/treasury/treasury.service.ts');
  assert.match(service,/END operational_domain/);
  assert.match(page,/canManageAccounts && !a\.operational_domain/);
  assert.match(page,/a\.is_active && !a\.operational_domain/);
  assert.match(service,/await assertOrdinaryTreasuryAccount\(c,String\(a\.id\)\)/);
});
