import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {Button} from '../../components/ui/Button';
import {Card} from '../../components/ui/Card';
import {formatCurrency} from '../../lib/utils';
import {apiRequest} from '../../services/apiClient';
import {useAuthStore} from '../../stores/authStore';

type Method={id:string;name:string;code:string;isActive?:boolean};
type CashBox={id:string;treasuryAccountId:string;name:string;description:string|null;currencyCode:string;balance:number;isActive:boolean;isDeleted:boolean;hasPendingTransfer:boolean;methods:Method[]};
type Draft={name:string;description:string;methodIds:string[];isActive:boolean};
const blank=():Draft=>({name:'',description:'',methodIds:[],isActive:true});

export function OperationalCashBoxesPanel({domain}:{domain:'sav'|'parts'}){
  const upper=domain==='sav'?'SAV':'PARTS',prefix=domain==='sav'?'service':'parts',agencyId=useAuthStore(s=>s.currentAgency?.id),can=useAuthStore(s=>s.can),qc=useQueryClient();
  const base=`/operational-finance/${upper}/cash-boxes`;
  const [draft,setDraft]=useState<Draft>(blank),[editing,setEditing]=useState<string|null>(null),[error,setError]=useState('');
  const boxes=useQuery({queryKey:[domain,'cash-boxes',agencyId],queryFn:()=>apiRequest<CashBox[]>(base),enabled:Boolean(agencyId)&&can(`${prefix}.transit.view`)});
  const methods=useQuery({queryKey:[domain,'cash-methods',agencyId],queryFn:()=>apiRequest<{methods:Method[]}>(`/operational-finance/${upper}/routes`),enabled:Boolean(agencyId)&&can(`${prefix}.transit.view`)});
  const refresh=()=>{void qc.invalidateQueries({queryKey:[domain,'cash-boxes']});void qc.invalidateQueries({queryKey:[domain,'transit']});void qc.invalidateQueries({queryKey:[domain,'operational-routes']});void qc.invalidateQueries({queryKey:['treasury','accounts']})};
  const save=useMutation({mutationFn:()=>apiRequest(editing?`${base}/${editing}`:base,{method:editing?'PATCH':'POST',body:JSON.stringify({...draft,paymentMethodIds:draft.methodIds})}),onSuccess:()=>{setDraft(blank());setEditing(null);setError('');refresh()}});
  const retire=useMutation({mutationFn:({id,action}:{id:string;action:'deactivate'|'delete'})=>apiRequest(`${base}/${id}/${action}`,{method:'POST'}),onSuccess:refresh});
  const choose=(methodId:string)=>setDraft(current=>({...current,methodIds:current.methodIds.includes(methodId)?current.methodIds.filter(id=>id!==methodId):[...current.methodIds,methodId]}));
  const beginEdit=(box:CashBox)=>{setEditing(box.id);setDraft({name:box.name,description:box.description??'',methodIds:box.methods.map(method=>method.id),isActive:box.isActive});setError('')};
  const canManage=can(`${prefix}.transit.configure`),canRetire=can(`${prefix}.transit.cash.retire`);
  return <Card><h3 className="mb-3 font-semibold">Caisses {domain==='sav'?'SAV':'Magasin'}</h3>
    {boxes.isError&&<p role="alert" className="text-sm text-red-700">{boxes.error.message}</p>}
    <div className="grid gap-2 md:grid-cols-2">{boxes.data?.map(box=><div key={box.id} className="rounded-lg border border-slate-200 p-3 text-xs">
      <div className="flex items-start justify-between gap-2"><b>{box.name}</b><span>{box.isDeleted?'Supprimée':box.isActive?'Active':'Inactive'}</span></div>
      {box.description&&<p className="mt-1 text-slate-600">{box.description}</p>}
      <p className="mt-2 font-semibold">{formatCurrency(box.balance,box.currencyCode)}</p>
      <p className="text-slate-500">{box.methods.map(method=>method.name).join(', ')||'Aucun moyen associé'}</p>
      {!box.isDeleted&&<div className="mt-2 flex gap-2">
        {canManage&&<Button size="xs" variant="outline" onClick={()=>beginEdit(box)}>Modifier</Button>}
        {canRetire&&box.isActive&&Math.round(box.balance*100)===0&&!box.hasPendingTransfer&&<Button size="xs" variant="outline" onClick={()=>retire.mutate({id:box.id,action:'deactivate'})}>Désactiver</Button>}
        {canRetire&&!box.isActive&&Math.round(box.balance*100)===0&&!box.hasPendingTransfer&&<Button size="xs" variant="outline" onClick={()=>retire.mutate({id:box.id,action:'delete'})}>Supprimer</Button>}
      </div>}
    </div>)}</div>
    {retire.isError&&<p role="alert" className="mt-2 text-sm text-red-700">{retire.error.message}</p>}
    {canManage&&<form className="mt-4 space-y-3 border-t pt-3" onSubmit={event=>{event.preventDefault();if(!draft.methodIds.length){setError('Sélectionnez au moins un moyen de paiement.');return}setError('');save.mutate()}}>
      <h4 className="text-sm font-semibold">{editing?'Modifier la caisse':'Créer une caisse'}</h4>
      <div className="grid gap-2 md:grid-cols-2"><input required maxLength={150} aria-label="Nom de la caisse" placeholder="Nom de la caisse" className="rounded-lg border p-2 text-xs" value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})}/><input maxLength={1000} aria-label="Description de la caisse" placeholder="Description facultative" className="rounded-lg border p-2 text-xs" value={draft.description} onChange={event=>setDraft({...draft,description:event.target.value})}/></div>
      <fieldset className="flex flex-wrap gap-3 text-xs"><legend className="mb-1 font-semibold">Moyens de paiement acceptés</legend>{methods.data?.methods.map(method=><label key={method.id} className="flex items-center gap-1"><input type="checkbox" checked={draft.methodIds.includes(method.id)} onChange={()=>choose(method.id)}/>{method.name}</label>)}</fieldset>
      {!editing&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.isActive} onChange={event=>setDraft({...draft,isActive:event.target.checked})}/>Caisse active</label>}
      {error&&<p role="alert" className="text-xs text-red-700">{error}</p>}{save.isError&&<p role="alert" className="text-xs text-red-700">{save.error.message}</p>}
      <div className="flex gap-2"><Button type="submit" loading={save.isPending}>{editing?'Enregistrer les modifications':'Créer la caisse'}</Button>{editing&&<Button type="button" variant="outline" onClick={()=>{setEditing(null);setDraft(blank())}}>Annuler</Button>}</div>
    </form>}
  </Card>;
}
