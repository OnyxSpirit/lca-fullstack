import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import { AccountingAccountSelect } from './AccountingAccountSelect';
import { OperationalAccountingMappings } from './OperationalAccountingMappings';
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CalendarRange,
  Download,
  FileSpreadsheet,
  Link2,
  NotebookTabs,
  Upload,
  Workflow,
  SlidersHorizontal,
  PackageSearch,
} from "lucide-react";
import { Tabs } from "../../components/ui/Tabs";
import { AccountingSubtabs } from "./AccountingSubtabs";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { PageHeader } from "../../components/common/PageHeader";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { apiDownload } from "../../services/apiClient";
import { openOfficialPdf } from "../../services/businessPdf";
import { currencyLabel, formatDate } from "../../lib/utils";
import { useTreasuryAccounts } from "../../api/treasuryHooks";
import {
  useAccountingAccounts,
  useCreateAccountingAccount,
  useImportAccountingAccounts,
  useFiscalYears,
  useCreateFiscalYear,
  useFiscalYearStatus,
  useJournals,
  useCreateJournal,
  useMappings,
  useCreateMapping,
} from "../../api/accountingHooks";
import type { FiscalRow } from "../../api/accountingHooks";
import { TreasuryWorkspace } from "./TreasuryWorkspace";
import { AccountingEntriesPanel } from "./AccountingEntriesPanel";
import {
  AccountingControlsPanel,
  AccountingStatementsPanel,
} from "./AccountingAdvancedPanels";
import { AccountingAnalysisPanel } from "./AccountingAnalysisPanel";
import { AccountingComplementsPanel } from "./AccountingComplementsPanel";
import {
  AccountingIntegrationsPanel,
  AccountingSchemesPanel,
} from "./AccountingAutomationPanels";
import {
  AccountManagement,
  JournalManagement,
  MappingManagement,
} from "./AccountingReferenceManagement";
import { ServerPagination } from "../../components/common/ServerPagination";
import { useClientPagination } from "../../components/common/ClientPagination";
import { InternalStockValuation } from "../hr/InternalStockValuation";
import type {StockAcquisition} from "../../api/hrHooks";

const labels: Record<string, string> = {
  BALANCE_SHEET: "Compte de bilan",
  MANAGEMENT: "Compte de gestion",
  SPECIAL: "Compte spécial",
  DRAFT: "Brouillon",
  OPEN: "Ouvert",
  CLOSED: "Clôturé",
  SALES: "Ventes",
  PURCHASES: "Achats",
  BANK: "Banque",
  CASH: "Caisse",
  MISCELLANEOUS: "Opérations diverses",
  OPENING: "À-nouveaux",
};
const fr = (x: string) => labels[x] ?? "Valeur non reconnue";
function ErrorText({ error }: { error: unknown }) {
  return error ? (
    <p className="text-sm text-red-700">
      {error instanceof Error ? error.message : "Opération impossible."}
    </p>
  ) : null;
}
function Plan() {
  const toast = useUiStore((s) => s.addToast),
    can = useAuthStore((s) => s.can),
    [search, setSearch] = useState(""),
    [klass, setClass] = useState(""),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10),
    data = useAccountingAccounts({ page:String(page), pageSize:String(pageSize), search, class: klass }),
    create = useCreateAccountingAccount(),
    imp = useImportAccountingAccounts(),
    [form, setForm] = useState({ number: "", label: "", parentId: "", isPostable:true });
  const download = async (format: "csv" | "xlsx") => {
    const blob = await apiDownload(`/accounting/accounts/export/${format}`),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = `plan-comptable.${format === "xlsx" ? "xlsx" : "csv"}`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const importFile = async (file: File) => {
    const text = await file.text(),
      lines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .filter(Boolean),
      sep = lines[0]?.includes(";") ? ";" : ",",
      headers =
        lines
          .shift()
          ?.split(sep)
          .map((x) => x.trim().toLowerCase()) ?? [],
      rows = lines.map((line) => {
        const cols = line.split(sep);
        return {
          number:
            cols[
              headers.findIndex((x) =>
                ["numero", "numéro", "number"].includes(x),
              )
            ],
          label:
            cols[
              headers.findIndex((x) =>
                ["intitule", "intitulé", "label"].includes(x),
              )
            ],
        };
      });
    await imp.mutateAsync({ rows });
  };
  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap gap-3">
          <input
            className="rounded-lg border px-3 py-2"
            placeholder="Numéro ou intitulé"
            value={search}
            onChange={(e) => {setSearch(e.target.value);setPage(1)}}
          />
          <select
            className="rounded-lg border px-3 py-2"
            value={klass}
            onChange={(e) => {setClass(e.target.value);setPage(1)}}
          >
            <option value="">Toutes les classes</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => (
              <option key={x} value={x}>
                Classe {x}
              </option>
            ))}
          </select>
          {can("accounting.chart.export") && (
            <>
              <Button
                variant="outline"
                icon={<Download className="h-4 w-4" />}
                onClick={() => download("csv")}
              >
                CSV
              </Button>
              <Button variant="outline" onClick={() => download("xlsx")}>
                Excel
              </Button>
            </>
          )}
          {can("accounting.chart.import") && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold">
              <Upload className="h-4 w-4" />
              Importer CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) =>
                  e.target.files?.[0] && importFile(e.target.files[0])
                }
              />
            </label>
          )}
        </div>
      </Card>
      {can("accounting.chart.manage") && (
        <Card>
          <h3 className="mb-3 font-bold">Créer une subdivision</h3>
          <form
            className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              try { await create.mutateAsync(form); setForm({number:"",label:"",parentId:"",isPostable:true}); toast({type:"success",title:"Compte comptable créé"}); } catch { /* La mutation affiche l’erreur et conserve la saisie. */ }
            }}
          >
            <label className="block min-w-0 text-xs font-semibold">Numéro du compte
            <input
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              placeholder="Numéro"
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Intitulé du compte
            <input
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              placeholder="Intitulé"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
            /></label>
            <div className="min-w-0 space-y-2">
              <label className="block min-w-0 text-xs font-semibold">Compte parent
                <AccountingAccountSelect required className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" placeholder="Compte parent" value={form.parentId} onChange={parentId=>setForm({...form,parentId})}/>
              </label>
              <label className="block min-w-0 text-xs font-semibold">Nature du compte
                <select className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={String(form.isPostable)} onChange={event=>setForm({...form,isPostable:event.target.value==='true'})}>
                  <option value="true">Compte imputable</option><option value="false">Compte de regroupement</option>
                </select>
              </label>
            </div>
            <Button className="self-end justify-self-start" type="submit" loading={create.isPending}>
              Créer
            </Button>
          </form>
          <ErrorText error={create.error} />
        </Card>
      )}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-slate-500">
                <th className="py-2">Numéro</th>
                <th>Intitulé</th>
                <th>Classe</th>
                <th>Type</th>
                <th>Nature</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {data.data?.items.map((x) => (
                <tr key={x.id} className="border-b">
                  <td className="py-3 font-mono font-bold">{x.number}</td>
                  <td>{x.label}</td>
                  <td>{x.accountClass}</td>
                  <td>{fr(x.accountType)}</td>
                  <td>
                    {x.isReference
                      ? "Référence protégée"
                      : x.isPostable
                        ? "Subdivision imputable"
                        : "Regroupement"}
                  </td>
                  <td>{x.isActive ? "Actif" : "Inactif"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.isLoading && !data.data?.items.length && (
          <p className="py-8 text-center text-sm text-slate-500">
            Aucun compte ne correspond aux filtres.
          </p>
        )}
        <ErrorText error={data.error} />
        <ServerPagination page={page} pageSize={pageSize} total={data.data?.total??0} loading={data.isFetching} label="compte(s)" onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1)}}/>
      </Card>
    </div>
  );
}
export function Fiscal() {
  const toast = useUiStore((s) => s.addToast),
    can = useAuthStore((s) => s.can),
    data = useFiscalYears(),
    create = useCreateFiscalYear(),
    [form, setForm] = useState({
      code: "",
      name: "",
      startDate: "",
      endDate: "",
    }),
    years = useMemo(() => {
      const m = new Map<string, any>();
      for (const r of data.data ?? []) {
        if (!m.has(r.id)) m.set(r.id, { ...r, periods: [] });
        if (r.periodId) m.get(r.id).periods.push(r);
      }
      return [...m.values()];
    }, [data.data]),
    yearPage = useClientPagination(years, undefined, "exercice(s) comptable(s)");
  return (
    <div className="space-y-4">
      {can("accounting.fiscal.manage") && (
        <Card>
          <h3 className="mb-3 font-bold">
            Créer un exercice et ses périodes mensuelles
          </h3>
          <form
            className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              try { await create.mutateAsync(form); setForm({code:"",name:"",startDate:"",endDate:""}); toast({type:"success",title:"Exercice comptable créé"}); } catch { /* La mutation affiche l’erreur et conserve la saisie. */ }
            }}
          >
            <label className="block min-w-0 text-xs font-semibold">Code de l’exercice
            <input
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              placeholder="Code"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Intitulé de l’exercice
            <input
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              placeholder="Intitulé"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Date de début
            <FrenchNativeDateField
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Date de fin
            <FrenchNativeDateField
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            /></label>
            <Button className="self-end justify-self-start" type="submit" loading={create.isPending}>
              Créer
            </Button>
          </form>
          <ErrorText error={create.error} />
        </Card>
      )}
      {yearPage.visible.map((y) => (
        <Card key={y.id}>
          <div className="mb-3 flex justify-between">
            <div>
              <h3 className="font-bold">{y.name}</h3>
              <p className="text-xs text-slate-500">
                {formatDate(y.startDate)} au {formatDate(y.endDate)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <b>{fr(y.status)}</b>
              <FiscalYearStatus year={y} />
            </div>
          </div>
          <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-4">
            {y.periods.map((p: any) => (
              <Period key={p.periodId} p={p} />
            ))}
          </div>
        </Card>
      ))}
      {!years.length && (
        <Card>
          <p className="text-sm text-slate-500">
            Aucun exercice comptable configuré.
          </p>
        </Card>
      )}
      {yearPage.controls}
    </div>
  );
}
function Period({ p }: { p: any }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <b>{p.periodName}</b>
      <p className="text-xs text-slate-500">
        {formatDate(p.periodStart)} → {formatDate(p.periodEnd)}
      </p>
      <p className="my-2 text-xs font-semibold">{fr(p.periodStatus)}</p>
      <p className="text-[11px] text-slate-500">
        Les transitions contrôlées se réalisent dans « Contrôles & clôtures ».
      </p>
    </div>
  );
}
function FiscalYearStatus({ year }: { year: FiscalRow }) {
  const can = useAuthStore((s) => s.can),
    mut = useFiscalYearStatus(year.id);
  if (!can("accounting.fiscal.manage") || year.status === "OPEN") return null;
  return (
    <Button
      size="xs"
      variant="outline"
      loading={mut.isPending}
      onClick={() => mut.mutate({ status: "OPEN" })}
    >
      Ouvrir l’exercice
    </Button>
  );
}
function Journals() {
  const toast = useUiStore((s) => s.addToast),
    can = useAuthStore((s) => s.can),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10),
    data = useJournals(page, pageSize),
    create = useCreateJournal(),
    [f, setF] = useState({ code: "", name: "", journalType: "SALES" });
  return (
    <div className="space-y-4">
      {can("accounting.journal.manage") && (
        <Card>
          <form
            className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              try { await create.mutateAsync(f); setF({code:"",name:"",journalType:"SALES"}); toast({type:"success",title:"Journal comptable créé"}); } catch { /* La mutation affiche l’erreur et conserve la saisie. */ }
            }}
          >
            <label className="block min-w-0 text-xs font-semibold">Code du journal
            <input
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              placeholder="Code"
              onChange={(e) => setF({ ...f, code: e.target.value })}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Intitulé du journal
            <input
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              placeholder="Intitulé"
              onChange={(e) => setF({ ...f, name: e.target.value })}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Type de journal
            <select
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              onChange={(e) => setF({ ...f, journalType: e.target.value })}
            >
              {[
                "SALES",
                "PURCHASES",
                "BANK",
                "CASH",
                "MISCELLANEOUS",
                "OPENING",
              ].map((x) => (
                <option key={x} value={x}>
                  {fr(x)}
                </option>
              ))}
            </select></label>
            <Button className="self-end justify-self-start" type="submit">Créer</Button>
          </form>
          <ErrorText error={create.error} />
        </Card>
      )}
      <Card>
        {data.data?.items.map((x) => (
          <div
            key={x.id}
            className="flex items-center justify-between border-b py-3"
          >
            <div>
              <b className="font-mono">{x.code}</b> — {x.name}
              <p className="text-xs text-slate-500">{fr(x.journalType)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span>{x.isActive ? "Actif" : "Inactif"}</span>
              {can("accounting.journal.advanced.view") && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    void openOfficialPdf(
                      `/accounting/journals/${x.id}/pdf`,
                      `journal-${x.code}.pdf`,
                    )
                  }
                >
                  PDF
                </Button>
              )}
            </div>
          </div>
        ))}
        {data.isPending && <p className="text-sm text-slate-500">Chargement des journaux…</p>}
        <ErrorText error={data.error} />
        {!data.isPending && !data.error && !data.data?.items.length && (
          <p className="text-sm text-slate-500">Aucun journal comptable.</p>
        )}
        <ServerPagination
          page={data.data?.page ?? page}
          pageSize={data.data?.pageSize ?? pageSize}
          total={data.data?.total ?? 0}
          loading={data.isFetching}
          label="journal(aux) comptable(s)"
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </Card>
    </div>
  );
}
function Mappings() {
  const toast = useUiStore((s) => s.addToast),
    can = useAuthStore((s) => s.can),
    data = useMappings(),
    treasury = useTreasuryAccounts(),
    create = useCreateMapping(),
    [f, setF] = useState({
      treasuryAccountId: "",
      accountingAccountId: "",
      effectiveFrom: new Date().toISOString().slice(0, 10),
    }),
    mappingPage = useClientPagination(
      data.data ?? [],
      undefined,
      "liaison(s) comptable(s)",
    );
  return (
    <div className="space-y-4">
      {can("accounting.mapping.manage") && (
        <Card>
          <h3 className="mb-3 font-bold">Nouvelle liaison</h3>
          <form
            className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              try { await create.mutateAsync(f); setF({treasuryAccountId:"",accountingAccountId:"",effectiveFrom:new Date().toISOString().slice(0,10)}); toast({type:"success",title:"Liaison comptable créée"}); } catch { /* La mutation affiche l’erreur et conserve la saisie. */ }
            }}
          >
            <label className="block min-w-0 text-xs font-semibold">Compte de trésorerie
            <select
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              value={f.treasuryAccountId}
              onChange={(e) =>
                setF({ ...f, treasuryAccountId: e.target.value })
              }
            >
              <option value="">Compte de trésorerie</option>
              {treasury.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} — {currencyLabel(x.currency_code)}
                </option>
              ))}
            </select></label>
            <label className="block min-w-0 text-xs font-semibold">Compte comptable
            <AccountingAccountSelect required postableOnly classFilter="5" className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" placeholder="Compte comptable de classe 5" value={f.accountingAccountId} onChange={accountingAccountId=>setF({...f,accountingAccountId})}/></label>
            <label className="block min-w-0 text-xs font-semibold">Date de prise d’effet
            <FrenchNativeDateField
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              value={f.effectiveFrom}
              onChange={(e) => setF({ ...f, effectiveFrom: e.target.value })}
            /></label>
            <Button className="self-end justify-self-start" type="submit">Lier</Button>
          </form>
          <ErrorText error={create.error} />
        </Card>
      )}
      <Card>
        {mappingPage.visible.map((x) => (
          <div key={x.id} className="grid gap-2 border-b py-3 md:grid-cols-4">
            <b>
              {x.treasuryAccountName} ({currencyLabel(x.currencyCode)})
            </b>
            <span>
              {x.accountingNumber} — {x.accountingLabel}
            </span>
            <span>{x.agencyName ?? "Périmètre concession"}</span>
            <span>
              Depuis le {x.effectiveFrom} · {x.isActive ? "Active" : "Inactive"}
            </span>
          </div>
        ))}
        {data.isPending && <p className="text-sm text-slate-500">Chargement des liaisons…</p>}
        <ErrorText error={data.error} />
        {!data.isPending && !data.error && !data.data?.length && (
          <p className="text-sm text-slate-500">
            Aucune liaison configurée. Aucun mouvement de trésorerie n’est
            modifié.
          </p>
        )}
        {mappingPage.controls}
      </Card>
      <OperationalAccountingMappings />
    </div>
  );
}
export function AccountingPage() {
  const [acquisitionToPrepare,setAcquisitionToPrepare]=useState<StockAcquisition|null>(null);
  const can = useAuthStore((s) => s.can),
    agencyId = useAuthStore((s) => s.currentAgency?.id),
    available = [
      can("accounting.entry.view") && "entries",
      (can("accounting.ledger.view") || can("accounting.balance.view")) && "analysis",
      (can("accounting.entry.view") || can("accounting.balance.view")) && "complements",
      can("accounting.control.view") && "controls",
      can("accounting.statement.view") && "statements",
      can("accounting.integration.view") && "integrations",
      can("accounting.scheme.view") && "schemes",
      can("accounting.chart.view") && "plan",
      can("accounting.fiscal.view") && "fiscal",
      can("accounting.journal.view") && "journals",
      can("accounting.mapping.view") && "mappings",
      can("hr.stock.acquisition.view") && "stock-acquisitions",
    ].filter(Boolean) as string[],
    [tab, setTab] = useState(available[0] ?? "plan"),
    tabs = [
      { id: "plan", label: "Plan comptable", icon: <BookOpen /> },
      { id: "fiscal", label: "Exercices", icon: <CalendarRange /> },
      { id: "journals", label: "Journaux", icon: <NotebookTabs /> },
      { id: "mappings", label: "Liaisons", icon: <Link2 /> },
      { id: "schemes", label: "Schémas", icon: <SlidersHorizontal /> },
      { id: "integrations", label: "Intégrations", icon: <Workflow /> },
      { id: "entries", label: "Écritures", icon: <FileSpreadsheet /> },
      { id: "analysis", label: "Grand livre & balances", icon: <BookOpen /> },
      { id: "complements", label: "Lettrage & analytique", icon: <Link2 /> },
      {
        id: "controls",
        label: "Contrôles & clôtures",
        icon: <CalendarRange />,
      },
      { id: "statements", label: "États & échanges", icon: <NotebookTabs /> },
      { id: "stock-acquisitions", label: "Acquisitions internes", icon: <PackageSearch /> },
    ].filter((x) => available.includes(x.id));
  const activeTab = available.includes(tab) ? tab : available[0] ?? "plan";
  useEffect(() => {
    if (tab !== activeTab) setTab(activeTab);
  }, [agencyId, available.join("|"), tab]);
  return (
    <TreasuryWorkspace>
      <PageHeader
        title="Comptabilité générale"
        subtitle="Tenue, analyses, contrôles, clôtures et échanges comptables traçables."
      />
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setTab} accent="lca" />
      {activeTab === "entries" ? (
        <AccountingEntriesPanel prefill={acquisitionToPrepare} />
      ) : activeTab === "analysis" ? (
        <AccountingAnalysisPanel />
      ) : activeTab === "complements" ? (
        <AccountingComplementsPanel />
      ) : activeTab === "controls" ? (
        <AccountingControlsPanel />
      ) : activeTab === "statements" ? (
        <AccountingStatementsPanel />
      ) : activeTab === "integrations" ? (
        <AccountingIntegrationsPanel />
      ) : activeTab === "schemes" ? (
        <AccountingSchemesPanel />
      ) : activeTab === "plan" ? (
        <AccountingSubtabs sections={[
          { id: "account-list", label: "Plan des comptes", content: <Plan /> },
          { id: "account-management", label: "Gestion des comptes comptables", content: <AccountManagement /> },
        ]} />
      ) : activeTab === "fiscal" ? (
        <Fiscal />
      ) : activeTab === "journals" ? (
        <AccountingSubtabs sections={[
          { id: "journal-list", label: "Journaux comptables", content: <Journals /> },
          { id: "journal-management", label: "Gestion des journaux", content: <JournalManagement /> },
        ]} />
      ) : activeTab === "mappings" ? (
        <AccountingSubtabs sections={[
          { id: "mapping-list", label: "Liaisons comptables", content: <Mappings /> },
          { id: "mapping-management", label: "Gestion des liaisons", content: <MappingManagement /> },
        ]} />
      ) : (
        <InternalStockValuation accountingOnly onPrepareEntry={acquisition=>{setAcquisitionToPrepare(acquisition);setTab('entries')}} />
      )}
    </TreasuryWorkspace>
  );
}
