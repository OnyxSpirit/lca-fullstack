import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../services/apiClient";
type PagedResult<T>={items:T[];total:number;page:number;pageSize:number;totalPages:number};
export type TreasuryAccount = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  account_type: "CASH" | "BANK" | "OTHER";
  currency_code: string;
  agency_id: string | null;
  concession_id: string;
  agency_name: string | null;
  concession_name: string;
  is_active: boolean;
  balance: number;
  reserved_amount: number;
  available_balance: number;
  attachment_type: "AGENCY" | "CONCESSION" | null;
  attachment_mutable: boolean | number;
  operational_domain: "SAV" | "PARTS" | null;
};
export type TreasuryCategory = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  allowed_direction: "IN" | "OUT" | "BOTH";
  is_active: boolean;
  usage_count: number;
  concession_id: string;
};
export type TreasuryMovement = {
  id: string;
  value_date: string;
  account_name: string;
  direction: "IN" | "OUT";
  amount: number;
  currency_code: string;
  category_name: string | null;
  reference: string | null;
  source_type: string;
  source_id: string;
  budget_expense_id: string | null;
  author_name: string | null;
  is_reversed: boolean | number;
};
export type TreasurySummary = {byCurrency:Array<{currencyCode:string;totalIn:number;totalOut:number;balance:number;internalTransfers:number}>};
export type TreasuryAccountTerritories={concessions:Array<{id:string;name:string}>;agencies:Array<{id:string;name:string;concessionId:string}>};
export type TreasuryCoverage = {
  currencyCode: string;
  accountCount: number;
  eligibleCash: number;
  activeReservations: number;
  unallocatedCash: number;
  remainingCommitments: number;
  reservationCovered: number;
  unreservedCommitments: number;
  indicativeShortfall: number;
};
export type TreasuryBudgetIndicator = {
  id: string;
  label: string;
  scope_type: "agency" | "concession";
  currency_code: string;
  initial_amount: number;
  additional_allocations: number;
  total_envelope: number;
  committed: number;
  disbursed: number;
  remaining_to_pay: number;
  available_for_commitments: number;
};
export type TreasuryReservation = {
  id: string;
  account_id: string;
  account_name: string;
  budget_expense_id: string;
  expense_label: string;
  currency_code: string;
  initial_amount: number;
  active_amount: number;
  status: "DRAFT"|"SUBMITTED"|"ACTIVE"|"REJECTED"|"RELEASED"|"CONSUMED"|"CANCELLED"|"EXPIRED";
  reason: string;
  reference: string | null;
  author_name: string | null;
  created_at: string;
  beneficiary:string;due_date:string;decision_reason:string|null;
};
export type ReservableExpense={id:string;budget_id:string;budget_label:string;label:string;reference:string|null;amount:number;available_amount:number;currency_code:string;territory_name:string;scope_type:"agency"|"concession";agency_id:string|null;concession_id:string|null};
export type TreasuryReservationEvent={id:string;event_type:string;amount:number;amount_before:number;amount_after:number;reason:string|null;actor_name:string|null;created_at:string};
export type TreasuryFlowMapping = {
  id: string;
  concession_id: string;
  agency_id: string;
  agency_name: string;
  concession_name: string;
  payment_method_id: string;
  payment_method_name: string;
  payment_method_code: string;
  treasury_account_id: string;
  treasury_account_name: string;
  treasury_account_code: string;
  is_active: boolean;
  account_active: boolean;
  has_financial_history: boolean;
  operational_destination: boolean | number;
  updated_at: string;
};
export type TreasuryFlowConfiguration = {
  concessionId: string;
  isReady: boolean;
  activatedAt: string | null;
  activatedBy: string | null;
  mappings: TreasuryFlowMapping[];
  agencies: Array<{ id: string; name: string }>;
  accounts: Array<{
    id: string;
    name: string;
    code: string;
    agency_id: string | null;
    currency_code: string;
    account_type: string;
    is_active: boolean;
  }>;
  paymentMethods: Array<{ id: string; name: string; code: string }>;
};
export type TreasuryManualOptions = {
  paymentMethods: Array<{
    id: string;
    name: string;
    code: string;
    requires_reference: boolean;
  }>;
};
export type BankStatement = {
  id: string;
  account_id: string;
  account_name: string;
  currency_code: string;
  period_start: string;
  period_end: string;
  opening_balance: number | null;
  closing_balance: number | null;
  total_credits: number;
  total_debits: number;
  line_count: number;
  reconciled_count: number;
  can_delete: boolean;
  difference_amount: number;
  status: "DRAFT" | "VALIDATED" | "REJECTED" | "CANCELLED";
  file_name: string;
  imported_at: string;
};
export type BankStatementDetail = BankStatement & {
  cancellation_reason: string | null;
  rejection_reason: string | null;
  lines: Array<{
    id: string;
    line_number: number;
    operation_date: string | null;
    value_date: string | null;
    description: string;
    bank_reference: string | null;
    signed_amount: number;
    balance_after: number | null;
    allocated_amount: number;
    remaining_amount: number;
    duplicate_class: string;
    reconciliation_id: string | null;
    treasury_movement_id: string | null;
    amount_difference: number | null;
    date_difference_days: number | null;
    match_kind: string | null;
  }>;
};
export type BankProposal = {
  id: string;
  value_date: string;
  amount: number;
  direction: "IN" | "OUT";
  reference: string | null;
  description: string;
  amount_difference: number;
  date_difference_days: number;
  exact: boolean;
  ambiguous: boolean;
};
const keys = {
  all: ["treasury"] as const,
  accounts: ["treasury", "accounts"] as const,
  territories: ["treasury", "account-territories"] as const,
  categories: ["treasury", "categories"] as const,
  summary: ["treasury", "summary"] as const,
  coverage: ["treasury", "coverage"] as const,
  budgets: ["treasury", "budget-indicators"] as const,
  reservations: ["treasury", "reservations"] as const,
  reservableExpenses:(accountId:string)=>["treasury","reservation-expenses",accountId] as const,
  flow: ["treasury", "flow"] as const,
  manualOptions: ["treasury", "manual-options"] as const,
  journal: (filters: string) => ["treasury", "journal", filters] as const,
};
export const useTreasuryAccounts = (enabled = true) =>
  useQuery({
    queryKey: keys.accounts,
    queryFn: () => apiRequest<TreasuryAccount[]>("/treasury/accounts"),
    enabled,
  });
export const useTreasuryAccountTerritories=(enabled=true)=>useQuery({queryKey:keys.territories,queryFn:()=>apiRequest<TreasuryAccountTerritories>("/treasury/account-territories"),enabled});
export const useTreasuryCategories = (enabled = true) =>
  useQuery({
    queryKey: keys.categories,
    queryFn: () => apiRequest<TreasuryCategory[]>("/treasury/categories"),
    enabled,
  });
export const useTreasurySummary = (enabled = true) =>
  useQuery({
    queryKey: keys.summary,
    queryFn: () => apiRequest<TreasurySummary>("/treasury/summary"),
    enabled,
  });
export const useTreasuryCoverage = (enabled = true) =>
  useQuery({
    queryKey: keys.coverage,
    queryFn: () => apiRequest<TreasuryCoverage[]>("/treasury/coverage"),
    enabled,
  });
export const useTreasuryBudgetIndicators = (enabled = true) =>
  useQuery({
    queryKey: keys.budgets,
    queryFn: () =>
      apiRequest<TreasuryBudgetIndicator[]>("/treasury/budget-indicators"),
    enabled,
  });
export const useTreasuryReservations = (enabled = true) =>
  useQuery({
    queryKey: keys.reservations,
    queryFn: () => apiRequest<TreasuryReservation[]>("/treasury/reservations"),
    enabled,
  });
export const useTreasuryReservationHistory=(id:string|undefined,enabled=true)=>useQuery({queryKey:[...keys.reservations,id,"history"],queryFn:()=>apiRequest<TreasuryReservationEvent[]>(`/treasury/reservations/${id}/history`),enabled:enabled&&Boolean(id)});
export const useTreasuryReservableExpenses=(accountId:string,enabled=true)=>useQuery({queryKey:keys.reservableExpenses(accountId),queryFn:()=>apiRequest<ReservableExpense[]>(`/treasury/reservation-expenses?accountId=${encodeURIComponent(accountId)}`),enabled:enabled&&Boolean(accountId)});
export const useTreasuryFlowConfiguration = (enabled = true) =>
  useQuery({
    queryKey: keys.flow,
    queryFn: () =>
      apiRequest<TreasuryFlowConfiguration>("/treasury/flow-configuration"),
    enabled,
  });
export function useTreasuryFlowActions() {
  const q = useQueryClient(),
    refresh = () => q.invalidateQueries({ queryKey: keys.flow });
  return {
    update: useMutation({
      mutationFn: ({
        id,
        treasuryAccountId,
      }: {
        id: string;
        treasuryAccountId: string;
      }) =>
        apiRequest(`/treasury/flow-mappings/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ treasuryAccountId }),
        }),
      onSuccess: refresh,
    }),
    status: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        apiRequest(`/treasury/flow-mappings/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/treasury/flow-mappings/${id}`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
  };
}
export const useTreasuryManualOptions = (enabled = true) =>
  useQuery({
    queryKey: keys.manualOptions,
    queryFn: () =>
      apiRequest<TreasuryManualOptions>("/treasury/manual-options"),
    enabled,
  });
export function useTreasuryJournal(filters: {
  page: number;
  pageSize: number;
  accountId?: string;
  direction?: string;
  categoryId?: string;
  from?: string;
  to?: string;
}, enabled=true) {
  const params = new URLSearchParams(
    Object.entries(filters)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)]),
  );
  return useQuery({
    queryKey: keys.journal(params.toString()),
    queryFn: () =>
      apiRequest<{
        items: TreasuryMovement[];
        page: number;
        pageSize: number;
        total: number;
        totalPages: number;
      }>(`/treasury/journal?${params}`),
    enabled,
  });
}
export function useTreasuryActions() {
  const q = useQueryClient(),
    refresh = () => q.invalidateQueries({ queryKey: keys.all });
  return {
    manualReceipt: useMutation({
      mutationFn: (body: unknown) =>
        apiRequest("/treasury/manual-receipts", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    manualDisbursement: useMutation({
      mutationFn: (body: unknown) =>
        apiRequest("/treasury/manual-disbursements", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    createAccount: useMutation({
      mutationFn: (body: {
        name: string;
        description: string;
        accountType: "CASH" | "BANK" | "OTHER";
        agencyId:string;
      }) =>
        apiRequest("/treasury/accounts", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    updateAccount: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id: string;
        name: string;
        description: string;
        accountType: "CASH" | "BANK" | "OTHER";
        attachmentType?:"AGENCY"|"CONCESSION";concessionId?:string;agencyId?:string;
      }) =>
        apiRequest(`/treasury/accounts/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    accountStatus: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        apiRequest(`/treasury/accounts/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        }),
      onSuccess: refresh,
    }),
    createCategory: useMutation({
      mutationFn: (body: unknown) =>
        apiRequest("/treasury/categories", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    updateCategory: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id: string;
        name: string;
        description: string;
        allowedDirection: "IN" | "OUT" | "BOTH";
      }) =>
        apiRequest(`/treasury/categories/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    categoryStatus: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        apiRequest(`/treasury/categories/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        }),
      onSuccess: refresh,
    }),
    transfer: useMutation({
      mutationFn: (body: unknown) =>
        apiRequest("/treasury/transfers", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    reverse: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id: string;
        reason: string;
        valueDate: string;
      }) =>
        apiRequest(`/treasury/movements/${id}/reversal`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    saveFlowMapping: useMutation({
      mutationFn: (body: {
        agencyId: string;
        paymentMethodId: string;
        treasuryAccountId: string;
      }) =>
        apiRequest("/treasury/flow-mappings", {
          method: "PUT",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    flowMappingStatus: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        apiRequest(`/treasury/flow-mappings/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        }),
      onSuccess: refresh,
    }),
    flowReadiness: useMutation({
      mutationFn: (isReady: boolean) =>
        apiRequest("/treasury/flow-readiness", {
          method: "PATCH",
          body: JSON.stringify({ isReady }),
        }),
      onSuccess: refresh,
    }),
  };
}
export function useTreasuryReservationActions() {
  const q = useQueryClient(),
    refresh = () => q.invalidateQueries({ queryKey: keys.all });
  return {
    create: useMutation({
      mutationFn: (body: {accountId:string;budgetExpenseId:string;amount:string;reason:string;reference:string;beneficiary:string;dueDate:string;clientRequestId:string}) =>
        apiRequest("/treasury/reservations", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    submit:useMutation({mutationFn:(id:string)=>apiRequest(`/treasury/reservations/${id}/submit`,{method:"POST",body:"{}"}),onSuccess:refresh}),
    approve:useMutation({mutationFn:(id:string)=>apiRequest(`/treasury/reservations/${id}/approve`,{method:"POST",body:"{}"}),onSuccess:refresh}),
    reject:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/treasury/reservations/${id}/reject`,{method:"POST",body:JSON.stringify({reason})}),onSuccess:refresh}),
    cancel:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/treasury/reservations/${id}/cancel`,{method:"POST",body:JSON.stringify({reason})}),onSuccess:refresh}),
    expire:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/treasury/reservations/${id}/expire`,{method:"POST",body:JSON.stringify({reason})}),onSuccess:refresh}),
    adjust: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id: string;
        amount: string;
        reason: string;
      }) =>
        apiRequest(`/treasury/reservations/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    release: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/treasury/reservations/${id}/release`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: refresh,
    }),
  };
}
export function useBankStatements(enabled = true) {
  return useQuery({
    queryKey: ["treasury", "bank-statements"],
    queryFn: () => apiRequest<BankStatement[]>("/treasury/bank-statements"),
    enabled,
  });
}
export function useBankStatement(id: string) {
  return useQuery({
    queryKey: ["treasury", "bank-statements", id],
    queryFn: () =>
      apiRequest<BankStatementDetail>(`/treasury/bank-statements/${id}`),
    enabled: Boolean(id),
  });
}
export function useBankStatementHistory(id:string){return useQuery({queryKey:["treasury","bank-statements",id,"history"],queryFn:()=>apiRequest<Array<{id:string;action:string;reason:string|null;actor_name:string|null;created_at:string}>>(`/treasury/bank-statements/${id}/history`),enabled:Boolean(id)})}
export function useBankReconciliationDashboard(enabled=true){return useQuery({queryKey:['treasury','bank-reconciliation','dashboard'],queryFn:()=>apiRequest<any>('/treasury/bank-reconciliation/dashboard'),enabled})}
export function useBankReconciliationGroups(page=1,pageSize=10,enabled=true){return useQuery({queryKey:['treasury','bank-reconciliation','groups',page,pageSize],queryFn:()=>apiRequest<PagedResult<any>>(`/treasury/bank-reconciliation/groups?page=${page}&pageSize=${pageSize}`),enabled})}
export function useBankDiscrepancies(page=1,pageSize=10,enabled=true){return useQuery({queryKey:['treasury','bank-reconciliation','discrepancies',page,pageSize],queryFn:()=>apiRequest<PagedResult<any>>(`/treasury/bank-reconciliation/discrepancies?page=${page}&pageSize=${pageSize}`),enabled})}
export function useBankUnmatched(page=1,pageSize=10,enabled=true){return useQuery({queryKey:['treasury','bank-unmatched',page,pageSize],queryFn:()=>apiRequest<PagedResult<any>>(`/treasury/bank-unmatched?page=${page}&pageSize=${pageSize}`),enabled})}
export function useBankImportProfiles(enabled=true){return useQuery({queryKey:['treasury','bank-import-profiles'],queryFn:()=>apiRequest<any[]>('/treasury/bank-import-profiles'),enabled})}
export function useBankExtractionDiagnostics(enabled=true){return useQuery({queryKey:['treasury','bank-extraction','diagnostics'],queryFn:()=>apiRequest<any>('/treasury/bank-extraction/diagnostics'),enabled})}
export function useBankProposals(lineId: string) {
  return useQuery({
    queryKey: ["treasury", "bank-proposals", lineId],
    queryFn: () =>
      apiRequest<BankProposal[]>(
        `/treasury/bank-statement-lines/${lineId}/proposals`,
      ),
    enabled: Boolean(lineId),
  });
}
export function useBankReconciliationActions() {
  const q = useQueryClient(),
    refresh = () => q.invalidateQueries({ queryKey: ["treasury"] });
  return {
    preview: useMutation({
      mutationFn: (body: FormData) =>
        apiRequest<any>("/treasury/bank-statements/preview", {
          method: "POST",
          body,
        }),
      onSuccess: refresh,
    }),
    inspectColumns:useMutation({mutationFn:(body:FormData)=>apiRequest<{headers:string[];mapping:Record<string,string>;unrecognized:string[];ambiguous:string[];sourceFormat:string}>('/treasury/bank-statements/columns',{method:'POST',body})}),
    confirmPreview:useMutation({mutationFn:(body:FormData)=>apiRequest<any>('/treasury/bank-statements/confirm-preview',{method:'POST',body}),onSuccess:refresh}),
    correctDraft:useMutation({mutationFn:({id,body}:{id:string;body:any})=>apiRequest<any>(`/treasury/bank-statements/${id}/draft`,{method:'PATCH',body:JSON.stringify(body)}),onSuccess:refresh}),
    discardPreview:useMutation({mutationFn:(id:string)=>apiRequest(`/treasury/bank-statements/${id}/discard-preview`,{method:'POST',body:'{}'}),onSuccess:refresh}),
    validateImport: useMutation({
      mutationFn: (id: string) =>
        apiRequest(`/treasury/bank-statements/${id}/validate`, {
          method: "POST",
          body: "{}",
        }),
      onSuccess: refresh,
    }),
    rejectImport: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/treasury/bank-statements/${id}/reject`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: refresh,
    }),
    deleteStatement:useMutation({mutationFn:(id:string)=>apiRequest(`/treasury/bank-statements/${id}`,{method:'DELETE'}),onSuccess:refresh}),
    cancelImport:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/treasury/bank-statements/${id}/cancel`,{method:'POST',body:JSON.stringify({reason})}),onSuccess:refresh}),
    reconcile: useMutation({
      mutationFn: (body: {
        statementLineId: string;
        treasuryMovementId: string;
        observation: string;
        clientRequestId: string;
      }) =>
        apiRequest("/treasury/bank-reconciliations", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      onSuccess: refresh,
    }),
    cancel: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        apiRequest(`/treasury/bank-reconciliations/${id}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
      onSuccess: refresh,
    }),
    reconcileGroup:useMutation({mutationFn:(body:any)=>apiRequest('/treasury/bank-reconciliation/groups',{method:'POST',body:JSON.stringify(body)}),onSuccess:refresh}),
    cancelGroup:useMutation({mutationFn:({id,reason}:{id:string;reason:string})=>apiRequest(`/treasury/bank-reconciliation/groups/${id}/cancel`,{method:'POST',body:JSON.stringify({reason})}),onSuccess:refresh}),
    createDiscrepancy:useMutation({mutationFn:(body:any)=>apiRequest('/treasury/bank-reconciliation/discrepancies',{method:'POST',body:JSON.stringify(body)}),onSuccess:refresh}),
    saveProfile:useMutation({mutationFn:({id,body}:{id?:string;body:any})=>apiRequest(id?`/treasury/bank-import-profiles/${id}`:'/treasury/bank-import-profiles',{method:id?'PATCH':'POST',body:JSON.stringify(body)}),onSuccess:refresh}),
    profileStatus:useMutation({mutationFn:({id,status}:{id:string;status:string})=>apiRequest(`/treasury/bank-import-profiles/${id}/status`,{method:'PATCH',body:JSON.stringify({status})}),onSuccess:refresh}),
    deleteProfile:useMutation({mutationFn:(id:string)=>apiRequest(`/treasury/bank-import-profiles/${id}`,{method:'DELETE'}),onSuccess:refresh}),
  };
}
