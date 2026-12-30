import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
import {PNG} from 'pngjs';
import {renderRepairOrderDocument} from '../src/modules/documents/commercial-document.js';

const identity={legalName:'La Congolaise de l’Automobile',agencyName:'Agence fictive',agencyAddress:'Brazzaville',currencyCode:'XAF',timezone:'Africa/Brazzaville'};
const base={agency_id:'1',order_number:'OR-FICTIF',status:'ready',created_at:'2026-12-29',customer_name:'Client fictif',vehicle_label:'Véhicule fictif',vin:'VIN-FICTIF',mileage_in:1200,complaint:'Contrôle',diagnostics:[],interventions:[],items:[],financialSummary:{subtotal:0,discount:0,tax:0,total:0},officialSummary:true,workflowTechnicians:[],partReconciliation:[],workflowHistory:[],qualityControls:[]};
const pdfPages=(buffer:Buffer)=>{const result=spawnSync('pdfinfo',['-'],{input:buffer,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return Number(/^Pages:\s+(\d+)/m.exec(result.stdout)?.[1]??0)};

test('STAB-LCA-03 fiche OR courte sur une page et longue sans perte de ligne',async()=>{
  const image=new PNG({width:72,height:36});for(let y=8;y<28;y++)for(let x=8;x<64;x++){const offset=(y*image.width+x)*4;image.data[offset]=170;image.data[offset+3]=255}
  const mark=PNG.sync.write(image),marks={signatureBuffer:mark,stampBuffer:mark,signatureIdentity:'Responsable fictif',stampIdentity:'Cachet fictif'} as any;
  const short=await renderRepairOrderDocument(base,identity,marks);
  assert.equal(pdfPages(short),1);
  const items=Array.from({length:80},(_,index)=>({id:index+1,item_type:'part',part_reference:`PIECE-${String(index+1).padStart(3,'0')}`,description:`Filtre fictif ${index+1}`,quantity:1,unit_price:100,discount:0,tax_rate:18.9,line_total:100,status:'active'}));
  const long=await renderRepairOrderDocument({...base,items,financialSummary:{subtotal:8000,discount:0,tax:1512,total:9512}},identity,marks);
  assert.ok(pdfPages(long)>1);
  const extracted=spawnSync('pdftotext',['-','-'],{input:long,encoding:'utf8'});
  assert.equal(extracted.status,0,extracted.stderr);
  assert.match(extracted.stdout,/PIECE-001/);
  assert.match(extracted.stdout,/PIECE-080/);
  assert.doesNotMatch(extracted.stdout,/VALIDATION OFFICIELLE/i);
});

test('STAB-LCA-05 fiche OR : véhicule, quantité entière, facturation et contrôle qualité structuré',async()=>{
 const pdf=await renderRepairOrderDocument({...base,vehicle_label:'Toyota Corolla',items:[{item_type:'part',part_reference:'FILTRE-01',description:'Filtre à huile',quantity:1,unit_price:15000,discount:0,tax_rate:18.9,line_total:15000,status:'active'}],financialSummary:{subtotal:15000,discount:0,tax:2835,total:17835},invoice:{invoice_number:'FACT-FICTIVE',total:17835,amount_paid:10000,balance_due:7835},qualityControls:[{result:'passed',planned_work_completed:true,defect_corrected:true,road_test_performed:false,no_leaks:true,levels_checked:true,cleanliness_checked:true,observations:'Essai routier à prévoir'}]},identity);
 const text=spawnSync('pdftotext',['-','-'],{input:pdf,encoding:'utf8'});assert.equal(text.status,0,text.stderr);
 for(const label of ['Toyota Corolla','FILTRE-01','FACT-FICTIVE','CONTRÔLE QUALITÉ','Travaux prévus réalisés','Essai routier','Essai routier à prévoir','TOTAL TTC'])assert.match(text.stdout,new RegExp(label));
 assert.doesNotMatch(text.stdout,/\b1\.00\b|VALIDATION OFFICIELLE/i);
 for(const page of text.stdout.split('\f').filter(value=>value.trim()))assert.match(page,/ORDRE DE RÉPARATION/);
});
