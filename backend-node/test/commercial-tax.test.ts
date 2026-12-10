import assert from'node:assert/strict';import test from'node:test';import{readFileSync}from'node:fs';import{allocateCommercialDiscount,calculateCommercialDiscount,calculateTaxLine,aggregateTaxLines}from'../src/shared/tax-calculation.js';import{cents}from'../src/modules/accounting/accounting-entry.service.js';
test('TAX-01 taxable HT',()=>{const x=calculateTaxLine({quantity:1,unitPrice:10000,discount:0,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:20});assert.deepEqual([x.netHt,x.tax,x.totalTtc],[10000,2000,12000])});
test('TAX-02 taxable TTC',()=>{const x=calculateTaxLine({quantity:1,unitPrice:12000,discount:0,taxMode:'TAXABLE',priceInputMode:'TTC',taxRate:20});assert.deepEqual([x.netHt,x.tax,x.totalTtc],[10000,2000,12000])});
test('TAX-03 sans TVA',()=>{const x=calculateTaxLine({quantity:1,unitPrice:10000,discount:0,taxMode:'TAX_EXEMPT',priceInputMode:'HT',taxRate:20});assert.deepEqual([x.netHt,x.tax,x.totalTtc],[10000,0,10000])});
test('TAX-04 remise avant TVA',()=>{const x=calculateTaxLine({quantity:1,unitPrice:10000,discount:1000,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:20});assert.deepEqual([x.netHt,x.tax,x.totalTtc],[9000,1800,10800])});
test('TAX-05 arrondi déterministe',()=>{const x=calculateTaxLine({quantity:3,unitPrice:10.01,discount:.01,taxMode:'TAXABLE',priceInputMode:'TTC',taxRate:18.9});assert.equal(x.totalTtc,30.02);assert.equal(x.netHt+x.tax,x.totalTtc)});
test('baseline et renderer conservent fiscalité, identité et logo',()=>{const schema=readFileSync(new URL('../database/baseline/001_initial_schema.sql',import.meta.url),'utf8'),pdf=readFileSync(new URL('../src/modules/documents/commercial-document.ts',import.meta.url),'utf8'),layout=readFileSync(new URL('../src/modules/documents/document-layout.ts',import.meta.url),'utf8');for(const value of ['tax_mode','price_input_mode','tax_rate_snapshot','document_identity_snapshot','document_logo'])assert.match(schema,new RegExp(value));assert.match(pdf,/bufferPages:true/);assert.match(layout,/Page \$\{index\+1\} \/ \$\{range\.count\}/);assert.match(pdf,/Signature client/)});
test('permission fiscale dynamique et upload validé',()=>{const seed=readFileSync(new URL('../database/seeds/001_system_seed.sql',import.meta.url),'utf8'),settings=readFileSync(new URL('../src/modules/settings/setting.service.ts',import.meta.url),'utf8');assert.match(seed,/sales\.tax\.override/);assert.match(settings,/image\\\/png\|image\\\/jpeg/);assert.match(settings,/2\*1024\*1024/);assert.match(settings,/document_logo\.updated/)});

test('les remises au montant et au pourcentage sont exclusives et calculées avant TVA',()=>{
  for(const [gross,amount,percent,expected] of [[250000,null,10,25000],[250000,25000,null,25000],[100000,null,5,5000],[100000,15000,null,15000]] as const){
    const discount=calculateCommercialDiscount(gross,amount,percent);
    const line=calculateTaxLine({quantity:1,unitPrice:gross,discount,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:20});
    assert.deepEqual([discount,line.netHt,line.tax,line.totalTtc],[expected,gross-expected,(gross-expected)*0.2,(gross-expected)*1.2]);
  }
  assert.equal(calculateCommercialDiscount(100,undefined,100),100);
  assert.throws(()=>calculateCommercialDiscount(100,undefined,100.01),/0 et 100/);
  assert.throws(()=>calculateCommercialDiscount(100,100.01,undefined),/dépasse/);
  assert.throws(()=>calculateCommercialDiscount(100,1,1),/un seul mode/);
  assert.throws(()=>calculateCommercialDiscount(100,-1,undefined),/invalide/);
});

test('la remise globale est ventilée après remise de ligne et avant chaque TVA',()=>{
  assert.deepEqual(allocateCommercialDiscount([225000,85000],undefined,10),[22500,8500]);
  assert.deepEqual(allocateCommercialDiscount([0.01,0.01,0.01],0.01,undefined),[0,0.01,0]);
  const shares=allocateCommercialDiscount([100000,200000],30000,undefined);
  const lines=[100000,200000].map((gross,index)=>calculateTaxLine({
    quantity:1,unitPrice:gross,discount:shares[index],taxMode:'TAXABLE',priceInputMode:'HT',taxRate:[20,5][index],
  }));
  assert.deepEqual(lines.map(line=>[line.netHt,line.tax]),[[90000,18000],[180000,9000]]);
});

test('T-STAB-21 centimes, remises réparties, TVA et limites gardent un total exact',()=>{
  const shares=allocateCommercialDiscount([0.01,0.01,0.01],0.02,undefined);
  assert.equal(shares.reduce((sum,value)=>sum+Math.round(value*100),0),2);
  const lines=[0.01,0.01,0.01].map((gross,index)=>calculateTaxLine({quantity:1,unitPrice:gross,discount:shares[index],taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18}));
  const total=aggregateTaxLines(lines);
  assert.equal(cents(total.total),cents(total.subtotal)-cents(total.discount)+cents(total.tax));
  assert.deepEqual([total.subtotal,total.discount,total.tax,total.total],[0.03,0.02,0,0.01]);
  const fractional=calculateTaxLine({quantity:0.5,unitPrice:0.03,discount:0,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:20});
  assert.deepEqual([fractional.netHt,fractional.tax,fractional.totalTtc],[0.02,0,0.02]);
  assert.equal(cents('9999999999999999.99'),999999999999999999n);
  assert.throws(()=>cents('100000000000000000.00'),/limité à deux décimales/);
  const zero=calculateTaxLine({quantity:1,unitPrice:0,discount:0,taxMode:'TAX_EXEMPT',priceInputMode:'HT',taxRate:0});
  assert.deepEqual([zero.netHt,zero.tax,zero.totalTtc],[0,0,0]);
});
