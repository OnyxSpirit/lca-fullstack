import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const page=readFileSync(new URL('../src/modules/parts/SparePartsPage.tsx',import.meta.url),'utf8');
const inventory=readFileSync(new URL('../src/modules/parts/PartsInventoryPanel.tsx',import.meta.url),'utf8');

test('FIN-COR-26 à 29 : onglets Magasin et inventaire réservé à sa section',()=>{
  const sections=["'catalog','Catalogue'","'categories','Catégories'","'locations','Emplacements'","'quotations','Devis Magasin'","'sales','Ventes directes'","'direct-purchases','Achats directs'","'invoices','Factures fournisseurs'","'inventory','Inventaire'","'transit','Caisse de transit'"];
  let previous=-1;for(const section of sections){const position=page.indexOf(section);assert.ok(position>previous,section);previous=position}
  assert.match(page,/filter\(\(\[, ,visible\]\)=>visible\)/);
  assert.match(page,/activeTab==='inventory'&&canAgency\('parts\.inventory\.view'\)&&<Card>/);
  assert.equal((page.match(/<PartsInventoryPanel /g)??[]).length,1);
  assert.match(page,/activeTab!=='inventory'&&<>/);
  assert.doesNotMatch(page,/<details><summary[^>]*>Inventaire/);
});

test('FIN-COR-30 : composant inventaire conservé avec filtres, exports et impression',()=>{
  for(const word of ['/parts-inventory?','ServerPagination','Exporter CSV','Exporter Excel','Imprimer','export-filtered/pdf'])assert.ok(inventory.includes(word),word);
  assert.doesNotMatch(page,/Inventaire PDF/);
});
