import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Button} from '../../components/ui/Button';
import {Modal} from '../../components/ui/Modal';
import {apiRequest} from '../../services/apiClient';
import {useAccountingAccounts} from '../../api/accountingHooks';
import type {StockAcquisition} from '../../api/hrHooks';
import {useAuthStore} from '../../stores/authStore';
import {useUiStore} from '../../stores/uiStore';
import {formatCurrency,formatDate} from '../../lib/utils';

const treatments:Record<string,string>={EXPENSE:'Charge',STOCK:'Stock',FIXED_ASSET:'Immobilisation'};
const field='w-full rounded border p-2';
export function AcquisitionAccountingActions({acquisition,onPrepareEntry}:{acquisition:StockAcquisition;onPrepareEntry?:(acquisition:StockAcquisition)=>void}){
 const can=useAuthStore(s=>s.can),toast=useUiStore(s=>s.addToast),queryClient=useQueryClient();
 const[mode,setMode]=useState<''|'classify'|'link'|'asset'>(''),[treatment,setTreatment]=useState(acquisition.accounting_treatment??''),[entryId,setEntryId]=useState(''),[saving,setSaving]=useState(false);
 const[asset,setAsset]=useState({assetCode:'',description:acquisition.designation,quantity:String(acquisition.quantity),acquisitionValue:String(acquisition.total_acquisition_cost??''),depreciableBase:String(acquisition.total_acquisition_cost??''),residualValue:'0',inServiceDate:'',assetAccountId:'',depreciationAccountId:'',expenseAccountId:'',usefulLifeMonths:'',depreciationMethod:'',depreciationFrequency:''});
 const entries=useQuery({queryKey:['accounting','acquisition',acquisition.id,'entries'],queryFn:()=>apiRequest<any[]>(`/accounting/acquisitions/${acquisition.id}/entries`),enabled:mode==='link'});
 const assets=useQuery({queryKey:['accounting','acquisition',acquisition.id,'assets'],queryFn:()=>apiRequest<any[]>(`/accounting/acquisitions/${acquisition.id}/assets`),enabled:mode==='asset'});
 const accounts=useAccountingAccounts({pageSize:'100',status:'active'});
 const act=async(path:string,method:'PATCH'|'POST',body:unknown,success:string)=>{setSaving(true);try{await apiRequest(path,{method,body:JSON.stringify(body)});await Promise.all([queryClient.invalidateQueries({queryKey:['hr','stock']}),queryClient.invalidateQueries({queryKey:['accounting','acquisition',acquisition.id]})]);toast({type:'success',title:success});setMode('')}catch(error){toast({type:'error',title:'Action comptable impossible',description:error instanceof Error?error.message:'Erreur API'})}finally{setSaving(false)}};
 if(!can('accounting.entry.create'))return null;
 return <><div className="flex flex-wrap gap-1">
  <Button size="xs" variant="outline" onClick={()=>{setTreatment(acquisition.accounting_treatment??'');setMode('classify')}}>Qualifier</Button>
  {acquisition.accounting_treatment&&<Button size="xs" variant="outline" disabled={Boolean(acquisition.accounting_reference||acquisition.accounting_entry_id)} onClick={()=>setMode('link')}>Associer une écriture</Button>}
  {acquisition.accounting_treatment&&onPrepareEntry&&!acquisition.accounting_reference&&!acquisition.accounting_entry_id&&<Button size="xs" variant="outline" onClick={()=>onPrepareEntry(acquisition)}>Préparer une écriture</Button>}
  {acquisition.accounting_treatment==='FIXED_ASSET'&&<Button size="xs" variant="outline" onClick={()=>setMode('asset')}>Immobilisations</Button>}
 </div>
 <Modal isOpen={mode==='classify'} onClose={()=>setMode('')} title="Qualifier l’acquisition"><form className="space-y-3" onSubmit={event=>{event.preventDefault();void act(`/accounting/acquisitions/${acquisition.id}/treatment`,'PATCH',{treatment},'Acquisition qualifiée')}}><p>{acquisition.designation} · {formatCurrency(acquisition.total_acquisition_cost??0,'XAF')}</p><label className="block text-sm">Traitement comptable<select required className={field} value={treatment} onChange={event=>setTreatment(event.target.value)}><option value="">Choisir le traitement</option>{Object.entries(treatments).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><p className="text-xs text-slate-600">Cette décision ne crée aucune écriture comptable.</p><Button type="submit" loading={saving}>Enregistrer la qualification</Button></form></Modal>
 <Modal isOpen={mode==='link'} onClose={()=>setMode('')} title="Associer une écriture interne"><form className="space-y-3" onSubmit={event=>{event.preventDefault();void act(`/accounting/acquisitions/${acquisition.id}/entry`,'POST',{entryId},'Écriture associée')}}><p className="text-sm">Acquisition : {acquisition.designation} · {formatCurrency(acquisition.total_acquisition_cost??0,'XAF')}</p><label className="block text-sm">Écriture comptable existante<select required className={field} value={entryId} onChange={event=>setEntryId(event.target.value)}><option value="">Choisir une écriture de cette agence</option>{entries.data?.map(entry=><option key={entry.id} value={entry.id}>{entry.entryNumber??entry.draftReference} · {formatDate(entry.accountingDate)} · {entry.label} · {formatCurrency(Number(entry.totalDebit),'XAF')}</option>)}</select></label>{entries.error&&<p role="alert">Liste des écritures indisponible.</p>}<p className="text-xs text-slate-600">Vérifiez la pièce et son montant avant l’association. Cette action ne crée aucune écriture.</p><Button type="submit" loading={saving}>Associer</Button></form></Modal>
 <Modal isOpen={mode==='asset'} onClose={()=>setMode('')} title="Immobilisations de l’acquisition"><div className="space-y-3 text-sm"><p>Acquisition RH : {acquisition.designation} · {formatCurrency(acquisition.total_acquisition_cost??0,'XAF')}</p>{assets.data?.map(item=><div key={item.id} className="rounded border p-2"><b>{item.asset_code} — {item.description}</b><br/>Quantité {item.quantity} · Valeur {formatCurrency(Number(item.acquisition_value),'XAF')} · Base {formatCurrency(Number(item.depreciable_base),'XAF')} · Mise en service {item.in_service_date?formatDate(item.in_service_date):'À renseigner'}</div>)}{assets.isSuccess&&!assets.data?.length&&<p>Aucune immobilisation comptable identifiée.</p>}
  <form className="grid gap-2 md:grid-cols-2" onSubmit={event=>{event.preventDefault();void act(`/accounting/acquisitions/${acquisition.id}/assets`,'POST',asset,'Immobilisation enregistrée')}}>
   <label>Code d’immobilisation<input required className={field} value={asset.assetCode} onChange={event=>setAsset({...asset,assetCode:event.target.value})}/></label>
   <label>Désignation<input required className={field} value={asset.description} onChange={event=>setAsset({...asset,description:event.target.value})}/></label>
   <label>Quantité<input required type="number" min="0.001" step="0.001" className={field} value={asset.quantity} onChange={event=>setAsset({...asset,quantity:event.target.value})}/></label>
   <label>Valeur d’acquisition (FCFA)<input required type="number" min="0.01" step="0.01" className={field} value={asset.acquisitionValue} onChange={event=>setAsset({...asset,acquisitionValue:event.target.value})}/></label>
   <label>Base amortissable (FCFA)<input required type="number" min="0" step="0.01" className={field} value={asset.depreciableBase} onChange={event=>setAsset({...asset,depreciableBase:event.target.value})}/></label>
   <label>Valeur résiduelle (FCFA)<input required type="number" min="0" step="0.01" className={field} value={asset.residualValue} onChange={event=>setAsset({...asset,residualValue:event.target.value})}/></label>
   <label>Date de mise en service<input type="date" className={field} value={asset.inServiceDate} onChange={event=>setAsset({...asset,inServiceDate:event.target.value})}/></label>
   {([['assetAccountId','Compte d’immobilisation'],['depreciationAccountId','Compte d’amortissement'],['expenseAccountId','Compte de dotation']] as const).map(([key,label])=><label key={key}>{label}<select className={field} value={asset[key]} onChange={event=>setAsset({...asset,[key]:event.target.value})}><option value="">À définir</option>{accounts.data?.items.filter(account=>account.isPostable).map(account=><option key={account.id} value={account.id}>{account.number} — {account.label}</option>)}</select></label>)}
   <label>Durée (mois)<input type="number" min="1" max="1200" step="1" className={field} value={asset.usefulLifeMonths} onChange={event=>setAsset({...asset,usefulLifeMonths:event.target.value})}/></label>
   <label>Méthode choisie par le comptable<select className={field} value={asset.depreciationMethod} onChange={event=>setAsset({...asset,depreciationMethod:event.target.value})}><option value="">À définir</option><option value="LINEAR">Linéaire</option></select></label>
   <label>Périodicité choisie<select className={field} value={asset.depreciationFrequency} onChange={event=>setAsset({...asset,depreciationFrequency:event.target.value})}><option value="">À définir</option><option value="MONTHLY">Mensuelle</option><option value="QUARTERLY">Trimestrielle</option><option value="YEARLY">Annuelle</option></select></label>
   <div className="md:col-span-2"><p className="mb-2 text-xs text-amber-700">Le calendrier et la comptabilisation des amortissements attendent les règles validées par le comptable.</p><Button type="submit" loading={saving}>Enregistrer l’immobilisation</Button></div>
  </form></div></Modal>
 </>;
}
