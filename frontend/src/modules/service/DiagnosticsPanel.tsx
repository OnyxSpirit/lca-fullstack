import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../services/apiClient';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { TableEmptyState } from '../../components/common/TableEmptyState';
import { ServerPagination } from '../../components/common/ServerPagination';
import { promptAction } from '../../components/ui/BusinessDialog';
import { CommercialDiscountField, noCommercialDiscount } from '../../components/common/CommercialDiscountField';
import { formatCurrency } from '../../lib/utils';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';

type DiagnosticItem = {
  id: string;
  item_type: 'part' | 'labor';
  part_reference?: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax_rate: number;
  line_total: number;
};
type Diagnostic = {
  id: string;
  diagnostic_number: string;
  customer_name: string;
  vehicle_label: string;
  registration_number?: string;
  vin?: string;
  quotation_number?: string;
  status: string;
  subtotal: number;
  tax_total: number;
  total: number;
  repair_order_id?: string | null;
  diagnosis_summary?: string;
  tax_mode: string;
  pricing_mode?: 'UNKNOWN' | 'FREE' | 'PAID';
  diagnostic_fee_ht?: number | null;
  diagnostic_fee_tax?: number | null;
  diagnostic_fee_total?: number | null;
  diagnostic_fee_deductible?: boolean | null;
  pricing_accepted_at?: string | null;
  diagnostic_completed_at?: string | null;
  no_repair_closed_at?: string | null;
  active_step?: 'D02' | 'D03' | 'D04' | 'D05' | 'CLOSED';
  technicians?: { id: string; name: string }[];
  items?: DiagnosticItem[];
};
type DiagnosticPage = {
  items: Diagnostic[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function DiagnosticsPanel({ mode = 'diagnostics' }: { mode?: 'diagnostics' | 'quotes' }) {
  const can = useAuthStore((state) => state.can);
  const agencyId = useAuthStore((state) => state.currentAgency?.id);
  const toast = useUiStore((state) => state.addToast);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const [technicianIds, setTechnicianIds] = useState<string[]>([]);
  const [pricingMode, setPricingMode] = useState<'FREE' | 'PAID'>('FREE');
  const [diagnosticFee, setDiagnosticFee] = useState('');
  const [deductible, setDeductible] = useState(false);
  const [diagnosticTaxMode, setDiagnosticTaxMode] = useState<'TAXABLE' | 'TAX_EXEMPT'>('TAXABLE');
  const [diagnosticTaxJustification, setDiagnosticTaxJustification] = useState('');
  const [partPickerOpen, setPartPickerOpen] = useState(false);
  const [partSearch, setPartSearch] = useState('');
  const [partId, setPartId] = useState('');
  const [partQuantity, setPartQuantity] = useState('1');
  const [partUnitPrice, setPartUnitPrice] = useState('');
  const [quoteDiscount, setQuoteDiscount] = useState(noCommercialDiscount);
  useEffect(() => setQuoteDiscount(noCommercialDiscount), [selected]);
  const [partDiscount, setPartDiscount] = useState('0');
  const [partDiscountMode, setPartDiscountMode] = useState<'amount' | 'percent'>('amount');
  const parts = useQuery({
    queryKey: ['service-diagnostic-quotation-parts', agencyId, selected, partSearch],
    queryFn: () => apiRequest<{id:string;reference:string;name:string;sellingPriceHT:number;availableStock:number}[]>(
      `/service-diagnostics/${selected}/quotation-parts?search=${encodeURIComponent(partSearch)}`,
    ),
    enabled: Boolean(agencyId && selected) && partPickerOpen,
  });

  const list = useQuery({
    queryKey: ['service-diagnostics', mode, page, pageSize, search],
    queryFn: () =>
      apiRequest<DiagnosticPage>(
        `/service-diagnostics?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}${mode === 'quotes' ? '&status=QUOTED' : ''}`,
      ),
  });
  const detail = useQuery({
    queryKey: ['service-diagnostic', selected],
    queryFn: () => apiRequest<Diagnostic>(`/service-diagnostics/${selected}`),
    enabled: Boolean(selected),
  });
  const technicianCandidates = useQuery({
    queryKey: ['service-diagnostic-technician-employees', selected],
    queryFn: () => apiRequest<{ id: string; name: string }[]>(`/service-diagnostics/${selected}/technician-employees`),
    enabled: Boolean(selected) && mode === 'diagnostics',
  });
  useEffect(() => {
    setTechnicianIds(detail.data?.technicians?.map((technician) => technician.id) ?? []);
  }, [detail.data?.id, detail.data?.technicians]);
  const run = useMutation({
    mutationFn: ({
      path,
      method = 'POST',
      body = {},
    }: {
      path: string;
      method?: string;
      body?: unknown;
    }) => apiRequest(path, { method, body: JSON.stringify(body) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['service-diagnostics'] });
      if (selected) {
        await queryClient.invalidateQueries({ queryKey: ['service-diagnostic', selected] });
      }
    },
  });

  const action = async (work: () => Promise<unknown>, title: string) => {
    try {
      await work();
      toast({ type: 'success', title });
    } catch (error) {
      toast({
        type: 'error',
        title: 'Opération impossible',
        description: error instanceof Error ? error.message : 'Erreur API',
      });
    }
  };
  const finalize = async () => {
    const summary = await promptAction('Conclusion du diagnostic', {
      description: 'Décrivez les constats et recommandations techniques.',
    });
    if (!summary) return;
    await action(
      () =>
        run.mutateAsync({
          path: `/service-diagnostics/${selected}/complete`,
          body: { status: 'FINALIZED', diagnosisSummary: summary },
        }),
      'Diagnostic finalisé',
    );
  };
  const openDiagnostic = async () =>
    action(
      () => run.mutateAsync({ path: `/service-diagnostics/${selected}/open` }),
      'Diagnostic ouvert',
    );
  const saveTechnicians = async () =>
    action(
      () => run.mutateAsync({ path: `/service-diagnostics/${selected}/technicians`, method: 'PUT', body: { employeeIds: technicianIds } }),
      'Équipe technique enregistrée',
    );
  const savePricing = async () => action(
    () => run.mutateAsync({path:`/service-diagnostics/${selected}/pricing`,method:'PUT',body:{mode:pricingMode,amountHT:pricingMode==='PAID'?Number(diagnosticFee):0,deductible:pricingMode==='PAID'&&deductible,taxMode:diagnosticTaxMode,taxJustification:diagnosticTaxMode==='TAX_EXEMPT'?diagnosticTaxJustification:null}}),
    'Conditions tarifaires acceptées',
  );
  const closeWithoutRepair = async () => {
    const reason=await promptAction('Motif de clôture sans réparation',{description:'Le diagnostic réalisé reste facturable lorsqu’un tarif payant a été accepté.'});
    if(reason)await action(()=>run.mutateAsync({path:`/service-diagnostics/${selected}/close-without-repair`,body:{reason}}),'Diagnostic clôturé sans réparation');
  };
  const invoiceDiagnostic = async () => action(
    () => run.mutateAsync({path:`/service-diagnostics/${selected}/invoice`}),
    'Facture de diagnostic émise',
  );
  const validatePricing = async () =>
    action(
      () => run.mutateAsync({ path: `/service-diagnostics/${selected}/pricing/validate` }),
      'Chiffrage validé',
    );
  const addItem = async (type: 'labor') => {
    const description = await promptAction(
      type === 'labor' ? 'Prestation de main-d’œuvre' : 'Désignation de la pièce',
    );
    if (!description) return;
    const quantity = Number(
      await promptAction(type === 'labor' ? 'Nombre d’heures' : 'Quantité', {
        inputType: 'number',
        defaultValue: '1',
      }),
    );
    const unitPrice = Number(
      await promptAction('Prix unitaire HT', { inputType: 'number', defaultValue: '0' }),
    );
    const discount = Number(
      await promptAction('Remise HT', { inputType: 'number', defaultValue: '0' }),
    );
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0 ||
      !Number.isFinite(discount) ||
      discount < 0
    )
      return;
    await action(
      () =>
        run.mutateAsync({
          path: `/service-diagnostics/${selected}/items`,
          body: { itemType: type, description, quantity, unitPrice, discount },
        }),
      'Chiffrage actualisé',
    );
  };
  const addPart = async () => {
    const part = parts.data?.find((candidate) => candidate.id === partId);
    const quantity = Number(partQuantity);
    const unitPrice = Number(partUnitPrice);
    const discount = Number(partDiscount);
    if (!part || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(discount) || discount < 0 || discount > (partDiscountMode === 'percent' ? 100 : quantity * unitPrice)) {
      toast({ type: 'error', title: 'Données de pièce invalides', description: 'Sélectionnez une pièce, une quantité entière positive et des montants valides.' });
      return;
    }
    await action(
      () => run.mutateAsync({ path: `/service-diagnostics/${selected}/items`, body: { itemType: 'part', partId: Number(part.id), description: part.name, quantity, unitPrice, ...(partDiscountMode === 'percent' ? { discountPercent: discount } : { discount }) } }),
      'Pièce ajoutée au chiffrage',
    );
    setPartPickerOpen(false);
    setPartId('');
    setPartQuantity('1');
    setPartUnitPrice('');
    setPartDiscount('0');
    setPartDiscountMode('amount');
  };
  const issue = async (taxMode: 'TAXABLE' | 'TAX_EXEMPT') => {
    const taxJustification =
      taxMode === 'TAX_EXEMPT'
        ? await promptAction('Justification de l’exonération', {
            description: 'Cette justification sera conservée dans le devis et l’ordre de réparation.',
          })
        : undefined;
    if (taxMode === 'TAX_EXEMPT' && !taxJustification) return;
    await action(
      () =>
        run.mutateAsync({
          path: `/service-diagnostics/${selected}/issue`,
          body: { taxMode, taxJustification, ...(quoteDiscount.mode === 'percent' ? { globalDiscountPercent: quoteDiscount.value } : { globalDiscount: quoteDiscount.value }) },
        }),
      'Devis émis',
    );
  };
  const refuse = async () => {
    const reason = await promptAction('Motif du refus', {
      description: 'Le motif sera conservé dans l’historique du devis SAV.',
    });
    if (!reason) return;
    await action(
      () => run.mutateAsync({ path: `/service-diagnostics/${selected}/refuse`, body: { reason } }),
      'Refus du devis enregistré',
    );
  };
  const accept = async () =>
    action(async () => {
      const result = (await run.mutateAsync({
        path: `/service-diagnostics/${selected}/accept`,
      })) as { id?: string };
      if (result.id) navigate(`/service/repair-orders/${result.id}`);
    }, 'Acceptation enregistrée et OR créé');

  return (
    <div className="space-y-4">
      <input
        className="w-full max-w-lg rounded border p-2 text-xs"
        placeholder={mode === 'quotes' ? 'Devis, client, VIN ou immatriculation' : 'Diagnostic, client, VIN ou immatriculation'}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
      />
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50">
              <tr>
                <th className="p-3">Diagnostic</th><th>Client</th><th>Véhicule</th>
                <th>Devis</th><th>Montant</th><th>Statut</th><th />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((item) => (
                <tr key={item.id} className="border-t">
                  <td className="p-3 font-mono">{item.diagnostic_number}</td>
                  <td>{item.customer_name}</td>
                  <td>{item.vehicle_label || item.registration_number || item.vin}</td>
                  <td>{item.quotation_number || 'Non émis'}</td>
                  <td>{formatCurrency(Number(item.total))}</td>
                  <td><Badge>{item.status}</Badge></td>
                  <td><Button size="xs" variant="outline" onClick={() => setSelected(item.id)}>Ouvrir</Button></td>
                </tr>
              ))}
              {!list.isLoading && !list.data?.items.length && (
                <TableEmptyState colSpan={7} message="Aucun diagnostic" />
              )}
            </tbody>
          </table>
        </div>
        <ServerPagination
          page={page}
          pageSize={pageSize}
          total={list.data?.total ?? 0}
          totalPages={list.data?.totalPages}
          loading={list.isFetching}
          label="diagnostic(s)"
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        />
      </Card>
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected('')}
        title={detail.data?.diagnostic_number ?? 'Diagnostic'}
        maxWidth="xl"
      >
        {detail.data && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card><b>Client</b><p>{detail.data.customer_name}</p></Card>
              <Card><b>Véhicule</b><p>{detail.data.vehicle_label}</p></Card>
              <Card><b>Statut</b><p>{detail.data.status}</p></Card>
            </div>
            {detail.data.diagnosis_summary && (
              <p className="rounded bg-slate-50 p-3 text-sm">{detail.data.diagnosis_summary}</p>
            )}
            <Card padding="none">
              <table className="w-full text-xs">
                <thead><tr><th className="p-2 text-left">Élément</th><th>Quantité</th><th>Prix HT</th><th>TVA</th><th>Total HT</th></tr></thead>
                <tbody>
                  {detail.data.items?.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="p-2">{item.description}</td><td>{item.quantity}</td>
                      <td>{formatCurrency(Number(item.unit_price))}</td><td>{item.tax_rate}%</td>
                      <td>{formatCurrency(Number(item.line_total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <span>Sous-total : <b>{formatCurrency(Number(detail.data.subtotal))}</b></span>
              <span>TVA : <b>{formatCurrency(Number(detail.data.tax_total))}</b></span>
              <span>Total : <b>{formatCurrency(Number(detail.data.total))}</b></span>
            </div>
            {mode === 'diagnostics' && detail.data.active_step === 'D02' && (
              <Card>
                <b className="text-sm">D02 — Ouverture du diagnostic</b>
                <p className="mt-1 text-xs text-slate-600">Affectez au moins un employé RH déclaré technicien atelier. Aucun compte utilisateur n’est requis.</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {technicianCandidates.data?.map((technician) => (
                    <label key={technician.id} className="flex items-center gap-2 rounded border p-2 text-xs">
                      <input
                        type="checkbox"
                        checked={technicianIds.includes(technician.id)}
                        onChange={(event) => setTechnicianIds((current) => event.target.checked ? [...current, technician.id] : current.filter((id) => id !== technician.id))}
                      />
                      {technician.name}
                    </label>
                  ))}
                </div>
                {!technicianCandidates.isLoading && !technicianCandidates.data?.length && <p className="mt-2 text-xs text-amber-700">Aucun technicien RH éligible dans cette agence.</p>}
                <div className="mt-3"><Button variant="outline" onClick={() => void saveTechnicians()}>Enregistrer l’équipe</Button></div>
                <fieldset className="mt-4 rounded border p-3">
                  <legend className="px-1 text-xs font-semibold">Conditions tarifaires du diagnostic</legend>
                  {detail.data.pricing_accepted_at ? <div className="text-xs"><b>{detail.data.pricing_mode==='FREE'?'Diagnostic gratuit':'Diagnostic payant'}</b>{detail.data.pricing_mode==='PAID'&&<p>{formatCurrency(Number(detail.data.diagnostic_fee_ht))} HT · {formatCurrency(Number(detail.data.diagnostic_fee_total))} TTC · {detail.data.tax_mode==='TAX_EXEMPT'?'sans TVA':'avec TVA'} · {detail.data.diagnostic_fee_deductible?'déductible si réparation acceptée':'indépendant de la réparation'}</p>}</div> : <div className="space-y-3"><div className="flex gap-5 text-xs"><label><input type="radio" checked={pricingMode==='FREE'} onChange={()=>setPricingMode('FREE')}/> Gratuit</label><label><input type="radio" checked={pricingMode==='PAID'} onChange={()=>setPricingMode('PAID')}/> Payant</label></div>{pricingMode==='PAID'&&<><label className="block text-xs font-semibold">Tarif HT<input aria-label="Tarif diagnostic HT" type="number" min="0.01" step="0.01" className="mt-1 w-full rounded border p-2" value={diagnosticFee} onChange={event=>setDiagnosticFee(event.target.value)}/></label><label className="block text-xs font-semibold">Fiscalité<select className="mt-1 w-full rounded border p-2" value={diagnosticTaxMode} onChange={event=>setDiagnosticTaxMode(event.target.value as 'TAXABLE'|'TAX_EXEMPT')}><option value="TAXABLE">Avec TVA</option>{can('service.tax.override')&&<option value="TAX_EXEMPT">Sans TVA — dérogation</option>}</select></label>{diagnosticTaxMode==='TAX_EXEMPT'&&<label className="block text-xs font-semibold">Justification fiscale<textarea required className="mt-1 w-full rounded border p-2" value={diagnosticTaxJustification} onChange={event=>setDiagnosticTaxJustification(event.target.value)}/></label>}<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={deductible} onChange={event=>setDeductible(event.target.checked)}/> Déduire les frais du montant de la réparation acceptée</label></>}<Button variant="outline" onClick={()=>void savePricing()}>Enregistrer l’acceptation tarifaire</Button></div>}
                </fieldset>
              </Card>
            )}
            <div className="flex flex-wrap gap-2">
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D02' && (
                <Button onClick={() => void openDiagnostic()}>Ouvrir le diagnostic</Button>
              )}
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D03' && (
                <Button onClick={() => void finalize()}>Finaliser le diagnostic</Button>
              )}
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D04' && (
                <Button variant="outline" onClick={() => void closeWithoutRepair()}>Clôturer sans réparation</Button>
              )}
              {mode === 'diagnostics' && detail.data.pricing_mode==='PAID' && detail.data.diagnostic_completed_at && can('billing.diagnostic.invoice') && (
                <Button variant="outline" onClick={() => void invoiceDiagnostic()}>Facturer le diagnostic</Button>
              )}
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D04' && (
                <>
                  <Button variant="outline" onClick={() => void addItem('labor')}>Ajouter une prestation</Button>
                  <Button variant="outline" onClick={() => setPartPickerOpen(true)}>Ajouter une pièce</Button>
                  <Button onClick={() => void validatePricing()}>Valider le chiffrage</Button>
                </>
              )}
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D05' && (
                <>
                  <CommercialDiscountField label="Remise commerciale globale du devis" discount={quoteDiscount} base={Number(detail.data.subtotal)} onChange={setQuoteDiscount} />
                  <Button onClick={() => void issue('TAXABLE')}>Émettre avec TVA</Button>
                  <Button onClick={() => void issue('TAX_EXEMPT')}>Émettre sans TVA</Button>
                </>
              )}
              {mode === 'quotes' && detail.data.status === 'QUOTED' && can('service.diagnostic.decide') && (
                <>
                  <Button variant="success" onClick={() => void accept()}>Enregistrer l’acceptation du devis</Button>
                  <Button variant="danger" onClick={() => void refuse()}>Enregistrer le refus</Button>
                </>
              )}
              {detail.data.repair_order_id && (
                <Button onClick={() => navigate(`/service/repair-orders/${detail.data!.repair_order_id}`)}>Ouvrir l’OR</Button>
              )}
            </div>
          </div>
        )}
      </Modal>
      <Modal isOpen={partPickerOpen} onClose={() => setPartPickerOpen(false)} title="Ajouter une pièce du catalogue">
        <div className="space-y-3">
          <label className="block text-xs font-semibold">Recherche par référence ou désignation
            <input className="mt-1 w-full rounded border p-2" value={partSearch} onChange={(event) => setPartSearch(event.target.value)} placeholder="Filtrer le catalogue" />
          </label>
          <label className="block text-xs font-semibold">Pièce
            <select className="mt-1 w-full rounded border p-2" value={partId} onChange={(event) => { const value = event.target.value; setPartId(value); const part = parts.data?.find((candidate) => candidate.id === value); if (part) setPartUnitPrice(String(part.sellingPriceHT)); }}>
              <option value="">{parts.isPending ? 'Recherche en cours…' : 'Sélectionner une pièce'}</option>
              {parts.data?.map((part) => <option key={part.id} value={part.id}>{part.reference} — {part.name} — disponible : {part.availableStock}</option>)}
            </select>
          </label>
          {parts.isError && <p role="alert" className="text-xs text-red-700">Impossible de consulter le catalogue des pièces.</p>}
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs font-semibold">Quantité<input className="mt-1 w-full rounded border p-2" type="number" min="1" step="1" value={partQuantity} onChange={(event) => setPartQuantity(event.target.value)} /></label>
            <label className="text-xs font-semibold">Prix unitaire HT<input className="mt-1 w-full rounded border p-2" type="number" min="0" step="0.01" value={partUnitPrice} onChange={(event) => setPartUnitPrice(event.target.value)} /></label>
            <label className="text-xs font-semibold">Mode de remise
              <select className="mt-1 w-full rounded border p-2" value={partDiscountMode} onChange={(event) => { setPartDiscountMode(event.target.value === 'percent' ? 'percent' : 'amount'); setPartDiscount('0'); }}>
                <option value="amount">Montant (FCFA)</option><option value="percent">Pourcentage (%)</option>
              </select>
            </label>
            <label className="text-xs font-semibold">{partDiscountMode === 'percent' ? 'Remise (%)' : 'Remise HT (FCFA)'}
              <input className="mt-1 w-full rounded border p-2" type="number" min="0" max={partDiscountMode === 'percent' ? 100 : undefined} step="0.01" value={partDiscount} onChange={(event) => setPartDiscount(event.target.value)} />
            </label>
          </div>
          <p className="text-xs text-slate-600">La disponibilité est informative : la pièce peut être chiffrée même si le stock est nul. Aucune réservation n’est créée à cette étape.</p>
          <div className="flex justify-end"><Button onClick={() => void addPart()}>Ajouter au chiffrage</Button></div>
        </div>
      </Modal>
    </div>
  );
}
