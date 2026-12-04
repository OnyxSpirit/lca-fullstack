import {randomUUID} from 'node:crypto';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';
import {lockOperationalAgency,operationalAccountBalance,operationalMethodBalance,type OperationalDomain} from './operational-finance.service.js';

const cashName=(value:unknown)=>{const name=String(value??'').trim();if(!name||name.length>150)throw new HttpError(400,'Nom de caisse obligatoire ou trop long');return name};
const cashDescription=(value:unknown)=>{const description=String(value??'').trim();if(description.length>1000)throw new HttpError(400,'Description trop longue');return description||null};
const cashMethods=(value:unknown)=>{
  if(!Array.isArray(value)||!value.length||value.length>30)throw new HttpError(400,'Sélectionnez au moins un moyen de paiement');
  const methods=value.map(item=>String(item));
  if(methods.some(item=>!/^[1-9]\d*$/.test(item))||new Set(methods).size!==methods.length)throw new HttpError(400,'Moyens de paiement invalides ou répétés');
  return methods;
};
async function validateMethods(c:PoolConnection,methods:string[]){
  const [rows]=await c.execute<RowDataPacket[]>(`SELECT id FROM payment_methods WHERE id IN (${methods.map(()=>'?').join(',')}) AND is_active=TRUE FOR SHARE`,methods);
  if(rows.length!==methods.length)throw new HttpError(409,'Un moyen de paiement est inactif ou introuvable');
}
async function lockedBox(c:PoolConnection,agencyId:string,domain:OperationalDomain,boxId:string){
  const [rows]=await c.execute<RowDataPacket[]>(`SELECT cb.*,ta.name,ta.description,ta.is_active,ta.currency_code,ta.concession_id
    FROM operational_cash_boxes cb JOIN treasury_accounts ta ON ta.id=cb.treasury_account_id
    WHERE cb.id=? AND cb.agency_id=? AND cb.domain=? FOR UPDATE`,[boxId,agencyId,domain]);
  if(!rows[0]||rows[0].is_deleted)throw new HttpError(404,'Caisse introuvable dans ce service et cette agence');
  return rows[0];
}
async function pendingReturn(c:PoolConnection,accountId:string){
  const [rows]=await c.execute<RowDataPacket[]>("SELECT id FROM operational_transfer_postings WHERE source_account_id=? AND status='EN_ATTENTE_RECEPTION' LIMIT 1 FOR SHARE",[accountId]);
  if(rows[0])return true;
  const [sav]=await c.execute<RowDataPacket[]>("SELECT st.id FROM sav_transit_accounts cash JOIN sav_transit_transfers st ON st.agency_id=cash.agency_id WHERE cash.treasury_account_id=? AND st.status IN('EN_ATTENTE_RECEPTION','REFUSE') LIMIT 1 FOR SHARE",[accountId]);
  if(sav[0])return true;
  const [parts]=await c.execute<RowDataPacket[]>("SELECT pt.id FROM parts_transit_accounts cash JOIN parts_transit_transfers pt ON pt.agency_id=cash.agency_id WHERE cash.treasury_account_id=? AND pt.status IN('EN_ATTENTE_RECEPTION','REFUSE') LIMIT 1 FOR SHARE",[accountId]);
  return Boolean(parts[0]);
}

export async function listOperationalCashBoxes(c:PoolConnection,agencyId:string,domain:OperationalDomain){
  await lockOperationalAgency(c,agencyId);
  const [boxes]=await c.execute<RowDataPacket[]>(`SELECT cb.id,cb.treasury_account_id treasuryAccountId,ta.name,ta.description,ta.currency_code currencyCode,
      ta.is_active isActive,cb.is_deleted isDeleted,ta.agency_id agencyId,
      COALESCE((SELECT SUM(CASE WHEN tm.direction='IN' THEN tm.amount ELSE -tm.amount END) FROM treasury_movements tm WHERE tm.account_id=ta.id AND tm.status='POSTED'),0) balance,
      (EXISTS(SELECT 1 FROM operational_transfer_postings otp WHERE otp.source_account_id=ta.id AND otp.status='EN_ATTENTE_RECEPTION')
        OR EXISTS(SELECT 1 FROM sav_transit_accounts cash JOIN sav_transit_transfers st ON st.agency_id=cash.agency_id WHERE cash.treasury_account_id=ta.id AND st.status IN('EN_ATTENTE_RECEPTION','REFUSE'))
        OR EXISTS(SELECT 1 FROM parts_transit_accounts cash JOIN parts_transit_transfers pt ON pt.agency_id=cash.agency_id WHERE cash.treasury_account_id=ta.id AND pt.status IN('EN_ATTENTE_RECEPTION','REFUSE'))) hasPendingTransfer
    FROM operational_cash_boxes cb JOIN treasury_accounts ta ON ta.id=cb.treasury_account_id
    WHERE cb.agency_id=? AND cb.domain=? ORDER BY cb.is_deleted,ta.is_active DESC,ta.name,cb.id`,[agencyId,domain]);
  const [methods]=await c.execute<RowDataPacket[]>(`SELECT cb.id cashBoxId,pm.id paymentMethodId,pm.name paymentMethodName,pm.code paymentMethodCode,pm.is_active methodActive
    FROM operational_cash_boxes cb JOIN operational_cash_box_methods cbm ON cbm.cash_box_id=cb.id
    JOIN payment_methods pm ON pm.id=cbm.payment_method_id WHERE cb.agency_id=? AND cb.domain=? ORDER BY pm.name`,[agencyId,domain]);
  return boxes.map(box=>({...box,id:String(box.id),treasuryAccountId:String(box.treasuryAccountId),agencyId:String(box.agencyId),balance:Number(box.balance),isActive:Boolean(box.isActive),isDeleted:Boolean(box.isDeleted),hasPendingTransfer:Boolean(box.hasPendingTransfer),methods:methods.filter(method=>String(method.cashBoxId)===String(box.id)).map(method=>({id:String(method.paymentMethodId),name:String(method.paymentMethodName),code:String(method.paymentMethodCode),isActive:Boolean(method.methodActive)}))}));
}

export async function createOperationalCashBox(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;name:unknown;description:unknown;methodIds:unknown;isActive:unknown;actorId:string}){
  const agency=await lockOperationalAgency(c,input.agencyId),name=cashName(input.name),description=cashDescription(input.description),methods=cashMethods(input.methodIds);
  await validateMethods(c,methods);
  if(input.isActive!==undefined&&typeof input.isActive!=='boolean')throw new HttpError(400,'Statut de caisse invalide');
  const isActive=input.isActive!==false;
  const code=`CAISSE-${input.domain}-${input.agencyId}-${randomUUID().slice(0,12).toUpperCase()}`;
  const [account]=await c.execute<ResultSetHeader>("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,description,account_type,currency_code,is_active,created_by) VALUES(?,?,'AGENCY',?,?,?,'CASH',?,?,?)",[agency.concession_id,input.agencyId,code,name,description,agency.currency_code,isActive,input.actorId]);
  const [box]=await c.execute<ResultSetHeader>('INSERT INTO operational_cash_boxes(agency_id,domain,treasury_account_id,created_by) VALUES(?,?,?,?)',[input.agencyId,input.domain,account.insertId,input.actorId]);
  for(const methodId of methods)await c.execute('INSERT INTO operational_cash_box_methods(cash_box_id,payment_method_id) VALUES(?,?)',[box.insertId,methodId]);
  return{id:String(box.insertId),treasuryAccountId:String(account.insertId)};
}

export async function updateOperationalCashBox(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;boxId:string;name:unknown;description:unknown;methodIds:unknown}){
  await lockOperationalAgency(c,input.agencyId);
  const box=await lockedBox(c,input.agencyId,input.domain,input.boxId),name=cashName(input.name),description=cashDescription(input.description),methods=cashMethods(input.methodIds);
  await validateMethods(c,methods);
  const [existing]=await c.execute<RowDataPacket[]>('SELECT payment_method_id FROM operational_cash_box_methods WHERE cash_box_id=? FOR UPDATE',[box.id]);
  for(const previous of existing){
    const methodId=String(previous.payment_method_id);
    if(methods.includes(methodId))continue;
    if(Math.round((await operationalMethodBalance(c,String(box.treasury_account_id),methodId))*100)!==0||await pendingReturn(c,String(box.treasury_account_id)))throw new HttpError(409,'Soldez ce moyen et clôturez ses transferts avant de le retirer');
    await c.execute('DELETE FROM operational_cash_box_methods WHERE cash_box_id=? AND payment_method_id=?',[box.id,methodId]);
  }
  const old=new Set(existing.map(row=>String(row.payment_method_id)));
  for(const methodId of methods)if(!old.has(methodId))await c.execute('INSERT INTO operational_cash_box_methods(cash_box_id,payment_method_id) VALUES(?,?)',[box.id,methodId]);
  await c.execute('UPDATE treasury_accounts SET name=?,description=? WHERE id=?',[name,description,box.treasury_account_id]);
  return{id:String(box.id)};
}

export async function retireOperationalCashBox(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;boxId:string;actorId:string;action:'deactivate'|'delete'}){
  await lockOperationalAgency(c,input.agencyId);
  const box=await lockedBox(c,input.agencyId,input.domain,input.boxId),accountId=String(box.treasury_account_id);
  if(Math.round((await operationalAccountBalance(c,accountId))*100)!==0)throw new HttpError(409,'Le solde de la caisse doit être exactement nul');
  if(await pendingReturn(c,accountId))throw new HttpError(409,'Un transfert non clôturé peut encore restituer des fonds');
  if(input.action==='deactivate'){
    if(!box.is_active)throw new HttpError(409,'La caisse est déjà désactivée');
    await c.execute('UPDATE treasury_accounts SET is_active=FALSE WHERE id=?',[accountId]);
  }else{
    if(box.is_active)throw new HttpError(409,'Désactivez la caisse avant son retrait');
    await c.execute('UPDATE operational_cash_boxes SET is_deleted=TRUE,deleted_by=?,deleted_at=NOW() WHERE id=?',[input.actorId,box.id]);
    await c.execute('UPDATE treasury_accounts SET is_active=FALSE WHERE id=?',[accountId]);
  }
  return{id:String(box.id),status:input.action==='delete'?'Supprimée':'Inactive'};
}

export async function reactivateOperationalCashBox(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;boxId:string}){
  await lockOperationalAgency(c,input.agencyId);
  const box=await lockedBox(c,input.agencyId,input.domain,input.boxId),accountId=String(box.treasury_account_id);
  if(box.is_active)throw new HttpError(409,'La caisse est déjà active');
  if(Math.round((await operationalAccountBalance(c,accountId))*100)!==0)throw new HttpError(409,'Le solde de la caisse doit être exactement nul');
  if(await pendingReturn(c,accountId))throw new HttpError(409,'Un transfert non clôturé peut encore restituer des fonds');
  const [methods]=await c.execute<RowDataPacket[]>('SELECT payment_method_id FROM operational_cash_box_methods WHERE cash_box_id=? FOR SHARE',[box.id]);
  if(!methods.length)throw new HttpError(409,'La caisse ne dispose d’aucun moyen de paiement');
  await validateMethods(c,methods.map(row=>String(row.payment_method_id)));
  await c.execute('UPDATE treasury_accounts SET is_active=TRUE WHERE id=?',[accountId]);
  return{id:String(box.id),status:'Active'};
}
