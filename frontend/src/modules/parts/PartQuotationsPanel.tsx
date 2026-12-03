import React,{useMemo,useState}from'react';
import{useMutation,useQuery,useQueryClient}from'@tanstack/react-query';
import{useCustomersQuery,usePartsQuery}from'../../api/erpHooks';
import{Button}from'../../components/ui/Button';
import{Card}from'../../components/ui/Card';
import{Modal}from'../../components/ui/Modal';
import{ServerPagination}from'../../components/common/ServerPagination';
import{CommercialDiscountField,commercialDiscountAmount,noCommercialDiscount}from'../../components/common/CommercialDiscountField';
import{formatCurrency}from'../../lib/utils';
import{generateUuid}from'../../lib/uuid';
import{apiRequest}from'../../services/apiClient';
import{previewAuthenticatedPdf}from'../../services/pdfActions';
import{promptAction}from'../../components/ui/BusinessDialog';
import{useAuthStore}from'../../stores/authStore';
import{useUiStore}from'../../stores/uiStore';

type Quote={id:string;quotation_number:string;customer_name:string;status:string;total:number};
type StockOption={part_stock_id:string;location_name?:string;available_stock:number};
type Reservation={id:string;customer_order_item_id:string;quantity:number;quantity_delivered:number;status:string;reference:string;name:string;location_name?:string};
export type PartPurchaseNeed={itemId:string;partId:string;label:string;quantity:number};
type Detail=Quote&{customer_id:string;tax_mode:'TAXABLE'|'TAX_EXEMPT';notes?:string;customer_order_id?:string;order_number?:string;items:Array<{id:string;customer_order_item_id?:string;part_id:string;reference:string;name:string;quantity:number;unit_price:number;discount:number;available_stock:number;missing_quantity:number;quantity_reserved?:number;quantity_received?:number;quantity_delivered?:number;stock_options?:StockOption[]}>;reservations?:Reservation[]};
const statusLabel:Record<string,string>={DRAFT:'Brouillon',ISSUED:'Émis',ACCEPTED:'Accepté',REFUSED:'Refusé',CANCELLED:'Annulé'};

export const PartQuotationsPanel:React.FC<{agencyId?:string;onOrderNeed?:(need:PartPurchaseNeed)=>void}>=({agencyId,onOrderNeed})=>{
 const permissions=useAuthStore(s=>s.currentUser?.permissions),canAgency=(code:string)=>permissions?.[code]==='AGENCY',toast=useUiStore(s=>s.addToast),qc=useQueryClient();
 const[open,setOpen]=useState(false),[selected,setSelected]=useState(''),[customerId,setCustomerId]=useState(''),[partId,setPartId]=useState(''),[quantity,setQuantity]=useState(1),[lineDiscount,setLineDiscount]=useState(noCommercialDiscount),[globalDiscount,setGlobalDiscount]=useState(noCommercialDiscount),[lines,setLines]=useState<Array<{partId:string;quantity:number;label:string;netHt:number;unitPrice?:number;discount?:number;discountPercent?:number}>>([]),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(10),[search,setSearch]=useState(''),[partSearch,setPartSearch]=useState('');
 const [editing,setEditing]=useState(''),[notes,setNotes]=useState(''),[taxMode,setTaxMode]=useState<'TAXABLE'|'TAX_EXEMPT'>('TAXABLE');
 const customers=useCustomersQuery('','',open),parts=usePartsQuery(agencyId,{search:partSearch},open),chosen=useMemo(()=>parts.data?.find(x=>x.id===partId),[parts.data,partId]);
 const list=useQuery({queryKey:['part-quotations',agencyId,page,pageSize,search],queryFn:()=>apiRequest<{items:Quote[];total:number;page:number;pageSize:number;totalPages:number}>(`/part-quotations?agencyId=${agencyId}&page=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`),enabled:Boolean(agencyId)&&canAgency('parts.quotation.view')});
 const detail=useQuery({queryKey:['part-quotations',selected],queryFn:()=>apiRequest<Detail>(`/part-quotations/${selected}`),enabled:Boolean(selected)});
 const run=useMutation({mutationFn:({path,body={},method='POST'}:{path:string;body?:unknown;method?:'POST'|'PATCH'})=>apiRequest(path,{method,body:JSON.stringify(body)}),onSuccess:async()=>{await qc.invalidateQueries({queryKey:['part-quotations']});if(selected)await qc.invalidateQueries({queryKey:['part-quotations',selected]})}});
 const fail=(error:unknown)=>toast({type:'error',title:'Opération impossible',description:error instanceof Error?error.message:'Erreur API'}),ok=(title:string)=>toast({type:'success',title});
 const grossHt=Number(chosen?.sellingPriceHT??0)*quantity;
 const discountHt=commercialDiscountAmount(lineDiscount,grossHt);
 const quoteBase=lines.reduce((sum,line)=>sum+line.netHt,0);
 function add(){
  if(!chosen||!Number.isInteger(quantity)||quantity<=0)return fail(new Error('Sélectionnez une pièce et une quantité entière positive.'));
  if(!Number.isFinite(lineDiscount.value)||lineDiscount.value<0||lineDiscount.value>(lineDiscount.mode==='percent'?100:grossHt))return fail(new Error('La remise est hors des limites de la ligne.'));
  setLines(current=>[...current,{partId:chosen.id,quantity,unitPrice:Number(chosen.sellingPriceHT??0),label:`${chosen.reference} — ${chosen.name}`,netHt:grossHt-discountHt,
    ...(lineDiscount.mode==='percent'?{discountPercent:lineDiscount.value}:{discount:lineDiscount.value})}]);
  setPartId('');setQuantity(1);setLineDiscount(noCommercialDiscount);
 }
 function changeLine(index:number,quantity:number,unitPrice:number,discount:typeof noCommercialDiscount){
  const gross=quantity*unitPrice;
  setLines(current=>current.map((line,position)=>position===index?{
   ...line,quantity,unitPrice,netHt:gross-commercialDiscountAmount(discount,gross),
   discount:discount.mode==='amount'?discount.value:undefined,
   discountPercent:discount.mode==='percent'?discount.value:undefined,
  }:line));
 }
 async function create(event:React.FormEvent){event.preventDefault();try{if(!customerId||!lines.length)throw new Error('Client et pièce sont obligatoires.');const result:any=await run.mutateAsync({path:editing?`/part-quotations/${editing}`:'/part-quotations',method:editing?'PATCH':'POST',body:{agencyId,customerId,idempotencyKey:generateUuid(),taxMode,notes,...(globalDiscount.mode==='percent'?{globalDiscountPercent:globalDiscount.value}:{globalDiscount:globalDiscount.value}),items:lines.map(({partId,quantity,unitPrice,discount,discountPercent})=>({partId,quantity,unitPrice,discount,discountPercent}))}});setOpen(false);setLines([]);setGlobalDiscount(noCommercialDiscount);setSelected(String(result.id));ok(editing?'Devis Magasin modifié':'Devis Magasin créé');setEditing('')}catch(error){fail(error)}}
 function editDraft(quote:Detail){
  setEditing(String(quote.id));
  setCustomerId(String(quote.customer_id));
  setTaxMode(quote.tax_mode);
  setNotes(quote.notes??'');
  setLines(quote.items.map(line=>({partId:String(line.part_id),quantity:Number(line.quantity),unitPrice:Number(line.unit_price),discount:Number(line.discount),
   label:`${line.reference} — ${line.name}`,netHt:Number(line.quantity)*Number(line.unit_price)-Number(line.discount)})));
  setGlobalDiscount(noCommercialDiscount);
  setSelected('');
  setOpen(true);
 }
 async function act(action:'issue'|'accept'){try{await run.mutateAsync({path:`/part-quotations/${selected}/${action}`});ok(action==='issue'?'Devis émis':'Devis accepté et besoin créé')}catch(error){fail(error)}}
 async function refuse(){const reason=await promptAction('Motif du refus du devis Magasin',{description:'Le motif est conservé dans l’historique commercial.'});if(!reason)return;try{await run.mutateAsync({path:`/part-quotations/${selected}/refuse`,body:{reason}});ok('Refus du devis enregistré')}catch(error){fail(error)}}
 async function reserve(customerOrderId:string,customerOrderItemId:string,stock:StockOption){const raw=await promptAction(`Réserver depuis ${stock.location_name||'le magasin'}`,{description:`Disponible : ${stock.available_stock}. La réservation ne sort pas la pièce du stock.`,inputType:'number',defaultValue:String(Math.min(1,Number(stock.available_stock)))});if(!raw)return;try{await run.mutateAsync({path:`/part-customer-orders/${customerOrderId}/reservations`,body:{customerOrderItemId,partStockId:stock.part_stock_id,quantity:Number(raw),idempotencyKey:generateUuid()}});ok('Stock réservé pour la commande client')}catch(error){fail(error)}}
 async function deliver(customerOrderId:string,reservation:Reservation){const remainder=Number(reservation.quantity)-Number(reservation.quantity_delivered),raw=await promptAction(`Livrer ${reservation.reference}`,{description:`Reliquat réservé : ${remainder}. Cette action enregistre une sortie physique.`,inputType:'number',defaultValue:String(remainder)});if(!raw)return;try{await run.mutateAsync({path:`/part-customer-orders/${customerOrderId}/deliveries`,body:{idempotencyKey:generateUuid(),items:[{reservationId:reservation.id,quantity:Number(raw)}]}});ok('Livraison client enregistrée')}catch(error){fail(error)}}
 if(!canAgency('parts.quotation.view'))return null;
 return <div className="space-y-4"><div className="flex justify-between"><div><h2 className="font-bold">Devis Magasin</h2><p className="text-xs text-slate-500">Le chiffrage accepte les pièces indisponibles. Aucun stock n’est réservé avant acceptation.</p></div>{canAgency('parts.quotation.create')&&<Button onClick={()=>{setEditing('');setNotes('');setTaxMode('TAXABLE');setLines([]);setGlobalDiscount(noCommercialDiscount);setOpen(true)}}>Nouveau devis</Button>}</div><input className="w-full max-w-lg rounded border p-2 text-xs" placeholder="Rechercher par devis ou client" value={search} onChange={event=>{setSearch(event.target.value);setPage(1)}}/><Card padding="none"><div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left"><th className="p-3">Devis</th><th>Client</th><th>Total</th><th>Statut</th><th></th></tr></thead><tbody>{list.data?.items.map(item=><tr key={item.id} className="border-t"><td className="p-3 font-mono">{item.quotation_number}</td><td>{item.customer_name}</td><td>{formatCurrency(Number(item.total))}</td><td>{statusLabel[item.status]??item.status}</td><td><Button size="xs" variant="outline" onClick={()=>setSelected(item.id)}>Ouvrir</Button></td></tr>)}</tbody></table>{!list.isLoading&&!list.data?.items.length&&<p className="p-8 text-center text-slate-500">Aucun devis Magasin.</p>}</div><ServerPagination page={page} pageSize={pageSize} total={list.data?.total??0} totalPages={list.data?.totalPages} loading={list.isFetching} label="devis" onPageChange={setPage} onPageSizeChange={value=>{setPage(1);setPageSize(value)}}/></Card>
 <Modal isOpen={open} onClose={()=>setOpen(false)} title={editing?"Modifier le devis Magasin":"Nouveau devis Magasin"}><form onSubmit={create} className="space-y-3"><label className="block">Fiscalité<select className="block w-full rounded border p-2" value={taxMode} onChange={e=>setTaxMode(e.target.value as typeof taxMode)}><option value="TAXABLE">Avec TVA</option><option value="TAX_EXEMPT">Sans TVA</option></select></label><label className="block">Observations<textarea className="block w-full rounded border p-2" value={notes} onChange={e=>setNotes(e.target.value)}/></label><label className="block text-xs font-semibold">Client<select required className="mt-1 w-full rounded border p-2" value={customerId} onChange={e=>setCustomerId(e.target.value)}><option value="">Sélectionner</option>{customers.data?.map(x=><option key={x.id} value={x.id}>{x.company||`${x.firstName} ${x.lastName}`}</option>)}</select></label><label className="block text-xs font-semibold">Rechercher une pièce<input className="mt-1 w-full rounded border p-2" value={partSearch} onChange={event=>setPartSearch(event.target.value)} placeholder="Référence ou désignation"/></label><label className="block text-xs font-semibold">Pièce<select className="mt-1 w-full rounded border p-2" value={partId} onChange={e=>setPartId(e.target.value)}><option value="">Sélectionner</option>{parts.data?.map(x=><option key={x.id} value={x.id}>{x.reference} — {x.name} — disponible {x.availableStock}</option>)}</select></label><label className="block text-xs font-semibold">Quantité demandée<input type="number" min="1" step="1" className="mt-1 w-full rounded border p-2" value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label><CommercialDiscountField label="Remise de la ligne" discount={lineDiscount} base={grossHt} onChange={setLineDiscount}/><Button type="button" variant="outline" onClick={add}>Ajouter sans réserver</Button>{lines.map((line,index)=>{
 const unit=line.unitPrice??0;
 const discount:typeof noCommercialDiscount=line.discountPercent==null?{mode:'amount',value:line.discount??0}:{mode:'percent',value:line.discountPercent};
 return <div key={`${line.partId}-${index}`} className="space-y-2 rounded border p-2 text-xs">
  <div className="flex items-center justify-between gap-2">
   <span>{line.label} · {formatCurrency(line.netHt)} HT</span>
   <Button type="button" size="xs" variant="danger" onClick={()=>setLines(current=>current.filter((_,position)=>position!==index))}>Retirer</Button>
  </div>
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
   <label>Quantité<input required type="number" min="1" step="1" className="block w-full rounded border p-2" value={line.quantity} onChange={e=>changeLine(index,Number(e.target.value),unit,discount)}/></label>
   <label>Prix unitaire HT<input required type="number" min="0" step="0.01" className="block w-full rounded border p-2" value={unit} onChange={e=>changeLine(index,line.quantity,Number(e.target.value),discount)}/></label>
  </div>
  <CommercialDiscountField label="Remise de la ligne" discount={discount} base={line.quantity*unit} onChange={next=>changeLine(index,line.quantity,unit,next)}/>
 </div>
})}{lines.length>0&&<CommercialDiscountField label="Remise globale après les remises de ligne" discount={globalDiscount} base={quoteBase} onChange={setGlobalDiscount}/>}<div className="flex justify-end"><Button type="submit">{editing?'Enregistrer le brouillon':'Créer le brouillon'}</Button></div></form></Modal>
 <Modal isOpen={Boolean(selected)} onClose={()=>setSelected('')} title={detail.data?.quotation_number??'Devis Magasin'} maxWidth="xl">{detail.data&&<div className="space-y-4"><p className="text-sm"><b>{detail.data.customer_name}</b> · {statusLabel[detail.data.status]??detail.data.status}</p><table className="w-full text-xs"><thead><tr className="text-left"><th>Pièce</th><th>Demandé</th><th>Disponible</th><th>Manquant</th><th>Situation / préparation</th></tr></thead><tbody>{detail.data.items.map(item=><tr key={item.id} className="border-t"><td className="py-2">{item.reference} — {item.name}</td><td>{item.quantity}</td><td>{item.available_stock}</td><td>{item.missing_quantity}</td><td><span>{Number(item.missing_quantity)<=0?'Disponible':Number(item.available_stock)>0?'Partiellement disponible':'Indisponible'}</span>{detail.data.status==='ACCEPTED'&&item.customer_order_item_id&&Number(item.missing_quantity)>Number(item.quantity_reserved??0)&&onOrderNeed&&<Button size="xs" variant="outline" onClick={()=>onOrderNeed({itemId:item.customer_order_item_id!,partId:String(item.part_id),label:item.reference+' — '+item.name,quantity:Number(item.missing_quantity)-Number(item.quantity_reserved??0)})}>Commander pour ce besoin</Button>}{detail.data.customer_order_id&&item.customer_order_item_id&&canAgency('parts.customer_order.fulfill')&&<div className="mt-1 flex flex-wrap gap-1">{item.stock_options?.map(stock=><Button key={stock.part_stock_id} size="xs" variant="outline" onClick={()=>void reserve(detail.data!.customer_order_id!,item.customer_order_item_id!,stock)}>Réserver {stock.location_name||'stock'} ({stock.available_stock})</Button>)}</div>}</td></tr>)}</tbody></table>{detail.data.order_number&&<Card><b>Commande client</b><p>{detail.data.order_number} — besoins d’approvisionnement identifiés</p>{detail.data.reservations?.map(reservation=><div key={reservation.id} className="mt-2 flex items-center justify-between rounded border p-2 text-xs"><span>{reservation.reference} — {reservation.name} · réservé {reservation.quantity} · livré {reservation.quantity_delivered} · {reservation.location_name||'magasin'}</span>{canAgency('parts.customer_order.fulfill')&&<Button size="xs" onClick={()=>void deliver(detail.data!.customer_order_id!,reservation)}>Livrer le reliquat</Button>}</div>)}</Card>}<div className="flex gap-2">{detail.data.status==='DRAFT'&&canAgency('parts.quotation.create')&&<Button variant="outline" onClick={()=>{if(detail.data)editDraft(detail.data)}}>Modifier le brouillon</Button>}{detail.data.status==='DRAFT'&&canAgency('parts.quotation.decide')&&<Button onClick={()=>void act('issue')}>Émettre le devis</Button>}{detail.data.status!=='DRAFT'&&<Button variant="outline" onClick={()=>void previewAuthenticatedPdf(`/part-quotations/${selected}/document`).catch(fail)}>Consulter le PDF</Button>}{detail.data.status==='ISSUED'&&canAgency('parts.quotation.decide')&&<><Button variant="success" onClick={()=>void act('accept')}>Enregistrer l’acceptation</Button><Button variant="danger" onClick={()=>void refuse()}>Enregistrer le refus</Button></>}</div></div>}</Modal></div>;
};
