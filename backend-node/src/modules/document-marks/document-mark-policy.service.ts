import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {query} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {resolveAgencyActorAuthority} from '../rbac/agency-rbac.service.js';
import {visibleImageBounds} from '../documents/document-layout.js';
import {readDocumentFile} from '../documents/document-storage.js';

export type ResolvedDocumentMarks={policyId:string;documentType:string;signerUserId:string|null;signatureVersionId:string|null;signatureIdentity:string|null;signatureFunction:string|null;signatureHash:string|null;signatureBuffer:Buffer|null;stampId:string|null;stampVersionId:string|null;stampIdentity:string|null;stampHash:string|null;stampBuffer:Buffer|null};
async function rows(c:PoolConnection|undefined,sql:string,p:any[]){return c?(await c.execute<RowDataPacket[]>(sql,p))[0]:query<RowDataPacket[]>(sql,p)}

async function stampRefusal(c:PoolConnection|undefined,stampId:string,agencyId:string,documentType:string,actorId:string,roleIds:string[]):Promise<HttpError>{
 const [stamp]=await rows(c,`SELECT st.id,st.is_active,st.revoked_at,st.department_id,st.agency_id,st.concession_id,
   category.is_active category_active,category.id category_id,agency.concession_id agency_concession,
   actor.department_id actor_department,
   EXISTS(SELECT 1 FROM service_stamp_agencies sa WHERE sa.stamp_id=st.id AND sa.agency_id=?) agency_allowed,
   EXISTS(SELECT 1 FROM service_stamp_document_types dt WHERE dt.stamp_id=st.id AND dt.document_type=?) document_allowed,
   EXISTS(SELECT 1 FROM service_stamp_versions v WHERE v.stamp_id=st.id AND v.is_active=TRUE AND v.revoked_at IS NULL) version_available,
   EXISTS(SELECT 1 FROM service_stamp_role_authorizations auth WHERE auth.stamp_id=st.id) role_restricted
   FROM service_stamps st LEFT JOIN service_stamp_categories category ON category.id=st.category_id
   LEFT JOIN agencies agency ON agency.id=? AND agency.is_active=TRUE
   LEFT JOIN users actor ON actor.id=? AND actor.is_active=TRUE WHERE st.id=?`,[agencyId,documentType,agencyId,actorId,stampId]);
 const refusal=(message:string)=>new HttpError(409,`Émission bloquée : ${message}`);
 if(!stamp)return refusal('cachet par défaut introuvable');
 if(stamp.revoked_at)return refusal('cachet par défaut révoqué');
 if(Number(stamp.is_active)!==1)return refusal('cachet par défaut désactivé');
 if(stamp.category_id&&Number(stamp.category_active)!==1)return refusal('catégorie du cachet inactive');
 if(Number(stamp.version_available)!==1)return refusal('version active du cachet indisponible');
 if(Number(stamp.agency_allowed)!==1||!stamp.agency_concession||String(stamp.agency_concession)!==String(stamp.concession_id)||stamp.department_id&&(String(stamp.agency_id)!==agencyId||String(stamp.department_id)!==String(stamp.actor_department)))return refusal('cachet non autorisé pour cette agence ou ce département');
 if(Number(stamp.document_allowed)!==1)return refusal('cachet non autorisé pour ce type de document');
 if(Number(stamp.role_restricted)===1){
  const permitted=roleIds.length&&(await rows(c,`SELECT 1 FROM service_stamp_role_authorizations WHERE stamp_id=? AND role_id IN (${roleIds.map(()=>'?').join(',')}) LIMIT 1`,[stampId,...roleIds])).length;
  if(!permitted)return refusal('restriction supplémentaire du cachet incompatible avec les rôles actifs');
 }
 return refusal('cachet par défaut non applicable dans ce contexte');
}

export async function resolveDocumentMarks(input:{documentType:string;agencyId:string;actorId:string;selectedStampId?:string|null},connection?:PoolConnection):Promise<ResolvedDocumentMarks|null>{
 const policy=(await rows(connection,`SELECT p.* FROM document_mark_policies p JOIN agencies a ON a.id=? AND a.concession_id=p.concession_id WHERE p.document_type=? AND p.is_active=TRUE AND (p.agency_id=a.id OR p.agency_id IS NULL) ORDER BY p.agency_id IS NULL ASC LIMIT 1`,[input.agencyId,input.documentType]))[0];
 if(!policy)return null;

 const {roles,permissions}=await resolveAgencyActorAuthority(input.actorId,input.agencyId,connection);
 const signatoryId=input.actorId;
 const signatureScope=permissions.get('document.signature.apply'),stampScope=permissions.get('stamp.use');
 let signature:RowDataPacket|undefined;
 if(policy.signature_required&&signatureScope)signature=(await rows(connection,`SELECT s.*,CONCAT_WS(' ',u.first_name,u.last_name) identity,
   COALESCE(NULLIF(u.job_title,''),NULLIF(ep.position_title,'')) signer_function
   FROM user_signature_versions s JOIN users u ON u.id=s.user_id AND u.is_active=TRUE
   LEFT JOIN employee_profiles ep ON ep.user_id=u.id AND ep.agency_id=?
   WHERE s.user_id=? AND s.is_active=TRUE AND s.revoked_at IS NULL ORDER BY s.version DESC LIMIT 1`,[input.agencyId,signatoryId]))[0];
 const roleIds=roles.map(role=>role.id);
 const candidates=policy.stamp_required&&stampScope==='AGENCY'?await rows(connection,`
   SELECT st.id,st.name,v.id version_id,v.file_url,v.file_hash
   FROM service_stamps st
   JOIN service_stamp_agencies sa ON sa.stamp_id=st.id AND sa.agency_id=?
   JOIN service_stamp_document_types dt ON dt.stamp_id=st.id AND dt.document_type=?
   JOIN agencies da ON da.id=sa.agency_id AND da.concession_id=st.concession_id
   JOIN users actor ON actor.id=? AND actor.is_active=TRUE
   JOIN service_stamp_versions v ON v.stamp_id=st.id AND v.is_active=TRUE AND v.revoked_at IS NULL
   LEFT JOIN service_stamp_categories category ON category.id=st.category_id
   WHERE st.is_active=TRUE AND st.revoked_at IS NULL
     AND (st.category_id IS NULL OR category.is_active=TRUE)
     AND (st.department_id IS NULL OR (st.agency_id=da.id AND st.department_id=actor.department_id))
     AND (NOT EXISTS(SELECT 1 FROM service_stamp_role_authorizations auth WHERE auth.stamp_id=st.id)
       OR EXISTS(SELECT 1 FROM service_stamp_role_authorizations auth WHERE auth.stamp_id=st.id AND auth.role_id IN (${roleIds.length?roleIds.map(()=>'?').join(','):'NULL'})))
   ORDER BY st.id,v.id`,[input.agencyId,input.documentType,input.actorId,...roleIds]):[];
 let stamp:RowDataPacket|undefined;
 if(input.selectedStampId)stamp=candidates.find(x=>String(x.id)===input.selectedStampId);else if(policy.default_stamp_id)stamp=candidates.find(x=>String(x.id)===String(policy.default_stamp_id));else if(candidates.length===1)stamp=candidates[0];else if(candidates.length>1)throw new HttpError(409,'Plusieurs cachets sont autorisés : une sélection explicite est requise',{code:'STAMP_SELECTION_REQUIRED',stamps:candidates.map(x=>({id:String(x.id),name:x.name}))});
 if(input.selectedStampId&&!stamp)throw await stampRefusal(connection,input.selectedStampId,input.agencyId,input.documentType,input.actorId,roleIds);
 if(policy.missing_mark_behavior==='BLOCK'&&policy.signature_required&&!signature){
  if(!signatureScope)throw new HttpError(403,'Émission bloquée : permission d’utilisation de la signature insuffisante');
  const [previous]=await rows(connection,'SELECT revoked_at FROM user_signature_versions WHERE user_id=? ORDER BY version DESC LIMIT 1',[signatoryId]);
  throw new HttpError(409,previous?'Émission bloquée : signature personnelle inactive ou révoquée':'Émission bloquée : signature personnelle absente');
 }
 if(policy.missing_mark_behavior==='BLOCK'&&policy.stamp_required&&!stamp){
  if(stampScope!=='AGENCY')throw new HttpError(403,'Émission bloquée : permission d’utilisation du cachet insuffisante');
  if(policy.default_stamp_id)throw await stampRefusal(connection,String(policy.default_stamp_id),input.agencyId,input.documentType,input.actorId,roleIds);
  throw new HttpError(409,'Émission bloquée : cachet par défaut non configuré');
 }
 const markFile=async(kind:'signature'|'cachet',fileUrl:string,hash:unknown)=>{try{return await readDocumentFile(fileUrl,hash)}catch(error){if(error instanceof HttpError){const reason=error.status===410?'fichier indisponible':error.status===409?'défaut d’intégrité':'stockage indisponible';throw new HttpError(error.status,`Émission bloquée : ${kind} — ${reason}`)}throw error}};
 const signatureBuffer=signature?await markFile('signature',String(signature.file_url),signature.file_hash):null,stampBuffer=stamp?await markFile('cachet',String(stamp.file_url),stamp.file_hash):null;
 if(signatureBuffer&&!visibleImageBounds(signatureBuffer))throw new HttpError(409,'Image de signature configurée illisible');
 if(stampBuffer&&!visibleImageBounds(stampBuffer))throw new HttpError(409,'Image de cachet configurée illisible');
 return{policyId:String(policy.id),documentType:input.documentType,signerUserId:signature?signatoryId:null,signatureVersionId:signature?String(signature.id):null,signatureIdentity:signature?.identity??null,signatureFunction:signature?.signer_function??null,signatureHash:signature?.file_hash??null,signatureBuffer,stampId:stamp?String(stamp.id):null,stampVersionId:stamp?String(stamp.version_id):null,stampIdentity:stamp?.name??null,stampHash:stamp?.file_hash??null,stampBuffer};
}
export async function resolveMandatoryDocumentMarks(input:{documentType:string;agencyId:string;actorId:string;selectedStampId?:string|null},connection?:PoolConnection):Promise<ResolvedDocumentMarks>{
 const marks=await resolveDocumentMarks(input,connection);
 if(!marks)throw new HttpError(409,'Émission bloquée : politique de signature et de cachet absente pour ce document dans cette agence');
 if(!marks.signatureBuffer||!marks.stampBuffer)throw new HttpError(409,'Émission bloquée : signature ou cachet autorisé absent pour ce document dans cette agence');
 if(marks.signerUserId!==input.actorId)throw new HttpError(409,'Émission bloquée : la signature configurée ne correspond pas au responsable émetteur');
 return marks;
}
export async function snapshotResolvedMarks(c:PoolConnection,documentId:string,marks:ResolvedDocumentMarks,appliedBy:string){if(!marks.signatureVersionId&&!marks.stampVersionId)return;await c.execute('INSERT INTO document_mark_snapshots(document_id,document_context,policy_id,signer_user_id,signature_version_id,signature_identity_snapshot,signature_hash,stamp_id,stamp_version_id,stamp_identity_snapshot,stamp_hash,applied_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[documentId,marks.documentType,marks.policyId,marks.signerUserId,marks.signatureVersionId,marks.signatureIdentity,marks.signatureHash,marks.stampId,marks.stampVersionId,marks.stampIdentity,marks.stampHash,appliedBy])}
