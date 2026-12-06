import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { addContractOffsetDays, providerContractEndDate } from '../src/modules/hr/contractDate';

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const section = read('modules/hr/ProviderContractsSection.tsx');
const manager = read('modules/hr/ContractTypesManager.tsx');
const profile = read('modules/hr/ProviderProfileModal.tsx');

test('LCA-05 ouvre la fiche PDF par le lecteur, sans téléchargement dans le bouton', () => {
  const printAction = profile.slice(profile.indexOf('const print=async'), profile.indexOf('const print=async') + 180);
  assert.match(printAction, /openOfficialPdf\(`\/hr\/providers\/\$\{providerId\}\/pdf`\)/);
  assert.doesNotMatch(printAction, /apiDownload|\.download\s*=|\.click\(/);
});

test('LCA-05 préremplit depuis le modèle et protège le brouillon historisé', () => {
  assert.match(section, /apiRequest<EmployeeContractType>\(`\/hr\/contract-types\/\$\{typeId\}`\)/);
  assert.match(section, /provider_service_subject/);
  assert.match(section, /provider_contractual_amount/);
  assert.match(section, /provider_installments_template/);
  assert.match(section, /editingSnapshot/);
  assert.match(section, /usingSnapshot/);
  assert.match(section, /c\.status==='DRAFT'/);
  assert.match(section, /Créer le brouillon/);
  assert.doesNotMatch(section, /requirements:form\.requirements/);
});

test('LCA-05 configure les modalités et les exigences dans le référentiel commun', () => {
  assert.match(manager, /Catégorie de personnel/);
  assert.match(manager, /providerCompensationMode/);
  assert.match(manager, /providerInstallmentsTemplate/);
  assert.match(manager, /providerRequirements/);
  assert.match(manager, /provider-document-types/);
  assert.doesNotMatch(manager, /<option value="BOTH">/);
});

test('dates civiles affichées et échéances calculées sans décalage UTC', () => {
  assert.equal(providerContractEndDate('2026-12-06', 6, 'DAY'), '2026-12-11');
  assert.equal(providerContractEndDate('2024-02-29', 1, 'YEAR'), '2025-02-28');
  assert.equal(providerContractEndDate('2027-01-31', 1, 'MONTH'), '2027-02-28');
  assert.equal(providerContractEndDate('2026-12-06', null, null), null);
  assert.equal(addContractOffsetDays('2026-12-06', 5), '2026-12-11');
});
