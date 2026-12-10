import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';
import {cents} from './accounting-entry.service.js';

const amount=(value:unknown,label:string)=>{try{return cents(value)}catch{throw new HttpError(400,`${label} invalide`)}};
const money=(value:bigint)=>`${value/100n}.${String(value%100n).padStart(2,'0')}`;
const lineId=(value:unknown)=>{const id=String(value??'');if(!/^[1-9]\d*$/.test(id))throw new HttpError(400,'Ligne source invalide');return id};

export async function recordCustomerCreditAllocations(c:PoolConnection,noteId:string,invoiceId:string,expected:unknown,raw:unknown){
 if(raw==null)return false;
 if(!Array.isArray(raw)||!raw.length)throw new HttpError(400,'Au moins une ligne corrigée est requise');
 const seen=new Set<string>();let total=0n;
 for(const entry of raw){
  const id=lineId(entry.invoiceItemId);if(seen.has(id))throw new HttpError(400,'Ligne d’avoir en double');seen.add(id);
  const[rows]=await c.execute<RowDataPacket[]>(`SELECT item.id,item.vehicle_id,item.vehicle_nature_snapshot,item.part_id,item.source_type,repair.item_type,
    item.quantity,item.unit_price,item.discount,item.tax_amount,
    COALESCE((SELECT SUM(a.gross_ht) FROM customer_credit_allocations a JOIN credit_notes note ON note.id=a.credit_note_id WHERE a.invoice_item_id=item.id AND note.status IN('issued','applied')),0) used_gross,
    COALESCE((SELECT SUM(a.discount_amount) FROM customer_credit_allocations a JOIN credit_notes note ON note.id=a.credit_note_id WHERE a.invoice_item_id=item.id AND note.status IN('issued','applied')),0) used_discount,
    COALESCE((SELECT SUM(a.net_ht) FROM customer_credit_allocations a JOIN credit_notes note ON note.id=a.credit_note_id WHERE a.invoice_item_id=item.id AND note.status IN('issued','applied')),0) used_net,
    COALESCE((SELECT SUM(a.tax_amount) FROM customer_credit_allocations a JOIN credit_notes note ON note.id=a.credit_note_id WHERE a.invoice_item_id=item.id AND note.status IN('issued','applied')),0) used_tax
    FROM invoice_items item LEFT JOIN repair_order_items repair ON repair.id=item.repair_order_item_id WHERE item.id=? AND item.invoice_id=? FOR UPDATE`,[id,invoiceId]);
  const item=rows[0];if(!item)throw new HttpError(409,'La ligne corrigée ne correspond pas à la facture');
  const gross=amount(entry.grossHt,'Montant brut HT'),discount=amount(entry.discountAmount??0,'Remise'),tax=amount(entry.taxAmount??0,'TVA');
  if(gross<=0n||discount<0n||tax<0n||gross<discount||gross-discount+tax<=0n)throw new HttpError(400,'Ventilation d’avoir incohérente');
  const originalGross=cents(item.quantity)*cents(item.unit_price)/100n;
  if(gross+cents(item.used_gross)>originalGross||discount+cents(item.used_discount)>cents(item.discount)||gross-discount+cents(item.used_net)>originalGross-cents(item.discount)||tax+cents(item.used_tax)>cents(item.tax_amount))throw new HttpError(409,'L’avoir dépasse les montants disponibles de la ligne source');
  const source=String(item.source_type??''),kind=String(item.item_type??'');
  const nature=source==='SERVICE_DIAGNOSTIC'||source==='DIAGNOSTIC_DEDUCTION'?'DIAGNOSTIC':source==='DELIVERY_SERVICE'?'DELIVERY':item.vehicle_id?item.vehicle_nature_snapshot==='NEW'?'VEHICLE_NEW':item.vehicle_nature_snapshot==='USED'?'VEHICLE_USED':'UNKNOWN':kind==='accessory'?'ACCESSORY':kind==='part'||item.part_id?'PART':kind==='labor'||kind==='labor_flat'?'LABOR':'OTHER';
  const net=gross-discount,lineTotal=net+tax;total+=lineTotal;
  await c.execute('INSERT INTO customer_credit_allocations(credit_note_id,invoice_item_id,gross_ht,discount_amount,net_ht,tax_amount,total_amount,economic_nature) VALUES(?,?,?,?,?,?,?,?)',[noteId,id,money(gross),money(discount),money(net),money(tax),money(lineTotal),nature]);
 }
 if(total!==amount(expected,'Montant de l’avoir'))throw new HttpError(409,'La ventilation ne correspond pas au total de l’avoir');
 return true;
}

export async function recordSupplierCreditAllocations(c:PoolConnection,noteId:string,invoiceId:string,kind:string,expected:unknown,raw:unknown){
 if(raw==null)return false;
 if(!Array.isArray(raw)||!raw.length)throw new HttpError(400,'Au moins une ligne corrigée est requise');
 if(!['GOODS','SERVICE'].includes(kind))throw new HttpError(409,'Nature économique de la facture fournisseur inconnue');
 const seen=new Set<string>();let total=0n;
 for(const entry of raw){
  const id=lineId(entry.supplierInvoiceLineId);if(seen.has(id))throw new HttpError(400,'Ligne d’avoir en double');seen.add(id);
  const[rows]=await c.execute<RowDataPacket[]>(`SELECT line.id,line.line_subtotal,line.tax_amount,
    COALESCE((SELECT SUM(a.net_ht) FROM supplier_credit_allocations a JOIN supplier_credit_notes note ON note.id=a.credit_note_id WHERE a.supplier_invoice_line_id=line.id AND note.status IN('DRAFT','SUBMITTED','VALIDATED')),0) used_net,
    COALESCE((SELECT SUM(a.tax_amount) FROM supplier_credit_allocations a JOIN supplier_credit_notes note ON note.id=a.credit_note_id WHERE a.supplier_invoice_line_id=line.id AND note.status IN('DRAFT','SUBMITTED','VALIDATED')),0) used_tax
    FROM supplier_invoice_lines line WHERE line.id=? AND line.supplier_invoice_id=? FOR UPDATE`,[id,invoiceId]);
  const source=rows[0];if(!source)throw new HttpError(409,'La ligne corrigée ne correspond pas à la facture fournisseur');
  const net=amount(entry.netHt,'Montant HT'),tax=amount(entry.taxAmount??0,'TVA');if(net<0n||tax<0n||net+tax<=0n)throw new HttpError(400,'Ventilation d’avoir fournisseur vide');
  if(net+cents(source.used_net)>cents(source.line_subtotal)||tax+cents(source.used_tax)>cents(source.tax_amount))throw new HttpError(409,'L’avoir fournisseur dépasse les montants disponibles de la ligne source');
  const lineTotal=net+tax;total+=lineTotal;
  await c.execute('INSERT INTO supplier_credit_allocations(credit_note_id,supplier_invoice_line_id,net_ht,tax_amount,total_amount,invoice_kind) VALUES(?,?,?,?,?,?)',[noteId,id,money(net),money(tax),money(lineTotal),kind]);
 }
 if(total!==amount(expected,'Montant de l’avoir fournisseur'))throw new HttpError(409,'La ventilation ne correspond pas au total de l’avoir fournisseur');
 return true;
}
