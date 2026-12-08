import type {Request} from 'express';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {pool,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {writeAudit} from '../activity/audit-writer.js';
import {sourceThirdParty} from './accounting-integration.service.js';

const sourceTypes=['INVOICE','PAYMENT','CREDIT_NOTE','PAYMENT_REFUND','SUPPLIER_INVOICE','SUPPLIER_CREDIT'] as const;
const numericId=(value:unknown)=>{const id=String(value??'');if(!/^[1-9]\d*$/.test(id))throw new HttpError(400,'Identifiant invalide');return id};
const agency=(r:Request)=>{const id=String(r.agencyRbac?.activeAgencyId??'');if(!id)throw new HttpError(403,'Agence active requise');return id};
async function candidate(c:PoolConnection,agencyId:string,id:string,lock=false){
 const[rows]=await c.execute<RowDataPacket[]>(`SELECT id,agency_id,entry_number,accounting_date,source_type,source_id,third_party_type,third_party_id,third_party_name,status FROM accounting_entries WHERE id=? AND agency_id=? ${lock?'FOR UPDATE':''}`,[id,agencyId]);
 const entry=rows[0];if(!entry)throw new HttpError(404,'Écriture introuvable dans cette agence');
 if(!['POSTED','REVERSED'].includes(String(entry.status))||!sourceTypes.includes(entry.source_type)||!entry.source_id||entry.third_party_id)throw new HttpError(409,'Écriture non admissible à la régularisation historique');
 return entry;
}
async function resolution(c:PoolConnection,entry:RowDataPacket){
 try{const thirdParty=await sourceThirdParty(c,entry);return thirdParty?{status:'CERTAIN' as const,thirdParty}:{status:'BLOCKED' as const,reason:'Aucun tiers déterministe pour cette source'};}
 catch(error){return{status:'BLOCKED' as const,reason:error instanceof Error?error.message:'Source non identifiable'};}
}
export async function previewHistoricalThirdParties(r:Request){
 const agencyId=agency(r),page=Math.max(1,Math.floor(Number(r.query.page)||1)),pageSize=Math.min(100,Math.max(10,Math.floor(Number(r.query.pageSize)||20)));
 const[totals]=await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) total FROM accounting_entries WHERE agency_id=? AND status IN('POSTED','REVERSED') AND source_type IN (${sourceTypes.map(()=>'?').join(',')}) AND source_id IS NOT NULL AND third_party_id IS NULL`,[agencyId,...sourceTypes]);
 const[rows]=await pool.execute<RowDataPacket[]>(`SELECT id,agency_id,entry_number,accounting_date,source_type,source_id,status FROM accounting_entries WHERE agency_id=? AND status IN('POSTED','REVERSED') AND source_type IN (${sourceTypes.map(()=>'?').join(',')}) AND source_id IS NOT NULL AND third_party_id IS NULL ORDER BY id LIMIT ? OFFSET ?`,[agencyId,...sourceTypes,pageSize,(page-1)*pageSize]);
 const c=await pool.getConnection();const items=[];
 try{for(const entry of rows)items.push({id:String(entry.id),entryNumber:entry.entry_number,accountingDate:entry.accounting_date,sourceType:entry.source_type,sourceId:String(entry.source_id),...await resolution(c,entry)});}finally{c.release()}
 return{items,total:Number(totals[0]?.total??0),page,pageSize};
}
export async function applyHistoricalThirdParty(r:Request,idRaw:string,expectedPartyIdRaw:unknown){
 const agencyId=agency(r),id=numericId(idRaw),expectedPartyId=numericId(expectedPartyIdRaw);
 return transactionWithDeadlockRetry(async c=>{
  const entry=await candidate(c,agencyId,id,true),resolved=await resolution(c,entry);
  if(resolved.status!=='CERTAIN'||!resolved.thirdParty||resolved.thirdParty.id!==expectedPartyId)throw new HttpError(409,'Le tiers source ne correspond plus à la prévisualisation');
  const party=resolved.thirdParty;
  const[result]=await c.execute<any>('UPDATE accounting_entries SET third_party_type=?,third_party_id=?,third_party_name=?,version=version+1 WHERE id=? AND agency_id=? AND third_party_id IS NULL',[party.type,party.id,party.name,id,agencyId]);
  if(result.affectedRows!==1)throw new HttpError(409,'Écriture modifiée entre la prévisualisation et la validation');
  await writeAudit(c,r,{module:'accounting',entityType:'accounting_entry',entityId:id,action:'HISTORICAL_THIRD_PARTY_ATTACH',oldValues:{thirdPartyType:entry.third_party_type,thirdPartyId:null,thirdPartyName:entry.third_party_name},newValues:{thirdPartyType:party.type,thirdPartyId:party.id,thirdPartyName:party.name,sourceType:entry.source_type,sourceId:String(entry.source_id)},context:{mode:'EXPLICIT',agencyId}});
  return{entryId:id,thirdParty:party,attached:true};
 });
}
