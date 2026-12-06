import {Router,type Request} from 'express';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {query} from '../../config/database.js';
import {asyncHandler} from '../../middleware/error-handler.js';
import {requireAgencyPermission as requirePermission} from '../rbac/agency-authorization.js';
import {HttpError} from '../../shared/http-error.js';
import {assertPermission,type PermissionScope} from '../rbac/rbac.service.js';
import {writeAudit} from '../activity/audit-writer.js';
import {nextHrReference} from './hr-reference-sequence.js';
import {providerContractEndDate} from './hr-contract-date.js';
import {providerModelDuration,providerModelEnd,templateSchedule} from './hr-provider-contract-model.js';
import {compatibleProviderDocumentType,type ProviderRequirement} from './hr-provider-contract-documents.js';

import {withCurrentAgencyAuthorization} from '../rbac/agency-authorization.js';
export const hrProviderContractRouter=Router();
const hrTransaction=<T>(request:Request,work:(connection:PoolConnection)=>Promise<T>)=>withCurrentAgencyAuthorization(request,(connection)=>work(connection));
type Input=Record<string,unknown>;
type Installment={order:number;dueDate:string;amount:number;description:string|null};
type Requirement=ProviderRequirement;
const id=(value:unknown)=>{const out=String(value??'');if(!/^[1-9]\d*$/.test(out))throw new HttpError(400,'Identifiant invalide.');return out};
const text=(value:unknown,label:string,required=false,max=1000)=>{const out=typeof value==='string'?value.trim():'';if(required&&!out)throw new HttpError(400,`${label} obligatoire.`);if(out.length>max)throw new HttpError(400,`${label} trop long.`);return out||null};
const date=(value:unknown,label:string,optional=false)=>{if(optional&&(value==null||value===''))return null;const out=String(value??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(out)||Number.isNaN(Date.parse(`${out}T00:00:00Z`))||new Date(`${out}T00:00:00Z`).toISOString().slice(0,10)!==out)throw new HttpError(400,`${label} invalide.`);return out};
const money=(value:unknown)=>{const amount=Number(value);if(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)!==amount*100)throw new HttpError(400,'Montant contractuel invalide.');return amount};
const mode=(value:unknown)=>{const out=String(value??'').toUpperCase();if(!['PERIODIC','FIXED','INSTALLMENTS'].includes(out))throw new HttpError(400,'Modalité contractuelle invalide.');return out as 'PERIODIC'|'FIXED'|'INSTALLMENTS'};
const periodicity=(value:unknown,currentMode:string)=>{if(currentMode!=='PERIODIC')return null;const out=String(value??'').toUpperCase();if(!['MONTHLY','QUARTERLY','YEARLY'].includes(out))throw new HttpError(400,'Périodicité invalide.');return out};
const reference=(value:unknown)=>{const out=String(value??'').trim().toUpperCase().replace(/\s+/g,' ');if(!/^[A-Z0-9][A-Z0-9 ./_-]{0,99}$/.test(out))throw new HttpError(400,'Référence contrat invalide.');return out};
const reason=(value:unknown)=>{const out=text(value,'Motif',true,1000)!;if(out.length<3)throw new HttpError(400,'Le motif doit contenir au moins 3 caractères.');return out};
const predicate=(r:Request,scope:PermissionScope|null,alias='pc')=>scope==='AGENCY'?{sql:`${alias}.agency_id=?`,params:[r.user!.agencyId]}:(()=>{throw new HttpError(403,'Le scope OWN ne s’applique pas aux contrats prestataires.');})();
const assignmentPredicate=(r:Request,scope:PermissionScope|null)=>scope==='AGENCY'?{sql:'paa.agency_id=?',params:[r.user!.agencyId]}:(()=>{throw new HttpError(403,'Le scope OWN ne s’applique pas aux contrats prestataires.');})();
const select=`SELECT pc.*,pp.provider_code,pp.provider_status,pi.identity_type,pi.first_name,pi.last_name,pi.company_name,paa.assignment_status,a.name agency_name,CASE WHEN pc.status='ACTIVE' AND pc.start_date>CURDATE() THEN 'SCHEDULED' WHEN pc.status='ACTIVE' AND pc.contractual_end_date IS NOT NULL AND pc.contractual_end_date<CURDATE() THEN 'EXPIRED' ELSE pc.status END effective_status FROM provider_contracts pc JOIN provider_profiles pp ON pp.id=pc.provider_profile_id JOIN personnel_identities pi ON pi.id=pp.personnel_identity_id JOIN provider_agency_assignments paa ON paa.id=pc.provider_assignment_id JOIN agencies a ON a.id=pc.agency_id`;
const map=(row:RowDataPacket)=>({...row,id:String(row.id),provider_profile_id:String(row.provider_profile_id),provider_assignment_id:String(row.provider_assignment_id),agency_id:String(row.agency_id),concession_id:String(row.concession_id),contractual_amount:Number(row.contractual_amount)});
async function contract(r:Request,permission:string,contractId:string,c?:PoolConnection,lock=false){const scope=await assertPermission(r,permission),p=predicate(r,scope),sql=`${select} WHERE pc.id=? AND ${p.sql}${lock?' FOR UPDATE':''}`,params=[contractId,...p.params]as any[],rows=c?(await c.execute<RowDataPacket[]>(sql,params))[0]:await query<RowDataPacket[]>(sql,params);if(!rows[0])throw new HttpError(404,'Contrat prestataire introuvable dans votre périmètre.');return rows[0]}
async function history(c:PoolConnection,r:Request,contractId:string,action:string,from:string|null,to:string|null,why:string|null,snapshot?:unknown){await c.execute('INSERT INTO provider_contract_history(provider_contract_id,action,from_status,to_status,reason,snapshot,performed_by)VALUES(?,?,?,?,?,?,?)',[contractId,action,from,to,why,snapshot==null?null:JSON.stringify(snapshot),r.user!.sub]);await writeAudit(c,r,{module:'hr',entityType:'provider_contract',entityId:contractId,action:`hr.provider.contract.${action}`,oldValues:from?{status:from}:undefined,newValues:{status:to,reason:why,snapshot}})}
function installments(value:unknown,start:string,end:string|null,total:number,currentMode:string){if(currentMode!=='INSTALLMENTS'){if(Array.isArray(value)&&value.length)throw new HttpError(400,'Un échéancier est réservé à la modalité par échéances.');return[]};if(!Array.isArray(value)||!value.length)throw new HttpError(400,'Échéancier obligatoire.');const out=value.map((raw,index)=>{const item=(raw??{})as Input,due=date(item.dueDate,'Date échéance')!;if(due<start||end&&due>end)throw new HttpError(400,'Une échéance est hors période contractuelle.');return{order:index+1,dueDate:due,amount:money(item.amount),description:text(item.description,'Description échéance',false,500)}});const cents=out.reduce((sum,item)=>sum+Math.round(item.amount*100),0);if(cents!==Math.round(total*100))throw new HttpError(400,'Le total des échéances doit correspondre au montant contractuel.');return out}
async function modelRequirements(c:PoolConnection,typeId:string):Promise<Requirement[]>{
 const[rows]=await c.execute<RowDataPacket[]>('SELECT document_type_id,is_required,required_stage FROM provider_contract_type_document_requirements WHERE contract_type_id=? ORDER BY required_stage,document_type_id',[typeId]);
 return rows.map(item=>({documentTypeId:String(item.document_type_id),required:Boolean(item.is_required),stage:item.required_stage}));
}
async function replaceDetails(c:PoolConnection,r:Request,contractId:string,items:Installment[],required?:Requirement[]){
 const[used]=await c.execute<RowDataPacket[]>('SELECT id FROM provider_contract_installments WHERE provider_contract_id=? AND used_at IS NOT NULL FOR UPDATE',[contractId]);
 if(used[0])throw new HttpError(409,'Un échéancier utilisé ne peut plus être modifié.');
 await c.execute('DELETE FROM provider_contract_installments WHERE provider_contract_id=?',[contractId]);
 for(const item of items)await c.execute('INSERT INTO provider_contract_installments(provider_contract_id,installment_order,due_date,amount,description,created_by,updated_by) VALUES(?,?,?,?,?,?,?)',[contractId,item.order,item.dueDate,item.amount,item.description,r.user!.sub,r.user!.sub]);
 if(required===undefined)return;
 const[old]=await c.execute<RowDataPacket[]>('SELECT document_type_id,required_stage,document_type_name_snapshot FROM provider_contract_document_requirements WHERE provider_contract_id=? FOR UPDATE',[contractId]);
 const previous=new Map(old.map(item=>[`${item.document_type_id}:${item.required_stage}`,item.document_type_name_snapshot==null?null:String(item.document_type_name_snapshot)]));
 const resolved=[];
 for(const item of required){const key=`${item.documentTypeId}:${item.stage}`,doc=await compatibleProviderDocumentType(c,item.documentTypeId,previous.has(key));resolved.push({...item,name:previous.get(key)??doc.name})}
 await c.execute('DELETE FROM provider_contract_document_requirements WHERE provider_contract_id=?',[contractId]);
 for(const item of resolved)await c.execute('INSERT INTO provider_contract_document_requirements(provider_contract_id,document_type_id,document_type_name_snapshot,is_required,required_stage,created_by,updated_by) VALUES(?,?,?,?,?,?,?)',[contractId,item.documentTypeId,item.name,item.required,item.stage,r.user!.sub,r.user!.sub]);
}

hrProviderContractRouter.get('/hr/providers/:providerId/contracts',requirePermission('hr.provider.contract.view'),asyncHandler(async(r,res)=>{const providerId=id(r.params.providerId),scope=await assertPermission(r,'hr.provider.contract.view'),p=predicate(r,scope),where=[`pc.provider_profile_id=?`,p.sql],params:unknown[]=[providerId,...p.params];if(r.query.assignmentId){where.push('pc.provider_assignment_id=?');params.push(id(r.query.assignmentId))}const rows=await query<RowDataPacket[]>(`${select} WHERE ${where.join(' AND ')} ORDER BY pc.start_date DESC,pc.id DESC`,params);res.json(rows.map(map))}));
hrProviderContractRouter.get('/hr/provider-contracts/:id',requirePermission('hr.provider.contract.view'),asyncHandler(async(r,res)=>{const row=map(await contract(r,'hr.provider.contract.view',id(r.params.id))),[schedule,required]=await Promise.all([query<RowDataPacket[]>('SELECT id,installment_order,due_date,amount,description,used_at FROM provider_contract_installments WHERE provider_contract_id=? ORDER BY installment_order',[row.id]),query<RowDataPacket[]>('SELECT r.id,r.document_type_id,COALESCE(r.document_type_name_snapshot,t.name) document_type_name,r.is_required,r.required_stage FROM provider_contract_document_requirements r JOIN document_types t ON t.id=r.document_type_id WHERE r.provider_contract_id=? ORDER BY r.required_stage,t.name',[row.id])]);res.json({...row,installments:schedule.map(x=>({...x,id:String(x.id),amount:Number(x.amount)})),requirements:required.map(x=>({...x,id:String(x.id),document_type_id:String(x.document_type_id),is_required:Boolean(x.is_required)}))})}));
hrProviderContractRouter.get('/hr/provider-contracts/:id/history',requirePermission('hr.provider.contract.view'),asyncHandler(async(r,res)=>{const contractId=id(r.params.id);await contract(r,'hr.provider.contract.view',contractId);res.json(await query<RowDataPacket[]>('SELECT h.*,CONCAT_WS(\' \',u.first_name,u.last_name) actor_name FROM provider_contract_history h LEFT JOIN users u ON u.id=h.performed_by WHERE h.provider_contract_id=? ORDER BY h.created_at DESC,h.id DESC',[contractId]))}));

hrProviderContractRouter.post('/hr/providers/:providerId/contracts',requirePermission('hr.provider.contract.manage'),asyncHandler(async(r,res)=>{
 const providerId=id(r.params.providerId),b=r.body as Input,assignmentId=id(b.assignmentId),typeId=id(b.contractTypeId),start=date(b.startDate,'Date de début')!;
 const created=await hrTransaction(r,async c=>{
  const scope=await assertPermission(r,'hr.provider.contract.manage'),p=assignmentPredicate(r,scope);
  const[assignments]=await c.execute<RowDataPacket[]>(`SELECT paa.*,a.concession_id FROM provider_agency_assignments paa JOIN agencies a ON a.id=paa.agency_id WHERE paa.id=? AND paa.provider_profile_id=? AND ${p.sql} FOR UPDATE`,[assignmentId,providerId,...p.params]);
  const assignment=assignments[0];if(!assignment||assignment.assignment_status!=='ACTIVE')throw new HttpError(409,'Rattachement prestataire actif introuvable dans votre périmètre.');
  const[types]=await c.execute<RowDataPacket[]>("SELECT * FROM employee_contract_types WHERE id=? AND concession_id=? AND is_active=TRUE AND applicability IN ('PROVIDER','BOTH') FOR UPDATE",[typeId,assignment.concession_id]);
  const type=types[0];if(!type)throw new HttpError(409,'Modèle de contrat prestataire actif introuvable.');
  if(!type.provider_compensation_mode||type.provider_contractual_amount==null||!type.provider_service_subject)throw new HttpError(409,'Configurez les conditions du modèle prestataire avant une nouvelle attribution.');
  const duration=providerModelDuration(type),end=providerModelEnd(type,start),contractMode=mode(type.provider_compensation_mode);
  if(b.endDate&&date(b.endDate,'Date de fin')!==end)throw new HttpError(400,'Date de fin incohérente avec le modèle.');
  const amount=money(b.contractualAmount??type.provider_contractual_amount),subject=text(b.serviceSubject??type.provider_service_subject,'Objet de la prestation',true,190)!;
  const schedule=installments(b.installments??templateSchedule(type,start,end),start,end,amount,contractMode);
  if(b.requirements!=null)throw new HttpError(400,'Les exigences documentaires sont définies par le modèle de contrat.');
  const required=await modelRequirements(c,typeId);
  const[duplicate]=await c.execute<RowDataPacket[]>(`SELECT id FROM provider_contracts WHERE provider_assignment_id=? AND LOWER(service_subject)=LOWER(?) AND start_date=? AND COALESCE(contractual_end_date,'9999-12-31')=COALESCE(?,'9999-12-31') AND compensation_mode=? AND contractual_amount=? AND status<>'CANCELLED' FOR UPDATE`,[assignmentId,subject,start,end,contractMode,amount]);
  if(duplicate[0])throw new HttpError(409,'Un contrat manifestement identique existe déjà pour ce rattachement.');
  try{
   const[result]=await c.execute<ResultSetHeader>(`INSERT INTO provider_contracts(provider_profile_id,provider_assignment_id,agency_id,concession_id,contract_type_id,type_name_snapshot,type_description_snapshot,duration_kind_snapshot,duration_months_snapshot,duration_value_snapshot,duration_unit_snapshot,reference,service_subject,description,start_date,contractual_end_date,compensation_mode,periodicity,contractual_amount,currency,payment_terms,special_conditions,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'XAF',?,?,?,?)`,[
    providerId,assignmentId,assignment.agency_id,assignment.concession_id,typeId,type.name,type.description,type.duration_kind,duration.unit==='MONTH'?duration.value:null,duration.value,duration.unit,await nextHrReference(c,'PROVIDER_CONTRACT'),subject,type.description,start,end,contractMode,periodicity(type.provider_periodicity,contractMode),amount,type.provider_payment_terms,type.provider_special_conditions,r.user!.sub,r.user!.sub,
   ]);
   const contractId=String(result.insertId);
   await replaceDetails(c,r,contractId,schedule,required);
   await history(c,r,contractId,'created',null,'DRAFT',null,{providerId,assignmentId,modelId:typeId,serviceSubject:subject,compensationMode:contractMode,amount,currency:'XAF'});
   return contractId;
  }catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Référence contrat déjà utilisée dans cette concession.');throw error}
 });
 res.status(201).json({id:created});
}));

hrProviderContractRouter.patch('/hr/provider-contracts/:id',requirePermission('hr.provider.contract.manage'),asyncHandler(async(r,res)=>{
 const contractId=id(r.params.id),b=r.body as Input;
 await hrTransaction(r,async c=>{
  const current=await contract(r,'hr.provider.contract.manage',contractId,c,true);
  if(current.status!=='DRAFT')throw new HttpError(409,'Seul un contrat brouillon peut être modifié ; utilisez un avenant pour un engagement actif.');
  const typeId=b.contractTypeId==null||b.contractTypeId===''?current.contract_type_id==null?null:String(current.contract_type_id):id(b.contractTypeId),changingModel=String(current.contract_type_id??'')!==String(typeId??'');
  let type:RowDataPacket|undefined;
  if(changingModel){
   const[types]=await c.execute<RowDataPacket[]>("SELECT * FROM employee_contract_types WHERE id=? AND concession_id=? AND is_active=TRUE AND applicability IN ('PROVIDER','BOTH') FOR UPDATE",[typeId,current.concession_id]);
   type=types[0];
   if(!type||!type.provider_compensation_mode||type.provider_contractual_amount==null||!type.provider_service_subject)throw new HttpError(409,'Nouveau modèle prestataire actif et configuré introuvable.');
  }
  const start=date(b.startDate??current.start_date,'Date de début')!;
  const duration=type?providerModelDuration(type):{value:current.duration_value_snapshot==null?current.duration_months_snapshot==null?null:Number(current.duration_months_snapshot):Number(current.duration_value_snapshot),unit:current.duration_unit_snapshot??(current.duration_months_snapshot==null?null:'MONTH')};
  if(!type&&!duration.value&&current.duration_kind_snapshot!=='INDEFINITE'&&start!==String(current.start_date))throw new HttpError(409,'La durée du contrat historique est inconnue : conservez sa date de début ou attribuez un modèle.');
  const end=type?providerModelEnd(type,start):duration.value&&duration.unit?providerContractEndDate(start,duration.value,duration.unit):current.duration_kind_snapshot==='INDEFINITE'?null:current.contractual_end_date??null;
  if(b.endDate&&date(b.endDate,'Date de fin')!==end)throw new HttpError(400,'Date de fin incohérente avec les conditions historisées.');
  const contractMode=mode(type?.provider_compensation_mode??current.compensation_mode),amount=money(b.contractualAmount??(type?.provider_contractual_amount??current.contractual_amount));
  const subject=text(b.serviceSubject??(type?.provider_service_subject??current.service_subject),'Objet de la prestation',true,190)!;
  const[oldSchedule]=await c.execute<RowDataPacket[]>('SELECT installment_order,due_date,amount,description FROM provider_contract_installments WHERE provider_contract_id=? ORDER BY installment_order FOR UPDATE',[contractId]);
  const sourceSchedule=b.installments??(type?templateSchedule(type,start,end):oldSchedule.map(row=>({order:Number(row.installment_order),dueDate:String(row.due_date),amount:Number(row.amount),description:row.description})));
  const schedule=installments(sourceSchedule,start,end,amount,contractMode);
  if(b.requirements!=null)throw new HttpError(400,'Les exigences documentaires sont conservées depuis le modèle attribué.');
  const required=type?await modelRequirements(c,typeId!):undefined;
  await c.execute(`UPDATE provider_contracts SET contract_type_id=?,type_name_snapshot=?,type_description_snapshot=?,duration_kind_snapshot=?,duration_months_snapshot=?,duration_value_snapshot=?,duration_unit_snapshot=?,service_subject=?,description=?,start_date=?,contractual_end_date=?,compensation_mode=?,periodicity=?,contractual_amount=?,payment_terms=?,special_conditions=?,updated_by=? WHERE id=?`,[
   typeId,type?type.name:current.type_name_snapshot,type?type.description:current.type_description_snapshot,type?type.duration_kind:current.duration_kind_snapshot,duration.unit==='MONTH'?duration.value:null,duration.value,duration.unit,subject,type?type.description:current.description,start,end,contractMode,type?periodicity(type.provider_periodicity,contractMode):current.periodicity,amount,type?type.provider_payment_terms:current.payment_terms,type?type.provider_special_conditions:current.special_conditions,r.user!.sub,contractId,
  ]);
  await replaceDetails(c,r,contractId,schedule,required);
  await history(c,r,contractId,'draft.updated','DRAFT','DRAFT',null,{modelId:typeId,serviceSubject:subject,amount});
 });
 res.json({success:true});
}));

async function transition(r:Request,contractId:string,target:'ACTIVE'|'SUSPENDED'|'ENDED'|'CANCELLED',why:string|null){await hrTransaction(r,async c=>{const current=await contract(r,'hr.provider.contract.manage',contractId,c,true),from=String(current.status);const allowed:Record<typeof target,string[]>={ACTIVE:['DRAFT','SUSPENDED'],SUSPENDED:['ACTIVE'],ENDED:['ACTIVE','SUSPENDED'],CANCELLED:['DRAFT']};if(!allowed[target].includes(from))throw new HttpError(409,`Transition ${from} → ${target} interdite.`);if(target==='ACTIVE'){if(current.provider_status!=='ACTIVE')throw new HttpError(409,'Le prestataire globalement suspendu ne peut pas activer de contrat.');if(current.assignment_status!=='ACTIVE')throw new HttpError(409,'Le rattachement agence doit être actif.');if(current.contractual_end_date&&String(current.contractual_end_date)<new Date().toISOString().slice(0,10))throw new HttpError(409,'Un contrat expiré ne peut pas être activé.');if(current.compensation_mode==='INSTALLMENTS'){const[sum]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) count,SUM(amount) total FROM provider_contract_installments WHERE provider_contract_id=? FOR UPDATE',[contractId]);if(!Number(sum[0]?.count)||Math.round(Number(sum[0]?.total)*100)!==Math.round(Number(current.contractual_amount)*100))throw new HttpError(409,'Échéancier incomplet ou incohérent.')}const[missing]=await c.execute<RowDataPacket[]>(`SELECT r.id FROM provider_contract_document_requirements r WHERE r.provider_contract_id=? AND r.is_required=TRUE AND r.required_stage='ACTIVATION' AND NOT EXISTS(SELECT 1 FROM documents d WHERE d.entity_type='provider_contract' AND d.entity_id=? AND d.document_type_id=r.document_type_id AND d.is_archived=FALSE) LIMIT 1 FOR UPDATE`,[contractId,contractId]);if(missing[0])throw new HttpError(409,'Un document obligatoire à l’activation est manquant.')}if(target==='ACTIVE')await c.execute("UPDATE provider_contracts SET status='ACTIVE',activated_at=COALESCE(activated_at,NOW()),activated_by=COALESCE(activated_by,?),suspended_at=NULL,suspended_by=NULL,suspension_reason=NULL,updated_by=? WHERE id=?",[r.user!.sub,r.user!.sub,contractId]);if(target==='SUSPENDED')await c.execute("UPDATE provider_contracts SET status='SUSPENDED',suspended_at=NOW(),suspended_by=?,suspension_reason=?,updated_by=? WHERE id=?",[r.user!.sub,why,r.user!.sub,contractId]);if(target==='ENDED')await c.execute("UPDATE provider_contracts SET status='ENDED',effective_end_date=COALESCE(contractual_end_date,CURRENT_DATE),ended_at=NOW(),ended_by=?,end_reason=?,suspended_at=NULL,suspended_by=NULL,suspension_reason=NULL,updated_by=? WHERE id=?",[r.user!.sub,why,r.user!.sub,contractId]);if(target==='CANCELLED')await c.execute("UPDATE provider_contracts SET status='CANCELLED',cancelled_at=NOW(),cancelled_by=?,cancellation_reason=?,updated_by=? WHERE id=?",[r.user!.sub,why,r.user!.sub,contractId]);await history(c,r,contractId,target.toLowerCase(),from,target,why)})}
for(const [path,target] of [['activate','ACTIVE'],['reactivate','ACTIVE'],['suspend','SUSPENDED'],['end','ENDED'],['cancel','CANCELLED']] as const)hrProviderContractRouter.post(`/hr/provider-contracts/:id/${path}`,requirePermission('hr.provider.contract.manage'),asyncHandler(async(r,res)=>{const why=target==='ACTIVE'?null:reason(r.body?.reason);await transition(r,id(r.params.id),target,why);res.json({success:true})}));
