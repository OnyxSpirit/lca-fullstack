import { formatDateTime } from '../../lib/utils';
import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import { openOfficialPdf } from '../../services/businessPdf';
import { useMemo, useState,type FormEvent } from 'react';
import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { ApiError, apiDownload, apiRequest } from '../../services/apiClient';
import { ServerPagination } from '../../components/common/ServerPagination';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { partsCodeLabel } from '../../lib/userFacingLabels';
import { formatCurrency } from '../../lib/utils';
import { useUiStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';

type Filters={from:string;to:string;type:string;reference:string;categoryId:string};
type InventoryPage={items:Array<any>;total:number;page:number;pageSize:number;totalPages:number;totals:{quantity_in:number;quantity_sold:number;quantity_delivered:number;quantity_consumed:number;quantity_returned:number;valuation_amount:number|null;commercial_amount:number;current_stock:number;stock_value:number|null;known_stock_value:number;unknown_article_count:number;valuation_incomplete:boolean}};
type StockRow={stock_id:string|null;part_id:string;location_id:string|null;reference:string;part_name:string;category_name:string|null;location_name:string;current_stock:number;reserved_stock:number};
const quantity=(value:unknown)=>value==null?'—':new Intl.NumberFormat('fr-CG',{maximumFractionDigits:6}).format(Number(value));
const empty:Filters={from:'',to:'',type:'',reference:'',categoryId:''};
const movementOptions=[['purchase','Entrées'],['sale','Ventes directes'],['internal_delivery','Livraisons atelier'],['repair_order','Consommations OR'],['sav_return','Retours atelier'],['inventory','Inventaires'],['adjustment','Ajustements'],['transfer_in','Transferts entrants'],['transfer_out','Transferts sortants']];

export function PartsInventoryPanel({agencyId}:{agencyId?:string}){
  const[page,setPage]=useState(1),[pageSize,setPageSize]=useState(20),[filters,setFilters]=useState<Filters>(empty),[exportScope,setExportScope]=useState<'stock'|'history'|'full'>('full'),[adjusting,setAdjusting]=useState<StockRow|null>(null),[counted,setCounted]=useState(''),[reason,setReason]=useState(''),toast=useUiStore(state=>state.addToast),permissions=useAuthStore(state=>state.currentUser?.permissions),client=useQueryClient();
  const params=useMemo(()=>parameters(agencyId,filters,{page:String(page),pageSize:String(pageSize)}),[agencyId,filters,page,pageSize]);
  const exportParams=useMemo(()=>parameters(agencyId,filters,{scope:exportScope}),[agencyId,filters,exportScope]);
  const query=useQuery({queryKey:['parts-inventory',agencyId,page,pageSize,filters],queryFn:()=>apiRequest<InventoryPage>(`/parts-inventory?${params}`),enabled:Boolean(agencyId)});
  const stocks=useQuery({queryKey:['parts-inventory','stocks',agencyId,filters.categoryId,filters.reference],queryFn:()=>apiRequest<StockRow[]>(`/parts-inventory/stocks?${parameters(agencyId,filters.categoryId||filters.reference?{...empty,categoryId:filters.categoryId,reference:filters.reference}:empty)}`),enabled:Boolean(agencyId)});
  const adjust=useMutation({mutationFn:({stock,physical,motif}:{stock:StockRow;physical:number;motif:string})=>apiRequest(`/parts/${stock.part_id}/adjustments?agencyId=${encodeURIComponent(agencyId??'')}`,{method:'POST',body:JSON.stringify({locationId:stock.location_id,quantity:physical-Number(stock.current_stock),expectedCurrentStock:Number(stock.current_stock),reason:motif})}),onSuccess:async()=>{await Promise.all([client.invalidateQueries({queryKey:['parts-inventory']}),client.invalidateQueries({queryKey:['parts']})])}});
  const canAdjust=permissions?.['parts.stock.adjust']==='AGENCY';
  async function submitAdjustment(event:FormEvent){event.preventDefault();if(!adjusting)return;const physical=Number(counted),before=Number(adjusting.current_stock),reserved=Number(adjusting.reserved_stock);if(!Number.isInteger(physical)||physical<0||physical<reserved||physical===before||!reason.trim()){toast({type:'error',title:'Ajustement impossible',description:'Indiquez une quantité physique entière différente du stock théorique, au moins égale au stock réservé, et un motif.'});return}try{await adjust.mutateAsync({stock:adjusting,physical,motif:reason.trim()});setAdjusting(null);toast({type:'success',title:'Ajustement enregistré et mouvement créé'})}catch(error){toast({type:'error',title:'Ajustement impossible',description:error instanceof Error?error.message:'Erreur API'})}}
  const references=useQuery({queryKey:['part-references',agencyId,'inventory'],queryFn:()=>apiRequest<{categories:Array<{id:string;name:string}>}>(`/part-references?agencyId=${encodeURIComponent(agencyId??'')}`),enabled:Boolean(agencyId)});
  const update=(key:keyof Filters,value:string)=>{setPage(1);setFilters(current=>({...current,[key]:value}))};
  async function download(format:'csv'|'xlsx'){try{const blob=await apiDownload(`/parts-inventory/export-filtered/${format}?${exportParams}`),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=`inventaire-pieces.${format}`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(error){toast({type:'error',title:'Export impossible',description:error instanceof Error?error.message:'Erreur API'})}}
  const [stampChoices,setStampChoices]=useState<{context:string;items:{id:string;name:string}[]}>();
  const choices=stampChoices?.context===exportParams.toString()?stampChoices.items:[];
  async function print(stampId?:string){
    const printParams=new URLSearchParams(exportParams);
    if(stampId)printParams.set('stampId',stampId);
    try{
      await openOfficialPdf(`/parts-inventory/export-filtered/pdf?${printParams}`,'inventaire-pieces.pdf');
      setStampChoices(undefined);
    }catch(error){
      const details=error instanceof ApiError?error.details as {code?:string;stamps?:{id:string;name:string}[]}|undefined:undefined;
      if(details?.code==='STAMP_SELECTION_REQUIRED'&&details.stamps?.length){
        setStampChoices({context:exportParams.toString(),items:details.stamps});
        return;
      }
      toast({type:'error',title:'Impression impossible',description:error instanceof Error?error.message:undefined});
    }
  }
  const totals=query.data?.totals,field='rounded border p-2 text-xs';
  return <div className="space-y-4">
    <div className="grid gap-2 md:grid-cols-3 lg:grid-cols-5">
      <label className="text-xs">Du<FrenchNativeDateField aria-label="Date de début" className={`${field} mt-1 w-full`} value={filters.from} onChange={event=>update('from',event.target.value)}/></label>
      <label className="text-xs">Au<FrenchNativeDateField aria-label="Date de fin" className={`${field} mt-1 w-full`} value={filters.to} onChange={event=>update('to',event.target.value)}/></label>
      <select aria-label="Type de mouvement" className={field} value={filters.type} onChange={event=>update('type',event.target.value)}><option value="">Tous les mouvements</option>{movementOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
      <select aria-label="Catégorie" className={field} value={filters.categoryId} onChange={event=>update('categoryId',event.target.value)}><option value="">Toutes les catégories</option>{references.data?.categories.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <input aria-label="Référence pièce" className={field} placeholder="Référence pièce" value={filters.reference} onChange={event=>update('reference',event.target.value)}/>
      <select aria-label="Contenu de l’export" className={field} value={exportScope} onChange={event=>setExportScope(event.target.value as 'stock'|'history'|'full')}><option value="stock">Stock actuel</option><option value="history">Historique des mouvements</option><option value="full">Inventaire complet</option></select>
      <Button variant="outline" onClick={()=>{setPage(1);setFilters(empty)}}>Réinitialiser</Button>
      <Button variant="outline" icon={<Download className="h-4 w-4"/>} onClick={()=>void download('csv')}>Exporter CSV</Button>
      <Button variant="outline" icon={<Download className="h-4 w-4"/>} onClick={()=>void download('xlsx')}>Exporter Excel</Button>
      <Button variant="outline" icon={<Printer className="h-4 w-4"/>} onClick={()=>void print()}>Imprimer</Button>
    </div>
    {choices.length>0&&<Card>
      <p className="mb-2 text-sm">Choisir le cachet de l’inventaire</p>
      <div className="flex flex-wrap gap-2">
        {choices.map(stamp=><Button key={stamp.id} variant="outline" onClick={()=>void print(stamp.id)}>{stamp.name}</Button>)}
        <Button variant="outline" onClick={()=>setStampChoices(undefined)}>Annuler</Button>
      </div>
    </Card>}
    {totals&&<><h2 className="text-base font-semibold">Indicateurs du stock actuel</h2><div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">{[['Stock physique',quantity(totals.current_stock)],['Valeur du stock connue',formatCurrency(totals.known_stock_value)],['Articles à coût inconnu',totals.unknown_article_count],['Valorisation',totals.valuation_incomplete?'Incomplète':formatCurrency(totals.stock_value??0)]].map(([label,value])=><Card key={String(label)}><p className="text-xs text-slate-500">{label}</p><p className="font-bold">{value}</p></Card>)}</div><h2 className="text-base font-semibold">Indicateurs des mouvements filtrés</h2><div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">{[['Entrées',quantity(totals.quantity_in)],['Ventes',quantity(totals.quantity_sold)],['Livraisons atelier',quantity(totals.quantity_delivered)],['Consommations',quantity(totals.quantity_consumed)],['Retours',quantity(totals.quantity_returned)],['Valeur mouvements',totals.valuation_amount==null?'Coût à régulariser':formatCurrency(totals.valuation_amount)],['Montant commercial',formatCurrency(totals.commercial_amount)]].map(([label,value])=><Card key={String(label)}><p className="text-xs text-slate-500">{label}</p><p className="font-bold">{value}</p></Card>)}</div></>}

    {totals?.valuation_incomplete&&<p className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">La valorisation est incomplète. Ouvrez la fiche de chaque pièce concernée pour configurer sa méthode de valorisation, puis documenter le coût d’ouverture avec sa référence justificative. Les réservations ne modifient pas le stock physique ; le prix de vente ou le chiffrage SAV ne remplace jamais un coût d’acquisition.</p>}
    {query.isError&&<p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{query.error instanceof Error?query.error.message:'Inventaire indisponible'}</p>}
    <h2 className="text-base font-semibold">Stock actuel</h2><Card padding="none"><div className="overflow-x-auto"><table className="w-full min-w-[800px] text-xs"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Pièce</th><th>Catégorie</th><th>Emplacement</th><th>Stock physique</th><th>Réservé</th><th>Disponible</th><th>Action</th></tr></thead><tbody>{stocks.data?.map(stock=><tr key={stock.stock_id??`part-${stock.part_id}`} className="border-t"><td className="p-3">{stock.reference} — {stock.part_name}</td><td>{stock.category_name??'—'}</td><td>{stock.location_name}</td><td>{quantity(stock.current_stock)}</td><td>{quantity(stock.reserved_stock)}</td><td>{quantity(Number(stock.current_stock)-Number(stock.reserved_stock))}</td><td>{canAdjust&&stock.stock_id&&<Button size="xs" variant="outline" onClick={()=>{setAdjusting(stock);setCounted(String(stock.current_stock));setReason('')}}>Ajuster le stock</Button>}</td></tr>)}{stocks.isSuccess&&!stocks.data.length&&<tr><td colSpan={7} className="p-4 text-center text-slate-500">Aucune référence dans cette agence.</td></tr>}</tbody></table></div></Card>
    <h2 className="text-base font-semibold">Historique des mouvements</h2>
    <Card padding="none"><div className="overflow-x-auto"><table className="min-w-[1250px] w-full text-xs"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Mouvement</th><th>Date</th><th>Pièce</th><th>Catégorie</th><th>Nature</th><th>Quantité</th><th>Stock avant</th><th>Stock après</th><th>Destination</th><th>Facture</th><th>OR</th><th>Valorisation</th><th>Montant commercial</th></tr></thead><tbody>{query.data?.items.map(item=><tr key={item.id} className="border-t"><td className="p-3 font-mono">MVT-PR-{item.id}</td><td>{formatDateTime(item.moved_at)}</td><td>{item.reference} — {item.part_name}</td><td>{item.category_name??'—'}</td><td>{partsCodeLabel(item.movement_type)}</td><td>{quantity(item.quantity)}</td><td>{quantity(item.stock_before)}</td><td>{quantity(item.stock_after)}</td><td>{item.destination??'—'}</td><td>{item.invoice_number??'—'}</td><td>{item.order_number??'—'}</td><td>{item.valuation_amount==null?'Coût inconnu':formatCurrency(Number(item.valuation_amount))}</td><td>{item.commercial_amount==null?'—':formatCurrency(Number(item.commercial_amount))}</td></tr>)}{!query.isLoading&&!query.data?.items.length&&<tr><td colSpan={13} className="p-8 text-center text-slate-500">Aucun mouvement ne correspond aux filtres.</td></tr>}</tbody></table></div><ServerPagination page={page} pageSize={pageSize} total={query.data?.total??0} totalPages={query.data?.totalPages} loading={query.isFetching} label="mouvement(s)" onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1)}}/></Card>
    <Modal isOpen={Boolean(adjusting)} onClose={()=>{if(!adjust.isPending)setAdjusting(null)}} title="Ajuster le stock"><form onSubmit={submitAdjustment} className="space-y-3 text-sm">{adjusting&&<><p><b>Pièce :</b> {adjusting.reference} — {adjusting.part_name}</p><p><b>Emplacement :</b> {adjusting.location_name}</p><p><b>Quantité théorique actuelle :</b> {quantity(adjusting.current_stock)}</p><p><b>Quantité réservée :</b> {quantity(adjusting.reserved_stock)}</p><label className="block">Quantité physique constatée<input required type="number" min={Number(adjusting.reserved_stock)} step="1" className="mt-1 block w-full rounded border p-2" value={counted} onChange={event=>setCounted(event.target.value)}/></label><p><b>Écart calculé :</b> {quantity(Number(counted)-Number(adjusting.current_stock))}</p><p><b>Nouveau stock :</b> {counted===''?'—':quantity(counted)}</p><label className="block">Motif d'ajustement<input required maxLength={1000} className="mt-1 block w-full rounded border p-2" value={reason} onChange={event=>setReason(event.target.value)}/></label><div className="flex justify-end"><Button type="submit" loading={adjust.isPending} disabled={!reason.trim()||counted===''||Number(counted)===Number(adjusting.current_stock)}>Confirmer l'ajustement</Button></div></>}</form></Modal>
  </div>
}

function parameters(agencyId:string|undefined,filters:Filters,extra:Record<string,string>={}){const value=new URLSearchParams({agencyId:agencyId??'',...extra});Object.entries(filters).forEach(([key,item])=>{if(item)value.set(key,item)});return value}
