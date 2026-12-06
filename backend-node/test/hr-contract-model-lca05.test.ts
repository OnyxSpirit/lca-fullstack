import assert from 'node:assert/strict';
import test from 'node:test';
import { providerContractEndDate } from '../src/modules/hr/hr-contract-date.js';
import { parseProviderModel, templateSchedule } from '../src/modules/hr/hr-provider-contract-model.js';
import { parseProviderRequirements } from '../src/modules/hr/hr-provider-contract-documents.js';

const base = {
  providerServiceSubject: 'Maintenance des équipements',
  providerCompensationMode: 'PERIODIC',
  providerPeriodicity: 'MONTHLY',
  providerContractualAmount: 15000,
  providerDurationValue: 1,
  providerDurationUnit: 'MONTH',
};

test('dates prestataires : jours, mois, années et durée indéterminée', () => {
  assert.equal(providerContractEndDate('2026-12-06', 1, 'DAY'), '2026-12-06');
  assert.equal(providerContractEndDate('2026-12-06', 6, 'DAY'), '2026-12-11');
  assert.equal(providerContractEndDate('2024-02-29', 1, 'YEAR'), '2025-02-28');
  assert.equal(providerContractEndDate('2027-01-31', 1, 'MONTH'), '2027-02-28');
  assert.throws(() => providerContractEndDate('2026-02-30', 1, 'DAY'));
});

test('trois modalités, périodicité et montant selon le modèle', () => {
  const periodic = parseProviderModel(base, 'FIXED_TERM');
  assert.equal(periodic.compensationMode, 'PERIODIC');
  assert.equal(periodic.periodicity, 'MONTHLY');
  assert.equal(periodic.durationValue, 1);
  assert.equal(parseProviderModel({ ...base, providerCompensationMode: 'FIXED', providerPeriodicity: null, providerDurationValue: null, providerDurationUnit: null }, 'INDEFINITE').durationValue, null);
  const installments = parseProviderModel({
    ...base, providerCompensationMode: 'INSTALLMENTS', providerPeriodicity: null,
    providerInstallmentsTemplate: [{ offsetDays: 0, amount: 5000 }, { offsetDays: 5, amount: 10000 }],
  }, 'FIXED_TERM');
  assert.equal(installments.installments.length, 2);
  assert.deepEqual(templateSchedule({ provider_compensation_mode: 'INSTALLMENTS', provider_installments_template: JSON.stringify(installments.installments) } as any, '2026-12-06', '2027-01-05').map(item => item.dueDate), ['2026-12-06', '2026-12-11']);
  assert.throws(() => parseProviderModel({ ...base, providerCompensationMode: 'INSTALLMENTS', providerPeriodicity: null, providerInstallmentsTemplate: [{ offsetDays: 0, amount: 10 }] }, 'FIXED_TERM'));
  assert.throws(() => parseProviderModel({ ...base, providerCompensationMode: 'FIXED', providerPeriodicity: 'MONTHLY' }, 'FIXED_TERM'));
});

test('exigences documentaires : étapes valides et doublons refusés', () => {
  assert.deepEqual(parseProviderRequirements([{ documentTypeId: '12', stage: 'ACTIVATION', required: true }, { documentTypeId: '12', stage: 'PAYMENT', required: false }]).map(item => item.stage), ['ACTIVATION', 'PAYMENT']);
  assert.throws(() => parseProviderRequirements([{ documentTypeId: '12', stage: 'ACTIVATION' }, { documentTypeId: '12', stage: 'ACTIVATION' }]));
  assert.throws(() => parseProviderRequirements([{ documentTypeId: '12', stage: 'OTHER' }]));
});
