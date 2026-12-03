import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {query} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {resolveAgencyActorAuthority} from '../rbac/agency-rbac.service.js';
import {visibleImageBounds} from '../documents/document-layout.js';
import {readDocumentFile} from '../documents/document-storage.js';

export type ResolvedDocumentMarks={policyId:string;documentType:string;signerUserId:string|null;signatureVersionId:string|null;signatureIdentity:string|null;signatureFunction:string|null;signatureHash:string|null;signatureBuffer:Buffer|null;stampId:string|null;stampVersionId:string|null;stampIdentity:string|null;stampHash:string|null;stampBuffer:Buffer|null};
async function rows(c:PoolConnection|undefined,sql:string,p:any[]){return c?(await c.execute<RowDataPacket[]>(sql,p))[0]:query<RowDataPacket[]>(sql,p)}

export async function resolveDocumentMarks(input:{documentType:string;agencyId:string;actorId:string;selectedStampId?:string|null},connection?:PoolConnection):Promise<ResolvedDocumentMarks|null>{
 const policy=(await rows(connection,`SELECT p.* FROM document_mark_policies p JOIN agencies a ON a.id=? AND a.concession_id=p.concession_id WHERE p.document_type=? AND p.is_active=TRUE AND (p.agency_id=a.id OR p.agency_id IS NULL) ORDER BY p.agency_id IS NULL ASC LIMIT 1`,[input.agencyId,input.documentType]))[0];
 if(!policy)return null;

 const {roles,permissions}=await resolveAgencyActorAuthority(input.actorId,input.agencyId,connection);
 const signatoryId=policy.designated_signer_user_id?String(policy.designated_signer_user_id):input.actorId;
 const signatoryPermissions=signatoryId===input.actorId?permissions:
   await resolveAgencyActorAuthority(signatoryId,input.agencyId,connection)
     .then(authority=>authority.permissions)
     .catch(error=>{if(error instanceof HttpError&&error.status===403)return null;throw error});
 const signatureScope=signatoryPermissions?.get('document.signature.apply'),stampScope=permissions.get('stamp.use');
 let signature:RowDataPacket|undefined;
 if(policy.signature_required&&signatureScope)signature=(await rows(connection,`SELECT s.*,CONCAT_WS(' ',u.first_name,u.last_name) identity,
   COALESCE(NULLIF(u.job_title,''),NULLIF(ep.position_title,'')) signer_function
   FROM user_signature_versions s JOIN users u ON u.id=s.user_id AND u.is_active=TRUE
   LEFT JOIN employee_profiles ep ON ep.user_id=u.id AND ep.agency_id=?
   WHERE s.user_id=? AND s.is_active=TRUE ORDER BY s.version DESC LIMIT 1`,[input.agencyId,signatoryId]))[0];
 const roleIds=roles.map(role=>role.id);
 const candidates=policy.stamp_required&&stampScope==='AGENCY'&&roleIds.length?await rows(connection,`
   SELECT st.id,st.name,v.id version_id,v.file_url,v.file_hash
   FROM service_stamps st
   JOIN service_stamp_agencies sa ON sa.stamp_id=st.id AND sa.agency_id=?
   JOIN service_stamp_document_types dt ON dt.stamp_id=st.id AND dt.document_type=?
   JOIN agencies da ON da.id=sa.agency_id AND da.concession_id=st.concession_id
   JOIN users actor ON actor.id=? AND actor.is_active=TRUE
   JOIN service_stamp_versions v ON v.stamp_id=st.id AND v.is_active=TRUE
   WHERE st.is_active=TRUE AND st.revoked_at IS NULL
     AND (st.department_id IS NULL OR (st.agency_id=da.id AND st.department_id=actor.department_id))
     AND EXISTS(SELECT 1 FROM service_stamp_role_authorizations auth
       WHERE auth.stamp_id=st.id AND auth.role_id IN (${roleIds.map(()=>'?').join(',')}))
   ORDER BY st.id,v.id`,[input.agencyId,input.documentType,input.actorId,...roleIds]):[];
 let stamp:RowDataPacket|undefined;
 if(input.selectedStampId)stamp=candidates.find(x=>String(x.id)===input.selectedStampId);else if(policy.default_stamp_id)stamp=candidates.find(x=>String(x.id)===String(policy.default_stamp_id));else if(candidates.length===1)stamp=candidates[0];else if(candidates.length>1)throw new HttpError(409,'Plusieurs cachets sont autorisés : une sélection explicite est requise',{code:'STAMP_SELECTION_REQUIRED',stamps:candidates.map(x=>({id:String(x.id),name:x.name}))});
 if(input.selectedStampId&&!stamp)throw new HttpError(403,'Le cachet sélectionné n’est pas autorisé dans ce contexte');
 if(policy.missing_mark_behavior==='BLOCK'&&policy.signature_required&&!signature)throw new HttpError(409,signatureScope?'Émission bloquée : signature active du signataire absente':'Émission bloquée : utilisation de la signature non autorisée');
 if(policy.missing_mark_behavior==='BLOCK'&&policy.stamp_required&&!stamp)throw new HttpError(409,stampScope!=='AGENCY'?'Émission bloquée : utilisation du cachet non autorisée':policy.default_stamp_id?'Émission bloquée : cachet par défaut inactif, non applicable ou non autorisé pour l’agence et les rôles actifs':'Émission bloquée : cachet autorisé absent pour ce document et cette agence');
 const signatureBuffer=signature?await readDocumentFile(String(signature.file_url),signature.file_hash):null,stampBuffer=stamp?await readDocumentFile(String(stamp.file_url),stamp.file_hash):null;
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
