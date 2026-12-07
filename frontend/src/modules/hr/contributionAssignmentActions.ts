import type { EmployeeContributionAssignment } from '../../api/hrHooks';

export const canCancelAssignment = (item: Pick<EmployeeContributionAssignment, 'status' | 'effective_start' | 'effective_end'>, allowed: boolean, date: string) => allowed && item.status === 'ACTIVE' && item.effective_start.slice(0, 10) <= date && (!item.effective_end || item.effective_end.slice(0, 10) >= date);
export const canDeleteAssignment = (item: Pick<EmployeeContributionAssignment, 'status'>, allowed: boolean) => allowed && item.status === 'CANCELLED';
