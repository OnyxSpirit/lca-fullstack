import { useState, type FormEvent } from 'react';
import { type EmployeeContractType, useEmployeeContractTypesPageQuery, useHrActions } from '../../api/hrHooks';
import { ServerPagination } from '../../components/common/ServerPagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';

const field = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs';
type Form = {
  name: string;
  description: string;
  durationKind: 'FIXED_TERM' | 'INDEFINITE';
  standardDurationMonths: string;
  applicability: 'EMPLOYEE' | 'PROVIDER' | 'BOTH';
};
const empty: Form = { name: '', description: '', durationKind: 'INDEFINITE', standardDurationMonths: '', applicability: 'EMPLOYEE' };

export function ContractTypesManager({ concessionId, embedded = false }: { concessionId: string; embedded?: boolean }) {
  const canManage = useAuthStore(s => s.can('hr.contract.type.manage'));
  const toast = useUiStore(s => s.addToast);
  const actions = useHrActions();
  const [filters, setFilters] = useState({ page: 1, pageSize: 10, search: '', active: '', durationKind: '' });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeContractType | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [error, setError] = useState('');
  const types = useEmployeeContractTypesPageQuery(concessionId, filters, canManage);
  const pending = actions.contractType.isPending;
  if (!canManage) return null;

  const reset = () => { setEditing(null); setForm(empty); setError(''); };
  const edit = (type: EmployeeContractType) => {
    setEditing(type);
    setForm({
      name: type.name,
      description: type.description ?? '',
      durationKind: type.duration_kind,
      standardDurationMonths: type.standard_duration_months == null ? '' : String(type.standard_duration_months),
      applicability: type.applicability,
    });
    setError('');
  };
  const run = async (operation: Promise<unknown>, title: string) => {
    try {
      await operation;
      toast({ type: 'success', title });
      setError('');
      return true;
    } catch (cause) {
      const description = cause instanceof Error ? cause.message : 'Erreur API';
      setError(description);
      toast({ type: 'error', title: 'Action impossible', description });
      return false;
    }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const standardDurationMonths = form.durationKind === 'FIXED_TERM' ? Number(form.standardDurationMonths) : null;
    if (pending || !form.name.trim() || standardDurationMonths === 0) return;
    const payload = { ...form, standardDurationMonths };
    const ok = await run(actions.contractType.mutateAsync(editing
      ? { ...payload, id: editing.id, isActive: editing.is_active }
      : { ...payload, concessionId }), editing ? 'Type de contrat modifié' : 'Type de contrat créé');
    if (ok) reset();
  };
  const toggle = (type: EmployeeContractType) => run(actions.contractType.mutateAsync({
    id: type.id,
    name: type.name,
    description: type.description ?? '',
    durationKind: type.duration_kind,
    standardDurationMonths: type.standard_duration_months,
    applicability: type.applicability,
    isActive: !type.is_active,
  }), type.is_active ? 'Type désactivé' : 'Type réactivé');
  const close = () => { if (!pending) { setOpen(false); reset(); } };

  const content = (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-3">
        <input aria-label="Rechercher un type de contrat" placeholder="Rechercher par nom ou code" maxLength={120} className={field} value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value, page: 1 })} />
        <select aria-label="Filtrer par statut" className={field} value={filters.active} onChange={e => setFilters({ ...filters, active: e.target.value, page: 1 })}>
          <option value="">Tous les statuts</option><option value="true">Actifs</option><option value="false">Inactifs</option>
        </select>
        <select aria-label="Filtrer par durée" className={field} value={filters.durationKind} onChange={e => setFilters({ ...filters, durationKind: e.target.value, page: 1 })}>
          <option value="">Toutes les durées</option><option value="FIXED_TERM">Durée déterminée</option><option value="INDEFINITE">Durée indéterminée</option>
        </select>
      </div>
      <div className="rounded-md border">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50">
              <tr>{['Intitulé', 'Code', 'Applicabilité', 'Durée', 'Statut', 'Actions'].map(title => <th key={title} scope="col" className="p-3">{title}</th>)}</tr>
            </thead>
            <tbody>
              {types.isPending && <tr><td colSpan={6} className="p-4 text-center" role="status">Chargement des contrats…</td></tr>}
              {types.isError && <tr><td colSpan={6} className="p-4 text-center text-red-700" role="alert">
                Impossible de charger les contrats. <Button size="xs" variant="outline" onClick={() => void types.refetch()}>Réessayer</Button>
              </td></tr>}
              {types.isSuccess && types.data.items.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-slate-500">Aucun type de contrat ne correspond.</td></tr>}
              {types.data?.items.map(type => (
                <tr key={type.id} className="border-t">
                  <th className="p-3" scope="row">{type.name}{type.description && <small className="mt-1 block font-normal text-slate-500">{type.description}</small>}</th>
                  <td className="p-3">{type.code}{type.is_used && <small className="mt-1 block text-slate-500">Historique protégé</small>}</td>
                  <td className="p-3">{type.applicability === 'BOTH' ? 'Salariés et prestataires' : type.applicability === 'PROVIDER' ? 'Prestataires' : 'Salariés'}</td>
                  <td className="p-3">{type.duration_kind === 'FIXED_TERM' ? `Déterminée · ${type.standard_duration_months} mois` : 'Indéterminée'}</td>
                  <td className="p-3"><Badge variant={type.is_active ? 'success' : 'default'}>{type.is_active ? 'Actif' : 'Inactif'}</Badge></td>
                  <td className="p-3">
                    <details>
                      <summary className="cursor-pointer font-semibold" aria-label={`Actions pour ${type.name}`}>Actions</summary>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="xs" variant="outline" disabled={pending} onClick={() => edit(type)}>Modifier</Button>
                        <Button size="xs" variant="outline" disabled={pending} onClick={() => void toggle(type)}>{type.is_active ? 'Désactiver' : 'Réactiver'}</Button>
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ServerPagination page={types.data?.page ?? filters.page} pageSize={filters.pageSize} total={types.data?.total ?? 0} loading={types.isFetching} label="types de contrats"
          onPageChange={page => setFilters({ ...filters, page })}
          onPageSizeChange={pageSize => setFilters({ ...filters, pageSize, page: 1 })} />
      </div>
      <form className="space-y-3 rounded-md bg-slate-50 p-4" onSubmit={submit}>
        <h4 className="text-sm font-bold">{editing ? `Modifier ${editing.name}` : 'Nouveau type de contrat'}</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">Intitulé *<input required maxLength={120} className={`${field} mt-1`} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
          <label className="text-xs font-semibold">Nature de la durée
            <select className={`${field} mt-1`} value={form.durationKind} onChange={e => setForm({ ...form, durationKind: e.target.value as Form['durationKind'], standardDurationMonths: e.target.value === 'INDEFINITE' ? '' : form.standardDurationMonths })}>
              <option value="INDEFINITE">Indéterminée</option><option value="FIXED_TERM">Déterminée</option>
            </select>
          </label>
          <label className="text-xs font-semibold">Applicable à *
            <select className={`${field} mt-1`} value={form.applicability} onChange={e => setForm({ ...form, applicability: e.target.value as Form['applicability'] })}>
              <option value="EMPLOYEE">Salariés</option><option value="PROVIDER">Prestataires</option><option value="BOTH">Salariés et prestataires</option>
            </select>
          </label>
          {form.durationKind === 'FIXED_TERM' && <label className="text-xs font-semibold">Durée standard (mois) *
            <input type="number" min="1" max="600" required className={`${field} mt-1`} value={form.standardDurationMonths} onChange={e => setForm({ ...form, standardDurationMonths: e.target.value })} />
          </label>}
        </div>
        <label className="block text-xs font-semibold">Description
          <textarea maxLength={500} rows={3} className={`${field} mt-1`} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        </label>
        {error && <p role="alert" className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          {editing && <Button type="button" variant="outline" onClick={reset}>Annuler la modification</Button>}
          <Button type="submit" loading={pending}>Enregistrer</Button>
        </div>
      </form>
    </div>
  );
  return embedded ? content : (
    <>
      <div className="flex justify-end"><Button size="xs" variant="outline" onClick={() => { reset(); setOpen(true); }}>Types de contrats</Button></div>
      <Modal isOpen={open} onClose={close} title="Types de contrats" description="Référentiel collectif de la concession." maxWidth="xl">{content}</Modal>
    </>
  );
}
