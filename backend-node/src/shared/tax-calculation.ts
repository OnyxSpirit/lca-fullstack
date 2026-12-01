import {HttpError} from './http-error.js';

export type TaxMode='TAXABLE'|'TAX_EXEMPT';
export type PriceInputMode='HT'|'TTC';
export interface TaxInput{quantity:unknown;unitPrice:unknown;discount?:unknown;taxMode:TaxMode;priceInputMode:PriceInputMode;taxRate:unknown}
const rounded=(value:number)=>Math.round((value+Number.EPSILON)*100)/100;
const numeric=(value:unknown,label:string)=>{const result=Number(value);if(!Number.isFinite(result)||result<0)throw new HttpError(400,`${label} invalide`);return result};
export function calculateCommercialDiscount(grossHt: number, amount: unknown, percent: unknown) {
  if (amount != null && percent != null) throw new HttpError(400, 'Sélectionnez un seul mode de remise');
  const rate = percent == null ? null : numeric(percent, 'Pourcentage de remise');
  if (rate != null && rate > 100) throw new HttpError(400, 'Le pourcentage de remise doit être compris entre 0 et 100');
  if (!Number.isFinite(grossHt) || grossHt < 0) throw new HttpError(400, 'Base de remise invalide');
  const discount = rate == null ? numeric(amount ?? 0, 'Montant de remise') : Math.min(grossHt, rounded(grossHt * rate / 100));
  if (discount > grossHt) throw new HttpError(400, 'La remise dépasse le montant de la ligne');
  return discount;
}
export function allocateCommercialDiscount(netAmounts: readonly number[], amount: unknown, percent: unknown) {
  const lineCents = netAmounts.map(net => Math.round(numeric(net, 'Base de remise') * 100));
  const totalCents = lineCents.reduce((total, line) => total + line, 0);
  const discountCents = Math.round(calculateCommercialDiscount(totalCents / 100, amount, percent) * 100);
  if (totalCents === 0 || discountCents === 0) return lineCents.map(() => 0);
  let runningBase = 0;
  let allocated = 0;
  return lineCents.map(line => {
    runningBase += line;
    const next = Math.round(runningBase / totalCents * discountCents);
    const share = (next - allocated) / 100;
    allocated = next;
    return share;
  });
}
export function validateTaxChoice(taxMode:unknown,priceInputMode:unknown,taxRate:unknown){
  if(!['TAXABLE','TAX_EXEMPT'].includes(String(taxMode)))throw new HttpError(400,'Régime fiscal invalide');
  if(!['HT','TTC'].includes(String(priceInputMode)))throw new HttpError(400,'Mode de saisie du prix invalide');
  const rate=numeric(taxRate,'Taux de TVA');if(rate>100)throw new HttpError(400,'Taux de TVA invalide');
  return{taxMode:taxMode as TaxMode,priceInputMode:priceInputMode as PriceInputMode,taxRate:taxMode==='TAX_EXEMPT'?0:rate};
}
export function calculateTaxLine(input:TaxInput){
  const quantity=numeric(input.quantity,'Quantité'),enteredUnitPrice=numeric(input.unitPrice,'Prix unitaire'),discount=numeric(input.discount??0,'Remise');
  if(quantity<=0)throw new HttpError(400,'Quantité invalide');
  const choice=validateTaxChoice(input.taxMode,input.priceInputMode,input.taxRate),enteredGross=rounded(quantity*enteredUnitPrice);
  if(discount>enteredGross)throw new HttpError(400,'La remise dépasse le montant de la ligne');
  const enteredNet=rounded(enteredGross-discount);
  if(choice.taxMode==='TAX_EXEMPT')return{quantity,enteredUnitPrice,unitPriceHt:enteredUnitPrice,discountHt:discount,subtotalHt:enteredGross,netHt:enteredNet,tax:0,totalTtc:enteredNet,...choice};
  if(choice.priceInputMode==='HT'){
    const tax=rounded(enteredNet*choice.taxRate/100);return{quantity,enteredUnitPrice,unitPriceHt:enteredUnitPrice,discountHt:discount,subtotalHt:enteredGross,netHt:enteredNet,tax,totalTtc:rounded(enteredNet+tax),...choice};
  }
  const divisor=1+choice.taxRate/100,netHt=rounded(enteredNet/divisor),subtotalHt=rounded(enteredGross/divisor),discountHt=rounded(subtotalHt-netHt),tax=rounded(enteredNet-netHt);
  return{quantity,enteredUnitPrice,unitPriceHt:rounded(enteredUnitPrice/divisor),discountHt,subtotalHt,netHt,tax,totalTtc:enteredNet,...choice};
}
export function aggregateTaxLines(lines:ReturnType<typeof calculateTaxLine>[]){return{subtotal:rounded(lines.reduce((s,x)=>s+x.subtotalHt,0)),discount:rounded(lines.reduce((s,x)=>s+x.discountHt,0)),tax:rounded(lines.reduce((s,x)=>s+x.tax,0)),total:rounded(lines.reduce((s,x)=>s+x.totalTtc,0))}}
