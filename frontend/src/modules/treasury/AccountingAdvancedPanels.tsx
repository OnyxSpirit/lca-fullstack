import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import{useState}from'react';
import{useQuery}from'@tanstack/react-query';
import{Download,PlayCircle,LockKeyhole,LockOpen,Eye}from'lucide-react';
import{Card}from'../../components/ui/Card';import{Button}from'../../components/ui/Button';import{Modal}from'../../components/ui/Modal';import{apiDownload,apiRequest}from'../../services/apiClient';import{formatCurrency,formatDate,formatDateTime}from'../../lib/utils';
import{useLedger,useBalance,useAuxiliaries,useAdvancedJournals,useControlRuns,useControlDetail,useClosures,useStatementTemplates,useExchangeProfiles,useAdvancedAction}from'../../api/accountingAdvancedHooks';import{useFiscalYears}from'../../api/accountingHooks';import{useAuthStore}from'../../stores/authStore';import{useUiStore}from'../../stores/uiStore';
import{ClientPagination,useClientPagination}from'../../components/common/ClientPagination';
import{ServerPagination}from'../../components/common/ServerPagination';
import{accountingCodeLabel}from'../../lib/userFacingLabels';
import{AccountingSubtabs}from'./AccountingSubtabs';
import{selectCurrentFiscalYear}from'./accountingFiscalSelection';
const today=()=>new Date().toISOString().slice(0,10),start=()=>`${new Date().getFullYear()}-01-01`;
type AnalysisReport = 'ledger'|'balance'|'auxiliaries'|'journals';
function Export({report,from,to}:{report:AnalysisReport;from:string;to:string}){
  const toast=useUiStore(s=>s.addToast);
  const names:Record<AnalysisReport,string>={ledger:'grand-livre-comptable',balance:'balance-generale',auxiliaries:'balance-auxiliaire',journals:'synthese-journaux-comptables'};
  const download=async(format:string)=>{
    try{
      const query=new URLSearchParams({from,to});
      const blob=await apiDownload(`/accounting/advanced/export/${report}/${format}?${query}`);
      const url=URL.createObjectURL(blob),anchor=document.createElement('a');
      anchor.href=url;anchor.download=`${names[report]}.${format}`;anchor.click();URL.revokeObjectURL(url);
    }catch(error){toast({type:'error',title:'Export comptable impossible',description:error instanceof Error?error.message:'Erreur de téléchargement'})}
  };
  return <div className="flex gap-1">{['pdf','xlsx','csv'].map(format=><Button key={format} size="xs" variant="outline" icon={<Download className="h-3 w-3"/>} onClick={()=>void download(format)}>{format.toUpperCase()}</Button>)}</div>;
}
function Table({headers,rows=[]}:{headers:string[];rows?:any[][]}){return <ClientPagination<any[]> items={rows} label="ligne(s)" render={visible=><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-left text-xs text-slate-500">{headers.map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{visible.map((r,i)=><tr key={i} className="border-b">{r.map((x,j)=><td key={j} className="p-2">{x??'—'}</td>)}</tr>)}</tbody></table>{!visible.length&&<p className="py-8 text-center text-sm text-slate-500">Aucune donnée sur ce périmètre.</p>}</div>}/>}
type ThirdPartyCandidate={id:string;entryNumber:string;accountingDate:string;sourceType:string;sourceId:string;status:'CERTAIN'|'BLOCKED';thirdParty?:{type:string;id:string;name:string};reason?:string};
export function HistoricalThirdParties(){
 const can=useAuthStore(s=>s.can),toast=useUiStore(s=>s.addToast),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(20),[pending,setPending]=useState('');
 const preview=useQuery({queryKey:['accounting','historical-third-parties',page,pageSize],queryFn:()=>apiRequest<{items:ThirdPartyCandidate[];total:number;page:number;pageSize:number}>(`/accounting/advanced/historical-third-parties?page=${page}&pageSize=${pageSize}`)});
 const attach=async(item:ThirdPartyCandidate)=>{if(!item.thirdParty)return;setPending(item.id);try{await apiRequest(`/accounting/advanced/historical-third-parties/${item.id}/attach`,{method:'POST',body:JSON.stringify({expectedPartyId:item.thirdParty.id})});toast({type:'success',title:'Tiers historique rattaché'});await preview.refetch()}catch(error){toast({type:'error',title:'Rattachement impossible',description:error instanceof Error?error.message:'Source à vérifier'})}finally{setPending('')}};
 const labels:Record<string,string>={INVOICE:'Facture client',PAYMENT:'Encaissement client',CREDIT_NOTE:'Avoir client',PAYMENT_REFUND:'Remboursement client',SUPPLIER_INVOICE:'Facture fournisseur',SUPPLIER_CREDIT:'Avoir fournisseur'};
 return <div className="mt-4 space-y-2"><h3 className="font-semibold">Rattachement historique des tiers</h3><p className="text-xs text-slate-600">La source et l’agence sont vérifiées à chaque rattachement. Les cas sans correspondance certaine restent à examiner.</p>{preview.error&&<p role="alert" className="text-sm text-red-700">Prévisualisation indisponible.</p>}<div className="overflow-x-auto"><table className="w-full min-w-[700px] text-sm"><thead><tr className="border-b text-left"><th>Écriture</th><th>Source</th><th>Tiers proposé</th><th>Résultat</th><th>Action</th></tr></thead><tbody>{preview.data?.items.map(item=><tr key={item.id} className="border-b"><td>{item.entryNumber} · {formatDate(item.accountingDate)}</td><td>{labels[item.sourceType]??'Source inconnue'} n° {item.sourceId}</td><td>{item.thirdParty?.name??'—'}</td><td>{item.status==='CERTAIN'?'Correspondance certaine':item.reason??'À examiner'}</td><td>{item.status==='CERTAIN'&&can('accounting.entry.update')&&<Button size="xs" variant="outline" loading={pending===item.id} onClick={()=>void attach(item)}>Rattacher</Button>}</td></tr>)}</tbody></table>{!preview.isLoading&&!preview.data?.items.length&&<p className="py-4 text-sm text-slate-500">Aucune écriture admissible.</p>}</div><ServerPagination page={preview.data?.page??page} pageSize={pageSize} total={preview.data?.total??0} loading={preview.isFetching} label="écriture(s)" onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1)}}/></div>;
}
export function AccountingAnalysisPanel(){
  const can=useAuthStore(s=>s.can);
  const[view,setView]=useState<'ledger'|'balance'|'aux'|'journals'>('ledger'),[from,setFrom]=useState(start()),[to,setTo]=useState(today());
  const filters={from,to};
  const ledger=useLedger(filters),balance=useBalance(filters),aux=useAuxiliaries(filters),journals=useAdvancedJournals(filters);
  const views=[['ledger','Grand livre'],['balance','Balance générale'],['aux','Auxiliaires'],['journals','Journaux']] as const;
  const report:AnalysisReport=view==='aux'?'auxiliaries':view;
  return <div className="space-y-4"><Card><div className="flex flex-wrap items-end gap-2">
    <label className="text-sm">Date de début<FrenchNativeDateField className="block rounded-lg border p-2" value={from} onChange={e=>setFrom(e.target.value)}/></label>
    <label className="text-sm">Date de fin<FrenchNativeDateField className="block rounded-lg border p-2" value={to} onChange={e=>setTo(e.target.value)}/></label>
    {views.map(([key,label])=><Button key={key} variant={view===key?'primary':'outline'} onClick={()=>setView(key)}>{label}</Button>)}
    {can('accounting.advanced.export')&&<Export report={report} from={from} to={to}/>}
  </div></Card>
  {view==='ledger'&&<Card><Table headers={['Compte','Date','Pièce','Libellé','Débit','Crédit','Solde']} rows={ledger.data?.items.map((x:any)=>[x.accountNumber,formatDate(x.accountingDate),x.entryNumber,x.label,formatCurrency(Number(x.debit),'XAF'),formatCurrency(Number(x.credit),'XAF'),formatCurrency(Number(x.runningBalance),'XAF')])}/></Card>}
  {view==='balance'&&<Card><Table headers={['Compte','Intitulé','Ouverture','Débit','Crédit','Solde']} rows={balance.data?.items.map((x:any)=>[x.accountNumber,x.accountLabel,...['opening','movementDebit','movementCredit','closing'].map(k=>formatCurrency(Number(x[k]),'XAF'))])}/></Card>}
  {view==='aux'&&<Card><p className="mb-3 text-xs text-amber-700">{aux.data?.notice} Écritures sans tiers : {aux.data?.unidentifiedEntries??0}.</p><Table headers={['Tiers','Compte','Ouverture','Débit','Crédit','Solde']} rows={aux.data?.items.map((x:any)=>[x.thirdPartyName??x.thirdPartyId,x.accountNumber,...['opening','movementDebit','movementCredit','closing'].map(k=>formatCurrency(Number(x[k]),'XAF'))])}/><HistoricalThirdParties/></Card>}
  {view==='journals'&&<Card><Table headers={['Journal','Pièces','Première date','Dernière date','Débit','Crédit','Séquence']} rows={journals.data?.map((x:any)=>[`${x.code} — ${x.name}`,x.entryCount,formatDate(x.firstDate),formatDate(x.lastDate),formatCurrency(Number(x.debit),'XAF'),formatCurrency(Number(x.credit),'XAF'),x.sequenceStatus==='CONTINUOUS'?'Continue':'À vérifier'])}/></Card>}
  </div>;
}
export function AccountingControlsPanel() {
  const can = useAuthStore(s => s.can);
  const toast = useUiStore(s => s.addToast);
  const runs = useControlRuns();
  const closures = useClosures();
  const years = useFiscalYears();
  const action = useAdvancedAction();
  const uniqueYears = years.data?.filter((x, i, all) => all.findIndex(y => y.id === x.id) === i) ?? [];
  const [yearFilter, setYearFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const businessToday = new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Brazzaville' });
  const currentYear = selectCurrentFiscalYear(uniqueYears,businessToday);
  const selectedYear = yearFilter === 'all' ? '' : yearFilter || currentYear?.id || '';
  const periods = (years.data ?? []).filter(x => x.periodId && (!selectedYear || x.id === selectedYear) && (!statusFilter || x.periodStatus === statusFilter));
  const periodPage = useClientPagination(periods, undefined, 'période(s) comptable(s)');
  const yearPage = useClientPagination(uniqueYears, undefined, 'exercice(s) annuel(s)');
  const [selected, setSelected] = useState('');
  const detail = useControlDetail(selected);
  const [reopen, setReopen] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const run = async (path: string, body: unknown = {}, success = 'Action comptable terminée') => {
    setError('');
    try {
      await action.mutateAsync({ path, body });
      toast({ type: 'success', title: success });
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Action impossible';
      setError(message);
      toast({ type: 'error', title: 'Action impossible', description: message });
      return false;
    }
  };

  return <>
    <AccountingSubtabs sections={[
      { id: 'controls-history', label: 'Contrôles comptables', content: <div className="space-y-4">
        {can('accounting.control.execute') && <Button icon={<PlayCircle className="h-4 w-4" />} loading={action.isPending} onClick={() => void run('/accounting/advanced/controls/run', {}, 'Contrôles exécutés')}>Exécuter les contrôles</Button>}
        {error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Card>
          <h3 className="mb-3 font-bold">Historique des contrôles</h3>
          <Table headers={['Exécution', 'État', 'Anomalies', 'Périmètre', 'Détail']} rows={runs.data?.map(x => [
            formatDateTime(x.started_at), accountingCodeLabel(x.status), x.anomaly_count,
            `${accountingCodeLabel(x.scope_type)}${x.scope_id ? ` · ${x.scope_id}` : ''}`,
            <Button key={x.id} size="xs" variant="outline" icon={<Eye className="h-3 w-3" />} onClick={() => setSelected(String(x.id))}>Consulter</Button>,
          ])} />
          {runs.error && <p role="alert" className="text-sm text-red-700">{runs.error instanceof Error ? runs.error.message : 'Historique indisponible'}</p>}
        </Card>
      </div> },
      { id: 'period-closures', label: 'Clôtures de périodes', content: can('accounting.closure.manage') && <Card>
        <h3 className="mb-3 font-bold">Clôtures de périodes</h3>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <label className="block min-w-44 text-xs font-semibold">Exercice
            <select className="mt-1 block min-h-10 w-full rounded border px-3 py-2" value={yearFilter || currentYear?.id || 'all'} onChange={e => { setYearFilter(e.target.value); periodPage.setPage(1); }}>
              <option value="all">Tous les exercices</option>
              {uniqueYears.map(y => <option key={y.id} value={y.id}>{y.code}</option>)}
            </select>
          </label>
          <label className="block min-w-44 text-xs font-semibold">État
            <select className="mt-1 block min-h-10 w-full rounded border px-3 py-2" value={statusFilter} onChange={e => { setStatusFilter(e.target.value); periodPage.setPage(1); }}>
              <option value="">Tous les états</option><option value="OPEN">Ouvert</option><option value="CLOSED">Clôturé</option>
            </select>
          </label>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-2">Exercice</th><th className="p-2">Période</th><th className="p-2">Date de début</th><th className="p-2">Date de fin</th><th className="p-2">État</th><th className="p-2">Actions</th></tr></thead><tbody>
        {periodPage.visible.map(p => <tr key={p.periodId!} className="border-b">
          <td className="p-2">{p.code}</td><td className="p-2">{p.periodName}</td><td className="p-2">{p.periodStart ? formatDate(p.periodStart) : '—'}</td><td className="p-2">{p.periodEnd ? formatDate(p.periodEnd) : '—'}</td><td className="p-2">{accountingCodeLabel(p.periodStatus)}</td>
          <td className="flex gap-2 p-2">{p.periodStatus === 'OPEN' ? <>
            <Button size="xs" variant="outline" disabled={action.isPending} onClick={() => void run(`/accounting/advanced/periods/${p.periodId}/prepare`, {}, 'Clôture préparée')}>Préparer</Button>
            <Button size="xs" icon={<LockKeyhole className="h-3 w-3" />} disabled={action.isPending} onClick={() => void run(`/accounting/advanced/periods/${p.periodId}/close`, {}, 'Période clôturée')}>Clôturer</Button>
          </> : <Button size="xs" variant="outline" icon={<LockOpen className="h-3 w-3" />} onClick={() => { setReason(''); setError(''); setReopen({ id: p.periodId!, name: p.periodName ?? p.code }); }}>Rouvrir</Button>}</td>
        </tr>)}
        </tbody></table></div>
        {periodPage.controls}
      </Card> },
      { id: 'closure-journal', label: 'Journal des clôtures', content: <Card>
        <h3 className="mb-2 font-bold">Journal des clôtures</h3>
        <Table headers={['Période', 'État', 'Préparée', 'Clôturée', 'Motif']} rows={closures.data?.map(x => [x.periodName ?? x.fiscalYearCode, accountingCodeLabel(x.status), formatDate(x.prepared_at), x.closed_at ? formatDate(x.closed_at) : '—', x.reason ?? '—'])} />
        {closures.error && <p role="alert" className="text-sm text-red-700">{closures.error instanceof Error ? closures.error.message : 'Journal indisponible'}</p>}
      </Card> },
      { id: 'annual-closure', label: 'Clôture annuelle et report à nouveau', content: <Card>
        <h3 className="font-bold">Clôture annuelle et report à nouveau</h3>
        <p className="mt-2 text-sm text-amber-700">Préparation uniquement : comptabilisation bloquée tant que le journal, les contreparties et les règles d’affectation du résultat ne sont pas validés.</p>
        {can('accounting.closure.manage') && yearPage.visible.map(y => <Button key={y.id} className="mr-2 mt-3" size="xs" variant="outline" disabled={action.isPending} onClick={() => void run(`/accounting/advanced/fiscal-years/${y.id}/prepare-close`, {}, `Préparation ${y.code} analysée`)}>Préparer {y.code}</Button>)}
        {yearPage.controls}
      </Card> },
      { id: 'carryforward', label: 'Préparer le report à nouveau', content: <CarryforwardPreparationPanel /> },
    ]} />
    <Modal isOpen={Boolean(selected)} onClose={() => setSelected('')} title="Détail du contrôle">
      <p className="mb-3 text-sm">Exécution : {detail.data?.started_at ? formatDateTime(detail.data.started_at) : 'Chargement…'} · Périmètre : {accountingCodeLabel(detail.data?.scope_type)} · État : <b>{detail.data?.status ? accountingCodeLabel(detail.data.status) : 'Chargement…'}</b> · Anomalies : {detail.data?.anomaly_count ?? '—'}</p>
      <Table headers={['Sévérité', 'Contrôle', 'Référence', 'Message']} rows={detail.data?.anomalies?.map((x: any) => [accountingCodeLabel(x.severity), accountingCodeLabel(x.control_code), x.reference, x.message])} />
    </Modal>
    <Modal isOpen={Boolean(reopen)} onClose={() => !action.isPending && setReopen(null)} title={`Rouvrir ${reopen?.name ?? 'la période'}`} description="La réouverture est auditée. Un motif explicite d’au moins dix caractères est obligatoire.">
      <form className="space-y-3" onSubmit={async e => { e.preventDefault(); if (reason.trim().length < 10) { setError('Le motif doit contenir au moins dix caractères.'); return; } if (await run(`/accounting/advanced/periods/${reopen!.id}/reopen`, { reason }, 'Période rouverte')) setReopen(null); }}>
        <label className="block text-xs font-semibold">Motif détaillé de la réouverture<textarea className="mt-1 block w-full rounded-lg border p-3 text-sm" minLength={10} required value={reason} onChange={e => setReason(e.target.value)} placeholder="Motif détaillé de la réouverture" /></label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={action.isPending} onClick={() => setReopen(null)}>Annuler</Button><Button type="submit" loading={action.isPending}>Confirmer la réouverture</Button></div>
      </form>
    </Modal>
  </>;
}
export function AccountingStatementsPanel(){const templates=useStatementTemplates(),profiles=useExchangeProfiles();return <div className="grid gap-4 lg:grid-cols-2"><Card><h3 className="font-bold">États financiers préparatoires</h3><p className="mt-2 text-sm text-slate-600">Aucun état officiel SYSCOHADA n’est présenté sans nomenclature, source et validation réglementaire.</p>{templates.data?.map((x:any)=><div key={x.id} className="mt-3 rounded bg-slate-50 p-3 text-sm"><b>{x.name}</b><p>{accountingCodeLabel(x.statement_type)} · {accountingCodeLabel(x.validation_status)} · {x.mappingCount} correspondance(s)</p><small>{x.reference_source??'Source réglementaire non renseignée'}</small></div>)}{!templates.isLoading&&!templates.data?.length&&<p className="mt-3 text-sm text-slate-500">Aucun modèle configuré.</p>}</Card><Card><h3 className="font-bold">Profils d’échange comptable</h3><p className="mt-2 text-sm text-slate-600">Consultation uniquement. Un adaptateur Sage reste désactivé sans produit, version et format cible validés.</p>{profiles.data?.map((x:any)=><div key={x.id} className="mt-3 rounded bg-slate-50 p-3 text-sm"><b>{x.name}</b><p>{x.target_product} {x.target_version??''} · {accountingCodeLabel(x.direction)} · {x.format_code}</p><small>{accountingCodeLabel(x.validation_status)}</small></div>)}{!profiles.isLoading&&!profiles.data?.length&&<p className="mt-3 text-sm text-slate-500">Aucun profil d’échange configuré.</p>}</Card></div>}

export function CarryforwardPreparationPanel(){const can=useAuthStore(s=>s.can),toast=useUiStore(s=>s.addToast),years=useFiscalYears(),action=useAdvancedAction(),[source,setSource]=useState(''),[destination,setDestination]=useState(''),[result,setResult]=useState<any>(null),[error,setError]=useState('');const unique=years.data?.filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i)??[];if(!can('accounting.carryforward.manage'))return null;const prepare=async()=>{setError('');setResult(null);try{const response=await action.mutateAsync({path:'/accounting/advanced/carryforward/prepare',body:{sourceFiscalYearId:source,destinationFiscalYearId:destination}});setResult(response);toast({type:'success',title:'Report à nouveau analysé',description:'La préparation reste bloquée jusqu’à validation des paramètres comptables.'})}catch(e){const message=e instanceof Error?e.message:'Préparation impossible';setError(message);toast({type:'error',title:'Préparation impossible',description:message})}};return <Card><h3 className="font-bold">Préparer le report à nouveau</h3><p className="mt-2 text-sm text-slate-600">Cette étape calcule les soldes sans générer d’écriture. La comptabilisation demeure interdite tant que le journal d’ouverture et les contreparties ne sont pas validés.</p><div className="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"><label className="block min-w-0 text-xs font-semibold">Exercice source<select className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={source} onChange={e=>setSource(e.target.value)}><option value="">Choisir un exercice source</option>{unique.map(y=><option key={y.id} value={y.id}>{y.code}</option>)}</select></label><label className="block min-w-0 text-xs font-semibold">Exercice destination<select className="mt-1 block min-h-10 w-full rounded-lg border px-3 py-2" value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choisir un exercice destination</option>{unique.filter(y=>y.id!==source).map(y=><option key={y.id} value={y.id}>{y.code}</option>)}</select></label><Button className="self-end justify-self-start" disabled={!source||!destination||source===destination||action.isPending} loading={action.isPending} onClick={()=>void prepare()}>Préparer</Button></div>{result&&<p role="status" className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">État : {accountingCodeLabel(result.status)}. {result.blockingReason} · {result.balances?.length??0} solde(s) calculé(s).</p>}{error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}</Card>}
