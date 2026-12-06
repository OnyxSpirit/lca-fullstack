import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAllocation, resolveAssignmentAllocation } from '../src/modules/hr/hr-contribution-allocation.js';
import { calculateContribution } from '../src/modules/hr/hr-contribution-calculation.js';

test('les trois modes imposent une répartition cohérente', () => {
  assert.deepEqual(parseAllocation({ allocationMode: 'EMPLOYEE' }), { mode: 'EMPLOYEE', share: 100, employerShare: 0 });
  assert.deepEqual(parseAllocation({ allocationMode: 'EMPLOYER' }), { mode: 'EMPLOYER', share: 0, employerShare: 100 });
  assert.deepEqual(parseAllocation({ allocationMode: 'SHARED', employeeSharePercent: 40 }), { mode: 'SHARED', share: 40, employerShare: 60 });
  assert.throws(() => parseAllocation({ allocationMode: 'EMPLOYEE', employeeSharePercent: 40 }), /parts doivent correspondre/);
  for (const shares of [[0, 100], [100, 0], [40, 50], [-1, 101], [33.333, 66.667]]) {
    assert.throws(() => parseAllocation({ allocationMode: 'SHARED', employeeSharePercent: shares[0], employerSharePercent: shares[1] }));
  }
});

test('le défaut est copié, la personnalisation et le retour au défaut restent indépendants', () => {
  const first = resolveAssignmentAllocation('SHARED', '40.00', {});
  const second = resolveAssignmentAllocation('SHARED', '40.00', {});
  assert.deepEqual(first, { mode: 'SHARED', share: 40, employerShare: 60, origin: 'DEFAULT' });
  assert.deepEqual(second, first);
  const custom = resolveAssignmentAllocation('SHARED', '40.00', { allocationMode: 'EMPLOYER' });
  assert.deepEqual(custom, { mode: 'EMPLOYER', share: 0, employerShare: 100, origin: 'CUSTOM' });
  assert.deepEqual(second, first);
  assert.deepEqual(resolveAssignmentAllocation('SHARED', '40.00', {}, true), first);
  assert.throws(() => resolveAssignmentAllocation('SHARED', '40.00', { employeeSharePercent: 20 }), /Indiquez le mode/);
  assert.throws(() => resolveAssignmentAllocation('SHARED', '40.00', { allocationMode: '' }), /Mode de prise en charge/);
  assert.throws(() => resolveAssignmentAllocation('SHARED', '40.00', { allocationMode: 'EMPLOYER' }, true), /retour à la répartition/);
  assert.throws(() => resolveAssignmentAllocation(null, null, {}), /Configurez le mode/);
  assert.equal(resolveAssignmentAllocation(null, null, { allocationMode: 'EMPLOYEE' }).origin, 'CUSTOM');
});

test('les montants fixes et proportionnels conservent exactement le total', () => {
  const fixed = { calculation_mode: 'FIXED' as const, calculation_value: 25000, calculation_base: null, contribution_side: 'EMPLOYEE' as const };
  for (const [mode, share, employee, employer] of [
    ['EMPLOYEE', 100, 25000, 0], ['EMPLOYER', 0, 0, 25000],
    ['SHARED', 50, 12500, 12500], ['SHARED', 40, 10000, 15000],
  ] as const) {
    const result = calculateContribution({ ...fixed, allocation_mode: mode, employee_share_percent: share }, 300000, 350000);
    assert.equal(result.employeeAmount, employee);
    assert.equal(result.employerAmount, employer);
    assert.equal(result.employeeAmount + result.employerAmount, result.amount);
  }
  const proportional = calculateContribution({ ...fixed, calculation_mode: 'PERCENTAGE', calculation_value: 7.3333, calculation_base: 'GROSS_REMUNERATION', allocation_mode: 'SHARED', employee_share_percent: 33.33 }, 300000, 350000);
  assert.equal(proportional.base, 350000);
  assert.equal(proportional.employeeAmount + proportional.employerAmount, proportional.amount);
  assert.equal(Number(proportional.amount.toFixed(2)), proportional.amount);
});
