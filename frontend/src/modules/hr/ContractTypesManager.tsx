import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type EmployeeContractType, useEmployeeContractTypesPageQuery } from '../../api/hrHooks';
import { apiRequest } from '../../services/apiClient';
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
  applicability: 'EMPLOYEE' | 'PROVIDER';
  providerServiceSubject: string;
  providerDurationValue: string;
  providerDurationUnit: 'DAY' | 'MONTH' | 'YEAR';
  providerCompensationMode: 'PERIODIC' | 'FIXED' | 'INSTALLMENTS';
  providerPeriodicity: 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  providerContractualAmount: string;
  providerPaymentTerms: string;
  providerSpecialConditions: string;
  providerInstallmentsTemplate: Array<{ offsetDays: string; amount: string; description: string }>;
  providerRequirements: Array<{ documentTypeId: string; stage: 'ACTIVATION' | 'PAYMENT'; required: boolean }>;
};
const empty = (): Form => ({ name: '', description: '', durationKind: 'INDEFINITE', standardDurationMonths: '', applicability: 'EMPLOYEE', providerServiceSubject: '', providerDurationValue: '', providerDurationUnit: 'MONTH', providerCompensationMode: 'FIXED', providerPeriodicity: 'MONTHLY', providerContractualAmount: '', providerPaymentTerms: '', providerSpecialConditions: '', providerInstallmentsTemplate: [], providerRequirements: [] });

export function ContractTypesManager({ concessionId, embedded = false }: { concessionId: string; embedded?: boolean }) {
  const canManage = useAuthStore(s => s.can('hr.contract.type.manage'));
  const toast = useUiStore(s => s.addToast);
  const qc = useQueryClient();
  const documentTypes = useQuery({ queryKey: ['hr', 'contract-types', 'provider-document-types'], queryFn: () => apiRequest<Array<{id:string;name:string;categoryCode:string}>>('/hr/contract-types/provider-document-types'), enabled: canManage });
  const [filters, setFilters] = useState({ page: 1, pageSize: 10, search: '', active: '', durationKind: '' });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeContractType | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [documentTypeId, setDocumentTypeId] = useState('');
  const [documentStage, setDocumentStage] = useState<'ACTIVATION' | 'PAYMENT'>('ACTIVATION');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const types = useEmployeeContractTypesPageQuery(concessionId, filters, canManage);
  const eligibleDocumentTypes = documentTypes.data ?? [];
  if (!canManage) return null;

  const reset = () => { setEditing(null); setForm(empty()); setError(''); };
  const edit = async (type: EmployeeContractType) => {
    if (type.applicability === 'BOTH') { setError('Ce modèle historique mixte doit être conservé. Créez un modèle par catégorie.'); return; }
    try {
    const detail = await apiRequest<EmployeeContractType>(`/hr/contract-types/${type.id}`);
    setEditing(detail);
    setForm({
      name: detail.name, description: detail.description ?? '', durationKind: detail.duration_kind,
      standardDurationMonths: detail.standard_duration_months == null ? '' : String(detail.standard_duration_months),
      applicability: detail.applicability as Form['applicability'],
      providerServiceSubject: detail.provider_service_subject ?? '', providerDurationValue: String(detail.provider_duration_value ?? ''),
      providerDurationUnit: detail.provider_duration_unit ?? 'MONTH', providerCompensationMode: detail.provider_compensation_mode ?? 'FIXED',
      providerPeriodicity: detail.provider_periodicity ?? 'MONTHLY', providerContractualAmount: String(detail.provider_contractual_amount ?? ''),
      providerPaymentTerms: detail.provider_payment_terms ?? '', providerSpecialConditions: detail.provider_special_conditions ?? '',
      providerInstallmentsTemplate: (detail.provider_installments_template ?? []).map(item => ({ offsetDays: String(item.offsetDays), amount: String(item.amount), description: item.description ?? '' })),
      providerRequirements: (detail.provider_requirements ?? []).map(item => ({ documentTypeId: item.documentTypeId, stage: item.stage, required: item.required })),
    });
    setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Chargement du modèle impossible.'); }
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
    if (pending || !form.name.trim()) return;
    setPending(true);
    const provider = form.applicability === 'PROVIDER';
    const payload = {
      name: form.name, description: form.description, durationKind: form.durationKind, applicability: form.applicability,
      standardDurationMonths: !provider && form.durationKind === 'FIXED_TERM' ? Number(form.standardDurationMonths) : null,
      ...(provider ? {
        providerServiceSubject: form.providerServiceSubject,
        providerDurationValue: form.durationKind === 'FIXED_TERM' ? Number(form.providerDurationValue) : null,
        providerDurationUnit: form.durationKind === 'FIXED_TERM' ? form.providerDurationUnit : null,
        providerCompensationMode: form.providerCompensationMode,
        providerPeriodicity: form.providerCompensationMode === 'PERIODIC' ? form.providerPeriodicity : null,
        providerContractualAmount: Number(form.providerContractualAmount), providerPaymentTerms: form.providerPaymentTerms,
        providerSpecialConditions: form.providerSpecialConditions,
        providerInstallmentsTemplate: form.providerCompensationMode === 'INSTALLMENTS' ? form.providerInstallmentsTemplate.map(item => ({ offsetDays: Number(item.offsetDays), amount: Number(item.amount), description: item.description })) : [],
        providerRequirements: form.providerRequirements,
      } : {}),
      ...(editing ? { isActive: editing.is_active } : { concessionId }),
    };
    const ok = await run(apiRequest(editing ? `/hr/contract-types/${editing.id}` : '/hr/contract-types', { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(payload) }).then(() => qc.invalidateQueries({ queryKey: ['hr', 'contract-types'] })), editing ? 'Modèle modifié' : 'Modèle créé');
    setPending(false);
    if (ok) reset();
  };
  const toggle = (type: EmployeeContractType) => run(apiRequest(`/hr/contract-types/${type.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !type.is_active }) }).then(() => qc.invalidateQueries({ queryKey: ['hr', 'contract-types'] })), type.is_active ? 'Modèle désactivé' : 'Modèle réactivé');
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
              <tr>{['Intitulé', 'Code', 'Catégorie de personnel', 'Durée', 'Rémunération', 'Statut', 'Actions'].map(title => <th key={title} scope="col" className="p-3">{title}</th>)}</tr>
            </thead>
            <tbody>
              {types.isPending && <tr><td colSpan={7} className="p-4 text-center" role="status">Chargement des contrats…</td></tr>}
              {types.isError && <tr><td colSpan={7} className="p-4 text-center text-red-700" role="alert">
                Impossible de charger les contrats. <Button size="xs" variant="outline" onClick={() => void types.refetch()}>Réessayer</Button>
              </td></tr>}
              {types.isSuccess && types.data.items.length === 0 && <tr><td colSpan={7} className="p-4 text-center text-slate-500">Aucun modèle de contrat ne correspond.</td></tr>}
              {types.data?.items.map(type => (
                <tr key={type.id} className="border-t">
                  <th className="p-3" scope="row">{type.name}{type.description && <small className="mt-1 block font-normal text-slate-500">{type.description}</small>}</th>
                  <td className="p-3">{type.code}{type.is_used && <small className="mt-1 block text-slate-500">Historique protégé</small>}</td>
                  <td className="p-3">{type.applicability === 'BOTH' ? 'Salarié et prestataire (historique)' : type.applicability === 'PROVIDER' ? 'Prestataire' : 'Salarié'}</td>
                  <td className="p-3">{type.duration_kind === 'FIXED_TERM' ? type.applicability === 'PROVIDER' ? `Déterminée · ${type.provider_duration_value ?? 'à configurer'} ${type.provider_duration_unit === 'DAY' ? 'jour(s)' : type.provider_duration_unit === 'YEAR' ? 'an(s)' : 'mois'}` : `Déterminée · ${type.standard_duration_months} mois` : 'Indéterminée'}</td>
                  <td className="p-3">{type.applicability === 'PROVIDER' && type.provider_compensation_mode ? `${type.provider_compensation_mode === 'PERIODIC' ? 'Par période' : 'Forfait global'} · ${new Intl.NumberFormat('fr-FR').format(type.provider_contractual_amount ?? 0)} FCFA` : '—'}</td>
                  <td className="p-3"><Badge variant={type.is_active ? 'success' : 'default'}>{type.is_active ? 'Actif' : 'Inactif'}</Badge></td>
                  <td className="p-3">
                    <details>
                      <summary className="cursor-pointer font-semibold" aria-label={`Actions pour ${type.name}`}>Actions</summary>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="xs" variant="outline" disabled={pending || type.applicability === 'BOTH'} onClick={() => void edit(type)}>Modifier</Button>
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
        <h4 className="text-sm font-bold">{editing ? `Modifier ${editing.name}` : 'Nouveau modèle de contrat'}</h4>
        <p className="text-xs text-slate-500">Le code est généré automatiquement à partir de l’intitulé.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">Intitulé *<input required maxLength={120} className={`${field} mt-1`} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
          <label className="text-xs font-semibold">Nature de la durée
            <select className={`${field} mt-1`} value={form.durationKind} onChange={e => setForm({ ...form, durationKind: e.target.value as Form['durationKind'], standardDurationMonths: e.target.value === 'INDEFINITE' ? '' : form.standardDurationMonths })}>
              <option value="INDEFINITE">Indéterminée</option><option value="FIXED_TERM">Déterminée</option>
            </select>
          </label>
          <label className="text-xs font-semibold">Catégorie de personnel *
            <select className={`${field} mt-1`} value={form.applicability} onChange={e => setForm({ ...empty(), name: form.name, description: form.description, applicability: e.target.value as Form['applicability'] })}>
              <option value="EMPLOYEE">Salarié</option><option value="PROVIDER">Prestataire</option>
            </select>
          </label>
          {form.durationKind === 'FIXED_TERM' && form.applicability === 'EMPLOYEE' && <label className="text-xs font-semibold">Durée standard (mois) *
            <input type="number" min="1" max="600" required className={`${field} mt-1`} value={form.standardDurationMonths} onChange={e => setForm({ ...form, standardDurationMonths: e.target.value })} />
          </label>}
          {form.durationKind === 'FIXED_TERM' && form.applicability === 'PROVIDER' && <div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold">Durée *<input type="number" min="1" required className={`${field} mt-1`} value={form.providerDurationValue} onChange={e => setForm({ ...form, providerDurationValue: e.target.value })} /></label><label className="text-xs font-semibold">Unité *<select className={`${field} mt-1`} value={form.providerDurationUnit} onChange={e => setForm({ ...form, providerDurationUnit: e.target.value as Form['providerDurationUnit'] })}><option value="DAY">Jour</option><option value="MONTH">Mois</option><option value="YEAR">Année</option></select></label></div>}
        </div>
        <label className="block text-xs font-semibold">Description
          <textarea maxLength={500} rows={3} className={`${field} mt-1`} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        </label>
        {form.applicability === 'PROVIDER' && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold">Objet de la prestation *<input required maxLength={190} className={`${field} mt-1`} value={form.providerServiceSubject} onChange={e => setForm({ ...form, providerServiceSubject: e.target.value })} /></label>
            <label className="text-xs font-semibold">Modalité de rémunération *<select className={`${field} mt-1`} value={form.providerCompensationMode} onChange={e => setForm({ ...form, providerCompensationMode: e.target.value as Form['providerCompensationMode'], providerInstallmentsTemplate: [] })}><option value="PERIODIC">Périodique</option><option value="FIXED">Forfaitaire</option><option value="INSTALLMENTS">Par échéances</option></select></label>
            <label className="text-xs font-semibold">{form.providerCompensationMode === 'PERIODIC' ? 'Montant par période (FCFA) *' : 'Montant forfaitaire global (FCFA) *'}<input required type="number" min="0.01" step="0.01" className={`${field} mt-1`} value={form.providerContractualAmount} onChange={e => setForm({ ...form, providerContractualAmount: e.target.value })} /></label>
            {form.providerCompensationMode === 'PERIODIC' && <label className="text-xs font-semibold">Périodicité *<select className={`${field} mt-1`} value={form.providerPeriodicity} onChange={e => setForm({ ...form, providerPeriodicity: e.target.value as Form['providerPeriodicity'] })}><option value="MONTHLY">Mensuelle</option><option value="QUARTERLY">Trimestrielle</option><option value="YEARLY">Annuelle</option></select></label>}
          </div>
          {form.providerCompensationMode === 'INSTALLMENTS' && <div className="rounded border bg-white p-3"><b className="text-xs">Échéancier du modèle</b><p className="text-xs text-slate-500">Le décalage est exprimé en jours après le début. La somme doit correspondre au forfait global.</p>{form.providerInstallmentsTemplate.map((item, index) => <div key={index} className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_2fr_auto]"><input aria-label={`Décalage de l’échéance ${index + 1}`} type="number" min="0" required className={field} value={item.offsetDays} onChange={e => setForm({ ...form, providerInstallmentsTemplate: form.providerInstallmentsTemplate.map((entry, i) => i === index ? { ...entry, offsetDays: e.target.value } : entry) })} /><input aria-label={`Montant de l’échéance ${index + 1}`} type="number" min="0.01" step="0.01" required className={field} value={item.amount} onChange={e => setForm({ ...form, providerInstallmentsTemplate: form.providerInstallmentsTemplate.map((entry, i) => i === index ? { ...entry, amount: e.target.value } : entry) })} /><input aria-label={`Description de l’échéance ${index + 1}`} maxLength={500} className={field} value={item.description} onChange={e => setForm({ ...form, providerInstallmentsTemplate: form.providerInstallmentsTemplate.map((entry, i) => i === index ? { ...entry, description: e.target.value } : entry) })} /><Button type="button" size="xs" variant="outline" onClick={() => setForm({ ...form, providerInstallmentsTemplate: form.providerInstallmentsTemplate.filter((_, i) => i !== index) })}>Retirer</Button></div>)}<Button type="button" size="xs" variant="outline" className="mt-2" onClick={() => setForm({ ...form, providerInstallmentsTemplate: [...form.providerInstallmentsTemplate, { offsetDays: '0', amount: '', description: '' }] })}>Ajouter une échéance</Button></div>}
          <label className="block text-xs font-semibold">Modalités de rémunération<textarea maxLength={4000} rows={2} className={`${field} mt-1`} value={form.providerPaymentTerms} onChange={e => setForm({ ...form, providerPaymentTerms: e.target.value })} /></label>
          <label className="block text-xs font-semibold">Conditions particulières<textarea maxLength={4000} rows={2} className={`${field} mt-1`} value={form.providerSpecialConditions} onChange={e => setForm({ ...form, providerSpecialConditions: e.target.value })} /></label>
          <div className="rounded border bg-white p-3"><b className="text-xs">Exigences documentaires</b><p className="text-xs text-slate-500">Types actifs et compatibles du référentiel Documents & GED.</p>{documentTypes.isError&&<p role="alert" className="text-xs text-red-700">Chargement des types documentaires impossible.</p>}<div className="mt-2 grid gap-2 sm:grid-cols-[2fr_1fr_auto]"><select aria-label="Type documentaire compatible" className={field} value={documentTypeId} onChange={e => setDocumentTypeId(e.target.value)}><option value="">Choisir un type</option>{eligibleDocumentTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select><select aria-label="Étape documentaire" className={field} value={documentStage} onChange={e => setDocumentStage(e.target.value as 'ACTIVATION' | 'PAYMENT')}><option value="ACTIVATION">À l’activation</option><option value="PAYMENT">Avant paiement</option></select><Button type="button" size="xs" variant="outline" disabled={!documentTypeId} onClick={() => { if (documentTypeId && !form.providerRequirements.some(item => item.documentTypeId === documentTypeId && item.stage === documentStage)) setForm({ ...form, providerRequirements: [...form.providerRequirements, { documentTypeId, stage: documentStage, required: true }] }); }}>Ajouter</Button></div>{form.providerRequirements.map((item, index) => <div key={`${item.documentTypeId}:${item.stage}`} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs"><span>{documentTypes.data?.find(type => type.id === item.documentTypeId)?.name ?? editing?.provider_requirements?.find(requirement => requirement.documentTypeId === item.documentTypeId)?.documentTypeName ?? 'Type historique'} · {item.stage === 'ACTIVATION' ? 'À l’activation' : 'Avant paiement'}</span><div className="flex items-center gap-2"><label><input type="checkbox" checked={item.required} onChange={e => setForm({ ...form, providerRequirements: form.providerRequirements.map((entry, i) => i === index ? { ...entry, required: e.target.checked } : entry) })} /> Obligatoire</label><Button type="button" size="xs" variant="outline" onClick={() => setForm({ ...form, providerRequirements: form.providerRequirements.filter((_, i) => i !== index) })}>Retirer</Button></div></div>)}</div>
        </>}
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
