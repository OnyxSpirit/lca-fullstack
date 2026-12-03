import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {invoiceDocumentLines} from '../src/modules/documents/invoice-document-lines.js';
import {renderCommercialDocument,renderRepairOrderDocument} from '../src/modules/documents/commercial-document.js';

test('ERP17 PDF : TTC Atelier, lignes véhicule intactes et plafond lisible',async()=>{
 const identity={legalName:'LCA',agencyName:'ERP17 simulation',currencyCode:'XAF',logoCandidates:[]};
 const source=[{description:'Filtre ERP17',quantity:1,unit_price:20000,discount:0,tax_rate:18.9,tax_amount:3780,line_total:20000,repair_order_item_id:6},{description:'Main-d’œuvre ERP17',quantity:1,unit_price:35000,discount:0,tax_rate:18.9,tax_amount:6615,line_total:35000,repair_order_item_id:7}];
 const lines=invoiceDocumentLines(source);assert.deepEqual(lines.map(x=>x.line_total),[23780,41615]);assert.equal(source[0].line_total,20000);
 assert.equal(invoiceDocumentLines([{line_total:46371000,tax_amount:7371000}])[0].line_total,46371000);
 const invoice=await renderCommercialDocument('FACTURE',{number:'ERP17-SIM',document_date:'2026-10-11',customer_name:'Client simulé',subtotal:55000,discount_total:0,tax_total:10395,total:65395,tax_rate_snapshot:18.9,currency_code:'XAF'} as any,lines as any,identity);
 const order=await renderRepairOrderDocument({order_number:'ERP17-OR-SIM',created_at:'2026-10-11',status:'ready',customer_name:'Client simulé',vehicle_label:'Véhicule simulé',mileage_in:50,diagnostics:[],interventions:[],items:[],qualityControls:[],financialSummary:{subtotal:0,discount:0,tax:0,total:0,currencyCode:'XAF'},warrantyDocumentContext:{contractDecision:'APPLICABLE',contractStatus:'ACTIVE',eligibility:'ACTIVE',providerName:'Constructeur simulé',mileageLimit:100000,startDate:'2026-10-11',expiryDate:'2029-10-11',initialMileage:45,claim:null}},identity);
 const temporaryDirectory=await mkdtemp(path.join(tmpdir(),'erp17-pdf-'));
 const text=async(name:string,pdf:Buffer)=>{const pdfPath=path.join(temporaryDirectory,`${name}.pdf`),textPath=path.join(temporaryDirectory,`${name}.txt`);await writeFile(pdfPath,pdf);execFileSync('pdftotext',[pdfPath,textPath],{timeout:10_000});return readFile(textPath,'utf8')};
 try{
  const invoiceText=await text('invoice',invoice),orderText=await text('repair-order',order);
  assert.match(invoiceText,/23 780 FCFA/);assert.match(invoiceText,/41 615 FCFA/);assert.match(invoiceText,/65 395 FCFA/);
  assert.match(orderText,/100 000 km/);assert.doesNotMatch(orderText,/100 \/000/);
 }finally{await rm(temporaryDirectory,{recursive:true,force:true})}
 if(process.env.ERP17_PDF_DIR){await mkdir(process.env.ERP17_PDF_DIR,{recursive:true});await writeFile(process.env.ERP17_PDF_DIR+'/facture-simulee.pdf',invoice);await writeFile(process.env.ERP17_PDF_DIR+'/or-simule.pdf',order);}
});

test('SAV/Magasin 03 PDF : la ligne de diagnostic autonome affiche son TTC',async()=>{
 const identity={legalName:'LCA',agencyName:'Qualification SAV',currencyCode:'XAF',logoCandidates:[]};
 const source={description:'Prestation de diagnostic',quantity:1,unit_price:25000,discount:0,tax_rate:18,tax_amount:4500,line_total:25000,source_type:'SERVICE_DIAGNOSTIC',repair_order_item_id:null};
 const [line]=invoiceDocumentLines([source]);
 assert.equal(line?.line_total,29500);
 assert.equal(source.line_total,25000);
 const pdf=await renderCommercialDocument('FACTURE',{number:'FAC-DIAG-SIM',document_date:'2026-11-30',customer_name:'Client simulé',subtotal:25000,discount_total:0,tax_total:4500,total:29500,tax_rate_snapshot:18,currency_code:'XAF'} as any,[line] as any,identity);
 const contents=execFileSync('pdftotext',['-layout','-','-'],{input:pdf,encoding:'utf8',timeout:10_000});
 assert.match(contents,/Prestation de diagnostic[^\n]*29 500 FCFA/);
 assert.match(contents,/TOTAL TTC[^\n]*29 500 FCFA/);
 if(process.env.ERP17_PDF_DIR){await mkdir(process.env.ERP17_PDF_DIR,{recursive:true});await writeFile(path.join(process.env.ERP17_PDF_DIR,'facture-diagnostic-simulee.pdf'),pdf);}
});
