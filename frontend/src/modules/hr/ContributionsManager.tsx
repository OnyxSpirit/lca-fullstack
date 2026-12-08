import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { type ContributionType, type Employee, type EmployeeContributionAssignment, useContributionTypesQuery, useEmployeeContributionsQuery } from '../../api/hrHooks';
import { apiRequest } from '../../services/apiClient';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { canCancelAssignment, canDeleteAssignment } from './contributionAssignmentActions';
import { useClientPagination } from '../../components/common/ClientPagination';
import { formatDate } from '../../lib/utils';

const field = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs';
const today = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
const money = (value: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);
type Mode = 'EMPLOYEE' | 'EMPLOYER' | 'SHARED';
type Split = { mode: Mode | ''; employeeShare: string; employerShare: string };
type Form = { label: string; description: string; calculationMode: 'FIXED' | 'PERCENTAGE'; calculationValue: string; calculationBase: 'BASE_SALARY' | 'GROSS_REMUNERATION'; periodicity: 'MONTHLY' | 'ONE_TIME' } & Split;
const initial = (): Form => ({ label: '', description: '', calculationMode: 'FIXED', calculationValue: '', calculationBase: 'BASE_SALARY', periodicity: 'MONTHLY', mode: '', employeeShare: '50', employerShare: '50' });
const baseLabel = (value: string | null) => value === 'BASE_SALARY' ? 'Salaire de base' : value === 'GROSS_REMUNERATION' ? 'Salaire brut' : '—';
const modeLabel = (mode: Mode | null | '') => mode === 'EMPLOYEE' ? 'À la charge du salarié' : mode === 'EMPLOYER' ? 'À la charge de l’employeur' : mode === 'SHARED' ? 'Prise en charge partagée' : 'À configurer';
const shortMode = (mode: Mode | null) => mode === 'EMPLOYEE' ? 'Salarié' : mode === 'EMPLOYER' ? 'Employeur' : mode === 'SHARED' ? 'Partagée' : 'À configurer';
const periodicityLabel = (value: string) => value === 'MONTHLY' ? 'Mensuelle' : 'Ponctuelle';
const amountLabel = (type: ContributionType) => type.calculation_mode === 'FIXED' ? `${money(type.calculation_value)} FCFA` : `${type.calculation_value} % du ${baseLabel(type.calculation_base).toLowerCase()}`;
const validPercent = (value: string) => /^(?:\d{1,2}(?:\.\d{1,2})?|100(?:\.0{1,2})?)$/.test(value);
const validSplit = (split: Split) => split.mode !== '' && (split.mode !== 'SHARED' || validPercent(split.employeeShare) && validPercent(split.employerShare) && Number(split.employeeShare) > 0 && Number(split.employerShare) > 0 && Math.round((Number(split.employeeShare) + Number(split.employerShare)) * 100) === 10000);
const percent = (value: number) => String(Math.round(value * 100) / 100);
const defaultSplit = (type: ContributionType): Split => ({ mode: type.default_allocation_mode ?? '', employeeShare: percent(type.default_employee_share_percent ?? 50), employerShare: percent(100 - (type.default_employee_share_percent ?? 50)) });
const allocationBody = (split: Split) => ({ allocationMode: split.mode, employeeSharePercent: split.mode === 'SHARED' ? Number(split.employeeShare) : split.mode === 'EMPLOYEE' ? 100 : 0, employerSharePercent: split.mode === 'SHARED' ? Number(split.employerShare) : split.mode === 'EMPLOYEE' ? 0 : 100 });
const shareOf = (mode: Mode | null, employeeShare: number | null) => mode === 'EMPLOYEE' ? 100 : mode === 'EMPLOYER' ? 0 : mode === 'SHARED' ? Number(employeeShare) : null;
const preview = (amount: number, share: number) => { const cents = Math.round(amount * 100), employee = Math.round(cents * share / 100); return { employee: employee / 100, employer: (cents - employee) / 100, total: cents / 100 }; };

function SplitFields({ split, onChange }: { split: Split; onChange: (value: Split) => void }) {
  const change = (part: 'employeeShare' | 'employerShare', value: string) => {
    const other = part === 'employeeShare' ? 'employerShare' : 'employeeShare';
    onChange({ ...split, [part]: value, [other]: validPercent(value) ? percent(100 - Number(value)) : split[other] });
  };
  return <>
    <label className="text-xs">Mode de prise en charge *<select className={field} value={split.mode} onChange={event => onChange({ ...split, mode: event.target.value as Split['mode'] })}><option value="">Sélectionner un mode</option><option value="EMPLOYEE">À la charge du salarié</option><option value="EMPLOYER">À la charge de l’employeur</option><option value="SHARED">Prise en charge partagée</option></select></label>
    {split.mode === 'SHARED' && <><label className="text-xs">Part salariale (%) *<input type="number" min="0.01" max="99.99" step="0.01" className={field} value={split.employeeShare} onChange={event => change('employeeShare', event.target.value)} /></label><label className="text-xs">Part patronale (%) *<input type="number" min="0.01" max="99.99" step="0.01" className={field} value={split.employerShare} onChange={event => change('employerShare', event.target.value)} /></label></>}
    {split.mode !== '' && <p className="self-end text-xs text-slate-600">Salarié : {split.mode === 'EMPLOYEE' ? 100 : split.mode === 'EMPLOYER' ? 0 : split.employeeShare} % · Employeur : {split.mode === 'EMPLOYEE' ? 0 : split.mode === 'EMPLOYER' ? 100 : split.employerShare} %</p>}
  </>;
}

export function ContributionsManager({ employee }: { employee?: Employee }) {
  const can = useAuthStore(state => state.can), toast = useUiStore(state => state.addToast), qc = useQueryClient();
  const types = useContributionTypesQuery(can('hr.contribution.view') || can('hr.contribution.manage') || can('hr.contribution.assign'), Boolean(employee));
  const assigned = useEmployeeContributionsQuery(employee?.id, Boolean(employee) && can('hr.contribution.view'));
  const [form, setForm] = useState<Form>(initial()), [editing, setEditing] = useState<ContributionType | null>(null), [saving, setSaving] = useState(false);
  const [selectedTypeId, setSelectedTypeId] = useState(''), [assignmentSplit, setAssignmentSplit] = useState<Split>({ mode: '', employeeShare: '50', employerShare: '50' }), [customized, setCustomized] = useState(false);
  const [effectiveStart, setEffectiveStart] = useState(today()), [effectiveEnd, setEffectiveEnd] = useState('');
  const [editingAssignment, setEditingAssignment] = useState<EmployeeContributionAssignment | null>(null), [editSplit, setEditSplit] = useState<Split>({ mode: '', employeeShare: '50', employerShare: '50' });
  const [confirmation, setConfirmation] = useState<{ action: 'cancel' | 'delete'; item: EmployeeContributionAssignment } | null>(null);
  const selected = types.data?.find(type => type.id === selectedTypeId);
  const assignedPage = useClientPagination(assigned.data ?? [], undefined, 'affectation(s)');
  const typesPage = useClientPagination(types.data ?? [], undefined, 'cotisation(s)');
  const run = async (job: () => Promise<unknown>, title: string) => {
    setSaving(true);
    try {
      await job();
      await qc.invalidateQueries({ queryKey: ['hr', 'contribution-types'] });
      if (employee) await qc.invalidateQueries({ queryKey: ['hr', 'employee', employee.id, 'contributions'] });
      toast({ type: 'success', title }); return true;
    } catch (error) {
      toast({ type: 'error', title: 'Action impossible', description: error instanceof Error ? error.message : 'Erreur API' }); return false;
    } finally { setSaving(false); }
  };
  if (!types.isSuccess && types.isLoading) return <p className="text-xs text-slate-500">Chargement des cotisations…</p>;
  if (types.isError) return <p className="text-xs text-red-700">Chargement des cotisations impossible.</p>;

  if (employee) {
    const active = types.data?.filter(type => type.is_active) ?? [];
    const assignmentPreview = selected?.calculation_mode === 'FIXED' && validSplit(assignmentSplit)
      ? preview(selected.calculation_value, assignmentSplit.mode === 'EMPLOYEE' ? 100 : assignmentSplit.mode === 'EMPLOYER' ? 0 : Number(assignmentSplit.employeeShare))
      : null;
    const choose = (typeId: string) => { const type = active.find(item => item.id === typeId); setSelectedTypeId(typeId); setAssignmentSplit(type ? defaultSplit(type) : { mode: '', employeeShare: '50', employerShare: '50' }); setCustomized(false); };
    const assign = async () => {
      const body = { contributionTypeId: selectedTypeId, effectiveStart, effectiveEnd: effectiveEnd || null, ...(customized || !selected?.default_allocation_mode ? allocationBody(assignmentSplit) : {}) };
      const ok = await run(() => apiRequest(`/hr/employees/${employee.id}/contributions`, { method: 'POST', body: JSON.stringify(body) }), 'Cotisation affectée');
      if (ok) { choose(''); setEffectiveStart(today()); setEffectiveEnd(''); }
    };
    const end = (assignmentId: string) => void run(() => apiRequest(`/hr/employees/${employee.id}/contributions/${assignmentId}/end`, { method: 'PATCH', body: JSON.stringify({ effectiveEnd: today() }) }), 'Affectation terminée');
    const updateAllocation = async (useDefault: boolean) => {
      if (!editingAssignment) return;
      const body = useDefault ? { useDefault: true } : allocationBody(editSplit);
      const ok = await run(() => apiRequest(`/hr/employees/${employee.id}/contributions/${editingAssignment.id}/allocation`, { method: 'PATCH', body: JSON.stringify(body) }), useDefault ? 'Répartition par défaut rétablie' : 'Répartition personnalisée');
      if (ok) setEditingAssignment(null);
    };
    const confirmAction = async () => {
      if (!confirmation) return;
      const { action, item } = confirmation;
      const ok = await run(() => apiRequest(`/hr/employees/${employee.id}/contributions/${item.id}${action === 'cancel' ? '/cancel' : ''}`, { method: action === 'cancel' ? 'POST' : 'DELETE' }), action === 'cancel' ? 'Affectation annulée' : 'Affectation supprimée');
      if (ok) { setConfirmation(null); setEditingAssignment(null); }
    };
    return <section className="space-y-3">
      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Cotisations affectées</h4>
      {can('hr.contribution.assign') && <div className="grid gap-3 rounded bg-slate-50 p-3 sm:grid-cols-2">
        <label className="text-xs">Cotisation *<select className={field} value={selectedTypeId} onChange={event => choose(event.target.value)}><option value="">Sélectionner une cotisation active</option>{active.map(type => <option key={type.id} value={type.id}>{type.code} · {type.label}</option>)}</select></label>
        {selected && <p className="rounded border p-2 text-xs sm:col-span-2"><b>{selected.label}</b> · {amountLabel(selected)} · {periodicityLabel(selected.periodicity)} · défaut : {modeLabel(selected.default_allocation_mode)}{selected.description && <span className="block">{selected.description}</span>}</p>}
        {selected && <><SplitFields split={assignmentSplit} onChange={value => { setAssignmentSplit(value); setCustomized(true); }} />{selected.default_allocation_mode && customized && <div className="self-end"><Button size="xs" variant="outline" onClick={() => { setAssignmentSplit(defaultSplit(selected)); setCustomized(false); }}>Rétablir la répartition par défaut</Button></div>}<p className="text-xs sm:col-span-2">{customized || !selected.default_allocation_mode ? 'Configuration personnalisée pour cet employé' : 'Configuration par défaut du référentiel'}</p>{assignmentPreview && <p className="rounded border bg-white p-2 text-xs sm:col-span-2">Aperçu : part salariale {money(assignmentPreview.employee)} FCFA · part patronale {money(assignmentPreview.employer)} FCFA · total {money(assignmentPreview.total)} FCFA</p>}</>}
        <label className="text-xs">Début d’application *<FrenchNativeDateField className={field} value={effectiveStart} onChange={event => setEffectiveStart(event.target.value)} /></label>
        <label className="text-xs">Fin d’application facultative<FrenchNativeDateField min={effectiveStart} className={field} value={effectiveEnd} onChange={event => setEffectiveEnd(event.target.value)} /></label>
        <div className="flex justify-end sm:col-span-2"><Button size="xs" loading={saving} disabled={!selectedTypeId || !validSplit(assignmentSplit) || !effectiveStart || Boolean(effectiveEnd && effectiveEnd < effectiveStart)} onClick={() => void assign()}>Affecter la cotisation</Button></div>
      </div>}
      {assigned.isError && <p role="alert" className="text-xs text-red-700">Chargement des affectations impossible.</p>}
      {assigned.isSuccess && !assigned.data.length && <p className="rounded bg-slate-50 p-3 text-center text-xs text-slate-500">Aucune cotisation affectée.</p>}
      {assigned.isSuccess && Boolean(assigned.data.length) && <div className="divide-y rounded border">{assignedPage.visible.map(item => <div key={item.id} className="space-y-2 p-3 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><div><b>{item.code} · {item.label}</b><p>{amountLabel(item)} · {periodicityLabel(item.periodicity)} · {modeLabel(item.allocation_mode)} ({shareOf(item.allocation_mode, item.employee_share_percent)} % salarié / {100 - (shareOf(item.allocation_mode, item.employee_share_percent) ?? 0)} % employeur)</p><p>{item.allocation_origin === 'CUSTOM' ? 'Configuration personnalisée' : item.allocation_origin === 'DEFAULT' ? 'Configuration par défaut du référentiel pour les nouvelles préparations' : 'Configuration historique'} · Du {formatDate(item.effective_start)} au {item.effective_end ? formatDate(item.effective_end) : 'sans fin'}{!item.is_active && ' · référentiel désactivé'}</p></div><div className="flex items-center gap-2">{item.status === 'CANCELLED' ? <Badge variant="danger">Annulée</Badge> : item.effective_start <= today() && (!item.effective_end || item.effective_end >= today()) && <Badge variant="success">En cours</Badge>}{can('hr.contribution.assign') && item.status === 'ACTIVE' && (!item.effective_end || item.effective_end >= today()) && <Button size="xs" variant="outline" onClick={() => { setEditingAssignment(item); setEditSplit({ mode: item.allocation_mode, employeeShare: percent(item.employee_share_percent), employerShare: percent(100 - item.employee_share_percent) }); }}>Répartition</Button>}{canCancelAssignment(item, can('hr.contribution.assign'), today()) && <Button size="xs" variant="outline" onClick={() => setConfirmation({ action: 'cancel', item })}>Annuler</Button>}{canDeleteAssignment(item, can('hr.contribution.assign')) && <Button size="xs" variant="outline" onClick={() => setConfirmation({ action: 'delete', item })}>Supprimer</Button>}{can('hr.contribution.assign') && item.status === 'ACTIVE' && item.effective_start <= today() && (!item.effective_end || item.effective_end > today()) && <Button size="xs" variant="outline" loading={saving} onClick={() => end(item.id)}>Terminer aujourd’hui</Button>}</div></div>{editingAssignment?.id === item.id && item.status === 'ACTIVE' && <div className="grid gap-2 rounded bg-slate-50 p-2 sm:grid-cols-2"><SplitFields split={editSplit} onChange={setEditSplit} /><div className="flex flex-wrap gap-2 sm:col-span-2"><Button size="xs" disabled={!validSplit(editSplit)} loading={saving} onClick={() => void updateAllocation(false)}>Enregistrer la personnalisation</Button>{item.default_allocation_mode && <Button size="xs" variant="outline" loading={saving} onClick={() => void updateAllocation(true)}>Rétablir la répartition par défaut</Button>}<Button size="xs" variant="outline" onClick={() => setEditingAssignment(null)}>Annuler</Button></div></div>}</div>)}</div>}{assigned.isSuccess && Boolean(assigned.data.length) && assignedPage.controls}
      <Modal isOpen={Boolean(confirmation)} onClose={() => { if (!saving) setConfirmation(null); }} title={confirmation?.action === 'cancel' ? 'Annuler l’affectation' : 'Supprimer l’affectation'}><p className="text-sm">{confirmation?.action === 'cancel' ? 'Cette affectation sera exclue des prochaines préparations salariales. Les rémunérations déjà préparées seront conservées.' : 'Cette affectation annulée sera retirée de la liste. Les traces et les rémunérations historiques seront conservées.'}</p><div className="mt-4 flex justify-end gap-2"><Button variant="outline" disabled={saving} onClick={() => setConfirmation(null)}>Retour</Button><Button loading={saving} onClick={() => void confirmAction()}>Confirmer</Button></div></Modal>
    </section>;
  }

  if (!can('hr.contribution.manage')) return null;
  const payload = { label: form.label, description: form.description, calculationMode: form.calculationMode, calculationValue: Number(form.calculationValue), calculationBase: form.calculationMode === 'FIXED' ? null : form.calculationBase, periodicity: form.periodicity, ...allocationBody(form) };
  const save = async () => { const ok = await run(() => apiRequest(editing ? `/hr/contribution-types/${editing.id}` : '/hr/contribution-types', { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(editing ? { ...payload, isActive: editing.is_active } : payload) }), editing ? 'Cotisation modifiée' : 'Cotisation configurée'); if (ok) { setEditing(null); setForm(initial()); } };
  const toggle = (type: ContributionType) => void run(() => apiRequest(`/hr/contribution-types/${type.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !type.is_active }) }), type.is_active ? 'Cotisation désactivée' : 'Cotisation réactivée');
  const edit = (type: ContributionType) => { setEditing(type); setForm({ label: type.label, description: type.description ?? '', calculationMode: type.calculation_mode, calculationValue: String(type.calculation_value), calculationBase: type.calculation_base ?? 'BASE_SALARY', periodicity: type.periodicity, ...defaultSplit(type) }); };
  const fixedPreview = form.calculationMode === 'FIXED' && Number(form.calculationValue) > 0 && validSplit(form) ? preview(Number(form.calculationValue), form.mode === 'EMPLOYEE' ? 100 : form.mode === 'EMPLOYER' ? 0 : Number(form.employeeShare)) : null;
  return <div className="space-y-4">
    <div className="overflow-x-auto rounded border"><table className="w-full min-w-[860px] text-left text-xs"><thead className="bg-slate-50"><tr>{['Code', 'Intitulé', 'Montant / Taux', 'Périodicité', 'Prise en charge', 'Part salariale', 'Part patronale', 'Statut', 'Actions'].map(label => <th key={label} className="px-3 py-2 font-semibold">{label}</th>)}</tr></thead><tbody>{typesPage.visible.map(type => { const share = shareOf(type.default_allocation_mode, type.default_employee_share_percent); return <tr key={type.id} className="border-t"><td className="px-3 py-2 font-mono">{type.code}</td><td className="px-3 py-2"><b>{type.label}</b>{type.description && <small className="block text-slate-500">{type.description}</small>}</td><td className="px-3 py-2">{amountLabel(type)}</td><td className="px-3 py-2">{periodicityLabel(type.periodicity)}</td><td className="px-3 py-2">{shortMode(type.default_allocation_mode)}</td><td className="px-3 py-2">{share == null ? '—' : `${money(share)} %`}</td><td className="px-3 py-2">{share == null ? '—' : `${money(100 - share)} %`}</td><td className="px-3 py-2"><Badge variant={type.is_active ? 'success' : 'default'}>{type.is_active ? 'Active' : 'Inactive'}</Badge></td><td className="px-3 py-2"><div className="flex gap-1"><Button size="xs" variant="outline" onClick={() => edit(type)}>Modifier</Button><Button size="xs" variant="outline" loading={saving} onClick={() => toggle(type)}>{type.is_active ? 'Désactiver' : 'Réactiver'}</Button></div></td></tr>; })}</tbody></table></div>{typesPage.controls}
    <div className="grid gap-2 rounded bg-slate-50 p-3 sm:grid-cols-2">
      <h4 className="sm:col-span-2 text-sm font-bold">{editing ? `Modifier ${editing.label}` : 'Nouvelle cotisation'}</h4>
      <label className="text-xs">Intitulé *<input className={field} value={form.label} onChange={event => setForm({ ...form, label: event.target.value })} /></label>
      <label className="text-xs">Mode de calcul *<select className={field} value={form.calculationMode} onChange={event => setForm({ ...form, calculationMode: event.target.value as Form['calculationMode'], calculationValue: '' })}><option value="FIXED">Montant fixe</option><option value="PERCENTAGE">Pourcentage</option></select></label>
      <label className="text-xs">{form.calculationMode === 'FIXED' ? 'Montant (FCFA) *' : 'Taux (%) *'}<input type="number" min={form.calculationMode === 'FIXED' ? '0.01' : '0.0001'} max={form.calculationMode === 'PERCENTAGE' ? 100 : undefined} step={form.calculationMode === 'FIXED' ? '0.01' : '0.0001'} className={field} value={form.calculationValue} onChange={event => setForm({ ...form, calculationValue: event.target.value })} /></label>
      {form.calculationMode === 'PERCENTAGE' && <label className="text-xs">Assiette de calcul *<select className={field} value={form.calculationBase} onChange={event => setForm({ ...form, calculationBase: event.target.value as Form['calculationBase'] })}><option value="BASE_SALARY">Salaire de base</option><option value="GROSS_REMUNERATION">Salaire brut</option></select></label>}
      <label className="text-xs">Périodicité *<select className={field} value={form.periodicity} onChange={event => setForm({ ...form, periodicity: event.target.value as Form['periodicity'] })}><option value="MONTHLY">Mensuelle</option><option value="ONE_TIME">Ponctuelle</option></select></label>
      <SplitFields split={form} onChange={value => setForm({ ...form, ...value })} />
      {fixedPreview && <p className="rounded border bg-white p-2 text-xs sm:col-span-2">Aperçu : part salariale {money(fixedPreview.employee)} FCFA · part patronale {money(fixedPreview.employer)} FCFA · total {money(fixedPreview.total)} FCFA</p>}
      {form.calculationMode === 'PERCENTAGE' && <p className="text-xs text-slate-500 sm:col-span-2">Le montant des parts sera calculé à partir de l’assiette salariale lors de la préparation de la paie.</p>}
      <label className="text-xs sm:col-span-2">Description<textarea className={field} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></label>
      <div className="flex gap-2 sm:col-span-2">{editing && <Button variant="outline" onClick={() => { setEditing(null); setForm(initial()); }}>Annuler</Button>}<Button loading={saving} disabled={!form.label.trim() || !(Number(form.calculationValue) > 0) || !validSplit(form)} onClick={() => void save()}>{editing ? 'Enregistrer les modifications' : 'Ajouter la cotisation'}</Button></div>
    </div>
  </div>;
}
