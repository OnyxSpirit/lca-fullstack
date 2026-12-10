import assert from 'node:assert/strict';
import test from 'node:test';
import {readLeadVehicleNeeds,validateLeadVehicleNeeds} from '../src/modules/crm/lead-vehicle-needs.js';

test('conserve deux besoins automobiles et leurs quantités après sérialisation',()=>{
 const needs=validateLeadVehicleNeeds([{commercialModelId:'8',quantity:4},{commercialModelId:'9',quantity:2}]);
 assert.deepEqual(readLeadVehicleNeeds(JSON.stringify(needs)),needs);
});
test('rejette les doublons et les quantités non entières',()=>{
 assert.throws(()=>validateLeadVehicleNeeds([{commercialModelId:'8',quantity:1},{commercialModelId:'8',quantity:2}]));
 assert.throws(()=>validateLeadVehicleNeeds([{commercialModelId:'8',quantity:1.5}]));
 assert.throws(()=>validateLeadVehicleNeeds([{commercialModelId:'8',quantity:0}]));
});
