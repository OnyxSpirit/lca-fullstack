import assert from 'node:assert/strict';
import test from 'node:test';
import { frenchDateToIso } from '../src/components/common/FrenchDateInput';
import { formatDate } from '../src/lib/utils';

test('le filtre français conserve la date ISO technique sans inversion ni décalage', () => {
  for (const iso of ['2026-12-08', '2026-12-23', '2027-01-01', '2024-02-29']) {
    assert.equal(frenchDateToIso(formatDate(iso)), iso);
  }
  assert.equal(frenchDateToIso('31/02/2026'), null);
  assert.equal(frenchDateToIso('29/02/2025'), null);
  assert.equal(frenchDateToIso(''), null);
});
