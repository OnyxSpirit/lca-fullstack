import assert from 'node:assert/strict';
import test from 'node:test';
import { contractualEndDate } from '../src/modules/hr/hr-contract-date.js';
import { calculateContribution } from '../src/modules/hr/hr-contribution-calculation.js';
import { insertWithStableCode } from '../src/shared/stable-code.js';

test('échéances : année, fin de mois et année bissextile', () => {
  assert.equal(contractualEndDate('2027-01-01', 12), '2027-12-31');
  assert.equal(contractualEndDate('2024-02-29', 12), '2025-02-28');
  assert.equal(contractualEndDate('2027-01-31', 1), '2027-02-28');
  assert.equal(contractualEndDate('2023-03-01', 12), '2024-02-29');
});

test('codes de libellés accentués et collisions', async () => {
  const seen = new Set<string>();
  const insert = async (code: string) => {
    if (seen.has(code)) { const error = Object.assign(new Error('Doublon'), { code: 'ER_DUP_ENTRY' }); throw error; }
    seen.add(code); return { insertId: seen.size } as any;
  };
  assert.equal((await insertWithStableCode(insert, 'Congé de maternité', 50, '-')).code, 'CONGE-DE-MATERNITE');
  assert.equal((await insertWithStableCode(insert, 'Congé de maternité', 50, '-')).code, 'CONGE-DE-MATERNITE-2');
});

test('cotisations fixes et proportionnelles, parts exactes', () => {
  const common = { calculation_mode: 'FIXED' as const, calculation_value: 20000, calculation_base: null, contribution_side: 'EMPLOYEE' as const };
  assert.deepEqual(calculateContribution({ ...common, allocation_mode: 'EMPLOYEE', employee_share_percent: 100 }, 300000, 300000), { base: 300000, amount: 20000, employeeAmount: 20000, employerAmount: 0, mode: 'EMPLOYEE', share: 100 });
  assert.deepEqual(calculateContribution({ ...common, allocation_mode: 'EMPLOYER', employee_share_percent: 0 }, 300000, 300000), { base: 300000, amount: 20000, employeeAmount: 0, employerAmount: 20000, mode: 'EMPLOYER', share: 0 });
  const split = calculateContribution({ ...common, allocation_mode: 'SHARED', employee_share_percent: 33.33 }, 300000, 300000);
  assert.equal(split.employeeAmount + split.employerAmount, split.amount);
  assert.equal(split.employeeAmount, 6666);
  const percent = calculateContribution({ ...common, calculation_mode: 'PERCENTAGE', calculation_value: 5, calculation_base: 'GROSS_REMUNERATION' }, 300000, 350000);
  assert.equal(percent.amount, 17500);
});
