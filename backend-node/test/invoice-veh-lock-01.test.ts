import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const source=readFileSync(new URL('../src/modules/billing/billing.routes.ts',import.meta.url),'utf8');
const creation=source.slice(source.indexOf("post('/invoices'"),source.indexOf("patch('/invoices/:id'"));

test('LOCK-16 rejette un client incompatible avec la vente',()=>{
  assert.match(creation,/String\(sales\[0\]\.customer_id\)!==customer/);
  assert.match(creation,/Vente incompatible avec le client ou l’agence/);
});

test('LOCK-17 impose une ligne de quantité 1',()=>{
  assert.match(creation,/saleItems\.some\(row=>Number\(row\.quantity\)!==1\)/);
  assert.match(creation,/if\(!saleItems\.length\)/);
});

test('LOCK-18/19 neutralise prix et remise forgés avec la ligne autoritative de vente',()=>{
  assert.match(creation,/SELECT vehicle_id,description,quantity,unit_price,discount,tax_rate,line_total FROM sale_items/);
  assert.match(creation,/items=linesFromSaleSnapshots\(saleItems,taxMode,priceInputMode\)/);
  assert.ok(creation.indexOf('items=lines(r.body.items,taxMode,priceInputMode,taxRate)')<creation.indexOf('items=linesFromSaleSnapshots(saleItems,taxMode,priceInputMode)'));
});

test('LOCK-20 conserve le snapshot fiscal et vérifie le total de la vente',()=>{
  assert.match(creation,/taxMode=sales\[0\]\.tax_mode;priceInputMode=sales\[0\]\.price_input_mode;taxRate=Number\(sales\[0\]\.tax_rate_snapshot\)/);
  assert.match(creation,/Math\.round\(Number\(sales\[0\]!\[key==='discount'\?'discount_total':key==='tax'\?'tax_total':key\]\)\*100\)!==Math\.round\(Number\(sum\[key as keyof typeof sum\]\)\*100\)/);
});

test('LOCK-21/22 limite les nouvelles protections aux factures rattachées à une vente',()=>{
  assert.match(creation,/if\(sale&&type!==['"]vehicle['"]\)/);
  assert.match(creation,/if\(sale\)\{const\[sales\]/);
  assert.match(creation,/if\(!sale&&\(taxMode/);
});
