import { useMemo, useState } from "react";
import {useQuery} from '@tanstack/react-query';
import { Download, Plus, RotateCcw } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { useAuthStore } from "../../stores/authStore";
import {
  useAccountingAccounts,
  useFiscalYears,
  useJournals,
} from "../../api/accountingHooks";
import {
  useCreateEntry,
  useEntries,
  useEntry,
  useEntryAction,
} from "../../api/accountingEntryHooks";
import { apiDownload,apiRequest } from "../../services/apiClient";
import { openOfficialPdf } from "../../services/businessPdf";
import { formatCurrency, formatDate } from "../../lib/utils";
import { financialStatusLabel } from "../../lib/userFacingLabels";
import { promptAction } from "../../components/ui/BusinessDialog";
import { ServerPagination } from "../../components/common/ServerPagination";
import type {StockAcquisition} from "../../api/hrHooks";
const emptyLine = () => ({
  accountId: "",
  label: "",
  debit: "0.00",
  credit: "0.00",
});
const num = (x: string) => Number(x) || 0;
export function AccountingEntriesPanel({prefill}:{prefill?:StockAcquisition|null}={}) {
  const can = useAuthStore((s) => s.can),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10),
    [selected, setSelected] = useState<string | null>(null),
    [creating, setCreating] = useState(Boolean(prefill)),
    [activePrefill,setActivePrefill]=useState(prefill),
    entries = useEntries(search, status, page, pageSize),
    detail = useEntry(selected),
    validate = useEntryAction(selected, "validate"),
    post = useEntryAction(selected, "post"),
    reverse = useEntryAction(selected, "reverse");
  const download = async (format: "csv" | "xlsx") => {
    const blob = await apiDownload(`/accounting/entries/export/${format}`),
      u = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = u;
    a.download = `ecritures-comptables.${format}`;
    a.click();
    URL.revokeObjectURL(u);
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {["DRAFT", "VALIDATED", "POSTED", "REVERSED"].map((x) => (
          <Card key={x}>
            <p className="text-xs text-slate-500">{financialStatusLabel(x)}</p>
            <p className="text-2xl font-black">
              {entries.data?.summary[x] ?? 0}
            </p>
          </Card>
        ))}
      </div>
      <Card>
        <div className="flex flex-wrap gap-2">
          <input
            className="rounded-lg border px-3 py-2"
            placeholder="Numéro, référence ou libellé"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            className="rounded-lg border px-3 py-2"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous les statuts</option>
            {["DRAFT", "VALIDATED", "POSTED", "REVERSED", "CANCELLED"].map(
              (x) => (
                <option key={x} value={x}>
                  {financialStatusLabel(x)}
                </option>
              ),
            )}
          </select>
          {can("accounting.entry.create") && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setCreating(true)}
            >
              Nouvelle écriture
            </Button>
          )}
          {can("accounting.entry.export") && (
            <>
              <Button
                variant="outline"
                icon={<Download className="h-4 w-4" />}
                onClick={() => download("xlsx")}
              >
                Excel
              </Button>
              <Button variant="outline" onClick={() => download("csv")}>
                CSV
              </Button>
            </>
          )}
        </div>
      </Card>
      {creating && <EntryForm prefill={activePrefill} close={() => {setCreating(false);setActivePrefill(null)}} />}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-slate-500">
                <th className="py-2">Numéro</th>
                <th>Date</th>
                <th>Journal</th>
                <th>Référence</th>
                <th>Libellé</th>
                <th>Agence</th>
                <th>Débit</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {entries.data?.items.map((x) => (
                <tr
                  key={x.id}
                  className="cursor-pointer border-b hover:bg-slate-50"
                  onClick={() => setSelected(x.id)}
                >
                  <td className="py-3 font-mono font-bold">
                    {x.entryNumber ?? (x.status === "DRAFT" ? "Brouillon" : "Non numérotée")}
                  </td>
                  <td>{formatDate(x.accountingDate)}</td>
                  <td>{x.journalCode}</td>
                  <td>{x.draftReference}</td>
                  <td>{x.label}</td>
                  <td>{x.agencyName ?? "Administration centrale"}</td>
                  <td>{formatCurrency(Number(x.totalDebit), "XAF")}</td>
                  <td>{financialStatusLabel(x.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!entries.data?.items.length && (
          <p className="py-8 text-center text-sm text-slate-500">
            Aucune écriture comptable ne correspond aux filtres.
          </p>
        )}
        <ServerPagination
          page={page}
          pageSize={pageSize}
          total={entries.data?.total ?? 0}
          loading={entries.isFetching}
          label="écriture(s)"
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </Card>
      {detail.data && (
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold">
                {detail.data.entry_number ?? detail.data.draft_reference} —{" "}
                {detail.data.label}
              </h3>
              <p className="text-xs text-slate-500">
                {financialStatusLabel(detail.data.status)} ·{" "}
                {formatDate(detail.data.accounting_date)}
              </p>
            </div>
            <div className="flex gap-2">
              {selected && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    void openOfficialPdf(
                      `/accounting/entries/${selected}/pdf`,
                      `piece-comptable-${selected}.pdf`,
                    )
                  }
                >
                  Pièce PDF
                </Button>
              )}
              {detail.data.status === "DRAFT" &&
                can("accounting.entry.validate") && (
                  <Button size="xs" onClick={() => validate.mutate({})}>
                    Valider
                  </Button>
                )}
              {detail.data.status === "VALIDATED" &&
                can("accounting.entry.post") && (
                  <Button size="xs" onClick={() => post.mutate({})}>
                    Comptabiliser
                  </Button>
                )}
              {detail.data.status === "POSTED" &&
                can("accounting.entry.reverse") && (
                  <Button
                    size="xs"
                    variant="outline"
                    icon={<RotateCcw className="h-3 w-3" />}
                    onClick={async () => {
                      const reason = await promptAction(
                        "Motif de la contrepassation",
                      );
                      if (reason)
                        reverse.mutate({
                          reason,
                          accountingDate: new Date().toISOString().slice(0, 10),
                        });
                    }}
                  >
                    Contrepasser
                  </Button>
                )}
            </div>
          </div>
          {detail.data.lines.map((x: any) => (
            <div
              key={x.id}
              className="grid grid-cols-4 gap-2 border-b py-2 text-sm"
            >
              <span>
                {x.accountNumber} — {x.accountLabel}
              </span>
              <span>{x.label}</span>
              <span className="text-right">
                Débit {formatCurrency(Number(x.debit), "XAF")}
              </span>
              <span className="text-right">
                Crédit {formatCurrency(Number(x.credit), "XAF")}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
function EntryForm({ close,prefill }: { close: () => void;prefill?:StockAcquisition|null }) {
  const activeAgency = useAuthStore((s) => s.currentAgency),
    create = useCreateEntry(),
    journals = useJournals(1, 100),
    years = useFiscalYears(),
    accounts = useAccountingAccounts({ pageSize: "100", status: "active" }),
    periods =
      years.data?.filter((x) => x.periodId && x.periodStatus === "OPEN") ?? [],
    [form, setForm] = useState({
      journalId: "",
      periodId: "",
      agencyId: activeAgency?.id ?? "",
      accountingDate: new Date().toISOString().slice(0, 10),
      reference: prefill?`ACQ-${prefill.id}`:"",
      label: prefill?`Acquisition interne — ${prefill.designation}`:"",
      currencyCode: "XAF",
      thirdPartyType: "",
      thirdPartyId: "",
      lines: prefill?.total_acquisition_cost?[{...emptyLine(),debit:String(prefill.total_acquisition_cost),label:prefill.designation},{...emptyLine(),credit:String(prefill.total_acquisition_cost),label:prefill.designation}]:[emptyLine(), emptyLine()],
    }),
    totals = useMemo(
      () => ({
        debit: form.lines.reduce((s, x) => s + num(x.debit), 0),
        credit: form.lines.reduce((s, x) => s + num(x.credit), 0),
      }),
      [form.lines],
    ),
    line = (i: number, key: string, value: string) =>
      setForm({
        ...form,
        lines: form.lines.map((x, n) => (n === i ? { ...x, [key]: value } : x)),
      });
  const hasThirdPartyAccount=form.lines.some(x=>accounts.data?.items.find(a=>a.id===x.accountId)?.accountClass===4);
  const thirdParties=useQuery({queryKey:['accounting','third-parties',form.thirdPartyType],queryFn:()=>apiRequest<Array<{id:string;code:string;name:string}>>(`/accounting/third-parties?type=${form.thirdPartyType}`),enabled:Boolean(form.thirdPartyType)});
  return (
    <Card>
      <h3 className="mb-3 font-bold">Nouvelle pièce comptable</h3>
      {prefill&&<p className="mb-3 text-xs text-slate-600">Préparation depuis l’acquisition {prefill.designation} · {formatCurrency(prefill.total_acquisition_cost??0,'XAF')}. Choisissez les comptes, le journal et la période selon votre décision comptable. Après création, associez ce brouillon depuis l’acquisition.</p>}
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          await create.mutateAsync(form);
          close();
        }}
      >
        <div className="grid gap-3 md:grid-cols-5">
          <label className="text-xs font-semibold">Journal
          <select
            required
            className="rounded-lg border p-2"
            value={form.journalId}
            onChange={(e) => setForm({ ...form, journalId: e.target.value })}
          >
            <option value="">Journal</option>
            {journals.data?.items
              .filter((x) => x.isActive)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.code} — {x.name}
                </option>
              ))}
          </select></label>
          <label className="text-xs font-semibold">Période comptable
          <select
            required
            className="rounded-lg border p-2"
            value={form.periodId}
            onChange={(e) => setForm({ ...form, periodId: e.target.value })}
          >
            <option value="">Période ouverte</option>
            {periods.map((x) => (
              <option key={x.periodId!} value={x.periodId!}>
                {x.code} — {x.periodName}
              </option>
            ))}
          </select></label>
          <label className="text-xs font-semibold">Date comptable
          <input
            required
            type="date"
            className="rounded-lg border p-2"
            value={form.accountingDate}
            onChange={(e) =>
              setForm({ ...form, accountingDate: e.target.value })
            }
          /></label>
          <label className="text-xs font-semibold">Référence
          <input
            required
            className="rounded-lg border p-2"
            placeholder="Référence"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
          /></label>
          <label className="text-xs font-semibold">Libellé de la pièce
          <input
            required
            className="rounded-lg border p-2"
            placeholder="Libellé de la pièce"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
          /></label>
          {hasThirdPartyAccount&&<><label className="text-xs font-semibold">Type de tiers
            <select className="rounded-lg border p-2" value={form.thirdPartyType} onChange={e=>setForm({...form,thirdPartyType:e.target.value,thirdPartyId:''})}><option value="">Aucun tiers</option><option value="CUSTOMER">Client</option><option value="SUPPLIER">Fournisseur</option></select>
          </label><label className="text-xs font-semibold">Tiers associé
            <select required={Boolean(form.thirdPartyType)} className="rounded-lg border p-2" disabled={!form.thirdPartyType} value={form.thirdPartyId} onChange={e=>setForm({...form,thirdPartyId:e.target.value})}><option value="">Choisir un tiers</option>{thirdParties.data?.map(x=><option key={x.id} value={x.id}>{x.code} — {x.name}</option>)}</select>
          </label></>}
        </div>
        {form.lines.map((x, i) => (
          <div
            key={i}
            className="grid gap-2 rounded-xl bg-slate-50 p-2 md:grid-cols-6"
          >
            <label className="text-xs font-semibold">Compte imputable
            <select
              required
              className="rounded-lg border p-2"
              value={x.accountId}
              onChange={(e) => line(i, "accountId", e.target.value)}
            >
              <option value="">Compte imputable</option>
              {accounts.data?.items
                .filter((a) => a.isPostable)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.number} — {a.label}
                  </option>
                ))}
            </select></label>
            <label className="text-xs font-semibold md:col-span-2">Libellé de ligne
            <input
              required
              className="rounded-lg border p-2 md:col-span-2"
              placeholder="Libellé de ligne"
              value={x.label}
              onChange={(e) => line(i, "label", e.target.value)}
            /></label>
            <label className="text-xs font-semibold">Débit (FCFA)
            <input
              className="rounded-lg border p-2"
              inputMode="decimal"
              placeholder="Débit"
              value={x.debit}
              onChange={(e) => line(i, "debit", e.target.value)}
            /></label>
            <label className="text-xs font-semibold">Crédit (FCFA)
            <input
              className="rounded-lg border p-2"
              inputMode="decimal"
              placeholder="Crédit"
              value={x.credit}
              onChange={(e) => line(i, "credit", e.target.value)}
            /></label>
            <Button type="button" size="xs" variant="outline" disabled={form.lines.length <= 2} onClick={() => setForm({ ...form, lines: form.lines.filter((_, index) => index !== i) })}>Retirer</Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setForm({ ...form, lines: [...form.lines, emptyLine()] })
            }
          >
            Ajouter une ligne
          </Button>
          <p
            className={`font-bold ${totals.debit === totals.credit && totals.debit > 0 ? "text-emerald-700" : "text-red-700"}`}
          >
            Débit {formatCurrency(totals.debit, "XAF")} · Crédit{" "}
            {formatCurrency(totals.credit, "XAF")} · Écart{" "}
            {formatCurrency(Math.abs(totals.debit - totals.credit), "XAF")}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={totals.debit !== totals.credit || totals.debit <= 0}
              loading={create.isPending}
            >
              Enregistrer le brouillon
            </Button>
          </div>
        </div>
        {create.error && (
          <p className="text-sm text-red-700">
            {create.error instanceof Error
              ? create.error?.message
              : "Erreur API"}
          </p>
        )}
      </form>
    </Card>
  );
}
