import { useState } from 'react';
import { useDeliveryServiceCatalog, useDeliveryServiceCatalogActions, useDeliveryServiceCatalogConfig } from '../../api/erpHooks';
import { ClientPagination } from '../../components/common/ClientPagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { formatCurrency, formatNumber } from '../../lib/utils';

const field = 'mt-1 w-full rounded border p-2 text-sm';
type TaxMode = '' | 'TAXABLE' | 'TAX_EXEMPT';
type Draft = { name: string; description: string; defaultUnitPrice: string; currencyCode: string; taxMode: TaxMode };
const empty: Draft = { name: '', description: '', defaultUnitPrice: '', currencyCode: 'XAF', taxMode: '' };
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const money = (value: number, currency: string) => currency === 'XAF' ? `${formatNumber(value)} FCFA` : formatCurrency(value, currency);

export function DeliveryServicesSettings() {
  const can = useAuthStore(state => state.can), manage = can('delivery.service.manage');
  const catalog = useDeliveryServiceCatalog(true, can('delivery.service.view') || manage);
  const config = useDeliveryServiceCatalogConfig(manage);
  const actions = useDeliveryServiceCatalogActions(), toast = useUiStore(state => state.addToast);
  const [form, setForm] = useState<Draft>(empty), [editing, setEditing] = useState<string | null>(null), [legacyPrice, setLegacyPrice] = useState<number | null>(null), [search, setSearch] = useState('');
  const services = (catalog.data ?? []).filter(service => `${service.code} ${service.name} ${service.description ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const rate = form.taxMode === 'TAXABLE' ? Number(config.data?.defaultVatRate ?? 0) : 0;
  const price = Number(form.defaultUnitPrice || 0), tax = round(price * rate / 100), total = round(price + tax);
  const reset = () => { setForm(empty); setEditing(null); setLegacyPrice(null); };
  const run = async (job: () => Promise<unknown>, title: string) => {
    try { await job(); toast({ type: 'success', title }); reset(); }
    catch (error) { toast({ type: 'error', title: 'Opération impossible', description: error instanceof Error ? error.message : 'Erreur API' }); }
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const preservingLegacy = Boolean(editing && legacyPrice != null && !form.taxMode);
    if (!preservingLegacy && (!form.taxMode || !form.defaultUnitPrice || form.taxMode === 'TAXABLE' && !config.data)) return;
    const body = preservingLegacy ? { name: form.name, description: form.description } : { ...form, defaultUnitPrice: price };
    void run(() => editing ? actions.update.mutateAsync({ id: editing, ...body }) : actions.create.mutateAsync(body), editing ? 'Service modifié' : 'Service créé');
  };
  const edit = (service: any) => {
    const legacy = service.tax_mode == null;
    setEditing(String(service.id));
    setLegacyPrice(legacy ? Number(service.default_unit_price) : null);
    setForm({ name: service.name, description: service.description ?? '', defaultUnitPrice: legacy ? '' : String(service.default_unit_price), currencyCode: service.currency_code, taxMode: legacy ? '' : service.tax_mode });
  };

  return <div className="space-y-4">
    {manage && <Card><CardHeader><div><CardTitle>{editing ? 'Modifier le service' : 'Nouveau service de livraison'}</CardTitle><CardDescription>Le code est généré automatiquement. Le prix et la TVA sont figés sur chaque facture complémentaire émise.</CardDescription></div></CardHeader>
      <form onSubmit={save} className="grid gap-3 md:grid-cols-3">
        <label className="text-xs font-semibold">Nom<input required className={field} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        <label className="text-xs font-semibold">Prix unitaire HT<input required={legacyPrice == null || Boolean(form.taxMode)} min="0.01" step="0.01" type="number" className={field} value={form.defaultUnitPrice} onChange={event => setForm({ ...form, defaultUnitPrice: event.target.value })} disabled={legacyPrice != null && !form.taxMode} /></label>
        <label className="text-xs font-semibold">Devise<input required disabled={Boolean(editing)} maxLength={4} className={field} value={form.currencyCode === 'XAF' ? 'FCFA' : form.currencyCode} onChange={event => { const code = event.target.value.toUpperCase(); setForm({ ...form, currencyCode: code === 'FCFA' ? 'XAF' : code }); }} /></label>
        <label className="text-xs font-semibold">Application de la TVA<select required={legacyPrice == null} className={field} value={form.taxMode} onChange={event => setForm({ ...form, taxMode: event.target.value as TaxMode, defaultUnitPrice: legacyPrice != null && !form.taxMode ? '' : form.defaultUnitPrice })}><option value="">{legacyPrice == null ? 'Choisir' : 'Conserver le régime historique'}</option><option value="TAXABLE">Avec TVA</option><option value="TAX_EXEMPT">Sans TVA</option></select></label>
        <label className="text-xs font-semibold">Taux de TVA (%)<input readOnly className={field} value={form.taxMode === 'TAXABLE' && !config.data ? 'Chargement…' : String(rate).replace('.', ',')} /></label>
        <label className="text-xs font-semibold">Montant de TVA<input readOnly className={field} value={form.taxMode ? money(tax, form.currencyCode) : '—'} /></label>
        <label className="text-xs font-semibold">Total TTC<input readOnly className={field} value={form.taxMode ? money(total, form.currencyCode) : '—'} /></label>
        <label className="text-xs font-semibold md:col-span-3">Description<textarea className={field} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></label>
        {legacyPrice != null && <p className="text-xs text-amber-800 md:col-span-3">Prix historique TTC : {money(legacyPrice, form.currencyCode)}. Le régime historique reste inchangé tant que vous ne choisissez pas Avec TVA ou Sans TVA et ne renseignez pas un nouveau prix HT.</p>}
        <div className="flex gap-2 md:col-span-3"><Button type="submit" loading={actions.create.isPending || actions.update.isPending} disabled={form.taxMode === 'TAXABLE' && !config.data}>Enregistrer</Button>{editing && <Button type="button" variant="outline" onClick={reset}>Annuler</Button>}</div>
      </form>
    </Card>}
    <input aria-label="Rechercher un service de livraison" className="w-full rounded border p-2 text-sm" placeholder="Rechercher par code, nom ou description" value={search} onChange={event => setSearch(event.target.value)} />
    <ClientPagination items={services} label="service(s) de livraison" render={visible => <div className="grid gap-3 md:grid-cols-2">{visible.map(service => {
      const legacy = service.tax_mode == null, unit = Number(service.default_unit_price), taxRate = legacy ? 0 : Number(service.tax_rate_snapshot), amountTax = round(unit * taxRate / 100), currency = String(service.currency_code);
      return <Card key={service.id}><div className="flex justify-between"><div><b>{service.name}</b><p className="text-xs text-slate-500">{service.code}</p></div><Badge variant={service.is_active ? 'success' : 'default'}>{service.is_active ? 'Actif' : 'Inactif'}</Badge></div><p className="mt-2 text-sm">{service.description || 'Sans description'}</p>
        {legacy ? <p className="mt-2 text-xs">Prix historique TTC : <b>{money(unit, currency)}</b> · Régime fiscal historique conservé</p> : <div className="mt-2 text-xs"><p>Prix HT : <b>{money(unit, currency)}</b></p><p>{service.tax_mode === 'TAXABLE' ? 'Avec TVA' : 'Sans TVA'} · Taux : {formatNumber(taxRate)} % · TVA : {money(amountTax, currency)}</p><p className="font-bold">Prix TTC : {money(round(unit + amountTax), currency)}</p></div>}
        {manage && <div className="mt-3 flex gap-2 border-t pt-3"><Button size="xs" variant="outline" onClick={() => edit(service)}>Modifier</Button><Button size="xs" variant="outline" onClick={() => void run(() => actions.status.mutateAsync({ id: String(service.id), isActive: !service.is_active }), service.is_active ? 'Service désactivé' : 'Service activé')}>{service.is_active ? 'Désactiver' : 'Réactiver'}</Button></div>}</Card>;
    })}</div>} />
  </div>;
}
