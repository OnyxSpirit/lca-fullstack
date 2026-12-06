import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateContribution, effectiveContributionAllocation, type ContributionInput } from '../src/modules/hr/hr-contribution-calculation.js';

test('cotisation fixe : salarié, employeur et partages sans déduction patronale', () => {
  for (const [mode, share, employee, employer, net] of [
    ['EMPLOYEE', 100, 25000, 0, 425000],
    ['EMPLOYER', 0, 0, 25000, 450000],
    ['SHARED', 50, 12500, 12500, 437500],
    ['SHARED', 40, 10000, 15000, 440000],
  ] as const) {
    const result = calculateContribution({ calculation_mode: 'FIXED', calculation_value: 25000, calculation_base: null, contribution_side: 'EMPLOYEE', allocation_mode: mode, employee_share_percent: share }, 400000, 450000);
    assert.deepEqual([result.employeeAmount, result.employerAmount, 450000 - result.employeeAmount], [employee, employer, net]);
  }
});

test('cotisation proportionnelle et affectation par défaut actualisée', () => {
  const input: ContributionInput & { allocation_origin: 'DEFAULT' | 'CUSTOM'; default_allocation_mode: 'EMPLOYER'; default_employee_share_percent: number } = {
    calculation_mode: 'PERCENTAGE', calculation_value: 5, calculation_base: 'GROSS_REMUNERATION', contribution_side: 'EMPLOYEE',
    allocation_mode: 'EMPLOYEE', employee_share_percent: 100, allocation_origin: 'DEFAULT', default_allocation_mode: 'EMPLOYER', default_employee_share_percent: 0,
  };
  const current = calculateContribution(effectiveContributionAllocation(input), 400000, 450000);
  assert.deepEqual([current.amount, current.employeeAmount, current.employerAmount], [22500, 0, 22500]);
  const custom = calculateContribution(effectiveContributionAllocation({ ...input, allocation_origin: 'CUSTOM' }), 400000, 450000);
  assert.deepEqual([custom.employeeAmount, custom.employerAmount], [22500, 0]);
  const onBase = calculateContribution({ ...input, calculation_base: 'BASE_SALARY', allocation_mode: 'SHARED', employee_share_percent: 40 }, 400000, 450000);
  assert.deepEqual([onBase.amount, onBase.employeeAmount, onBase.employerAmount], [20000, 8000, 12000]);
});
