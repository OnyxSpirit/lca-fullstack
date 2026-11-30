// Les lignes d’OR et de diagnostic autonome stockent line_total HT.
// Les autres lignes Billing stockent déjà le TTC.
export function invoiceDocumentLines<T extends Record<string,unknown>>(items:T[]):T[]{
  return items.map(item=>{
    const lineTotalIsBeforeTax=item.repair_order_item_id!=null||item.source_type==='SERVICE_DIAGNOSTIC';
    if(!lineTotalIsBeforeTax)return item;
    return {...item,line_total:Math.round((Number(item.line_total)+Number(item.tax_amount??0))*100)/100};
  });
}
