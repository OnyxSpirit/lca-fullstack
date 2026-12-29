import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import test from 'node:test';
import {PNG} from 'pngjs';
import {renderOfficialRecord} from '../src/modules/documents/official-record-document.js';
import {renderCommercialDocument,renderRepairOrderDocument} from '../src/modules/documents/commercial-document.js';

test('EVO-DOC-01 rend un devis Magasin compact et un inventaire paginé avec marques',async()=>{
 const identity={legalName:'La Congolaise de l’Automobile',agencyName:'Agence laboratoire',agencyAddress:'Brazzaville',phone:'000000000',rccm:'RCCM-FICTIF',taxIdentifier:'NIU-FICTIF',currencyCode:'XAF',timezone:'Africa/Brazzaville'};
 const png=new PNG({width:72,height:36});for(let y=8;y<28;y++)for(let x=8;x<64;x++){const offset=(y*png.width+x)*4;png.data[offset]=170;png.data[offset+3]=255}const mark=PNG.sync.write(png);
 const quote=await renderOfficialRecord({identity,title:'DEVIS MAGASIN',reference:'DEV-FICTIF-001',fields:[{label:'Client',value:'Client fictif'},{label:'Référence',value:'DEV-FICTIF-001'},{label:'Régime fiscal',value:'Avec TVA'},{label:'Date',value:'28/12/2026'},{label:'Montant brut HT',value:'120 000 XAF'},{label:'Remises',value:'5 000 XAF'},{label:'Montant net HT',value:'115 000 XAF'},{label:'TVA',value:'20 700 XAF'},{label:'Total TTC',value:'135 700 XAF'},{label:'Notes',value:'Livraison au comptoir'}],longText:{title:'DÉTAIL',text:'FILTRE-001 — Filtre fictif — 2 × 30 000 XAF\nHUILE-001 — Huile fictive — 1 × 60 000 XAF'},marks:{signatureBuffer:mark,stampBuffer:mark,signatureIdentity:'Responsable fictif',stampIdentity:'Cachet fictif'}});
 assert.equal(quote.subarray(0,5).toString(),'%PDF-');await writeFile('/tmp/evo-pr-sav-02-devis-magasin.pdf',quote);
 const inventory=await renderOfficialRecord({identity,title:'INVENTAIRE DES PIÈCES',reference:'80 lignes',columns:[{label:'Référence',key:'reference',width:82},{label:'Désignation',key:'name',width:220},{label:'Stock',key:'stock',width:60},{label:'Réservé',key:'reserved',width:70},{label:'Disponible',key:'available',width:79}],rows:Array.from({length:80},(_,index)=>({reference:`PIECE-${index+1}`,name:`Pièce fictive ${index+1}`,stock:100,reserved:2,available:98}))});
 assert.equal(inventory.subarray(0,5).toString(),'%PDF-');await writeFile('/tmp/evo-pr-sav-02-inventaire.pdf',inventory);
 const invoice=await renderCommercialDocument('FACTURE',{agency_id:'1',invoice_type:'parts',number:'FAC-PIÈCES-FICTIVE',document_date:'2026-12-28',customer_name:'Client fictif',related_number:'VPR-FICTIVE',part_sale_id:'1',tax_mode:'TAX_EXEMPT',subtotal:48000,discount_total:0,tax_total:0,total:48000,currency_code:'XAF'},Array.from({length:4},(_,index)=>({description:`Pièce fictive ${index+1}`,quantity:1,unit_price:12000,discount:0,tax_rate:0,line_total:12000})),identity,null,'CONTRACT_COMPACT',{signatureBuffer:mark,stampBuffer:mark,signatureIdentity:'Responsable fictif',stampIdentity:'Cachet fictif'});
 assert.equal(invoice.subarray(0,5).toString(),'%PDF-');await writeFile('/tmp/evo-pr-sav-02-facture-pieces.pdf',invoice);
 const order=await renderRepairOrderDocument({agency_id:'1',order_number:'OR-FICTIF-001',status:'planned',created_at:'2026-12-28',customer_name:'Client fictif',vehicle_label:'Véhicule fictif',vin:'VIN-FICTIF',mileage_in:1200,complaint:'Contrôle courant',diagnostics:[],interventions:[],items:[],financialSummary:{subtotal:0,discount:0,tax:0,total:0}},identity,{signatureBuffer:mark,stampBuffer:mark,signatureIdentity:'Responsable fictif',stampIdentity:'Cachet fictif'});
 assert.equal(order.subarray(0,5).toString(),'%PDF-');await writeFile('/tmp/evo-pr-sav-02-ordre-reparation.pdf',order);
});
