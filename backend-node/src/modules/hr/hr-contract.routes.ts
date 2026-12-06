import {Router,type Request} from 'express';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {query as rawQuery} from '../../config/database.js';
import {asyncHandler} from '../../middleware/error-handler.js';
import {requireAgencyPermission as requirePermission} from '../rbac/agency-authorization.js';
import {emitToAgenciesAndGlobals,emitToAgencyAndGlobals} from '../../realtime/socket.js';
import {HttpError} from '../../shared/http-error.js';
import {stableCodeBase} from '../../shared/stable-code.js';
import {nextHrReference} from './hr-reference-sequence.js';
import {contractualEndDate} from './hr-contract-date.js';
import {parseProviderModel} from './hr-provider-contract-model.js';
import {parseProviderRequirements,compatibleProviderDocumentType,providerDocumentPredicate,type ProviderRequirement} from './hr-provider-contract-documents.js';
import {assertPermission,can,rbac,type PermissionScope} from '../rbac/rbac.service.js';
import{writeAudit}from'../activity/audit-writer.js';

import {withCurrentAgencyAuthorization} from '../rbac/agency-authorization.js';
export const hrContractRouter=Router();
const hrTransaction=<T>(request:Request,work:(connection:PoolConnection)=>Promise<T>)=>withCurrentAgencyAuthorization(request,(connection)=>work(connection));
const query=<T extends RowDataPacket[]>(sql:string,values?:unknown[])=>rawQuery<T>(sql,values as any);
type Input=Record<string,any>;
const id=(v:unknown)=>{const x=String(v??'');if(!/^[1-9]\d*$/.test(x))throw new HttpError(400,'Identifiant invalide.');return x};
const optionalId=(v:unknown)=>v==null||v===''?null:id(v);
const text=(v:unknown,label:string,required=false,max=190)=>{const x=typeof v==='string'?v.trim():'';if(required&&!x)throw new HttpError(400,`${label} obligatoire.`);if(x.length>max)throw new HttpError(400,`${label} trop long.`);return x||null};
const date=(v:unknown,label:string)=>{const x=String(v??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(x)||Number.isNaN(Date.parse(`${x}T00:00:00Z`))||new Date(`${x}T00:00:00Z`).toISOString().slice(0,10)!==x)throw new HttpError(400,`${label} invalide.`);return x};
const optionalDate=(v:unknown,label:string)=>v==null||v===''?null:date(v,label);
const code=(v:unknown)=>{const x=String(v??'').trim().toUpperCase().replace(/[\s-]+/g,'_');if(!/^[A-Z0-9_]{1,50}$/.test(x))throw new HttpError(400,'Code type invalide.');return x};
const reference=(v:unknown)=>{const x=String(v??'').trim().toUpperCase().replace(/\s+/g,' ');if(!/^[A-Z0-9][A-Z0-9 ./_-]{0,99}$/.test(x))throw new HttpError(400,'Référence contrat invalide.');return x};
const duration=(b:Input)=>{const kind=String(b.durationKind??'');if(!['FIXED_TERM','INDEFINITE'].includes(kind))throw new HttpError(400,'Nature de durée invalide.');if(kind==='INDEFINITE')return{kind,months:null};const months=Number(b.standardDurationMonths);if(!Number.isInteger(months)||months<1||months>600)throw new HttpError(400,'Durée standard déterminée invalide.');return{kind,months}};
const contractEnd=(t:RowDataPacket,start:string,end:string|null)=>{const calculated=t.duration_kind==='INDEFINITE'?null:contractualEndDate(start,Number(t.standard_duration_months));if(end&&end!==calculated)throw new HttpError(400,'La date de fin doit correspondre à la durée du modèle.');return calculated};
const applicability=(v:unknown)=>{const x=String(v??'EMPLOYEE');if(!['EMPLOYEE','PROVIDER','BOTH'].includes(x))throw new HttpError(400,'Applicabilité du contrat invalide.');return x};
const modelInput=(b:Input)=>{
 const category=applicability(b.applicability);
 if(category==='BOTH')throw new HttpError(400,'Choisissez une catégorie de personnel : salarié ou prestataire.');
 const kind=String(b.durationKind??'');
 if(kind!=='FIXED_TERM'&&kind!=='INDEFINITE')throw new HttpError(400,'Nature de durée invalide.');
 const provider=category==='PROVIDER'?parseProviderModel(b,kind):null;
 const months=category==='EMPLOYEE'?duration(b).months:null;
 const required=category==='PROVIDER'?parseProviderRequirements(b.providerRequirements):[];
 return{category,kind,months,provider,required};
};
async function replaceModelRequirements(c:PoolConnection,typeId:string,required:ProviderRequirement[],previous=new Set<string>()){
 const resolved=[];
 for(const item of required){const key=`${item.documentTypeId}:${item.stage}`,doc=await compatibleProviderDocumentType(c,item.documentTypeId,previous.has(key));resolved.push({...item,name:doc.name})}
 await c.execute('DELETE FROM provider_contract_type_document_requirements WHERE contract_type_id=?',[typeId]);
 for(const item of resolved)await c.execute('INSERT INTO provider_contract_type_document_requirements(contract_type_id,document_type_id,required_stage,is_required) VALUES(?,?,?,?)',[typeId,item.documentTypeId,item.stage,item.required]);
}
const mapType=(x:RowDataPacket)=>({...x,id:String(x.id),concession_id:String(x.concession_id),is_active:Number(x.is_active)===1,is_used:Number(x.is_used)===1,provider_contractual_amount:x.provider_contractual_amount==null?null:Number(x.provider_contractual_amount),provider_installments_template:typeof x.provider_installments_template==='string'?JSON.parse(x.provider_installments_template):x.provider_installments_template});
const predicate=(r:Request,scope:PermissionScope|null,alias='ep')=>scope==='AGENCY'?{sql:`${alias}.agency_id=?`,params:[r.user!.agencyId]}:scope==='OWN'?{sql:`${alias}.user_id=?`,params:[r.user!.sub]}:(()=>{throw new HttpError(403,'Périmètre employé invalide.')})();
async function audit(c:PoolConnection,r:Request,type:string,entityId:string,action:string,value:unknown){await writeAudit(c,r,{module:'hr',entityType:type,entityId,action,newValues:value})}
function event(employeeId:string,agencyId:string|null,action:string){const payload={employeeId,agencyId,action};if(agencyId)emitToAgencyAndGlobals(agencyId,'hr:contract-updated',payload);else emitToAgenciesAndGlobals([],'hr:contract-updated',payload)}
async function actorConcession(r:Request){const[x]=await query<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=?',[r.user!.agencyId]);if(!x)throw new HttpError(403,'Agence de rattachement invalide.');return String(x.concession_id)}
async function typeConcession(r:Request,requested?:unknown){const scope=await assertPermission(r,'hr.contract.type.manage');if(scope!=='AGENCY')throw new HttpError(403,'Le scope AGENCY est requis.');const concessionId=await actorConcession(r);if(requested!=null&&requested!==''&&id(requested)!==concessionId)throw new HttpError(403,'Concession hors périmètre de l’agence active.');return concessionId}
async function lockEmployee(c:PoolConnection,r:Request,permission:string,employeeId:string){const scope=await assertPermission(r,permission),p=predicate(r,scope);const[rows]=await c.execute<RowDataPacket[]>(`SELECT ep.* FROM employee_profiles ep WHERE ep.id=? AND ${p.sql} FOR UPDATE`,[employeeId,...p.params]);if(!rows[0])throw new HttpError(404,'Employé introuvable dans votre périmètre.');return rows[0]}
const contractSelect=`SELECT ec.*,ep.agency_id,ep.user_id,ep.first_name,ep.last_name,ep.employee_number,ct.code current_type_code,ct.name current_type_name,ct.is_active type_is_active,CASE WHEN ec.status='ACTIVE' AND ec.start_date>CURDATE() THEN 'SCHEDULED' WHEN ec.status='ACTIVE' AND COALESCE(ec.effective_end_date,ec.contractual_end_date) IS NOT NULL AND COALESCE(ec.effective_end_date,ec.contractual_end_date)<CURDATE() THEN 'EXPIRED' ELSE ec.status END effective_status FROM employee_contracts ec JOIN employee_profiles ep ON ep.id=ec.employee_profile_id JOIN employee_contract_types ct ON ct.id=ec.contract_type_id`;
const json=(x:RowDataPacket)=>({...x,id:String(x.id),employee_profile_id:String(x.employee_profile_id),concession_id:String(x.concession_id),contract_type_id:String(x.contract_type_id),previous_contract_id:x.previous_contract_id==null?null:String(x.previous_contract_id),agency_id:x.agency_id==null?null:String(x.agency_id),user_id:x.user_id==null?null:String(x.user_id),type_is_active:Boolean(x.type_is_active)});
async function getContract(r:Request,permission:string,contractId:string,c?:PoolConnection,lock=false){const scope=await assertPermission(r,permission),p=predicate(r,scope),sql=`${contractSelect} WHERE ec.id=? AND ${p.sql}${lock?' FOR UPDATE':''}`;const rows=c?(await c.execute<RowDataPacket[]>(sql,[contractId,...p.params]))[0]:await query<RowDataPacket[]>(sql,[contractId,...p.params]);if(!rows[0])throw new HttpError(404,'Contrat introuvable dans votre périmètre.');return rows[0]}
async function assertNoOverlap(c:PoolConnection,employeeId:string,start:string,end:string|null,exclude?:string){const[rows]=await c.execute<RowDataPacket[]>(`SELECT id FROM employee_contracts WHERE employee_profile_id=? AND status='ACTIVE' AND id<>COALESCE(?,0) AND start_date<=COALESCE(?, '9999-12-31') AND COALESCE(effective_end_date,contractual_end_date,'9999-12-31')>=? FOR UPDATE`,[employeeId,exclude??null,end,start]);if(rows[0])throw new HttpError(409,'La période chevauche un autre contrat applicable.')}

hrContractRouter.get('/hr/contract-types',asyncHandler(async(r,res)=>{
 const context=await rbac(r),permission=can(context,'hr.contract.type.manage')?'hr.contract.type.manage':can(context,'hr.contract.manage')?'hr.contract.manage':can(context,'hr.provider.contract.manage')?'hr.provider.contract.manage':can(context,'hr.provider.contract.view')?'hr.provider.contract.view':'hr.contract.view';
 if(await assertPermission(r,permission)==='OWN')throw new HttpError(403,'Le scope OWN ne couvre pas ce catalogue collectif.');
 const concessionId=await actorConcession(r);
 if(r.query.concessionId&&id(r.query.concessionId)!==concessionId)throw new HttpError(403,'Concession hors périmètre.');
 const filters=['ct.concession_id=?'],params:unknown[]=[concessionId];
 if(r.query.active==='true')filters.push('ct.is_active=TRUE');
 if(r.query.active==='false')filters.push('ct.is_active=FALSE');
 const search=text(r.query.search,'Recherche',false,120);
 if(search){filters.push('(LOCATE(?,ct.name)>0 OR LOCATE(?,ct.code)>0)');params.push(search,search);}
 if(r.query.for){const target=String(r.query.for);if(target!=='EMPLOYEE'&&target!=='PROVIDER')throw new HttpError(400,'Destination invalide.');filters.push("(ct.applicability=? OR ct.applicability='BOTH')");params.push(target);}
 if(r.query.durationKind){
  if(r.query.durationKind!=='FIXED_TERM'&&r.query.durationKind!=='INDEFINITE')throw new HttpError(400,'Nature de durée invalide.');
  filters.push('ct.duration_kind=?');params.push(r.query.durationKind);
 }
 const where=filters.join(' AND ');
 const select=`SELECT ct.*,c.name concession_name,(EXISTS(SELECT 1 FROM employee_contracts ec WHERE ec.contract_type_id=ct.id) OR EXISTS(SELECT 1 FROM provider_contracts pc WHERE pc.contract_type_id=ct.id)) is_used FROM employee_contract_types ct JOIN concessions c ON c.id=ct.concession_id WHERE ${where} ORDER BY ct.name,ct.id`;
 if(r.query.page===undefined&&r.query.pageSize===undefined){res.json((await query<RowDataPacket[]>(select,params)).map(mapType));return;}
 const requestedPage=Number(r.query.page??1),pageSize=Number(r.query.pageSize??10);
 if(!Number.isSafeInteger(requestedPage)||requestedPage<1||![10,20,50,100].includes(pageSize))throw new HttpError(400,'Pagination invalide.');
 const [count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total FROM employee_contract_types ct WHERE ${where}`,params);
 const total=Number(count?.total??0),totalPages=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(requestedPage,totalPages);
 const rows=await query<RowDataPacket[]>(`${select} LIMIT ? OFFSET ?`,[...params,pageSize,(page-1)*pageSize]);
 res.json({items:rows.map(mapType),total,page,pageSize,totalPages});
}));
hrContractRouter.get('/hr/contract-types/provider-document-types',requirePermission('hr.contract.type.manage'),asyncHandler(async(r,res)=>{
 if(await assertPermission(r,'hr.contract.type.manage')!=='AGENCY')throw new HttpError(403,'Le scope AGENCY est requis.');
 const rows=await query<RowDataPacket[]>(`SELECT t.id,t.name,c.code category_code FROM document_types t JOIN document_categories c ON c.id=t.category_id WHERE ${providerDocumentPredicate} ORDER BY c.display_order,t.display_order,t.name`);
 res.json(rows.map(item=>({id:String(item.id),name:item.name,categoryCode:item.category_code})));
}));
hrContractRouter.get('/hr/contract-types/:id',asyncHandler(async(r,res)=>{
 const context=await rbac(r),permission=can(context,'hr.contract.type.manage')?'hr.contract.type.manage':can(context,'hr.provider.contract.manage')?'hr.provider.contract.manage':can(context,'hr.provider.contract.view')?'hr.provider.contract.view':'hr.contract.view';
 if(await assertPermission(r,permission)!=='AGENCY')throw new HttpError(403,'Le scope AGENCY est requis.');
 const concessionId=await actorConcession(r),typeId=id(r.params.id);
 const[rows,required]=await Promise.all([
  query<RowDataPacket[]>('SELECT ct.*,c.name concession_name,(EXISTS(SELECT 1 FROM employee_contracts ec WHERE ec.contract_type_id=ct.id) OR EXISTS(SELECT 1 FROM provider_contracts pc WHERE pc.contract_type_id=ct.id)) is_used FROM employee_contract_types ct JOIN concessions c ON c.id=ct.concession_id WHERE ct.id=? AND ct.concession_id=?',[typeId,concessionId]),
  query<RowDataPacket[]>('SELECT r.document_type_id,r.required_stage,r.is_required,t.name document_type_name,t.is_active,c.code category_code,c.is_active category_is_active FROM provider_contract_type_document_requirements r JOIN document_types t ON t.id=r.document_type_id JOIN document_categories c ON c.id=t.category_id WHERE r.contract_type_id=? ORDER BY r.required_stage,t.name',[typeId]),
 ]);
 if(!rows[0])throw new HttpError(404,'Modèle contractuel introuvable.');
 res.json({...mapType(rows[0]),provider_requirements:required.map(item=>({documentTypeId:String(item.document_type_id),stage:item.required_stage,required:Boolean(item.is_required),documentTypeName:item.document_type_name,isActive:Boolean(item.is_active)&&Boolean(item.category_is_active),categoryCode:item.category_code}))});
}));
hrContractRouter.post('/hr/contract-types',requirePermission('hr.contract.type.manage'),asyncHandler(async(r,res)=>{
 const b=r.body as Input,concessionId=await typeConcession(r,b.concessionId),name=text(b.name,'Intitulé',true,120)!,typeCode=stableCodeBase(name,50),model=modelInput(b),provider=model.provider;
 const typeId=await hrTransaction(r,async c=>{
  const[concessions]=await c.execute<RowDataPacket[]>('SELECT id FROM concessions WHERE id=? AND is_active=TRUE FOR UPDATE',[concessionId]);
  if(!concessions[0])throw new HttpError(400,'Concession inexistante ou inactive.');
  try{
   const[result]=await c.execute<ResultSetHeader>(`INSERT INTO employee_contract_types(concession_id,code,name,description,applicability,duration_kind,standard_duration_months,provider_service_subject,provider_duration_value,provider_duration_unit,provider_compensation_mode,provider_periodicity,provider_contractual_amount,provider_payment_terms,provider_special_conditions,provider_installments_template,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,[
    concessionId,typeCode,name,text(b.description,'Description',false,500),model.category,model.kind,model.months,
    provider?.subject??null,provider?.durationValue??null,provider?.durationUnit??null,provider?.compensationMode??null,provider?.periodicity??null,provider?.amount??null,provider?.paymentTerms??null,provider?.specialConditions??null,provider?.installments.length?JSON.stringify(provider.installments):null,r.user!.sub,r.user!.sub,
   ]);
   const createdId=String(result.insertId);
   await replaceModelRequirements(c,createdId,model.required);
   await audit(c,r,'employee_contract_type',createdId,'contract.type.created',{concessionId,code:typeCode,name,category:model.category,durationKind:model.kind});
   return createdId;
  }catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Ce code ou cet intitulé existe déjà dans la concession.');throw error}
 });
 res.status(201).json({id:typeId});
}));
hrContractRouter.patch('/hr/contract-types/:id',requirePermission('hr.contract.type.manage'),asyncHandler(async(r,res)=>{
 const typeId=id(r.params.id),b=r.body as Input,scope=await assertPermission(r,'hr.contract.type.manage');
 if(scope!=='AGENCY')throw new HttpError(403,'Le scope AGENCY est requis.');
 if(typeof b.isActive!=='boolean')throw new HttpError(400,'Statut du modèle invalide.');
 const concessionId=await actorConcession(r),statusOnly=Object.keys(b).every(key=>key==='isActive');
 await hrTransaction(r,async c=>{
  const[rows]=await c.execute<RowDataPacket[]>('SELECT ct.*,(EXISTS(SELECT 1 FROM employee_contracts ec WHERE ec.contract_type_id=ct.id) OR EXISTS(SELECT 1 FROM provider_contracts pc WHERE pc.contract_type_id=ct.id)) is_used FROM employee_contract_types ct WHERE ct.id=? AND ct.concession_id=? FOR UPDATE',[typeId,concessionId]);
  const current=rows[0];if(!current)throw new HttpError(404,'Modèle contractuel introuvable.');
  if(b.code!=null&&code(b.code)!==String(current.code))throw new HttpError(409,'Le code du modèle est immuable.');
  if(statusOnly){
   await c.execute('UPDATE employee_contract_types SET is_active=?,updated_by=? WHERE id=?',[b.isActive,r.user!.sub,typeId]);
  }else{
   const model=modelInput({...b,applicability:b.applicability??current.applicability}),provider=model.provider,name=text(b.name,'Intitulé',true,120)!;
   if(Number(current.is_used)&&model.category!==current.applicability)throw new HttpError(409,'La catégorie d’un modèle déjà attribué ne peut pas être modifiée.');
   const[oldRequirements]=await c.execute<RowDataPacket[]>('SELECT document_type_id,required_stage FROM provider_contract_type_document_requirements WHERE contract_type_id=? FOR UPDATE',[typeId]);
   const previous=new Set(oldRequirements.map(item=>`${item.document_type_id}:${item.required_stage}`));
   try{
    await c.execute(`UPDATE employee_contract_types SET name=?,description=?,applicability=?,duration_kind=?,standard_duration_months=?,provider_service_subject=?,provider_duration_value=?,provider_duration_unit=?,provider_compensation_mode=?,provider_periodicity=?,provider_contractual_amount=?,provider_payment_terms=?,provider_special_conditions=?,provider_installments_template=?,is_active=?,updated_by=? WHERE id=?`,[
     name,text(b.description,'Description',false,500),model.category,model.kind,model.months,
     provider?.subject??null,provider?.durationValue??null,provider?.durationUnit??null,provider?.compensationMode??null,provider?.periodicity??null,provider?.amount??null,provider?.paymentTerms??null,provider?.specialConditions??null,provider?.installments.length?JSON.stringify(provider.installments):null,b.isActive,r.user!.sub,typeId,
    ]);
    await replaceModelRequirements(c,typeId,model.required,previous);
   }catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Cet intitulé existe déjà dans la concession.');throw error}
  }
  await audit(c,r,'employee_contract_type',typeId,b.isActive?'contract.type.updated':'contract.type.deactivated',{category:current.applicability,isActive:b.isActive});
 });
 res.json({success:true});
}));

hrContractRouter.get('/hr/employees/:employeeId/contracts',requirePermission('hr.contract.view'),asyncHandler(async(r,res)=>{const employeeId=id(r.params.employeeId),scope=await assertPermission(r,'hr.contract.view'),p=predicate(r,scope);const rows=await query<RowDataPacket[]>(`${contractSelect} WHERE ec.employee_profile_id=? AND ${p.sql} ORDER BY ec.start_date DESC,ec.id DESC`,[employeeId,...p.params]);if(!rows.length){const[e]=await query<RowDataPacket[]>(`SELECT ep.id FROM employee_profiles ep WHERE ep.id=? AND ${p.sql}`,[employeeId,...p.params]);if(!e)throw new HttpError(404,'Employé introuvable dans votre périmètre.')}res.json(rows.map(json))}));
hrContractRouter.get('/hr/contracts/:id',requirePermission('hr.contract.view'),asyncHandler(async(r,res)=>res.json(json(await getContract(r,'hr.contract.view',id(r.params.id))))));
hrContractRouter.post('/hr/employees/:employeeId/contracts',requirePermission('hr.contract.manage'),asyncHandler(async(r,res)=>{const employeeId=id(r.params.employeeId),b=r.body as Input,typeId=id(b.contractTypeId),start=date(b.startDate,'Date de début'),end=optionalDate(b.endDate,'Date de fin');const result=await hrTransaction(r,async c=>{const employee=await lockEmployee(c,r,'hr.contract.manage',employeeId);const[types]=await c.execute<RowDataPacket[]>("SELECT * FROM employee_contract_types WHERE id=? AND concession_id=? AND is_active=TRUE AND applicability IN ('EMPLOYEE','BOTH') FOR UPDATE",[typeId,employee.concession_id]),type=types[0];if(!type)throw new HttpError(409,'Type de contrat actif introuvable dans la concession de l’employé.');const calculatedEnd=contractEnd(type,start,end);try{const[created]=await c.execute<ResultSetHeader>('INSERT INTO employee_contracts(employee_profile_id,concession_id,contract_type_id,type_code_snapshot,type_name_snapshot,type_description_snapshot,duration_kind_snapshot,duration_months_snapshot,reference,start_date,contractual_end_date,status,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,\'DRAFT\',?,?)',[employeeId,employee.concession_id,typeId,type.code,type.name,type.description,type.duration_kind,type.standard_duration_months,await nextHrReference(c,'CONTRACT'),start,calculatedEnd,r.user!.sub,r.user!.sub]);await audit(c,r,'employee_contract',String(created.insertId),'contract.created',{employeeId,typeId,startDate:start,endDate:end});return{id:String(created.insertId),agencyId:employee.agency_id==null?null:String(employee.agency_id)}}catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Référence contrat déjà utilisée dans cette concession.');throw error}});event(employeeId,result.agencyId,'created');res.status(201).json({id:result.id})}));
hrContractRouter.patch('/hr/contracts/:id',requirePermission('hr.contract.manage'),asyncHandler(async(r,res)=>{const contractId=id(r.params.id),b=r.body as Input;const agencyId=await hrTransaction(r,async c=>{const current=await getContract(r,'hr.contract.manage',contractId,c,true);await lockEmployee(c,r,'hr.contract.manage',String(current.employee_profile_id));if(current.status!=='DRAFT')throw new HttpError(409,'Seul un brouillon peut être modifié.');const typeId=Object.hasOwn(b,'contractTypeId')?id(b.contractTypeId):String(current.contract_type_id),start=Object.hasOwn(b,'startDate')?date(b.startDate,'Date de début'):String(current.start_date),end=Object.hasOwn(b,'endDate')?optionalDate(b.endDate,'Date de fin'):null;if(end&&end<start)throw new HttpError(400,'La date de fin doit suivre la date de début.');const[types]=await c.execute<RowDataPacket[]>("SELECT * FROM employee_contract_types WHERE id=? AND concession_id=? AND is_active=TRUE AND applicability IN ('EMPLOYEE','BOTH') FOR UPDATE",[typeId,current.concession_id]),type=types[0];if(!type)throw new HttpError(409,'Type de contrat actif introuvable.');const calculatedEnd=contractEnd(type,start,end);try{await c.execute('UPDATE employee_contracts SET contract_type_id=?,type_code_snapshot=?,type_name_snapshot=?,type_description_snapshot=?,duration_kind_snapshot=?,duration_months_snapshot=?,reference=?,start_date=?,contractual_end_date=?,updated_by=? WHERE id=?',[typeId,type.code,type.name,type.description,type.duration_kind,type.standard_duration_months,current.reference,start,calculatedEnd,r.user!.sub,contractId])}catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Référence contrat déjà utilisée.');throw error}await audit(c,r,'employee_contract',contractId,'contract.draft.updated',{typeId,startDate:start,endDate:end});return current.agency_id==null?null:String(current.agency_id)});event(String((await getContract(r,'hr.contract.manage',contractId)).employee_profile_id),agencyId,'updated');res.json({success:true})}));
hrContractRouter.post('/hr/contracts/:id/activate',requirePermission('hr.contract.manage'),asyncHandler(async(r,res)=>{const contractId=id(r.params.id);const out=await hrTransaction(r,async c=>{const current=await getContract(r,'hr.contract.manage',contractId,c,true),employee=await lockEmployee(c,r,'hr.contract.manage',String(current.employee_profile_id));if(current.status!=='DRAFT')throw new HttpError(409,'Seul un brouillon peut être activé.');if(employee.employment_status!=='active')throw new HttpError(409,'Un contrat ne peut être activé que pour un employé actif.');await assertNoOverlap(c,String(current.employee_profile_id),String(current.start_date),current.contractual_end_date==null?null:String(current.contractual_end_date),contractId);await c.execute("UPDATE employee_contracts SET status='ACTIVE',activated_at=NOW(),updated_by=? WHERE id=?",[r.user!.sub,contractId]);await audit(c,r,'employee_contract',contractId,'contract.activated',{employeeId:String(current.employee_profile_id)});return{employeeId:String(current.employee_profile_id),agencyId:current.agency_id==null?null:String(current.agency_id)}});event(out.employeeId,out.agencyId,'activated');res.json({success:true})}));
hrContractRouter.post('/hr/contracts/:id/end',requirePermission('hr.contract.manage'),asyncHandler(async(r,res)=>{const contractId=id(r.params.id),endDate=date(r.body.effectiveEndDate,'Date de fin effective'),reason=text(r.body.reason,'Motif',true,1000)!;const out=await hrTransaction(r,async c=>{const current=await getContract(r,'hr.contract.manage',contractId,c,true);await lockEmployee(c,r,'hr.contract.manage',String(current.employee_profile_id));if(current.status!=='ACTIVE')throw new HttpError(409,'Seul un contrat actif peut être terminé.');if(endDate<String(current.start_date)||current.contractual_end_date&&endDate>String(current.contractual_end_date))throw new HttpError(400,'Date de fin effective hors période contractuelle.');await c.execute("UPDATE employee_contracts SET status='ENDED',effective_end_date=?,end_reason=?,ended_at=NOW(),updated_by=? WHERE id=?",[endDate,reason,r.user!.sub,contractId]);await audit(c,r,'employee_contract',contractId,'contract.ended',{effectiveEndDate:endDate,reason});return{employeeId:String(current.employee_profile_id),agencyId:current.agency_id==null?null:String(current.agency_id)}});event(out.employeeId,out.agencyId,'ended');res.json({success:true})}));
hrContractRouter.post('/hr/contracts/:id/cancel',requirePermission('hr.contract.manage'),asyncHandler(async(r,res)=>{const contractId=id(r.params.id),reason=text(r.body.reason,'Motif',true,1000)!;const out=await hrTransaction(r,async c=>{const current=await getContract(r,'hr.contract.manage',contractId,c,true);await lockEmployee(c,r,'hr.contract.manage',String(current.employee_profile_id));if(current.status!=='DRAFT')throw new HttpError(409,'Seul un brouillon peut être annulé.');await c.execute("UPDATE employee_contracts SET status='CANCELLED',cancellation_reason=?,cancelled_at=NOW(),updated_by=? WHERE id=?",[reason,r.user!.sub,contractId]);await audit(c,r,'employee_contract',contractId,'contract.cancelled',{reason});return{employeeId:String(current.employee_profile_id),agencyId:current.agency_id==null?null:String(current.agency_id)}});event(out.employeeId,out.agencyId,'cancelled');res.json({success:true})}));
hrContractRouter.post('/hr/contracts/:id/renew',requirePermission('hr.contract.manage'),asyncHandler(async(r,res)=>{const previousId=id(r.params.id),b=r.body as Input,start=date(b.startDate,'Date de début'),end=optionalDate(b.endDate,'Date de fin');if(end&&end<start)throw new HttpError(400,'La date de fin doit suivre la date de début.');const out=await hrTransaction(r,async c=>{const previous=await getContract(r,'hr.contract.manage',previousId,c,true);await lockEmployee(c,r,'hr.contract.manage',String(previous.employee_profile_id));if(!['ACTIVE','ENDED'].includes(String(previous.status)))throw new HttpError(409,'Ce contrat ne peut pas être renouvelé.');const typeId=optionalId(b.contractTypeId)??String(previous.contract_type_id),[types]=await c.execute<RowDataPacket[]>("SELECT * FROM employee_contract_types WHERE id=? AND concession_id=? AND is_active=TRUE AND applicability IN ('EMPLOYEE','BOTH') FOR UPDATE",[typeId,previous.concession_id]),type=types[0];if(!type)throw new HttpError(409,'Type de contrat actif introuvable.');const calculatedEnd=contractEnd(type,start,end);try{const[result]=await c.execute<ResultSetHeader>("INSERT INTO employee_contracts(employee_profile_id,concession_id,contract_type_id,type_code_snapshot,type_name_snapshot,type_description_snapshot,duration_kind_snapshot,duration_months_snapshot,reference,start_date,contractual_end_date,status,previous_contract_id,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?, 'DRAFT',?,?,?)",[previous.employee_profile_id,previous.concession_id,typeId,type.code,type.name,type.description,type.duration_kind,type.standard_duration_months,await nextHrReference(c,'CONTRACT'),start,calculatedEnd,previousId,r.user!.sub,r.user!.sub]);await audit(c,r,'employee_contract',String(result.insertId),'contract.renewed',{previousContractId:previousId});return{id:String(result.insertId),employeeId:String(previous.employee_profile_id),agencyId:previous.agency_id==null?null:String(previous.agency_id)}}catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Ce contrat a déjà été renouvelé ou la référence existe déjà.');throw error}});event(out.employeeId,out.agencyId,'renewed');res.status(201).json({id:out.id})}));
