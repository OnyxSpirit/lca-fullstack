import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diagnosticStatusLabel } from '../src/modules/service/diagnosticStatus';

test('statuts réellement utilisés du diagnostic présentés en français', () => {
  assert.deepEqual(
    ['RECEIVED', 'IN_PROGRESS', 'FINALIZED', 'QUOTED', 'ACCEPTED', 'REFUSED'].map(diagnosticStatusLabel),
    ['Reçu', 'En cours', 'Terminé', 'Devis émis', 'Accepté', 'Refusé'],
  );
  assert.equal(diagnosticStatusLabel('UNRECOGNIZED'), 'Statut inconnu');
});
