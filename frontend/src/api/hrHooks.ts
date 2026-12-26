import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../services/apiClient";
import { useAuthStore } from "../stores/authStore";

export interface Employee {
  id: string;
  user_id: string | null;
  concession_id: string;
  concession_name: string;
  agency_id: string | null;
  agency_ids?: string[];
  agency_name: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  employee_number: string;
  position_title: string | null;
  hire_date: string;
  employment_status: "active" | "inactive" | "departed";
  is_workshop_technician: boolean;
  avatar_path: string | null;
  account_email: string | null;
  account_active: boolean | null;
  account_agency_id: string | null;
  account_roles: string[];
  current_salary?: number;
}
export interface EligibleUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  is_active: boolean;
  agency_id: string;
  agency_name: string;
}
export interface Salary {
  id: string;
  amount: number;
  effective_date: string;
  created_at: string;
  author_name: string | null;
}
export interface EmployeeContractType {
  id: string;
  concession_id: string;
  concession_name: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_used: boolean;
  duration_kind: "FIXED_TERM" | "INDEFINITE";
  standard_duration_months: number | null;
  applicability: 'EMPLOYEE' | 'PROVIDER' | 'BOTH';
  provider_service_subject: string | null;
  provider_duration_value: number | null;
  provider_duration_unit: 'DAY' | 'MONTH' | 'YEAR' | null;
  provider_compensation_mode: 'PERIODIC' | 'FIXED' | 'INSTALLMENTS' | null;
  provider_periodicity: 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | null;
  provider_contractual_amount: number | null;
  provider_payment_terms: string | null;
  provider_special_conditions: string | null;
  provider_installments_template: Array<{ offsetDays: number; amount: number; description: string | null }> | null;
  provider_requirements?: Array<{ documentTypeId: string; stage: 'ACTIVATION' | 'PAYMENT'; required: boolean; documentTypeName: string; isActive: boolean; categoryCode: string }>;
}
export interface EmployeeContract {
  id: string;
  employee_profile_id: string;
  concession_id: string;
  contract_type_id: string;
  type_code_snapshot: string;
  type_name_snapshot: string;
  type_description_snapshot: string | null;
  duration_kind_snapshot: "FIXED_TERM" | "INDEFINITE";
  duration_months_snapshot: number | null;
  reference: string;
  start_date: string;
  contractual_end_date: string | null;
  effective_end_date: string | null;
  status: "DRAFT" | "ACTIVE" | "ENDED" | "CANCELLED";
  effective_status:
    | "DRAFT"
    | "SCHEDULED"
    | "ACTIVE"
    | "EXPIRED"
    | "ENDED"
    | "CANCELLED";
  end_reason: string | null;
  cancellation_reason: string | null;
  previous_contract_id: string | null;
  agency_id: string | null;
  type_is_active: boolean;
}
export interface ContributionType{id:string;code:string;label:string;description:string|null;contribution_side:'EMPLOYEE'|'EMPLOYER';default_allocation_mode:'EMPLOYEE'|'EMPLOYER'|'SHARED'|null;default_employee_share_percent:number|null;calculation_mode:'FIXED'|'PERCENTAGE';calculation_value:number;calculation_base:'BASE_SALARY'|'GROSS_REMUNERATION'|null;periodicity:'MONTHLY'|'ONE_TIME';is_active:boolean}
export interface EmployeeContributionAssignment extends ContributionType{id:string;contribution_type_id:string;effective_start:string;effective_end:string|null;allocation_mode:'EMPLOYEE'|'EMPLOYER'|'SHARED';employee_share_percent:number;allocation_origin:'DEFAULT'|'CUSTOM'|'HISTORICAL';status:'ACTIVE'|'CANCELLED';cancelled_at:string|null;cancelled_by:string|null}
export interface EmployeeLeaveType {
  id: string;
  concession_id: string;
  concession_name: string;
  code: string;
  label: string;
  description: string | null;
  requires_document: boolean;
  requires_approval: boolean;
  is_active: boolean;
  is_used: boolean;
}
export interface EmployeeLeave {
  id: string;
  employee_profile_id: string;
  leave_type_id: string;
  type_code_snapshot: string;
  type_label_snapshot: string;
  origin: "EMPLOYEE_REQUEST" | "HR_ENTRY";
  start_date: string;
  end_date: string;
  reason: string | null;
  status: "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  decision_reason: string | null;
  calendar_days: number;
  type_is_active: boolean;
  requires_document: boolean;
  user_id: string | null;
  agency_id: string | null;
  first_name: string;
  last_name: string;
  employee_number: string;
}
export interface EmployeeBonusType {
  id: string;
  concession_id: string;
  concession_name: string;
  code: string;
  label: string;
  description: string | null;
  is_active: boolean;
  is_used: boolean;
}
export interface EmployeeBonus {
  id: string;
  employee_profile_id: string;
  bonus_type_id: string;
  type_code_snapshot: string;
  type_label_snapshot: string;
  amount: number;
  currency_code: string;
  reference_date: string;
  period_start: string | null;
  period_end: string | null;
  reason: string;
  status: "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  rejection_reason: string | null;
  cancellation_reason: string | null;
  type_is_active: boolean;
  user_id: string | null;
  agency_id: string | null;
  first_name: string;
  last_name: string;
  employee_number: string;
}
export interface StockItem {
  id: string;
  agency_id: string;
  agency_name: string;
  designation: string;
  reference: string | null;
  category_id: string | null;
  category: string | null;
  category_code: string | null;
  unit: string;
  current_quantity: number;
  minimum_quantity: number;
  below_minimum: boolean;
  is_active: boolean;
}
export interface StockCategory {
  id: string;
  concession_id: string;
  concession_name: string;
  code: string;
  name: string;
  is_active: boolean;
}
export interface StockConcession {
  id: string;
  name: string;
}
export interface StockAgency {
  id: string;
  name: string;
  code: string;
}
export interface StockMovement {
  id: string;
  movement_type: "entry" | "exit";
  quantity: number;
  quantity_before: number;
  quantity_after: number;
  movement_date: string;
  reason: string | null;
  reference: string | null;
  author_name: string | null;
  unit_acquisition_cost: number | null;
  total_acquisition_cost: number | null;
}
export interface StockValuation {
  id:string; agency_id:string; reference:string|null; designation:string; unit:string; agency_name:string;
  available_quantity:number; acquired_quantity:number; assigned_quantity:number;
  returned_quantity:number; outstanding_quantity:number; acquisition_value:number|null;
  available_value:number|null; assigned_value:number|null; held_value:number|null;
  valuation_complete:boolean;
}
export interface StockAcquisition {
  id:string; item_id:string; item_reference:string|null; designation:string; category:string|null;
  acquisition_date:string; agency_id:string; agency_name:string; quantity:number;
  unit_acquisition_cost:number|null; total_acquisition_cost:number|null; movement_reference:string|null;
  supporting_document_reference:string|null; accounting_reference:string|null; accounted_at:string|null;
  accounting_treatment:'EXPENSE'|'STOCK'|'FIXED_ASSET'|null; accounting_entry_id:string|null;
}
export interface StockAssignment {
  id:string; item_id:string; employee_profile_id:string; first_name:string; last_name:string;
  employee_number:string; quantity:number; returned_quantity:number; assigned_at:string;
  returned_at:string|null; status:'ASSIGNED'|'PARTIALLY_RETURNED'|'RETURNED'; notes:string|null;
  fixed_asset_id:string|null; fixed_asset_code:string|null; fixed_asset_unit_id:string|null; fixed_asset_unit_code:string|null;
}
export interface BudgetCategory {
  id: string;
  concession_id: string;
  concession_name: string;
  code: string;
  name: string;
  is_active: boolean;
}
export interface Budget {
  id: string;
  scope_type: "agency" | "concession";
  agency_id: string | null;
  concession_id: string | null;
  target_concession_id: string;
  agency_name: string | null;
  concession_name: string | null;
  label: string;
  initial_amount: number;
  additional_funds: number;
  total_allocated: number;
  spent: number;
  remaining: number;
  start_date: string;
  end_date: string;
  category: string | null;
  category_id: string | null;
  category_code: string | null;
  category_current_name: string | null;
  category_is_active: boolean | null;
  status:
    | "draft"
    | "submitted"
    | "active"
    | "rejected"
    | "closed"
    | "cancelled";
  is_legacy: boolean;
  created_by: string;
  can_create_expense: boolean;
  can_add_funds: boolean;
  currency_code: string;
}
export interface BudgetFundMovement {
  id: string;
  budget_id: string;
  movement_type: "additional_allocation";
  amount: number;
  reason: string | null;
  reference: string | null;
  author_name: string | null;
  created_at: string;
}
export interface BudgetFundRequest{id:string;budget_id:string;budget_label:string;amount:number;reason:string;reference:string|null;status:"SUBMITTED"|"APPROVED"|"REJECTED"|"CANCELLED";requester_name:string|null;decider_name:string|null;decision_reason:string|null;requested_at:string;fund_movement_id:string|null}
export interface ApprovalHistoryEntry {id:string;entity_type:"budget"|"expense";entity_id:string;action:string;old_status:string|null;new_status:string|null;reason:string|null;actor_name:string|null;created_at:string}
export interface BudgetTargets {
  scope: "AGENCY";
  agencies: { id: string; name: string; concessionId: string }[];
  concessions: { id: string; name: string }[];
}
export interface Expense {
  id: string;
  budget_id: string;
  budget_label?: string;
  label: string;
  amount: number;
  expense_date: string;
  category: string | null;
  category_id: string | null;
  category_code: string | null;
  category_current_name: string | null;
  category_is_active: boolean | null;
  reference: string | null;
  author_name: string | null;
  approval_status:
    | "draft"
    | "submitted"
    | "approved"
    | "rejected"
    | "cancelled";
  decision_reason: string | null;
  is_legacy: boolean;
  created_by: string;
  disbursed_amount: number;
  remaining_to_disburse: number;
  financial_status: "NOT_DISBURSED" | "PARTIALLY_DISBURSED" | "DISBURSED";
  can_disburse: boolean;
}
export interface BudgetExpenseDisbursement {
  id: string;
  movement_id: string;
  amount: number;
  currency_code: string;
  value_date: string;
  beneficiary: string;
  handed_to: string | null;
  reference: string | null;
  description: string;
  account_name: string;
  category_name: string;
  author_name: string | null;
  is_reversed: boolean;
}
export interface BudgetExpenseDisbursementSummary {
  expenseAmount: number;
  disbursedAmount: number;
  remainingAmount: number;
  financialStatus: "NOT_DISBURSED" | "PARTIALLY_DISBURSED" | "DISBURSED";
  items: BudgetExpenseDisbursement[];
}
export interface HrOverview {
  activeEmployees?: number;
  payroll?: number;
  stockItems?: number;
  lowStockItems?: number;
  activeBudget?: number;
  expenses?: number;
  disbursedExpenses?:number;
  remainingToDisburse?:number;
  remainingBudget?: number;
  periodExpenses?: number;
  headcountByAgency?: {
    agencyId: string;
    agencyName: string;
    employees: number;
  }[];
  budgetSummary?: { label: string; value: number }[];
  stockStatus?: { label: string; value: number }[];
  expenseTrend?: { period: string; spent: number }[];
}
export interface HrReport {
  period: { from: string; to: string };
  headcount?: {
    agency_id: string;
    agency_name: string;
    concession_id: string;
    concession_name: string;
    employees: number;
  }[];
  payroll?: { agency_id: string; agency_name: string; payroll: number }[];
  stock?: {
    agency_id: string;
    agency_name: string;
    items: number;
    low_items: number;
  }[];
  budgets?: {
    category_id: string | null;
    category_code: string | null;
    category_name: string;
    initial_amount: number;
    additional_funds: number;
    total_allocated: number;
    spent: number;
    remaining: number;
  }[];
  expenseCategories?: {
    category_id: string | null;
    category_code: string | null;
    category_name: string;
    spent: number;
  }[];
  expenseTrend?: { period: string; spent: number }[];
}
const keys = {
  root: ["hr"] as const,
  employees: ["hr", "employees"] as const,
  stock: ["hr", "stock"] as const,
  budgets: ["hr", "budgets"] as const,
  overview: ["hr", "overview"] as const,
  reporting: ["hr", "reporting"] as const,
};
const invalidate = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ queryKey: keys.root });
const params = (values: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(values).forEach(([k, v]) => {
    if (v !== undefined && v !== "") p.set(k, String(v));
  });
  return p.toString();
};
const useHrIdentity = () => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    permissions = useAuthStore((s) => s.currentUser?.permissions);
  return {
    userId,
    signature: Object.entries(permissions ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([code, scope]) => `${code}:${scope}`)
      .join("|"),
  };
};
export const useHrOverviewQuery = (enabled: boolean) => {
  const { userId, signature } = useHrIdentity();
  return useQuery({
    queryKey: [...keys.overview, userId, signature],
    queryFn: () => apiRequest<HrOverview>("/hr/overview"),
    enabled: enabled && Boolean(userId),
  });
};
export const useEmployeesQuery = (
  filters: Record<string, string | number>,
  enabled: boolean,
) => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    employeeScope = useAuthStore((s) => s.permissionScope("hr.employees.view")),
    salaryScope = useAuthStore((s) => s.permissionScope("hr.salary.view"));
  return useQuery({
    queryKey: [
      ...keys.employees,
      userId,
      employeeScope ?? "ABSENT",
      salaryScope ?? "ABSENT",
      filters,
    ],
    queryFn: () =>
      apiRequest<{
        items: Employee[];
        total: number;
        page: number;
        pageSize: number;
      }>(`/hr/employees?${params(filters)}`),
    enabled: enabled && Boolean(userId),
  });
};
export const useEmployeeQuery = (
  employeeId: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "employee", employeeId],
    queryFn: () => apiRequest<Employee>(`/hr/employees/${employeeId}`),
    enabled: enabled && Boolean(employeeId),
  });
export const useEligibleUsersQuery = (enabled: boolean) =>
  useQuery({
    queryKey: ["hr", "employee-eligible-users"],
    queryFn: () => apiRequest<EligibleUser[]>("/hr/employees/eligible-users"),
    enabled,
  });
export const useSalariesQuery = (
  employeeId: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "salary", employeeId],
    queryFn: () => apiRequest<Salary[]>(`/hr/employees/${employeeId}/salaries`),
    enabled: enabled && Boolean(employeeId),
  });
export const useEmployeeContractsQuery = (
  employeeId: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "employee", employeeId, "contracts"],
    queryFn: () =>
      apiRequest<EmployeeContract[]>(`/hr/employees/${employeeId}/contracts`),
    enabled: enabled && Boolean(employeeId),
  });
export const useEmployeeContractTypesQuery = (
  concessionId: string | undefined,
  enabled: boolean,
  activeOnly = false,
  target: 'EMPLOYEE' | 'PROVIDER' = 'EMPLOYEE',
) =>
  useQuery({
    queryKey: ["hr", "contract-types", concessionId, activeOnly, target],
    queryFn: () =>
      apiRequest<EmployeeContractType[]>(
        `/hr/contract-types?${params({ concessionId, active: activeOnly ? "true" : undefined, for: target })}`,
      ),
    enabled: enabled && Boolean(concessionId),
  });
export const useEmployeeContractTypesPageQuery = (
  concessionId: string,
  filters: { page: number; pageSize: number; search: string; active: string; durationKind: string },
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "contract-types", concessionId, filters],
    queryFn: () => apiRequest<{ items: EmployeeContractType[]; total: number; page: number; pageSize: number; totalPages: number }>(
      `/hr/contract-types?${params({ concessionId, ...filters })}`,
    ),
    enabled: enabled && Boolean(concessionId),
  });
export const useContributionTypesQuery=(enabled=true,activeOnly=false)=>useQuery({queryKey:['hr','contribution-types',activeOnly],queryFn:()=>apiRequest<ContributionType[]>(`/hr/contribution-types?${params({active:activeOnly?'true':undefined})}`),enabled});
export const useEmployeeContributionsQuery=(employeeId:string|undefined,enabled=true)=>useQuery({queryKey:['hr','employee',employeeId,'contributions'],queryFn:()=>apiRequest<EmployeeContributionAssignment[]>(`/hr/employees/${employeeId}/contributions`),enabled:enabled&&Boolean(employeeId)});
export const useEmployeeLeavesQuery = (
  employeeId: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "employee", employeeId, "leaves"],
    queryFn: () =>
      apiRequest<EmployeeLeave[]>(`/hr/employees/${employeeId}/leaves`),
    enabled: enabled && Boolean(employeeId),
  });
export const useLeavesQuery = (
  filters: Record<string, string | number>,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "leaves", filters],
    queryFn: () =>
      apiRequest<{
        items: EmployeeLeave[];
        total: number;
        page: number;
        pageSize: number;
      }>(`/hr/leaves?${params(filters)}`),
    enabled,
  });
export const useLeaveTypesQuery = (
  concessionId: string | undefined,
  enabled: boolean,
  activeOnly = false,
) =>
  useQuery({
    queryKey: ["hr", "leave-types", concessionId, activeOnly],
    queryFn: () =>
      apiRequest<EmployeeLeaveType[]>(
        `/hr/leave-types?${params({ concessionId, active: activeOnly ? "true" : undefined })}`,
      ),
    enabled,
  });
export const useEmployeeBonusesQuery = (
  employeeId: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "employee", employeeId, "bonuses"],
    queryFn: () =>
      apiRequest<EmployeeBonus[]>(`/hr/employees/${employeeId}/bonuses`),
    enabled: enabled && Boolean(employeeId),
  });
export const useBonusesQuery = (
  filters: Record<string, string | number>,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "bonuses", filters],
    queryFn: () =>
      apiRequest<{
        items: EmployeeBonus[];
        total: number;
        page: number;
        pageSize: number;
      }>(`/hr/bonuses?${params(filters)}`),
    enabled,
  });
export const useBonusTypesQuery = (
  concessionId: string | undefined,
  enabled: boolean,
  activeOnly = false,
) =>
  useQuery({
    queryKey: ["hr", "bonus-types", concessionId, activeOnly],
    queryFn: () =>
      apiRequest<EmployeeBonusType[]>(
        `/hr/bonus-types?${params({ concessionId, active: activeOnly ? "true" : undefined })}`,
      ),
    enabled,
  });
export const useStockQuery = (
  filters: Record<string, string>,
  enabled: boolean,
) =>
  useQuery({
    queryKey: [...keys.stock, filters],
    queryFn: () =>
      apiRequest<StockItem[]>(`/hr/internal-stock?${params(filters)}`),
    enabled,
  });
export const useStockCategoriesQuery = (
  enabled: boolean,
  activeOnly = false,
) => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    scope = useAuthStore(
      (s) =>
        s.permissionScope("hr.stock.manage") ??
        s.permissionScope("hr.stock.view"),
    );
  return useQuery({
    queryKey: ["hr", "stock-categories", userId, scope ?? "ABSENT", activeOnly],
    queryFn: () =>
      apiRequest<StockCategory[]>(
        `/hr/internal-stock-categories${activeOnly ? "?active=true" : ""}`,
      ),
    enabled: enabled && Boolean(userId),
  });
};
export const useStockAgenciesQuery = (enabled: boolean) => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    scope = useAuthStore((s) => s.permissionScope("hr.stock.manage"));
  return useQuery({
    queryKey: ["hr", "stock-agencies", userId, scope ?? "ABSENT"],
    queryFn: () => apiRequest<StockAgency[]>("/hr/stock-agencies"),
    enabled: enabled && Boolean(userId),
  });
};
export const useStockConcessionsQuery = (enabled: boolean) => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    scope = useAuthStore((s) => s.permissionScope("hr.stock.manage"));
  return useQuery({
    queryKey: ["hr", "stock-concessions", userId, scope ?? "ABSENT"],
    queryFn: () => apiRequest<StockConcession[]>("/hr/stock-concessions"),
    enabled: enabled && Boolean(userId),
  });
};
export const useStockMovementsQuery = (
  itemId: string | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["hr", "stock", itemId, "movements"],
    queryFn: () =>
      apiRequest<StockMovement[]>(`/hr/internal-stock/${itemId}/movements`),
    enabled: enabled && Boolean(itemId),
  });
export const useStockValuationQuery=(enabled:boolean)=>useQuery({queryKey:['hr','stock','valuation'],queryFn:()=>apiRequest<StockValuation[]>('/hr/internal-stock/valuation'),enabled});
export const useStockAcquisitionsQuery=(enabled:boolean)=>useQuery({queryKey:['hr','stock','acquisitions'],queryFn:()=>apiRequest<StockAcquisition[]>('/hr/internal-stock/acquisitions'),enabled});
export const useStockAssignmentsQuery=(itemId:string|undefined,enabled:boolean)=>useQuery({queryKey:['hr','stock',itemId,'assignments'],queryFn:()=>apiRequest<StockAssignment[]>(`/hr/internal-stock/${itemId}/assignments`),enabled:enabled&&Boolean(itemId)});
export const useBudgetsQuery = (enabled: boolean) => {
  const { userId, signature } = useHrIdentity();
  return useQuery({
    queryKey: [...keys.budgets, userId, signature],
    queryFn: () => apiRequest<Budget[]>("/hr/budgets"),
    enabled: enabled && Boolean(userId),
  });
};
export const useBudgetTargetsQuery = (enabled: boolean) => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    scope = useAuthStore((s) => s.permissionScope("hr.budget.manage"));
  return useQuery({
    queryKey: ["hr", "budget-targets", userId, scope ?? "ABSENT"],
    queryFn: () => apiRequest<BudgetTargets>("/hr/budget-targets"),
    enabled: enabled && Boolean(userId),
  });
};
export const useBudgetCategoriesQuery = (
  useFor: "budget" | "expense" | "administration",
  concessionId: string | undefined,
  enabled: boolean,
  includeInactive = false,
) => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    scope = useAuthStore(
      (s) =>
        s.permissionScope(
          useFor === "budget"
            ? "hr.budget.manage"
            : useFor === "expense"
              ? "hr.expense.create"
              : "hr.budget.category.manage",
        ) ?? s.permissionScope("hr.budget.category.view"),
    );
  return useQuery({
    queryKey: [
      "hr",
      "budget-categories",
      userId,
      scope ?? "ABSENT",
      useFor,
      concessionId ?? "ALL",
      includeInactive,
    ],
    queryFn: () =>
      apiRequest<BudgetCategory[]>(
        `/hr/budget-categories?${params({ useFor, concessionId, includeInactive: includeInactive ? "true" : undefined })}`,
      ),
    enabled: enabled && Boolean(userId),
  });
};
export const useBudgetCategoryConcessionsQuery = (enabled: boolean) => {
  const userId = useAuthStore((s) => s.currentUser?.id),
    scope = useAuthStore((s) => s.permissionScope("hr.budget.category.manage"));
  return useQuery({
    queryKey: ["hr", "budget-category-concessions", userId, scope ?? "ABSENT"],
    queryFn: () =>
      apiRequest<{ id: string; name: string }[]>(
        "/hr/budget-category-concessions",
      ),
    enabled: enabled && Boolean(userId),
  });
};
export const useExpensesQuery = (
  budgetId: string | undefined,
  enabled: boolean,
) => {
  const { userId, signature } = useHrIdentity();
  return useQuery({
    queryKey: ["hr", "budget", budgetId, "expenses", userId, signature],
    queryFn: () => apiRequest<Expense[]>(`/hr/budgets/${budgetId}/expenses`),
    enabled: enabled && Boolean(budgetId) && Boolean(userId),
  });
};
export const useAllExpensesQuery = (filters: Record<string,string|number>, enabled: boolean) => {
  const {userId,signature}=useHrIdentity();
  return useQuery({queryKey:["hr","expenses",userId,signature,filters],queryFn:()=>apiRequest<{items:(Expense&{budget_label:string})[];total:number;page:number;pageSize:number}>(`/hr/expenses?${params(filters)}`),enabled:enabled&&Boolean(userId)});
};
export const useExpenseDisbursementsQuery = (
  expenseId: string | undefined,
  enabled: boolean,
) => {
  const { userId, signature } = useHrIdentity();
  return useQuery({
    queryKey: [
      "hr",
      "budget-expense",
      expenseId,
      "disbursements",
      userId,
      signature,
    ],
    queryFn: () =>
      apiRequest<BudgetExpenseDisbursementSummary>(
        `/hr/budget-expenses/${expenseId}/disbursements`,
      ),
    enabled: enabled && Boolean(expenseId) && Boolean(userId),
  });
};
export const useBudgetFundsQuery = (
  budgetId: string | undefined,
  enabled: boolean,
) => {
  const { userId, signature } = useHrIdentity();
  return useQuery({
    queryKey: ["hr", "budget", budgetId, "funds", userId, signature],
    queryFn: () =>
      apiRequest<BudgetFundMovement[]>(`/hr/budgets/${budgetId}/funds`),
    enabled: enabled && Boolean(budgetId) && Boolean(userId),
  });
};
export const useBudgetApprovalHistoryQuery = (budgetId:string|undefined,enabled:boolean) => useQuery({queryKey:["hr","budget",budgetId,"approval-history"],queryFn:()=>apiRequest<ApprovalHistoryEntry[]>(`/hr/budgets/${budgetId}/approval-history`),enabled:enabled&&Boolean(budgetId)});
export const useBudgetFundRequestsQuery=(enabled:boolean)=>useQuery({queryKey:["hr","budget-fund-requests"],queryFn:()=>apiRequest<BudgetFundRequest[]>("/hr/budget-fund-requests"),enabled});
export const useHrReportingQuery = (
  filters: Record<string, string>,
  enabled: boolean,
) => {
  const { userId, signature } = useHrIdentity();
  return useQuery({
    queryKey: [...keys.reporting, userId, signature, filters],
    queryFn: () => apiRequest<HrReport>(`/hr/reporting?${params(filters)}`),
    enabled: enabled && Boolean(userId),
  });
};
export const useHrConcessionsQuery = (enabled: boolean) =>
  useQuery({
    queryKey: ["hr", "concessions"],
    queryFn: () =>
      apiRequest<{ id: string; name: string }[]>("/hr/concessions"),
    enabled,
  });
export function useHrActions() {
  const qc = useQueryClient();
  return {
    createEmployee: useMutation({
      mutationFn: (body: Record<string, unknown>) =>
        apiRequest<Employee>("/hr/employees", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    updateEmployee: useMutation({
      mutationFn: ({
        id,
        body,
      }: {
        id: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest(`/hr/employees/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    uploadEmployeePhoto: useMutation({
      mutationFn: ({id,file}:{id:string;file:File}) => {const body=new FormData();body.append('file',file);return apiRequest<Employee>(`/hr/employees/${id}/photo`,{method:'POST',body})},
      onSuccess: employee => {invalidate(qc);qc.setQueryData(["hr","employee",employee.id],employee)},
    }),
    removeEmployeePhoto: useMutation({
      mutationFn: (id:string) => apiRequest<Employee>(`/hr/employees/${id}/photo`,{method:'DELETE'}),
      onSuccess: employee => {invalidate(qc);qc.setQueryData(["hr","employee",employee.id],employee)},
    }),
    linkEmployeeUser: useMutation({
      mutationFn: ({ id, userId }: { id: string; userId: string }) =>
        apiRequest<Employee>(`/hr/employees/${id}/link-user`, {
          method: "POST",
          body: JSON.stringify({ userId }),
        }),
      onSuccess: (employee) => {
        invalidate(qc);
        qc.setQueryData(["hr", "employee", employee.id], employee);
        void qc.invalidateQueries({ queryKey: ["users"] });
        void qc.invalidateQueries({ queryKey: ["user"] });
      },
    }),
    unlinkEmployeeUser: useMutation({
      mutationFn: (id: string) =>
        apiRequest<Employee>(`/hr/employees/${id}/unlink-user`, {
          method: "POST",
          body: "{}",
        }),
      onSuccess: (employee) => {
        invalidate(qc);
        qc.setQueryData(["hr", "employee", employee.id], employee);
        void qc.invalidateQueries({ queryKey: ["users"] });
        void qc.invalidateQueries({ queryKey: ["user"] });
      },
    }),
    salary: useMutation({
      mutationFn: ({
        employeeId,
        amount,
        effectiveDate,
      }: {
        employeeId: string;
        amount: string;
        effectiveDate: string;
      }) =>
        apiRequest(`/hr/employees/${employeeId}/salaries`, {
          method: "POST",
          body: JSON.stringify({ amount, effectiveDate }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    contractType: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id?: string;
        name: string;
        description?: string;
        concessionId?: string;
        isActive?: boolean;
        durationKind: "FIXED_TERM" | "INDEFINITE";
        standardDurationMonths: number | null;
        applicability?: 'EMPLOYEE' | 'PROVIDER' | 'BOTH';
      }) =>
        apiRequest(id ? `/hr/contract-types/${id}` : "/hr/contract-types", {
          method: id ? "PATCH" : "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    createContract: useMutation({
      mutationFn: ({
        employeeId,
        body,
      }: {
        employeeId: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest<{ id: string }>(`/hr/employees/${employeeId}/contracts`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    updateContract: useMutation({
      mutationFn: ({
        id,
        body,
      }: {
        id: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest(`/hr/contracts/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    activateContract: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/contracts/${id}/activate`, {
          method: "POST",
          body: "{}",
        }),
      onSuccess: () => invalidate(qc),
    }),
    endContract: useMutation({
      mutationFn: ({
        id,
        effectiveEndDate,
        reason,
      }: {
        id: string;
        effectiveEndDate: string;
        reason: string;
      }) =>
        apiRequest(`/hr/contracts/${id}/end`, {
          method: "POST",
          body: JSON.stringify({ effectiveEndDate, reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    cancelContract: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/hr/contracts/${id}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    renewContract: useMutation({
      mutationFn: ({
        id,
        body,
      }: {
        id: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest<{ id: string }>(`/hr/contracts/${id}/renew`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    leaveType: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id?: string;
        code?: string;
        label: string;
        description?: string;
        concessionId?: string;
        requiresDocument: boolean;
        requiresApproval: boolean;
        isActive?: boolean;
      }) =>
        apiRequest(id ? `/hr/leave-types/${id}` : "/hr/leave-types", {
          method: id ? "PATCH" : "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    createLeave: useMutation({
      mutationFn: ({
        employeeId,
        body,
      }: {
        employeeId: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest<{ id: string }>(`/hr/employees/${employeeId}/leaves`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    updateLeave: useMutation({
      mutationFn: ({
        id,
        body,
      }: {
        id: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest(`/hr/leaves/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    submitLeave: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/leaves/${id}/submit`, { method: "POST", body: "{}" }),
      onSuccess: () => invalidate(qc),
    }),
    approveLeave: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/leaves/${id}/approve`, { method: "POST", body: "{}" }),
      onSuccess: () => invalidate(qc),
    }),
    rejectLeave: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/hr/leaves/${id}/reject`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    cancelLeave: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/hr/leaves/${id}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    bonusType: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id?: string;
        code?: string;
        label: string;
        description?: string;
        concessionId?: string;
        isActive?: boolean;
      }) =>
        apiRequest(id ? `/hr/bonus-types/${id}` : "/hr/bonus-types", {
          method: id ? "PATCH" : "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    createBonus: useMutation({
      mutationFn: ({
        employeeId,
        body,
      }: {
        employeeId: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest<{ id: string }>(`/hr/employees/${employeeId}/bonuses`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    updateBonus: useMutation({
      mutationFn: ({
        id,
        body,
      }: {
        id: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest(`/hr/bonuses/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    submitBonus: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/bonuses/${id}/submit`, { method: "POST", body: "{}" }),
      onSuccess: () => invalidate(qc),
    }),
    approveBonus: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/bonuses/${id}/approve`, { method: "POST", body: "{}" }),
      onSuccess: () => invalidate(qc),
    }),
    rejectBonus: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/hr/bonuses/${id}/reject`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    cancelBonus: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/hr/bonuses/${id}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    stockItem: useMutation({
      mutationFn: (body: Record<string, unknown>) =>
        apiRequest("/hr/internal-stock", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    stockItemMinimum: useMutation({
      mutationFn: ({
        id,
        minimumQuantity,
      }: {
        id: string;
        minimumQuantity: string;
      }) =>
        apiRequest(`/hr/internal-stock/${id}/minimum-threshold`, {
          method: "PATCH",
          body: JSON.stringify({ minimumQuantity }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    stockItemStatus: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        apiRequest(`/hr/internal-stock/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    stockCategory: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id?: string;
        name: string;
        code: string;
        concessionId?: string;
        isActive: boolean;
      }) =>
        apiRequest(
          id
            ? `/hr/internal-stock-categories/${id}`
            : "/hr/internal-stock-categories",
          { method: id ? "PATCH" : "POST", body: JSON.stringify(body) },
        ),
      onSuccess: () => invalidate(qc),
    }),
    budgetCategory: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id?: string;
        name: string;
        code: string;
        concessionId?: string;
      }) =>
        apiRequest(
          id ? `/hr/budget-categories/${id}` : "/hr/budget-categories",
          { method: id ? "PATCH" : "POST", body: JSON.stringify(body) },
        ),
      onSuccess: () => invalidate(qc),
    }),
    budgetCategoryStatus: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        apiRequest(`/hr/budget-categories/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    stockMovement: useMutation({
      mutationFn: ({
        itemId,
        body,
      }: {
        itemId: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest(`/hr/internal-stock/${itemId}/movements`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    budget: useMutation({
      mutationFn: (body: Record<string, unknown>) =>
        apiRequest("/hr/budgets", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    budgetUpdate:useMutation({mutationFn:({id,body}:{id:string;body:Record<string,unknown>})=>apiRequest(`/hr/budgets/${id}`,{method:"PATCH",body:JSON.stringify(body)}),onSuccess:()=>invalidate(qc)}),
    budgetSubmit: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/budgets/${id}/submit`, { method: "POST", body: "{}" }),
      onSuccess: () => invalidate(qc),
    }),
    budgetApprove: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/budgets/${id}/approve`, { method: "POST", body: "{}" }),
      onSuccess: () => invalidate(qc),
    }),
    budgetReject: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/hr/budgets/${id}/reject`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    budgetClose: useMutation({
      mutationFn: ({id,reason}:{id:string;reason:string}) =>
        apiRequest(`/hr/budgets/${id}/close`, { method: "POST", body: JSON.stringify({reason}) }),
      onSuccess: () => invalidate(qc),
    }),
    budgetReopen:useMutation({mutationFn:(id:string)=>apiRequest(`/hr/budgets/${id}/reopen`,{method:"POST",body:"{}"}),onSuccess:()=>invalidate(qc)}),
    budgetCancel:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/hr/budgets/${id}/cancel`,{method:"POST",body:JSON.stringify({reason})}),onSuccess:()=>invalidate(qc)}),
    budgetFund: useMutation({
      mutationFn: ({
        budgetId,
        body,
      }: {
        budgetId: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest(`/hr/budgets/${budgetId}/funds`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    budgetFundApprove:useMutation({mutationFn:(id:string)=>apiRequest(`/hr/budget-fund-requests/${id}/approve`,{method:"POST",body:"{}"}),onSuccess:()=>invalidate(qc)}),
    budgetFundReject:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/hr/budget-fund-requests/${id}/reject`,{method:"POST",body:JSON.stringify({reason})}),onSuccess:()=>invalidate(qc)}),
    expense: useMutation({
      mutationFn: ({
        budgetId,
        body,
      }: {
        budgetId: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest(`/hr/budgets/${budgetId}/expenses`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: () => invalidate(qc),
    }),
    expenseSubmit: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/expenses/${id}/submit`, { method: "POST", body: "{}" }),
      onSuccess: () => invalidate(qc),
    }),
    expenseApprove: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/hr/expenses/${id}/approve`, {
          method: "POST",
          body: "{}",
        }),
      onSuccess: () => invalidate(qc),
    }),
    expenseReject: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/hr/expenses/${id}/reject`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: () => invalidate(qc),
    }),
    expenseUpdate:useMutation({mutationFn:({id,body}:{id:string;body:Record<string,unknown>})=>apiRequest(`/hr/expenses/${id}`,{method:"PATCH",body:JSON.stringify(body)}),onSuccess:()=>invalidate(qc)}),
    expenseCancel:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/hr/expenses/${id}/cancel`,{method:"POST",body:JSON.stringify({reason})}),onSuccess:()=>invalidate(qc)}),
    expenseDisbursement: useMutation({
      mutationFn: ({
        expenseId,
        body,
      }: {
        expenseId: string;
        body: Record<string, unknown>;
      }) =>
        apiRequest<{ id: string; movementId: string; duplicate: boolean }>(
          `/hr/budget-expenses/${expenseId}/disbursements`,
          { method: "POST", body: JSON.stringify(body) },
        ),
      onSuccess: async () => {
        await Promise.all([
          invalidate(qc),
          qc.invalidateQueries({ queryKey: ["treasury"] }),
        ]);
      },
    }),
  };
}
