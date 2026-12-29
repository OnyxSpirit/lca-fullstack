import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('STAB-LCA-04 : les cinq saisies multipièces ont une largeur adaptée et un tableau transformable en fiches',()=>{
  for(const [file,kind] of [
    ['PartQuotationsPanel.tsx','quote'],['PartSalesPanel.tsx','sale'],['DirectPurchasesPanel.tsx','purchase'],['SparePartsPage.tsx','order'],['SavPricingRequestsPanel.tsx','sav-pricing'],
  ]){
    const source=read(`../src/modules/parts/${file}`);
    assert.match(source,/maxWidth="4xl"/,file);
    assert.match(source,new RegExp(`parts-entry-table parts-${kind}-table`),file);
    assert.match(source,/parts-entry-scroll/,file);
  }
  const css=read('../src/index.css');
  assert.match(css,/@media \(max-width: 900px\)/);
  assert.match(css,/\.parts-entry-table tbody \{ display: grid;/);
  assert.match(css,/\.parts-entry-table tbody tr \{ display: block;/);
  assert.match(css,/\.parts-entry-scroll \{ overflow-x: visible;/);
  for(const kind of ['quote','sale','purchase','order','sav-pricing'])assert.match(css,new RegExp(`\\.parts-${kind}-table td:nth-child\\(`),kind);
});

test('STAB-LCA-04 : les règles de largeur couvrent 360, 390, 768, 1 280 et 1 920 px',()=>{
  const modal=read('../src/components/ui/Modal.tsx'),css=read('../src/index.css');
  assert.match(modal,/p-4 sm:p-6 overflow-y-auto/);
  assert.match(modal,/relative w-full[\s\S]*max-h-\[90vh\]/);
  assert.match(modal,/'4xl': 'max-w-4xl'/);
  assert.match(css,/grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 285px\), 1fr\)\)/);
  for(const viewport of [360,390,768,1280,1920]){
    const outerPadding=viewport<640?16:24;
    const contentWidth=Math.min(viewport-2*outerPadding,896)-48;
    if(viewport<=900)assert.ok(contentWidth>=280,`${viewport} px : la fiche doit conserver au moins 280 px utiles`);
    else assert.ok(contentWidth>=760,`${viewport} px : le tableau de 760 px doit tenir dans la modale`);
  }
});

test('STAB-LCA-04 : le PDF historique utilise tous les résultats filtrés et propose impression et téléchargement',()=>{
  const page=read('../src/modules/parts/SparePartDetailPage.tsx');
  assert.match(page,/historyPdfPath=\(\)=>/);
  assert.match(page,/Object\.entries\(filters\)/);
  assert.match(page,/printOfficialPdf\(historyPdfPath\(\)\)/);
  assert.match(page,/downloadOfficialPdf\(historyPdfPath\(\)/);
  assert.doesNotMatch(page.slice(page.indexOf('historyPdfPath='),page.indexOf('historyPdfError=')),/movementPage|pageSize/);
});
