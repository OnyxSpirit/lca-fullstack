import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import PDFDocument from 'pdfkit';
import {bankExtractionDiagnostics,extractBankFile} from '../src/modules/treasury/bank-file-extraction.service.js';
import {parseBankCsv} from '../src/modules/treasury/bank-reconciliation.service.js';

const enabled=process.env.BANK_OCR_REAL_TEST==='1';
async function pdf(pages:string[][]){const doc=new PDFDocument({size:'A4',margin:40}),chunks:Buffer[]=[];doc.on('data',chunk=>chunks.push(chunk));const done=new Promise<Buffer>(resolve=>doc.on('end',()=>resolve(Buffer.concat(chunks))));pages.forEach((lines,index)=>{if(index)doc.addPage();doc.font('Courier').fontSize(15);for(const line of lines)doc.text(line,{lineGap:7})});doc.end();return done}

test('PDF bancaire image seul sur deux pages : OCR réel, dates, références, débits, crédits et soldes',{skip:!enabled,timeout:180000},async()=>{
 const diagnostics=await bankExtractionDiagnostics();assert.equal(diagnostics.ready,true,'Poppler, Tesseract, fra et eng doivent être disponibles');
 const directory=mkdtempSync(join(tmpdir(),'lca-bank-ocr-real-'));
 try{
  const digital=await pdf([
   ['Banque: Banque Fictive','Compte: TEST-000123','Devise: XAF','Période: 01/10/2026 au 31/10/2026','Solde initial: 5000,00','Date Reference Libelle Debit Credit Solde','01/10/2026 TRX111 Virement recu 0,00 1250,50 6250,50','02/10/2026 TRX222 Frais bancaires 50,00 0,00 6200,50'],
   ['Date Reference Libelle Debit Credit Solde','03/10/2026 TRX333 Depot client 0,00 300,00 6500,50','Solde final: 6500,50']
  ]);
  const digitalPath=join(directory,'digital.pdf'),prefix=join(directory,'scan');writeFileSync(digitalPath,digital);execFileSync('pdftoppm',['-png','-r','180',digitalPath,prefix]);
  const images=readdirSync(directory).filter(name=>/^scan-\d+\.png$/.test(name)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));assert.equal(images.length,2);
  const tsv=execFileSync('tesseract',[join(directory,images[0]!),'stdout','-l','fra+eng','--psm','6','tsv'],{encoding:'utf8'});assert.match(tsv,/level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext/);assert.ok(tsv.split('\n').length>10,'Tesseract doit fournir des mots et leurs coordonnées');
  const scanned=new PDFDocument({size:'A4',margin:0}),parts:Buffer[]=[];scanned.on('data',chunk=>parts.push(chunk));const finished=new Promise<Buffer>(resolve=>scanned.on('end',()=>resolve(Buffer.concat(parts))));images.forEach((image,index)=>{if(index)scanned.addPage();scanned.image(join(directory,image),0,0,{width:595.28,height:841.89})});scanned.end();const imageOnly=await finished,scannedPath=join(directory,'image-only.pdf');writeFileSync(scannedPath,imageOnly);
  assert.equal(execFileSync('pdftotext',[scannedPath,'-'],{encoding:'utf8'}).trim(),'','Le PDF de test doit être exclusivement composé d’images');
  const result=await extractBankFile({originalName:'releve-fictif-numérisé.pdf',mimeType:'application/pdf',buffer:imageOnly},{});
  assert.equal(result.format,'PDF_OCR');assert.equal(result.engine,'tesseract');
  const parsed=parseBankCsv(result.upload,{...result.input,mapping:(result.input as any).mapping});
  assert.equal(parsed.lines.length,3);assert.deepEqual(parsed.lines.map(line=>line.operationDate),['2026-10-01','2026-10-02','2026-10-03']);
  assert.deepEqual(parsed.lines.map(line=>line.reference),['TRX111','TRX222','TRX333']);
  assert.deepEqual(parsed.lines.map(line=>line.signedAmount),['1250.50','-50.00','300.00']);
  assert.deepEqual(parsed.lines.map(line=>line.balanceAfter),['6250.50','6200.50','6500.50']);
  assert.equal(parsed.totalCredits,'1550.50');assert.equal(parsed.totalDebits,'50.00');
  assert.equal(result.metadata.bankName,'Banque Fictive');assert.equal(result.metadata.accountNumber,'TEST-000123');
  assert.equal((result.input as any).openingBalance,'5000.00');assert.equal((result.input as any).closingBalance,'6500.50');
 }finally{rmSync(directory,{recursive:true,force:true})}
});
