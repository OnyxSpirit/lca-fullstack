import assert from 'node:assert/strict';
import test from 'node:test';
import { canCancelAssignment, canDeleteAssignment } from '../src/modules/hr/contributionAssignmentActions';

test('les actions suivent le statut, la période et la permission', () => {
  const active = { status: 'ACTIVE' as const, effective_start: '2026-01-01', effective_end: null };
  const cancelled = { ...active, status: 'CANCELLED' as const };
  assert.equal(canCancelAssignment(active, true, '2026-12-06'), true);
  assert.equal(canDeleteAssignment(active, true), false);
  assert.equal(canCancelAssignment(cancelled, true, '2026-12-06'), false);
  assert.equal(canDeleteAssignment(cancelled, true), true);
  assert.equal(canCancelAssignment(active, false, '2026-12-06'), false);
  assert.equal(canDeleteAssignment(cancelled, false), false);
  assert.equal(canCancelAssignment({ ...active, effective_start: '2027-01-01' }, true, '2026-12-06'), false);
  assert.equal(canCancelAssignment({ ...active, effective_end: '2026-11-30' }, true, '2026-12-06'), false);
});
