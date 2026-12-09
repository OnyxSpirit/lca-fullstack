import type {Request} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import {query,transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {writeAudit} from '../activity/audit-writer.js';

const agency=(r:Request,permission:string)=>{
  if(r.agencyRbac?.permissions.get(permission)!=='AGENCY'||!r.agencyRbac.activeAgencyId)throw new HttpError(403,'Permission comptable de l’agence requise');
  return String(r.agencyRbac.activeAgencyId);
};
const date=(v:unknown)=>{const x=String(v??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(`${x}T00:00:00Z`))||new Date(`${x}T00:00:00Z`).toISOString().slice(0,10)!==x)throw new HttpError(400,'Date d’effet invalide');return x};
const id=(v:unknown)=>{const x=String(v??'');if(!/^[1-9]\d*$/.test(x))throw new HttpError(400,'Identifiant invalide');return x};

export async function operationalMappingOptions(r:Request){
  const agencyId=agency(r,'accounting.mapping.view');
  return query<RowDataPacket[]>(`SELECT cb.domain,ta.id,ta.code,ta.name FROM operational_cash_boxes cb JOIN treasury_accounts ta ON ta.id=cb.treasury_account_id AND ta.is_active=TRUE WHERE cb.agency_id=? AND cb.is_deleted=FALSE ORDER BY cb.domain,ta.name`,[agencyId]);
}

export async function transitMappings(r:Request){
  const agencyId=agency(r,'accounting.mapping.view');
  return query<RowDataPacket[]>(`SELECT m.id,m.domain,m.effective_from effectiveFrom,m.effective_to effectiveTo,m.is_active isActive,a.id accountingAccountId,a.number accountingNumber,a.label accountingLabel FROM accounting_operational_transit_mappings m JOIN accounting_accounts a ON a.id=m.accounting_account_id WHERE m.agency_id=? ORDER BY m.domain,m.effective_from DESC`,[agencyId]);
}

export async function saveTransitMapping(r:Request,b:any){
  const agencyId=agency(r,'accounting.mapping.manage'),domain=String(b?.domain??'').toUpperCase(),accountId=id(b?.accountingAccountId),from=date(b?.effectiveFrom),to=b?.effectiveTo?date(b.effectiveTo):null;
  if(!['SAV','PARTS'].includes(domain)||to&&to<from)throw new HttpError(400,'Service ou période de transit invalide');
  return transactionWithDeadlockRetry(async c=>{
    const[account]=await c.execute<RowDataPacket[]>('SELECT id,is_active,is_postable,account_class FROM accounting_accounts WHERE id=? FOR UPDATE',[accountId]);
    if(!account[0]?.is_active||!account[0]?.is_postable||Number(account[0].account_class)!==5)throw new HttpError(409,'Le transit exige un compte comptable actif et imputable de classe 5');
    const[overlap]=await c.execute<RowDataPacket[]>(`SELECT id FROM accounting_operational_transit_mappings WHERE agency_id=? AND domain=? AND is_active=TRUE AND effective_from<=COALESCE(?,'9999-12-31') AND COALESCE(effective_to,'9999-12-31')>=? LIMIT 1 FOR UPDATE`,[agencyId,domain,to,from]);
    if(overlap[0])throw new HttpError(409,'Une liaison de transit active couvre déjà ce service et cette période');
    const[result]=await c.execute<any>('INSERT INTO accounting_operational_transit_mappings(agency_id,domain,accounting_account_id,effective_from,effective_to,created_by) VALUES(?,?,?,?,?,?)',[agencyId,domain,accountId,from,to,r.user!.sub]);
    await writeAudit(c,r,{module:'accounting',entityType:'accounting_operational_transit_mapping',entityId:String(result.insertId),action:'CREATE',newValues:{agencyId,domain,accountId,from,to},context:{mode:'EXPLICIT',agencyId}});
    return{id:String(result.insertId)};
  });
}

export async function closeTransitMapping(r:Request,mappingId:string,b:any){
  const agencyId=agency(r,'accounting.mapping.manage'),mapping=id(mappingId),to=date(b?.effectiveTo),today=new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Brazzaville'});
  if(to<today)throw new HttpError(409,'La fin d’une liaison de transit doit être prospective');
  return transactionWithDeadlockRetry(async c=>{
    const[rows]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_operational_transit_mappings WHERE id=? AND agency_id=? FOR UPDATE',[mapping,agencyId]);
    const current=rows[0];if(!current)throw new HttpError(404,'Liaison de transit introuvable dans cette agence');
    if(current.effective_to)throw new HttpError(409,'Cette liaison de transit possède déjà une fin d’effet');
    const from=current.effective_from instanceof Date?current.effective_from.toISOString().slice(0,10):String(current.effective_from).slice(0,10);
    if(to<from)throw new HttpError(400,'La fin précède la prise d’effet de la liaison');
    await c.execute('UPDATE accounting_operational_transit_mappings SET effective_to=? WHERE id=?',[to,mapping]);
    await writeAudit(c,r,{module:'accounting',entityType:'accounting_operational_transit_mapping',entityId:mapping,action:'CLOSE',oldValues:{effectiveTo:null},newValues:{effectiveTo:to},context:{mode:'EXPLICIT',agencyId}});
    return{id:mapping,effectiveTo:to};
  });
}
