import {randomUUID} from 'node:crypto';
import {PNG} from 'pngjs';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../../src/config/database.js';
import {documentHash,storeDocument} from '../../src/modules/documents/document-storage.js';

export async function installFictitiousDocumentMarks(input:{agencyId:string;actorId:string;roleId:string;types:ReadonlyArray<readonly[string,string]>}){
  const [[agency]]=await pool.execute<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=?',[input.agencyId]);
  if(!agency)throw new Error('Agence fictive de signature absente');
  const label=randomUUID().slice(0,8);
  const [created]=await pool.execute<ResultSetHeader>('INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,?,?,?)',[agency.concession_id,input.agencyId,`Cachet fictif ${label}`,input.types[0]?.[0],input.actorId]);
  const stampId=String(created.insertId);
  await pool.execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stampId,input.agencyId,input.actorId]);
  await pool.execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stampId,input.roleId,input.actorId]);
  for(const [type,trigger] of input.types){
    await pool.execute('INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,?,?)',[stampId,type,input.actorId]);
    await pool.execute('INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,?,?,TRUE,TRUE,?,?) ON DUPLICATE KEY UPDATE default_stamp_id=VALUES(default_stamp_id),is_active=TRUE',[agency.concession_id,input.agencyId,type,trigger,stampId,input.actorId]);
  }
  const image=async(name:string,color:number)=>{const png=new PNG({width:72,height:36});for(let y=7;y<29;y++)for(let x=8;x<64;x++){const offset=(y*png.width+x)*4;png.data[offset+color]=170;png.data[offset+3]=255}const buffer=PNG.sync.write(png),stored=await storeDocument({originalName:name,mimeType:'image/png',buffer},input.agencyId);return[`ged:${stored.storageKey}`,buffer.length,documentHash(buffer)] as const};
  const [[version]]=await pool.execute<RowDataPacket[]>('SELECT COALESCE(MAX(version),0)+1 version FROM user_signature_versions WHERE user_id=?',[input.actorId]);
  await pool.execute('UPDATE user_signature_versions SET is_active=FALSE,revoked_at=NOW(),revoked_by=? WHERE user_id=? AND is_active=TRUE',[input.actorId,input.actorId]);
  await pool.execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,?,?,'image/png',?,?,?)",[input.actorId,version.version,...await image(`signature-${label}.png`,2),input.actorId]);
  await pool.execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[stampId,...await image(`cachet-${label}.png`,0),input.actorId]);
}
