import { HttpError } from '../../shared/http-error.js';

export type AllocationMode = 'EMPLOYEE' | 'EMPLOYER' | 'SHARED';
export type Allocation = { mode: AllocationMode; share: number; employerShare: number };

function percent(value: unknown, label: string): number {
  const raw = String(value ?? '');
  if (!/^(?:\d{1,2}(?:\.\d{1,2})?|100(?:\.0{1,2})?)$/.test(raw))
    throw new HttpError(400, `${label} doit être compris entre 0 et 100 % avec deux décimales au maximum.`);
  return Number(raw);
}

export function parseAllocation(body: Record<string, unknown>): Allocation {
  const mode = String(body.allocationMode ?? '');
  if (!['EMPLOYEE', 'EMPLOYER', 'SHARED'].includes(mode))
    throw new HttpError(400, 'Mode de prise en charge obligatoire ou invalide.');
  if (mode !== 'SHARED') {
    const share = mode === 'EMPLOYEE' ? 100 : 0, employerShare = 100 - share;
    if (body.employeeSharePercent != null && percent(body.employeeSharePercent, 'Part salariale') !== share ||
        body.employerSharePercent != null && percent(body.employerSharePercent, 'Part patronale') !== employerShare)
      throw new HttpError(400, 'Les parts doivent correspondre au mode de prise en charge intégrale.');
    return { mode: mode as AllocationMode, share, employerShare };
  }
  const share = percent(body.employeeSharePercent, 'Part salariale');
  const employerShare = body.employerSharePercent == null ? 100 - share : percent(body.employerSharePercent, 'Part patronale');
  if (share <= 0 || employerShare <= 0 || Math.round((share + employerShare) * 100) !== 10000)
    throw new HttpError(400, 'Une prise en charge partagée exige deux parts positives dont la somme est exactement 100 %.');
  return { mode: 'SHARED', share, employerShare };
}

export function resolveAssignmentAllocation(
  defaultMode: AllocationMode | null,
  defaultShare: number | string | null,
  body: Record<string, unknown>,
  useDefault = false,
): Allocation & { origin: 'DEFAULT' | 'CUSTOM' } {
  const hasMode = Object.prototype.hasOwnProperty.call(body, 'allocationMode');
  const hasShares = Object.prototype.hasOwnProperty.call(body, 'employeeSharePercent') || Object.prototype.hasOwnProperty.call(body, 'employerSharePercent');
  if (useDefault && (hasMode || hasShares)) throw new HttpError(400, 'Le retour à la répartition par défaut ne doit pas comporter de parts personnalisées.');
  if (!useDefault && !hasMode && hasShares) throw new HttpError(400, 'Indiquez le mode de prise en charge avec les parts personnalisées.');
  const custom = !useDefault && hasMode;
  if (!custom && !defaultMode)
    throw new HttpError(409, 'Configurez le mode de prise en charge de cette cotisation avant une affectation par défaut.');
  const allocation = parseAllocation(custom ? body : { allocationMode: defaultMode, employeeSharePercent: defaultShare });
  return { ...allocation, origin: custom ? 'CUSTOM' : 'DEFAULT' };
}
