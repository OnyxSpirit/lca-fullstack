import {Router,type Request} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import ExcelJS from 'exceljs';
import {query} from '../../config/database.js';
import {asyncHandler} from '../../middleware/error-handler.js';
import {requireAgencyPermission} from '../rbac/agency-authorization.js';
import {HttpError} from '../../shared/http-error.js';
import {pageMeta,standardPageRequest} from '../../shared/pagination.js';
import {financialCsv,type CsvValue} from '../reports/report.csv.js';

export const partJournalRouter=Router();
export const partJournalLabels:Record<string,string>={
 STOCK_PURCHASE:'Entrée de stock',STOCK_SALE:'Sortie de stock',STOCK_REPAIR_ORDER:'Livraison atelier',STOCK_INTERNAL_DELIVERY:'Sortie vers l’atelier',STOCK_SAV_RETURN:'Retour de l’atelier',STOCK_TRANSFER_IN:'Transfert entrant',STOCK_TRANSFER_OUT:'Transfert sortant',STOCK_RETURN:'Retour de pièce',STOCK_SALE_RETURN:'Retour de vente',STOCK_INVENTORY:'Inventaire',STOCK_ADJUSTMENT:'Ajustement de stock',STOCK_RESERVATION:'Réservation',STOCK_RELEASE:'Libération de réservation',STOCK_INITIAL:'Stock initial',
 QUOTE_CREATED:'Devis créé',QUOTE_REVISED:'Devis révisé',QUOTE_ISSUED:'Devis émis',QUOTE_ACCEPTED:'Devis accepté',QUOTE_REFUSED:'Devis refusé',SALE_CREATED:'Vente directe facturée',SALE_RELEASED:'Vente remise',ORDER_RESERVED:'Commande client réservée',ORDER_DELIVERED:'Commande client livrée',INVOICE_ISSUED:'Facture Magasin émise',PAYMENT_RECEIVED:'Encaissement',PAYMENT_CANCELLED:'Encaissement annulé',PAYMENT_REFUNDED:'Encaissement remboursé',DIRECT_PURCHASE:'Achat direct',DIRECT_RECEIPT:'Réception d’achat direct',PURCHASE_ORDER:'Commande fournisseur',PURCHASE_RECEIPT:'Réception fournisseur',SUPPLIER_INVOICE:'Facture fournisseur',EXPENSE:'Dépense Magasin',TRANSFER_STARTED:'Transfert initié',TRANSFER_DECIDED:'Décision de transfert',SALE_RETURN:'Retour de vente déclaré',SALE_RETURN_DECIDED:'Retour de vente décidé',SAV_PRICING_REQUEST:'Demande de chiffrage SAV',SAV_PRICING_RETURNED:'Chiffrage transmis au SAV',SAV_INTERNAL_REQUEST:'Demande de pièces SAV',SAV_INTERNAL_DELIVERY:'Livraison de pièces au SAV',SAV_INTERNAL_RETURN:'Retour de pièce SAV',SAV_RESERVATION:'Réservation pour le SAV',TRANSIT_RECOVERY:'Régularisation de transfert',
};
const label=(type:unknown)=>partJournalLabels[String(type)]??'Opération Magasin';
const statusLabels:Record<string,string>={DRAFT:'Brouillon',ISSUED:'Émis',ACCEPTED:'Accepté',REFUSED:'Refusé',OPEN:'Ouvert',PARTIALLY_DELIVERED:'Partiellement livré',DELIVERED:'Livré',CANCELLED:'Annulé',CONFIRMED:'Confirmé',PAID:'Réglé',PARTIALLY_PAID:'Partiellement réglé',OVERDUE:'Échu',PENDING:'En attente',IN_PROGRESS:'En cours',RETURNED:'Transmis',SUPERSEDED:'Remplacé',RESERVED:'Réservé',CONSUMED:'Consommé',RELEASED:'Libéré',RECEIVED:'Réceptionné',PARTIALLY_RECEIVED:'Partiellement réceptionné',EN_ATTENTE_RECEPTION:'En attente de réception',CONFIRME:'Confirmé',REFUSE:'Refusé',ANNULE:'Annulé',REFUND:'Remboursement',CANCELLATION:'Annulation',RESTOCKED:'Réintégré au stock',QUARANTINED:'Mis en quarantaine',SUPPLIER_RETURN:'Retourné au fournisseur',SCRAPPED:'Mis au rebut',EXCHANGED:'Échangé',DECLARED:'Déclaré',HANDED_OVER:'Remis',DISPATCHED:'Expédié',DISPUTED:'Écart signalé'};
const statusLabel=(value:unknown)=>value==null?'':statusLabels[String(value).toUpperCase()]??'Statut non renseigné';
const entityLabels:Record<string,string>={part:'Pièce',quotation:'Devis Magasin',sale:'Vente directe',invoice:'Facture Magasin',purchase:'Achat direct',purchase_order:'Commande fournisseur',supplier_invoice:'Facture fournisseur',transit:'Transit Magasin',sav_pricing:'Chiffrage SAV',sav_request:'Demande de pièces SAV'};
const dossierLabel=(row:RowDataPacket)=>row.entity_type&&row.entity_id?`${entityLabels[String(row.entity_type)]??'Dossier'} ${row.entity_id}`:'';
export const partJournalDateLabel=(value:unknown)=>{
 if(value==null)return '';
 const raw=String(value),instant=/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)?`${raw.replace(' ','T')}Z`:raw;
 return new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Brazzaville',dateStyle:'short',timeStyle:'medium'}).format(new Date(instant));
};
const text=(value:unknown,limit=120)=>String(value??'').trim().slice(0,limit);
function agency(request:Request,permission:'parts.journal.view'|'parts.journal.export'){
 const current=String(request.agencyRbac?.activeAgencyId??'');
 if(!current||request.agencyRbac?.permissions.get(permission)!=='AGENCY')throw new HttpError(403,'Périmètre du journal Magasin insuffisant');
 const requested=text(request.query.agencyId,30);
 if(requested&&requested!==current)throw new HttpError(403,"L’agence demandée n’est pas l’agence active");
 return current;
}
function journalSql(request:Request){
 const can=(code:string)=>request.agencyRbac?.permissions.get(code)==='AGENCY',sources:string[]=[];
 const add=(allowed:boolean,sql:string)=>{if(allowed)sources.push(sql)};
 add(can('parts.stock.view'),`SELECT m.moved_at occurred_at,CONCAT('STOCK_',UPPER(m.movement_type)) event_type,CONCAT('MVT-PR-',m.id) reference,CONCAT(p.reference,' — ',p.name) description,m.quantity quantity,IF(m.unit_cost IS NULL,NULL,ABS(m.quantity)*m.unit_cost) amount,m.performed_by actor_id,m.agency_id,NULL status,'part' entity_type,m.part_id entity_id,m.id source_id FROM part_movements m JOIN parts p ON p.id=m.part_id`);
 if(can('parts.quotation.view')){
  add(true,`SELECT q.created_at,IF(q.quotation_number REGEXP '-R[0-9]+$','QUOTE_REVISED','QUOTE_CREATED'),q.quotation_number,IF(q.quotation_number REGEXP '-R[0-9]+$','Révision du devis Magasin','Devis Magasin créé'),NULL,q.total,q.created_by,q.agency_id,q.status,'quotation',q.id,q.id FROM part_quotations q`);
  add(true,`SELECT q.issued_at,'QUOTE_ISSUED',q.quotation_number,'Devis Magasin émis',NULL,q.total,q.created_by,q.agency_id,q.status,'quotation',q.id,q.id FROM part_quotations q WHERE q.issued_at IS NOT NULL`);
  add(true,`SELECT q.accepted_at,'QUOTE_ACCEPTED',q.quotation_number,'Acceptation du devis Magasin',NULL,q.total,q.accepted_by,q.agency_id,q.status,'quotation',q.id,q.id FROM part_quotations q WHERE q.accepted_at IS NOT NULL`);
  add(true,`SELECT q.refused_at,'QUOTE_REFUSED',q.quotation_number,COALESCE(q.refusal_reason,'Devis refusé'),NULL,q.total,NULL,q.agency_id,q.status,'quotation',q.id,q.id FROM part_quotations q WHERE q.refused_at IS NOT NULL`);
  add(true,`SELECT r.created_at,'ORDER_RESERVED',o.order_number,'Réservation pour commande client',r.quantity,NULL,r.created_by,o.agency_id,r.status,'quotation',o.quotation_id,r.id FROM part_customer_order_reservations r JOIN part_customer_order_items oi ON oi.id=r.customer_order_item_id JOIN part_customer_orders o ON o.id=oi.customer_order_id`);
  add(true,`SELECT d.delivered_at,'ORDER_DELIVERED',d.delivery_number,CONCAT('Commande ',o.order_number),NULL,NULL,d.delivered_by,o.agency_id,o.status,'quotation',o.quotation_id,d.id FROM part_customer_order_deliveries d JOIN part_customer_orders o ON o.id=d.customer_order_id`);
 }
 add(can('parts.sav_pricing.view'),`SELECT q.created_at,'SAV_PRICING_REQUEST',q.request_number,'Demande de chiffrage de pièces',NULL,NULL,q.created_by,q.agency_id,q.status,'sav_pricing',q.id,q.id FROM sav_pricing_requests q`);
 add(can('parts.sav_pricing.view'),`SELECT q.returned_at,'SAV_PRICING_RETURNED',q.request_number,'Chiffrage de pièces transmis',NULL,NULL,q.returned_by,q.agency_id,q.status,'sav_pricing',q.id,q.id FROM sav_pricing_requests q WHERE q.returned_at IS NOT NULL`);
 add(can('parts.internal_request.view'),`SELECT r.created_at,'SAV_INTERNAL_REQUEST',r.request_number,CONCAT('Ordre de réparation ',ro.order_number),NULL,NULL,r.created_by,r.agency_id,r.status,'sav_request',r.id,r.id FROM sav_part_requests r JOIN repair_orders ro ON ro.id=r.repair_order_id`);
 add(can('parts.internal_request.view'),`SELECT d.handed_over_at,'SAV_INTERNAL_DELIVERY',d.delivery_number,r.request_number,NULL,NULL,d.handed_over_by,d.agency_id,d.status,'sav_request',r.id,d.id FROM sav_part_delivery_notes d JOIN sav_part_requests r ON r.id=d.request_id`);
 add(can('parts.internal_request.view'),`SELECT ret.declared_at,'SAV_INTERNAL_RETURN',ret.return_number,ret.reason,ret.quantity,NULL,ret.declared_by,r.agency_id,ret.status,'sav_request',r.id,ret.id FROM sav_part_returns ret JOIN sav_part_delivery_items di ON di.id=ret.delivery_item_id JOIN sav_part_request_items ri ON ri.id=di.request_item_id JOIN sav_part_requests r ON r.id=ri.request_id`);
 add(can('parts.stock.view'),`SELECT pr.created_at,'SAV_RESERVATION',ro.order_number,CONCAT('Pièce ',p.reference),pr.quantity,NULL,pr.created_by,pr.agency_id,pr.status,'part',pr.part_id,pr.id FROM part_reservations pr JOIN repair_orders ro ON ro.id=pr.repair_order_id JOIN parts p ON p.id=pr.part_id`);
 const sale=can('parts.sale.view');
 add(sale,`SELECT ps.created_at,'SALE_CREATED',ps.sale_number,'Vente directe et facture associée',NULL,ps.total,ps.created_by,ps.agency_id,ps.status,'sale',ps.id,ps.id FROM part_sales ps`);
 add(sale,`SELECT ps.released_at,'SALE_RELEASED',ps.sale_number,'Remise physique des pièces',NULL,ps.total,ps.released_by,ps.agency_id,ps.status,'sale',ps.id,ps.id FROM part_sales ps WHERE ps.released_at IS NOT NULL`);
 add(sale,`SELECT ret.created_at,'SALE_RETURN',ret.return_number,ret.reason,ret.quantity,NULL,ret.created_by,ps.agency_id,ret.decision,'sale',ps.id,ret.id FROM part_sale_returns ret JOIN part_sale_items si ON si.id=ret.part_sale_item_id JOIN part_sales ps ON ps.id=si.part_sale_id`);
 add(sale,`SELECT ret.decided_at,'SALE_RETURN_DECIDED',ret.return_number,ret.decision_reason,ret.quantity,ret.financial_amount,ret.decided_by,ps.agency_id,ret.decision,'sale',ps.id,ret.id FROM part_sale_returns ret JOIN part_sale_items si ON si.id=ret.part_sale_item_id JOIN part_sales ps ON ps.id=si.part_sale_id WHERE ret.decided_at IS NOT NULL`);
 const partsInvoices=`FROM invoices i LEFT JOIN part_sales ps ON ps.invoice_id=i.id AND ps.agency_id=i.agency_id LEFT JOIN part_customer_orders o ON i.idempotency_key=CONCAT('part-order:',o.id) AND o.agency_id=i.agency_id WHERE i.invoice_type='parts' AND (ps.id IS NOT NULL OR o.id IS NOT NULL)`;
 add(sale,`SELECT i.issue_date,'INVOICE_ISSUED',i.invoice_number,COALESCE(ps.sale_number,o.order_number),NULL,i.total,i.created_by,i.agency_id,i.status,'invoice',i.id,i.id ${partsInvoices}`);
 add(sale,`SELECT p.payment_date,'PAYMENT_RECEIVED',p.payment_number,i.invoice_number,NULL,p.amount,p.received_by,i.agency_id,p.status,'invoice',i.id,p.id FROM payments p JOIN invoices i ON i.id=p.invoice_id LEFT JOIN part_sales ps ON ps.invoice_id=i.id AND ps.agency_id=i.agency_id LEFT JOIN part_customer_orders o ON i.idempotency_key=CONCAT('part-order:',o.id) AND o.agency_id=i.agency_id WHERE i.invoice_type='parts' AND (ps.id IS NOT NULL OR o.id IS NOT NULL)`);
 add(sale,`SELECT pc.cancelled_at,'PAYMENT_CANCELLED',p.payment_number,pc.reason,NULL,p.amount,pc.cancelled_by,i.agency_id,'CANCELLED','invoice',i.id,pc.id FROM payment_cancellations pc JOIN payments p ON p.id=pc.payment_id JOIN invoices i ON i.id=pc.invoice_id LEFT JOIN part_sales ps ON ps.invoice_id=i.id AND ps.agency_id=i.agency_id LEFT JOIN part_customer_orders o ON i.idempotency_key=CONCAT('part-order:',o.id) AND o.agency_id=i.agency_id WHERE i.invoice_type='parts' AND (ps.id IS NOT NULL OR o.id IS NOT NULL)`);
 add(sale,`SELECT pr.refunded_at,'PAYMENT_REFUNDED',p.payment_number,pr.reason,NULL,pr.amount,pr.refunded_by,i.agency_id,'REFUNDED','invoice',i.id,pr.id FROM payment_refunds pr JOIN payments p ON p.id=pr.payment_id JOIN invoices i ON i.id=pr.invoice_id LEFT JOIN part_sales ps ON ps.invoice_id=i.id AND ps.agency_id=i.agency_id LEFT JOIN part_customer_orders o ON i.idempotency_key=CONCAT('part-order:',o.id) AND o.agency_id=i.agency_id WHERE i.invoice_type='parts' AND (ps.id IS NOT NULL OR o.id IS NOT NULL)`);
 add(can('parts.direct_purchase.view'),`SELECT dp.created_at,'DIRECT_PURCHASE',dp.purchase_number,dp.seller_name,NULL,dp.total,dp.created_by,dp.agency_id,dp.status,'purchase',dp.id,dp.id FROM part_direct_purchases dp`);
 add(can('parts.direct_purchase.view'),`SELECT dr.received_at,'DIRECT_RECEIPT',dr.receipt_number,dp.purchase_number,dr.quantity,NULL,dr.received_by,dp.agency_id,dp.status,'purchase',dp.id,dr.id FROM part_direct_purchase_receipts dr JOIN part_direct_purchases dp ON dp.id=dr.direct_purchase_id`);
 add(can('parts.purchase_order.view'),`SELECT po.created_at,'PURCHASE_ORDER',po.order_number,'Commande fournisseur',NULL,po.total,po.created_by,po.agency_id,po.status,'purchase_order',po.id,po.id FROM purchase_orders po`);
 add(can('parts.purchase_order.view'),`SELECT rec.received_at,'PURCHASE_RECEIPT',rec.receipt_number,po.order_number,NULL,NULL,rec.received_by,rec.agency_id,po.status,'purchase_order',po.id,rec.id FROM purchase_order_receipts rec JOIN purchase_orders po ON po.id=rec.purchase_order_id`);
 add(can('supplier.invoice.view'),`SELECT si.created_at,'SUPPLIER_INVOICE',si.supplier_reference,'Facture fournisseur de pièces',NULL,si.total,si.created_by,si.agency_id,si.status,'supplier_invoice',si.id,si.id FROM supplier_invoices si WHERE si.invoice_kind='GOODS' AND (si.purchase_order_id IS NOT NULL OR si.purchase_receipt_id IS NOT NULL OR EXISTS(SELECT 1 FROM supplier_invoice_lines sil WHERE sil.supplier_invoice_id=si.id AND sil.part_id IS NOT NULL))`);
 add(can('parts.transit.view'),`SELECT e.created_at,'EXPENSE',e.reference,CONCAT(e.nature,' — ',e.beneficiary),NULL,e.amount,e.created_by,e.agency_id,'CONFIRME','transit',e.id,e.id FROM operational_expenses e WHERE e.domain='PARTS'`);
 add(can('parts.transit.view'),`SELECT t.initiated_at,'TRANSFER_STARTED',t.transfer_number,COALESCE(t.notes,'Transfert Magasin'),NULL,t.amount,t.initiated_by,t.agency_id,'EN_ATTENTE_RECEPTION','transit',t.id,t.id FROM parts_transit_transfers t`);
 add(can('parts.transit.view'),`SELECT t.decided_at,'TRANSFER_DECIDED',t.transfer_number,COALESCE(t.decision_reason,'Décision de transfert'),NULL,t.amount,t.decided_by,t.agency_id,t.status,'transit',t.id,t.id FROM parts_transit_transfers t WHERE t.decided_at IS NOT NULL`);
 add(can('parts.transit.view'),`SELECT rec.created_at,'TRANSIT_RECOVERY',t.transfer_number,'Régularisation de fonds transférés',NULL,rec.amount,NULL,t.agency_id,rec.event_kind,'transit',t.id,rec.id FROM parts_transit_recoveries rec JOIN parts_transit_transfers t ON t.id=rec.transfer_id`);
 if(!sources.length)return null;
 const headings="SELECT NULL occurred_at,NULL event_type,NULL reference,NULL description,NULL quantity,NULL amount,NULL actor_id,NULL agency_id,NULL status,NULL entity_type,NULL entity_id,NULL source_id WHERE FALSE";
 return `SELECT j.*,COALESCE(NULLIF(CONCAT_WS(' ',u.first_name,u.last_name),''),'Système') operator_name,a.name agency_name FROM (${headings} UNION ALL ${sources.join(' UNION ALL ')}) j JOIN agencies a ON a.id=j.agency_id LEFT JOIN users u ON u.id=j.actor_id`;
}
function filtered(request:Request,permission:'parts.journal.view'|'parts.journal.export'){
 const base=journalSql(request),where=['j.agency_id=?'],params:any[]=[agency(request,permission)];
 const search=text(request.query.search),type=text(request.query.type,80),from=text(request.query.from,10),to=text(request.query.to,10);
 if(from&&!/^\d{4}-\d{2}-\d{2}$/.test(from)||to&&!/^\d{4}-\d{2}-\d{2}$/.test(to)||from&&to&&from>to)throw new HttpError(400,'Période du journal invalide');
 if(type){if(!/^[A-Z0-9_]+$/.test(type)||!partJournalLabels[type])throw new HttpError(400,"Type d’opération invalide");where.push('j.event_type=?');params.push(type);}
 // Les horodatages sont stockés en UTC ; Brazzaville est à UTC+1 toute l'année.
 if(from){where.push('DATE(DATE_ADD(j.occurred_at,INTERVAL 1 HOUR))>=?');params.push(from);}if(to){where.push('DATE(DATE_ADD(j.occurred_at,INTERVAL 1 HOUR))<=?');params.push(to);}
 if(search){where.push('(j.reference LIKE ? OR j.description LIKE ? OR j.operator_name LIKE ?)');params.push(...Array(3).fill(`%${search}%`));}
 return{sql:base?`SELECT j.* FROM (${base}) j WHERE ${where.join(' AND ')}`:null,params};
}
partJournalRouter.get('/parts/journal',requireAgencyPermission('parts.journal.view'),asyncHandler(async(request,response)=>{
 const f=filtered(request,'parts.journal.view'),requested=standardPageRequest(request.query as Record<string,unknown>);
 if(!f.sql)return response.json({items:[],total:0,page:1,pageSize:requested.pageSize,totalPages:1});
 const[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total FROM (${f.sql}) t`,f.params),meta=pageMeta(count?.total,requested),items=await query<RowDataPacket[]>(`SELECT * FROM (${f.sql}) t ORDER BY occurred_at DESC,event_type DESC,source_id DESC LIMIT ? OFFSET ?`,[...f.params,meta.pageSize,meta.offset]);
 response.json({items:items.map(item=>({...item,event_label:label(item.event_type),status_label:statusLabel(item.status),dossier_label:dossierLabel(item)})),total:Number(count?.total??0),page:meta.page,pageSize:meta.pageSize,totalPages:meta.totalPages});
}));
partJournalRouter.get('/parts/journal/export',requireAgencyPermission('parts.journal.export'),asyncHandler(async(request,response)=>{
 const f=filtered(request,'parts.journal.export'),format=text(request.query.format,10).toLowerCase();if(!['csv','xlsx'].includes(format))throw new HttpError(400,"Format d’export invalide");
 const rows=f.sql?await query<RowDataPacket[]>(`SELECT * FROM (${f.sql}) t ORDER BY occurred_at DESC,event_type DESC,source_id DESC`,f.params):[];
 const headers=['Date et heure','Opération','Référence','Description','Quantité','Montant','Opérateur','Agence','Statut','Dossier associé'];
 const values=rows.map(row=>[partJournalDateLabel(row.occurred_at),label(row.event_type),row.reference,row.description,row.quantity,row.amount,row.operator_name,row.agency_name,statusLabel(row.status),dossierLabel(row)] as CsvValue[]);
 if(format==='csv'){response.setHeader('Content-Type','text/csv; charset=utf-8');response.setHeader('Content-Disposition','attachment; filename="journal-operations-magasin.csv"');return response.end(financialCsv([headers,...values]));}
 const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Journal des opérations');sheet.addRow(headers);for(const row of values)sheet.addRow(row.map((value,index)=>index===4||index===5?value==null?null:Number(value):value));sheet.getRow(1).font={bold:true};sheet.views=[{state:'frozen',ySplit:1}];sheet.autoFilter={from:'A1',to:'J1'};sheet.columns.forEach(column=>column.width=22);sheet.getColumn(5).numFmt='0.##';sheet.getColumn(6).numFmt='#,##0.00';response.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');response.setHeader('Content-Disposition','attachment; filename="journal-operations-magasin.xlsx"');response.end(Buffer.from(await book.xlsx.writeBuffer()));
}));
partJournalRouter.get('/parts/journal/print',requireAgencyPermission('parts.journal.export'),asyncHandler(async(request,response)=>{
 const f=filtered(request,'parts.journal.export'),rows=f.sql?await query<RowDataPacket[]>(`SELECT * FROM (${f.sql}) t ORDER BY occurred_at DESC,event_type DESC,source_id DESC`,f.params):[];
 const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
 const headers=['Date et heure','Opération','Référence','Description','Quantité','Montant','Opérateur','Agence','Statut','Dossier associé'];
 const body=rows.map(row=>`<tr>${[partJournalDateLabel(row.occurred_at),label(row.event_type),row.reference,row.description,row.quantity,row.amount,row.operator_name,row.agency_name,statusLabel(row.status),dossierLabel(row)].map(value=>`<td>${escape(value)}</td>`).join('')}</tr>`).join('');
 response.setHeader('Content-Type','text/html; charset=utf-8');response.setHeader('Content-Disposition','inline; filename="journal-operations-magasin.html"');
 response.send(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Journal des opérations Magasin</title></head><body><h1>Journal des opérations Magasin</h1><p>${rows.length} opération(s) — résultats filtrés</p><table border="1" cellspacing="0" cellpadding="4"><thead><tr>${headers.map(value=>`<th>${escape(value)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></body></html>`);
}));
