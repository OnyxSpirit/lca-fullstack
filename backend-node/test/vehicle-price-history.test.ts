import assert from 'node:assert/strict';
import {test} from 'node:test';
import {vehiclePriceChanged} from '../src/modules/vehicles/vehicle-price-history.js';

test('historique des prix : seuls les changements effectifs sont enregistrés',()=>{
  const old={salePrice:8500000,minimumPrice:8000000};
  assert.equal(vehiclePriceChanged(old,{}),false);
  assert.equal(vehiclePriceChanged(old,{salePrice:8500000,minimumPrice:8000000}),false);
  assert.equal(vehiclePriceChanged(old,{salePrice:8400000}),true);
  assert.equal(vehiclePriceChanged(old,{minimumPrice:7900000}),true);
  assert.equal(vehiclePriceChanged({salePrice:0,minimumPrice:0},{salePrice:0,minimumPrice:0}),false);
});
