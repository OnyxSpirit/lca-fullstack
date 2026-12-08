import { formatDateTime } from '../../lib/utils';
import { FrenchNativeDateField } from '../../components/common/FrenchNativeDateField';
import{useRef,useState}from'react';
import{useMutation,useQuery,useQueryClient}from'@tanstack/react-query';
import{apiRequest,apiDownload}from'../../services/apiClient';
import{useAuthStore}from'../../stores/authStore';
import{useUiStore}from'../../stores/uiStore';
import{useEntityDocuments}from'../../api/documentHooks';
import{Badge}from'../../components/ui/Badge';
import{Button}from'../../components/ui/Button';
import{Modal}from'../../components/ui/Modal';
import{UploadModal}from'../documents/DocumentsGedPage';
import{DocumentPreview,type PreviewDocument}from'../documents/DocumentPreview';
import{promptAction}from'../../components/ui/BusinessDialog';
import{addContractOffsetDays,providerContractEndDate}from'./contractDate';
import{frenchLocalDate,localToday}from'./remunerationPeriodDate';
import type{EmployeeContractType}from'../../api/hrHooks';
import type{DocumentRecord}from'../../types/documents';

type Assignment={id:string;agencyId:string;agencyName:string;status:'ACTIVE'|'SUSPENDED'|'ENDED'};
type Contract={id:string;provider_profile_id:string;provider_assignment_id:string;agency_id:string;agency_name:string;reference:string;contract_type_id:string|null;type_name_snapshot:string|null;type_description_snapshot:string|null;duration_kind_snapshot:'FIXED_TERM'|'INDEFINITE'|null;duration_months_snapshot:number|null;duration_value_snapshot:number|null;duration_unit_snapshot:'DAY'|'MONTH'|'YEAR'|null;service_subject:string;description:string|null;start_date:string;contractual_end_date:string|null;compensation_mode:'PERIODIC'|'FIXED'|'INSTALLMENTS';periodicity:'MONTHLY'|'QUARTERLY'|'YEARLY'|null;contractual_amount:number;currency:'XAF';payment_terms:string|null;special_conditions:string|null;status:'DRAFT'|'ACTIVE'|'SUSPENDED'|'ENDED'|'CANCELLED';effective_status:string;suspension_reason:string|null};
type Detail=Contract&{installments:Array<{id:string;installment_order:number;due_date:string;amount:number;description:string|null;used_at:string|null}>;requirements:Array<{id:string;document_type_id:string;document_type_name:string;is_required:boolean;required_stage:'ACTIVATION'|'PAYMENT'}>};
const field='w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs',money=(v:number)=>new Intl.NumberFormat('fr-FR').format(v),labels:Record<string,string>={DRAFT:'Brouillon',SCHEDULED:'Planifié',ACTIVE:'Actif',EXPIRED:'Expiré',SUSPENDED:'Suspendu',ENDED:'Terminé',CANCELLED:'Annulé',PERIODIC:'Périodique',FIXED:'Forfaitaire',INSTALLMENTS:'Par échéances',MONTHLY:'Mensuelle',QUARTERLY:'Trimestrielle',YEARLY:'Annuelle'};
type Form={assignmentId:string;contractTypeId:string;serviceSubject:string;startDate:string;contractualAmount:string;installments:Array<{dueDate:string;amount:string;description:string}>};
const initial=():Form=>({assignmentId:'',contractTypeId:'',serviceSubject:'',startDate:localToday(),contractualAmount:'',installments:[]});
const endFrom=(start:string,value:number|null,unit:'DAY'|'MONTH'|'YEAR'|null)=>value&&unit?providerContractEndDate(start,value,unit):null;
const modelInstallments=(model:EmployeeContractType,start:string)=>model.provider_compensation_mode==='INSTALLMENTS'?(model.provider_installments_template??[]).map(item=>({dueDate:addContractOffsetDays(start,item.offsetDays)??'',amount:String(item.amount),description:item.description??''})):[];

function ContractGed({contract,onClose}:{contract:Contract;onClose:()=>void}){const can=useAuthStore(s=>s.can),docs=useEntityDocuments('provider_contract',contract.id,true),[upload,setUpload]=useState(false),[preview,setPreview]=useState<DocumentRecord|null>(null),entity={entityType:'provider_contract'as const,entityId:contract.id,agencyId:contract.agency_id,agencyName:contract.agency_name,label:`${contract.reference} · ${contract.service_subject}`,businessId:contract.reference};const download=async(d:PreviewDocument)=>{const blob=await apiDownload(`/documents/${d.id}/download`),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=d.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};return <>
<Modal isOpen onClose={onClose} title={`GED contrat prestataire · ${contract.reference}`}>
<div className="space-y-2">{can('ged.upload')&&<Button size="xs" onClick={()=>setUpload(true)}>Ajouter un document</Button>}{docs.data?.map(d=>
<div key={d.id} className="flex items-center justify-between rounded border p-2 text-xs">
<span>
<b>{d.title}</b>
<br/>{d.documentType} · version {d.version}</span>
<div className="flex gap-1">
<Button size="xs" variant="outline" onClick={()=>setPreview(d)}>Prévisualiser</Button>
<Button size="xs" variant="outline" onClick={()=>void download(d)}>Télécharger</Button>
</div>
</div>)}{docs.isSuccess&&!docs.data?.length&&<p className="rounded bg-slate-50 p-3 text-center text-xs text-slate-500">Aucun document contractuel.</p>}</div>
</Modal>
<UploadModal open={upload} close={()=>setUpload(false)} initialEntity={entity} onSuccess={()=>void docs.refetch()}/>
<DocumentPreview document={preview} onClose={()=>setPreview(null)} onDownload={d=>void download(d)}/>
</>}

export function ProviderContractsSection({providerId,assignments}:{providerId:string;assignments:Assignment[]}){const can=useAuthStore(s=>s.can),toast=useUiStore(s=>s.addToast),qc=useQueryClient(),modelSelection=useRef(0),canView=can('hr.provider.contract.view'),canManage=can('hr.provider.contract.manage'),contracts=useQuery({queryKey:['hr','provider',providerId,'contracts'],queryFn:()=>apiRequest<Contract[]>(`/hr/providers/${providerId}/contracts`),enabled:canView}),[createOpen,setCreateOpen]=useState(false),[editingId,setEditingId]=useState<string>(),[editingSnapshot,setEditingSnapshot]=useState<Detail>(),[modelDetail,setModelDetail]=useState<EmployeeContractType>(),[detailId,setDetailId]=useState<string>(),[ged,setGed]=useState<Contract>(),[form,setForm]=useState<Form>(initial);const types=useQuery({queryKey:['hr','contract-types','provider'],queryFn:()=>apiRequest<EmployeeContractType[]>('/hr/contract-types?active=true&for=PROVIDER'),enabled:canManage}),selectedType=types.data?.find(x=>x.id===form.contractTypeId),usingSnapshot=Boolean(editingSnapshot&&(editingSnapshot.contract_type_id??'')===form.contractTypeId),computedEnd=usingSnapshot?endFrom(form.startDate,editingSnapshot?.duration_value_snapshot??editingSnapshot?.duration_months_snapshot??null,editingSnapshot?.duration_unit_snapshot??(editingSnapshot?.duration_months_snapshot?'MONTH':null))??editingSnapshot?.contractual_end_date??null:endFrom(form.startDate,selectedType?.provider_duration_value??selectedType?.standard_duration_months??null,selectedType?.provider_duration_unit??(selectedType?.standard_duration_months?'MONTH':null));const detail=useQuery({queryKey:['hr','provider-contract',detailId],queryFn:()=>apiRequest<Detail>(`/hr/provider-contracts/${detailId}`),enabled:Boolean(detailId)}),history=useQuery({queryKey:['hr','provider-contract',detailId,'history'],queryFn:()=>apiRequest<Array<{id:string;action:string;from_status:string|null;to_status:string|null;reason:string|null;actor_name:string|null;created_at:string}>>(`/hr/provider-contracts/${detailId}/history`),enabled:Boolean(detailId)}),refresh=()=>{void contracts.refetch();void detail.refetch();void history.refetch();void qc.invalidateQueries({queryKey:['documents']})};
 const installmentMode=(usingSnapshot?editingSnapshot?.compensation_mode:modelDetail?.provider_compensation_mode)==='INSTALLMENTS';
 const installmentMismatch=installmentMode&&form.installments.length>0&&form.installments.reduce((sum,item)=>sum+Math.round(Number(item.amount)*100),0)!==Math.round(Number(form.contractualAmount)*100);
 const run=async(task:Promise<unknown>,title:string)=>{try{await task;refresh();toast({type:'success',title});return true}catch(error){toast({type:'error',title:'Action impossible',description:error instanceof Error?error.message:'Erreur API'});return false}};
 const create=useMutation({mutationFn:(body:unknown)=>apiRequest<{id:string}>(`/hr/providers/${providerId}/contracts`,{method:'POST',body:JSON.stringify(body)})});
 const update=useMutation({mutationFn:({id,body}:{id:string;body:unknown})=>apiRequest(`/hr/provider-contracts/${id}`,{method:'PATCH',body:JSON.stringify(body)})});
 const transition=useMutation({mutationFn:({id,action,reason}:{id:string;action:string;reason?:string})=>apiRequest(`/hr/provider-contracts/${id}/${action}`,{method:'POST',body:JSON.stringify({reason})})});
 const submit=async()=>{const body={assignmentId:form.assignmentId,contractTypeId:form.contractTypeId,startDate:form.startDate,serviceSubject:form.serviceSubject,contractualAmount:Number(form.contractualAmount),...(form.installments.length?{installments:form.installments.map((x,i)=>({order:i+1,dueDate:x.dueDate,amount:Number(x.amount),description:x.description}))}:{})};const ok=await run(editingId?update.mutateAsync({id:editingId,body}):create.mutateAsync(body),editingId?'Brouillon modifié':'Contrat créé en brouillon');if(ok){setCreateOpen(false);setEditingId(undefined);setEditingSnapshot(undefined);setModelDetail(undefined);setForm(initial())}};
 const chooseModel=async(typeId:string)=>{const requestId=++modelSelection.current;setForm(current=>({...current,contractTypeId:typeId,serviceSubject:'',contractualAmount:'',installments:[]}));setModelDetail(undefined);if(!typeId)return;try{const model=await apiRequest<EmployeeContractType>(`/hr/contract-types/${typeId}`);if(requestId!==modelSelection.current)return;setModelDetail(model);setForm(current=>current.contractTypeId===typeId?{...current,serviceSubject:model.provider_service_subject??'',contractualAmount:String(model.provider_contractual_amount??''),installments:modelInstallments(model,current.startDate)}:current)}catch(error){if(requestId===modelSelection.current)toast({type:'error',title:'Chargement du modèle impossible',description:error instanceof Error?error.message:'Erreur API'})}};
 const edit=async(c:Contract)=>{modelSelection.current++;try{const d=await apiRequest<Detail>(`/hr/provider-contracts/${c.id}`);if(d.status!=='DRAFT')throw new Error('Seul un contrat brouillon peut être modifié.');setEditingId(d.id);setEditingSnapshot(d);setModelDetail(undefined);setForm({assignmentId:d.provider_assignment_id,contractTypeId:d.contract_type_id??'',serviceSubject:d.service_subject,startDate:d.start_date.slice(0,10),contractualAmount:String(d.contractual_amount),installments:d.installments.map(x=>({dueDate:x.due_date.slice(0,10),amount:String(x.amount),description:x.description??''}))});setCreateOpen(true)}catch(error){toast({type:'error',title:'Modification impossible',description:error instanceof Error?error.message:'Erreur API'})}};
 const act=async(c:Contract,action:string,needsReason=false)=>{const why=needsReason?await promptAction('Motif obligatoire'):undefined;if(needsReason&&!why)return;await run(transition.mutateAsync({id:c.id,action,reason:why}),`Contrat ${action==='activate'||action==='reactivate'?'activé':action==='suspend'?'suspendu':action==='end'?'terminé':'annulé'}`)};
 if(!canView)return null;return <>
<section className="space-y-3 border-t pt-4">
<div className="flex items-center justify-between">
<h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Contrats prestataires</h4>{canManage&&<Button size="xs" onClick={()=>{modelSelection.current++;setEditingId(undefined);setForm(initial());setCreateOpen(true)}}>Attribuer un contrat</Button>}</div>{contracts.isLoading&&<p className="text-xs text-slate-500">Chargement des contrats…</p>}{contracts.isError&&<p className="text-xs text-red-700">Chargement des contrats impossible.</p>}{contracts.data?.map(c=>
<article key={c.id} className="rounded-md border p-3 text-xs">
<div className="flex justify-between gap-2">
<span>
<b>{c.reference} · {c.service_subject}</b>
<br/>
<span className="text-slate-500">{c.agency_name} · {labels[c.compensation_mode]} · {money(c.contractual_amount)} FCFA</span>
</span>
<Badge variant={c.effective_status==='ACTIVE'?'success':c.status==='SUSPENDED'?'warning':'default'}>{labels[c.effective_status]??'Statut non reconnu'}</Badge>
</div>
<div className="mt-2 flex flex-wrap gap-1">
<Button size="xs" variant="outline" onClick={()=>setDetailId(c.id)}>Détails et historique</Button>{can('ged.view')&&<Button size="xs" variant="outline" onClick={()=>setGed(c)}>GED contrat</Button>}{canManage&&c.status==='DRAFT'&&<>
<Button size="xs" variant="outline" onClick={()=>void edit(c)}>Modifier</Button>
<Button size="xs" onClick={()=>void act(c,'activate')}>Activer</Button>
<Button size="xs" variant="outline" onClick={()=>void act(c,'cancel',true)}>Annuler</Button>
</>}{canManage&&c.status==='ACTIVE'&&<>
<Button size="xs" variant="outline" onClick={()=>void act(c,'suspend',true)}>Suspendre</Button>
<Button size="xs" variant="outline" onClick={()=>void act(c,'end',true)}>Terminer</Button>
</>}{canManage&&c.status==='SUSPENDED'&&<>
<Button size="xs" onClick={()=>void act(c,'reactivate')}>Réactiver</Button>
<Button size="xs" variant="outline" onClick={()=>void act(c,'end',true)}>Terminer</Button>
</>}</div>
</article>)}{contracts.isSuccess&&!contracts.data?.length&&<p className="rounded bg-slate-50 p-3 text-center text-xs text-slate-500">Aucun contrat prestataire.</p>}</section>
 <Modal isOpen={createOpen} onClose={()=>{modelSelection.current++;setCreateOpen(false);setEditingId(undefined);setEditingSnapshot(undefined);setModelDetail(undefined);setForm(initial())}} title={editingId?'Modifier le contrat prestataire':'Attribuer un contrat'} maxWidth="2xl">
<div className="space-y-3 text-xs">
<div className="grid gap-3 sm:grid-cols-2">
<label>Agence contractante *<select className={field} value={form.assignmentId} disabled={Boolean(editingId)} onChange={e=>setForm({...form,assignmentId:e.target.value})}><option value="">Rattachement actif</option>{assignments.filter(a=>a.status==='ACTIVE'||a.id===editingSnapshot?.provider_assignment_id).map(a=><option key={a.id} value={a.id}>{a.agencyName}</option>)}</select></label>
<label>Modèle de contrat prestataire *<select className={field} value={form.contractTypeId} onChange={e=>void chooseModel(e.target.value)}><option value="">{editingSnapshot&&!editingSnapshot.contract_type_id?'Sans modèle (historique)':'Sélectionner un modèle actif'}</option>{types.data?.filter(t=>t.provider_compensation_mode&&t.provider_service_subject).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}{editingSnapshot?.contract_type_id&&!types.data?.some(t=>t.id===editingSnapshot.contract_type_id)&&<option value={editingSnapshot.contract_type_id}>{editingSnapshot.type_name_snapshot??'Modèle historique'} (historique)</option>}</select></label>
<label>Date de début *<FrenchNativeDateField lang="fr-FR" required className={field} value={form.startDate} onChange={e=>setForm({...form,startDate:e.target.value,installments:usingSnapshot?form.installments:modelDetail?modelInstallments(modelDetail,e.target.value):[]})}/><small className="block text-slate-500">{frenchLocalDate(form.startDate)}</small></label>
<label>Date de fin calculée<FrenchNativeDateField lang="fr-FR" className={field} value={computedEnd??''} readOnly/><small className="block text-slate-500">{computedEnd?frenchLocalDate(computedEnd):'Durée indéterminée'}</small></label>
<label className="sm:col-span-2">Objet de la prestation *<input maxLength={190} className={field} value={form.serviceSubject} onChange={e=>setForm({...form,serviceSubject:e.target.value})}/></label>
<label className="sm:col-span-2">{(usingSnapshot?editingSnapshot?.compensation_mode:modelDetail?.provider_compensation_mode)==='PERIODIC'?'Montant par période (FCFA) *':'Montant forfaitaire global (FCFA) *'}<input type="number" min="0.01" step="0.01" className={field} value={form.contractualAmount} onChange={e=>setForm({...form,contractualAmount:e.target.value})}/></label>
</div>
{installmentMismatch&&<p role="alert" className="rounded bg-amber-50 p-2 text-amber-800">Adaptez les montants dans « Modalités de rémunération » : la somme des échéances doit correspondre au forfait.</p>}
{types.isSuccess&&!types.data?.some(t=>t.provider_compensation_mode&&t.provider_service_subject)&&!editingId&&<p className="rounded bg-amber-50 p-2 text-amber-800">Aucun modèle prestataire actif et configuré. Configurez un modèle dans Paramètres Concession → Contrats.</p>}
{(usingSnapshot||modelDetail)&&<div className="rounded bg-slate-50 p-3"><b>{usingSnapshot?editingSnapshot?.type_name_snapshot??'Contrat historique':modelDetail?.name}</b><p>{usingSnapshot?editingSnapshot?.description:modelDetail?.description}</p><p>Durée : {computedEnd?`jusqu’au ${frenchLocalDate(computedEnd)}`:'indéterminée'} · {labels[usingSnapshot?editingSnapshot!.compensation_mode:modelDetail!.provider_compensation_mode??'FIXED']}</p>{(usingSnapshot?editingSnapshot?.periodicity:modelDetail?.provider_periodicity)&&<p>Périodicité : {labels[(usingSnapshot?editingSnapshot?.periodicity:modelDetail?.provider_periodicity)!]}</p>}</div>}
<details className="rounded border p-3"><summary className="cursor-pointer font-semibold">Description et conditions contractuelles</summary><div className="mt-2 space-y-2"><p>Description : {usingSnapshot?editingSnapshot?.description??'Aucune':modelDetail?.description??'Aucune'}</p><p>Conditions particulières : {usingSnapshot?editingSnapshot?.special_conditions??'Aucune':modelDetail?.provider_special_conditions??'Aucune'}</p></div></details>
<details className="rounded border p-3"><summary className="cursor-pointer font-semibold">Modalités de rémunération</summary><div className="mt-2 space-y-2"><p>{usingSnapshot?editingSnapshot?.payment_terms??'Aucune modalité complémentaire':modelDetail?.provider_payment_terms??'Aucune modalité complémentaire'}</p>{(usingSnapshot?editingSnapshot?.compensation_mode:modelDetail?.provider_compensation_mode)==='INSTALLMENTS'&&<><p>Échéancier {usingSnapshot?'historisé':'défini par le modèle'} ; il est appliqué automatiquement au brouillon.</p>{form.installments.map((item,index)=><div key={index} className="grid gap-2 sm:grid-cols-3"><FrenchNativeDateField aria-label={`Date de l’échéance ${index+1}`} className={field} value={item.dueDate} onChange={e=>setForm({...form,installments:form.installments.map((x,i)=>i===index?{...x,dueDate:e.target.value}:x)})}/><input aria-label={`Montant de l’échéance ${index+1}`} type="number" min="0.01" step="0.01" className={field} value={item.amount} onChange={e=>setForm({...form,installments:form.installments.map((x,i)=>i===index?{...x,amount:e.target.value}:x)})}/><input aria-label={`Description de l’échéance ${index+1}`} className={field} value={item.description} onChange={e=>setForm({...form,installments:form.installments.map((x,i)=>i===index?{...x,description:e.target.value}:x)})}/></div>)}{modelDetail&&!usingSnapshot&&<Button size="xs" variant="outline" onClick={()=>setForm({...form,installments:modelInstallments(modelDetail,form.startDate)})}>Reprendre l’échéancier du modèle</Button>}</>}</div></details>
<details className="rounded border p-3"><summary className="cursor-pointer font-semibold">Exigences documentaires</summary><div className="mt-2">{usingSnapshot?editingSnapshot?.requirements.map(item=><p key={item.id}>{item.document_type_name} · {item.required_stage==='ACTIVATION'?'À l’activation':'Avant paiement'}{item.is_required?' · obligatoire':''}</p>):modelDetail?.provider_requirements?.map(item=><p key={`${item.documentTypeId}:${item.stage}`}>{item.documentTypeName} · {item.stage==='ACTIVATION'?'À l’activation':'Avant paiement'}{item.required?' · obligatoire':''}</p>)}{!(usingSnapshot?editingSnapshot?.requirements.length:modelDetail?.provider_requirements?.length)&&<p>Aucune exigence documentaire.</p>}</div></details>
<div className="flex justify-end gap-2"><Button variant="outline" onClick={()=>{setCreateOpen(false);setEditingId(undefined);setEditingSnapshot(undefined);setModelDetail(undefined);setForm(initial())}}>Annuler</Button><Button loading={create.isPending||update.isPending} disabled={!form.assignmentId||(!form.contractTypeId&&!usingSnapshot)||!form.serviceSubject.trim()||!form.startDate||!Number(form.contractualAmount)||installmentMismatch||(Boolean(editingId)&&!usingSnapshot&&!modelDetail)||(!editingId&&!modelDetail)} onClick={()=>void submit()}>{editingId?'Enregistrer les modifications':'Créer le brouillon'}</Button></div>
</div>
</Modal>
 <Modal isOpen={Boolean(detailId)} onClose={()=>setDetailId(undefined)} title="Détails du contrat prestataire">
<div className="space-y-3 text-xs">{detail.data&&<>
<p>
<b>{detail.data.reference} · {detail.data.service_subject}</b>
<br/>{detail.data.agency_name} · {money(detail.data.contractual_amount)} FCFA</p>
<div>
<b>Échéancier</b>{detail.data.installments.map(x=>
<p key={x.id}>{x.installment_order}. {frenchLocalDate(x.due_date.slice(0,10))} — {money(x.amount)} FCFA{x.used_at?' · verrouillée':''}</p>)}{!detail.data.installments.length&&<p>Aucun échéancier.</p>}</div>
<div>
<b>Exigences GED</b>{detail.data.requirements.map(x=>
<p key={x.id}>{x.document_type_name} · {x.required_stage==='ACTIVATION'?'activation':'paiement'}{x.is_required?' · obligatoire':''}</p>)}{!detail.data.requirements.length&&<p>Aucune exigence.</p>}</div>
<div>
<b>Historique</b>{history.data?.map(x=>
<p key={x.id}>{formatDateTime(x.created_at)} · {x.action} · {x.actor_name??'Système'}{x.reason?` · ${x.reason}`:''}</p>)}</div>
</>}</div>
</Modal>{ged&&<ContractGed contract={ged} onClose={()=>setGed(undefined)}/>}</>}
