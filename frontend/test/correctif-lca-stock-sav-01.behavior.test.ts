import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const stock=read('../src/modules/vehicles/VehiclesListPage.tsx');
const catalog=read('../src/modules/vehicles/CommercialCatalogPage.tsx');
const sav=read('../src/modules/service/NewRepairOrderModal.tsx');
const pdf=read('../src/services/businessPdf.ts');

test('STOCK-SAV-UI-01 illustration, navigation et points d’entrée corrigés',()=>{
  assert.match(catalog,/Importer une photographie/);
  assert.match(catalog,/Remplacer/);
  assert.match(catalog,/Retirer la photographie/);
  assert.match(stock,/Commande d’origine #\{vehicleOrderId\}/);
  assert.doesNotMatch(stock,/aria-label="Trier par"/);
  assert.doesNotMatch(stock,/>Transferts inter-agences<\/Button>/);
});

test('STOCK-SAV-UI-02 inventaire ouvert une seule fois sans téléchargement de secours',()=>{
  const implementation=pdf.slice(pdf.indexOf('export async function openOfficialPdf'));
  assert.equal((implementation.match(/window\.open/g)??[]).length,1);
  assert.doesNotMatch(implementation,/\.download\s*=/);
  assert.match(stock,/inventoryPdfParams/);
});

test('STOCK-SAV-UI-03 diagnostic strict et trois qualités seulement',()=>{
  for(const label of ['Propriétaire','Conducteur','Responsable flotte'])assert.match(sav,new RegExp(label));
  assert.doesNotMatch(sav,/FLEET:'Flotte'/);
  assert.match(sav,/Immatriculation \*/);
  assert.match(sav,/VIN \*/);
  assert.match(sav,/sans les lettres I, O ou Q/);
});
