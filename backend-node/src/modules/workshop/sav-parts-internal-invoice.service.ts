import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';

const money=(value:number)=>Math.round(value*100)/100;

/** Snapshot des pièces réellement consommées au moment de la finalisation de l'OR. */
export async function createSavPartsInternalDraft(c:PoolConnection,input:{repairOrderId:string;agencyId:string;actorId:string}){
  const [prior]=await c.execute<RowDataPacket[]>('SELECT id FROM sav_parts_internal_invoices WHERE repair_order_id=? FOR UPDATE',[input.repairOrderId]);
  if(prior[0])return String(prior[0].id);
  const [items]=await c.execute<RowDataPacket[]>(`SELECT ri.id request_item_id,ri.estimate_item_id,ri.part_id,ri.quantity_consumed,ri.quantity_received,ri.quantity_returned,
    e.quantity quoted_quantity,e.unit_price,e.discount,e.line_total
    FROM sav_part_request_items ri JOIN sav_part_requests request ON request.id=ri.request_id
    JOIN repair_order_estimate_items e ON e.id=ri.estimate_item_id AND e.repair_order_id=request.repair_order_id
    WHERE request.repair_order_id=? AND ri.quantity_received>0 ORDER BY ri.id FOR UPDATE`,[input.repairOrderId]);
  if(!items.length||items.every(item=>Number(item.quantity_consumed)===0))return null;
  if(items.some(item=>Number(item.quantity_received)!==money(Number(item.quantity_consumed)+Number(item.quantity_returned))))throw new HttpError(409,'Les pièces non consommées doivent être retournées avant la facture interne');
  const lines=items.filter(item=>Number(item.quantity_consumed)>0).map(item=>{
    const quantity=Number(item.quantity_consumed),quotedQuantity=Number(item.quoted_quantity),unitPrice=Number(item.unit_price),quotedDiscount=Number(item.discount);
    if(!(quotedQuantity>0)||unitPrice<0||quotedDiscount<0)throw new HttpError(409,'Prix du devis SAV accepté invalide');
    const discount=money(quotedDiscount*quantity/quotedQuantity),total=money(quantity*unitPrice-discount);
    if(total<0)throw new HttpError(409,'Remise du devis supérieure au prix des pièces consommées');
    return{item,quantity,unitPrice,discount,total};
  });
  const total=money(lines.reduce((sum,line)=>sum+line.total,0));
  if(total<=0)return null;
  const [created]=await c.execute<ResultSetHeader>("INSERT INTO sav_parts_internal_invoices(invoice_number,repair_order_id,agency_id,total_ht,balance_due,created_by) VALUES(?,?,?,?,?,?)",[`FI-SAV-MAG-${input.repairOrderId}`,input.repairOrderId,input.agencyId,total,total,input.actorId]);
  for(const line of lines)await c.execute('INSERT INTO sav_parts_internal_invoice_items(invoice_id,request_item_id,estimate_item_id,part_id,quantity,unit_price_ht,discount_ht,line_total_ht) VALUES(?,?,?,?,?,?,?,?)',[created.insertId,line.item.request_item_id,line.item.estimate_item_id,line.item.part_id,line.quantity,line.unitPrice,line.discount,line.total]);
  await c.execute(`INSERT IGNORE INTO sav_parts_internal_invoice_deliveries(invoice_id,delivery_id)
    SELECT ?,dn.id FROM sav_part_delivery_notes dn JOIN sav_part_requests request ON request.id=dn.request_id
    WHERE request.repair_order_id=? AND dn.status<>'CANCELLED'`,[created.insertId,input.repairOrderId]);
  return String(created.insertId);
}
