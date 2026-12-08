import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAddDeliveryService, useDeliveryServiceCatalog, useDeliveryServices } from '../../api/erpHooks';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { formatCurrency, formatNumber } from '../../lib/utils';

const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const money = (value: number, currency: string) => currency === 'XAF' ? `${formatNumber(value)} FCFA` : formatCurrency(value, currency);

export function DeliveryServicesPanel({ deliveryId, readOnly, currencyCode = 'XAF' }: { deliveryId: string; readOnly: boolean; currencyCode?: string }) {
  const can = useAuthStore(state => state.can), view = can('delivery.service.view') || can('delivery.service.add'), add = can('delivery.service.add') && !readOnly;
  const catalog = useDeliveryServiceCatalog(false, view), services = useDeliveryServices(deliveryId, view), mutation = useAddDeliveryService(), toast = useUiStore(state => state.addToast), navigate = useNavigate();
  const [selected, setSelected] = useState(''), [quantity, setQuantity] = useState(1);
  const choice = catalog.data?.find(item => String(item.id) === selected);
  const legacy = choice?.tax_mode == null, unit = Number(choice?.default_unit_price ?? 0), rate = legacy ? 0 : Number(choice?.tax_rate_snapshot ?? 0);
  const subtotal = round(unit * quantity), tax = legacy ? 0 : round(subtotal * rate / 100), total = round(subtotal + tax);
  const submit = async () => {
    if (!choice) return;
    try {
      await mutation.mutateAsync({ deliveryId, catalogServiceId: selected, quantity, clientRequestId: crypto.randomUUID() });
      setSelected(''); setQuantity(1);
      toast({ type: 'success', title: 'Service facturé', description: 'La facture complémentaire officielle a été créée.' });
    } catch (error) { toast({ type: 'error', title: 'Ajout impossible', description: error instanceof Error ? error.message : 'Erreur API' }); }
  };
  if (!view) return null;
  return <Card><CardHeader><div><CardTitle>Services additionnels</CardTitle><CardDescription>Prestations faisant l’objet d’une facturation complémentaire. Aucun encaissement n’est créé à l’ajout.</CardDescription></div></CardHeader>
    <div className="space-y-3">
      {services.data?.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded border p-3 text-sm">
        <div><b>{item.name_snapshot}</b><p className="text-xs text-slate-500">{Number(item.quantity)} × {money(Number(item.unit_price_ht ?? item.unit_price_snapshot), String(item.currency_code))} HT</p><p className="text-xs text-slate-500">{item.invoice_tax_mode === 'TAX_EXEMPT' ? 'Sans TVA' : 'Avec TVA'} · Taux : {formatNumber(Number(item.invoice_tax_rate ?? 0))} % · TVA : {money(Number(item.invoice_tax_total ?? 0), String(item.currency_code))}</p></div>
        <div className="text-right"><p className="font-bold">{money(Number(item.amount), String(item.currency_code))} TTC</p><Badge variant={Number(item.balance_due) <= .001 ? 'success' : 'warning'}>{Number(item.balance_due) <= .001 ? 'Payé' : `Dû : ${money(Number(item.balance_due), String(item.currency_code))}`}</Badge><Button className="ml-2" size="xs" variant="outline" onClick={() => navigate(`/billing/${item.invoice_id}`)}>Facture {item.invoice_number}</Button></div>
      </div>)}
      {!services.data?.length && <p className="text-sm text-slate-500">Aucun service additionnel.</p>}
      {add && <div className="grid gap-2 border-t pt-3 md:grid-cols-[1fr_120px_auto]"><select className="rounded border p-2 text-sm" value={selected} onChange={event => setSelected(event.target.value)}><option value="">Sélectionner un service</option>{catalog.data?.map(item => <option key={item.id} value={item.id}>{item.name} — {money(Number(item.default_unit_price), String(item.currency_code))} {item.tax_mode == null ? 'TTC historique' : 'HT'}</option>)}</select><input aria-label="Quantité" className="rounded border p-2 text-sm" type="number" min="0.01" step="0.01" value={quantity} onChange={event => setQuantity(Number(event.target.value))} /><Button disabled={!choice || quantity <= 0 || choice.currency_code !== currencyCode || mutation.isPending} loading={mutation.isPending} onClick={submit}>Ajouter et facturer</Button>{choice && <p className="text-xs text-slate-500 md:col-span-3">{choice.description || 'Sans description'} · {legacy ? 'Prix TTC historique' : `${choice.tax_mode === 'TAXABLE' ? 'Avec TVA' : 'Sans TVA'} · TVA ${formatNumber(rate)} %`} · Total : {money(total, String(choice.currency_code))}. Prix imposé par le catalogue.</p>}</div>}
    </div>
  </Card>;
}
