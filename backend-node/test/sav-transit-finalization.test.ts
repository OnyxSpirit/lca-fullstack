import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const routes=read('../src/modules/workshop/sav-operations.routes.ts');
const historicalMigration=read('../database/migrations/111_sav_operations_finance.sql');
const integrationMigration=read('../database/migrations/112_sav_transit_treasury_integration.sql');

test('la transmission SAV ne crée pas un second règlement client',()=>{
 assert.doesNotMatch(routes,/INSERT INTO payments/);
 assert.doesNotMatch(routes,/INSERT INTO treasury_movements/);
});

test('la migration additive conserve historique, idempotence et distinction physique/rapprochement',()=>{
 for(const token of['payment_method_id','destination_account_id','PHYSICAL_TRANSFER','ACCOUNTING_RECONCILIATION'])assert.match(integrationMigration,new RegExp(token));
 for(const token of['uq_sav_transit_key','EN_ATTENTE_RECEPTION'])assert.match(historicalMigration,new RegExp(token));
 assert.doesNotMatch(integrationMigration,/DROP\s+(TABLE|COLUMN)/i);
 assert.doesNotMatch(historicalMigration,/payment_method_id|destination_account_id|operation_kind/);
});
