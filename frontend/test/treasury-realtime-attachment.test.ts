import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const page=readFileSync(new URL('../src/modules/treasury/TreasuryPage.tsx',import.meta.url),'utf8');
const bootstrap=readFileSync(new URL('../src/components/AppBootstrap.tsx',import.meta.url),'utf8');

test('le formulaire rattache les nouveaux comptes à une agence du périmètre',()=>{
  assert.doesNotMatch(page,/Rattachement du compte/);
  assert.match(page,/accountTerritories\.data\?\.agencies\.map/);
  assert.match(page,/agencyId:accountForm\.agencyId/);
});

test('les KPI sont ventilés par devise et séparent les transferts internes',()=>{
  assert.match(page,/summary\.data\?\.byCurrency/);
  assert.match(page,/Solde interne net/);
  assert.match(page,/Entrées internes/);
  assert.match(page,/Sorties internes/);
  assert.match(page,/Transactions internes/);
  assert.doesNotMatch(page,/(Solde|Entrées|Sorties) externes/);
});

test('les événements ciblent les familles de clés RH et Trésorerie',()=>{
  assert.match(bootstrap,/treasuryEvents/);
  assert.match(bootstrap,/hrEvents/);
  assert.match(bootstrap,/queryKey:\['treasury'\]/);
  assert.match(bootstrap,/queryKey:\['hr'\]/);
  assert.match(bootstrap,/socket\.on\('connect',resynchronize\)/);
});
