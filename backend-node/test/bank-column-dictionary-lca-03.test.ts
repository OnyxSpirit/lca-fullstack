import assert from 'node:assert/strict';
import test from 'node:test';
import {detectBankColumns,normalizeBankHeader} from '../src/modules/treasury/bank-column-dictionary.js';
import {inspectBankColumns,parseBankCsv} from '../src/modules/treasury/bank-reconciliation.service.js';

const upload=(body:string)=>({originalName:'releve.csv',mimeType:'text/csv',buffer:Buffer.from(body)});

test('colonne reconnue ignorée explicitement reste exclue',()=>{
 const file=upload('Date;Libellé;Montant;Solde\n05/11/2026;Dépôt;+20;120');
 const parsed=parseBankCsv(file,{ignoredHeaders:['Solde']});
 assert.equal(parsed.mapping.balanceAfter,undefined);
 assert.equal(parsed.lines[0]?.balanceAfter,null);
 assert.equal(inspectBankColumns(file,{ignoredHeaders:['Solde']}).mapping.balanceAfter,undefined);
});

test('en-têtes français et anglais, variantes et ordre inversé',()=>{
 assert.equal(normalizeBankHeader(' DÉBIT\u00a0'),normalizeBankHeader('debit.'));
 const detected=detectBankColumns(['Running Balance','Deposit','Withdrawal','Narration','Transaction Date','Ref No']);
 assert.deepEqual(detected.mapping,{balanceAfter:'Running Balance',credit:'Deposit',debit:'Withdrawal',description:'Narration',operationDate:'Transaction Date',reference:'Ref No'});
 const result=parseBankCsv(upload('Running Balance;Deposit;Withdrawal;Narration;Transaction Date;Ref No\n850000,00;0,00;150000,00;Règlement fournisseur;05/11/2026;RF1'),{decimalSeparator:'COMMA',dateOrder:'DMY'});
 assert.equal(result.lines[0]?.signedAmount,'-150000.00');
 assert.equal(result.lines[0]?.balanceAfter,'850000.00');
});

test('montant et sens DR/CR, date de valeur et colonnes facultatives',()=>{
 const result=parseBankCsv(upload('Date de valeur;Date;Montant;Sens;Libellé\n06/11/2026;05/11/2026;150000,00;DR;Paiement\n07/11/2026;06/11/2026;250000,00;CR;Encaissement'),{decimalSeparator:'COMMA'});
 assert.deepEqual(result.lines.map(x=>x.signedAmount),['-150000.00','250000.00']);
 assert.equal(result.lines[0]?.valueDate,'2026-11-06');
 assert.equal(result.lines[0]?.reference,null);
 assert.equal(result.lines[0]?.balanceAfter,null);
});

test('sens ambigu rejeté sans déduction arbitraire',()=>{
 assert.throws(()=>parseBankCsv(upload('Date;Montant;Sens;Libellé\n05/11/2026;150,00;?;Paiement'),{decimalSeparator:'COMMA'}),/sens bancaire ambigu/);
});

test('date de valeur seule conservée sans date d’opération inventée',()=>{
 const parsed=parseBankCsv(upload('Value Date;Narration;Amount\n05/11/2026;Versement;+250,00'),{decimalSeparator:'COMMA',dateOrder:'DMY'});
 assert.equal(parsed.lines[0]?.operationDate,null);
 assert.equal(parsed.lines[0]?.valueDate,'2026-11-05');
 assert.equal(parsed.periodStart,'2026-11-05');
});

test('mois en lettres et ordre américain explicite du profil',()=>{
 const text=parseBankCsv(upload('Booking Date;Narration;Amount\n5 November 2026;Versement;+250.00'),{});
 assert.equal(text.lines[0]?.operationDate,'2026-11-05');
 const american=parseBankCsv(upload('Booking Date;Narration;Amount\n11/05/2026;Versement;+250.00'),{dateOrder:'MDY'});
 assert.equal(american.lines[0]?.operationDate,'2026-11-05');
});

test('colonne non reconnue corrigible sans modifier le profil partagé',()=>{
 const file=upload('Date;Texte banque;Somme;Solde\n05/11/2026;Versement;+250.00;1250.00');
 const inspected=inspectBankColumns(file,{});
 assert.deepEqual(inspected.unrecognized,['Texte banque','Somme']);
 const parsed=parseBankCsv(file,{mapping:{operationDate:'Date',description:'Texte banque',signedAmount:'Somme',balanceAfter:'Solde'}});
 assert.equal(parsed.lines[0]?.description,'Versement');
 assert.equal(parsed.lines[0]?.signedAmount,'250.00');
});

test('imperfection OCR mineure sans rapprochement approximatif des sens',()=>{
 const detected=detectBankColumns(['Narratlon','Debitx','Creditx']);
 assert.equal(detected.mapping.description,'Narratlon');
 assert.deepEqual(detected.unrecognized,['Debitx','Creditx']);
});

test('montant négatif entre parenthèses dans un CSV',()=>{
 const parsed=parseBankCsv(upload('Date;Libellé;Montant\n05/11/2026;Frais;(150,00)'),{decimalSeparator:'COMMA'});
 assert.equal(parsed.lines[0]?.signedAmount,'-150.00');
});

test('PDF OCR avec colonnes crédit et débit inversées',async()=>{
 const {pdfLines}=await import('../src/modules/treasury/bank-file-extraction.service.js');
 const parsed=pdfLines('Date Credit Debit Solde\n05/11/2026 REF1 Encaissement 250,00 0,00 1250,00',{});
 assert.equal(parsed.rows[1]?.[4],'250.00');
});

test('date anglaise ambiguë exige un ordre explicite',()=>{
 assert.throws(()=>parseBankCsv(upload('Booking Date;Narration;Amount\n05/11/2026;Versement;+250.00'),{}),/Ordre des dates ambigu/);
});
