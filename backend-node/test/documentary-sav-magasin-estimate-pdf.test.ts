import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {PNG} from 'pngjs';
import {renderRepairOrderDocument} from '../src/modules/documents/commercial-document.js';
import type {ResolvedDocumentMarks} from '../src/modules/document-marks/document-mark-policy.service.js';

test('devis issu d’un OR : PDF réel, marques proportionnelles et validation indivisible',async()=>{
  const mark=(width:number,height:number,channel:number)=>{const image=new PNG({width,height});for(let y=0;y<height;y++)for(let x=0;x<width;x++){const position=(y*width+x)*4;image.data[position+channel]=180;image.data[position+3]=255}return PNG.sync.write(image)};
  const marks={signatureBuffer:mark(240,60,2),stampBuffer:mark(90,130,0),signatureIdentity:'Responsable SAV fictif',signatureFunction:'Conseiller atelier'} as ResolvedDocumentMarks;
  const pdf=await renderRepairOrderDocument({agency_id:'1',order_number:'OR-CONTROLE-DEVIS-01',created_at:'2026-12-05',status:'waiting_approval',customer_name:'Client fictif',vehicle_label:'Véhicule fictif',vin:'VINCONTROLE000001',registration_number:'TEST-01',mileage_in:1000,complaint:'Contrôle documentaire',inspection:null,diagnostics:[{diagnosis:'Pièce à remplacer',recommendations:'Prévoir la réparation'}],interventions:[],estimateItems:[{item_type:'part',part_reference:'REF-TEST',description:'Pièce fictive',quantity:1,unit_price:100,discount:0,tax_rate:0,line_total:100}],estimateSummary:{subtotal:100,discount:0,tax:0,total:100,currencyCode:'XAF'},items:[],qualityControls:[],invoice:null},{legalName:'Concession fictive',agencyName:'Agence fictive',currencyCode:'XAF',logoCandidates:[]},marks);
  const directory=process.env.LCA_DOCUMENT_CONTROL_DIR??mkdtempSync(join(tmpdir(),'lca-documentary-estimate-'));await mkdir(directory,{recursive:true});const file=join(directory,'devis-ordre-reparation.pdf');await writeFile(file,pdf);
  const text=execFileSync('pdftotext',[file,'-'],{encoding:'utf8'}),info=execFileSync('pdfinfo',[file],{encoding:'utf8'}),images=execFileSync('pdfimages',['-list',file],{encoding:'utf8'});
  assert.match(pdf.subarray(0,5).toString(),/^%PDF-/);assert.doesNotMatch(text,/ACCEPTATION DU DEVIS|VALIDATION OFFICIELLE/i);assert.match(text,/100 FCFA/);assert.match(text,/Responsable SAV fictif/);assert.ok((images.match(/\simage\s/g)??[]).length>=2);assert.match(info,/Page size:\s+595\.28 x 841\.89 pts/);assert.match(info,/Pages:\s+1\b/);
  assert.ok(text.indexOf('TOTAL TTC')<text.indexOf('Signature du client')&&text.indexOf('TOTAL TTC')<text.indexOf('Responsable SAV · Signature et cachet'),'les deux signatures doivent suivre le récapitulatif financier');
  for(const page of text.split('\f').filter(value=>value.trim()))assert.ok(page.trim().length>40,'page blanche injustifiée');
});
