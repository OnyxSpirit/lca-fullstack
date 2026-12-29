import assert from 'node:assert/strict';
import test from 'node:test';
import {formatCurrency,formatNumber,formatPartQuantity,formatTaxRate} from '../src/lib/utils';

test('STAB-LCA-03 affiche les nombres métier en français sans modifier leurs valeurs',()=>{
  assert.equal(formatPartQuantity(2),'2');
  assert.equal(formatPartQuantity(100),'100');
  assert.equal(formatNumber(1.5),'1,5');
  assert.equal(formatNumber(20000),'20 000');
  assert.equal(formatTaxRate(18.9),'18,90 %');
  assert.equal(formatTaxRate(0),'0,00 %');
  assert.match(formatCurrency(20000),/20 000/);
});
