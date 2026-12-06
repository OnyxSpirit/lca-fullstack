import assert from 'node:assert/strict';
import test from 'node:test';
import {checkBankBalances} from '../src/modules/treasury/bank-balance-check.js';

test('soldes croissants : contrôle exact en centimes et anomalie signalée',()=>{
 const lines=[{operationDate:'2026-11-05',signedAmount:'-150000.00',balanceAfter:'850000.00'},{operationDate:'2026-11-06',signedAmount:'250000.00',balanceAfter:'1100000.00'}];
 assert.deepEqual(checkBankBalances(lines,'1000000.00'),[]);
 assert.deepEqual(checkBankBalances([{...lines[0]!,balanceAfter:'850001.00'},lines[1]!],'1000000.00'),[{lineNumber:1,expected:'850000.00',observed:'850001.00'},{lineNumber:2,expected:'1100001.00',observed:'1100000.00'}]);
});

test('soldes décroissants et ordre indéterminé',()=>{
 const descending=[{operationDate:'2026-11-06',signedAmount:'250000.00',balanceAfter:'1100000.00'},{operationDate:'2026-11-05',signedAmount:'-150000.00',balanceAfter:'850000.00'}];
 assert.deepEqual(checkBankBalances(descending),[]);
 assert.deepEqual(checkBankBalances([descending[1]!,descending[0]!,descending[1]!]),[]);
 assert.deepEqual(checkBankBalances([{...descending[0]!,balanceAfter:null},descending[1]!]),[]);
});
