export type ContributionInput = {
  calculation_mode: 'FIXED' | 'PERCENTAGE';
  calculation_value: number | string;
  calculation_base: 'BASE_SALARY' | 'GROSS_REMUNERATION' | null;
  contribution_side: 'EMPLOYEE' | 'EMPLOYER';
  allocation_mode: 'EMPLOYEE' | 'EMPLOYER' | 'SHARED' | null;
  employee_share_percent: number | string | null;
};

/** Les affectations par défaut suivent le référentiel actuel pour les nouvelles préparations. */
export function effectiveContributionAllocation<T extends ContributionInput & {
  allocation_origin?: 'DEFAULT' | 'CUSTOM' | null;
  default_allocation_mode?: ContributionInput['allocation_mode'];
  default_employee_share_percent?: number | string | null;
}>(input: T): T {
  if (input.allocation_origin !== 'DEFAULT' || !input.default_allocation_mode) return input;
  return {
    ...input,
    allocation_mode: input.default_allocation_mode,
    employee_share_percent: input.default_employee_share_percent ?? (input.default_allocation_mode === 'EMPLOYER' ? 0 : 100),
  };
}

/** Une affectation antérieure à l'origine explicite ne peut pas être requalifiée implicitement. */
export function hasUnresolvedHistoricalAllocation(input: ContributionInput & {
  allocation_origin?: 'DEFAULT' | 'CUSTOM' | null;
  default_allocation_mode?: ContributionInput['allocation_mode'];
  default_employee_share_percent?: number | string | null;
}): boolean {
  if (input.allocation_origin != null || !input.default_allocation_mode) return false;
  const mode = input.allocation_mode ?? input.contribution_side;
  const share = mode === 'EMPLOYEE' ? 100 : mode === 'EMPLOYER' ? 0 : Number(input.employee_share_percent);
  const defaultMode = input.default_allocation_mode;
  const defaultShare = defaultMode === 'EMPLOYEE' ? 100 : defaultMode === 'EMPLOYER' ? 0 : Number(input.default_employee_share_percent);
  return mode !== defaultMode || share !== defaultShare;
}

/** Arrondi au centime : part salariale arrondie, solde exact à la charge de l'employeur. */
export function calculateContribution(input: ContributionInput, baseSalary: number, gross: number) {
  const base = input.calculation_base === 'GROSS_REMUNERATION' ? gross : baseSalary;
  const amountCents = Math.round((input.calculation_mode === 'FIXED' ? Number(input.calculation_value) : base * Number(input.calculation_value) / 100) * 100);
  const mode = input.allocation_mode ?? input.contribution_side;
  const share = mode === 'EMPLOYEE' ? 100 : mode === 'EMPLOYER' ? 0 : Number(input.employee_share_percent);
  const employeeCents = Math.round(amountCents * share / 100);
  const employerCents = amountCents - employeeCents;
  return { base, amount: amountCents / 100, employeeAmount: employeeCents / 100, employerAmount: employerCents / 100, mode, share };
}
