import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateIssuedAutomotiveLine} from '../src/modules/sales/commercial-source-allocation.js';
import {calculateTaxLine} from '../src/shared/tax-calculation.js';

test('ventile les arrondis TTC d’une ligne de quatre VIN sans écart de centime',()=>{
 const source=calculateTaxLine({quantity:4,unitPrice:100.01,discount:0,taxMode:'TAXABLE',priceInputMode:'TTC',taxRate:18});
 const lines=allocateIssuedAutomotiveLine({quantity:4,unit_price:source.unitPriceHt,discount:source.discountHt,line_total:source.totalTtc},'TAXABLE','TTC',18);
 assert.equal(lines.length,4);
 assert.equal(lines.reduce((sum,line)=>sum+Math.round(line.subtotalHt*100),0),Math.round(source.subtotalHt*100));
 assert.equal(lines.reduce((sum,line)=>sum+Math.round(line.tax*100),0),Math.round(source.tax*100));
 assert.equal(lines.reduce((sum,line)=>sum+Math.round(line.totalTtc*100),0),Math.round(source.totalTtc*100));
});

test('ventile une remise fixe sur des VIN avec totaux HT, TVA et TTC identiques au devis',()=>{
 const source=calculateTaxLine({quantity:3,unitPrice:25000000.01,discount:1000.01,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18});
 const lines=allocateIssuedAutomotiveLine({quantity:3,unit_price:source.unitPriceHt,discount:source.discountHt,line_total:source.totalTtc},'TAXABLE','HT',18);
 for(const [field,total] of [['subtotalHt',source.subtotalHt],['discountHt',source.discountHt],['tax',source.tax],['totalTtc',source.totalTtc]] as const)assert.equal(lines.reduce((sum,line)=>sum+Math.round(line[field]*100),0),Math.round(total*100));
});
