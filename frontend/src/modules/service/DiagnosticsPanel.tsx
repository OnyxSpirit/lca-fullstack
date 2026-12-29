import { formatDate } from '../../lib/utils';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiDownload, apiRequest } from '../../services/apiClient';
import { printAuthenticatedPdf } from '../../services/pdfActions';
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
import { diagnosticStatusLabel } from './diagnosticStatus';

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
  pricing_state?: 'PENDING' | 'REQUESTED' | 'PRICED' | 'STALE';
  recommendation_id?: string | null;
};
type Recommendation = { id: string; kind: 'LABOR' | 'PART' | 'NOTE'; part_id?: string | null; labor_rate_id?: string | null; part_reference?: string; labor_rate_code?: string; description: string; quantity?: number | null };
type QuoteValidity={issuedDate:string|null;validUntilDate:string|null;validityDays:number;isExpired:boolean};
const displayValidityDate=(date:string|null|undefined)=>date?new Intl.DateTimeFormat('fr-CG',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}).format(new Date(`${date}T00:00:00Z`)):'—';
type Diagnostic = {
  quoteValidity?:QuoteValidity;
  id: string;
  intervention_owner?: 'CUSTOMER' | 'LCA';
  returned_to_stock_at?: string | null;
  diagnostic_number: string;
  customer_name: string;
  vehicle_label: string;
  registration_number?: string;
  vin?: string;
  mileage_in?: number;
  created_at?: string;
  quotation_number?: string;
  quotation_revision?: number;
  status: string;
  subtotal: number;
  tax_total: number;
  total: number;
  repair_order_id?: string | null;
  reception_group_id?: string | null;
  diagnosis_summary?: string;
  complaint?: string;
  reception_observations?: string;
  controls_performed?: string;
  anomalies_found?: string;
  diagnostic_results?: string;
  recommendations?: string;
  cause_status?: 'CONFIRMED' | 'SUSPECTED' | 'UNDETERMINED';
  cause_details?: string;
  technical_observations?: string;
  workflow_version?: number;
  tax_mode: string;
  pricing_mode?: 'UNKNOWN' | 'FREE' | 'PAID';
  diagnostic_fee_ht?: number | null;
  diagnostic_fee_tax?: number | null;
  diagnostic_fee_total?: number | null;
  diagnostic_fee_deductible?: boolean | null;
  pricing_accepted_at?: string | null;
  diagnosticQuote?: { id: string; quote_number: string; status: 'ISSUED' | 'ACCEPTED' | 'REFUSED' | 'SUPERSEDED'; issued_at: string; quoteValidity?:QuoteValidity; decided_at?: string | null; decision_note?: string | null } | null;
  reportIssued?: boolean;
  pricingRequest?: {id:string;request_number:string;status:'PENDING'|'IN_PROGRESS'|'RETURNED'|'SUPERSEDED'} | null;
  diagnostic_completed_at?: string | null;
  no_repair_closed_at?: string | null;
  active_step?: 'D02' | 'D03' | 'D04' | 'D05' | 'CLOSED';
  technicians?: { id: string; name: string }[];
  items?: DiagnosticItem[];
  structuredRecommendations?: Recommendation[];
  diagnosticInvoice?: { id: string; number: string; status: string; total: number; balanceDue: number | null } | null;
};
type DiagnosticPage = {
  items: Diagnostic[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function DiagnosticsPanel({ mode = 'diagnostics', selectedId }: { mode?: 'diagnostics' | 'quotes'; selectedId?: string }) {
  const can = useAuthStore((state) => state.can);
  const agencyId = useAuthStore((state) => state.currentAgency?.id);
  const toast = useUiStore((state) => state.addToast);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [quoteStatus, setQuoteStatus] = useState('ALL');
  const [closureReason, setClosureReason] = useState('');
  const [selected, setSelected] = useState(selectedId ?? '');
  useEffect(() => setSelected(selectedId ?? ''), [selectedId]);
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
  const [quoteDiscount, setQuoteDiscount] = useState(noCommercialDiscount);
  const [report, setReport] = useState({ controlsPerformed: '', anomaliesFound: '', diagnosticResults: '', causeStatus: '', causeDetails: '', diagnosisSummary: '', recommendations: '', technicalObservations: '' });
  const [reportDirty, setReportDirty] = useState(false);
  const reportValid = Boolean(report.controlsPerformed.trim() && report.diagnosticResults.trim() && report.diagnosisSummary.trim() && ['CONFIRMED', 'SUSPECTED', 'UNDETERMINED'].includes(report.causeStatus) && (report.causeStatus === 'UNDETERMINED' || report.causeDetails.trim()));
  const reportLoadedId = useRef('');
  useEffect(() => setQuoteDiscount(noCommercialDiscount), [selected]);
  const [labor, setLabor] = useState({ laborRateId: '', description: '', quantity: '1', unitPrice: '', discount: '0', overrideReason: '' });
  const [editItem, setEditItem] = useState({ id: '', quantity: '', unitPrice: '', discount: '', overrideReason: '' });
  const [recommendation, setRecommendation] = useState({ kind: 'NOTE', partId: '', laborRateId: '', description: '', quantity: '1' });
  const parts = useQuery({
    queryKey: ['service-diagnostic-quotation-parts', agencyId, selected, partSearch],
    queryFn: () => apiRequest<{id:string;reference:string;name:string;sellingPriceHT?:number;availableStock:number}[]>(
      `/service-diagnostics/${selected}/quotation-parts?search=${encodeURIComponent(partSearch)}`,
    ),
    enabled: Boolean(agencyId && selected) && (partPickerOpen || recommendation.kind === 'PART'),
  });

  const list = useQuery({
    queryKey: ['service-diagnostics', mode, page, pageSize, search, quoteStatus],
    queryFn: () =>
      apiRequest<DiagnosticPage>(
        `/service-diagnostics?page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}${mode === 'quotes' ? `&quotes=1${quoteStatus !== 'ALL' ? `&status=${quoteStatus}` : ''}` : ''}`,
      ),
    enabled: !selectedId,
  });
  const detail = useQuery({
    queryKey: ['service-diagnostic', selected],
    queryFn: () => apiRequest<Diagnostic>(`/service-diagnostics/${selected}`),
    enabled: Boolean(selected),
  });
  const group = useQuery({
    queryKey: ['service-reception', detail.data?.reception_group_id],
    queryFn: () => apiRequest<{id:string;quoteValidity?:QuoteValidity;quotation_number:string|null;quotation_status:string;quotation_revision:number;subtotal:number|null;tax_total:number|null;total:number|null;diagnostics:Array<{id:string;diagnostic_number:string;status:string;active_step:string;repair_order_id:string|null;vin:string;registration_number:string;subtotal:number}>}>(`/service-receptions/${detail.data!.reception_group_id}`),
    enabled: Boolean(detail.data?.reception_group_id),
  });
  const laborRates = useQuery({
    queryKey: ['service-diagnostic-labor-rates', selected],
    queryFn: () => apiRequest<{ rates: { id: string; code: string; label: string; hourlyRate: number }[] }>(`/service-diagnostics/${selected}/labor-rates`),
    enabled: Boolean(selected) && ['D03', 'D04'].includes(detail.data?.active_step ?? ''),
  });
  useEffect(() => {
    if (!detail.data) return;
    if (reportDirty && reportLoadedId.current === detail.data.id) return;
    const d = detail.data;
    reportLoadedId.current = d.id;
    setReport({ controlsPerformed: d.controls_performed ?? '', anomaliesFound: d.anomalies_found ?? '', diagnosticResults: d.diagnostic_results ?? '', causeStatus: d.cause_status ?? '', causeDetails: d.cause_details ?? '', diagnosisSummary: d.diagnosis_summary ?? '', recommendations: d.recommendations ?? '', technicalObservations: d.technical_observations ?? '' });
  }, [detail.data, reportDirty]);
  const technicianCandidates = useQuery({
    queryKey: ['service-diagnostic-technician-employees', selected],
    queryFn: () => apiRequest<{ id: string; name: string }[]>(`/service-diagnostics/${selected}/technician-employees`),
    enabled: Boolean(selected) && mode === 'diagnostics',
  });
  useEffect(() => {
    setTechnicianIds(detail.data?.technicians?.map((technician) => technician.id) ?? []);
  }, [detail.data?.id, detail.data?.technicians]);
  const savedTechnicianIds = detail.data?.technicians?.map((technician) => technician.id) ?? [];
  const teamSaved = technicianIds.length > 0 && technicianIds.length === savedTechnicianIds.length && technicianIds.every((id) => savedTechnicianIds.includes(id));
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
      await queryClient.invalidateQueries({ queryKey: ['service-reception'] });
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
    if (!reportValid) {
      toast({ type: 'error', title: 'Compte rendu incomplet', description: 'Renseignez les champs obligatoires, dont la cause si elle est confirmée ou suspectée.' });
      return;
    }
    await action(
      () =>
        run.mutateAsync({
          path: `/service-diagnostics/${selected}/complete`,
          body: { ...report, workflowVersion: detail.data?.workflow_version },
        }),
      'Diagnostic finalisé',
    );
  };
  const saveReport = async () => {
    if (!reportValid) return;
    try {
      await run.mutateAsync({ path: `/service-diagnostics/${selected}`, method: 'PATCH', body: { ...report, workflowVersion: detail.data?.workflow_version } });
      setReportDirty(false);
      toast({ type: 'success', title: 'Compte rendu enregistré' });
    } catch(error) { toast({ type: 'error', title: 'Enregistrement impossible', description: error instanceof Error ? error.message : 'Erreur API' }); }
  };
  const addRecommendation = async () => {
    if (!recommendation.description.trim() && recommendation.kind !== 'PART') {
      toast({ type: 'error', title: 'Préconisation incomplète' }); return;
    }
    const quantity = Number(recommendation.quantity);
    if (recommendation.kind !== 'NOTE' && (!Number.isFinite(quantity) || quantity <= 0 || recommendation.kind === 'PART' && !Number.isInteger(quantity))) {
      toast({ type: 'error', title: 'Quantité invalide', description: recommendation.kind === 'PART' ? 'La quantité de pièces doit être un entier strictement positif.' : 'La durée estimée doit être positive.' }); return;
    }
    await action(() => run.mutateAsync({ path: `/service-diagnostics/${selected}/recommendations`, body: { ...recommendation, quantity: recommendation.kind === 'NOTE' ? null : Number(recommendation.quantity) } }), 'Préconisation enregistrée');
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
    'Conditions tarifaires préparées',
  );
  const issueDiagnosticQuote = async () => action(
    () => run.mutateAsync({path:`/service-diagnostics/${selected}/diagnostic-quote/issue`}),
    'Devis de diagnostic émis',
  );
  const decideDiagnosticQuote = async (decision:'ACCEPTED'|'REFUSED') => action(
    () => run.mutateAsync({path:`/service-diagnostics/${selected}/diagnostic-quote/decide`,body:{decision}}),
    decision==='ACCEPTED'?'Diagnostic autorisé par le client':'Devis de diagnostic refusé',
  );
  const showDiagnosticQuote = async (mode:'view'|'download') => action(async () => {
    const blob=await apiDownload(`/service-diagnostics/${selected}/diagnostic-quote/pdf`),url=URL.createObjectURL(blob);
    if(mode==='download') { const link=document.createElement('a');link.href=url;link.download=`devis-diagnostic-${detail.data?.diagnosticQuote?.quote_number??selected}.pdf`;link.click(); }
    else window.open(url,'_blank','noopener');
    window.setTimeout(()=>URL.revokeObjectURL(url),60000);
  },mode==='download'?'Téléchargement du devis de diagnostic':'Devis de diagnostic ouvert');
  const issueDiagnosticReport=async()=>action(
    ()=>run.mutateAsync({path:`/service-diagnostics/${selected}/report/issue`}),
    'Rapport de diagnostic émis',
  );
  const showDiagnosticReport=async(mode:'view'|'download')=>action(async()=>{
    const blob=await apiDownload(`/service-diagnostics/${selected}/report/pdf`),url=URL.createObjectURL(blob);
    if(mode==='download'){const link=document.createElement('a');link.href=url;link.download=`rapport-diagnostic-${detail.data?.diagnostic_number??selected}.pdf`;link.click()}
    else window.open(url,'_blank','noopener');
    window.setTimeout(()=>URL.revokeObjectURL(url),60000);
  },mode==='download'?'Téléchargement du rapport':'Rapport ouvert');
  const closeWithoutRepair = async () => {
    if(!closureReason.trim())return;
    await action(()=>run.mutateAsync({path:`/service-diagnostics/${selected}/close-without-repair`,body:{reason:closureReason}}),'Diagnostic clôturé sans réparation');
  };
  const returnToStock = async () => action(
    () => run.mutateAsync({path:`/service-diagnostics/${selected}/return-to-stock`,body:{vehicleReturned:true}}),
    'Véhicule restitué au stock',
  );
  const authorizeInternal = async () => action(
    () => run.mutateAsync({path:`/service-diagnostics/${selected}/authorize-internal`}),
    'Diagnostic interne autorisé',
  );
  const invoiceDiagnostic = async () => action(
    () => run.mutateAsync({path:`/service-diagnostics/${selected}/invoice`}),
    'Facture de diagnostic émise',
  );
  const validatePricing = async () =>
    action(
      () => run.mutateAsync({ path: `/service-diagnostics/${selected}/pricing/validate` }),
      'Chiffrage validé',
    );
  const addLabor = async () => {
    const selectedRate = laborRates.data?.rates.find(rate => rate.id === labor.laborRateId);
    const quantity = Number(labor.quantity), unitPrice = Number(labor.unitPrice), discount = Number(labor.discount);
    if (!selectedRate || !labor.description.trim() || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(discount) || discount < 0 || discount > quantity * unitPrice || (unitPrice !== selectedRate.hourlyRate && !labor.overrideReason.trim())) {
      toast({ type: 'error', title: 'Prestation incomplète', description: 'Choisissez un barème, renseignez la prestation et vérifiez les montants et le motif de dérogation.' }); return;
    }
    await action(() => run.mutateAsync({ path: `/service-diagnostics/${selected}/items`, body: { itemType: 'labor', ...labor, quantity, unitPrice, discount } }), 'Prestation ajoutée');
  };
  const saveItem = async () => {
    const item=detail.data?.items?.find(candidate=>candidate.id===editItem.id);
    await action(() => run.mutateAsync({ path: `/service-diagnostics/${selected}/items/${editItem.id}`, method: 'PATCH', body: item?.item_type==='part'?{quantity:Number(editItem.quantity)}:{ quantity: Number(editItem.quantity), unitPrice: Number(editItem.unitPrice), discount: Number(editItem.discount), overrideReason: editItem.overrideReason } }), 'Ligne modifiée');
    setEditItem({ id: '', quantity: '', unitPrice: '', discount: '', overrideReason: '' });
  };
  const addPart = async () => {
    const part = parts.data?.find((candidate) => candidate.id === partId);
    const quantity = Number(partQuantity);
    if (!part || !Number.isInteger(quantity) || quantity <= 0) {
      toast({ type: 'error', title: 'Données de pièce invalides', description: 'Sélectionnez une pièce et une quantité entière positive.' });
      return;
    }
    await action(
      () => run.mutateAsync({ path: `/service-diagnostics/${selected}/items`, body: { itemType: 'part', partId: Number(part.id), quantity } }),
      'Pièce ajoutée au devis brouillon — à chiffrer par le Magasin',
    );
    setPartPickerOpen(false);
    setPartId('');
    setPartQuantity('1');
  };
  const sendStorePricing=async()=>action(
    ()=>run.mutateAsync({path:`/service-diagnostics/${selected}/store-pricing/send`}),
    'Demande de chiffrage transmise au Magasin',
  );
  const issue = async () => {
    await action(
      () =>
        run.mutateAsync({
          path: detail.data?.reception_group_id?`/service-receptions/${detail.data.reception_group_id}/issue`:`/service-diagnostics/${selected}/issue`,
          body: detail.data?.intervention_owner==='LCA'?{taxMode:'TAX_EXEMPT'}:{ taxMode: 'TAXABLE', ...(quoteDiscount.mode === 'percent' ? { globalDiscountPercent: quoteDiscount.value } : { globalDiscount: quoteDiscount.value }) },
        }),
      detail.data?.intervention_owner==='LCA'?'Chiffrage d’intervention interne émis':'Devis émis',
    );
  };
  const refuse = async () => {
    const reason = await promptAction('Motif du refus', {
      description: 'Le motif sera conservé dans l’historique du devis SAV.',
    });
    if (!reason) return;
    await action(
      () => run.mutateAsync({ path: detail.data?.reception_group_id?`/service-receptions/${detail.data.reception_group_id}/refuse`:`/service-diagnostics/${selected}/refuse`, body: { reason } }),
      detail.data?.intervention_owner==='LCA'?'Refus interne enregistré':'Refus du devis enregistré',
    );
  };
  const accept = async () =>
    action(async () => {
      const result = (await run.mutateAsync({
        path: detail.data?.reception_group_id?`/service-receptions/${detail.data.reception_group_id}/accept`:`/service-diagnostics/${selected}/accept`,
      })) as { id?: string; repairOrders?:Array<{id:string}> };
      const orderId=result.repairOrders?.[0]?.id??result.id;
      if (orderId) navigate(`/service/repair-orders/${orderId}`);
    }, detail.data?.intervention_owner==='LCA'?'Intervention autorisée et OR créé':'Acceptation enregistrée et OR créé');
  const reviseRepairQuote=async()=>{
    const reason=await promptAction('Motif de révision du devis', {description:'Le devis émis reste archivé. Les nouvelles conditions devront être chiffrées et soumises à une nouvelle décision du client.'});
    if(!reason?.trim())return;
    await action(()=>run.mutateAsync({path:detail.data?.reception_group_id?`/service-receptions/${detail.data.reception_group_id}/quote/revise`:`/service-diagnostics/${selected}/quote/revise`,body:{reason:reason.trim()}}),'Révision du devis ouverte');
  };
  const showRepairRevision=async(revision:number)=>action(async()=>{
    const path=detail.data?.reception_group_id?`/service-receptions/${detail.data.reception_group_id}/quote/revisions/${revision}/pdf`:`/service-diagnostics/${selected}/quote/revisions/${revision}/pdf`;
    const blob=await apiDownload(path),url=URL.createObjectURL(blob);
    window.open(url,'_blank','noopener');window.setTimeout(()=>URL.revokeObjectURL(url),60000);
  },`Révision ${revision} ouverte`);
  const showDocument = async (mode: 'view' | 'download' | 'print') => action(async () => {
    if(mode==='print'){
      await printAuthenticatedPdf(`/service-diagnostics/${selected}/document`);
      return;
    }
    const blob = await apiDownload(`/service-diagnostics/${selected}/document`);
    const url = URL.createObjectURL(blob);
    if (mode === 'download') {
      const link = document.createElement('a');
      link.href = url; link.download = `devis-sav-${detail.data?.quotation_number ?? selected}.pdf`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } else {
      window.open(url, '_blank', 'noopener');
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  }, mode === 'download' ? 'Téléchargement du devis' : mode === 'print' ? 'Impression du devis ouverte' : 'Devis ouvert');

  return (
    <div className="space-y-4">
      {selectedId && <Button variant="outline" onClick={() => navigate('/service')}>Retour aux diagnostics</Button>}
      {!selectedId && list.isError && <p role="alert" className="text-sm text-red-700">Impossible de charger les diagnostics. Réessayez après avoir vérifié la connexion.</p>}
      {!selectedId && <>
      {mode === 'quotes' && <label className="block text-xs">Statut du devis<select className="ml-2 rounded border p-2" value={quoteStatus} onChange={event => { setQuoteStatus(event.target.value); setPage(1); }}><option value="ALL">Tous les statuts</option><option value="QUOTED">En attente</option><option value="ACCEPTED">Acceptés</option><option value="REFUSED">Refusés</option><option value="FINALIZED">En préparation</option></select></label>}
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
                <th>Devis</th><th>Devis réparation</th><th>Statut</th><th />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((item) => (
                <tr key={item.id} className="border-t">
                  <td className="p-3 font-mono">{item.diagnostic_number}</td>
                  <td>{item.customer_name}</td>
                  <td>{item.vehicle_label || item.registration_number || item.vin}</td>
                  <td>{item.quotation_number || 'Non émis'}</td>
                  <td>{item.quotation_number || ['D04', 'D05'].includes(item.active_step ?? '') ? formatCurrency(Number(item.total)) : 'Non chiffré'}</td>
                  <td><Badge>{item.no_repair_closed_at ? 'Clôturé sans réparation' : item.status==='QUOTED'&&item.quoteValidity?.isExpired?'Expiré':diagnosticStatusLabel(item.status)}</Badge></td>
                  <td><Button size="xs" variant="outline" onClick={() => navigate(`/service/diagnostics/${item.id}`)}>Ouvrir</Button></td>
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
      </Card></>}
      {selectedId && <h1 className="text-xl font-semibold">Dossier de diagnostic {detail.data?.diagnostic_number ?? ''}</h1>}
      {selectedId && detail.isError && <p role="alert">Impossible de charger le diagnostic.</p>}
      {selectedId && detail.isPending && <p>Chargement du diagnostic…</p>}
      {selectedId && detail.data && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card><b>Client</b><p>{detail.data.customer_name}</p></Card>
              <Card><b>Véhicule</b><p>{detail.data.vehicle_label}</p></Card>
              <Card><b>Statut</b><p>{detail.data.no_repair_closed_at ? 'Clôturé sans réparation' : detail.data.status==='QUOTED'&&(detail.data.reception_group_id?group.data?.quoteValidity:detail.data.quoteValidity)?.isExpired?'Expiré':diagnosticStatusLabel(detail.data.status)}</p></Card>
            </div>
            <Card><div className="grid gap-2 text-sm sm:grid-cols-4"><p>Immatriculation : <b>{detail.data.registration_number || 'Non renseignée'}</b></p><p>VIN : <b>{detail.data.vin || 'Non renseigné'}</b></p><p>Kilométrage de réception : <b>{detail.data.mileage_in == null ? 'Non renseigné' : `${Number(detail.data.mileage_in).toLocaleString('fr-CG')} km`}</b></p><p>Date de réception : <b>{detail.data.created_at ? formatDate(detail.data.created_at) : 'Non renseignée'}</b></p></div></Card>
            <Card>
              <h2 className="font-semibold">D01 — Réception du véhicule</h2>
              <p className="mt-2 text-sm"><b>{detail.data.intervention_owner==='LCA'?'Motif de l’intervention interne :':'Problème signalé par le client :'}</b> {detail.data.complaint || 'Non renseigné'}</p>
              <p className="mt-2 text-sm"><b>Observations à la réception :</b> {detail.data.reception_observations || 'Aucune'}</p>
            </Card>
            {detail.data.active_step !== 'D02' && <Card>
              <h2 className="font-semibold">D02 — Équipe et conditions acceptées</h2>
              <p className="text-sm">Techniciens : {detail.data.technicians?.map(item => item.name).join(', ') || 'Aucun'}</p>
              <p className="text-sm">Diagnostic {detail.data.pricing_mode === 'FREE' ? 'gratuit' : `${formatCurrency(Number(detail.data.diagnostic_fee_ht))} HT · TVA ${formatCurrency(Number(detail.data.diagnostic_fee_tax))} · ${formatCurrency(Number(detail.data.diagnostic_fee_total))} TTC · ${detail.data.diagnostic_fee_deductible ? 'déductible si réparation acceptée' : 'non déductible'}`}</p>
              {detail.data.diagnosticInvoice && <p className="text-sm">Facture de diagnostic {detail.data.diagnosticInvoice.number} · {detail.data.diagnosticInvoice.status === 'paid' ? 'Soldée' : detail.data.diagnosticInvoice.status === 'issued' ? 'Émise' : 'En cours'}{detail.data.diagnosticInvoice.balanceDue != null ? ` · solde ${formatCurrency(detail.data.diagnosticInvoice.balanceDue)}` : ''}</p>}
            </Card>}
            {detail.data.active_step === 'D03' && <Card>
              <h2 className="font-semibold">D03 — Compte rendu technique</h2>
              <div className="mt-3 grid gap-3">
                {([
                  ['controlsPerformed', 'Contrôles effectués *'], ['diagnosticResults', 'Constats techniques *'],
                  ['causeDetails', report.causeStatus === 'UNDETERMINED' ? 'Cause du problème' : 'Cause du problème *'],
                  ['diagnosisSummary', 'Conclusion du diagnostic *'],
                ] as const).map(([key, label]) => <label key={key} className="text-xs font-semibold">{label}<textarea className="mt-1 w-full rounded border p-2 font-normal" rows={3} value={report[key]} onChange={event => { setReportDirty(true); setReport(current => ({ ...current, [key]: event.target.value })); }} /></label>)}
                <label className="text-xs font-semibold">État de la cause *<select className="mt-1 w-full rounded border p-2" value={report.causeStatus} onChange={event => { setReportDirty(true); setReport(current => ({ ...current, causeStatus: event.target.value })); }}><option value="">Sélectionner</option><option value="CONFIRMED">Confirmée</option><option value="SUSPECTED">Suspectée</option><option value="UNDETERMINED">Indéterminée</option></select></label>
                {(detail.data.anomalies_found || detail.data.recommendations || detail.data.technical_observations) && <p className="text-xs text-slate-600">Informations historiques conservées : {detail.data.anomalies_found && `Anomalies : ${detail.data.anomalies_found}. `}{detail.data.recommendations && `Préconisations : ${detail.data.recommendations}. `}{detail.data.technical_observations && `Observations : ${detail.data.technical_observations}.`}</p>}
              </div>
              {can('service.diagnostic.prepare') && <div className="mt-3 flex gap-2"><Button variant="outline" disabled={run.isPending || !reportValid} onClick={() => void saveReport()}>Enregistrer le brouillon</Button><Button disabled={run.isPending || !reportValid || !teamSaved} onClick={() => void finalize()}>Finaliser le diagnostic</Button></div>}
            </Card>}
            {detail.data.active_step === 'D03' && Boolean(detail.data.controls_performed?.trim() && detail.data.diagnostic_results?.trim() && detail.data.diagnosis_summary?.trim()) && <Card>
              <h2 className="font-semibold">Préconisations structurées</h2>
              {detail.data.structuredRecommendations?.map(rec => <div key={rec.id} className="flex items-center justify-between border-b py-2 text-sm"><span>{rec.kind === 'PART' ? 'Pièce' : rec.kind === 'LABOR' ? 'Prestation' : 'Note'} · {rec.description} {rec.quantity ? `· ${rec.quantity}` : ''}</span>{can('service.diagnostic.prepare') && <Button size="xs" variant="outline" onClick={() => void action(() => run.mutateAsync({ path: `/service-diagnostics/${selected}/recommendations/${rec.id}`, method: 'DELETE' }), 'Préconisation supprimée')}>Supprimer</Button>}</div>)}
              {can('service.diagnostic.prepare') && <div className="mt-3 grid gap-2 sm:grid-cols-3"><label className="text-xs">Nature<select className="w-full rounded border p-2" value={recommendation.kind} onChange={event => setRecommendation(current => ({ ...current, kind: event.target.value, partId: '', laborRateId: '' }))}><option value="NOTE">Observation libre</option><option value="LABOR">Réparation / main-d’œuvre</option><option value="PART">Pièce du catalogue</option></select></label>
                {recommendation.kind === 'PART' && <label className="text-xs sm:col-span-2">Pièce<select className="w-full rounded border p-2" value={recommendation.partId} onChange={event => setRecommendation(current => ({ ...current, partId: event.target.value }))}><option value="">Sélectionner</option>{parts.data?.map(part => <option key={part.id} value={part.id}>{part.reference} — {part.name}</option>)}</select></label>}
                {recommendation.kind === 'LABOR' && <label className="text-xs sm:col-span-2">Barème<select className="w-full rounded border p-2" value={recommendation.laborRateId} onChange={event => setRecommendation(current => ({ ...current, laborRateId: event.target.value }))}><option value="">Sélectionner</option>{laborRates.data?.rates.map(rate => <option key={rate.id} value={rate.id}>{rate.code} — {rate.label}</option>)}</select></label>}
                {recommendation.kind !== 'PART' && <label className="text-xs sm:col-span-2">Description<input className="w-full rounded border p-2" value={recommendation.description} onChange={event => setRecommendation(current => ({ ...current, description: event.target.value }))} /></label>}
                {recommendation.kind !== 'NOTE' && <label className="text-xs">{recommendation.kind === 'LABOR' ? 'Estimation horaire (h)' : 'Quantité estimée'}<input type="number" min={recommendation.kind === 'PART' ? '1' : '0.01'} step={recommendation.kind === 'PART' ? '1' : '0.01'} className="w-full rounded border p-2" value={recommendation.quantity} onChange={event => setRecommendation(current => ({ ...current, quantity: event.target.value }))} /></label>}
                <div className="sm:col-span-3"><Button disabled={run.isPending || recommendation.kind === 'PART' && !recommendation.partId || recommendation.kind === 'LABOR' && !recommendation.laborRateId || recommendation.kind !== 'NOTE' && (!Number.isFinite(Number(recommendation.quantity)) || Number(recommendation.quantity) <= 0 || recommendation.kind === 'PART' && !Number.isInteger(Number(recommendation.quantity)))} onClick={() => void addRecommendation()}>Ajouter la préconisation</Button></div>
              </div>}
            </Card>}
            {detail.data.active_step !== 'D03' && detail.data.diagnosis_summary && <Card>
              <h2 className="font-semibold">D03 — Bilan technique</h2>
              <p className="text-sm">Contrôles : {detail.data.controls_performed || 'Non renseignés'}</p>
              <p className="text-sm">Anomalies : {detail.data.anomalies_found || 'Aucune'}</p>
              <p className="text-sm">Résultats : {detail.data.diagnostic_results || 'Non renseignés'}</p>
              <p className="text-sm">Cause : {({ CONFIRMED: 'Confirmée', SUSPECTED: 'Suspectée', UNDETERMINED: 'Indéterminée' } as Record<string, string>)[detail.data.cause_status ?? 'UNDETERMINED']} — {detail.data.cause_details}</p>
              <p className="text-sm">Conclusion : {detail.data.diagnosis_summary}</p>
              <p className="text-sm">Préconisations : {detail.data.recommendations || (detail.data.structuredRecommendations?.length ? `${detail.data.structuredRecommendations.length} préconisation(s) structurée(s)` : 'Aucune')}</p>
              {detail.data.structuredRecommendations?.map(rec => <p key={rec.id} className="text-sm">{rec.kind === 'PART' ? 'Pièce' : rec.kind === 'LABOR' ? 'Prestation' : 'Note'} : {rec.description}{rec.quantity ? ` · ${rec.quantity}` : ''}</p>)}
              <p className="text-sm">Observations : {detail.data.technical_observations || 'Aucune'}</p>
            </Card>}
            {['D04', 'D05', 'CLOSED'].includes(detail.data.active_step ?? '') && <Card padding="none">
              <h2 className="p-3 text-sm font-semibold">{detail.data.intervention_owner==='LCA'?'Chiffrage d’intervention interne':'Devis de réparation — distinct des frais de diagnostic'}</h2>
              <table className="w-full text-xs">
                <thead><tr><th className="p-2 text-left">Élément</th><th>Quantité</th><th>Prix HT</th><th>TVA</th><th>Total HT</th></tr></thead>
                <tbody>
                  {detail.data.items?.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="p-2">{item.description}{detail.data?.active_step === 'D04' && can('service.diagnostic.prepare') && <span className="ml-2 inline-flex gap-1"><Button size="xs" variant="outline" onClick={() => setEditItem({ id: item.id, quantity: String(item.quantity), unitPrice: String(item.unit_price), discount: String(item.discount), overrideReason: '' })}>Modifier</Button><Button size="xs" variant="outline" disabled={run.isPending} onClick={() => void action(() => run.mutateAsync({ path: `/service-diagnostics/${selected}/items/${item.id}`, method: 'DELETE' }), 'Ligne supprimée')}>Supprimer</Button></span>}</td><td>{item.quantity}</td>
                      <td>{item.item_type==='part'&&item.pricing_state!=='PRICED'?'À chiffrer':formatCurrency(Number(item.unit_price))}</td><td>{item.item_type==='part'&&item.pricing_state!=='PRICED'?'—':`${item.tax_rate}%`}</td>
                      <td>{item.item_type==='part'&&item.pricing_state!=='PRICED'?'À chiffrer':formatCurrency(Number(item.line_total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>}
            {detail.data.active_step === 'D04' && editItem.id && <Card>
              <h3 className="font-semibold">Modifier la ligne de chiffrage</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-4"><label className="text-xs">Quantité<input type="number" min="0.01" step="0.01" className="w-full rounded border p-2" value={editItem.quantity} onChange={event => setEditItem(current => ({ ...current, quantity: event.target.value }))} /></label>{detail.data.items?.find(item=>item.id===editItem.id)?.item_type==='labor' && <><label className="text-xs">Prix unitaire HT<input type="number" min="0" step="0.01" className="w-full rounded border p-2" value={editItem.unitPrice} onChange={event => setEditItem(current => ({ ...current, unitPrice: event.target.value }))} /></label><label className="text-xs">Remise HT<input type="number" min="0" step="0.01" className="w-full rounded border p-2" value={editItem.discount} onChange={event => setEditItem(current => ({ ...current, discount: event.target.value }))} /></label><label className="text-xs">Motif de dérogation tarifaire<input className="w-full rounded border p-2" value={editItem.overrideReason} onChange={event => setEditItem(current => ({ ...current, overrideReason: event.target.value }))} /></label></>}</div>
              <div className="mt-3 flex gap-2"><Button disabled={run.isPending} onClick={() => void saveItem()}>Enregistrer la ligne</Button><Button variant="outline" onClick={() => setEditItem({ id: '', quantity: '', unitPrice: '', discount: '', overrideReason: '' })}>Annuler</Button></div>
            </Card>}
            {['D04', 'D05', 'CLOSED'].includes(detail.data.active_step ?? '') && <div className="grid grid-cols-3 gap-2 text-sm">
              <span>{detail.data.items?.some(item=>item.item_type==='part'&&item.pricing_state!=='PRICED')?'Sous-total connu':'Sous-total'} : <b>{formatCurrency(Number(detail.data.subtotal))}</b></span>
              <span>TVA : <b>{formatCurrency(Number(detail.data.tax_total))}</b></span>
              <span>{detail.data.items?.some(item=>item.item_type==='part'&&item.pricing_state!=='PRICED')?'Total partiel, pièces en attente':'Total'} : <b>{formatCurrency(Number(detail.data.total))}</b></span>
            </div>}
            {detail.data.diagnostic_completed_at && <Card>
              <h3 className="text-sm font-semibold">Documents officiels SAV</h3>
              <div className="mt-3 space-y-3">
                <div><p className="text-xs font-semibold text-slate-600">Rapport de diagnostic</p><div className="mt-1 flex flex-wrap gap-2">{!detail.data.reportIssued && can('service.diagnostic.prepare') && <Button size="sm" disabled={run.isPending} onClick={()=>void issueDiagnosticReport()}>Émettre le rapport</Button>}{detail.data.reportIssued && <><Button size="sm" variant="outline" onClick={()=>void showDiagnosticReport('view')}>Consulter</Button><Button size="sm" variant="outline" onClick={()=>void showDiagnosticReport('download')}>Télécharger</Button></>}</div></div>
                {(detail.data.quotation_number || Number(detail.data.reception_group_id?group.data?.quotation_revision:detail.data.quotation_revision??1)>1) && <div className="border-t pt-3"><p className="text-xs font-semibold text-slate-600">Devis de réparation</p><div className="mt-1 flex flex-wrap gap-2">{detail.data.quotation_number && <><Button size="sm" variant="outline" onClick={()=>void showDocument('view')}>Consulter</Button><Button size="sm" variant="outline" onClick={()=>void showDocument('download')}>Télécharger</Button><Button size="sm" variant="outline" onClick={()=>void showDocument('print')}>Imprimer</Button></>}{Number(detail.data.reception_group_id?group.data?.quotation_revision:detail.data.quotation_revision??1)>1&&Array.from({length:Number(detail.data.reception_group_id?group.data?.quotation_revision:detail.data.quotation_revision)-1},(_,index)=>index+1).map(revision=><Button key={revision} size="sm" variant="outline" onClick={()=>void showRepairRevision(revision)}>Archive · révision {revision}</Button>)}</div></div>}
              </div>
            </Card>}
            {detail.data.intervention_owner!=='LCA' && detail.data.active_step === 'D02' && detail.data.diagnosticQuote?.status==='REFUSED' && can('service.diagnostic.prepare') && <Card><h3 className="font-semibold">Clôture après refus du diagnostic</h3><label className="mt-2 block text-xs">Motif de clôture<textarea className="mt-1 w-full rounded border p-2" value={closureReason} onChange={event=>setClosureReason(event.target.value)}/></label><Button variant="outline" disabled={run.isPending||!closureReason.trim()} onClick={()=>void closeWithoutRepair()}>Clôturer sans intervention</Button></Card>}
            {detail.data.active_step === 'D04' && can('service.diagnostic.prepare') && <Card>
              <h2 className="font-semibold">D04 — Préparer le chiffrage de réparation</h2>
              <p className="text-xs text-slate-600">Préconisations du diagnostic : {detail.data.recommendations || (detail.data.structuredRecommendations?.length ? `${detail.data.structuredRecommendations.length} préconisation(s) structurée(s)` : 'Aucune préconisation saisie')}</p>
              {laborRates.isError && <p role="alert" className="text-xs text-red-700">Chargement des barèmes impossible.</p>}
              {detail.data.structuredRecommendations?.map(rec => <div key={rec.id} className="mt-2 flex items-center justify-between rounded border p-2 text-xs"><span>{rec.kind === 'PART' ? 'Pièce' : rec.kind === 'LABOR' ? 'Prestation' : 'Note'} · {rec.description} {rec.quantity ? `· ${rec.quantity}` : ''}</span>{rec.kind === 'NOTE' ? <span>À chiffrer manuellement si nécessaire</span> : <Button size="xs" variant="outline" disabled={run.isPending || detail.data?.items?.some(item => String(item.recommendation_id) === rec.id)} onClick={() => void action(() => run.mutateAsync({ path: `/service-diagnostics/${selected}/recommendations/${rec.id}/quote` }), 'Préconisation chiffrée')}>{detail.data?.items?.some(item => String(item.recommendation_id) === rec.id) ? 'Déjà chiffrée' : 'Reprendre au chiffrage'}</Button>}</div>)}
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <label className="text-xs">Barème horaire<select className="w-full rounded border p-2" value={labor.laborRateId} onChange={event => { const rate = laborRates.data?.rates.find(item => item.id === event.target.value); setLabor(current => ({ ...current, laborRateId: event.target.value, unitPrice: rate ? String(rate.hourlyRate) : '' })); }}><option value="">Sélectionner</option>{laborRates.data?.rates.map(rate => <option key={rate.id} value={rate.id}>{rate.code} — {rate.label} — {formatCurrency(rate.hourlyRate)}/h</option>)}</select></label>
                <label className="text-xs sm:col-span-2">Prestation<input className="w-full rounded border p-2" value={labor.description} onChange={event => setLabor(current => ({ ...current, description: event.target.value }))} /></label>
                <label className="text-xs">Heures<input type="number" min="0.01" step="0.01" className="w-full rounded border p-2" value={labor.quantity} onChange={event => setLabor(current => ({ ...current, quantity: event.target.value }))} /></label>
                <label className="text-xs">Prix horaire HT<input type="number" min="0" step="0.01" className="w-full rounded border p-2" value={labor.unitPrice} onChange={event => setLabor(current => ({ ...current, unitPrice: event.target.value }))} /></label>
                <label className="text-xs">Remise HT<input type="number" min="0" step="0.01" className="w-full rounded border p-2" value={labor.discount} onChange={event => setLabor(current => ({ ...current, discount: event.target.value }))} /></label>
                {laborRates.data?.rates.find(rate => rate.id === labor.laborRateId)?.hourlyRate !== Number(labor.unitPrice) && <label className="text-xs sm:col-span-3">Motif de dérogation tarifaire<input className="w-full rounded border p-2" value={labor.overrideReason} onChange={event => setLabor(current => ({ ...current, overrideReason: event.target.value }))} /></label>}
              </div>
              <div className="mt-3 flex gap-2"><Button disabled={run.isPending} onClick={() => void addLabor()}>Ajouter la prestation</Button><Button variant="outline" disabled={run.isPending} onClick={() => setPartPickerOpen(true)}>Ajouter une pièce</Button></div>{detail.data.items?.some(item=>item.item_type==='part'&&['PENDING','STALE'].includes(item.pricing_state??'')) && <div className="mt-3"><Button disabled={run.isPending} onClick={()=>void sendStorePricing()}>Transmettre au Magasin pour chiffrage</Button></div>}
              {detail.data.pricingRequest && <p className="mt-2 text-xs">Demande {detail.data.pricingRequest.request_number} — {detail.data.pricingRequest.status==='PENDING'?'En attente de chiffrage':detail.data.pricingRequest.status==='IN_PROGRESS'?'Chiffrage en cours':detail.data.pricingRequest.status==='RETURNED'?'Chiffrage reçu':'À rechiffrer'}</p>}
              {!detail.data.items?.length && <p className="mt-2 text-xs text-amber-700">Ajoutez au moins une ligne avant de valider le chiffrage.</p>}
            </Card>}
            {detail.data.active_step === 'D04' && can('service.diagnostic.prepare') && <Card><h3 className="font-semibold">Clôture sans réparation</h3><p className="text-xs">{detail.data.intervention_owner==='LCA'?'Restitution au stock requise après clôture.':'Le diagnostic payant reste facturable selon les conditions acceptées.'}</p><label className="mt-2 block text-xs">Motif de clôture<textarea className="mt-1 w-full rounded border p-2" value={closureReason} onChange={event => setClosureReason(event.target.value)} /></label><Button variant="outline" disabled={run.isPending || !closureReason.trim()} onClick={() => void closeWithoutRepair()}>Clôturer sans réparation</Button></Card>}
            {(detail.data.active_step === 'D05' || detail.data.quotation_number) && <Card><h2 className="font-semibold">{detail.data.intervention_owner==='LCA'?'D05 — Chiffrage d’intervention interne · Destinataire : La Congolaise de l’Automobile':'D05 — Devis et décision du client'}</h2><p className="text-sm">{detail.data.quotation_number ? `Devis ${detail.data.quotation_number} · ${diagnosticStatusLabel(detail.data.status)}` : 'Chiffrage validé, prêt pour émission du devis.'}</p>{group.data&&<div className="mt-3 space-y-1 text-xs"><b>Réception groupée · {group.data.diagnostics.length} véhicules</b>{group.data.diagnostics.map(d=><p key={d.id}><button className="text-blue-700 hover:underline" onClick={()=>setSelected(d.id)}>{d.diagnostic_number} · {d.registration_number} · VIN {d.vin || 'Non renseigné'}</button> — {diagnosticStatusLabel(d.status)} · {d.active_step} · {formatCurrency(Number(d.subtotal??0))} HT</p>)}{group.data.quotation_number&&<p className="font-semibold">Total global : {formatCurrency(Number(group.data.total??0))} TTC</p>}</div>}</Card>}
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
                {technicianCandidates.isError && <p role="alert" className="mt-2 text-xs text-red-700">Chargement des techniciens impossible.</p>}
                <div className="mt-3"><Button variant="outline" disabled={run.isPending || !technicianIds.length || teamSaved} onClick={() => void saveTechnicians()}>Enregistrer l’équipe</Button></div>
                <fieldset className="mt-4 rounded border p-3">
                  <legend className="px-1 text-xs font-semibold">Conditions tarifaires du diagnostic</legend>
                  {detail.data.intervention_owner==='LCA'?<div className="text-xs"><b>Diagnostic gratuit · 0 FCFA HT · 0 FCFA TVA · 0 FCFA TTC</b><p>Autorisation interne obligatoire avant D03.</p></div>:detail.data.pricing_accepted_at ? <div className="text-xs"><b>{detail.data.pricing_mode==='FREE'?'Diagnostic gratuit':'Diagnostic payant'}</b>{detail.data.pricing_mode==='PAID'&&<p>{formatCurrency(Number(detail.data.diagnostic_fee_ht))} HT · {formatCurrency(Number(detail.data.diagnostic_fee_total))} TTC · {detail.data.tax_mode==='TAX_EXEMPT'?'sans TVA':'avec TVA'} · {detail.data.diagnostic_fee_deductible?'déductible si réparation acceptée':'indépendant de la réparation'}</p>}</div> : detail.data.diagnosticQuote?.status==='ISSUED' ? <p className="text-xs">Les conditions sont figées jusqu’à la décision du client.</p> : <div className="space-y-3"><div className="flex gap-5 text-xs"><label><input type="radio" checked={pricingMode==='FREE'} onChange={()=>setPricingMode('FREE')}/> Gratuit</label><label><input type="radio" checked={pricingMode==='PAID'} onChange={()=>setPricingMode('PAID')}/> Payant</label></div>{pricingMode==='PAID'&&<><label className="block text-xs font-semibold">Tarif HT<input aria-label="Tarif diagnostic HT" type="number" min="0.01" step="0.01" className="mt-1 w-full rounded border p-2" value={diagnosticFee} onChange={event=>setDiagnosticFee(event.target.value)}/></label><label className="block text-xs font-semibold">Fiscalité<select className="mt-1 w-full rounded border p-2" value={diagnosticTaxMode} onChange={event=>setDiagnosticTaxMode(event.target.value as 'TAXABLE'|'TAX_EXEMPT')}><option value="TAXABLE">Avec TVA</option>{can('service.tax.override')&&<option value="TAX_EXEMPT">Sans TVA — dérogation</option>}</select></label>{diagnosticTaxMode==='TAX_EXEMPT'&&<label className="block text-xs font-semibold">Justification fiscale<textarea required className="mt-1 w-full rounded border p-2" value={diagnosticTaxJustification} onChange={event=>setDiagnosticTaxJustification(event.target.value)}/></label>}<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={deductible} onChange={event=>setDeductible(event.target.checked)}/> Déduire les frais du montant de la réparation acceptée</label></>}<Button variant="outline" disabled={run.isPending || pricingMode==='PAID' && (!Number(diagnosticFee) || diagnosticTaxMode==='TAX_EXEMPT' && !diagnosticTaxJustification.trim())} onClick={()=>void savePricing()}>Enregistrer les conditions</Button></div>}
                  {detail.data.intervention_owner!=='LCA' && detail.data.pricing_mode !== 'UNKNOWN' && <div className="mt-3 space-y-2 text-xs">
                    {detail.data.diagnosticQuote && <p>Devis {detail.data.diagnosticQuote.quote_number} — {detail.data.diagnosticQuote.status==='ISSUED'?(detail.data.diagnosticQuote.quoteValidity?.isExpired?'Expiré':'En attente de décision'):detail.data.diagnosticQuote.status==='ACCEPTED'?'Accepté':detail.data.diagnosticQuote.status==='REFUSED'?'Refusé':'Remplacé'}</p>}
                    {detail.data.diagnosticQuote && <div className="flex gap-2"><Button variant="outline" onClick={()=>void showDiagnosticQuote('view')}>Consulter le devis</Button><Button variant="outline" onClick={()=>void showDiagnosticQuote('download')}>Télécharger le devis</Button></div>}
                    {can('service.diagnostic.prepare') && !detail.data.pricing_accepted_at && (!detail.data.diagnosticQuote || detail.data.diagnosticQuote.status==='REFUSED') && <Button disabled={run.isPending} onClick={()=>void issueDiagnosticQuote()}>Émettre le devis de diagnostic</Button>}
                    {detail.data.diagnosticQuote?.quoteValidity?.issuedDate&&<p className="text-xs text-slate-600">Émis le {displayValidityDate(detail.data.diagnosticQuote.quoteValidity.issuedDate)} · Validité : 30 jours · Valable jusqu’au {displayValidityDate(detail.data.diagnosticQuote.quoteValidity.validUntilDate)} inclus</p>}{can('service.diagnostic.prepare')&&detail.data.diagnosticQuote?.status==='ISSUED'&&detail.data.diagnosticQuote.quoteValidity?.isExpired&&<Button variant="outline" disabled={run.isPending} onClick={()=>void issueDiagnosticQuote()}>Émettre une nouvelle révision</Button>}{can('service.diagnostic.prepare') && detail.data.diagnosticQuote?.status==='ISSUED' && <div className="flex gap-2"><Button disabled={run.isPending||detail.data.diagnosticQuote.quoteValidity?.isExpired} onClick={()=>void decideDiagnosticQuote('ACCEPTED')}>Enregistrer l’acceptation du client</Button><Button variant="outline" disabled={run.isPending} onClick={()=>void decideDiagnosticQuote('REFUSED')}>Enregistrer le refus</Button></div>}
                  </div>}
                </fieldset>
              </Card>
            )}
            <div className="flex flex-wrap gap-2">
              {mode === 'diagnostics' && detail.data.intervention_owner==='LCA' && can('service.diagnostic.decide') && detail.data.active_step === 'D02' && !detail.data.pricing_accepted_at && <Button disabled={run.isPending} onClick={()=>void authorizeInternal()}>Autoriser le diagnostic interne</Button>}
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D02' && (
                <><p className="w-full text-xs text-amber-700">Préconditions : conditions tarifaires acceptées et au moins un technicien affecté.</p><Button disabled={run.isPending || !detail.data.pricing_accepted_at || !teamSaved} onClick={() => void openDiagnostic()}>Ouvrir le diagnostic</Button></>
              )}
              {mode === 'diagnostics' && detail.data.intervention_owner!=='LCA' && detail.data.pricing_mode==='PAID' && detail.data.diagnostic_completed_at && !detail.data.diagnosticInvoice && can('billing.diagnostic.invoice') && (
                <Button variant="outline" disabled={run.isPending} onClick={() => void invoiceDiagnostic()}>Facturer le diagnostic</Button>
              )}
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D04' && (
                <>
                  <Button disabled={run.isPending || !detail.data.items?.length || detail.data.items.some(item => item.item_type === 'part' && item.pricing_state !== 'PRICED')} onClick={() => void validatePricing()}>Valider le chiffrage</Button>{detail.data.items?.some(item => item.item_type === 'part' && item.pricing_state !== 'PRICED') && <p className="text-xs text-amber-700">Toutes les pièces doivent être chiffrées et transmises par le Magasin.</p>}
                </>
              )}
              {mode === 'diagnostics' && can('service.diagnostic.prepare') && detail.data.active_step === 'D05' && (
                <div className="w-full space-y-3 rounded-md border border-slate-200 p-3">
                  {detail.data.intervention_owner!=='LCA'&&!detail.data.reception_group_id&&<CommercialDiscountField label="Remise commerciale globale du devis" discount={quoteDiscount} base={Number(detail.data.subtotal)} onChange={setQuoteDiscount} />}
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="outline" disabled={run.isPending} onClick={() => void action(() => run.mutateAsync({ path: `/service-diagnostics/${selected}/pricing/reopen` }), 'Chiffrage rouvert')}>Modifier le chiffrage</Button>
                    <Button disabled={run.isPending||Boolean(detail.data.reception_group_id&&group.data?.diagnostics.some(d=>d.active_step!=='D05'))} onClick={() => void issue()}>{detail.data.intervention_owner==='LCA'?'Émettre le chiffrage interne':'Émettre le devis'}</Button>
                  </div>
                </div>
              )}
              {detail.data.intervention_owner!=='LCA'&&(detail.data.reception_group_id?group.data?.quoteValidity:detail.data.quoteValidity)?.issuedDate&&<p className="text-xs text-slate-600">Émis le {displayValidityDate((detail.data.reception_group_id?group.data?.quoteValidity:detail.data.quoteValidity)?.issuedDate)} · Validité : 30 jours · Valable jusqu’au {displayValidityDate((detail.data.reception_group_id?group.data?.quoteValidity:detail.data.quoteValidity)?.validUntilDate)} inclus</p>}
              {['QUOTED','REFUSED'].includes(detail.data.reception_group_id?group.data?.quotation_status??'':detail.data.status)&&!detail.data.repair_order_id&&can('service.diagnostic.prepare')&&<Button variant="outline" disabled={run.isPending} onClick={()=>void reviseRepairQuote()}>{detail.data.intervention_owner==='LCA'?'Réviser le chiffrage interne':'Réviser le devis'}</Button>}
              {detail.data.status === 'QUOTED' && can('service.diagnostic.decide') && (
                <>
                  <Button variant="success" disabled={run.isPending||(detail.data.intervention_owner!=='LCA'&&Boolean((detail.data.reception_group_id?group.data?.quoteValidity:detail.data.quoteValidity)?.isExpired))} onClick={() => void accept()}>{detail.data.intervention_owner==='LCA'?'Validation interne':'Enregistrer l’acceptation du devis'}</Button>
                  <Button variant="danger" disabled={run.isPending} onClick={() => void refuse()}>{detail.data.intervention_owner==='LCA'?'Refus interne':'Enregistrer le refus'}</Button>
                </>
              )}
              {detail.data.intervention_owner==='LCA' && detail.data.active_step==='CLOSED' && !detail.data.repair_order_id && !detail.data.returned_to_stock_at && can('service.diagnostic.prepare') && <Button variant="outline" disabled={run.isPending} onClick={()=>void returnToStock()}>Confirmer la restitution au stock</Button>}
              {detail.data.repair_order_id && (
                <Button onClick={() => navigate(`/service/repair-orders/${detail.data!.repair_order_id}`)}>Ouvrir l’OR</Button>
              )}
            </div>
          </div>
      )}
      <Modal isOpen={partPickerOpen} onClose={() => setPartPickerOpen(false)} title="Ajouter une pièce du catalogue">
        <div className="space-y-3">
          <label className="block text-xs font-semibold">Recherche par référence ou désignation
            <input className="mt-1 w-full rounded border p-2" value={partSearch} onChange={(event) => setPartSearch(event.target.value)} placeholder="Filtrer le catalogue" />
          </label>
          <label className="block text-xs font-semibold">Pièce
            <select className="mt-1 w-full rounded border p-2" value={partId} onChange={(event) => setPartId(event.target.value)}>
              <option value="">{parts.isPending ? 'Recherche en cours…' : 'Sélectionner une pièce'}</option>
              {parts.data?.map((part) => <option key={part.id} value={part.id}>{part.reference} — {part.name} — disponible : {part.availableStock}</option>)}
            </select>
          </label>
          {parts.isError && <p role="alert" className="text-xs text-red-700">Impossible de consulter le catalogue des pièces.</p>}
          <label className="block text-xs font-semibold">Quantité demandée<input className="mt-1 w-full rounded border p-2" type="number" min="1" step="1" value={partQuantity} onChange={(event)=>setPartQuantity(event.target.value)}/></label>
          <p className="text-xs font-semibold text-amber-700">À chiffrer par le Magasin après transmission de la demande.</p>
          <p className="text-xs text-slate-600">La disponibilité est informative. Aucune réservation de stock n’est créée à cette étape.</p>
          <div className="flex justify-end"><Button disabled={run.isPending} onClick={() => void addPart()}>Ajouter au chiffrage</Button></div>
        </div>
      </Modal>
    </div>
  );
}
