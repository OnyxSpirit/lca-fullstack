import { formatDate } from '../../lib/utils';
import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Tabs } from "../../components/ui/Tabs";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useAgenciesQuery } from "../../api/erpHooks";
import {
  type Budget,
  type BudgetCategory,
  type BudgetFundMovement,
  type BudgetTargets,
  type Employee,
  type Expense,
  type StockCategory,
  type StockItem,
  useBudgetFundsQuery,
  useAllExpensesQuery,
  useBudgetApprovalHistoryQuery,
  useBudgetsQuery,
  useBudgetCategoriesQuery,
  useBudgetCategoryConcessionsQuery,
  useBudgetTargetsQuery,
  useEmployeesQuery,
  useExpensesQuery,
  useHrActions,
  useHrOverviewQuery,
  useHrReportingQuery,
  useSalariesQuery,
  useStockAgenciesQuery,
  useStockCategoriesQuery,
  useStockConcessionsQuery,
  useStockMovementsQuery,
  useStockQuery,
} from "../../api/hrHooks";
import { PageHeader } from "../../components/common/PageHeader";
import { OperationTimeline } from "../../components/common/OperationTimeline";
import { useClientPagination } from "../../components/common/ClientPagination";
import { ServerPagination } from "../../components/common/ServerPagination";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { HrOverviewDashboard, HrReportingDashboard } from "./HrAnalytics";
import {
  canAdministerStockCategories,
  defaultStockConcessionId,
} from "./stockCategoryAccess";
import { stockItemCreationPayload } from "./stockItemValidation";
import { EmployeePhotoField } from "./EmployeePhotoField";
import { ProviderProfileModal } from "./ProviderProfileModal";
import { UnifiedPersonnelTable } from "./UnifiedPersonnelTable";
import { PersonnelStatusBadge } from "./PersonnelStatusBadge";
import { apiRequest } from "../../services/apiClient";
import { ContributionsManager } from "./ContributionsManager";
import { InternalStockValuation } from "./InternalStockValuation";

const BudgetExpenseDisbursement = lazy(() =>
  import("./BudgetExpenseDisbursement").then((module) => ({
    default: module.BudgetExpenseDisbursement,
  })),
);
const EmployeeRecordModal = lazy(() =>
  import("./EmployeeRecordModal").then((module) => ({
    default: module.EmployeeRecordModal,
  })),
);
const LeavesAdministration = lazy(() =>
  import("./LeavesAdministration").then((module) => ({
    default: module.LeavesAdministration,
  })),
);
const BonusesAdministration = lazy(() =>
  import("./BonusesAdministration").then((module) => ({
    default: module.BonusesAdministration,
  })),
);
const RemunerationsAdministration = lazy(() =>
  import("./RemunerationsAdministration").then((module) => ({
    default: module.RemunerationsAdministration,
  })),
);
const FiscalAdministration = lazy(() => import("./FiscalAdministration"));

type Tab =
  | "overview"
  | "employees"
  | "leaves"
  | "bonuses"
  | "salaries"
  | "remunerations"
  | "stock"
  | "budgets"
  | "fiscal"
  | "reporting";
const input =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs";
const money = (v: number | undefined) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(v ?? 0);
const dateLabel = (v: string) =>
  formatDate(v);
const statusLabel: Record<string, string> = {
  active: "Approuvé",
  inactive: "Inactif",
  departed: "Sorti",
  draft: "Brouillon",
  submitted: "Soumis",
  approved: "Approuvée",
  rejected: "Rejeté",
  closed: "Clôturé",
  cancelled: "Annulé",
};
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const reportingRange = (preset: "month" | "quarter" | "year") => {
  const now = new Date(),
    year = now.getFullYear(),
    month = now.getMonth();
  if (preset === "month")
    return {
      from: ymd(new Date(year, month, 1)),
      to: ymd(new Date(year, month + 1, 0)),
    };
  if (preset === "quarter") {
    const start = Math.floor(month / 3) * 3;
    return {
      from: ymd(new Date(year, start, 1)),
      to: ymd(new Date(year, start + 3, 0)),
    };
  }
  return { from: `${year}-01-01`, to: `${year}-12-31` };
};

export const HrAdministrationPage: React.FC = () => {
  const { can, permissionScope } = useAuthStore(),
    toast = useUiStore((s) => s.addToast),
    actions = useHrActions();
  const tabs = useMemo(
    () =>
      [
        { id: "overview" as Tab, label: "Vue d’ensemble", show: true },
        {
          id: "employees" as Tab,
          label: "Personnel",
          show: can("hr.employees.view") || can("hr.providers.view"),
        },
        {
          id: "leaves" as Tab,
          label: "Congés & absences",
          show: can("hr.leave.view"),
        },
        { id: "bonuses" as Tab, label: "Primes", show: can("hr.bonus.view") },
        {
          id: "salaries" as Tab,
          label: "Configuration salariale",
          show: can("hr.salary.view"),
        },
        {
          id: "remunerations" as Tab,
          label: "Salaires et rémunérations",
          show: can("hr.remuneration.view") || can("hr.provider.remuneration.view"),
        },
        {
          id: "stock" as Tab,
          label: "Stocks internes",
          show: can("hr.stock.view"),
        },
        {
          id: "budgets" as Tab,
          label: "Budgets & Dépenses",
          show: can("hr.budget.view"),
        },
        {
          id: "fiscal" as Tab,
          label: "Fiscalité",
          show: can("fiscal.obligation.view"),
        },
        {
          id: "reporting" as Tab,
          label: "Reporting",
          show: can("hr.reporting.view"),
        },
      ].filter((x) => x.show),
    [can],
  );
  const initialReportRange = useMemo(() => reportingRange("year"), []),
    [tab, setTab] = useState<Tab>("overview"),
    [salarySection,setSalarySection]=useState<"contributions"|"parameters">("contributions"),
    [stockSection,setStockSection]=useState<"articles"|"valuation"|"acquisitions">("articles"),
    [budgetSection,setBudgetSection]=useState<"budgets"|"expenses"|"approvals">("budgets"),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [agencyId, setAgencyId] = useState(""),
    [page, setPage] = useState(1),
    [employeePageSize, setEmployeePageSize] = useState(10),
    [includeInactive, setIncludeInactive] = useState(false),
    [reportPreset, setReportPreset] = useState<"month" | "quarter" | "year">(
      "year",
    ),
    [reportFrom, setReportFrom] = useState(initialReportRange.from),
    [reportTo, setReportTo] = useState(initialReportRange.to);
  const [providerModal,setProviderModal]=useState(false),[selectedProviderId,setSelectedProviderId]=useState<string>(),[providerEditMode,setProviderEditMode]=useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee>(),
    [employeePhoto,setEmployeePhoto]=useState<File|null>(null),
    [removeEmployeePhoto,setRemoveEmployeePhoto]=useState(false),
    [selectedStock, setSelectedStock] = useState<StockItem>(),
    [selectedBudget, setSelectedBudget] = useState<Budget>(),
    [selectedExpense, setSelectedExpense] = useState<Expense>(),
    [editingCategory, setEditingCategory] = useState<StockCategory>(),
    [modal, setModal] = useState<
      | "employee-create"
      | "employee-record"
      | "salary"
      | "employee"
      | "item"
      | "item-edit"
      | "movement"
      | "categories"
      | "budget-categories"
      | "budget"
      | "budget-reject"
      | "budget-close"
      | "budget-history"
      | "budget-edit"
      | "budget-cancel"
      | "expense-view"
      | "expense-disbursement"
      | "expense-add"
      | "expense-edit"
      | "expense-cancel"
      | "expense-reject"
      | "fund-add"
      | "fund-history"
      | null
    >(null);
  const [assignmentAgencyIds, setAssignmentAgencyIds] = useState<string[]>([]);
  const assignmentCandidates = useQuery({
    queryKey: ["hr", "employee", selectedEmployee?.id, "agency-candidates"],
    queryFn: () => apiRequest<Array<{ id: string; name: string; assigned: boolean }>>(`/hr/employees/${selectedEmployee!.id}/agency-candidates`),
    enabled: modal === "employee" && Boolean(selectedEmployee) && can("hr.employees.manage"),
  });
  const reportFilters = useMemo(
      () => ({ from: reportFrom, to: reportTo }),
      [reportFrom, reportTo],
    ),
    overview = useHrOverviewQuery(tab === "overview"),
    employees = useEmployeesQuery(
      { search, status, agencyId, page, pageSize: employeePageSize },
      tab === "salaries" && can("hr.employees.view"),
    ),
    stock = useStockQuery(
      {
        search: tab === "stock" ? search : "",
        agencyId,
        includeInactive: includeInactive ? "true" : "",
      },
      tab === "stock" && can("hr.stock.view"),
    ),
    budgets = useBudgetsQuery(tab === "budgets" && can("hr.budget.view")),
    reporting = useHrReportingQuery(
      reportFilters,
      tab === "reporting" && can("hr.reporting.view"),
    ),
    agencies = useAgenciesQuery(),
    budgetTargets = useBudgetTargetsQuery(
      modal === "budget" && can("hr.budget.manage"),
    );
  const stockAgencies = useStockAgenciesQuery(
      modal === "item" && can("hr.stock.manage"),
    ),
    stockCategories = useStockCategoriesQuery(
      tab === "stock" && (can("hr.stock.view") || can("hr.stock.manage")),
    ),
    stockManagementScope = permissionScope("hr.stock.manage"),
    canManageCategories = canAdministerStockCategories(stockManagementScope),
    globalCategoryManagement = false,
    stockConcessions = useStockConcessionsQuery(
      modal === "categories" && canManageCategories,
    );
  const salaries = useSalariesQuery(
      selectedEmployee?.id,
      modal === "salary" && can("hr.salary.view"),
    ),
    movements = useStockMovementsQuery(
      selectedStock?.id,
      modal === "movement" && can("hr.stock.view"),
    ),
    expenses = useExpensesQuery(
      selectedBudget?.id,
      modal === "expense-view" && can("hr.expense.view"),
    ),
    funds = useBudgetFundsQuery(
      selectedBudget?.id,
      (modal === "fund-add" || modal === "fund-history") &&
        can("hr.budget.view"),
    ),
    budgetHistory = useBudgetApprovalHistoryQuery(selectedBudget?.id,modal === "budget-history" && can("hr.approval.history.view"));
  const stockPage = useClientPagination(stock.data ?? [], undefined, "article(s)");
  const budgetPage = useClientPagination(budgets.data ?? [], undefined, "budget(s)");
  const salaryPage = useClientPagination(salaries.data ?? [], undefined, "rémunération(s)");
  const movementPage = useClientPagination(movements.data ?? [], undefined, "mouvement(s)");
  const notify = (promise: Promise<unknown>, success: string) =>
    promise
      .then(() => {
        toast({
          type: "success",
          title: success,
          description: "Les données ont été actualisées.",
        });
        setModal(null);
      })
      .catch((e) =>
        toast({
          type: "error",
          title: "Action impossible",
          description: e instanceof Error ? e.message : "Erreur API",
        }),
      );
  const form = (e: React.FormEvent<HTMLFormElement>) =>
    Object.fromEntries(new FormData(e.currentTarget).entries());
  const createEmployee=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();try{const created=await actions.createEmployee.mutateAsync({...form(e),...(can("hr.employee.technician.manage")?{isWorkshopTechnician:new FormData(e.currentTarget).get("isWorkshopTechnician")==="on"}:{})});if(employeePhoto)await actions.uploadEmployeePhoto.mutateAsync({id:created.id,file:employeePhoto});toast({type:'success',title:'Employé créé',description:employeePhoto?'Le dossier et sa photographie ont été enregistrés.':'Le dossier a été enregistré sans photographie.'});setEmployeePhoto(null);setModal(null)}catch(error){toast({type:'error',title:'Création incomplète',description:error instanceof Error?error.message:'Erreur API'})}};
  const openEmployee=async(employeeId:string,edit=false)=>{try{const employee=await apiRequest<Employee>(`/hr/employees/${employeeId}`);setSelectedEmployee(employee);setAssignmentAgencyIds(employee.agency_ids??(employee.agency_id?[employee.agency_id]:[]));if(edit){setEmployeePhoto(null);setRemoveEmployeePhoto(false);setModal('employee')}else setModal('employee-record')}catch(error){toast({type:'error',title:'Dossier indisponible',description:error instanceof Error?error.message:'Erreur API'})}};
  const saveEmployeeAgencies=async()=>{if(!selectedEmployee)return;try{const response=await apiRequest<{agencyIds:string[]}>(`/hr/employees/${selectedEmployee.id}/agency-assignments`,{method:'PUT',body:JSON.stringify({agencyIds:assignmentAgencyIds})});setSelectedEmployee({...selectedEmployee,agency_ids:response.agencyIds});toast({type:'success',title:'Agences enregistrées',description:'Les listes SAV et Atelier seront actualisées.'})}catch(error){toast({type:'error',title:'Rattachement impossible',description:error instanceof Error?error.message:'Erreur API'})}};
  const updateEmployee=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();const b=form(e),data=new FormData(e.currentTarget);try{await actions.updateEmployee.mutateAsync({id:selectedEmployee!.id,body:{firstName:b.firstName,lastName:b.lastName,email:b.email,phone:b.phone,positionTitle:b.positionTitle,hireDate:b.hireDate,status:b.status,...(can('hr.employee.technician.manage')?{isWorkshopTechnician:data.get('isWorkshopTechnician')==='on'}:{})}});if(employeePhoto)await actions.uploadEmployeePhoto.mutateAsync({id:selectedEmployee!.id,file:employeePhoto});else if(removeEmployeePhoto)await actions.removeEmployeePhoto.mutateAsync(selectedEmployee!.id);toast({type:'success',title:'Dossier employé modifié',description:'Les données ont été actualisées.'});setEmployeePhoto(null);setRemoveEmployeePhoto(false);setModal(null)}catch(error){toast({type:'error',title:'Action impossible',description:error instanceof Error?error.message:'Erreur API'})}};
  const employeeRows = employees.data?.items ?? [],
    activeStockCategories =
      stockCategories.data?.filter((category) => category.is_active) ?? [],
    openCategoryAdministration = () => {
      setEditingCategory(undefined);
      setModal("categories");
    },
    categoryConcessionName =
      editingCategory?.concession_name ??
      stockConcessions.data?.[0]?.name ??
      "—",
    categoryConcessionUnavailable =
      !editingCategory &&
      (stockConcessions.isLoading ||
        stockConcessions.isError ||
        !stockConcessions.data?.length),
    budgetManagementScope = permissionScope("hr.budget.manage"),
    budgetCategoryManagementScope = permissionScope(
      "hr.budget.category.manage",
    ),
    canManageBudgetCategories =
      budgetCategoryManagementScope === "AGENCY";
  return (
    <div className="space-y-6">
      <PageHeader
        title="RH & Administration"
        subtitle="Personnel, salaires, stocks internes et pilotage budgétaire."
        breadcrumbs={[
          { label: "Accueil", href: "/dashboard" },
          { label: "RH & Administration" },
        ]}
      />
      <div className="flex gap-1 overflow-x-auto border-b">
        {tabs.map((x) => (
          <button
            key={x.id}
            className={`whitespace-nowrap px-4 py-2.5 text-xs font-bold ${tab === x.id ? "border-b-2 border-[#8f1722] text-[#8f1722]" : "text-slate-500"}`}
            onClick={() => {
              setTab(x.id);
              setSearch("");
              setAgencyId("");
            }}
          >
            {x.label}
          </button>
        ))}
      </div>
      {tab === "overview" && (
        <HrOverviewDashboard
          data={overview.data}
          loading={overview.isLoading}
          error={overview.error}
        />
      )}
      {tab === "leaves" && (
        <HrSectionBoundary>
          <LeavesAdministration agencies={agencies.data ?? []} />
        </HrSectionBoundary>
      )}
      {tab === "bonuses" && (
        <HrSectionBoundary>
          <BonusesAdministration agencies={agencies.data ?? []} />
        </HrSectionBoundary>
      )}
      {tab === "remunerations" && (
        <HrSectionBoundary>
          <RemunerationsAdministration />
        </HrSectionBoundary>
      )}
      {tab === "employees"&&<UnifiedPersonnelTable agencies={agencies.data??[]} onEmployee={(id,edit)=>void openEmployee(id,edit)} onProvider={(id,edit)=>{setSelectedProviderId(id);setProviderEditMode(edit);setProviderModal(true)}} onCreateEmployee={()=>{setEmployeePhoto(null);setRemoveEmployeePhoto(false);setModal('employee-create')}} onCreateProvider={()=>{setSelectedProviderId(undefined);setProviderEditMode(false);setProviderModal(true)}}/>}
      {tab === "salaries" && (
        <>
          <Tabs accent="lca" tabs={[{id:"contributions",label:"Cotisations"},{id:"parameters",label:"Paramètres salariaux"}]} activeTab={salarySection} onChange={id=>setSalarySection(id as typeof salarySection)}/>
          {salarySection==="contributions"&&<ContributionsManager/>}
          {salarySection==="parameters"&&<>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Filters
              search={search}
              setSearch={(value) => {
                setPage(1);
                setSearch(value);
              }}
              status={status}
              setStatus={(value) => {
                setPage(1);
                setStatus(value);
              }}
              agencyId={agencyId}
              setAgencyId={(value) => {
                setPage(1);
                setAgencyId(value);
              }}
              agencies={agencies.data ?? []}
            />
          </div>
          <Card padding="none">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-4">Employé</th>
                    <th className="p-4">Matricule</th>
                    <th className="p-4">Fonction</th>
                    <th className="p-4">Agence</th>
                    <th className="p-4">Compte ERP</th>
                    <th className="p-4">Statut</th>
                    {tab === "salaries" && (
                      <th className="p-4 text-right">Salaire actuel</th>
                    )}
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {employeeRows.map((x) => (
                    <tr key={x.id} className="border-b last:border-0">
                      <td className="p-4">
                        <div className="font-bold">
                          {x.first_name} {x.last_name}
                        </div>
                        <div className="text-slate-500">
                          {x.email ?? "Sans e-mail RH"}
                        </div>
                      </td>
                      <td className="p-4 font-mono">{x.employee_number}</td>
                      <td className="p-4">{x.position_title ?? "—"}</td>
                      <td className="p-4">
                        {x.agency_name ?? "Structure centrale"}
                      </td>
                      <td className="p-4">
                        <Badge
                          variant={
                            x.user_id
                              ? x.account_active
                                ? "success"
                                : "warning"
                              : "default"
                          }
                        >
                          {x.user_id
                            ? x.account_active
                              ? "Lié"
                              : "Lié · inactif"
                            : "Non lié"}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <PersonnelStatusBadge status={x.employment_status} />
                      </td>
                      {tab === "salaries" && (
                        <td className="p-4 text-right font-semibold">
                          {x.current_salary == null
                            ? "—"
                            : money(x.current_salary)}
                        </td>
                      )}
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedEmployee(x);
                              setModal("employee-record");
                            }}
                          >
                            Fiche
                          </Button>
                          {tab === "salaries" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedEmployee(x);
                                setModal("salary");
                              }}
                            >
                              {can("hr.salary.manage")
                                ? "Historique / Ajouter"
                                : "Historique"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {employees.isLoading && <Empty text="Chargement du personnel…" />}
              {!employees.isLoading && !employeeRows.length && (
                <Empty text="Aucun employé ne correspond aux critères." />
              )}
            </div>
            <ServerPagination page={page} pageSize={employeePageSize} total={employees.data?.total??0} loading={employees.isFetching} label="employé(s)" onPageChange={setPage} onPageSizeChange={size=>{setEmployeePageSize(size);setPage(1)}} />
          </Card>
          </>}
        </>
      )}
      {tab === "stock" && (
        <>
          <Tabs accent="lca" tabs={[{id:"articles",label:"Articles et stocks"},...(can("hr.stock.acquisition.view")?[{id:"valuation",label:"Valorisation patrimoniale"},{id:"acquisitions",label:"Acquisitions historiques"}]:[])]} activeTab={stockSection} onChange={id=>setStockSection(id as typeof stockSection)}/>
          {stockSection!=="articles"&&can("hr.stock.acquisition.view")&&<InternalStockValuation section={stockSection}/>}
          {stockSection==="articles"&&<>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Filters
              search={search}
              setSearch={setSearch}
              agencyId={agencyId}
              setAgencyId={setAgencyId}
              agencies={agencies.data ?? []}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={includeInactive ? "primary" : "outline"}
                onClick={() => setIncludeInactive((v) => !v)}
              >
                {includeInactive ? "Masquer les inactifs" : "Voir les inactifs"}
              </Button>
              {canManageCategories && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={openCategoryAdministration}
                >
                  Catégories
                </Button>
              )}
              {can("hr.stock.manage") && (
                <Button
                  size="sm"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={() => setModal("item")}
                >
                  Nouvel article
                </Button>
              )}
            </div>
          </div>
          {stockCategories.isError && (
            <p className="rounded-md bg-red-50 p-3 text-xs text-red-700">
              Chargement des catégories impossible :{" "}
              {stockCategories.error.message}
            </p>
          )}
          {stockCategories.isSuccess && !activeStockCategories.length && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span>
                {canManageCategories
                  ? "Aucune catégorie active. Créez d’abord une catégorie, puis ajoutez vos articles."
                  : "Aucune catégorie n’est disponible. Une catégorie doit d’abord être créée par un utilisateur disposant des droits de gestion du référentiel."}
              </span>
              {canManageCategories && (
                <Button size="sm" onClick={openCategoryAdministration}>
                  Créer une catégorie
                </Button>
              )}
            </div>
          )}
          <Card padding="none">
            <TableEmpty loading={stock.isLoading} empty={!stock.data?.length}>
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-4">Article</th>
                    <th className="p-4">Catégorie</th>
                    <th className="p-4">Agence</th>
                    <th className="p-4 text-right">Stock</th>
                    <th className="p-4 text-right">Seuil minimum</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {stockPage.visible.map((x) => (
                    <tr key={x.id} className="border-b last:border-0">
                      <td className="p-4">
                        <div className="flex items-center gap-2 font-bold">
                          {x.designation}
                          {!x.is_active && (
                            <Badge variant="default">Inactif</Badge>
                          )}
                        </div>
                        <div className="font-mono text-slate-500">
                          {x.reference ?? "Sans référence"}
                        </div>
                      </td>
                      <td className="p-4">{x.category ?? "—"}</td>
                      <td className="p-4">{x.agency_name}</td>
                      <td className="p-4 text-right">
                        <Badge
                          variant={x.below_minimum ? "warning" : "success"}
                        >
                          {x.current_quantity} {x.unit}
                        </Badge>
                      </td>
                      <td className="p-4 text-right">{x.minimum_quantity}</td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedStock(x);
                              setModal("movement");
                            }}
                          >
                            Historique
                          </Button>
                          {x.is_active &&
                            (can("hr.stock.entry") || can("hr.stock.exit")) && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setSelectedStock(x);
                                  setModal("movement");
                                }}
                              >
                                Mouvement
                              </Button>
                            )}
                          {x.is_active && can("hr.stock.manage") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedStock(x);
                                setModal("item-edit");
                              }}
                            >
                              Modifier
                            </Button>
                          )}
                          {can("hr.stock.manage") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void notify(
                                  actions.stockItemStatus.mutateAsync({
                                    id: x.id,
                                    isActive: !x.is_active,
                                  }),
                                  x.is_active
                                    ? "Article désactivé"
                                    : "Article réactivé",
                                )
                              }
                            >
                              {x.is_active ? "Désactiver" : "Réactiver"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableEmpty>
            {stockPage.controls}
          </Card>
          </>}
        </>
      )}
      {tab === "budgets" && (
        <>
          <Tabs accent="lca" tabs={[{id:"budgets",label:"Budgets"},...(can("hr.expense.view")?[{id:"expenses",label:"Dépenses"},{id:"approvals",label:"Approbations"}]:[])]} activeTab={budgetSection} onChange={id=>setBudgetSection(id as typeof budgetSection)}/>
          {budgetSection==="budgets"&&<>
          <div className="flex justify-end gap-2">
            {canManageBudgetCategories && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setModal("budget-categories")}
              >
                Catégories budgétaires
              </Button>
            )}
            {can("hr.budget.manage") && (
              <Button
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setModal("budget")}
              >
                Nouveau budget
              </Button>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {budgetPage.visible.map((x) => {
              const canAdd =
                can("hr.expense.create") &&
                x.can_create_expense &&
                x.status === "active" &&
                x.remaining > 0;
              return (
                <Card key={x.id}>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold">{x.label}</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {x.agency_name ?? x.concession_name} ·{" "}
                        {dateLabel(x.start_date)} au {dateLabel(x.end_date)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Catégorie · {x.category_current_name ?? "Aucune"}
                        {x.category_is_active === false ? " (inactif)" : ""}
                      </p>
                    </div>
                    <Badge
                      variant={x.status === "active" ? "success" : "default"}
                    >
                      {statusLabel[x.status] ?? "Statut non reconnu"}
                    </Badge>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
                    <Metric label="Initial" value={money(x.initial_amount)} />
                    <Metric
                      label="Fonds ajoutés"
                      value={money(x.additional_funds)}
                    />
                    <Metric
                      label="Dotation totale"
                      value={money(x.total_allocated)}
                    />
                    <Metric label="Dépensé" value={money(x.spent)} />
                    <Metric
                      label="Disponible"
                      value={money(x.remaining)}
                      strong
                    />
                  </div>
                  <div className="mt-4 flex flex-wrap justify-end gap-2">
                    {can("hr.approval.history.view") && <Button size="sm" variant="outline" onClick={()=>{setSelectedBudget(x);setModal("budget-history")}}>Historique des décisions</Button>}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedBudget(x);
                        setModal("fund-history");
                      }}
                    >
                      Historique des fonds
                    </Button>
                    {can("hr.budget.fund.request") && x.can_add_funds && (
                      <Button
                        size="sm"
                        variant="outline"
                        icon={<Plus className="h-4 w-4" />}
                        onClick={() => {
                          setSelectedBudget(x);
                          setModal("fund-add");
                        }}
                      >
                        Demander une rallonge
                      </Button>
                    )}
                    {can("hr.expense.view") && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedBudget(x);
                          setModal("expense-view");
                        }}
                      >
                        Voir les dépenses
                      </Button>
                    )}
                    {canAdd && (
                      <Button
                        size="sm"
                        icon={<Plus className="h-4 w-4" />}
                        onClick={() => {
                          setSelectedBudget(x);
                          setModal("expense-add");
                        }}
                      >
                        Ajouter une dépense
                      </Button>
                    )}
                  </div>
                  {can("hr.expense.create") &&
                    x.can_create_expense &&
                    !canAdd && (
                      <p className="mt-2 text-right text-[11px] text-slate-500">
                        {x.status !== "active"
                          ? "Budget non actif : ajout indisponible."
                          : "Budget entièrement consommé : aucune dépense positive possible."}
                      </p>
                    )}
                </Card>
              );
            })}
          </div>
          {budgetPage.controls}
          {budgets.isError && (
            <Card className="border-red-200 bg-red-50 text-xs text-red-700">
              Erreur de chargement : {budgets.error.message}
            </Card>
          )}
          {!budgets.isLoading && !budgets.isError && !budgets.data?.length && (
            <Card>
              <Empty text="Aucun budget dans votre périmètre." />
            </Card>
          )}
          </>}
          {budgetSection!=="budgets"&&can("hr.expense.view") && <ExpensesWorkspace key={budgetSection} approvalOnly={budgetSection==="approvals"} budgets={budgets.data??[]} can={can} notify={notify} onOpen={(expense)=>{setSelectedExpense(expense);setSelectedBudget(budgets.data?.find(b=>b.id===expense.budget_id));setModal("expense-disbursement")}} onCancel={(expense)=>{setSelectedExpense(expense);setSelectedBudget(budgets.data?.find(b=>b.id===expense.budget_id));setModal("expense-cancel")}} />}
        </>
      )}
      {tab === "fiscal" && (
        <Suspense fallback={<Card>Chargement de la fiscalité…</Card>}>
          <FiscalAdministration />
        </Suspense>
      )}
      {tab === "reporting" && (
        <>
          <Card className="flex flex-wrap items-end gap-3">
            <div className="flex rounded-md bg-slate-100 p-0.5">
              {(["month", "quarter", "year"] as const).map((p) => (
                <button
                  key={p}
                  className={`rounded px-3 py-1.5 text-xs ${reportPreset === p ? "bg-white font-bold shadow-sm" : "text-slate-600"}`}
                  onClick={() => {
                    setReportPreset(p);
                    const range = reportingRange(p);
                    setReportFrom(range.from);
                    setReportTo(range.to);
                  }}
                >
                  {p === "month"
                    ? "Ce mois"
                    : p === "quarter"
                      ? "Ce trimestre"
                      : "Cette année"}
                </button>
              ))}
            </div>
            <label className="text-xs">
              Du
              <FrenchNativeDateField
                className={input}
                value={reportFrom}
                onChange={(e) => setReportFrom(e.target.value)}
              />
            </label>
            <label className="text-xs">
              Au
              <FrenchNativeDateField
                className={input}
                value={reportTo}
                onChange={(e) => setReportTo(e.target.value)}
              />
            </label>
            <p className="text-xs text-slate-500">
              Les flux sont filtrés par période ; les effectifs, salaires et
              stocks décrivent l’état actuel.
            </p>
          </Card>
          <HrReportingDashboard
            data={reporting.data}
            loading={reporting.isLoading}
            error={reporting.error}
          />
        </>
      )}

      <Modal
        isOpen={modal === "employee-create"}
        onClose={() => setModal(null)}
        title="Créer un dossier employé"
      >
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={e=>void createEmployee(e)}
        >
          <label className="text-xs">
            Prénom *<input name="firstName" required className={input} />
          </label>
          <label className="text-xs">
            Nom *<input name="lastName" required className={input} />
          </label>
          <label className="text-xs">
            E-mail
            <input name="email" type="email" className={input} />
          </label>
          <label className="text-xs">
            Téléphone
            <input name="phone" className={input} />
          </label>
          <label className="text-xs">
            Fonction
            <input name="positionTitle" className={input} />
          </label>
          <label className="text-xs">
            Date d’embauche *
            <FrenchNativeDateField name="hireDate" required className={input} />
          </label>
          <label className="text-xs">
            Agence *
            <select name="agencyId" required className={input}>
              <option value="">Sélectionner</option>
              {agencies.data
                ?.filter((a) => a.isActive)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
          {can("hr.employee.technician.manage")&&<label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-xs sm:col-span-2"><input name="isWorkshopTechnician" type="checkbox"/><span>Cet employé est un technicien</span></label>}
          <EmployeePhotoField file={employeePhoto} onChange={file=>{setEmployeePhoto(file);if(file)setRemoveEmployeePhoto(false)}}/>
          <div className="sm:col-span-2">
            <p className="mb-3 text-xs text-slate-500">
              Aucun compte ERP ni mot de passe n’est créé. La liaison reste une
              action séparée.
            </p>
            <Submit />
          </div>
        </form>
      </Modal>
      <Modal
        isOpen={modal === "employee"}
        onClose={() => setModal(null)}
        title="Modifier le dossier employé"
      >
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={e=>void updateEmployee(e)}
        >
          <label className="text-xs">
            Prénom *
            <input
              name="firstName"
              required
              className={input}
              defaultValue={selectedEmployee?.first_name}
            />
          </label>
          <label className="text-xs">
            Nom *
            <input
              name="lastName"
              required
              className={input}
              defaultValue={selectedEmployee?.last_name}
            />
          </label>
          <label className="text-xs">
            E-mail
            <input
              name="email"
              type="email"
              className={input}
              defaultValue={selectedEmployee?.email ?? ""}
            />
          </label>
          <label className="text-xs">
            Téléphone
            <input
              name="phone"
              className={input}
              defaultValue={selectedEmployee?.phone ?? ""}
            />
          </label>
          <p className="text-xs">Matricule : {selectedEmployee?.employee_number}</p>
          <label className="text-xs">
            Fonction
            <input
              name="positionTitle"
              className={input}
              defaultValue={selectedEmployee?.position_title ?? ""}
            />
          </label>
          <label className="text-xs">
            Date d’embauche *
            <FrenchNativeDateField
              name="hireDate"
              required
              className={input}
              defaultValue={selectedEmployee?.hire_date?.slice(0, 10)}
            />
          </label>
          <label className="text-xs">
            Statut
            <select
              name="status"
              className={input}
              defaultValue={selectedEmployee?.employment_status}
            >
              <option value="active">Actif</option>
              <option value="inactive">Inactif</option>
              <option value="departed">Sorti</option>
            </select>
          </label>
          {can("hr.employee.technician.manage")&&<label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-xs sm:col-span-2"><input name="isWorkshopTechnician" type="checkbox" defaultChecked={Boolean(selectedEmployee?.is_workshop_technician)}/><span><b>Cet employé est un technicien</b><br/><span className="text-slate-500">Le rend éligible aux nouvelles affectations Atelier dans son agence, sans créer de compte ERP.</span></span></label>}
          {can("hr.employees.manage")&&<fieldset className="rounded-md border border-slate-200 p-3 text-xs sm:col-span-2"><legend className="px-1 font-semibold">Agences d’intervention</legend><p className="mb-2 text-slate-500">Les rattachements SAV et Atelier sont enregistrés séparément du dossier personnel. L’agence principale reste obligatoire.</p><div className="grid gap-2 sm:grid-cols-2">{assignmentCandidates.data?.map(agency=><label key={agency.id} className="flex items-center gap-2"><input type="checkbox" checked={assignmentAgencyIds.includes(agency.id)} disabled={agency.id===selectedEmployee?.agency_id} onChange={event=>setAssignmentAgencyIds(current=>event.target.checked?[...new Set([...current,agency.id])]:current.filter(id=>id!==agency.id))}/>{agency.name}{agency.id===selectedEmployee?.agency_id?' (principale)':''}</label>)}</div>{assignmentCandidates.isError&&<p className="mt-2 text-red-700">Chargement des agences autorisées impossible.</p>}<Button type="button" size="xs" className="mt-3" disabled={!assignmentCandidates.data?.length} onClick={()=>void saveEmployeeAgencies()}>Enregistrer les agences</Button></fieldset>}
          {selectedEmployee?.user_id?<p className="rounded-md bg-slate-50 p-3 text-xs text-slate-500 sm:col-span-2">La photographie de cet employé est gérée depuis son profil utilisateur.</p>:<EmployeePhotoField file={employeePhoto} onChange={file=>{setEmployeePhoto(file);if(file)setRemoveEmployeePhoto(false)}} hasCurrent={Boolean(selectedEmployee?.avatar_path)&&!removeEmployeePhoto} onRemoveCurrent={()=>setRemoveEmployeePhoto(true)}/>}
          <div className="sm:col-span-2">
            <Submit />
          </div>
        </form>
      </Modal>
      <HrSectionBoundary active={modal === "employee-record"}>
        <EmployeeRecordModal
          employee={selectedEmployee ?? null}
          onClose={() => setModal(null)}
        />
      </HrSectionBoundary>
      <Modal
        isOpen={modal === "salary"}
        onClose={() => setModal(null)}
        title={`Salaires · ${selectedEmployee?.first_name ?? ""} ${selectedEmployee?.last_name ?? ""}`}
      >
        <div className="space-y-4">
          {can("hr.salary.manage") && (
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault();
                const b = form(e);
                void notify(
                  actions.salary.mutateAsync({
                    employeeId: selectedEmployee!.id,
                    amount: String(b.amount),
                    effectiveDate: String(b.effectiveDate),
                  }),
                  "Salaire ajouté",
                );
              }}
            >
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                className={input}
                placeholder="Saisir le salaire"
              />
              <FrenchNativeDateField
                name="effectiveDate"
                required
                className={input}
              />
              <Button type="submit">Ajouter</Button>
            </form>
          )}
          <div className="divide-y rounded-md border">
            {salaryPage.visible.map((x) => (
              <div key={x.id} className="flex justify-between p-3 text-xs">
                <span>
                  {dateLabel(x.effective_date)}
                  <small className="ml-2 text-slate-400">
                    par {x.author_name ?? "système"}
                  </small>
                </span>
                <strong>{money(x.amount)}</strong>
              </div>
            ))}
            {!salaries.data?.length && (
              <Empty text="Aucun historique salarial." />
            )}
          </div>
          {salaryPage.controls}
        </div>
      </Modal>
      <Modal
        isOpen={modal === "item"}
        onClose={() => setModal(null)}
        title="Créer un article interne"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              void notify(
                actions.stockItem.mutateAsync(
                  stockItemCreationPayload(
                    new FormData(e.currentTarget).entries(),
                  ),
                ),
                "Article créé",
              );
            } catch (error) {
              toast({
                type: "error",
                title: "Unité de mesure invalide",
                description:
                  error instanceof Error ? error.message : "Valeur invalide",
              });
            }
          }}
        >
          <label className="block text-xs">
            Désignation
            <input name="designation" required className={input} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs">
              Référence
              <input name="reference" className={input} />
            </label>
            <label className="text-xs">
              Catégorie
              <select
                name="categoryId"
                required
                className={input}
                disabled={stockCategories.isLoading || stockCategories.isError}
              >
                <option value="">Sélectionner</option>
                {activeStockCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Unité de mesure
              <input
                name="unit"
                required
                maxLength={40}
                className={input}
                placeholder="Ex. : pièce, rame, carton"
              />
            </label>
            <label className="text-xs">
              Seuil minimum
              <input
                name="minimumQuantity"
                type="number"
                min="0"
                step="0.001"
                placeholder="Saisir le seuil minimum"
                className={input}
              />
            </label>
          </div>
          <p className="text-xs text-slate-500">
            Une alerte est déclenchée lorsque le stock atteint ou passe sous ce
            seuil.
          </p>
          <label className="block text-xs">
            Agence
            <select
              name="agencyId"
              required
              className={input}
              disabled={stockAgencies.isLoading || stockAgencies.isError}
            >
              <option value="">Sélectionner</option>
              {stockAgencies.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          {stockAgencies.isLoading && (
            <p className="text-xs text-slate-500">
              Chargement des agences autorisées…
            </p>
          )}
          {stockAgencies.isError && (
            <p className="text-xs text-red-700">
              Chargement des agences impossible : {stockAgencies.error.message}
            </p>
          )}
          {stockAgencies.isSuccess && !stockAgencies.data.length && (
            <p className="text-xs text-amber-700">Aucune agence autorisée.</p>
          )}
          {stockCategories.isLoading && (
            <p className="text-xs text-slate-500">Chargement des catégories…</p>
          )}
          {stockCategories.isError && (
            <p className="text-xs text-red-700">
              Chargement des catégories impossible :{" "}
              {stockCategories.error.message}
            </p>
          )}
          {stockCategories.isSuccess && !activeStockCategories.length && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-50 p-3 text-xs text-amber-800">
              <span>
                {canManageCategories
                  ? "Aucune catégorie active disponible. Créez une catégorie avant de créer cet article."
                  : "Aucune catégorie n’est disponible. Une catégorie doit d’abord être créée par un utilisateur disposant des droits de gestion du référentiel."}
              </span>
              {canManageCategories && (
                <Button
                  type="button"
                  size="sm"
                  onClick={openCategoryAdministration}
                >
                  Créer une catégorie
                </Button>
              )}
            </div>
          )}
          <Submit />
        </form>
      </Modal>
      <Modal
        isOpen={modal === "item-edit"}
        onClose={() => setModal(null)}
        title={`Modifier · ${selectedStock?.designation ?? ""}`}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const b = form(e);
            void notify(
              actions.stockItemMinimum.mutateAsync({
                id: selectedStock!.id,
                minimumQuantity: String(b.minimumQuantity),
              }),
              "Seuil minimum modifié",
            );
          }}
        >
          <div className="rounded-md bg-slate-50 p-3 text-xs">
            <span className="text-slate-500">Stock courant</span>
            <strong className="ml-2">
              {selectedStock?.current_quantity} {selectedStock?.unit}
            </strong>
          </div>
          <label className="block text-xs">
            Seuil minimum
            <input
              name="minimumQuantity"
              type="number"
              min="0"
              max="99999999999.999"
              step="0.001"
              required
              className={input}
              defaultValue={selectedStock?.minimum_quantity}
            />
          </label>
          <p className="text-xs text-slate-500">
            Une alerte est déclenchée lorsque le stock atteint ou passe sous ce
            seuil. Le stock courant reste modifiable uniquement par une entrée
            ou une sortie.
          </p>
          <Submit />
        </form>
      </Modal>
      <Modal
        isOpen={modal === "categories"}
        onClose={() => {
          setEditingCategory(undefined);
          setModal(null);
        }}
        title="Catégories d’articles internes"
      >
        <div className="space-y-4">
          {stockCategories.isLoading && (
            <Empty text="Chargement des catégories…" />
          )}
          {stockCategories.isError && (
            <p className="text-xs text-red-700">
              Chargement impossible : {stockCategories.error.message}
            </p>
          )}
          <div className="divide-y rounded-md border">
            {stockCategories.data?.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 p-3 text-xs"
              >
                <span>
                  <strong>{c.name}</strong>
                  <small className="ml-2 font-mono text-slate-500">
                    {c.code}
                  </small>
                  <small className="ml-2 text-slate-500">
                    {c.concession_name}
                  </small>
                  {!c.is_active && <Badge variant="default">Inactive</Badge>}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setEditingCategory(c)}
                  >
                    Modifier
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      void notify(
                        actions.stockCategory.mutateAsync({
                          id: c.id,
                          name: c.name,
                          code: c.code,
                          isActive: !c.is_active,
                        }),
                        c.is_active
                          ? "Catégorie désactivée"
                          : "Catégorie réactivée",
                      )
                    }
                  >
                    {c.is_active ? "Désactiver" : "Réactiver"}
                  </Button>
                </div>
              </div>
            ))}
            {stockCategories.isSuccess && !stockCategories.data.length && (
              <Empty text="Aucune catégorie dans votre périmètre." />
            )}
          </div>
          <div>
            <h3 className="mb-3 text-sm font-bold">
              {editingCategory
                ? "Modifier la catégorie"
                : "Créer une catégorie"}
            </h3>
            <form
              key={editingCategory?.id ?? "new"}
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                const b = form(e),
                  concessionId =
                    !editingCategory && globalCategoryManagement
                      ? String(b.concessionId || "")
                      : undefined;
                if (
                  !editingCategory &&
                  globalCategoryManagement &&
                  !concessionId
                )
                  return;
                void notify(
                  actions.stockCategory.mutateAsync({
                    id: editingCategory?.id,
                    name: String(b.name),
                    code: String(b.code),
                    concessionId,
                    isActive: editingCategory?.is_active ?? true,
                  }),
                  editingCategory ? "Catégorie modifiée" : "Catégorie créée",
                );
              }}
            >
              <label className="text-xs">
                Nom
                <input
                  name="name"
                  required
                  className={input}
                  defaultValue={editingCategory?.name ?? ""}
                />
              </label>
              <label className="text-xs">
                Code
                <input
                  name="code"
                  required
                  className={input}
                  defaultValue={editingCategory?.code ?? ""}
                  placeholder="FOURNITURES_BUREAU"
                />
              </label>
              <small className="-mt-2 text-slate-500 sm:col-span-2">
                Majuscules, chiffres et tirets bas uniquement. Les espaces et
                tirets sont normalisés.
              </small>
              {editingCategory ? (
                <div className="rounded-md bg-slate-50 px-3 py-2 text-xs sm:col-span-2">
                  <span className="text-slate-500">Concession</span>
                  <strong className="ml-2">{categoryConcessionName}</strong>
                </div>
              ) : globalCategoryManagement ? (
                <label className="text-xs sm:col-span-2">
                  Concession *
                  <select
                    name="concessionId"
                    required
                    className={input}
                    defaultValue={defaultStockConcessionId(
                      stockConcessions.data ?? [],
                    )}
                    disabled={
                      stockConcessions.isLoading ||
                      stockConcessions.isError ||
                      !stockConcessions.data?.length
                    }
                  >
                    <option value="">Sélectionner une concession</option>
                    {stockConcessions.data?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="rounded-md bg-slate-50 px-3 py-2 text-xs sm:col-span-2">
                  <span className="text-slate-500">Concession</span>
                  <strong className="ml-2">{categoryConcessionName}</strong>
                </div>
              )}
              {stockConcessions.isLoading && (
                <p className="text-xs text-slate-500 sm:col-span-2">
                  Chargement des concessions…
                </p>
              )}
              {stockConcessions.isError && (
                <p className="text-xs text-red-700 sm:col-span-2">
                  Chargement des concessions impossible :{" "}
                  {stockConcessions.error.message}
                </p>
              )}
              {stockConcessions.isSuccess && !stockConcessions.data.length && (
                <p className="text-xs text-amber-700 sm:col-span-2">
                  Aucune concession disponible.
                </p>
              )}
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={categoryConcessionUnavailable}>
                  {editingCategory ? "Enregistrer" : "Créer"}
                </Button>
                {editingCategory && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditingCategory(undefined)}
                  >
                    Annuler
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={modal === "movement"}
        onClose={() => setModal(null)}
        title={`Mouvements · ${selectedStock?.designation ?? ""}`}
      >
        <div className="space-y-4">
          {selectedStock && !selectedStock.is_active && (
            <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">
              Article inactif : historique consultable, nouveaux mouvements
              interdits.
            </p>
          )}
          {selectedStock?.is_active &&
            (can("hr.stock.entry") || can("hr.stock.exit")) && (
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const b = form(e);
                  void notify(
                    actions.stockMovement.mutateAsync({
                      itemId: selectedStock!.id,
                      body: b,
                    }),
                    "Mouvement enregistré",
                  );
                }}
              >
                <select name="type" className={input}>
                  {can("hr.stock.entry") && (
                    <option value="entry">Entrée</option>
                  )}
                  {can("hr.stock.exit") && <option value="exit">Sortie</option>}
                </select>
                <input
                  name="quantity"
                  type="number"
                  min="0.001"
                  step="0.001"
                  required
                  className={input}
                  placeholder="Saisir la quantité"
                />
                <input name="unitAcquisitionCost" type="number" min="0.01" step="0.01" className={input} placeholder="Prix unitaire d’acquisition (entrée)" />
                <input name="reason" className={input} placeholder="Motif" />
                <input
                  name="reference"
                  className={input}
                  placeholder="Référence"
                />
                <input name="supportingDocumentReference" className={input} placeholder="Référence justificatif ou facture" />
                <Button type="submit">Enregistrer</Button>
              </form>
            )}
          <div className="divide-y rounded-md border">
            {movementPage.visible.map((x) => (
              <div key={x.id} className="flex justify-between p-3 text-xs">
                <span>
                  <Badge
                    variant={
                      x.movement_type === "entry" ? "success" : "warning"
                    }
                  >
                    {x.movement_type === "entry" ? "Entrée" : "Sortie"}
                  </Badge>{" "}
                  <span className="ml-2">
                    {x.reason ?? x.reference ?? "Sans motif"}
                  </span>
                </span>
                <strong>
                  {x.movement_type === "entry" ? "+" : "−"}
                  {x.quantity} · solde {x.quantity_after}
                  {x.total_acquisition_cost != null && <> · coût {money(x.total_acquisition_cost)} FCFA</>}
                </strong>
              </div>
            ))}
            {!movements.data?.length && <Empty text="Aucun mouvement." />}
          </div>
          {movementPage.controls}
        </div>
      </Modal>
      <Modal
        isOpen={modal === "budget-categories"}
        onClose={() => setModal(null)}
        title="Catégories budgétaires"
      >
        <BudgetCategoryAdministration
          enabled={modal === "budget-categories"}
          global={false}
          notify={notify}
          actions={actions}
        />
      </Modal>
      <Modal
        isOpen={modal === "budget"}
        onClose={() => setModal(null)}
        title="Créer un budget"
      >
        <BudgetCreationForm
          enabled={modal === "budget"}
          targets={budgetTargets.data}
          loading={budgetTargets.isLoading}
          error={budgetTargets.error}
          canManageCategories={canManageBudgetCategories}
          openCategories={() => setModal("budget-categories")}
          notify={notify}
          actions={actions}
        />
      </Modal>
      <Modal
        isOpen={modal === "expense-add"}
        onClose={() => setModal(null)}
        title={`Ajouter une dépense · ${selectedBudget?.label ?? ""}`}
      >
        {selectedBudget && (
          <ExpenseCreationForm
            key={selectedBudget.id}
            enabled={modal === "expense-add"}
            budget={selectedBudget}
            notify={notify}
            actions={actions}
          />
        )}
      </Modal>
      <Modal
        isOpen={modal === "expense-view"}
        onClose={() => setModal(null)}
        title={`Dépenses · ${selectedBudget?.label ?? ""}`}
      >
        <div className="divide-y rounded-md border">
          {expenses.isLoading && <Empty text="Chargement des dépenses…" />}
          {expenses.isError && (
            <p className="m-3 rounded-md bg-red-50 p-3 text-xs text-red-700">
              Chargement impossible : {expenses.error.message}
            </p>
          )}
          {expenses.data?.map((x) => {
            const mayDisburse =
              can("hr.expense.disburse") &&
              can("treasury.disbursement.create") &&
              x.can_disburse &&
              x.remaining_to_disburse > 0;
            return (
              <div
                key={x.id}
                className="flex items-center justify-between gap-3 p-3 text-xs"
              >
                <span>
                  {dateLabel(x.expense_date)} · {x.label} ·{" "}
                  {x.category_current_name ?? "Sans catégorie"}
                  {x.category_is_active === false ? " (inactif)" : ""}
                  <br />
                  <small className="text-slate-500">
                    Dépense {money(x.amount)} · décaissé{" "}
                    {money(x.disbursed_amount)} · reste{" "}
                    {money(x.remaining_to_disburse)} ·{" "}
                    {x.financial_status === "DISBURSED"
                      ? "entièrement décaissée"
                      : x.financial_status === "PARTIALLY_DISBURSED"
                        ? "partiellement décaissée"
                        : "non décaissée"}
                  </small>
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <strong>{money(x.amount)}</strong>
                  {(x.approval_status === "draft" || x.approval_status === "rejected") && can("hr.expense.manage") && <Button size="xs" variant="outline" onClick={()=>{setSelectedExpense(x);setModal("expense-edit")}}>Modifier</Button>}
                  {x.approval_status !== "cancelled" && can("hr.expense.cancel") && <Button size="xs" variant="outline" onClick={()=>{setSelectedExpense(x);setModal("expense-cancel")}}>Annuler</Button>}
                  <Button
                    size="xs"
                    variant={mayDisburse ? "primary" : "outline"}
                    onClick={() => {
                      setSelectedExpense(x);
                      setModal("expense-disbursement");
                    }}
                  >
                    {mayDisburse ? "Décaisser / Historique" : "Historique"}
                  </Button>
                </div>
              </div>
            );
          })}
          {expenses.isSuccess && !expenses.data.length && (
            <Empty text="Aucune dépense." />
          )}
        </div>
      </Modal>
      <Modal isOpen={modal === "expense-edit"} onClose={()=>setModal("expense-view")} title="Modifier la dépense">
        {selectedBudget && selectedExpense && <ExpenseEditForm budget={selectedBudget} expense={selectedExpense} notify={notify} actions={actions}/>}
      </Modal>
      <Modal isOpen={modal === "expense-cancel"} onClose={()=>setModal("expense-view")} title="Annuler la dépense">
        {selectedExpense && <ExpenseCancellationForm expense={selectedExpense} budgetLabel={selectedBudget?.label??selectedExpense.budget_label??"Budget non renseigné"} pending={actions.expenseCancel.isPending} onBack={()=>setModal("expense-view")} submit={(reason)=>notify(actions.expenseCancel.mutateAsync({id:selectedExpense.id,reason}),"Dépense annulée avec succès.")}/>}
      </Modal>
      <HrSectionBoundary active={modal === "expense-disbursement"}>
        <BudgetExpenseDisbursement
          expense={selectedExpense ?? null}
          onClose={() => {
            setSelectedExpense(undefined);
            setModal("expense-view");
          }}
        />
      </HrSectionBoundary>
      <Modal
        isOpen={modal === "fund-add"}
        onClose={() => setModal(null)}
        title={`Ajouter des fonds · ${selectedBudget?.label ?? ""}`}
      >
        {selectedBudget && (
          <BudgetFundForm
            budget={selectedBudget}
            notify={notify}
            actions={actions}
          />
        )}
      </Modal>
      <Modal
        isOpen={modal === "fund-history"}
        onClose={() => setModal(null)}
        title={`Historique des fonds · ${selectedBudget?.label ?? ""}`}
      >
        <BudgetFundHistory
          loading={funds.isLoading}
          error={funds.error}
          rows={funds.data}
        />
      </Modal>
      {tab === "budgets" && (
        <Card>
          <h3 className="mb-3 text-sm font-bold">Actions d’approbation</h3>
          <div className="space-y-2">
            {budgets.data
              ?.filter(
                (x) =>
                  x.status === "draft" ||
                  x.status === "submitted" ||
                  x.status === "rejected" ||
                  x.status === "active",
              )
              .map((x) => (
                <div
                  key={x.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-xs last:border-0"
                >
                  <span>
                    <strong>{x.label}</strong> · {statusLabel[x.status]}
                    {x.is_legacy ? " · historique" : ""}
                  </span>
                  <div className="flex gap-2">
                    {(x.status === "draft" || x.status === "rejected") && can("hr.budget.manage") && <Button size="xs" variant="outline" onClick={()=>{setSelectedBudget(x);setModal("budget-edit")}}>Modifier</Button>}
                    {x.status === "rejected" && can("hr.budget.manage") && <Button size="xs" variant="outline" onClick={()=>void notify(actions.budgetReopen.mutateAsync(x.id),"Budget remis en brouillon")}>Réouvrir</Button>}
                    {x.status === "draft" && can("hr.budget.manage") && <Button size="xs" variant="outline" onClick={()=>{setSelectedBudget(x);setModal("budget-cancel")}}>Annuler</Button>}
                    {(x.status === "draft" || x.status === "rejected") &&
                      can("hr.budget.submit") && (
                        <Button
                          size="xs"
                          onClick={() =>
                            void notify(
                              actions.budgetSubmit.mutateAsync(x.id),
                              "Budget soumis",
                            )
                          }
                        >
                          Soumettre
                        </Button>
                      )}
                    {x.status === "submitted" && can("hr.budget.approve") && (
                      <>
                        <Button
                          size="xs"
                          onClick={() =>
                            void notify(
                              actions.budgetApprove.mutateAsync(x.id),
                              "Budget approuvé",
                            )
                          }
                        >
                          Approuver
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setSelectedBudget(x);
                            setModal("budget-reject");
                          }}
                        >
                          Rejeter
                        </Button>
                      </>
                    )}
                    {x.status === "active" && can("hr.budget.manage") && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setSelectedBudget(x);
                          setModal("budget-close");
                        }}
                      >
                        Clôturer
                      </Button>
                    )}
                  </div>
                </div>
              ))}
          </div>
          {selectedBudget && expenses.data?.length ? (
            <div className="mt-5 border-t pt-4">
              <h4 className="mb-2 text-xs font-bold">
                Demandes · {selectedBudget.label}
              </h4>
              {expenses.data.map((x) => (
                <div
                  key={x.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <span>
                    {x.label} · {statusLabel[x.approval_status]} · paiement{" "}
                    {x.financial_status === "DISBURSED"
                      ? "entier"
                      : x.financial_status === "PARTIALLY_DISBURSED"
                        ? "partiel"
                        : "non décaissé"}
                  </span>
                  <div className="flex gap-2">
                    {(x.approval_status === "draft" ||
                      x.approval_status === "rejected") &&
                      can("hr.expense.submit") && (
                        <Button
                          size="xs"
                          onClick={() =>
                            void notify(
                              actions.expenseSubmit.mutateAsync(x.id),
                              "Dépense soumise",
                            )
                          }
                        >
                          Soumettre
                        </Button>
                      )}
                    {x.approval_status === "submitted" &&
                      can("hr.expense.approve") && (
                        <>
                          <Button
                            size="xs"
                            onClick={() =>
                              void notify(
                                actions.expenseApprove.mutateAsync(x.id),
                                "Dépense approuvée",
                              )
                            }
                          >
                            Approuver
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setSelectedExpense(x);
                              setModal("expense-reject");
                            }}
                          >
                            Rejeter
                          </Button>
                        </>
                      )}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      )}
      <Modal
        isOpen={modal === "budget-edit"}
        onClose={() => setModal(null)}
        title="Modifier le budget"
      >{selectedBudget&&<BudgetEditForm budget={selectedBudget} notify={notify} actions={actions}/>}</Modal>
      <Modal isOpen={modal === "budget-cancel"} onClose={()=>setModal(null)} title="Annuler le budget brouillon">{selectedBudget&&<ReasonForm label="Motif de l’annulation" submit={reason=>notify(actions.budgetCancel.mutateAsync({id:selectedBudget.id,reason}),"Budget annulé")}/>}</Modal>
      <Modal
        isOpen={modal === "budget-history"}
        onClose={() => setModal(null)}
        title={`Historique · ${selectedBudget?.label ?? ""}`}
      ><OperationTimeline entries={budgetHistory.data} loading={budgetHistory.isLoading}/></Modal>
      <Modal
        isOpen={modal === "budget-close"}
        onClose={() => setModal(null)}
        title="Confirmer la clôture du budget"
        description="Cette opération est définitive. Toute dépense en attente, engagement non soldé, réservation active ou rallonge soumise bloquera la clôture."
      >
        {selectedBudget && <div className="space-y-3"><div className="grid grid-cols-2 gap-2 rounded bg-slate-50 p-3 text-xs"><b className="col-span-2">{selectedBudget.label}</b><span>Initial : {money(selectedBudget.initial_amount)}</span><span>Rallonges : {money(selectedBudget.additional_funds)}</span><span>Engagé : {money(selectedBudget.spent)}</span><span>Disponible : {money(selectedBudget.remaining)}</span></div><ReasonForm label="Motif de la clôture" submit={(reason)=>notify(actions.budgetClose.mutateAsync({id:selectedBudget.id,reason}),"Budget clôturé")}/></div>}
      </Modal>
      <Modal
        isOpen={modal === "budget-reject"}
        onClose={() => setModal(null)}
        title="Rejeter le budget"
      >
        <ReasonForm
          label="Motif du rejet"
          submit={(reason) =>
            notify(
              actions.budgetReject.mutateAsync({
                id: selectedBudget!.id,
                reason,
              }),
              "Budget rejeté",
            )
          }
        />
      </Modal>
      <Modal
        isOpen={modal === "expense-reject"}
        onClose={() => setModal(null)}
        title="Rejeter la dépense"
      >
        <ReasonForm
          label="Motif du rejet"
          submit={(reason) =>
            notify(
              actions.expenseReject.mutateAsync({
                id: selectedExpense!.id,
                reason,
              }),
              "Dépense rejetée",
            )
          }
        />
      </Modal>
      <ProviderProfileModal isOpen={providerModal} onClose={()=>{setProviderModal(false);setSelectedProviderId(undefined)}} agencies={agencies.data??[]} initialProviderId={selectedProviderId} initialEdit={providerEditMode}/>
    </div>
  );
};

type HrActions = ReturnType<typeof useHrActions>;
type Notify = (promise: Promise<unknown>, success: string) => void;
const ReasonForm = ({
  label,
  submit,
}: {
  label: string;
  submit: (reason: string) => void;
}) => (
  <form
    className="space-y-3"
    onSubmit={(e) => {
      e.preventDefault();
      submit(String(new FormData(e.currentTarget).get("reason") ?? ""));
    }}
  >
    <label className="block text-xs">
      {label} *
      <textarea
        name="reason"
        required
        minLength={3}
        maxLength={500}
        rows={4}
        className={input}
      />
    </label>
    <Submit />
  </form>
);
const ExpenseCancellationForm=({expense,budgetLabel,pending,onBack,submit}:{expense:Expense;budgetLabel:string;pending:boolean;onBack:()=>void;submit:(reason:string)=>void})=>(
  <form className="space-y-4" onSubmit={e=>{e.preventDefault();submit(String(new FormData(e.currentTarget).get("reason")??""))}}>
    <div className="grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-3 text-xs">
      <span className="text-slate-500">Référence</span><strong>{expense.reference??"Sans référence"}</strong>
      <span className="text-slate-500">Libellé</span><strong>{expense.label}</strong>
      <span className="text-slate-500">Montant</span><strong>{money(expense.amount)}</strong>
      <span className="text-slate-500">Budget</span><strong>{budgetLabel}</strong>
      <span className="text-slate-500">Statut actuel</span><strong>{statusLabel[expense.approval_status]??expense.approval_status}</strong>
    </div>
    <label className="block text-xs">Motif de l’annulation *<textarea name="reason" required minLength={3} maxLength={500} rows={4} className={input}/></label>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onBack} disabled={pending}>Retour</Button><Button type="submit" disabled={pending}>{pending?"Annulation…":"Confirmer l’annulation"}</Button></div>
  </form>
);
const QueryState = ({
  loading,
  error,
  empty,
}: {
  loading: boolean;
  error: Error | null;
  empty: boolean;
}) =>
  loading ? (
    <Empty text="Chargement des catégories budgétaires…" />
  ) : error ? (
    <p className="rounded-md bg-red-50 p-3 text-xs text-red-700">
      Chargement des catégories budgétaires impossible : {error.message}
    </p>
  ) : empty ? (
    <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">
      Aucune catégorie budgétaire active dans cette concession.
    </p>
  ) : null;

const BudgetCreationForm = ({
  enabled,
  targets,
  loading,
  error,
  canManageCategories,
  openCategories,
  notify,
  actions,
}: {
  enabled: boolean;
  targets: BudgetTargets | undefined;
  loading: boolean;
  error: Error | null;
  canManageCategories: boolean;
  openCategories: () => void;
  notify: Notify;
  actions: HrActions;
}) => {
  const agencyScope = targets?.scope === "AGENCY",
    [scopeType, setScopeType] = useState<"agency" | "concession">("agency"),
    [targetId, setTargetId] = useState("");
  useEffect(() => {
    if (!targets) return;
    const type =
        targets.scope === "AGENCY" || !targets.agencies.length
          ? "concession" === scopeType && targets.concessions.length
            ? "concession"
            : "agency"
          : scopeType,
      set =
        type === "agency"
          ? targets.agencies[0]?.id
          : targets.concessions[0]?.id;
    setScopeType(type);
    setTargetId(set ?? "");
  }, [targets]);
  const targetConcessionId =
      scopeType === "concession"
        ? targetId
        : targets?.agencies.find((a) => a.id === targetId)?.concessionId,
    categories = useBudgetCategoriesQuery(
      "budget",
      targetConcessionId,
      enabled && Boolean(targetConcessionId),
    ),
    agency = targets?.agencies[0];
  if (loading) return <Empty text="Chargement des cibles budgétaires…" />;
  if (error)
    return (
      <p className="rounded-md bg-red-50 p-3 text-xs text-red-700">
        Chargement des cibles budgétaires impossible : {error.message}
      </p>
    );
  if (!targets || (!targets.agencies.length && !targets.concessions.length))
    return (
      <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">
        Aucune agence active n’est associée à votre périmètre.
      </p>
    );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const b = Object.fromEntries(new FormData(e.currentTarget).entries()),
          body = {
            label: b.label,
            initialAmount: b.initialAmount,
            categoryId: String(b.categoryId || "") || undefined,
            startDate: b.startDate,
            endDate: b.endDate,
            scopeType: agencyScope ? "agency" : scopeType,
            agencyId:
              (agencyScope ? "agency" : scopeType) === "agency"
                ? agencyScope
                  ? agency!.id
                  : targetId
                : undefined,
            concessionId:
              (agencyScope ? "agency" : scopeType) === "concession"
                ? targetId
                : undefined,
          };
        notify(actions.budget.mutateAsync(body), "Budget créé");
      }}
    >
      <label className="block text-xs">
        Libellé
        <input name="label" required className={input} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        {agencyScope ? (
          <>
            <div className="rounded-md bg-slate-50 px-3 py-2 text-xs">
              <span className="text-slate-500">Portée</span>
              <strong className="ml-2">Agence</strong>
            </div>
            <div className="rounded-md bg-slate-50 px-3 py-2 text-xs">
              <span className="text-slate-500">Agence concernée</span>
              <strong className="ml-2">{agency?.name}</strong>
            </div>
          </>
        ) : (
          <>
            <label className="text-xs">
              Portée
              <select
                className={input}
                value={scopeType}
                onChange={(e) => {
                  const type = e.target.value as "agency" | "concession";
                  setScopeType(type);
                  setTargetId(
                    type === "agency"
                      ? (targets.agencies[0]?.id ?? "")
                      : (targets.concessions[0]?.id ?? ""),
                  );
                }}
              >
                <option value="agency">Agence</option>
                {targets.concessions.length ? (
                  <option value="concession">Concession</option>
                ) : null}
              </select>
            </label>
            <label className="text-xs">
              Agence / concession
              <select
                className={input}
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                {(scopeType === "agency"
                  ? targets.agencies
                  : targets.concessions
                ).map((x) => (
                  <option key={x.id} value={x.id}>
                    {scopeType === "agency" ? "Agence" : "Concession"} ·{" "}
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <label className="text-xs">
          Montant initial
          <input
            name="initialAmount"
            type="number"
            min="0.01"
            step="0.01"
            required
            placeholder="Saisir le montant initial"
            className={input}
          />
        </label>
        <label className="text-xs">
          Catégorie
          <select
            name="categoryId"
            className={input}
            disabled={categories.isLoading || categories.isError}
          >
            <option value="">Aucune catégorie</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Début
          <FrenchNativeDateField name="startDate" required className={input} />
        </label>
        <label className="text-xs">
          Fin
          <FrenchNativeDateField name="endDate" required className={input} />
        </label>
      </div>
      <QueryState
        loading={categories.isLoading}
        error={categories.error}
        empty={categories.isSuccess && !categories.data.length}
      />
      {categories.isSuccess &&
        !categories.data.length &&
        (canManageCategories ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={openCategories}
          >
            Gérer les catégories
          </Button>
        ) : (
          <p className="text-xs text-slate-500">
            Contactez un administrateur du référentiel pour ajouter une
            catégorie.
          </p>
        ))}
      <Submit />
    </form>
  );
};

const ExpensesWorkspace = ({budgets,can,notify,onOpen,onCancel,approvalOnly=false}:{budgets:Budget[];can:(permission:string)=>boolean;notify:Notify;onOpen:(expense:Expense)=>void;onCancel:(expense:Expense)=>void;approvalOnly?:boolean}) => {
  const [search,setSearch]=useState(""),[budgetId,setBudgetId]=useState(""),[status,setStatus]=useState(approvalOnly?"submitted":""),[from,setFrom]=useState(""),[to,setTo]=useState(""),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(10),actions=useHrActions();
  const filters={search,budgetId,status:approvalOnly?"submitted":status,from,to,page,pageSize},expenses=useAllExpensesQuery(filters,true),pages=Math.max(1,Math.ceil((expenses.data?.total??0)/pageSize));
  useEffect(()=>{if(page>pages)setPage(pages)},[page,pages]);
  const decide=(promise:Promise<unknown>,message:string)=>notify(promise,message);
  return <section className="space-y-3"><div><h2 className="text-base font-bold">{approvalOnly?"Approbations":"Dépenses"}</h2><p className="text-xs text-slate-500">{approvalOnly?"Demandes de dépenses soumises à décision.":"Liste accessible sans sélectionner préalablement un budget."}</p></div><Card className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><input className={input} placeholder="Rechercher" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/><select className={input} value={budgetId} onChange={e=>{setBudgetId(e.target.value);setPage(1)}}><option value="">Tous les budgets</option>{budgets.map(b=><option key={b.id} value={b.id}>{b.label}</option>)}</select>{!approvalOnly&&<select className={input} value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Tous les statuts</option>{["draft","submitted","approved","rejected","cancelled"].map(s=><option key={s} value={s}>{statusLabel[s]??s}</option>)}</select>}<FrenchNativeDateField aria-label="Dépenses depuis" className={input} value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/><FrenchNativeDateField aria-label="Dépenses jusqu’à" className={input} value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></Card><Card padding="none"><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-xs"><thead><tr className="bg-slate-50"><th className="p-3">Date</th><th>Budget</th><th>Dépense</th><th>Montant</th><th>Statut</th><th>Décaissé / reste</th><th>Actions</th></tr></thead><tbody>{expenses.data?.items.map(x=><tr key={x.id} className="border-t"><td className="p-3">{dateLabel(x.expense_date)}</td><td>{x.budget_label}</td><td>{x.label}<small className="block text-slate-500">{x.reference??"Sans référence"}</small></td><td>{money(x.amount)}</td><td><Badge variant={x.approval_status==="approved"?"success":"default"}>{statusLabel[x.approval_status]??x.approval_status}</Badge></td><td>{money(x.disbursed_amount)} / {money(x.remaining_to_disburse)}</td><td><div className="flex flex-wrap gap-1"><Button size="xs" variant="outline" onClick={()=>onOpen(x)}>Détails</Button>{x.approval_status!=="cancelled"&&can("hr.expense.cancel")&&<Button size="xs" variant="outline" onClick={()=>onCancel(x)}>Annuler</Button>}{(x.approval_status==="draft"||x.approval_status==="rejected")&&can("hr.expense.submit")&&<Button size="xs" onClick={()=>void decide(actions.expenseSubmit.mutateAsync(x.id),"Dépense soumise")}>Soumettre</Button>}{x.approval_status==="submitted"&&can("hr.expense.approve")&&<><Button size="xs" onClick={()=>void decide(actions.expenseApprove.mutateAsync(x.id),"Dépense approuvée")}>Approuver</Button><Button size="xs" variant="outline" onClick={()=>void decide(actions.expenseReject.mutateAsync({id:x.id,reason:"Rejet après contrôle"}),"Dépense rejetée")}>Rejeter</Button></>}</div></td></tr>)}</tbody></table>{expenses.isLoading&&<Empty text="Chargement des dépenses…"/>}{expenses.isError&&<p className="p-4 text-xs text-red-700">Impossible de charger les dépenses : {expenses.error.message}</p>}{expenses.isSuccess&&!expenses.data.items.length&&<Empty text="Aucune dépense pour ces filtres."/>}</div><ServerPagination page={page} pageSize={pageSize} total={expenses.data?.total??0} totalPages={pages} loading={expenses.isFetching} label="résultat(s)" onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1)}}/></Card></section>;
};

const ExpenseCreationForm = ({
  enabled,
  budget,
  notify,
  actions,
}: {
  enabled: boolean;
  budget: Budget;
  notify: Notify;
  actions: HrActions;
}) => {
  const categories = useBudgetCategoriesQuery(
      "expense",
      budget.target_concession_id,
      enabled,
    ),
    defaultCategory =
      budget.category_is_active === false ? "" : (budget.category_id ?? "");
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const body = Object.fromEntries(
          new FormData(e.currentTarget).entries(),
        );
        notify(
          actions.expense.mutateAsync({ budgetId: budget.id, body }),
          "Dépense enregistrée",
        );
      }}
    >
      <input name="label" required className={input} placeholder="Libellé" />
      <label className="text-xs">
        Montant · maximum disponible {money(budget.remaining)}
        <input
          name="amount"
          type="number"
          min="0.01"
          max={budget.remaining}
          step="0.01"
          required
          placeholder="Saisir le montant de la dépense"
          className={input}
        />
      </label>
      <label className="text-xs">
        Date de dépense
        <FrenchNativeDateField
          name="expenseDate"
          min={budget.start_date.slice(0, 10)}
          max={budget.end_date.slice(0, 10)}
          required
          className={input}
        />
      </label>
      <label className="text-xs">
        Catégorie
        <select
          name="categoryId"
          className={input}
          defaultValue={defaultCategory}
          disabled={categories.isLoading || categories.isError}
        >
          <option value="">Aucune catégorie</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <input name="reference" className={input} placeholder="Référence" />
      <div className="sm:col-span-2">
        <QueryState
          loading={categories.isLoading}
          error={categories.error}
          empty={categories.isSuccess && !categories.data.length}
        />
        {budget.category_is_active === false && (
          <p className="mt-2 rounded-md bg-amber-50 p-3 text-xs text-amber-800">
            La catégorie historique du budget est inactive et ne peut pas être
            affectée à une nouvelle dépense.
          </p>
        )}
      </div>
      <Button type="submit">Enregistrer</Button>
    </form>
  );
};

const ExpenseEditForm = ({budget,expense,notify,actions}:{budget:Budget;expense:Expense;notify:Notify;actions:HrActions}) => {
  const categories=useBudgetCategoriesQuery("expense",budget.target_concession_id,true,true);
  return <form className="grid gap-3" onSubmit={e=>{e.preventDefault();notify(actions.expenseUpdate.mutateAsync({id:expense.id,body:Object.fromEntries(new FormData(e.currentTarget).entries())}),"Dépense modifiée")}}>
    <p className="text-xs">Budget : <b>{budget.label}</b> · montant immuable : <b>{money(expense.amount)}</b> · payé : <b>{money(expense.disbursed_amount)}</b> · reste : <b>{money(expense.remaining_to_disburse)}</b></p>
    <input name="label" required className={input} defaultValue={expense.label} placeholder="Libellé"/>
    <select name="categoryId" className={input} defaultValue={expense.category_id??""}><option value="">Aucune catégorie</option>{categories.data?.filter(c=>c.is_active||c.id===expense.category_id).map(c=><option key={c.id} value={c.id}>{c.name}{c.is_active?"":" (inactif)"}</option>)}</select>
    <input name="reference" className={input} defaultValue={expense.reference??""} placeholder="Référence"/>
    <Button type="submit" loading={actions.expenseUpdate.isPending}>Enregistrer</Button>
  </form>;
};

const BudgetEditForm=({budget,notify,actions}:{budget:Budget;notify:Notify;actions:HrActions})=>{
  const categories=useBudgetCategoriesQuery("budget",budget.target_concession_id,true,true);
  return <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();notify(actions.budgetUpdate.mutateAsync({id:budget.id,body:Object.fromEntries(new FormData(e.currentTarget).entries())}),"Budget modifié")}}><input name="label" required className={input} defaultValue={budget.label}/><input name="initialAmount" type="number" min="0.01" step="0.01" required className={input} defaultValue={budget.initial_amount}/><FrenchNativeDateField name="startDate" required className={input} defaultValue={budget.start_date.slice(0,10)}/><FrenchNativeDateField name="endDate" required className={input} defaultValue={budget.end_date.slice(0,10)}/><select name="categoryId" className={input} defaultValue={budget.category_id??""}><option value="">Aucune catégorie</option>{categories.data?.filter(c=>c.is_active||c.id===budget.category_id).map(c=><option key={c.id} value={c.id}>{c.name}{c.is_active?"":" (inactif)"}</option>)}</select><Button type="submit" loading={actions.budgetUpdate.isPending}>Enregistrer</Button></form>;
};

const BudgetFundForm = ({
  budget,
  notify,
  actions,
}: {
  budget: Budget;
  notify: Notify;
  actions: HrActions;
}) => (
  <form
    className="space-y-4"
    onSubmit={(e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.currentTarget).entries());
      notify(
        actions.budgetFund.mutateAsync({ budgetId: budget.id, body }),
        "Demande de rallonge soumise",
      );
    }}
  >
    <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
      <Metric label="Budget initial" value={money(budget.initial_amount)} />
      <Metric label="Fonds ajoutés" value={money(budget.additional_funds)} />
      <Metric label="Dotation totale" value={money(budget.total_allocated)} />
      <Metric label="Dépenses" value={money(budget.spent)} />
      <Metric label="Solde disponible" value={money(budget.remaining)} strong />
    </div>
    <label className="block text-xs">
      Montant à ajouter *
      <input
        name="amount"
        type="number"
        min="0.01"
        step="0.01"
        required
        placeholder="Saisir le montant à ajouter"
        className={input}
      />
    </label>
    <label className="block text-xs">
      Motif / commentaire
      <textarea name="reason" maxLength={500} className={input} rows={3} />
    </label>
    <label className="block text-xs">
      Référence
      <input name="reference" maxLength={100} className={input} />
    </label>
    <p className="text-xs text-slate-500">
      La rallonge sera conservée dans un historique immuable et ne modifiera pas
      le montant initial.
    </p>
    <Submit />
  </form>
);
const BudgetFundHistory = ({
  loading,
  error,
  rows,
}: {
  loading: boolean;
  error: Error | null;
  rows: BudgetFundMovement[] | undefined;
}) => (
  <div className="divide-y rounded-md border">
    {loading && <Empty text="Chargement de l’historique…" />}
    {error && (
      <p className="m-3 rounded-md bg-red-50 p-3 text-xs text-red-700">
        Chargement impossible : {error.message}
      </p>
    )}
    {rows?.map((x) => (
      <div
        key={x.id}
        className="flex flex-wrap items-start justify-between gap-3 p-3 text-xs"
      >
        <div>
          <strong>{dateLabel(x.created_at)}</strong>
          <p className="mt-1 text-slate-600">
            {x.reason ?? "Sans motif"}
            {x.reference ? ` · Réf. ${x.reference}` : ""}
          </p>
          <small className="text-slate-400">
            Ajouté par {x.author_name ?? "système"}
          </small>
        </div>
        <strong className="text-emerald-700">+ {money(x.amount)}</strong>
      </div>
    ))}
    {!loading && !error && !rows?.length && (
      <Empty text="Aucune rallonge enregistrée." />
    )}
  </div>
);

const BudgetCategoryAdministration = ({
  enabled,
  global,
  notify,
  actions,
}: {
  enabled: boolean;
  global: boolean;
  notify: Notify;
  actions: HrActions;
}) => {
  const categories = useBudgetCategoriesQuery(
      "administration",
      undefined,
      enabled,
      true,
    ),
    concessions = useBudgetCategoryConcessionsQuery(enabled),
    [editing, setEditing] = useState<BudgetCategory>();
  return (
    <div className="space-y-4">
      <QueryState
        loading={categories.isLoading}
        error={categories.error}
        empty={categories.isSuccess && !categories.data.length}
      />
      {categories.data?.length ? (
        <div className="divide-y rounded-md border">
          {categories.data.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-3 p-3 text-xs"
            >
              <span>
                <strong>{c.name}</strong>
                <small className="ml-2 font-mono text-slate-500">
                  {c.code}
                </small>
                <small className="ml-2 text-slate-500">
                  {c.concession_name}
                </small>
                {!c.is_active && <Badge variant="default">Inactive</Badge>}
              </span>
              <div className="flex gap-2">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setEditing(c)}
                >
                  Modifier
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    notify(
                      actions.budgetCategoryStatus.mutateAsync({
                        id: c.id,
                        isActive: !c.is_active,
                      }),
                      c.is_active
                        ? "Catégorie désactivée"
                        : "Catégorie réactivée",
                    )
                  }
                >
                  {c.is_active ? "Désactiver" : "Réactiver"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      <form
        key={editing?.id ?? "new"}
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const b = Object.fromEntries(new FormData(e.currentTarget).entries());
          notify(
            actions.budgetCategory.mutateAsync({
              id: editing?.id,
              name: String(b.name),
              code: String(b.code),
              concessionId: editing
                ? undefined
                : String(b.concessionId || concessions.data?.[0]?.id || ""),
            }),
            editing ? "Catégorie modifiée" : "Catégorie créée",
          );
        }}
      >
        <label className="text-xs">
          Nom *
          <input
            name="name"
            required
            className={input}
            defaultValue={editing?.name ?? ""}
          />
        </label>
        <label className="text-xs">
          Code *
          <input
            name="code"
            required
            className={input}
            defaultValue={editing?.code ?? ""}
            placeholder="MARKETING"
          />
        </label>
        {editing ? (
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs sm:col-span-2">
            <span className="text-slate-500">Concession</span>
            <strong className="ml-2">{editing.concession_name}</strong>
          </div>
        ) : global ? (
          <label className="text-xs sm:col-span-2">
            Concession *
            <select
              name="concessionId"
              required
              className={input}
              disabled={concessions.isLoading || concessions.isError}
            >
              <option value="">Sélectionner une concession</option>
              {concessions.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs sm:col-span-2">
            <span className="text-slate-500">Concession</span>
            <strong className="ml-2">
              {concessions.data?.[0]?.name ?? "—"}
            </strong>
          </div>
        )}
        <small className="text-slate-500 sm:col-span-2">
          Le code est normalisé en majuscules. Après première utilisation, il
          devient immuable.
        </small>
        {concessions.isError && (
          <p className="text-xs text-red-700 sm:col-span-2">
            Chargement des concessions impossible : {concessions.error.message}
          </p>
        )}
        <div className="flex gap-2 sm:col-span-2">
          <Button
            type="submit"
            disabled={
              concessions.isLoading ||
              concessions.isError ||
              !concessions.data?.length
            }
          >
            {editing ? "Enregistrer" : "Créer"}
          </Button>
          {editing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(undefined)}
            >
              Annuler
            </Button>
          )}
        </div>
      </form>
    </div>
  );
};

const Metric = ({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) => (
  <div>
    <div className="text-slate-500">{label}</div>
    <div className={strong ? "font-bold text-emerald-700" : "font-bold"}>
      {value}
    </div>
  </div>
);
const Empty = ({ text }: { text: string }) => (
  <p className="p-5 text-center text-xs text-slate-500">{text}</p>
);
const TableEmpty = ({
  loading,
  empty,
  children,
}: {
  loading: boolean;
  empty: boolean;
  children: React.ReactNode;
}) => (
  <div className="overflow-x-auto">
    {children}
    {loading && <Empty text="Chargement…" />}
    {!loading && empty && <Empty text="Aucune donnée dans votre périmètre." />}
  </div>
);
const Submit = () => (
  <div className="flex justify-end">
    <Button type="submit">Enregistrer</Button>
  </div>
);
const HrSectionBoundary = ({
  active = true,
  children,
}: {
  active?: boolean;
  children: React.ReactNode;
}) =>
  active ? (
    <Suspense
      fallback={
        <Card>
          <p
            className="animate-pulse p-8 text-center text-xs text-slate-500"
            role="status"
            aria-live="polite"
          >
            Chargement de la section RH…
          </p>
        </Card>
      }
    >
      {children}
    </Suspense>
  ) : null;
const Filters = ({
  search,
  setSearch,
  status,
  setStatus,
  agencyId,
  setAgencyId,
  agencies,
}: {
  search: string;
  setSearch: (v: string) => void;
  status?: string;
  setStatus?: (v: string) => void;
  agencyId: string;
  setAgencyId: (v: string) => void;
  agencies: { id: string; name: string; isActive: boolean }[];
}) => (
  <Card className="flex-1">
    <div className="grid gap-3 md:grid-cols-3">
      <label className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          className={`${input} pl-9`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher"
        />
      </label>
      {setStatus && (
        <select
          className={input}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          <option value="active">Actifs</option>
          <option value="inactive">Inactifs</option>
          <option value="departed">Sortis</option>
        </select>
      )}
      <select
        className={input}
        value={agencyId}
        onChange={(e) => setAgencyId(e.target.value)}
      >
        <option value="">Toutes les agences</option>
        {agencies
          .filter((a) => a.isActive)
          .map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
      </select>
    </div>
  </Card>
);
