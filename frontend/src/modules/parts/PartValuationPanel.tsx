import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {apiRequest,ApiError} from '../../services/apiClient';
import {Button} from '../../components/ui/Button';
import {Card} from '../../components/ui/Card';
import {formatCurrency,formatPartQuantity} from '../../lib/utils';
import {useUiStore} from '../../stores/uiStore';

type Opening={id:string;quantity:number;unitCost:number|null;documentReference:string|null};
type Valuation={policy:{method:'CUMP'|'FIFO';inventoryRegime:'PERIODIC'|'PERPETUAL'};openings:Opening[];stockValue:number|null;knownValue:number;unknownQuantity:number;quantityMatches:boolean};

export function PartValuationPanel({partId,agencyId,canManage}:{partId:string;agencyId:string;canManage:boolean}){
  const qc=useQueryClient(),toast=useUiStore(state=>state.addToast);
  const[method,setMethod]=useState<'CUMP'|'FIFO'>('CUMP'),[regime,setRegime]=useState<'PERIODIC'|'PERPETUAL'>('PERIODIC');
  const[costs,setCosts]=useState<Record<string,{cost:string;reference:string}>>({});
  const key=['part-valuation',agencyId,partId];
  const report=useQuery({queryKey:key,queryFn:()=>apiRequest<Valuation>(`/parts/${partId}/valuation?agencyId=${encodeURIComponent(agencyId)}`),retry:false});
  const create=useMutation({mutationFn:()=>apiRequest(`/parts/${partId}/valuation-policy?agencyId=${encodeURIComponent(agencyId)}`,{method:'POST',body:JSON.stringify({method,inventoryRegime:regime})}),onSuccess:()=>void qc.invalidateQueries({queryKey:key})});
  const regularize=useMutation({mutationFn:({openingId,unitCost,documentReference}:{openingId:string;unitCost:number;documentReference:string})=>apiRequest(`/parts/${partId}/valuation-openings/${openingId}/regularize?agencyId=${encodeURIComponent(agencyId)}`,{method:'POST',body:JSON.stringify({unitCost,documentReference})}),onSuccess:()=>{void qc.invalidateQueries({queryKey:key});void qc.invalidateQueries({queryKey:['parts']});void qc.invalidateQueries({queryKey:['parts-inventory']})}});
  const fail=(error:unknown)=>toast({type:'error',title:'Valorisation impossible',description:error instanceof Error?error.message:'Erreur API'});
  const missing=report.error instanceof ApiError&&report.error.status===404;
  return <Card><h2 className="font-bold">Valorisation du stock</h2>
    {report.isPending&&<p className="mt-2 text-sm">Chargement de la valorisation…</p>}
    {report.isError&&!missing&&<p role="alert" className="mt-2 text-sm text-red-700">{report.error instanceof Error?report.error.message:'Valorisation indisponible'}</p>}
    {missing&&<div className="mt-2 space-y-3 text-sm"><p>Aucune politique de valorisation n’est configurée pour cette pièce dans l’agence active. Le prix de vente ou le prix catalogue ne constitue pas un coût d’acquisition.</p>
      {canManage?<div className="grid gap-2 sm:grid-cols-2"><label>Méthode<select className="mt-1 w-full rounded border p-2" value={method} onChange={event=>setMethod(event.target.value as typeof method)}><option value="CUMP">Coût moyen pondéré</option><option value="FIFO">Premier entré, premier sorti</option></select></label><label>Régime<select className="mt-1 w-full rounded border p-2" value={regime} onChange={event=>setRegime(event.target.value as typeof regime)}><option value="PERIODIC">Périodique</option><option value="PERPETUAL">Permanent</option></select></label><Button type="button" loading={create.isPending} disabled={create.isPending} onClick={()=>void create.mutateAsync().catch(fail)}>Configurer la valorisation</Button></div>:<p>Un responsable disposant de la permission de gestion d’inventaire doit configurer la méthode et documenter le coût d’ouverture.</p>}
    </div>}
    {report.data&&<div className="mt-3 space-y-2 text-sm"><p>Méthode : {report.data.policy.method==='CUMP'?'Coût moyen pondéré':'Premier entré, premier sorti'} · Régime : {report.data.policy.inventoryRegime==='PERIODIC'?'périodique':'permanent'}</p><p>Valeur connue : <b>{formatCurrency(report.data.knownValue)}</b> · Valeur totale : <b>{report.data.stockValue==null?'Incomplète':formatCurrency(report.data.stockValue)}</b></p>
      {!report.data.quantityMatches&&<p role="alert" className="text-amber-800">Les quantités valorisées et physiques ne concordent pas. Vérifiez les mouvements de la pièce.</p>}
      {report.data.unknownQuantity>0&&<p className="text-amber-800">{formatPartQuantity(report.data.unknownQuantity)} unité(s) ont un coût d’acquisition inconnu. Renseignez un coût documenté pour chaque ouverture ci-dessous.</p>}
      {report.data.openings.map(opening=><div key={opening.id} className="rounded border p-3"><p>Ouverture : {formatPartQuantity(opening.quantity)} unité(s) · {opening.unitCost==null?'Coût non documenté':`${formatCurrency(opening.unitCost)} par unité · justificatif ${opening.documentReference??'—'}`}</p>
        {opening.unitCost==null&&canManage&&<div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"><label className="text-xs">Coût unitaire d’acquisition<input type="number" min="0" step="0.01" className="mt-1 w-full rounded border p-2" value={costs[opening.id]?.cost??''} onChange={event=>setCosts(current=>({...current,[opening.id]:{cost:event.target.value,reference:current[opening.id]?.reference??''}}))}/></label><label className="text-xs">Référence du justificatif<input className="mt-1 w-full rounded border p-2" maxLength={150} value={costs[opening.id]?.reference??''} onChange={event=>setCosts(current=>({...current,[opening.id]:{cost:current[opening.id]?.cost??'',reference:event.target.value}}))}/></label><Button type="button" disabled={regularize.isPending||!costs[opening.id]?.cost||!costs[opening.id]?.reference.trim()} onClick={()=>void regularize.mutateAsync({openingId:opening.id,unitCost:Number(costs[opening.id]!.cost),documentReference:costs[opening.id]!.reference.trim()}).catch(fail)}>Documenter</Button></div>}
      </div>)}
    </div>}
  </Card>;
}
