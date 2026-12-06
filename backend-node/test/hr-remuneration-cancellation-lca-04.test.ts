import assert from 'node:assert/strict';
import test from 'node:test';
import { assertDraftNeverSubmitted, type CancellationCandidate } from '../src/modules/hr/hr-remuneration-cancellation.js';

const draft: CancellationCandidate = {
  validation_status: 'DRAFT', submitted_at: null, submitted_by: null,
  validated_at: null, rejected_at: null, budget_expense_id: null,
};

test('seul un brouillon jamais soumis est annulable', () => {
  assert.doesNotThrow(() => assertDraftNeverSubmitted(draft, false));
  for (const status of ['SUBMITTED', 'VALIDATED', 'REJECTED', 'CANCELLED'])
    assert.throws(() => assertDraftNeverSubmitted({ ...draft, validation_status: status }, false));
  assert.throws(() => assertDraftNeverSubmitted(draft, true), /jamais soumise/);
  assert.throws(() => assertDraftNeverSubmitted({ ...draft, submitted_at: '2026-12-06' }, false), /jamais soumise/);
  assert.throws(() => assertDraftNeverSubmitted({ ...draft, budget_expense_id: '42' }, false), /engagement financier/);
});
