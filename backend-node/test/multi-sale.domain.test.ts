import assert from 'node:assert/strict';
import test from 'node:test';
import {validateMultiCreateSale} from '../src/modules/sales/sale.domain.js';
import {aggregateTaxLines,calculateTaxLine} from '../src/shared/tax-calculation.js';

const base={customerId:'1',agencyId:'2',idempotencyKey:'multi-sale-test-01',depositAmount:0,taxMode:'TAXABLE',priceInputMode:'HT'};
const row=(vehicleId:string)=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}});

test('T-MULTI-02/03 : plusieurs VIN distincts peuvent appartenir à une vente',()=>{
 const selected=validateMultiCreateSale({...base,items:[row('10'),row('11'),row('12')]});
 assert.deepEqual(selected.items.map(item=>item.vehicleId),['10','11','12']);
});
test('T-MULTI-04/12 : quantité physique unitaire et VIN uniques',()=>{
 assert.throws(()=>validateMultiCreateSale({...base,items:[{...row('10'),quantity:0}]}),/quantité de 1/);
 assert.throws(()=>validateMultiCreateSale({...base,items:[{...row('10'),quantity:-1}]}),/quantité de 1/);
 assert.throws(()=>validateMultiCreateSale({...base,items:[{...row('10'),quantity:1.5}]}),/quantité de 1/);
 assert.throws(()=>validateMultiCreateSale({...base,items:[row('10'),row('10')]}),/même VIN/);
});
test('T-MULTI-19 : le moteur fiscal commun additionne les montants des VIN',()=>{
 const lines=[calculateTaxLine({quantity:1,unitPrice:25_000_000,discount:0,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18}),calculateTaxLine({quantity:1,unitPrice:25_000_000,discount:0,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18}),calculateTaxLine({quantity:1,unitPrice:30_000_000,discount:100_000,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18})];
 assert.deepEqual(aggregateTaxLines(lines),{subtotal:80_000_000,discount:100_000,tax:14_382_000,total:94_282_000});
});
