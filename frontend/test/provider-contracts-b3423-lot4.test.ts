import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const section = read('src/modules/hr/ProviderContractsSection.tsx');
const profile = read('src/modules/hr/ProviderProfileModal.tsx');
const policy = read('src/modules/documents/documentPolicy.ts');

test('LOT4 conserve les contrats dans la fiche prestataire', () => {
  assert.match(profile, /ProviderContractsSection/);
  assert.match(section, /Contrats prestataires/);
  assert.match(section, /Attribuer un contrat/);
  assert.match(section, /hr\.provider\.contract\.view/);
  assert.match(section, /hr\.provider\.contract\.manage/);
});
test('LCA-05 présente la configuration du modèle en FCFA et des sections repliées', () => {
  assert.match(section, /Agence contractante/);
  assert.match(section, /Montant par période \(FCFA\)/);
  assert.match(section, /Montant forfaitaire global \(FCFA\)/);
  for (const label of ['Description et conditions contractuelles', 'Modalités de rémunération', 'Exigences documentaires']) assert.match(section, new RegExp(`<details[^>]*><summary[^>]*>${label}`));
  assert.match(section, /localToday\(\)/);
  assert.match(section, /frenchLocalDate/);
});
test('LOT4 conserve le cycle de vie, la GED et les permissions', () => {
  for (const label of ['Activer', 'Suspendre', 'Réactiver', 'Terminer', 'Annuler', 'Détails et historique']) assert.match(section, new RegExp(label));
  assert.match(section, /useEntityDocuments\('provider_contract'/);
  assert.match(section, /UploadModal/);
  assert.match(section, /DocumentPreview/);
  assert.match(section, /ged\.view/);
  assert.match(section, /ged\.upload/);
  assert.match(policy, /provider_contract.*Contrat prestataire/);
  assert.doesNotMatch(section, /window\.(?:alert|confirm|prompt)/);
});
