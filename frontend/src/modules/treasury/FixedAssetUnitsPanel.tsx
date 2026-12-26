import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Button} from '../../components/ui/Button';
import {apiRequest} from '../../services/apiClient';
import {useUiStore} from '../../stores/uiStore';

export function FixedAssetUnitsPanel({assetId}:{assetId:string}){
 const queryClient=useQueryClient(),toast=useUiStore(s=>s.addToast),[code,setCode]=useState(''),[serial,setSerial]=useState(''),[saving,setSaving]=useState(false);
 const units=useQuery({queryKey:['accounting','asset',assetId,'units'],queryFn:()=>apiRequest<{id:string;unitCode:string;serialNumber:string|null;assignmentId:string|null}[]>(`/accounting/assets/${assetId}/units`)});
 const submit=async(event:React.FormEvent<HTMLFormElement>)=>{event.preventDefault();setSaving(true);try{await apiRequest(`/accounting/assets/${assetId}/units`,{method:'POST',body:JSON.stringify({unitCode:code,serialNumber:serial})});await queryClient.invalidateQueries({queryKey:['accounting','asset',assetId,'units']});setCode('');setSerial('');toast({type:'success',title:'Bien physique identifié'})}catch(error){toast({type:'error',title:'Identification impossible',description:error instanceof Error?error.message:'Erreur API'})}finally{setSaving(false)}};
 return <section className="space-y-2 rounded border p-3 text-sm"><h4 className="font-bold">Biens physiques individualisés</h4><p className="text-xs text-slate-600">Les biens historiques restent sans identité attribuée automatiquement. Chaque code enregistré désigne un objet physique de cette immobilisation.</p>{units.error&&<p role="alert">Liste des biens indisponible.</p>}{units.data?.map(item=><p key={item.id} className="border-b py-1">{item.unitCode}{item.serialNumber&&` · Série ${item.serialNumber}`} · {item.assignmentId?`Affectation n° ${item.assignmentId}`:'Disponible'}</p>)}<form className="grid gap-2 sm:grid-cols-2" onSubmit={event=>void submit(event)}><input className="rounded border p-2" required maxLength={80} placeholder="Code du bien" value={code} onChange={event=>setCode(event.target.value)}/><input className="rounded border p-2" maxLength={120} placeholder="Numéro de série facultatif" value={serial} onChange={event=>setSerial(event.target.value)}/><Button loading={saving}>Enregistrer le bien</Button></form></section>;
}
