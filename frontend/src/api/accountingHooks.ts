import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../services/apiClient";
import { useUiStore } from "../stores/uiStore";
export type AccountingAccount = {
  id: string;
  number: string;
  label: string;
  accountClass: number;
  accountType: string;
  isReference: boolean;
  isPostable: boolean;
  isActive: boolean;
  parentId: string | null;
  parentNumber: string | null;
};
export type FiscalRow = {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  periodId: string | null;
  periodNumber: number | null;
  periodName: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  periodStatus: string | null;
};
export type Journal = {
  id: string;
  code: string;
  name: string;
  journalType: string;
  isActive: boolean;
};
export type Mapping = {
  id: string;
  treasuryAccountId: string;
  treasuryAccountName: string;
  treasuryAccountType: string;
  currencyCode: string;
  accountingAccountId: string;
  accountingNumber: string;
  accountingLabel: string;
  agencyName: string | null;
  effectiveFrom: string;
  isActive: boolean;
};
const mutationError = (error: unknown) =>
  useUiStore
    .getState()
    .addToast({
      type: "error",
      title: "Action comptable impossible",
      description: error instanceof Error ? error.message : "Erreur API",
    });
const useWrite = (path: string, method: "POST" | "PATCH" = "POST") => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: any) =>
      apiRequest(path, { method, body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["accounting"] }),
    onError: mutationError,
  });
};
export const useAccountingAccounts = (filters: Record<string, string>) =>
  useQuery({
    queryKey: ["accounting", "accounts", filters],
    queryFn: () =>
      apiRequest<{ items: AccountingAccount[]; total: number }>(
        `/accounting/accounts?${new URLSearchParams(filters)}`,
      ),
  });
export const useAccountingAccount = (id: string) =>
  useQuery({
    queryKey: ["accounting", "accounts", id],
    queryFn: () => apiRequest<AccountingAccount>(`/accounting/accounts/${id}`),
    enabled: Boolean(id),
  });
export const useCreateAccountingAccount = () =>
  useWrite("/accounting/accounts");
export const useUpdateAccountingAccount = (id: string) =>
  useWrite(`/accounting/accounts/${id}`, "PATCH");
export const useAccountingAccountHistory = (id: string) =>
  useQuery({
    queryKey: ["accounting", "accounts", id, "history"],
    queryFn: () => apiRequest<any[]>(`/accounting/accounts/${id}/history`),
    enabled: Boolean(id),
  });
export const useImportAccountingAccounts = () =>
  useWrite("/accounting/accounts/import");
export const useFiscalYears = () =>
  useQuery({
    queryKey: ["accounting", "fiscal-years"],
    queryFn: () => apiRequest<FiscalRow[]>("/accounting/fiscal-years"),
  });
export const useCreateFiscalYear = () => useWrite("/accounting/fiscal-years");
export const useFiscalYearStatus = (id: string) =>
  useWrite(`/accounting/fiscal-years/${id}/status`, "PATCH");
export const usePeriodStatus = (id: string) =>
  useWrite(`/accounting/periods/${id}/status`, "PATCH");
export const useJournals = (page = 1, pageSize = 10, search = "") =>
  useQuery({
    queryKey: ["accounting", "journals", page, pageSize, search],
    queryFn: () =>
      apiRequest<{
        items: Journal[];
        total: number;
        page: number;
        pageSize: number;
      }>(
        `/accounting/journals?${new URLSearchParams({ page: String(page), pageSize: String(pageSize), search })}`,
      ),
  });
export const useCreateJournal = () => useWrite("/accounting/journals");
export const useUpdateJournal = (id: string) =>
  useWrite(`/accounting/journals/${id}`, "PATCH");
export const useAccountingJournalHistory = (id: string) =>
  useQuery({
    queryKey: ["accounting", "journals", id, "history"],
    queryFn: () => apiRequest<any[]>(`/accounting/journals/${id}/history`),
    enabled: Boolean(id),
  });
export const useMappings = () =>
  useQuery({
    queryKey: ["accounting", "mappings"],
    queryFn: () => apiRequest<Mapping[]>("/accounting/mappings"),
  });
export const useCreateMapping = () => useWrite("/accounting/mappings");
export const useUpdateMapping = (id: string) =>
  useWrite(`/accounting/mappings/${id}`, "PATCH");
export const useAccountingMappingHistory = (id: string) =>
  useQuery({
    queryKey: ["accounting", "mappings", id, "history"],
    queryFn: () => apiRequest<any[]>(`/accounting/mappings/${id}/history`),
    enabled: Boolean(id),
  });
