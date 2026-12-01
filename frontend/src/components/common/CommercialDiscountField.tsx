import { formatCurrency } from '../../lib/utils';

export type CommercialDiscount = { mode: 'amount' | 'percent'; value: number };

export const noCommercialDiscount: CommercialDiscount = { mode: 'amount', value: 0 };

export function commercialDiscountAmount(discount: CommercialDiscount, base: number) {
  return discount.mode === 'amount' ? discount.value : Math.round(base * discount.value) / 100;
}

export function commercialDiscountPayload(discount: CommercialDiscount) {
  return discount.mode === 'amount' ? { discount: discount.value } : { discountPercent: discount.value };
}

export function CommercialDiscountField({ label, discount, base, onChange }: {
  label: string;
  discount: CommercialDiscount;
  base: number;
  onChange: (discount: CommercialDiscount) => void;
}) {
  const field = 'mt-1 w-full rounded border p-2';
  return (
    <fieldset className="grid gap-2 sm:grid-cols-2">
      <legend className="text-xs font-semibold">{label}</legend>
      <label className="text-xs">
        Mode
        <select className={field} value={discount.mode} onChange={event => onChange({ mode: event.target.value === 'percent' ? 'percent' : 'amount', value: 0 })}>
          <option value="amount">Montant (FCFA)</option>
          <option value="percent">Pourcentage (%)</option>
        </select>
      </label>
      <label className="text-xs">
        {discount.mode === 'percent' ? 'Pourcentage (%)' : 'Montant HT (FCFA)'}
        <input className={field} type="number" min="0" max={discount.mode === 'percent' ? 100 : base} step="0.01"
          value={discount.value} onChange={event => onChange({ ...discount, value: Number(event.target.value) })} />
      </label>
      {base > 0 && <p className="text-xs text-slate-600 sm:col-span-2">Net HT estimé {formatCurrency(Math.max(0, base - commercialDiscountAmount(discount, base)))}</p>}
    </fieldset>
  );
}
