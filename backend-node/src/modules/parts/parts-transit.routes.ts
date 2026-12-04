import {Router,type Request} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import {query} from '../../config/database.js';
import {asyncHandler} from '../../middleware/error-handler.js';
import {HttpError} from '../../shared/http-error.js';
import {pageMeta,paged,standardPageRequest} from '../../shared/pagination.js';
import {writeAudit} from '../activity/audit-writer.js';
import {requireAgencyPermission,withCurrentAgencyAuthorizationRetry} from '../rbac/agency-authorization.js';
import {emitPartsTransitChanged,emitToDomainAgenciesAndGlobals} from '../../realtime/socket.js';
import {configurePartsTransit,decidePartsTransitTransfer,requestPartsTransitTransfer} from './parts-transit.service.js';

export const partsTransitRouter=Router();
const view='parts.transit.view',initiate='parts.transit.initiate',confirm='parts.transit.confirm',resolve='parts.transit.resolve',configure='parts.transit.configure';

function agencyFor(r:Request,permission:string){
  const context=r.agencyRbac;
  if(!context?.activeAgencyId||context.permissions.get(permission)!=='AGENCY')
    throw new HttpError(403,'Permission de transit Magasin requise pour l’agence active');
  return String(context.activeAgencyId);
}

function id(value:unknown){
  const result=String(value??'');
  if(!/^[1-9]\d*$/.test(result))throw new HttpError(400,'Identifiant invalide');
  return result;
}

function text(value:unknown,limit:number){
  const result=String(value??'').trim();
  if(result.length>limit)throw new HttpError(400,'Texte trop long');
  return result||null;
}

partsTransitRouter.get('/parts/transit',requireAgencyPermission(view),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,view);
  const requested=standardPageRequest(r.query);
  const filter=text(r.query.status,40);
  if(filter&&!['EN_ATTENTE_RECEPTION','CONFIRME','REFUSE','ANNULE'].includes(filter))throw new HttpError(400,'Statut de transfert invalide');
  const where=filter?'st.agency_id=? AND st.status=?':'st.agency_id=?';
  const params=filter?[agencyId,filter]:[agencyId];
  const [count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total FROM parts_transit_transfers st WHERE ${where}`,params);
  const meta=pageMeta(count?.total,requested);
  const transfers=await query<RowDataPacket[]>(`
    SELECT st.id,st.transfer_number,st.amount,st.currency_code,st.status,st.operation_kind,st.reference,st.notes,
      st.initiated_at,st.decided_at,st.decision_reason,pm.name payment_method_name,ta.name destination_account_name,
      CONCAT_WS(' ',ui.first_name,ui.last_name) initiated_by_name,CONCAT_WS(' ',ud.first_name,ud.last_name) decided_by_name
    FROM parts_transit_transfers st
    JOIN treasury_accounts ta ON ta.id=st.destination_account_id
    JOIN payment_methods pm ON pm.id=st.payment_method_id
    JOIN users ui ON ui.id=st.initiated_by LEFT JOIN users ud ON ud.id=st.decided_by
    WHERE ${where} ORDER BY st.initiated_at DESC,st.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
  const routes=await query<RowDataPacket[]>(`SELECT r.payment_method_id,r.treasury_account_id,pm.name payment_method_name
    FROM operational_payment_routes r JOIN payment_methods pm ON pm.id=r.payment_method_id
    WHERE r.agency_id=? AND r.domain='PARTS' AND r.custody='SERVICE' AND r.is_active=TRUE ORDER BY pm.name`,[agencyId]);
  const balances=await Promise.all(routes.map(async route=>{
    const [movement]=await query<RowDataPacket[]>(`SELECT
      COALESCE(SUM(CASE WHEN source_type='PAYMENT' AND direction='IN' THEN amount ELSE 0 END),0) total,
      COALESCE(SUM(CASE WHEN source_type IN('PAYMENT_REFUND','PAYMENT_CANCELLATION') AND direction='OUT' THEN amount ELSE 0 END),0) refunds,
      COALESCE(SUM(CASE WHEN source_type='OPERATIONAL_EXPENSE' AND direction='OUT' THEN amount ELSE 0 END),0) expenses,
      COALESCE(SUM(CASE WHEN direction='IN' THEN amount ELSE -amount END),0) raw_available
      FROM treasury_movements WHERE account_id=? AND payment_method_id=? AND status='POSTED'`,[route.treasury_account_id,route.payment_method_id]);
    const [newTransfers]=await query<RowDataPacket[]>(`SELECT COALESCE(SUM(CASE WHEN status='EN_ATTENTE_RECEPTION' THEN amount ELSE 0 END),0) engaged,
      COALESCE(SUM(CASE WHEN status='CONFIRME' THEN amount ELSE 0 END),0) transferred
      FROM operational_transfer_postings WHERE agency_id=? AND domain='PARTS' AND payment_method_id=? AND source_account_id=?`,[agencyId,route.payment_method_id,route.treasury_account_id]);
    const [legacy]=await query<RowDataPacket[]>(`SELECT
      COALESCE(SUM(CASE WHEN st.status='EN_ATTENTE_RECEPTION' THEN st.amount ELSE 0 END),0) pending,
      COALESCE(SUM(CASE WHEN st.status='CONFIRME' THEN st.amount ELSE 0 END),0) confirmed
      FROM parts_transit_transfers st LEFT JOIN operational_transfer_postings otp ON otp.domain='PARTS' AND otp.transfer_id=st.id
      WHERE st.agency_id=? AND st.payment_method_id=? AND otp.id IS NULL`,[agencyId,route.payment_method_id]);
    const [recoveries]=await query<RowDataPacket[]>(`SELECT COALESCE(SUM(pr.amount),0) amount,COALESCE(SUM(CASE WHEN otp.id IS NULL THEN pr.amount ELSE 0 END),0) legacy_amount FROM parts_transit_recoveries pr JOIN parts_transit_transfers st ON st.id=pr.transfer_id LEFT JOIN operational_transfer_postings otp ON otp.domain='PARTS' AND otp.transfer_id=st.id WHERE st.agency_id=? AND st.payment_method_id=?`,[agencyId,route.payment_method_id]);
    return{agencyId,paymentMethodId:String(route.payment_method_id),paymentMethodName:route.payment_method_name,total:Number(movement?.total),refunds:Number(movement?.refunds),expenses:Number(movement?.expenses),engaged:Number(newTransfers?.engaged)+Number(legacy?.pending),transferred:Number(newTransfers?.transferred)+Number(legacy?.confirmed)-Number(recoveries?.amount),available:Number(movement?.raw_available)-Number(legacy?.pending)-Number(legacy?.confirmed)+Number(recoveries?.legacy_amount)};
  }));
  const [account]=await query<RowDataPacket[]>(`
    SELECT ta.id,ta.name,ta.is_active FROM parts_transit_accounts pt
    JOIN treasury_accounts ta ON ta.id=pt.treasury_account_id WHERE pt.agency_id=?`,[agencyId]);
  res.json({
    account:account?{id:String(account.id),name:account.name,active:Boolean(account.is_active)}:null,
    balances,
    transfers:paged(transfers,count?.total,meta),
  });
}));

partsTransitRouter.get('/parts/transit/receipts',requireAgencyPermission(view),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,view);
  const requested=standardPageRequest(r.query);
  const from=`FROM parts_transit_receipts pt JOIN payments p ON p.id=pt.payment_id
    JOIN invoices i ON i.id=p.invoice_id JOIN part_sales sale ON sale.invoice_id=i.id
    JOIN payment_methods pm ON pm.id=p.payment_method_id JOIN users u ON u.id=p.received_by WHERE pt.agency_id=?`;
  const [count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,[agencyId]);
  const meta=pageMeta(count?.total,requested);
  const rows=await query<RowDataPacket[]>(`
    SELECT p.id,p.payment_number,p.payment_date,
      CASE WHEN EXISTS(SELECT 1 FROM payment_cancellations pc WHERE pc.payment_id=p.id) THEN 'CANCELLED'
        WHEN EXISTS(SELECT 1 FROM payment_refunds pr WHERE pr.payment_id=p.id) THEN 'REFUNDED'
        ELSE p.status END status,
      p.amount,COALESCE((SELECT SUM(pr.amount) FROM payment_refunds pr WHERE pr.payment_id=p.id),0) refunded_amount,
      i.currency_code,i.invoice_number,sale.sale_number,
      pm.name payment_method_name,CONCAT_WS(' ',u.first_name,u.last_name) received_by_name
    ${from} ORDER BY p.payment_date DESC,p.id DESC LIMIT ? OFFSET ?`,[agencyId,meta.pageSize,meta.offset]);
  res.json(paged(rows,count?.total,meta));
}));

partsTransitRouter.get('/parts/transit/destinations',requireAgencyPermission(view),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,view),methodId=id(r.query.paymentMethodId);
  const rows=await query<RowDataPacket[]>(`
    SELECT ta.id,ta.code,ta.name,ta.account_type accountType,ta.currency_code currencyCode
    FROM operational_payment_routes route JOIN treasury_accounts source ON source.id=route.treasury_account_id AND source.is_active=TRUE
    JOIN treasury_account_mappings m ON m.agency_id=route.agency_id AND m.is_active=TRUE
    JOIN payment_methods pm ON pm.id=m.payment_method_id AND pm.is_active=TRUE
    JOIN treasury_accounts ta ON ta.id=m.treasury_account_id AND ta.is_active=TRUE
    WHERE route.agency_id=? AND route.domain='PARTS' AND route.custody='SERVICE' AND route.is_active=TRUE
      AND route.payment_method_id=pm.id AND pm.id=? AND ta.concession_id=source.concession_id AND ta.currency_code=source.currency_code
      AND (ta.agency_id IS NULL OR ta.agency_id=route.agency_id)
      AND ta.id<>source.id
      AND NOT EXISTS(SELECT 1 FROM operational_payment_routes reserved WHERE reserved.treasury_account_id=ta.id AND reserved.custody='SERVICE' AND reserved.is_active=TRUE)
    ORDER BY ta.name,ta.id`,[agencyId,methodId]);
  res.json(rows.map(row=>({...row,id:String(row.id),paymentMethodId:methodId})));
}));

partsTransitRouter.post('/parts/transit/configuration',requireAgencyPermission(configure),asyncHandler(async(r,res)=>{
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const agencyId=agencyFor(r,configure);
    const account=await configurePartsTransit(c,agencyId,r.user!.sub);
    if(!account.duplicate)await writeAudit(c,r,{module:'parts',entityType:'agency',entityId:agencyId,
      action:'parts.transit.configured',newValues:{treasuryAccountId:account.id},context:{mode:'EXPLICIT',agencyId}});
    return {...account,agencyId};
  });
  if(!result.duplicate)emitPartsTransitChanged(result.agencyId);
  res.status(result.duplicate?200:201).json(result);
}));

partsTransitRouter.post('/parts/transit',requireAgencyPermission(initiate),asyncHandler(async(r,res)=>{
  const methodId=id(r.body.paymentMethodId),destinationId=id(r.body.destinationAccountId),key=text(r.body.idempotencyKey,120);
  if(!key)throw new HttpError(400,'Référence de demande obligatoire');
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const agencyId=agencyFor(r,initiate);
    const transfer=await requestPartsTransitTransfer(c,{
      agencyId,methodId,destinationId,amount:Number(r.body.amount),key,
      reference:text(r.body.externalReference,150),notes:text(r.body.notes,5000),actorId:r.user!.sub,
    });
    if(!transfer.duplicate)await writeAudit(c,r,{module:'parts',entityType:'agency',entityId:agencyId,
      action:'parts.transit.initiated',newValues:{transferId:transfer.id,methodId,destinationId,amount:Number(r.body.amount)},context:{mode:'EXPLICIT',agencyId}});
    return {...transfer,agencyId};
  });
  if(!result.duplicate)emitPartsTransitChanged(result.agencyId);
  res.status(result.duplicate?200:201).json(result);
}));

for(const [path,permission] of [['confirm',confirm],['reject',resolve],['cancel',resolve]] as const){
  partsTransitRouter.post(`/parts/transit/:id/${path}`,requireAgencyPermission(permission),asyncHandler(async(r,res)=>{
    const transferId=id(r.params.id),decision=path==='confirm'?'CONFIRME':path==='reject'?'REFUSE':'ANNULE';
    const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
      const agencyId=agencyFor(r,permission);
      const transfer=await decidePartsTransitTransfer(c,{agencyId,transferId,decision,reason:text(r.body?.reason,500),actorId:r.user!.sub});
      if(!transfer.duplicate)await writeAudit(c,r,{module:'parts',entityType:'agency',entityId:agencyId,
        action:`parts.transit.${path}`,newValues:{transferId,status:decision,treasuryTransferId:transfer.treasuryTransferId},context:{mode:'EXPLICIT',agencyId}});
      return {...transfer,agencyId};
    });
    if(!result.duplicate){
      emitPartsTransitChanged(result.agencyId);
      if(result.treasuryTransferId)emitToDomainAgenciesAndGlobals('treasury',[result.agencyId],'treasury:movement-posted',{transferId:result.treasuryTransferId});
    }
    res.json(result);
  }));
}
