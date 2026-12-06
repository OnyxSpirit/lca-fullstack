import { HttpError } from '../../shared/http-error.js';

export type CancellationCandidate = {
  validation_status: string;
  submitted_at: unknown;
  submitted_by: unknown;
  validated_at: unknown;
  rejected_at: unknown;
  budget_expense_id: unknown;
};

export function assertDraftNeverSubmitted(candidate: CancellationCandidate, submittedInHistory: boolean) {
  if (candidate.budget_expense_id != null)
    throw new HttpError(409, 'Un engagement financier existe déjà pour cette rémunération.');
  if (candidate.validation_status === 'CANCELLED')
    throw new HttpError(409, 'Cette rémunération est déjà annulée.');
  if (candidate.validation_status !== 'DRAFT' || candidate.submitted_at != null || candidate.submitted_by != null ||
      candidate.validated_at != null || candidate.rejected_at != null || submittedInHistory)
    throw new HttpError(409, 'Seule une rémunération brouillon jamais soumise peut être annulée.');
}
