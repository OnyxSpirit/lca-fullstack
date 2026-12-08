import { formatDate } from '../../lib/utils';
import {useMemo,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {apiRequest} from '../../services/apiClient';
import {openOfficialPdf} from '../../services/businessPdf';
import {useAuthStore} from '../../stores/authStore';
import {useUiStore} from '../../stores/uiStore';
import {formatCurrency} from '../../lib/utils';
import {generateUuid} from '../../lib/uuid';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {ServerPagination} from '../../components/common/ServerPagination';

type InternalInvoice={id:string;invoiceNumber:string;repairOrderId:string;orderNumber:string;status:'DRAFT'|'PARTIALLY_PAID'|'PAID';totalHT:number;amountPaid:number;balanceDue:number};
type InternalInvoicePage={items:InternalInvoice[];page:number;pageSize:number;total:number;totalPages:number};
type InternalInvoiceDetail={items:Array<{id:string;part_reference:string;part_name:string;request_number:string;quantity:number;unit_price_ht:number;discount_ht:number;line_total_ht:number}>;payments:Array<{id:string;amount:number;reference:string|null;paid_at:string}>;deliveries:Array<{id:string;delivery_number:string}>};
type CashBox={id:string;name:string;balance:number;isActive:boolean;isDeleted:boolean;methods:Array<{id:string;name:string;isActive:boolean}>};
const field='rounded-lg border border-slate-300 bg-white p-2 text-xs';
const label=(status:InternalInvoice['status'])=>({DRAFT:'Brouillon',PARTIALLY_PAID:'Partiellement payée',PAID:'Payée'}[status]);

export function SavInternalInvoicesPanel(){
  const can=useAuthStore(s=>s.can),agencyId=useAuthStore(s=>s.currentAgency?.id),toast=useUiStore(s=>s.addToast),client=useQueryClient();
  const [selected,setSelected]=useState<InternalInvoice|null>(null),[sourceId,setSourceId]=useState(''),[methodId,setMethodId]=useState(''),[destinationId,setDestinationId]=useState(''),[amount,setAmount]=useState(''),[reference,setReference]=useState(''),[key,setKey]=useState(generateUuid);
  const [detailId,setDetailId]=useState<string|null>(null);
  const [page,setPage]=useState(1),[pageSize,setPageSize]=useState(10);
  const invoices=useQuery({queryKey:['sav','internal-invoices',agencyId,page,pageSize],queryFn:()=>apiRequest<InternalInvoicePage>(`/sav/internal-invoices?page=${page}&pageSize=${pageSize}`),enabled:Boolean(agencyId&&can('service.transit.view'))});
  const detail=useQuery({queryKey:['sav','internal-invoice-detail',agencyId,detailId],queryFn:()=>apiRequest<InternalInvoiceDetail>(`/sav/internal-invoices/${detailId}`),enabled:Boolean(agencyId&&detailId&&can('service.transit.view'))});
  const destinations=useQuery({queryKey:['sav','internal-payment-destinations',agencyId],queryFn:()=>apiRequest<{sav:CashBox[];parts:CashBox[]}>('/sav/internal-invoices/payment-destinations'),enabled:Boolean(agencyId&&can('service.transit.internal_pay'))});
  const sourceBoxes=destinations.data?.sav.filter(box=>box.isActive&&!box.isDeleted)??[],sourceBox=sourceBoxes.find(box=>box.id===sourceId);
  const methods=sourceBox?.methods.filter(method=>method.isActive)??[];
  const destinationBoxes=useMemo(()=>destinations.data?.parts.filter(box=>box.isActive&&!box.isDeleted&&box.methods.some(method=>method.id===methodId&&method.isActive))??[],[destinations.data,methodId]);
  const payment=useMutation({mutationFn:()=>apiRequest(`/sav/internal-invoices/${selected!.id}/payments`,{method:'POST',body:JSON.stringify({sourceCashBoxId:sourceId,destinationCashBoxId:destinationId,paymentMethodId:methodId,amount:Number(amount),reference,requestKey:key})}),onSuccess:()=>{void client.invalidateQueries({queryKey:['sav','internal-invoices']});void client.invalidateQueries({queryKey:['sav','internal-invoice-detail']});void client.invalidateQueries({queryKey:['sav','internal-payment-destinations']});void client.invalidateQueries({queryKey:['sav','cash-boxes']});void client.invalidateQueries({queryKey:['parts','cash-boxes']});void client.invalidateQueries({queryKey:['sav','transit']});void client.invalidateQueries({queryKey:['parts','transit']});setSelected(null);setAmount('');setKey(generateUuid());toast({type:'success',title:'Règlement interne enregistré'})}});
  const showPdf=(invoice:InternalInvoice)=>void openOfficialPdf(`/sav/internal-invoices/${invoice.id}/document`).catch(error=>toast({type:'error',title:'Document indisponible',description:error instanceof Error?error.message:'Erreur API'}));
  return <Card><h3 className="mb-2 font-semibold">Factures internes SAV–Magasin</h3><p className="mb-3 text-xs text-slate-600">Pièces réellement consommées aux prix du devis SAV accepté, hors TVA.</p>
    {invoices.isError&&<p role="alert" className="text-sm text-red-700">Chargement des factures internes impossible.</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-xs"><thead><tr><th>Facture</th><th>OR</th><th>Total HT</th><th>Payé</th><th>Reste</th><th>État</th><th>Actions</th></tr></thead><tbody>
      {invoices.data?.items.map(invoice=><tr key={invoice.id} className="border-t"><td className="p-2 font-mono">{invoice.invoiceNumber}</td><td>{invoice.orderNumber}</td><td>{formatCurrency(Number(invoice.totalHT))}</td><td>{formatCurrency(Number(invoice.amountPaid))}</td><td>{formatCurrency(Number(invoice.balanceDue))}</td><td>{label(invoice.status)}</td><td className="flex gap-1 p-2"><Button size="xs" variant="outline" onClick={()=>setDetailId(detailId===invoice.id?null:invoice.id)}>Détails</Button>{invoice.status!=='DRAFT'&&<Button size="xs" variant="outline" onClick={()=>showPdf(invoice)}>Document</Button>}{invoice.status!=='PAID'&&can('service.transit.internal_pay')&&<Button size="xs" onClick={()=>{setSelected(invoice);setAmount(String(invoice.balanceDue));setKey(generateUuid())}}>{invoice.status==='DRAFT'?'Émettre et régler':'Régler le solde'}</Button>}</td></tr>)}
      {!invoices.isLoading&&!invoices.data?.items.length&&<tr><td colSpan={7} className="p-3 text-slate-500">Aucune facture interne</td></tr>}
    </tbody></table></div>
    <ServerPagination page={invoices.data?.page??page} pageSize={pageSize} total={invoices.data?.total??0} totalPages={invoices.data?.totalPages} loading={invoices.isFetching} label="facture(s) interne(s)" onPageChange={setPage} onPageSizeChange={size=>{setPage(1);setPageSize(size)}}/>
    {detailId&&<div className="mt-3 rounded border p-3 text-xs"><h4 className="font-semibold">Détails de la facture interne</h4>{detail.isLoading&&<p>Chargement…</p>}{detail.isError&&<p role="alert" className="text-red-700">Détails indisponibles.</p>}{detail.data&&<><p className="mt-2 font-medium">Pièces consommées</p><ul className="mt-1 space-y-1">{detail.data.items.map(item=><li key={item.id}>{item.part_reference} · {item.part_name} · demande {item.request_number} · {item.quantity} × {formatCurrency(Number(item.unit_price_ht))}{Number(item.discount_ht)>0?` − remise ${formatCurrency(Number(item.discount_ht))}`:''} = {formatCurrency(Number(item.line_total_ht))}</li>)}</ul><p className="mt-2 font-medium">Bons de livraison</p><p>{detail.data.deliveries.map(delivery=>delivery.delivery_number).join(', ')||'Aucun'}</p><p className="mt-2 font-medium">Règlements et justificatifs</p><ul className="mt-1 space-y-1">{detail.data.payments.map(entry=><li key={entry.id} className="flex items-center gap-2">{formatDate(entry.paid_at)} · {formatCurrency(Number(entry.amount))}{entry.reference?` · ${entry.reference}`:''}<Button size="xs" variant="outline" onClick={()=>void openOfficialPdf(`/sav/internal-invoices/${detailId}/payments/${entry.id}/document`).catch(error=>toast({type:'error',title:'Reçu indisponible',description:error instanceof Error?error.message:'Erreur API'}))}>Reçu PDF</Button></li>)}</ul></>}</div>}
    {selected&&<form className="mt-4 grid gap-2 rounded border p-3 md:grid-cols-3" onSubmit={event=>{event.preventDefault();payment.mutate()}}><h4 className="font-semibold md:col-span-3">{selected.status==='DRAFT'?'Émettre la facture et enregistrer le premier règlement':'Règlement complémentaire'} · {selected.invoiceNumber}</h4>
      <label className="text-xs">Caisse source SAV<select required className={`mt-1 block w-full ${field}`} value={sourceId} onChange={event=>{setSourceId(event.target.value);setMethodId('');setDestinationId('')}}><option value="">Sélectionner</option>{sourceBoxes.map(box=><option key={box.id} value={box.id}>{box.name} · {formatCurrency(box.balance)}</option>)}</select></label>
      <label className="text-xs">Moyen de paiement<select required className={`mt-1 block w-full ${field}`} value={methodId} onChange={event=>{setMethodId(event.target.value);setDestinationId('')}}><option value="">Sélectionner</option>{methods.map(method=><option key={method.id} value={method.id}>{method.name}</option>)}</select></label>
      <label className="text-xs">Caisse destinataire Magasin<select required className={`mt-1 block w-full ${field}`} value={destinationId} onChange={event=>setDestinationId(event.target.value)}><option value="">Sélectionner</option>{destinationBoxes.map(box=><option key={box.id} value={box.id}>{box.name}</option>)}</select></label>
      <label className="text-xs">Montant à régler<input required type="number" min="0.01" max={Math.min(Number(selected.balanceDue),Number(sourceBox?.balance??0))} step="0.01" className={`mt-1 block w-full ${field}`} value={amount} onChange={event=>setAmount(event.target.value)}/></label>
      <label className="text-xs md:col-span-2">Référence du règlement<input className={`mt-1 block w-full ${field}`} value={reference} onChange={event=>setReference(event.target.value)}/></label>
      <div className="flex gap-2 md:col-span-3"><Button type="submit" loading={payment.isPending} disabled={!sourceId||!methodId||!destinationId||!(Number(amount)>0)||Number(amount)>Number(selected.balanceDue)||Number(amount)>Number(sourceBox?.balance??0)}>Confirmer le règlement</Button><Button type="button" variant="outline" onClick={()=>setSelected(null)}>Fermer</Button></div>
      {payment.isError&&<p role="alert" className="text-sm text-red-700 md:col-span-3">{payment.error instanceof Error?payment.error.message:'Règlement impossible'}</p>}
    </form>}
  </Card>;
}
