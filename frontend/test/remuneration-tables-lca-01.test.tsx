import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EmployeeRemunerationsTable, ProviderRemunerationsTable, type EmployeeRemunerationTableRow, type ProviderRemunerationTableRow } from '../src/modules/hr/RemunerationTables';

test('tableau salarié : une ligne par rémunération, montants et informations conservés', () => {
  const first: EmployeeRemunerationTableRow = {
    id: '2', first_name: 'Alice', last_name: 'Mavoungou', employee_number: 'EMP-2', agency_name: 'Agence centre', concession_name: 'LCA', period_start: '2026-12-01',
    salary_amount: 400000, bonus_amount: 50000, gross_amount: 450000, leave_deduction_amount: 0, employee_contribution_amount: 12500,
    employer_contribution_amount: 12500, payable_amount: 437500, paid_amount: 100000, remaining_amount: 337500, currency_code: 'XAF',
    validation_status: 'VALIDATED', payment_status: 'PARTIAL', budget_label: 'Budget RH', expense_status: 'approved',
  };
  const second = { ...first, id: '1', first_name: 'Brice', employee_number: 'EMP-1', period_start: '2026-11-01', budget_label: null, expense_status: null };
  const html = renderToStaticMarkup(createElement(EmployeeRemunerationsTable, {
    rows: [first, second], validationLabels: { VALIDATED: 'Validée' }, paymentLabels: { PARTIAL: 'Partiellement payée' },
    renderActions: (row: EmployeeRemunerationTableRow) => createElement('button', null, `Historique ${row.id}`),
  }));
  for (const label of ['Employé', 'Agence', 'Période', 'Salaire de base', 'Primes', 'Salaire brut', 'Absences non rémunérées', 'Cotisations salariales', 'Charges patronales', 'Salaire net', 'Montant payé', 'Reste à payer', 'Statut', 'Budget / dépense', 'Actions']) assert.ok(html.includes(label), label);
  assert.equal((html.match(/<tbody><tr/g) ?? []).length, 1);
  assert.equal((html.match(/<tr /g) ?? []).length, 2);
  assert.ok(html.indexOf('Alice') < html.indexOf('Brice'), 'L’ordre fourni par le tri et la pagination est conservé');
  for (const value of ['EMP-2', 'Agence centre', '2026-12', 'Budget RH', 'Dépense :', 'Partiellement payée', 'Historique 2', 'Historique 1']) assert.ok(html.includes(value), value);
  assert.ok(html.includes(new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 2 }).format(437500)));
  assert.match(html, /overflow-x-auto/);
  assert.match(html, /text-right tabular-nums/);
});

test('tableau prestataire : colonnes adaptées et actions sur la même ligne', () => {
  const row: ProviderRemunerationTableRow = {
    id: '3', contract_reference: 'CTR-3', service_subject: 'Maintenance des équipements', provider_code: 'PRE-3', first_name: null, last_name: null,
    company_name: 'Atelier Exemple', agency_name: 'Agence nord', source_kind: 'INSTALLMENT', period_start: null, period_end: null,
    gross_amount: 250000, withholding_amount: 10000, net_amount: 240000, status: 'SUBMITTED', prepared_at: '2026-12-06T10:00:00',
  };
  const html = renderToStaticMarkup(createElement(ProviderRemunerationsTable, {
    rows: [row], labels: { INSTALLMENT: 'Échéance', SUBMITTED: 'Soumise' },
    renderActions: () => createElement('button', null, 'Valider la constatation'),
  }));
  for (const value of ['Prestataire', 'Contrat / prestation', 'Nature', 'Montant brut', 'Retenue', 'Montant net', 'Actions', 'Atelier Exemple', 'PRE-3', 'CTR-3', 'Maintenance des équipements', 'Agence nord', 'Échéance', 'Soumise', 'Valider la constatation', 'FCFA']) assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, /Salaire de base|Cotisations salariales|Charges patronales/);
  assert.equal((html.match(/<tr /g) ?? []).length, 1);
  assert.match(html, /overflow-x-auto/);
});

test('tableau salarié : retenues sans préfixe, zéro signé normalisé, vraie valeur négative conservée', () => {
  const row: EmployeeRemunerationTableRow = {
    id: '1', first_name: 'Alice', last_name: 'Test', employee_number: 'EMP-1', agency_name: 'Agence', concession_name: 'LCA', period_start: '2026-12-01',
    salary_amount: 400000, bonus_amount: -0, gross_amount: 450000, leave_deduction_amount: -10000, employee_contribution_amount: 25000,
    employer_contribution_amount: 0, payable_amount: 415000, paid_amount: 0, remaining_amount: 415000, currency_code: 'XAF',
    validation_status: 'DRAFT', payment_status: 'UNPAID', budget_label: null, expense_status: null,
  };
  const html = renderToStaticMarkup(createElement(EmployeeRemunerationsTable, {
    rows: [row], validationLabels: { DRAFT: 'Brouillon' }, paymentLabels: { UNPAID: 'Non payée' }, renderActions: () => null,
  }));
  const cells = [...html.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(match => match[1]);
  const format = (value: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XAF', maximumFractionDigits: 2 }).format(value);
  assert.equal(cells[4], format(0));
  assert.equal(cells[6], format(-10000));
  assert.equal(cells[7], format(25000));
  assert.equal(cells[8], format(0));
  assert.equal(cells[10], format(0));
});
