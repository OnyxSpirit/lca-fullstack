import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import { AccountingAccountSelect } from './AccountingAccountSelect';
import { useMemo, useState } from "react";
import {useQuery,useQueryClient} from '@tanstack/react-query';
import { Download, Plus, RotateCcw } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { useAuthStore } from "../../stores/authStore";
import {
  useFiscalYears,
  useJournals,
} from "../../api/accountingHooks";
import {
  useCreateEntry,
  useUpdateEntry,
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
type FormLine={accountId:string;label:string;debit:string;credit:string;dueDate?:string;accountNumber?:string;accountLabel?:string;accountClass?:number};
const emptyLine = ():FormLine => ({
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
    [editing,setEditing]=useState(false),
    [activePrefill,setActivePrefill]=useState(prefill),
    entries = useEntries(search, status, page, pageSize),
    detail = useEntry(selected),
    validate = useEntryAction(selected, "validate"),
    post = useEntryAction(selected, "post"),
    reverse = useEntryAction(selected, "reverse"),
    abandon = useEntryAction(selected, "abandon");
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
        <div className="flex flex-wrap items-end gap-3">
          <label className="block min-w-64 flex-1 text-xs font-semibold">Rechercher une écriture<input
            className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
            placeholder="Numéro, référence ou libellé"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          /></label>
          <label className="block min-w-44 text-xs font-semibold">État de l’écriture<select
            className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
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
          </select></label>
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
      {editing&&detail.data&&<EntryForm key={String(detail.data.id)} editing={detail.data} close={()=>setEditing(false)}/>}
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
        {entries.isPending && <p className="py-8 text-center text-sm text-slate-500">Chargement des écritures…</p>}
        {entries.error && <p role="alert" className="py-8 text-center text-sm text-red-700">{entries.error instanceof Error ? entries.error.message : "Chargement des écritures impossible."}</p>}
        {!entries.isPending && !entries.error && !entries.data?.items.length && (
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
              {detail.data.status === "DRAFT" && detail.data.source_type === "MANUAL" && can("accounting.entry.update") && <>
                <Button size="xs" variant="outline" onClick={()=>setEditing(true)}>Modifier le brouillon</Button>
                <Button size="xs" variant="danger" loading={abandon.isPending} onClick={async()=>{
                  const reason=await promptAction("Motif d’abandon du brouillon");
                  if(reason)abandon.mutate({reason,version:detail.data.version});
                }}>Abandonner le brouillon</Button>
              </>}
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
                Ligne n° {x.id} · {x.accountNumber} — {x.accountLabel}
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
function EntryForm({ close,prefill,editing }: { close: () => void;prefill?:StockAcquisition|null;editing?:any }) {
  const activeAgency = useAuthStore((s) => s.currentAgency),
    queryClient=useQueryClient(),
    create = useCreateEntry(),
    update = useUpdateEntry(editing?.id??null),
    journals = useJournals(1, 100),
    years = useFiscalYears(),
    periods =
      years.data?.filter((x) => x.periodId && x.periodStatus === "OPEN") ?? [],
    [regularization,setRegularization]=useState({kind:'',serviceStart:'',serviceEnd:'',plannedReversalDate:'',explanation:''}),
    [regularizationError,setRegularizationError]=useState(''),
    [regularizationPending,setRegularizationPending]=useState(false),
    [form, setForm] = useState({
      journalId: editing?String(editing.journal_id):"",
      periodId: editing?String(editing.period_id):"",
      agencyId: editing?String(editing.agency_id):activeAgency?.id ?? "",
      accountingDate: editing?String(editing.accounting_date).slice(0,10):new Date().toISOString().slice(0, 10),
      reference: editing?String(editing.draft_reference):prefill?`ACQ-${prefill.id}`:"",
      label: editing?String(editing.label):prefill?`Acquisition interne — ${prefill.designation}`:"",
      currencyCode: "XAF",
      externalReference: editing?.external_reference??"",
      version: editing?.version,
      thirdPartyType: editing?.third_party_type??"",
      thirdPartyId: editing?.third_party_id??"",
      lines: (editing?.lines?.map((line:any)=>({accountId:String(line.accountId),accountNumber:line.accountNumber,accountLabel:line.accountLabel,label:String(line.label),debit:String(line.debit),credit:String(line.credit),dueDate:line.dueDate?String(line.dueDate).slice(0,10):''})) as FormLine[]|undefined)??(prefill?.total_acquisition_cost?[{...emptyLine(),debit:String(prefill.total_acquisition_cost),label:prefill.designation},{...emptyLine(),credit:String(prefill.total_acquisition_cost),label:prefill.designation}]:[emptyLine(), emptyLine()]),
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
  const hasThirdPartyAccount=Boolean(editing?.third_party_id)||form.lines.some(x=>x.accountClass===4||x.accountNumber?.startsWith('4'));
  const thirdParties=useQuery({queryKey:['accounting','third-parties',form.thirdPartyType],queryFn:()=>apiRequest<Array<{id:string;code:string;name:string}>>(`/accounting/third-parties?type=${form.thirdPartyType}`),enabled:Boolean(form.thirdPartyType)});
  const formError=regularizationError||create.error||update.error;
  return (
    <Card>
      <h3 className="mb-3 font-bold">{editing?'Modifier le brouillon':'Nouvelle pièce comptable'}</h3>
      {prefill&&<p className="mb-3 text-xs text-slate-600">Préparation depuis l’acquisition {prefill.designation} · {formatCurrency(prefill.total_acquisition_cost??0,'XAF')}. Choisissez les comptes, le journal et la période selon votre décision comptable. Après création, associez ce brouillon depuis l’acquisition.</p>}
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          try{
            if(editing)await update.mutateAsync(form);
            else if(regularization.kind){
              setRegularizationPending(true);setRegularizationError('');
              try{await apiRequest('/accounting/regularizations',{method:'POST',body:JSON.stringify({...form,...regularization})});await queryClient.invalidateQueries({queryKey:['accounting','entries']});}
              catch(error){setRegularizationError(error instanceof Error?error.message:'Création de la régularisation impossible');return}
              finally{setRegularizationPending(false)}
            }else await create.mutateAsync(form);
            close();
          }catch{/* La notification d’erreur est émise par la mutation ; le formulaire reste ouvert. */}
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="block min-w-0 text-xs font-semibold">Journal
          <select
            required
            className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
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
          <label className="block min-w-0 text-xs font-semibold">Période comptable
          <select
            required
            className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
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
          <label className="block min-w-0 text-xs font-semibold">Date comptable
          <FrenchNativeDateField
            required
            className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
            value={form.accountingDate}
            onChange={(e) =>
              setForm({ ...form, accountingDate: e.target.value })
            }
          /></label>
          <label className="block min-w-0 text-xs font-semibold">Référence
          <input
            required
            className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
            placeholder="Référence"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
          /></label>
          <label className="block min-w-0 text-xs font-semibold">Libellé de la pièce
          <input
            required
            className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
            placeholder="Libellé de la pièce"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
          /></label>
          <label className="block min-w-0 text-xs font-semibold">Référence externe facultative
            <input className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={form.externalReference} onChange={e=>setForm({...form,externalReference:e.target.value})}/>
          </label>
          {hasThirdPartyAccount&&<><label className="block min-w-0 text-xs font-semibold">Type de tiers
            <select className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={form.thirdPartyType} onChange={e=>setForm({...form,thirdPartyType:e.target.value,thirdPartyId:''})}><option value="">Aucun tiers</option><option value="CUSTOMER">Client</option><option value="SUPPLIER">Fournisseur</option></select>
          </label><label className="block min-w-0 text-xs font-semibold">Tiers associé
            <select required={Boolean(form.thirdPartyType)} className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" disabled={!form.thirdPartyType} value={form.thirdPartyId} onChange={e=>setForm({...form,thirdPartyId:e.target.value})}><option value="">Choisir un tiers</option>{thirdParties.data?.map(x=><option key={x.id} value={x.id}>{x.code} — {x.name}</option>)}</select>
          </label></>}
          {!editing&&!prefill&&<><label className="block min-w-0 text-xs font-semibold">Régularisation comptable facultative
            <select className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={regularization.kind} onChange={e=>setRegularization({...regularization,kind:e.target.value})}><option value="">Écriture ordinaire</option><option value="PREPAID_EXPENSE">Charge constatée d’avance</option><option value="DEFERRED_REVENUE">Produit constaté d’avance</option><option value="ACCRUED_EXPENSE">Charge à payer</option><option value="ACCRUED_REVENUE">Produit à recevoir</option></select>
          </label>{regularization.kind&&<><label className="block min-w-0 text-xs font-semibold">Début de la prestation<FrenchNativeDateField required className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={regularization.serviceStart} onChange={e=>setRegularization({...regularization,serviceStart:e.target.value})}/></label><label className="block min-w-0 text-xs font-semibold">Fin de la prestation<FrenchNativeDateField required className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={regularization.serviceEnd} onChange={e=>setRegularization({...regularization,serviceEnd:e.target.value})}/></label><label className="block min-w-0 text-xs font-semibold">Date prévue de contrepassation<FrenchNativeDateField required className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={regularization.plannedReversalDate} onChange={e=>setRegularization({...regularization,plannedReversalDate:e.target.value})}/></label><label className="block min-w-0 text-xs font-semibold">Justification<input required maxLength={500} className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={regularization.explanation} onChange={e=>setRegularization({...regularization,explanation:e.target.value})}/></label></>}</>}
        </div>
        {form.lines.map((x, i) => (
          <div
            key={i}
            className="grid items-end gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-3"
          >
            <label className="block min-w-0 text-xs font-semibold">Compte imputable
            <AccountingAccountSelect required postableOnly className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" placeholder="Compte imputable" value={x.accountId} selectedLabel={x.accountNumber?`${x.accountNumber} — ${x.accountLabel??''}`:undefined} onChange={(accountId,account)=>setForm(previous=>({...previous,lines:previous.lines.map((item,index)=>index===i?{...item,accountId,accountNumber:account?.number,accountLabel:account?.label,accountClass:account?.accountClass}:item)}))}/></label>
            <label className="block min-w-0 text-xs font-semibold sm:col-span-2">Libellé de ligne
            <input
              required
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              placeholder="Libellé de ligne"
              value={x.label}
              onChange={(e) => line(i, "label", e.target.value)}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Débit (FCFA)
            <input
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              inputMode="decimal"
              placeholder="Débit"
              value={x.debit}
              onChange={(e) => line(i, "debit", e.target.value)}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Crédit (FCFA)
            <input
              className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2"
              inputMode="decimal"
              placeholder="Crédit"
              value={x.credit}
              onChange={(e) => line(i, "credit", e.target.value)}
            /></label>
            <label className="block min-w-0 text-xs font-semibold">Échéance facultative<FrenchNativeDateField className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={x.dueDate??''} onChange={e=>line(i,'dueDate',e.target.value)}/></label>
            <Button className="self-end justify-self-start" type="button" size="xs" variant="outline" disabled={form.lines.length <= 2} onClick={() => setForm({ ...form, lines: form.lines.filter((_, index) => index !== i) })}>Retirer</Button>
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
              loading={create.isPending||update.isPending||regularizationPending}
            >
              {editing?'Enregistrer les modifications':'Enregistrer le brouillon'}
            </Button>
          </div>
        </div>
        {formError && (
          <p className="text-sm text-red-700">
            {formError instanceof Error
              ? formError.message
              : "Erreur API"}
          </p>
        )}
      </form>
    </Card>
  );
}
