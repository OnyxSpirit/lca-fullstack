import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Button} from '../../components/ui/Button';
import {FrenchNativeDateField} from '../../components/common/FrenchNativeDateField';
import {apiRequest} from '../../services/apiClient';
import {useFiscalYears,useJournals} from '../../api/accountingHooks';
import {useUiStore} from '../../stores/uiStore';
import {formatCurrency,formatDate} from '../../lib/utils';
import {AccountingAccountSelect} from './AccountingAccountSelect';

type Kind='IMPAIRMENT'|'IMPAIRMENT_REVERSAL'|'SALE'|'SCRAP';
const labels:Record<Kind,string>={IMPAIRMENT:'Dépréciation',IMPAIRMENT_REVERSAL:'Reprise de dépréciation',SALE:'Cession',SCRAP:'Mise au rebut'};
const states:Record<string,string>={PREPARED:'Écriture à valider et comptabiliser',POSTED:'Comptabilisé',REVERSED:'Contrepassé',CANCELLED:'Abandonné'};
const field='w-full rounded border p-2';
export function FixedAssetEventsPanel({assetId}:{assetId:string}){
 const queryClient=useQueryClient(),toast=useUiStore(s=>s.addToast),years=useFiscalYears(),journals=useJournals(1,100);
 const[state,setState]=useState({type:'IMPAIRMENT' as Kind,date:'',reference:'',reason:'',amount:'',proceeds:'',journalId:'',periodId:'',allowanceAccountId:'',counterAccountId:'',carryingAccountId:'',receivableAccountId:'',proceedsAccountId:''});
 const[saving,setSaving]=useState(false);
 const data=useQuery({queryKey:['accounting','asset',assetId,'events'],queryFn:()=>apiRequest<any>(`/accounting/assets/${assetId}/events`)});
 const set=(key:keyof typeof state,value:string)=>setState(previous=>({...previous,[key]:value}));
 const submit=async(event:React.FormEvent<HTMLFormElement>)=>{event.preventDefault();setSaving(true);try{
  await apiRequest(`/accounting/assets/${assetId}/events`,{method:'POST',body:JSON.stringify(state)});
  await Promise.all([queryClient.invalidateQueries({queryKey:['accounting','asset',assetId,'events']}),queryClient.invalidateQueries({queryKey:['accounting','asset',assetId,'depreciation']}),queryClient.invalidateQueries({queryKey:['accounting','entries']})]);
  toast({type:'success',title:'Écriture patrimoniale préparée'});
 }catch(error){toast({type:'error',title:'Événement patrimonial impossible',description:error instanceof Error?error.message:'Erreur API'})}finally{setSaving(false)}};
 const cancel=async(eventId:string)=>{const reason='Brouillon patrimonial abandonné';setSaving(true);try{await apiRequest(`/accounting/assets/${assetId}/events/${eventId}/cancel`,{method:'POST',body:JSON.stringify({reason})});await data.refetch();toast({type:'success',title:'Brouillon patrimonial abandonné'})}catch(error){toast({type:'error',title:'Abandon impossible',description:error instanceof Error?error.message:'Erreur API'})}finally{setSaving(false)}};
 const accountField=(key:keyof typeof state,label:string,klass:string)=><div><label htmlFor={`asset-event-${assetId}-${key}`}>{label}</label><AccountingAccountSelect id={`asset-event-${assetId}-${key}`} postableOnly classFilter={klass} className={field} placeholder="Choisir un compte" value={state[key]} onChange={value=>set(key,value)}/></div>;
 return <section className="space-y-3 rounded border p-3 text-sm"><h4 className="font-bold">Valeur et événements patrimoniaux</h4>
  {data.error&&<p role="alert">Suivi patrimonial indisponible.</p>}
  {data.data&&<><p>Valeur brute : {formatCurrency(Number(data.data.grossValue),'XAF')} · Amortissements : {formatCurrency(Number(data.data.accumulatedDepreciation),'XAF')} · Dépréciations : {formatCurrency(Number(data.data.impairmentBalance),'XAF')} · Valeur nette : {formatCurrency(Number(data.data.netBookValue),'XAF')} · {data.data.active?'Actif':'Sorti du patrimoine actif'}</p>
   {data.data.events?.map((item:any)=><p key={item.id} className="border-t py-2">{labels[item.event_type as Kind]} · {formatDate(item.event_date)} · {item.reference} · {states[item.state]??item.state} · {item.reason} · VNC {formatCurrency(Number(item.net_book_value),'XAF')}{item.event_type==='SALE'&&` · Prix ${formatCurrency(Number(item.proceeds),'XAF')} · Résultat ${formatCurrency(Number(item.disposal_result),'XAF')}`}{item.entry_id&&` · Écriture n° ${item.entry_number??item.entry_id}`}{item.state==='PREPARED'&&<Button size="xs" variant="outline" disabled={saving} onClick={()=>void cancel(String(item.id))}>Abandonner</Button>}</p>)}
  </>}
  {data.data?.active&&<form className="grid gap-2 sm:grid-cols-2" onSubmit={event=>void submit(event)}><label>Opération<select required className={field} value={state.type} onChange={event=>set('type',event.target.value)}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>Date<FrenchNativeDateField className={field} value={state.date} onChange={event=>set('date',event.target.value)}/></label><label>Référence<input required maxLength={80} className={field} value={state.reference} onChange={event=>set('reference',event.target.value)}/></label><label>Justification<input required maxLength={500} className={field} value={state.reason} onChange={event=>set('reason',event.target.value)}/></label>
   {(state.type==='IMPAIRMENT'||state.type==='IMPAIRMENT_REVERSAL')&&<><label>Montant (FCFA)<input required min="0.01" step="0.01" type="number" className={field} value={state.amount} onChange={event=>set('amount',event.target.value)}/></label>{accountField('allowanceAccountId','Compte de dépréciation','2')}{accountField('counterAccountId',state.type==='IMPAIRMENT'?'Compte de dotation':'Compte de reprise',state.type==='IMPAIRMENT'?'6':'7')}</>}
   {(state.type==='SALE'||state.type==='SCRAP')&&<>{accountField('carryingAccountId','Compte de valeur comptable sortie','6')}{data.data&&Number(data.data.impairmentBalance)>0&&accountField('allowanceAccountId','Compte de dépréciation','2')}</>}
   {state.type==='SALE'&&<><label>Prix de cession (FCFA)<input required min="0.01" step="0.01" type="number" className={field} value={state.proceeds} onChange={event=>set('proceeds',event.target.value)}/></label>{accountField('receivableAccountId','Compte de créance de cession','4')}{accountField('proceedsAccountId','Compte de produit de cession','7')}</>}
   <label>Journal<select required className={field} value={state.journalId} onChange={event=>set('journalId',event.target.value)}><option value="">Choisir un journal</option>{journals.data?.items.filter(item=>item.isActive).map(item=><option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}</select></label><label>Période ouverte<select required className={field} value={state.periodId} onChange={event=>set('periodId',event.target.value)}><option value="">Choisir une période</option>{years.data?.filter(item=>item.periodId&&item.periodStatus==='OPEN').map(item=><option key={item.periodId} value={item.periodId!}>{item.code} — {item.periodName}</option>)}</select></label><div className="sm:col-span-2"><p className="mb-2 text-xs text-slate-600">La sortie et la valeur comptable changent après comptabilisation de l’écriture préparée.</p><Button loading={saving}>Préparer l’écriture</Button></div>
  </form>}
 </section>;
}
