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
import {postMovement,postTreasuryTransfer} from './treasury.service.js';
import {archiveSavPartsInternalInvoice,archiveSavPartsInternalPayment,historicalBusinessPdf,requireBusinessArchive,savPartsInternalInvoiceSource,savPartsInternalPaymentSource} from '../documents/business-document.service.js';
import {documentMultipart,type MultipartRequest} from '../documents/document-multipart.js';
import {documentHash,storeDocument,validateDocumentFile} from '../documents/document-storage.js';
import {pageMeta,paged,standardPageRequest} from '../../shared/pagination.js';
import {financialEventLabel,financialDirectionLabel} from '../../shared/business-labels.js';
import {createOperationalCashBox,listOperationalCashBoxes,reactivateOperationalCashBox,retireOperationalCashBox,updateOperationalCashBox} from './operational-cash-boxes.service.js';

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
const cashManagePermission=(domain:OperationalDomain)=>domain==='SAV'?'service.transit.configure':'parts.transit.configure';
const cashRetirePermission=(domain:OperationalDomain)=>domain==='SAV'?'service.transit.cash.retire':'parts.transit.cash.retire';
const cashViewPermission=(domain:OperationalDomain)=>domain==='SAV'?'service.transit.view':'parts.transit.view';

operationalFinanceRouter.get('/operational-finance/:domain/cash-boxes',requireAnyAgencyPermission(['service.transit.view','parts.transit.view']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,cashViewPermission(domain));
  res.json(await withCurrentAgencyAuthorizationRetry(r,c=>listOperationalCashBoxes(c,agencyId,domain)));
}));
operationalFinanceRouter.post('/operational-finance/:domain/cash-boxes',requireAnyAgencyPermission(['service.transit.configure','parts.transit.configure']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,cashManagePermission(domain));
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const created=await createOperationalCashBox(c,{agencyId,domain,name:r.body.name,description:r.body.description,methodIds:r.body.paymentMethodIds,isActive:r.body.isActive,actorId:r.user!.sub});
    await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'operational_cash_box',entityId:created.id,action:'operational.cash_box.created',newValues:{agencyId,domain,treasuryAccountId:created.treasuryAccountId},context:{mode:'EXPLICIT',agencyId}});
    return created;
  });
  res.status(201).json(result);
}));
operationalFinanceRouter.patch('/operational-finance/:domain/cash-boxes/:id',requireAnyAgencyPermission(['service.transit.configure','parts.transit.configure']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,cashManagePermission(domain)),boxId=id(r.params.id);
  res.json(await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const updated=await updateOperationalCashBox(c,{agencyId,domain,boxId,name:r.body.name,description:r.body.description,methodIds:r.body.paymentMethodIds});
    await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'operational_cash_box',entityId:boxId,action:'operational.cash_box.updated',newValues:{agencyId,domain},context:{mode:'EXPLICIT',agencyId}});
    return updated;
  }));
}));
for(const action of ['deactivate','delete'] as const)operationalFinanceRouter.post(`/operational-finance/:domain/cash-boxes/:id/${action}`,requireAnyAgencyPermission(['service.transit.cash.retire','parts.transit.cash.retire']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,cashRetirePermission(domain)),boxId=id(r.params.id);
  res.json(await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const retired=await retireOperationalCashBox(c,{agencyId,domain,boxId,actorId:r.user!.sub,action});
    await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'operational_cash_box',entityId:boxId,action:`operational.cash_box.${action}`,newValues:{agencyId,domain,status:retired.status},context:{mode:'EXPLICIT',agencyId}});
    return retired;
  }));
}));
operationalFinanceRouter.post('/operational-finance/:domain/cash-boxes/:id/reactivate',requireAnyAgencyPermission(['service.transit.cash.retire','parts.transit.cash.retire']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,cashRetirePermission(domain)),boxId=id(r.params.id);
  res.json(await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const result=await reactivateOperationalCashBox(c,{agencyId,domain,boxId});
    await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'operational_cash_box',entityId:boxId,action:'operational.cash_box.reactivated',newValues:{agencyId,domain,status:result.status},context:{mode:'EXPLICIT',agencyId}});
    return result;
  }));
}));

operationalFinanceRouter.post('/sav/transit/configuration',requireAgencyPermission('service.transit.configure'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.configure');
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const created=await createSavCashAccount(c,agencyId,r.user!.sub);
    if(!created.duplicate)await writeAudit(c,r,{module:'service',entityType:'agency',entityId:agencyId,action:'sav.transit.configured',newValues:{treasuryAccountId:created.id},context:{mode:'EXPLICIT',agencyId}});
    return created;
  });
  res.status(result.duplicate?200:201).json(result);
}));

operationalFinanceRouter.get('/sav/internal-invoices',requireAgencyPermission('service.transit.view'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.view');
  const paginated=r.query.page!==undefined||r.query.pageSize!==undefined;
  const page=Number(r.query.page??1),pageSize=Number(r.query.pageSize??10);
  if(paginated&&(!Number.isSafeInteger(page)||page<1||![10,20,50,100].includes(pageSize)))throw new HttpError(400,'Pagination des factures internes invalide');
  const [count]=paginated?await query<RowDataPacket[]>('SELECT COUNT(*) total FROM sav_parts_internal_invoices WHERE agency_id=?',[agencyId]):[{total:0}];
  const total=Number(count.total),totalPages=Math.max(1,Math.ceil(total/pageSize)),currentPage=Math.min(page,totalPages);
  const rows=await query<RowDataPacket[]>(`SELECT i.id,i.invoice_number invoiceNumber,i.repair_order_id repairOrderId,ro.order_number orderNumber,i.status,i.total_ht totalHT,i.amount_paid amountPaid,i.balance_due balanceDue,i.issued_at issuedAt
    FROM sav_parts_internal_invoices i JOIN repair_orders ro ON ro.id=i.repair_order_id WHERE i.agency_id=? ORDER BY i.created_at DESC,i.id DESC LIMIT ? OFFSET ?`,[agencyId,paginated?pageSize:100,paginated?(currentPage-1)*pageSize:0]);
  const items=rows.map(row=>({...row,id:String(row.id),repairOrderId:String(row.repairOrderId)}));
  res.json(paginated?{items,page:currentPage,pageSize,total,totalPages}:items);
}));
operationalFinanceRouter.get('/sav/internal-invoices/payment-destinations',requireAgencyPermission('service.transit.internal_pay'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.internal_pay');
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>({sav:await listOperationalCashBoxes(c,agencyId,'SAV'),parts:await listOperationalCashBoxes(c,agencyId,'PARTS')}));
  res.json(result);
}));
operationalFinanceRouter.get('/sav/internal-invoices/:id',requireAgencyPermission('service.transit.view'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.view'),invoiceId=id(r.params.id);
  const [invoice]=await query<RowDataPacket[]>('SELECT * FROM sav_parts_internal_invoices WHERE id=? AND agency_id=?',[invoiceId,agencyId]);
  if(!invoice)throw new HttpError(404,'Facture interne introuvable');
  const [items,payments,deliveries]=await Promise.all([
    query<RowDataPacket[]>(`SELECT item.*,p.reference part_reference,p.name part_name,request.request_number FROM sav_parts_internal_invoice_items item JOIN parts p ON p.id=item.part_id JOIN sav_part_request_items ri ON ri.id=item.request_item_id JOIN sav_part_requests request ON request.id=ri.request_id WHERE item.invoice_id=? ORDER BY item.id`,[invoiceId]),
    query<RowDataPacket[]>('SELECT id,amount,reference,paid_at,receipt_document_id FROM sav_parts_internal_invoice_payments WHERE invoice_id=? ORDER BY id',[invoiceId]),
    query<RowDataPacket[]>(`SELECT dn.id,dn.delivery_number FROM sav_parts_internal_invoice_deliveries link JOIN sav_part_delivery_notes dn ON dn.id=link.delivery_id WHERE link.invoice_id=? ORDER BY dn.id`,[invoiceId]),
  ]);
  res.json({...invoice,id:invoiceId,items,payments,deliveries});
}));
operationalFinanceRouter.get('/sav/internal-invoices/:id/document',requireAgencyPermission('service.transit.view'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.view'),invoiceId=id(r.params.id);
  const [invoice]=await query<RowDataPacket[]>('SELECT invoice_number,status FROM sav_parts_internal_invoices WHERE id=? AND agency_id=?',[invoiceId,agencyId]);
  if(!invoice)throw new HttpError(404,'Facture interne introuvable');
  if(invoice.status==='DRAFT')throw new HttpError(409,'Facture interne encore en brouillon');
  const pdf=await historicalBusinessPdf(savPartsInternalInvoiceSource(invoiceId));
  if(!pdf)throw new HttpError(503,'Archive de la facture interne indisponible');
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="facture-interne-sav-magasin-${invoice.invoice_number}.pdf"`);res.send(pdf);
}));
operationalFinanceRouter.get('/sav/internal-invoices/:id/payments/:paymentId/document',requireAgencyPermission('service.transit.view'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.view'),invoiceId=id(r.params.id),paymentId=id(r.params.paymentId);
  const [payment]=await query<RowDataPacket[]>('SELECT p.id,i.invoice_number FROM sav_parts_internal_invoice_payments p JOIN sav_parts_internal_invoices i ON i.id=p.invoice_id WHERE p.id=? AND p.invoice_id=? AND i.agency_id=?',[paymentId,invoiceId,agencyId]);
  if(!payment)throw new HttpError(404,'Reçu de règlement interne introuvable');
  const pdf=await historicalBusinessPdf(savPartsInternalPaymentSource(paymentId));
  if(!pdf)throw new HttpError(503,'Archive du reçu interne indisponible');
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`inline; filename="recu-reglement-interne-${payment.invoice_number}-${paymentId}.pdf"`);res.send(pdf);
}));
operationalFinanceRouter.post('/sav/internal-invoices/:id/payments',requireAgencyPermission('service.transit.internal_pay'),asyncHandler(async(r,res)=>{
  const agencyId=agencyFor(r,'service.transit.internal_pay'),invoiceId=id(r.params.id),sourceBoxId=id(r.body.sourceCashBoxId),destinationBoxId=id(r.body.destinationCashBoxId),methodId=id(r.body.paymentMethodId),amount=expenseAmount(r.body.amount),key=mandatoryText(r.body.requestKey,'Clé de requête',120),reference=String(r.body.reference??'').trim().slice(0,120)||null;
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    await lockOperationalAgency(c,agencyId);
    const [invoices]=await c.execute<RowDataPacket[]>('SELECT * FROM sav_parts_internal_invoices WHERE id=? AND agency_id=? FOR UPDATE',[invoiceId,agencyId]),invoice=invoices[0];
    if(!invoice)throw new HttpError(404,'Facture interne introuvable');
    const [prior]=await c.execute<RowDataPacket[]>('SELECT * FROM sav_parts_internal_invoice_payments WHERE invoice_id=? AND request_key=? FOR UPDATE',[invoiceId,key]);
    if(prior[0]){
      if(String(prior[0].source_cash_box_id)!==sourceBoxId||String(prior[0].destination_cash_box_id)!==destinationBoxId||String(prior[0].payment_method_id)!==methodId||Math.abs(Number(prior[0].amount)-amount)>.001)throw new HttpError(409,'Clé de règlement déjà utilisée avec des paramètres différents');
      return{id:String(prior[0].id),invoiceId,duplicate:true};
    }
    if(invoice.status==='PAID'||amount>Number(invoice.balance_due)+.001)throw new HttpError(409,'Montant supérieur au reste à payer');
    const [boxes]=await c.execute<RowDataPacket[]>(`SELECT cb.id,cb.domain,cb.agency_id,ta.id account_id,ta.concession_id,ta.agency_id account_agency_id,ta.attachment_type,ta.is_active,ta.currency_code
      FROM operational_cash_boxes cb JOIN treasury_accounts ta ON ta.id=cb.treasury_account_id
      JOIN operational_cash_box_methods method ON method.cash_box_id=cb.id AND method.payment_method_id=?
      JOIN payment_methods pm ON pm.id=method.payment_method_id AND pm.is_active=TRUE
      WHERE cb.id IN (?,?) AND cb.agency_id=? AND cb.is_deleted=FALSE AND ta.is_active=TRUE ORDER BY ta.id FOR UPDATE`,[methodId,sourceBoxId,destinationBoxId,agencyId]);
    const source=boxes.find(box=>String(box.id)===sourceBoxId&&box.domain==='SAV'),destination=boxes.find(box=>String(box.id)===destinationBoxId&&box.domain==='PARTS');
    if(!source||!destination||String(source.account_id)===String(destination.account_id))throw new HttpError(409,'Caisses SAV et Magasin actives et compatibles obligatoires');
    const transferId=await postTreasuryTransfer(c,{source:{...source,id:source.account_id},destination:{...destination,id:destination.account_id},value:amount,valueDate:new Date().toISOString().slice(0,10),description:`Règlement interne SAV–Magasin ${invoice.invoice_number}`,reference:reference??`FI-${invoiceId}-${key}`,actorId:r.user!.sub,operationalTransit:true,paymentMethodId:methodId});
    const [created]=await c.execute<ResultSetHeader>('INSERT INTO sav_parts_internal_invoice_payments(invoice_id,source_cash_box_id,destination_cash_box_id,payment_method_id,treasury_transfer_id,amount,request_key,reference,paid_by) VALUES(?,?,?,?,?,?,?,?,?)',[invoiceId,sourceBoxId,destinationBoxId,methodId,transferId,amount,key,reference,r.user!.sub]);
    const paid=Math.round((Number(invoice.amount_paid)+amount)*100)/100,balance=Math.round((Number(invoice.total_ht)-paid)*100)/100;
    await c.execute("UPDATE sav_parts_internal_invoices SET status=?,amount_paid=?,balance_due=?,issued_at=COALESCE(issued_at,NOW()) WHERE id=?",[balance<=.001?'PAID':'PARTIALLY_PAID',paid,balance,invoiceId]);
    await writeAudit(c,r,{module:'service',entityType:'sav_parts_internal_invoice',entityId:invoiceId,action:'sav.internal_invoice.payment',newValues:{agencyId,paymentId:String(created.insertId),amount,transferId},context:{mode:'EXPLICIT',agencyId}});
    return{id:String(created.insertId),invoiceId,duplicate:false};
  });
  await requireBusinessArchive(savPartsInternalInvoiceSource(invoiceId),()=>archiveSavPartsInternalInvoice(invoiceId,r.user!.sub));
  await requireBusinessArchive(savPartsInternalPaymentSource(result.id),()=>archiveSavPartsInternalPayment(result.id,r.user!.sub));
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
  const domain=domainFor(r),agencyId=agencyFor(r,expensePermission(domain)),methodId=id(r.body.paymentMethodId),sourceAccountId=r.body.sourceAccountId?id(r.body.sourceAccountId):undefined,documentId=id(r.body.documentId),amount=expenseAmount(r.body.amount),key=mandatoryText(r.body.idempotencyKey,'Clé d’idempotence',120),nature=mandatoryText(r.body.nature,'Nature de dépense',120),beneficiary=mandatoryText(r.body.beneficiary,'Bénéficiaire',255),reason=mandatoryText(r.body.reason,'Motif',1000),notes=String(r.body.notes??'').trim().slice(0,5000),relatedType=String(r.body.relatedOperationType??''),relatedId=r.body.relatedOperationId?id(r.body.relatedOperationId):null;
  if(Boolean(relatedType)!==Boolean(relatedId)||relatedType&&!['QUOTE','REPAIR_ORDER','PURCHASE_ORDER','SUPPLIER_INVOICE'].includes(relatedType))throw new HttpError(400,'Opération associée invalide');
  const result=await withCurrentAgencyAuthorizationRetry(r,async c=>{
    const agency=await lockOperationalAgency(c,agencyId),[previous]=await c.execute<RowDataPacket[]>('SELECT id,amount,document_id,treasury_account_id,payment_method_id,nature,beneficiary,reason,notes,related_operation_type,related_operation_id FROM operational_expenses WHERE agency_id=? AND domain=? AND idempotency_key=? FOR UPDATE',[agencyId,domain,key]);
    if(previous[0]){
      if(Number(previous[0].amount)!==amount||String(previous[0].document_id)!==documentId||sourceAccountId&&String(previous[0].treasury_account_id)!==sourceAccountId||String(previous[0].payment_method_id)!==methodId||String(previous[0].nature)!==nature||String(previous[0].beneficiary)!==beneficiary||String(previous[0].reason)!==reason||String(previous[0].notes??'')!==notes||String(previous[0].related_operation_type??'')!==relatedType||String(previous[0].related_operation_id??'')!==String(relatedId??''))throw new HttpError(409,'Cette clé appartient à une autre dépense');
      return{id:String(previous[0].id),duplicate:true};
    }
    if(relatedId){
      const table=relatedType==='QUOTE'?(domain==='SAV'?'service_diagnostics':'part_quotations'):({REPAIR_ORDER:'repair_orders',PURCHASE_ORDER:'purchase_orders',SUPPLIER_INVOICE:'supplier_invoices'} as Record<string,string>)[relatedType];
      const [linked]=await c.execute<RowDataPacket[]>(`SELECT id FROM ${table} WHERE id=? AND agency_id=? FOR SHARE`,[relatedId,agencyId]);
      if(!linked[0])throw new HttpError(409,'Opération associée introuvable dans cette agence');
    }
    const route=await operationalPaymentDestination(c,{agencyId,domain,methodId,currencyCode:String(agency.currency_code),accountId:sourceAccountId});
    if(route.custody!=='SERVICE')throw new HttpError(409,'Ce moyen ne détient pas de fonds dans la caisse opérationnelle');
    if(Math.round((await operationalMethodBalance(c,String(route.treasury_account_id),methodId))*100)<Math.round(amount*100))throw new HttpError(409,'Fonds disponibles insuffisants pour ce moyen');
    const [documents]=await c.execute<RowDataPacket[]>(`SELECT id FROM documents WHERE id=? AND agency_id=? AND uploaded_by=? AND is_archived=FALSE AND entity_type IS NULL AND entity_id IS NULL FOR UPDATE`,[documentId,agencyId,r.user!.sub]);
    if(!documents[0])throw new HttpError(409,'Justificatif absent, déjà lié ou hors agence');
    const reference=`DEP-${domain}-${randomUUID().slice(0,12).toUpperCase()}`;
    const movementId=await postMovement(c,{accountId:String(route.treasury_account_id),direction:'OUT',amount,currencyCode:String(agency.currency_code),valueDate:new Date().toISOString().slice(0,10),description:`${nature} — ${reason}`,paymentMethodId:methodId,reference,counterparty:beneficiary,sourceType:'OPERATIONAL_EXPENSE',sourceId:reference,eventType:'POSTED',createdBy:r.user!.sub,operationalTransit:true});
    const [created]=await c.execute<ResultSetHeader>(`INSERT INTO operational_expenses(agency_id,domain,treasury_account_id,payment_method_id,amount,nature,beneficiary,reason,notes,reference,idempotency_key,document_id,treasury_movement_id,created_by,related_operation_type,related_operation_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,[agencyId,domain,route.treasury_account_id,methodId,amount,nature,beneficiary,reason,notes||null,reference,key,documentId,movementId,r.user!.sub,relatedType||null,relatedId]);
    await c.execute("UPDATE documents SET entity_type='operational_expense',entity_id=? WHERE id=?",[created.insertId,documentId]);
    await writeAudit(c,r,{module:domain==='SAV'?'service':'parts',entityType:'operational_expense',entityId:String(created.insertId),action:'operational.expense.posted',newValues:{agencyId,domain,amount,reference,treasuryMovementId:movementId,documentId},context:{mode:'EXPLICIT',agencyId}});
    return{id:String(created.insertId),reference,movementId,duplicate:false};
  });
  res.status(result.duplicate?200:201).json(result);
}));

operationalFinanceRouter.get('/operational-finance/:domain/expenses',requireAnyAgencyPermission(['service.transit.view','parts.transit.view']),asyncHandler(async(r,res)=>{
  const domain=domainFor(r),agencyId=agencyFor(r,viewPermission(domain)),requested=standardPageRequest(r.query),from='FROM operational_expenses e JOIN payment_methods pm ON pm.id=e.payment_method_id JOIN users u ON u.id=e.created_by WHERE e.agency_id=? AND e.domain=?';
  const [count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,[agencyId,domain]),meta=pageMeta(count?.total,requested),items=await query<RowDataPacket[]>(`SELECT e.id,e.reference,e.amount,e.nature,e.beneficiary,e.reason,e.notes,e.related_operation_type relatedOperationType,e.related_operation_id relatedOperationId,e.document_id documentId,e.created_at createdAt,pm.name paymentMethodName,CONCAT_WS(' ',u.first_name,u.last_name) actorName ${from} ORDER BY e.created_at DESC,e.id DESC LIMIT ? OFFSET ?`,[agencyId,domain,meta.pageSize,meta.offset]);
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
    OR EXISTS(SELECT 1 FROM ${domain==='SAV'?'sav_transit_accounts':'parts_transit_accounts'} cash WHERE cash.agency_id=? AND cash.treasury_account_id=tm.account_id)
    OR EXISTS(SELECT 1 FROM operational_cash_boxes box WHERE box.agency_id=? AND box.domain=? AND box.treasury_account_id=tm.account_id)))
    OR EXISTS(SELECT 1 FROM operational_transfer_postings received WHERE received.receipt_movement_id=tm.id AND received.agency_id=? AND received.domain=?))`];
  const params:unknown[]=[agencyId,agencyId,domain,agencyId,agencyId,domain,agencyId,domain];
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
