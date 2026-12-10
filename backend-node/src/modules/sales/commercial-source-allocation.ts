import {HttpError} from '../../shared/http-error.js';
import type {calculateTaxLine,PriceInputMode,TaxMode} from '../../shared/tax-calculation.js';

const cents=(value:unknown)=>Math.round(Number(value)*100);
const money=(value:number)=>value/100;
function spread(total:number,weights:number[]){
 const denominator=weights.reduce((sum,value)=>sum+value,0);
 let previous=0,allocated=0;
 return weights.map((weight,index)=>{previous+=weight;const next=index===weights.length-1?total:denominator?Math.round(previous/denominator*total):Math.round((index+1)/weights.length*total);const share=next-allocated;allocated=next;return share});
}

/** Split an issued commercial line into physical VIN snapshots. The allocation
 * follows the source line's cent totals, including the HT rounding of TTC input. */
export function allocateIssuedAutomotiveLine(source:Record<string,unknown>,taxMode:TaxMode,priceInputMode:PriceInputMode,taxRate:number):ReturnType<typeof calculateTaxLine>[]{
 const quantity=Number(source.quantity),unit=cents(source.unit_price),discount=cents(source.discount),total=cents(source.line_total);
 if(!Number.isInteger(quantity)||quantity<1||!Number.isSafeInteger(unit)||!Number.isSafeInteger(discount)||!Number.isSafeInteger(total)||unit<0||discount<0||total<0)throw new HttpError(409,'Montants du document commercial source invalides');
 const factor=taxMode==='TAXABLE'?1+taxRate/100:1;
 const netHt=taxMode==='TAXABLE'&&priceInputMode==='TTC'?Math.round(total/factor):unit*quantity-discount;
 const subtotal=netHt+discount,tax=total-netHt;
 if(subtotal<discount||tax<0||Math.abs(tax-Math.round(netHt*(factor-1)))>Math.max(1,quantity))throw new HttpError(409,'Fiscalité du document commercial source incohérente');
 const prices=spread(subtotal,Array(quantity).fill(1)),discounts=spread(discount,prices),nets=prices.map((price,index)=>price-discounts[index]!);
 if(nets.some(value=>value<0))throw new HttpError(409,'Remise commerciale source incohérente');
 const taxes=spread(tax,nets);
 return prices.map((price,index)=>{const net=nets[index]!,itemTax=taxes[index]!,unitPriceHt=money(price),discountHt=money(discounts[index]!);return{quantity:1,enteredUnitPrice:priceInputMode==='TTC'?money(Math.round(price*factor)):unitPriceHt,unitPriceHt,discountHt,subtotalHt:unitPriceHt,netHt:money(net),tax:money(itemTax),totalTtc:money(net+itemTax),taxMode,priceInputMode,taxRate}});
}
