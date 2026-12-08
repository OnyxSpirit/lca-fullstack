import assert from 'node:assert/strict';
import test from 'node:test';
import {routeSelection} from '../src/modules/service/operationalRouteForm';

test('la sélection du moyen recharge la destination persistée et réinitialise un moyen neuf',()=>{
 const methods=[{id:'1',code:'CASH'},{id:'2',code:'BANK_TRANSFER'}];
 const routes=[{paymentMethodId:'1',treasuryAccountId:'42',custody:'SERVICE' as const,fundKind:'CASH'}];
 assert.deepEqual(routeSelection('1',routes,methods),{paymentMethodId:'1',treasuryAccountId:'42',custody:'SERVICE',fundKind:'CASH'});
 assert.deepEqual(routeSelection('2',routes,methods),{paymentMethodId:'2',treasuryAccountId:'',custody:'SERVICE',fundKind:'BANK'});
});
