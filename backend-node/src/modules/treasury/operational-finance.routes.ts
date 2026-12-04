import {Router,type Request} from 'express';
import {unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {query} from '../../config/database.js';
import {asyncHandler} from '../../middleware/error-handler.js';
import {HttpError} from '../../shared/http-error.js';
import {requireAnyAgencyPermission,requireAgencyPermission,withCurrentAgencyAuthorizationRetry} from '../rbac/agency-authorization.js';
import {writeAudit} from '../activity/audit-writer.js';
import {createSavCashAccount,saveOperationalRoute,operationalPaymentDestination,operationalMethodBalance,lockOperationalAgency,type OperationalDomain,type Custody,type FundKind} from './operational-finance.service.js';
import {postMovement} from './treasury.service.js';
import {documentMultipart,type MultipartRequest} from '../documents/document-multipart.js';
import {documentHash,storeDocument,validateDocumentFile} from '../documents/document-storage.js';
import {pageMeta,paged,standardPageRequest} from '../../shared/pagination.js';
import {financialEventLabel,financialDirectionLabel} from '../../shared/business-labels.js';

export const operationalFinanceRouter=Router();
const id=(value:unknown)=>{const result=String(value??'');if(!/^[1-9]\d*$/.test(result))throw new HttpError(400,'Identifiant invalide');return result};
function domainFor(r:Request):OperationalDomain{
  const domain=String(r.params.domain??'').toUpperCase();
  if(domain!=='SAV'&&domain!=='PARTS')throw new HttpError(404,'Service financier introuvable');
  return domain;
}
function agencyFor(r:Request,permission:string){
  if(r.agencyRbac?.permissions.get(permission)!=='AGENCY'||!r.agencyRbac.activeAgencyId)throw new HttpError(403,'Permission financière de l’agence requise');
  return String(r.agencyRbac.activeAgencyId);
}

operationalFinanceRouter.post('/sav/transit/configuration',requireAgencyPermission('service.transit.configure'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.configure');
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const created=await createSavCashAccount(c,agencyId,r.user!.sub);
    if(!created.duplicate)await writeAudit(c,r,{module:'service',entityType:'agency',entityId:agencyId,action:'sav.transit.configured',newValues:{treasuryAccountId:created.id},context:{mode:'EXPLICIT',agencyId}});
    return created;
  });
  res.status(result.duplicate?200:201).json(result);
}));

operationalFinanceRouter.get('/operational-finance/:domain/routes',requireAnyAgencyPermission(['service.transit.view','parts.transit.view']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,domain==='SAV'?'service.transit.view':'parts.transit.view');
  const routes=await query<RowDataPacket[]>(`SELECT r.id,r.payment_method_id paymentMethodId,pm.name paymentMethodName,r.treasury_account_id treasuryAccountId,ta.name accountName,r.custody,r.fund_kind fundKind,r.is_active isActive
    FROM operational_payment_routes r JOIN payment_methods pm ON pm.id=r.payment_method_id JOIN treasury_accounts ta ON ta.id=r.treasury_account_id WHERE r.agency_id=? AND r.domain=? ORDER BY pm.name`,[agencyId,domain]);
  const methods=await query<RowDataPacket[]>('SELECT id,name,code FROM payment_methods WHERE is_active=TRUE ORDER BY name');
  const accounts=await query<RowDataPacket[]>(`SELECT ta.id,ta.name,ta.code,ta.account_type accountType,ta.currency_code currencyCode
    FROM treasury_accounts ta JOIN agencies a ON a.concession_id=ta.concession_id
    WHERE a.id=? AND ta.is_active=TRUE AND (ta.agency_id IS NULL OR ta.agency_id=a.id) ORDER BY ta.name`,[agencyId]);
  res.json({routes,methods,accounts});
}));

operationalFinanceRouter.post('/operational-finance/:domain/routes',requireAnyAgencyPermission(['service.transit.configure','parts.transit.configure']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),permission=domain==='SAV'?'service.transit.configure':'parts.transit.configure',agencyId=agencyFor(r,permission);
  const custody=String(r.body.custody),fundKind=String(r.body.fundKind);
  if(!['SERVICE','CENTRAL'].includes(custody)||!['CASH','CHEQUE','ELECTRONIC','BANK','OTHER'].includes(fundKind))throw new HttpError(400,'Nature ou destination financière invalide');
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const saved=await saveOperationalRoute(c,{agencyId,domain,methodId:id(r.body.paymentMethodId),accountId:id(r.body.treasuryAccountId),custody:custody as Custody,fundKind:fundKind as FundKind,actorId:r.user!.sub});
    await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'operational_payment_route',entityId:saved.id,action:'operational.payment_route.saved',newValues:{domain,agencyId,paymentMethodId:r.body.paymentMethodId,treasuryAccountId:r.body.treasuryAccountId,custody,fundKind},context:{mode:'EXPLICIT',agencyId}});
    return saved;
  });
  res.status(result.updated?200:201).json(result);
}));

const expensePermission=(domain:OperationalDomain)=>domain==='SAV'?'service.transit.expense':'parts.transit.expense';
const viewPermission=(domain:OperationalDomain)=>domain==='SAV'?'service.transit.view':'parts.transit.view';
const mandatoryText=(value:unknown,label:string,max:number)=>{const result=String(value??'').trim();if(!result||result.length>max)throw new HttpError(400,`${label} obligatoire ou trop long`);return result};
const expenseAmount=(value:unknown)=>{const number=Number(value),cents=Math.round(number*100);if(!Number.isSafeInteger(cents)||cents<=0||Math.abs(number*100-cents)>0.000001)throw new HttpError(400,'Montant de dépense invalide');return cents/100};

operationalFinanceRouter.post('/operational-finance/:domain/expense-attachments',requireAnyAgencyPermission(['service.transit.expense','parts.transit.expense']),documentMultipart,asyncHandler(async(r:MultipartRequest,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,expensePermission(domain)),file=r.documentFile;
  if(!file)throw new HttpError(400,'Justificatif obligatoire');
  validateDocumentFile(file);
  const [reference]=await query<RowDataPacket[]>("SELECT c.id category_id,t.id type_id,t.name type_name FROM document_categories c JOIN document_types t ON t.category_id=c.id WHERE t.code='JUSTIFICATIF_DE_DEPENSE' AND c.is_active=TRUE AND t.is_active=TRUE ORDER BY (c.code='JUSTIFICATIFS_FINANCIERS') DESC LIMIT 1");
  if(!reference)throw new HttpError(409,'Type de justificatif de dépense non configuré');
  const stored=await storeDocument(file,agencyId);
  try{
    const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
      const agency=await lockOperationalAgency(c,agencyId),[created]=await c.execute<ResultSetHeader>(`INSERT INTO documents(uploaded_by,origin,source_key,title,category_id,document_type,document_type_id,document_date,description,file_name,file_url,mime_type,file_size,version,agency_id,concession_id,is_archived,file_hash)
        VALUES(?,'manual',?,?,?,?,?,CURDATE(),?,?,?,?,?,1,?,?,FALSE,?)`,[r.user!.sub,`op-expense-staged:${domain}:${randomUUID()}`,`Justificatif de dépense ${domain==='SAV'?'SAV':'Magasin'}`,reference.category_id,reference.type_name,reference.type_id,'Justificatif déposé pour une dépense opérationnelle',file.originalName,`ged:${stored.storageKey}`,file.mimeType,file.buffer.length,agencyId,agency.concession_id,documentHash(file.buffer)]);
      await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'document',entityId:String(created.insertId),action:'operational.expense_attachment.staged',newValues:{agencyId,domain},context:{mode:'EXPLICIT',agencyId}});
      return{id:String(created.insertId)};
    });
    res.status(201).json(result);
  }catch(error){await unlink(stored.absolute).catch(()=>undefined);throw error}
}));

operationalFinanceRouter.post('/operational-finance/:domain/expenses',requireAnyAgencyPermission(['service.transit.expense','parts.transit.expense']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,expensePermission(domain)),methodId=id(r.body.paymentMethodId),documentId=id(r.body.documentId),amount=expenseAmount(r.body.amount),key=mandatoryText(r.body.idempotencyKey,'Clé d’idempotence',120),nature=mandatoryText(r.body.nature,'Nature de dépense',120),beneficiary=mandatoryText(r.body.beneficiary,'Bénéficiaire',255),reason=mandatoryText(r.body.reason,'Motif',1000),notes=String(r.body.notes??'').trim().slice(0,5000);
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const agency=await lockOperationalAgency(c,agencyId),[previous]=await c.execute<RowDataPacket[]>('SELECT id,amount,document_id,payment_method_id,nature,beneficiary,reason,notes FROM operational_expenses WHERE agency_id=? AND domain=? AND idempotency_key=? FOR UPDATE',[agencyId,domain,key]);
    if(previous[0]){
      if(Number(previous[0].amount)!==amount||String(previous[0].document_id)!==documentId||String(previous[0].payment_method_id)!==methodId||String(previous[0].nature)!==nature||String(previous[0].beneficiary)!==beneficiary||String(previous[0].reason)!==reason||String(previous[0].notes??'')!==notes)throw new HttpError(409,'Cette clé appartient à une autre dépense');
      return{id:String(previous[0].id),duplicate:true};
    }
    const route=await operationalPaymentDestination(c,{agencyId,domain,methodId,currencyCode:String(agency.currency_code)});
    if(route.custody!=='SERVICE')throw new HttpError(409,'Ce moyen ne détient pas de fonds dans la caisse opérationnelle');
    if(Math.round((await operationalMethodBalance(c,String(route.treasury_account_id),methodId))*100)<Math.round(amount*100))throw new HttpError(409,'Fonds disponibles insuffisants pour ce moyen');
    const [documents]=await c.execute<RowDataPacket[]>(`SELECT id FROM documents WHERE id=? AND agency_id=? AND uploaded_by=? AND is_archived=FALSE AND entity_type IS NULL AND entity_id IS NULL FOR UPDATE`,[documentId,agencyId,r.user!.sub]);
    if(!documents[0])throw new HttpError(409,'Justificatif absent, déjà lié ou hors agence');
    const reference=`DEP-${domain}-${randomUUID().slice(0,12).toUpperCase()}`;
    const movementId=await postMovement(c,{accountId:String(route.treasury_account_id),direction:'OUT',amount,currencyCode:String(agency.currency_code),valueDate:new Date().toISOString().slice(0,10),description:`${nature} — ${reason}`,paymentMethodId:methodId,reference,counterparty:beneficiary,sourceType:'OPERATIONAL_EXPENSE',sourceId:reference,eventType:'POSTED',createdBy:r.user!.sub,operationalTransit:true});
    const [created]=await c.execute<ResultSetHeader>(`INSERT INTO operational_expenses(agency_id,domain,treasury_account_id,payment_method_id,amount,nature,beneficiary,reason,notes,reference,idempotency_key,document_id,treasury_movement_id,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,[agencyId,domain,route.treasury_account_id,methodId,amount,nature,beneficiary,reason,notes||null,reference,key,documentId,movementId,r.user!.sub]);
    await c.execute("UPDATE documents SET entity_type='operational_expense',entity_id=? WHERE id=?",[created.insertId,documentId]);
    await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'operational_expense',entityId:String(created.insertId),action:'operational.expense.posted',newValues:{agencyId,domain,amount,reference,treasuryMovementId:movementId,documentId},context:{mode:'EXPLICIT',agencyId}});
    return{id:String(created.insertId),reference,movementId,duplicate:false};
  });
  res.status(result.duplicate?200:201).json(result);
}));

operationalFinanceRouter.get('/operational-finance/:domain/expenses',requireAnyAgencyPermission(['service.transit.view','parts.transit.view']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,viewPermission(domain)),requested=standardPageRequest(r.query),from='FROM operational_expenses e JOIN payment_methods pm ON pm.id=e.payment_method_id JOIN users u ON u.id=e.created_by WHERE e.agency_id=? AND e.domain=?';
  const [count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,[agencyId,domain]),meta=pageMeta(count?.total,requested),items=await query<RowDataPacket[]>(`SELECT e.id,e.reference,e.amount,e.nature,e.beneficiary,e.reason,e.notes,e.document_id documentId,e.created_at createdAt,pm.name paymentMethodName,CONCAT_WS(' ',u.first_name,u.last_name) actorName ${from} ORDER BY e.created_at DESC,e.id DESC LIMIT ? OFFSET ?`,[agencyId,domain,meta.pageSize,meta.offset]);
  res.json(paged(items,count?.total,meta));
}));

operationalFinanceRouter.get('/operational-finance/:domain/movements',requireAnyAgencyPermission(['service.transit.view','parts.transit.view']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,viewPermission(domain)),requested=standardPageRequest(r.query);
  const search=String(r.query.search??'').trim().slice(0,120),sourceType=String(r.query.sourceType??'').trim();
  if(sourceType&&!['PAYMENT','PAYMENT_REFUND','PAYMENT_CANCELLATION','OPERATIONAL_EXPENSE','OPERATIONAL_TRANSFER','BUDGET_EXPENSE_DISBURSEMENT'].includes(sourceType))throw new HttpError(400,'Type de mouvement invalide');
  const date=(value:unknown)=>{const text=String(value??'').trim();if(!text)return'';const parsed=new Date(`${text}T00:00:00Z`);if(!/^\d{4}-\d{2}-\d{2}$/.test(text)||Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==text)throw new HttpError(400,'Date de mouvement invalide');return text};
  const from=date(r.query.from),to=date(r.query.to);
  if(from&&to&&from>to)throw new HttpError(400,'La date de début dépasse la date de fin');
  const constraints=[`((ta.agency_id=? AND (EXISTS(SELECT 1 FROM operational_payment_routes route WHERE route.agency_id=? AND route.domain=? AND route.custody='SERVICE' AND route.treasury_account_id=tm.account_id)
    OR EXISTS(SELECT 1 FROM ${domain==='SAV'?'sav_transit_accounts':'parts_transit_accounts'} cash WHERE cash.agency_id=? AND cash.treasury_account_id=tm.account_id)))
    OR EXISTS(SELECT 1 FROM operational_transfer_postings received WHERE received.receipt_movement_id=tm.id AND received.agency_id=? AND received.domain=?))`];
  const params:unknown[]=[agencyId,agencyId,domain,agencyId,agencyId,domain];
  if(search){constraints.push('(tm.reference LIKE ? OR tm.description LIKE ? OR tm.source_id LIKE ?)');params.push(...Array(3).fill(`%${search}%`))}
  if(sourceType){constraints.push('tm.source_type=?');params.push(sourceType)}
  if(from){constraints.push('tm.value_date>=?');params.push(from)}
  if(to){constraints.push('tm.value_date<=?');params.push(to)}
  const fromSql=`FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id WHERE ${constraints.join(' AND ')}`;
  const [count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${fromSql}`,params),meta=pageMeta(count?.total,requested);
  const rows=await query<RowDataPacket[]>(`SELECT tm.id,tm.reference,tm.value_date valueDate,tm.created_at createdAt,tm.description,tm.source_type sourceType,tm.event_type eventType,
    tm.direction,tm.amount,tm.currency_code currencyCode,tm.status,COALESCE(tm.counterparty,destination.name) counterparty,ta.name accountName,
    pm.name paymentMethodName,CONCAT_WS(' ',u.first_name,u.last_name) actorName,oe.document_id documentId
    FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id
    LEFT JOIN payment_methods pm ON pm.id=tm.payment_method_id LEFT JOIN users u ON u.id=tm.created_by
    LEFT JOIN operational_expenses oe ON oe.treasury_movement_id=tm.id
    LEFT JOIN operational_transfer_postings posting ON tm.id IN(posting.departure_movement_id,posting.receipt_movement_id,posting.return_movement_id)
    LEFT JOIN treasury_accounts destination ON destination.id=posting.destination_account_id
    WHERE ${constraints.join(' AND ')} ORDER BY tm.value_date DESC,tm.id DESC LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
  res.json(paged(rows.map(row=>({id:String(row.id),reference:row.reference??'—',valueDate:row.valueDate,createdAt:row.createdAt,
    nature:row.sourceType==='OPERATIONAL_TRANSFER'?({DEPARTED:'Départ de transfert',RECEIVED:'Réception de transfert',CANCELLED:'Restitution de transfert'}[String(row.eventType)]??financialEventLabel(row.sourceType)):financialEventLabel(row.sourceType),
    origin:row.accountName,description:row.description,paymentMethodName:row.paymentMethodName,direction:financialDirectionLabel(row.direction),amount:Number(row.amount),currencyCode:row.currencyCode,status:'Enregistré',counterparty:row.counterparty,actorName:row.actorName,documentId:row.documentId?String(row.documentId):null})),count?.total,meta));
}));
