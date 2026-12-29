import assert from 'node:assert/strict';
import test from 'node:test';
import {quoteValidity,QUOTE_VALIDITY_DAYS,EXPIRED_QUOTE_MESSAGE} from '../src/shared/quote-validity.js';

test('EVO-DEV-01 : 30 jours calendaires, jour limite inclus et fuseau métier',()=>{
  assert.equal(QUOTE_VALIDITY_DAYS,30);
  assert.match(EXPIRED_QUOTE_MESSAGE,/nouvelle révision/);
  assert.deepEqual(quoteValidity(null),{issuedDate:null,validUntilDate:null,validityDays:30,isExpired:false});
  const issued='2026-12-29 09:00:00';
  assert.deepEqual(quoteValidity(issued,{now:new Date('2027-01-28T22:59:59Z')}),{issuedDate:'2026-12-29',validUntilDate:'2027-01-28',validityDays:30,isExpired:false});
  assert.equal(quoteValidity(issued,{now:new Date('2027-01-28T23:00:00Z')}).isExpired,true);
  assert.equal(quoteValidity('2026-12-28 23:30:00',{now:new Date('2027-01-29T00:00:00Z')}).validUntilDate,'2027-01-28');
  assert.equal(quoteValidity('2027-01-29 10:00:00',{now:new Date('2027-02-28T12:00:00Z')}).validUntilDate,'2027-02-28');
});
