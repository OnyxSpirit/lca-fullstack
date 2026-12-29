import{randomUUID}from'node:crypto';
import{Router,type Request}from'express';
import type{PoolConnection,ResultSetHeader,RowDataPacket}from'mysql2/promise';
import{query}from'../../config/database.js';
import{asyncHandler}from'../../middleware/error-handler.js';
import{requireAgencyPermission as requirePermission,withCurrentAgencyAuthorization}from'../rbac/agency-authorization.js';
import{emitToAgency}from'../../realtime/socket.js';
import{HttpError}from'../../shared/http-error.js';
import{pageMeta,standardPageRequest,paged}from'../../shared/pagination.js';

import{lockPartStock}from'./part-stock.js';

export const directPartsPurchaseRouter=Router();
const directTransaction=<T>(request:Request,permission:string,work:(connection:PoolConnection)=>Promise<T>)=>withCurrentAgencyAuthorization(request,async(connection,context)=>{if(context.permissions.get(permission)!=='AGENCY'||String(context.activeAgencyId)!==String(request.user!.agencyId))throw new HttpError(403,'Permission achat direct insuffisante');return work(connection)});
const id=(v:unknown)=>{const x=String(v??'');if(!/^[1-9]\d*$/.test(x))throw new HttpError(400,'Identifiant invalide');return x};
const key=(v:unknown)=>{const x=String(v??'');if(!/^[A-Za-z0-9_-]{8,64}$/.test(x))throw new HttpError(400,'Clé de requête invalide');return x};
const text=(v:unknown,n=500)=>String(v??'').trim().slice(0,n);
const qty=(v:unknown)=>{const x=Number(v);if(!Number.isInteger(x)||x<=0)throw new HttpError(400,'Quantité entière positive requise');return x};
async function scope(r:Request,permission:string,agencyId:string){const s=r.rbac?.permissions.get(permission);if(s==='AGENCY'&&String(r.user!.agencyId)===agencyId)return;throw new HttpError(403,'Achat hors périmètre')}

directPartsPurchaseRouter.get('/part-direct-purchases/catalog-parts',requirePermission('parts.direct_purchase.create'),asyncHandler(async(r,res)=>{
 const agencyId=String(r.query.agencyId??r.user!.agencyId),search=text(r.query.search,120);await scope(r,'parts.direct_purchase.create',agencyId);
 const pattern=`%${search}%`;
 const rows=await query<RowDataPacket[]>(`SELECT id,reference,name,purchase_price purchasePriceHT FROM parts WHERE is_active=TRUE AND (reference LIKE ? OR name LIKE ?) ORDER BY name,id LIMIT 100`,[pattern,pattern]);
 res.json(rows);
}));

directPartsPurchaseRouter.get('/part-direct-purchases',requirePermission('parts.direct_purchase.view'),asyncHandler(async(r,res)=>{
 const agencyId=String(r.query.agencyId??r.user!.agencyId);await scope(r,'parts.direct_purchase.view',agencyId);
 const requested=standardPageRequest(r.query as Record<string,unknown>),where=['p.agency_id=?'],params:any[]=[agencyId],search=text(r.query.search,120),status=text(r.query.status,40),kind=text(r.query.purchaseKind,40),funding=text(r.query.fundingSource,40);
 if(search){where.push('(p.purchase_number LIKE ? OR p.seller_name LIKE ? OR s.name LIKE ? OR CONCAT_WS(\' \',u.first_name,u.last_name) LIKE ?)');const value=`%${search}%`;params.push(value,value,value,value)}
 if(status){where.push('p.status=?');params.push(status)}if(kind){where.push('p.purchase_kind=?');params.push(kind)}if(funding){where.push('p.funding_source=?');params.push(funding)}
 const orderColumns:Record<string,string>={date:'p.created_at',number:'p.purchase_number',seller:'p.seller_name',total:'p.total',status:'p.status'},sort=orderColumns[String(r.query.sortBy??'date')]??orderColumns.date,direction=String(r.query.sortOrder).toLowerCase()==='asc'?'ASC':'DESC',from=`FROM part_direct_purchases p LEFT JOIN suppliers s ON s.id=p.supplier_id LEFT JOIN users u ON u.id=p.agent_id WHERE ${where.join(' AND ')}`;
 const[count]=await query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`,params),meta=pageMeta(count?.total,requested),rows=await query<RowDataPacket[]>(`SELECT p.*,s.name supplier_name,CONCAT_WS(' ',u.first_name,u.last_name) agent_name,COALESCE((SELECT SUM(x.amount) FROM part_direct_purchase_settlements x JOIN treasury_movements tm ON tm.id=x.treasury_movement_id WHERE x.direct_purchase_id=p.id AND NOT EXISTS(SELECT 1 FROM treasury_movements rev WHERE rev.reversal_of_id=tm.id)),0) settled_amount ${from} ORDER BY ${sort} ${direction},p.id ${direction} LIMIT ? OFFSET ?`,[...params,meta.pageSize,meta.offset]);
 res.json(paged(rows.map(x=>({...x,total:Number(x.total),settled_amount:Number(x.settled_amount),balance_due:Math.max(0,Number(x.total)-Number(x.settled_amount))})),count?.total,meta));
}));

directPartsPurchaseRouter.get('/part-direct-purchases/receipt-locations',requirePermission('parts.direct_purchase.receive'),asyncHandler(async(r,res)=>{
 const agencyId=String(r.user!.agencyId);
 await scope(r,'parts.direct_purchase.receive',agencyId);
 const rows=await query<RowDataPacket[]>("SELECT id,name FROM locations WHERE agency_id=? AND type='warehouse' AND is_active=TRUE ORDER BY name,id",[agencyId]);
 res.json(rows.map(row=>({id:String(row.id),name:String(row.name)})));
}));

directPartsPurchaseRouter.get('/part-direct-purchases/:id',requirePermission('parts.direct_purchase.view'),asyncHandler(async(r,res)=>{
 const[header]=await query<RowDataPacket[]>(`SELECT p.*,s.name supplier_name,CONCAT_WS(' ',u.first_name,u.last_name) agent_name,COALESCE((SELECT SUM(x.amount) FROM part_direct_purchase_settlements x JOIN treasury_movements tm ON tm.id=x.treasury_movement_id WHERE x.direct_purchase_id=p.id AND NOT EXISTS(SELECT 1 FROM treasury_movements rev WHERE rev.reversal_of_id=tm.id)),0) settled_amount FROM part_direct_purchases p LEFT JOIN suppliers s ON s.id=p.supplier_id LEFT JOIN users u ON u.id=p.agent_id WHERE p.id=?`,[id(r.params.id)]);if(!header)throw new HttpError(404,'Achat direct introuvable');await scope(r,'parts.direct_purchase.view',String(header.agency_id));
 const[items,receipts,settlements]=await Promise.all([query<RowDataPacket[]>('SELECT i.*,part.reference,part.name FROM part_direct_purchase_items i JOIN parts part ON part.id=i.part_id WHERE i.direct_purchase_id=?',[header.id]),query<RowDataPacket[]>('SELECT r.*,l.name location_name FROM part_direct_purchase_receipts r JOIN part_stocks st ON st.id=r.part_stock_id JOIN locations l ON l.id=st.location_id WHERE r.direct_purchase_id=? ORDER BY r.id DESC',[header.id]),query<RowDataPacket[]>('SELECT x.*,tm.reference,tm.value_date,tm.status,EXISTS(SELECT 1 FROM treasury_movements rev WHERE rev.reversal_of_id=tm.id) is_reversed FROM part_direct_purchase_settlements x JOIN treasury_movements tm ON tm.id=x.treasury_movement_id WHERE x.direct_purchase_id=? ORDER BY x.id DESC',[header.id])]);
 res.json({...header,total:Number(header.total),settled_amount:Number(header.settled_amount),balance_due:Math.max(0,Number(header.total)-Number(header.settled_amount)),items,receipts,settlements});
}));

directPartsPurchaseRouter.post('/part-direct-purchases',requirePermission('parts.direct_purchase.create'),asyncHandler(async(r,res)=>{
 const agencyId=id(r.body.agencyId??r.user!.agencyId),requestKey=key(r.body.idempotencyKey),seller=text(r.body.sellerName,200),kind=String(r.body.purchaseKind??''),funding=String(r.body.fundingSource??''),items=Array.isArray(r.body.items)?r.body.items:[];await scope(r,'parts.direct_purchase.create',agencyId);
 if(!seller||!['DIRECT','URGENT','OCCASIONAL'].includes(kind)||!['SUPPLIER_CREDIT','AGENT_ADVANCE','CENTRAL_DISBURSEMENT'].includes(funding)||!items.length)throw new HttpError(400,'Achat direct incomplet');const agentId=funding==='AGENT_ADVANCE'?id(r.body.agentId??r.user!.sub):null;
 const result=await directTransaction(r,'parts.direct_purchase.create',async c=>{const[prior]=await c.execute<RowDataPacket[]>('SELECT id,purchase_number FROM part_direct_purchases WHERE created_by=? AND idempotency_key=? FOR UPDATE',[r.user!.sub,requestKey]);if(prior[0])return{id:String(prior[0].id),number:String(prior[0].purchase_number),duplicate:true};const[agency]=await c.execute<RowDataPacket[]>('SELECT a.id,c.currency_code FROM agencies a JOIN concessions c ON c.id=a.concession_id WHERE a.id=?',[agencyId]);if(!agency[0])throw new HttpError(404,'Agence introuvable');let total=0;const lines=[],seen=new Set<string>();for(const raw of items){const partId=id(raw.partId),quantity=qty(raw.quantity);if(seen.has(partId))throw new HttpError(400,'Une pièce ne peut figurer qu’une fois dans cet achat');seen.add(partId);const unitCost=Number(raw.unitCost),taxRate=Number(raw.taxRate??0);if(!Number.isFinite(unitCost)||unitCost<0||!Number.isFinite(taxRate)||taxRate<0)throw new HttpError(400,'Coût ou taxe invalide');const[part]=await c.execute<RowDataPacket[]>('SELECT id FROM parts WHERE id=? AND is_active=TRUE',[partId]);if(!part[0])throw new HttpError(404,'Pièce introuvable');const lineTotal=quantity*unitCost*(1+taxRate/100);total+=lineTotal;lines.push({partId,requestItemId:raw.requestItemId?id(raw.requestItemId):null,quantity,unitCost,taxRate,lineTotal})}const number=`ADP-${randomUUID().slice(0,12).toUpperCase()}`,[created]=await c.execute<ResultSetHeader>('INSERT INTO part_direct_purchases(purchase_number,agency_id,supplier_id,seller_name,seller_contact,purchase_kind,funding_source,agent_id,currency_code,total,notes,idempotency_key,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',[number,agencyId,r.body.supplierId?id(r.body.supplierId):null,seller,text(r.body.sellerContact,200)||null,kind,funding,agentId,agency[0].currency_code,total,text(r.body.notes,5000)||null,requestKey,r.user!.sub]);for(const x of lines)await c.execute('INSERT INTO part_direct_purchase_items(direct_purchase_id,part_id,request_item_id,quantity_ordered,unit_cost,tax_rate,line_total) VALUES(?,?,?,?,?,?,?)',[created.insertId,x.partId,x.requestItemId,x.quantity,x.unitCost,x.taxRate,x.lineTotal]);return{id:String(created.insertId),number,duplicate:false}});
 res.status(result.duplicate?200:201).json(result);
}));

directPartsPurchaseRouter.post('/part-direct-purchases/:id/receipts',requirePermission('parts.direct_purchase.receive'),asyncHandler(async(r,res)=>{
 const purchaseId=id(r.params.id),requestKey=key(r.body.idempotencyKey),input:Array<{itemId?:unknown;quantity?:unknown;locationId?:unknown;partStockId?:unknown}|null>=Array.isArray(r.body.items)?r.body.items:[];const[header]=await query<RowDataPacket[]>('SELECT * FROM part_direct_purchases WHERE id=?',[purchaseId]);if(!header)throw new HttpError(404,'Achat direct introuvable');await scope(r,'parts.direct_purchase.receive',String(header.agency_id));if(!input.length)throw new HttpError(400,'Réception vide');
 const result=await directTransaction(r,'parts.direct_purchase.receive',async c=>{
  const[headers]=await c.execute<RowDataPacket[]>('SELECT status FROM part_direct_purchases WHERE id=? AND agency_id=? FOR UPDATE',[purchaseId,header.agency_id]);
  if(!headers[0]||headers[0].status==='CANCELLED')throw new HttpError(409,'Cet achat ne peut pas être réceptionné');
  const lines=input.map(raw=>({
   itemId:id(raw?.itemId),quantity:qty(raw?.quantity),
   locationId:raw?.locationId==null?null:id(raw.locationId),
   partStockId:raw?.locationId==null?id(raw?.partStockId):null,
  }));
  if(new Set(lines.map(line=>line.itemId)).size!==lines.length)throw new HttpError(400,'Une ligne figure plusieurs fois dans la réception');
  const[prior]=await c.execute<RowDataPacket[]>(`SELECT receipt.purchase_item_id,receipt.quantity,receipt.part_stock_id,stock.location_id
   FROM part_direct_purchase_receipts receipt JOIN part_stocks stock ON stock.id=receipt.part_stock_id
   WHERE receipt.direct_purchase_id=? AND receipt.idempotency_key=? FOR UPDATE`,[purchaseId,requestKey]);
  if(prior.length){
   const previous=new Map(prior.map(row=>[String(row.purchase_item_id),row]));
   const sameRequest=prior.length===lines.length&&lines.every(line=>{
    const row=previous.get(line.itemId);
    return row&&Number(row.quantity)===line.quantity&&(line.locationId==null
     ?String(row.part_stock_id)===line.partStockId:String(row.location_id)===line.locationId);
   });
   if(!sameRequest)throw new HttpError(409,'Cette référence de réception est déjà utilisée avec des données différentes');
   return{duplicate:true};
  }
  for(const {itemId,quantity,locationId,partStockId} of lines){
   const[items]=await c.execute<RowDataPacket[]>('SELECT * FROM part_direct_purchase_items WHERE id=? AND direct_purchase_id=? FOR UPDATE',[itemId,purchaseId]),item=items[0];
   if(!item||quantity>Number(item.quantity_ordered)-Number(item.quantity_received))throw new HttpError(409,'Quantité reçue supérieure au reliquat');
   const [locations]=await c.execute<RowDataPacket[]>(`SELECT l.id FROM locations l WHERE l.agency_id=? AND l.type='warehouse' AND l.is_active=TRUE AND
    ${locationId!=null?'l.id=?':'l.id=(SELECT st.location_id FROM part_stocks st WHERE st.id=? AND st.part_id=? AND st.agency_id=?)'} FOR UPDATE`,
    locationId!=null?[header.agency_id,locationId]:[header.agency_id,partStockId,item.part_id,header.agency_id]);
   if(!locations[0])throw new HttpError(400,'Sélectionnez un emplacement actif du magasin dans cette agence');
   const stock=await lockPartStock(c,String(item.part_id),String(header.agency_id),String(locations[0].id),true);
   const number=`RAD-${randomUUID().slice(0,12).toUpperCase()}`;
   await c.execute('INSERT INTO part_direct_purchase_receipts(receipt_number,direct_purchase_id,part_stock_id,purchase_item_id,quantity,idempotency_key,received_by) VALUES(?,?,?,?,?,?,?)',[number,purchaseId,stock.id,itemId,quantity,requestKey,r.user!.sub]);
   await c.execute('UPDATE part_direct_purchase_items SET quantity_received=quantity_received+? WHERE id=?',[quantity,itemId]);
   await c.execute('UPDATE part_stocks SET current_stock=current_stock+? WHERE id=?',[quantity,stock.id]);
   await c.execute("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,stock_before,stock_after,reference_type,reference_id,reason,performed_by,correlation_key,unit_cost) VALUES(?,?,?,'purchase',?,?,?,?,?,'Réception achat direct',?,?,?)",[item.part_id,header.agency_id,stock.location_id,quantity,Number(stock.current_stock),Number(stock.current_stock)+quantity,'part_direct_purchase',purchaseId,r.user!.sub,requestKey,item.unit_cost]);
  }
  const[remaining]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM part_direct_purchase_items WHERE direct_purchase_id=? AND quantity_received<quantity_ordered',[purchaseId]);
  await c.execute('UPDATE part_direct_purchases SET status=? WHERE id=?',[Number(remaining[0]?.total??0)?'PARTIALLY_RECEIVED':'RECEIVED',purchaseId]);
  return{duplicate:false};
 });
 if(!result.duplicate)emitToAgency(String(header.agency_id),'parts:stock-changed',{agencyId:String(header.agency_id),directPurchaseId:purchaseId});
 res.status(result.duplicate?200:201).json({success:true,...result});

}));

directPartsPurchaseRouter.post('/part-direct-purchases/:id/settlements',requirePermission('parts.direct_purchase.settle'),asyncHandler(async(r,res)=>{
 const purchaseId=id(r.params.id),movementId=id(r.body.treasuryMovementId),amount=Number(r.body.amount),kind=String(r.body.settlementKind??'');if(!Number.isFinite(amount)||amount<=0||!['SUPPLIER_PAYMENT','AGENT_REIMBURSEMENT'].includes(kind))throw new HttpError(400,'Règlement invalide');const[header]=await query<RowDataPacket[]>('SELECT * FROM part_direct_purchases WHERE id=?',[purchaseId]);if(!header)throw new HttpError(404,'Achat direct introuvable');if((header.funding_source==='AGENT_ADVANCE')!==(kind==='AGENT_REIMBURSEMENT'))throw new HttpError(409,'Nature du règlement incompatible avec le financement');await scope(r,'parts.direct_purchase.settle',String(header.agency_id));await directTransaction(r,'parts.direct_purchase.settle',async c=>{const[movements]=await c.execute<RowDataPacket[]>('SELECT tm.*,ta.agency_id FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id WHERE tm.id=? FOR UPDATE',[movementId]),movement=movements[0];if(!movement||movement.status!=='POSTED'||movement.direction!=='OUT'||movement.reversal_of_id||String(movement.currency_code)!==String(header.currency_code)||movement.agency_id&&String(movement.agency_id)!==String(header.agency_id))throw new HttpError(409,'Mouvement de trésorerie incompatible');const[sum]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(x.amount),0) total FROM part_direct_purchase_settlements x JOIN treasury_movements tm ON tm.id=x.treasury_movement_id WHERE x.direct_purchase_id=? AND NOT EXISTS(SELECT 1 FROM treasury_movements rev WHERE rev.reversal_of_id=tm.id)',[purchaseId]);if(Number(sum[0]?.total??0)+amount>Number(header.total)+.001||amount>Number(movement.amount)+.001)throw new HttpError(409,'Règlement supérieur à la dette');try{await c.execute('INSERT INTO part_direct_purchase_settlements(direct_purchase_id,settlement_kind,amount,treasury_movement_id,recorded_by) VALUES(?,?,?,?,?)',[purchaseId,kind,amount,movementId,r.user!.sub])}catch(e:any){if(e?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Mouvement déjà rapproché');throw e}});res.status(201).json({success:true});
}));
