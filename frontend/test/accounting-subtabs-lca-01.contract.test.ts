import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const page = readFileSync(new URL('../src/modules/treasury/AccountingPage.tsx', import.meta.url), 'utf8');
const controls = readFileSync(new URL('../src/modules/treasury/AccountingAdvancedPanels.tsx', import.meta.url), 'utf8');
const management = readFileSync(new URL('../src/modules/treasury/AccountingReferenceManagement.tsx', import.meta.url), 'utf8');

test('ERG-01 à ERG-04 : onze sous-onglets dans quatre sections, sans duplication des blocs', () => {
  const labels = [
    'Plan des comptes', 'Gestion des comptes comptables', 'Journaux comptables', 'Gestion des journaux',
    'Liaisons comptables', 'Gestion des liaisons', 'Contrôles comptables', 'Clôtures de périodes',
    'Journal des clôtures', 'Clôture annuelle et report à nouveau', 'Préparer le report à nouveau',
  ];
  for (const label of labels) {
    const occurrences = (page + controls).split(`label: '${label}'`).length - 1 + (page + controls).split(`label: "${label}"`).length - 1;
    assert.equal(occurrences, 1, label);
  }
  for (const component of ['Plan', 'AccountManagement', 'Journals', 'JournalManagement', 'Mappings', 'MappingManagement'])
    assert.equal((page.match(new RegExp(`<${component} \\/>`, 'g')) ?? []).length, 1, component);
  assert.match(controls, /content: <CarryforwardPreparationPanel \/>/);
  assert.match(management, /accountingCodeLabel\(x\.journalType\)/);
});
