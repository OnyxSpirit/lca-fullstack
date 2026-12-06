import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const routes = readFileSync(new URL('../src/modules/hr/hr-provider-contract.routes.ts', import.meta.url), 'utf8');
test('LOT4.1 conserve la modification du brouillon sous permission et verrou', () => {
  assert.match(routes, /patch\('\/hr\/provider-contracts\/:id',requirePermission\('hr\.provider\.contract\.manage'\)/);
  assert.match(routes, /contract\(r,'hr\.provider\.contract\.manage',contractId,c,true\)/);
  assert.match(routes, /current\.status!=='DRAFT'/);
});
test('LCA-05 fige les exigences attribuées et conserve les paramètres individuels', () => {
  assert.match(routes, /modelRequirements\(c,typeId/);
  assert.match(routes, /if\(b\.requirements!=null\)throw/);
  assert.match(routes, /duration_value_snapshot/);
  assert.match(routes, /type\?type\.provider_payment_terms:current\.payment_terms/);
  assert.doesNotMatch(routes, /put\('\/hr\/provider-contracts\/:id\/requirements'/);
});
