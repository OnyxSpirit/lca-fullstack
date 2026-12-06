import type { TimelineEntry } from '../../components/common/OperationTimeline';

export const remunerationValidationLabels: Record<string, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'Soumise',
  VALIDATED: 'Validée',
  REJECTED: 'Rejetée',
  CANCELLED: 'Annulée',
};

const historyActions: Record<string, string> = {
  PREPARED: 'Rémunération préparée',
  ADJUSTED: 'Montant ajusté',
  SUBMITTED: 'Rémunération soumise',
  VALIDATED: 'Rémunération validée',
  REJECTED: 'Rémunération rejetée',
  ENGAGED: 'Rémunération imputée au budget',
  PAYMENT_REQUESTED: 'Paiement demandé',
  CANCELLED: 'Rémunération annulée',
};

export function remunerationHistoryLabel(code: string | undefined, kind: 'action' | 'status') {
  return kind === 'action'
    ? historyActions[code ?? ''] ?? 'Événement de rémunération'
    : remunerationValidationLabels[code ?? ''] ?? 'Statut non renseigné';
}

export function localizeRemunerationHistory(entries: TimelineEntry[]): TimelineEntry[] {
  return entries.map(entry => ({
    ...entry,
    action: remunerationHistoryLabel(entry.action ?? entry.event_type, 'action'),
    old_status: entry.old_status ? remunerationHistoryLabel(entry.old_status, 'status') : null,
    new_status: entry.new_status ? remunerationHistoryLabel(entry.new_status, 'status') : null,
  }));
}
