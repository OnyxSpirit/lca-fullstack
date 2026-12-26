import test from 'node:test';
import assert from 'node:assert/strict';
import {calculatePartValuation,type ValuationInput} from '../src/modules/parts/part-valuation-calculator.js';

const movement=(id:string,quantity:number,unitCost:number|null,stockBefore:number|null,movementType='purchase',correlationKey:string|null=null,agencyId='1',reversesMovementId:string|null=null):ValuationInput=>({id,partId:'1',agencyId,locationId:'1',quantity,stockBefore,unitCost,movementType,correlationKey,reversesMovementId});

test('CUMP et PEPS conservent les prix de réception malgré des achats à coûts distincts',()=>{
 const entries=[movement('1',10,100,0),movement('2',10,200,10),movement('3',-5,null,20,'sale')];
 const cump=calculatePartValuation(entries,'CUMP'),fifo=calculatePartValuation(entries,'FIFO');
 assert.equal(cump.rows[2]?.totalCost,750);assert.equal(cump.stockValue,2250);
 assert.equal(fifo.rows[2]?.totalCost,500);assert.equal(fifo.stockValue,2500);
 assert.equal(fifo.rows[0]?.unitCost,100);assert.equal(fifo.rows[1]?.unitCost,200);
});

test('PEPS rend le coût exact au retour et transmet les couches lors du transfert',()=>{
 const entries=[movement('1',2,100,0),movement('2',2,200,2),movement('3',-3,null,4,'transfer_out','T1'),movement('4',3,null,0,'transfer_in','T1','2'),movement('5',-2,null,3,'sale',null,'2'),movement('6',2,null,1,'sale_return',null,'2','5')];
 const result=calculatePartValuation(entries,'FIFO');
 assert.equal(result.rows[2]?.totalCost,400);assert.equal(result.rows[3]?.totalCost,400);
 assert.equal(result.rows[4]?.totalCost,200);assert.equal(result.rows[5]?.totalCost,200);
 assert.equal(result.stockValue,600);
});

test('un stock historique sans coût reste inconnu et ne reçoit aucun prix courant supposé',()=>{
 const result=calculatePartValuation([movement('old',-1,null,2,'sale')],'FIFO');
 assert.equal(result.rows[0]?.totalCost,null);assert.equal(result.unknownQuantity,1);assert.equal(result.stockValue,null);
 const cump=calculatePartValuation([movement('historic',2,null,0,'inventory'),movement('new',2,100,2),movement('out',-1,null,4,'sale')],'CUMP');
 assert.equal(cump.rows[2]?.totalCost,null);assert.equal(cump.stockValue,null);
});
