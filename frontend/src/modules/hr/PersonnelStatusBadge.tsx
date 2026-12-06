import { Badge, type BadgeProps } from '../../components/ui/Badge';

const statuses: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  active: { label: 'Actif', variant: 'success' },
  inactive: { label: 'Inactif', variant: 'default' },
  departed: { label: 'Sorti', variant: 'default' },
  suspended: { label: 'Suspendu', variant: 'warning' },
  ended: { label: 'Terminé', variant: 'default' },
  terminated: { label: 'Résilié', variant: 'danger' },
  cancelled: { label: 'Résilié', variant: 'danger' },
};

export function PersonnelStatusBadge({ status }: { status: string }) {
  const item = statuses[status.toLowerCase()] ?? { label: 'Statut non reconnu', variant: 'default' as const };
  return <Badge variant={item.variant}>{item.label}</Badge>;
}
