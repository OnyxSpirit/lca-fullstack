import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { type ContributionType, type Employee, useContributionTypesQuery, useEmployeeContributionsQuery } from '../../api/hrHooks';
import { apiRequest } from '../../services/apiClient';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useClientPagination } from '../../components/common/ClientPagination';

const field = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs';
const today = () => new Date().toISOString().slice(0, 10);
const money = (value: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);
const baseLabel = (value: string | null) => value === 'BASE_SALARY' ? 'Salaire de base' : value === 'GROSS_REMUNERATION' ? 'Salaire brut' : '—';
const modeLabel = (value: string) => value === 'EMPLOYEE' ? 'À la charge du salarié' : value === 'EMPLOYER' ? 'À la charge de l’employeur' : 'Prise en charge partagée';
const description = (type: ContributionType) => `${type.calculation_mode === 'FIXED' ? `${money(type.calculation_value)} FCFA` : `${type.calculation_value} % du ${baseLabel(type.calculation_base).toLowerCase()}`} · ${type.periodicity === 'MONTHLY' ? 'Mensuelle' : 'Ponctuelle'}`;
type Form = { label: string; description: string; calculationMode: 'FIXED' | 'PERCENTAGE'; calculationValue: string; calculationBase: 'BASE_SALARY' | 'GROSS_REMUNERATION'; periodicity: 'MONTHLY' | 'ONE_TIME' };
const initial = (): Form => ({ label: '', description: '', calculationMode: 'FIXED', calculationValue: '', calculationBase: 'BASE_SALARY', periodicity: 'MONTHLY' });

export function ContributionsManager({ employee }: { employee?: Employee }) {
  const can = useAuthStore(s => s.can), toast = useUiStore(s => s.addToast), qc = useQueryClient();
  const types = useContributionTypesQuery(can('hr.contribution.view') || can('hr.contribution.manage') || can('hr.contribution.assign'), Boolean(employee));
  const assigned = useEmployeeContributionsQuery(employee?.id, Boolean(employee) && can('hr.contribution.view'));
  const [form, setForm] = useState<Form>(initial()), [editing, setEditing] = useState<ContributionType | null>(null), [saving, setSaving] = useState(false);
  const [selectedTypeId, setSelectedTypeId] = useState(''), [allocationMode, setAllocationMode] = useState<'EMPLOYEE' | 'EMPLOYER' | 'SHARED'>('EMPLOYEE');
  const [employeeSharePercent, setEmployeeSharePercent] = useState('50'), [effectiveStart, setEffectiveStart] = useState(today()), [effectiveEnd, setEffectiveEnd] = useState('');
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
    const assign = async () => {
      const ok = await run(() => apiRequest(`/hr/employees/${employee.id}/contributions`, { method: 'POST', body: JSON.stringify({ contributionTypeId: selectedTypeId, allocationMode, employeeSharePercent: allocationMode === 'SHARED' ? Number(employeeSharePercent) : undefined, effectiveStart, effectiveEnd: effectiveEnd || null }) }), 'Cotisation affectée');
      if (ok) { setSelectedTypeId(''); setAllocationMode('EMPLOYEE'); setEmployeeSharePercent('50'); setEffectiveStart(today()); setEffectiveEnd(''); }
    };
    const end = (assignmentId: string) => void run(() => apiRequest(`/hr/employees/${employee.id}/contributions/${assignmentId}/end`, { method: 'PATCH', body: JSON.stringify({ effectiveEnd: today() }) }), 'Affectation terminée');
    return <section className="space-y-3">
      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Cotisations affectées</h4>
      {can('hr.contribution.assign') && <div className="grid gap-3 rounded bg-slate-50 p-3 sm:grid-cols-2">
        <label className="text-xs">Cotisation *<select className={field} value={selectedTypeId} onChange={event => setSelectedTypeId(event.target.value)}><option value="">Sélectionner une cotisation active</option>{active.map(type => <option key={type.id} value={type.id}>{type.code} · {type.label}</option>)}</select></label>
        <label className="text-xs">Modalité de prise en charge *<select className={field} value={allocationMode} onChange={event => setAllocationMode(event.target.value as typeof allocationMode)}><option value="EMPLOYEE">À la charge du salarié</option><option value="EMPLOYER">À la charge de l’employeur</option><option value="SHARED">Prise en charge partagée</option></select></label>
        {selected && <p className="rounded border p-2 text-xs sm:col-span-2"><b>{selected.label}</b> · {description(selected)}{selected.description && <span className="block">{selected.description}</span>}</p>}
        {allocationMode === 'SHARED' && <><label className="text-xs">Part salariale (%) *<input type="number" min="0.01" max="99.99" step="0.01" className={field} value={employeeSharePercent} onChange={event => setEmployeeSharePercent(event.target.value)} /></label><p className="self-end pb-2 text-xs">Part patronale : {money(100 - Number(employeeSharePercent || 0))} %</p></>}
        <label className="text-xs">Début d’application *<input type="date" className={field} value={effectiveStart} onChange={event => setEffectiveStart(event.target.value)} /></label>
        <label className="text-xs">Fin d’application facultative<input type="date" min={effectiveStart} className={field} value={effectiveEnd} onChange={event => setEffectiveEnd(event.target.value)} /></label>
        <div className="flex justify-end sm:col-span-2"><Button size="xs" loading={saving} disabled={!selectedTypeId || !effectiveStart || Boolean(effectiveEnd && effectiveEnd < effectiveStart) || (allocationMode === 'SHARED' && !(Number(employeeSharePercent) > 0 && Number(employeeSharePercent) < 100))} onClick={() => void assign()}>Affecter la cotisation</Button></div>
      </div>}
      {assigned.isSuccess && !assigned.data.length && <p className="rounded bg-slate-50 p-3 text-center text-xs text-slate-500">Aucune cotisation affectée.</p>}
      {assigned.isSuccess && Boolean(assigned.data.length) && <div className="divide-y rounded border">{assignedPage.visible.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"><div><b>{item.code} · {item.label}</b><p>{description(item)} · {modeLabel(item.allocation_mode)}{item.allocation_mode === 'SHARED' ? ` (${item.employee_share_percent} % salarié / ${money(100 - item.employee_share_percent)} % employeur)` : ''}</p><p>Du {item.effective_start.slice(0, 10)} au {item.effective_end?.slice(0, 10) ?? 'sans fin'}{!item.is_active && ' · référentiel désactivé'}</p></div><div className="flex items-center gap-2">{item.effective_start <= today() && (!item.effective_end || item.effective_end >= today()) && <Badge variant="success">En cours</Badge>}{can('hr.contribution.assign') && item.effective_start <= today() && (!item.effective_end || item.effective_end > today()) && <Button size="xs" variant="outline" loading={saving} onClick={() => end(item.id)}>Terminer aujourd’hui</Button>}</div></div>)}</div>}{assigned.isSuccess && Boolean(assigned.data.length) && assignedPage.controls}
    </section>;
  }

  if (!can('hr.contribution.manage')) return null;
  const payload = { ...form, calculationValue: Number(form.calculationValue), calculationBase: form.calculationMode === 'FIXED' ? null : form.calculationBase };
  const save = async () => { const ok = await run(() => apiRequest(editing ? `/hr/contribution-types/${editing.id}` : '/hr/contribution-types', { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(editing ? { ...payload, isActive: editing.is_active } : payload) }), editing ? 'Cotisation modifiée' : 'Cotisation configurée'); if (ok) { setEditing(null); setForm(initial()); } };
  const toggle = (type: ContributionType) => void run(() => apiRequest(`/hr/contribution-types/${type.id}`, { method: 'PATCH', body: JSON.stringify({ label: type.label, description: type.description, calculationMode: type.calculation_mode, calculationValue: type.calculation_value, calculationBase: type.calculation_base, periodicity: type.periodicity, isActive: !type.is_active }) }), type.is_active ? 'Cotisation désactivée' : 'Cotisation réactivée');
  return <div className="space-y-4">
    <div className="divide-y rounded border">{typesPage.visible.map(type => <div key={type.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"><span><b>{type.code} · {type.label}</b><br /><small>{description(type)}</small></span><div className="flex items-center gap-2"><Badge variant={type.is_active ? 'success' : 'default'}>{type.is_active ? 'Active' : 'Inactive'}</Badge><Button size="xs" variant="outline" onClick={() => { setEditing(type); setForm({ label: type.label, description: type.description ?? '', calculationMode: type.calculation_mode, calculationValue: String(type.calculation_value), calculationBase: type.calculation_base ?? 'BASE_SALARY', periodicity: type.periodicity }); }}>Modifier</Button><Button size="xs" variant="outline" loading={saving} onClick={() => toggle(type)}>{type.is_active ? 'Désactiver' : 'Réactiver'}</Button></div></div>)}</div>{typesPage.controls}
    <div className="grid gap-2 rounded bg-slate-50 p-3 sm:grid-cols-2">
      <h4 className="sm:col-span-2 text-sm font-bold">{editing ? `Modifier ${editing.label}` : 'Nouvelle cotisation'}</h4>
      <label className="text-xs">Intitulé *<input className={field} value={form.label} onChange={event => setForm({ ...form, label: event.target.value })} /></label>
      <label className="text-xs">Mode de calcul *<select className={field} value={form.calculationMode} onChange={event => setForm({ ...form, calculationMode: event.target.value as Form['calculationMode'], calculationValue: '' })}><option value="FIXED">Montant fixe</option><option value="PERCENTAGE">Pourcentage</option></select></label>
      <label className="text-xs">{form.calculationMode === 'FIXED' ? 'Montant (FCFA) *' : 'Taux (%) *'}<input type="number" min={form.calculationMode === 'FIXED' ? '0.01' : '0.0001'} max={form.calculationMode === 'PERCENTAGE' ? 100 : undefined} step={form.calculationMode === 'FIXED' ? '0.01' : '0.0001'} className={field} value={form.calculationValue} onChange={event => setForm({ ...form, calculationValue: event.target.value })} /></label>
      {form.calculationMode === 'PERCENTAGE' && <label className="text-xs">Assiette de calcul *<select className={field} value={form.calculationBase} onChange={event => setForm({ ...form, calculationBase: event.target.value as Form['calculationBase'] })}><option value="BASE_SALARY">Salaire de base</option><option value="GROSS_REMUNERATION">Salaire brut</option></select></label>}
      <label className="text-xs">Périodicité *<select className={field} value={form.periodicity} onChange={event => setForm({ ...form, periodicity: event.target.value as Form['periodicity'] })}><option value="MONTHLY">Mensuelle</option><option value="ONE_TIME">Ponctuelle</option></select></label>
      <label className="text-xs sm:col-span-2">Description<textarea className={field} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></label>
      <div className="flex gap-2 sm:col-span-2">{editing && <Button variant="outline" onClick={() => { setEditing(null); setForm(initial()); }}>Annuler</Button>}<Button loading={saving} disabled={!form.label.trim() || !(Number(form.calculationValue) > 0)} onClick={() => void save()}>{editing ? 'Enregistrer les modifications' : 'Ajouter la cotisation'}</Button></div>
    </div>
  </div>;
}
