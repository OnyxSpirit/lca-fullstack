import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import { AccountingAccountSelect } from './AccountingAccountSelect';
import { useState } from "react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import {
  useAccountingAccountHistory,
  useAccountingJournalHistory,
  useAccountingMappingHistory,
  useAccountingAccounts,
  useMappings,
  useUpdateAccountingAccount,
  useUpdateJournal,
  useUpdateMapping,
  useJournals,
} from "../../api/accountingHooks";
import { useTreasuryAccounts } from "../../api/treasuryHooks";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { currencyLabel,formatDate,formatDateTime } from "../../lib/utils";
import { ServerPagination } from "../../components/common/ServerPagination";
import { ClientPagination } from "../../components/common/ClientPagination";
import { accountingCodeLabel } from "../../lib/userFacingLabels";
const field = "w-full rounded-lg border p-2 text-sm";
export function AccountManagement() {
  const can = useAuthStore((s) => s.can),
    toast = useUiStore((s) => s.addToast),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10),
    accounts = useAccountingAccounts({
      page: String(page),
      pageSize: String(pageSize),
    }),
    [editing, setEditing] = useState<any>(null),
    [historyId, setHistoryId] = useState(""),
    history = useAccountingAccountHistory(historyId),
    update = useUpdateAccountingAccount(editing?.id ?? "");
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const b = Object.fromEntries(new FormData(e.currentTarget).entries());
      await update.mutateAsync({
        label: b.label,
        isActive: b.isActive === "true",
        ...(b.isPostable == null ? {} : {isPostable:b.isPostable === "true"}),
      });
      setEditing(null);
      toast({ type: "success", title: "Compte modifié" });
    } catch { /* La mutation affiche l’erreur ; la saisie est conservée. */ }
  };
  return (
    <Card>
      <h3 className="mb-3 font-bold">Gestion des comptes comptables</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-sm">
          <thead>
            <tr>
              <th>Numéro</th>
              <th>Intitulé</th>
              <th>Nature</th>
              <th>Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {accounts.data?.items.map((x) => (
              <tr key={x.id} className="border-t">
                <td className="py-2 font-mono">{x.number}</td>
                <td>{x.label}</td>
                <td>
                  {x.isReference
                    ? "Référence protégée"
                    : x.isPostable
                      ? "Imputable"
                      : "Regroupement"}
                </td>
                <td>{x.isActive ? "Actif" : "Inactif"}</td>
                <td className="space-x-1 text-right">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setHistoryId(x.id)}
                  >
                    Historique
                  </Button>
                  {can("accounting.chart.manage") && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setEditing(x)}
                    >
                      Modifier
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ServerPagination
        page={page}
        pageSize={pageSize}
        total={accounts.data?.total ?? 0}
        loading={accounts.isFetching}
        label="compte(s)"
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Modifier le compte"
      >
        <form className="grid gap-3" onSubmit={save}>
          <label className="text-xs font-semibold">Intitulé du compte
          <input
            name="label"
            className={field}
            required
            disabled={editing?.isReference}
            defaultValue={editing?.label}
          /></label>
          {editing?.isReference && (
            <p className="text-xs text-amber-700">
              L’intitulé d’un compte de référence est protégé.
            </p>
          )}
          <label className="text-xs font-semibold">État du compte
          <select
            name="isActive"
            className={field}
            defaultValue={String(editing?.isActive)}
          >
            <option value="true">Actif</option>
            <option value="false">Inactif</option>
          </select></label>
          <label className="text-xs font-semibold">Nature du compte
            <select name="isPostable" className={field} defaultValue={String(editing?.isPostable)} disabled={editing?.isReference}>
              <option value="true">Compte imputable</option><option value="false">Compte de regroupement</option>
            </select>
          </label>
          <Button type="submit" loading={update.isPending}>
            Enregistrer
          </Button>
        </form>
      </Modal>
      <Modal
        isOpen={Boolean(historyId)}
        onClose={() => setHistoryId("")}
        title="Historique du compte"
      >
        <ClientPagination
          items={history.data ?? []}
          label="modification(s)"
          render={(items) =>
            items.map((x: any) => (
              <div key={x.id} className="border-t py-2 text-xs">
                <b>{x.action}</b> · {formatDate(x.createdAt)} · utilisateur{" "}
                {x.userId}
              </div>
            ))
          }
        />
        {!history.data?.length && (
          <p className="text-sm text-slate-500">Aucun historique.</p>
        )}
      </Modal>
    </Card>
  );
}
export function JournalManagement() {
  const can = useAuthStore((s) => s.can),
    toast = useUiStore((s) => s.addToast),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10),
    journals = useJournals(page, pageSize),
    [editing, setEditing] = useState<any>(null),
    [historyId, setHistoryId] = useState(""),
    history = useAccountingJournalHistory(historyId),
    update = useUpdateJournal(editing?.id ?? "");
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const b = Object.fromEntries(new FormData(e.currentTarget).entries());
      await update.mutateAsync({
        code: b.code,
        name: b.name,
        journalType: b.journalType,
        isActive: b.isActive === "true",
      });
      setEditing(null);
      toast({ type: "success", title: "Journal modifié" });
    } catch { /* La mutation affiche l’erreur ; la saisie est conservée. */ }
  };
  return (
    <Card>
      <h3 className="mb-3 font-bold">Gestion des journaux</h3>
      {journals.data?.items.map((x) => (
        <div
          key={x.id}
          className="flex items-center justify-between border-t py-2 text-sm"
        >
          <span>
            <b>{x.code}</b> — {x.name} · {accountingCodeLabel(x.journalType)} ·{" "}
            {x.isActive ? "Actif" : "Inactif"}
          </span>
          <div className="flex gap-1">
            <Button size="xs" variant="outline" onClick={() => setHistoryId(x.id)}>Historique</Button>
            {can("accounting.journal.manage") && (
              <Button size="xs" variant="outline" onClick={() => setEditing(x)}>
                Modifier
              </Button>
            )}
          </div>
        </div>
      ))}
      <ServerPagination
        page={page}
        pageSize={pageSize}
        total={journals.data?.total ?? 0}
        loading={journals.isFetching}
        label="journal(aux)"
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />
      <Modal isOpen={Boolean(historyId)} onClose={() => setHistoryId("")} title="Historique du journal">
        <ClientPagination items={history.data ?? []} label="événement(s)" render={items => items.map((event: any) => <div key={event.id} className="border-b py-2 text-sm">
          <b>{event.action === "CREATE" ? "Création" : event.action === "UPDATE" ? "Modification" : "Événement comptable"}</b> · {formatDateTime(event.createdAt)} · {`${event.firstName ?? ""} ${event.lastName ?? ""}`.trim() || `Utilisateur n° ${event.userId}`}
          {event.oldValues&&<p>Avant : {event.oldValues.code} — {event.oldValues.name} · {accountingCodeLabel(event.oldValues.journal_type)} · {event.oldValues.is_active?'Actif':'Inactif'}.</p>}
          {event.newValues&&<p>Après : {event.newValues.code} — {event.newValues.name} · {accountingCodeLabel(event.newValues.journalType)} · {event.newValues.isActive===false?'Inactif':'Actif'}.</p>}
        </div>)} />
        {!history.isLoading && !history.data?.length && <p className="text-sm text-slate-500">Aucun historique enregistré.</p>}
      </Modal>
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Modifier le journal"
      >
        <form className="grid gap-3" onSubmit={save}>
          <label className="text-xs font-semibold">Code du journal
          <input
            name="code"
            required
            className={field}
            defaultValue={editing?.code}
          /></label>
          <label className="text-xs font-semibold">Intitulé du journal
          <input
            name="name"
            required
            className={field}
            defaultValue={editing?.name}
          /></label>
          <label className="text-xs font-semibold">Type de journal
          <select
            name="journalType"
            className={field}
            defaultValue={editing?.journalType}
          >
            {[
              "SALES",
              "PURCHASES",
              "BANK",
              "CASH",
              "MISCELLANEOUS",
              "OPENING",
            ].map((x) => (
              <option key={x} value={x}>{accountingCodeLabel(x)}</option>
            ))}
          </select></label>
          <label className="text-xs font-semibold">État du journal
          <select
            name="isActive"
            className={field}
            defaultValue={String(editing?.isActive)}
          >
            <option value="true">Actif</option>
            <option value="false">Inactif</option>
          </select></label>
          <Button type="submit" loading={update.isPending}>
            Enregistrer
          </Button>
        </form>
      </Modal>
    </Card>
  );
}
export function MappingManagement() {
  const can = useAuthStore((s) => s.can),
    toast = useUiStore((s) => s.addToast),
    mappings = useMappings(),
    treasury = useTreasuryAccounts(),
    [editing, setEditing] = useState<any>(null),
    [mappingAccountId,setMappingAccountId]=useState(''),
    [historyId, setHistoryId] = useState(""),
    history = useAccountingMappingHistory(historyId),
    [search, setSearch] = useState(""),
    update = useUpdateMapping(editing?.id ?? "");
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const b = Object.fromEntries(new FormData(e.currentTarget).entries());
      await update.mutateAsync({
        treasuryAccountId: b.treasuryAccountId,
        accountingAccountId: b.accountingAccountId,
        effectiveFrom: b.effectiveFrom,
        isActive: b.isActive === "true",
      });
      setEditing(null);
      toast({ type: "success", title: "Liaison modifiée" });
    } catch { /* La mutation affiche l’erreur ; la saisie est conservée. */ }
  };
  return (
    <Card>
      <h3 className="mb-3 font-bold">
        Gestion des liaisons Trésorerie ↔ Comptabilité
      </h3>
      <label className="text-xs font-semibold">Rechercher une liaison<input className={`${field} mb-3`} placeholder="Rechercher un compte ou une agence" value={search} onChange={event => setSearch(event.target.value)}/></label>
      <ClientPagination items={(mappings.data??[]).filter(x=>`${x.treasuryAccountName} ${x.accountingNumber} ${x.accountingLabel} ${x.agencyName??''}`.toLowerCase().includes(search.trim().toLowerCase()))} label="liaison(s) comptable(s)" render={items=>items.map((x) => (
        <div
          key={x.id}
          className="flex items-center justify-between border-t py-2 text-sm"
        >
          <span>
            <b>{x.treasuryAccountName}</b> → {x.accountingNumber} —{" "}
            {x.accountingLabel} · {x.isActive ? "Active" : "Inactive"}
          </span>
          <div className="flex gap-1">
            <Button size="xs" variant="outline" onClick={() => setHistoryId(x.id)}>Historique</Button>
            {can("accounting.mapping.manage") && (
              <Button size="xs" variant="outline" onClick={() => {setEditing(x);setMappingAccountId(x.accountingAccountId)}}>
                Modifier
              </Button>
            )}
          </div>
        </div>
      ))}/>
      <Modal isOpen={Boolean(historyId)} onClose={() => setHistoryId("")} title="Historique de la liaison">
        <ClientPagination items={history.data ?? []} label="événement(s)" render={items => items.map((event: any) => <div key={event.id} className="border-b py-2 text-sm">
          <b>{event.action === "CREATE" ? "Création" : event.action === "UPDATE" ? "Modification" : "Événement comptable"}</b> · {formatDateTime(event.createdAt)} · {`${event.firstName ?? ""} ${event.lastName ?? ""}`.trim() || `Utilisateur n° ${event.userId}`}
          {event.oldValues && <p>Avant : compte de trésorerie n° {event.oldValues.treasury_account_id ?? "—"} → compte comptable n° {event.oldValues.accounting_account_id ?? "—"}, prise d’effet le {event.oldValues.effective_from ? formatDate(event.oldValues.effective_from) : "—"}.</p>}
          {event.newValues && <p>Après : compte de trésorerie n° {event.newValues.treasuryAccountId ?? "—"} → compte comptable n° {event.newValues.accountingAccountId ?? "—"}, prise d’effet le {event.newValues.effectiveFrom ? formatDate(event.newValues.effectiveFrom) : "—"}.</p>}
        </div>)} />
        {!history.isLoading && !history.data?.length && <p className="text-sm text-slate-500">Aucun historique enregistré.</p>}
      </Modal>
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Modifier la liaison"
      >
        <form key={editing?.id} className="grid gap-3" onSubmit={save}>
          <label className="text-xs font-semibold">Compte de trésorerie
          <select
            name="treasuryAccountId"
            className={field}
            defaultValue={editing?.treasuryAccountId}
          >
            {editing && <option value={editing.treasuryAccountId}>{editing.treasuryAccountName} · {currencyLabel(editing.currencyCode)}{treasury.data?.some(x => x.id === editing.treasuryAccountId) ? "" : " (compte existant)"}</option>}
            {treasury.data?.filter(x => x.id !== editing?.treasuryAccountId).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {currencyLabel(x.currency_code)}
              </option>
            ))}
          </select></label>
          <label className="text-xs font-semibold">Compte comptable
            <AccountingAccountSelect name="accountingAccountId" required postableOnly classFilter="5" className={field} placeholder="Compte comptable de classe 5" value={mappingAccountId} selectedLabel={editing?`${editing.accountingNumber} — ${editing.accountingLabel}`:undefined} onChange={setMappingAccountId}/>
          </label>
          <label className="text-xs font-semibold">Date de prise d’effet
          <FrenchNativeDateField
            name="effectiveFrom"
            required
            className={field}
            defaultValue={editing?.effectiveFrom?.slice(0, 10)}
          /></label>
          <label className="text-xs font-semibold">État de la liaison
          <select
            name="isActive"
            className={field}
            defaultValue={String(editing?.isActive)}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select></label>
          <Button type="submit" loading={update.isPending}>
            Enregistrer
          </Button>
        </form>
      </Modal>
    </Card>
  );
}
