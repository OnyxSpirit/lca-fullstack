import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {erpKeys} from '../../api/erpHooks';
import {Button} from '../../components/ui/Button';
import {Card} from '../../components/ui/Card';
import {ServerPagination} from '../../components/common/ServerPagination';
import {TableEmptyState} from '../../components/common/TableEmptyState';
import {Modal} from '../../components/ui/Modal';
import {formatCurrency,formatDate} from '../../lib/utils';
import {financialStatusLabel} from '../../lib/userFacingLabels';
import {apiRequest} from '../../services/apiClient';
import {downloadOfficialPdf,openOfficialPdf,printOfficialPdf} from '../../services/businessPdf';
import {invoiceStatusFromDb} from '../../services/mysqlStatusMap';
import {InvoicePaymentForm} from '../billing/InvoicePaymentComponents';
import {useAuthStore} from '../../stores/authStore';
import {useUiStore} from '../../stores/uiStore';

type Invoice={id:string;invoiceNumber:string;issueDate:string;customerName:string;origin:string;relatedReference:string;subtotal:number;discountTotal:number;taxTotal:number;total:number;amountPaid:number;balanceDue:number;status:string;currencyCode:string};
type InvoicePage={items:Invoice[];total:number;page:number;pageSize:number;totalPages:number};
type Payment={id:string;paymentNumber:string;paymentDate:string;amount:number;reference:string|null;status:string;paymentMethodName:string;cancellationId:string|null;refundedAmount:number};

export function PartBillingPanel({agencyId,initialSearch='',initialInvoiceId=''}:{agencyId?:string;initialSearch?:string;initialInvoiceId?:string}){
 const can=useAuthStore(s=>s.can),toast=useUiStore(s=>s.addToast),[search,setSearch]=useState(initialSearch),[invoiceFilterId,setInvoiceFilterId]=useState(initialInvoiceId),[status,setStatus]=useState(''),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(10),[selected,setSelected]=useState<Invoice|null>(null);
 const params=new URLSearchParams({page:String(page),pageSize:String(pageSize),search,status});if(invoiceFilterId)params.set('invoiceId',invoiceFilterId);
 const invoices=useQuery({queryKey:[...erpKeys.invoices,'parts',agencyId,page,pageSize,search,status,invoiceFilterId],queryFn:()=>apiRequest<InvoicePage>(`/parts/invoices?${params}`),enabled:Boolean(agencyId)&&can('parts.sale.view')});
 const payments=useQuery({queryKey:['parts','invoice-payments',selected?.id],queryFn:()=>apiRequest<Payment[]>(`/parts/invoices/${selected!.id}/payments`),enabled:Boolean(selected)&&can('parts.sale.view')});
 const act=(action:()=>Promise<unknown>)=>void action().catch(error=>toast({type:'error',title:'Document indisponible',description:error instanceof Error?error.message:'Erreur API'}));
 return <section className="space-y-4"><h2 className="font-bold">Facturation Magasin</h2>
  <div className="flex flex-wrap gap-2"><input aria-label="Rechercher une facture Magasin" className="min-w-64 flex-1 rounded border p-2 text-sm" placeholder="Facture, devis, vente ou client" value={search} onChange={event=>{setSearch(event.target.value);setInvoiceFilterId('');setPage(1)}}/><select aria-label="État de la facture Magasin" className="rounded border p-2 text-sm" value={status} onChange={event=>{setStatus(event.target.value);setPage(1)}}><option value="">Tous les états</option><option value="issued">À régler</option><option value="partially_paid">Partiellement réglée</option><option value="paid">Réglée</option><option value="overdue">Échue</option><option value="cancelled">Annulée</option></select>{invoiceFilterId&&<Button variant="outline" onClick={()=>{setInvoiceFilterId('');setPage(1)}}>Toutes les factures</Button>}</div>
  {invoices.isError&&<p role="alert" className="text-sm text-red-700">{invoices.error.message}</p>}
  <Card padding="none"><div className="overflow-x-auto"><table className="w-full min-w-[1250px] text-left text-xs"><thead className="bg-slate-50"><tr><th className="p-3">Facture / date</th><th>Destinataire</th><th>Origine / référence</th><th>HT</th><th>Remises</th><th>TVA</th><th>TTC</th><th>Encaissé</th><th>Solde</th><th>État</th><th>Actions</th></tr></thead><tbody>
   {invoices.isLoading&&<TableEmptyState colSpan={11} message="Chargement des factures Magasin…" isLoading/>}
   {invoices.isSuccess&&!invoices.data.items.length&&<TableEmptyState colSpan={11} message="Aucune facture Magasin"/>}
   {invoices.data?.items.map(invoice=>{const endpoint=`/parts/invoices/${invoice.id}/pdf`,name=`facture-${invoice.invoiceNumber}.pdf`,normalized=invoiceStatusFromDb[invoice.status as keyof typeof invoiceStatusFromDb]??invoice.status;return <tr key={invoice.id} className="border-t"><td className="p-3 font-mono font-semibold">{invoice.invoiceNumber}<small className="block font-sans text-slate-500">{formatDate(invoice.issueDate)}</small></td><td>{invoice.customerName||'—'}</td><td>{invoice.origin}<small className="block font-mono">{invoice.relatedReference}</small></td><td>{formatCurrency(Number(invoice.subtotal),invoice.currencyCode)}</td><td>{formatCurrency(Number(invoice.discountTotal),invoice.currencyCode)}</td><td>{formatCurrency(Number(invoice.taxTotal),invoice.currencyCode)}</td><td>{formatCurrency(Number(invoice.total),invoice.currencyCode)}</td><td>{formatCurrency(Number(invoice.amountPaid),invoice.currencyCode)}</td><td className="font-semibold">{formatCurrency(Number(invoice.balanceDue),invoice.currencyCode)}</td><td>{financialStatusLabel(normalized)}</td><td><div className="flex flex-wrap gap-1"><Button size="xs" variant="outline" onClick={()=>act(()=>openOfficialPdf(endpoint,name))}>Consulter</Button><Button size="xs" variant="outline" onClick={()=>act(()=>downloadOfficialPdf(endpoint,name))}>Télécharger</Button><Button size="xs" variant="outline" onClick={()=>act(()=>printOfficialPdf(endpoint))}>Imprimer</Button><Button size="xs" variant="outline" onClick={()=>setSelected(invoice)}>Règlements</Button><InvoicePaymentForm invoice={{id:invoice.id,status:normalized,remainingAmountTTC:Number(invoice.balanceDue)}} canCollect={can('parts.sale.collect')} circuit="parts"/></div></td></tr>})}
  </tbody></table></div><ServerPagination page={invoices.data?.page??page} pageSize={pageSize} total={invoices.data?.total??0} totalPages={invoices.data?.totalPages} loading={invoices.isFetching} label="facture(s) Magasin" onPageChange={setPage} onPageSizeChange={value=>{setPageSize(value);setPage(1)}}/></Card>
  <Modal isOpen={Boolean(selected)} onClose={()=>setSelected(null)} title={`Règlements ${selected?.invoiceNumber??''}`} maxWidth="xl"><div className="space-y-2 text-sm">{payments.isError&&<p role="alert" className="text-red-700">{payments.error.message}</p>}{payments.isLoading&&<p>Chargement des règlements…</p>}{payments.isSuccess&&!payments.data.length&&<p>Aucun règlement enregistré.</p>}{payments.data?.map(payment=><div key={payment.id} className="rounded border p-3"><b>{payment.paymentNumber}</b> · {formatDate(payment.paymentDate)} · {payment.paymentMethodName} · {formatCurrency(Number(payment.amount),selected?.currencyCode??'XAF')}<p>Référence : {payment.reference||'—'} · {payment.cancellationId?'Annulé':Number(payment.refundedAmount)>0?'Remboursé partiellement ou totalement':financialStatusLabel(payment.status)}</p>{Number(payment.refundedAmount)>0&&<p>Montant remboursé : {formatCurrency(Number(payment.refundedAmount),selected?.currencyCode??'XAF')}</p>}<Button size="xs" variant="outline" onClick={()=>act(()=>openOfficialPdf(`/parts/payments/${payment.id}/receipt`,`recu-${payment.paymentNumber}.pdf`))}>Consulter le reçu</Button></div>)}</div></Modal>
 </section>;
}
