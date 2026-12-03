const labels: Record<string, string> = {
  RECEIVED: 'Reçu',
  IN_PROGRESS: 'En cours',
  FINALIZED: 'Terminé',
  QUOTED: 'Devis émis',
  ACCEPTED: 'Accepté',
  REFUSED: 'Refusé',
};

export const diagnosticStatusLabel = (status: string): string => labels[status] ?? 'Statut inconnu';
