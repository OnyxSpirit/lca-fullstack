import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OperationTimeline } from '../src/components/common/OperationTimeline';
import { localizeRemunerationHistory, remunerationHistoryLabel } from '../src/modules/hr/remunerationHistoryLabels';

test('tous les événements et statuts de rémunération sont présentés en français', () => {
  const actions = ['PREPARED', 'ADJUSTED', 'SUBMITTED', 'VALIDATED', 'REJECTED', 'ENGAGED', 'PAYMENT_REQUESTED', 'CANCELLED'];
  const statuses = ['DRAFT', 'SUBMITTED', 'VALIDATED', 'REJECTED', 'CANCELLED'];
  assert.equal(remunerationHistoryLabel('PREPARED', 'action'), 'Rémunération préparée');
  assert.equal(remunerationHistoryLabel('DRAFT', 'status'), 'Brouillon');
  for (const code of actions) assert.notEqual(remunerationHistoryLabel(code, 'action'), code);
  for (const code of statuses) assert.notEqual(remunerationHistoryLabel(code, 'status'), code);
  assert.equal(remunerationHistoryLabel('UNKNOWN', 'action'), 'Événement de rémunération');
  assert.equal(remunerationHistoryLabel('UNKNOWN', 'status'), 'Statut non renseigné');
});

test('la chronologie affiche montant FCFA, date française et auteur disponible', () => {
  const entries = localizeRemunerationHistory([
    { id: '1', action: 'PREPARED', old_status: null, new_status: 'DRAFT', actor_name: 'Alice Martin', amount: 25000, created_at: '2026-12-06T09:30:00.000Z' },
    { id: '2', action: 'CANCELLED', old_status: 'DRAFT', new_status: 'CANCELLED', actor_name: null, amount: 25000, reason: 'Erreur', created_at: '2026-12-06T10:00:00.000Z' },
  ]);
  const html = renderToStaticMarkup(createElement(OperationTimeline, { entries, formatAmount: amount => `${amount.toLocaleString('fr-FR')} FCFA`, missingActorLabel: 'Auteur non renseigné' }));
  assert.match(html, /Rémunération préparée/);
  assert.match(html, /Brouillon/);
  assert.match(html, /Annulée/);
  assert.match(html, /25[\s\u202f]000 FCFA/);
  assert.match(html, /06\/12\/2026 à 10:30/);
  assert.match(html, /Alice Martin/);
  assert.match(html, /Auteur non renseigné/);
  assert.doesNotMatch(html, /PREPARED|DRAFT|CANCELLED|Acteur système/);
});
