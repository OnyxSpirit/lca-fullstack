import assert from 'node:assert/strict';
import test from 'node:test';
import {pdfLines} from '../src/modules/treasury/bank-file-extraction.service.js';

test('OCR partiel : opération fiable, date de valeur et candidat incertain conservé',()=>{
 const parsed=pdfLines([
  'Solde initial: 1 000,00',
  'Date Date valeur Reference Libelle Debit Credit Solde',
  '01/10/2026 02/10/2026 REF123 Virement client 0,00 250,00 1250,00',
  '03/10/2026 REF456 Paiement illisible ???',
  'Date Date valeur Reference Libelle Debit Credit Solde',
  '04/10/2026 Solde total 1250,00'
 ].join('\n'),{});
 assert.equal(parsed.rows.length,2);
 assert.deepEqual(parsed.rows[1],['01/10/2026','02/10/2026','Virement client','REF123','250.00','','1250.00']);
 assert.equal(parsed.candidateCount,2);
 assert.deepEqual(parsed.candidates.map(item=>item.date),['03/10/2026']);
 assert.match(parsed.candidates[0]!.raw,/Paiement illisible/);
});

test('OCR ambigu : aucun montant ou sens inventé',()=>{
 const parsed=pdfLines('Date Debit Credit Solde\n01/10/2026 REF789 Paiement 250,00 1250,00',{});
 assert.equal(parsed.rows.length,1);
 assert.equal(parsed.candidates.length,1);
 assert.match(parsed.candidates[0]!.reason,/Sens/);
});

test('OCR : ligne monétaire sans date lisible conservée pour correction',()=>{
 const parsed=pdfLines('Date Debit Credit Solde\nO1/10/2026 REF789 Paiement 250,00 0,00 750,00',{});
 assert.equal(parsed.rows.length,1);
 assert.equal(parsed.candidates.length,1);
 assert.equal(parsed.candidates[0]?.date,'');
 assert.match(parsed.candidates[0]!.reason,/Date/);
});

test('OCR : montants entiers avec séparateurs de milliers',()=>{
 const parsed=pdfLines('Solde initial: 1 000 000\nDate Libellé Débit Crédit Solde\n05/11/2026 REF1 Fournisseur 150 000 0 850 000\n06/11/2026 REF2 Client 0 250 000 1 100 000',{});
 assert.deepEqual(parsed.rows.slice(1).map(row=>row[4]),['-150000.00','250000.00']);
 assert.deepEqual(parsed.rows.slice(1).map(row=>row[6]),['850000.00','1100000.00']);
});

test('PDF : montant et indicateur DR/CR explicite',()=>{
 const parsed=pdfLines('Date Narration Amount Balance\n05/11/2026 Fournisseur 150 000 DR\n06/11/2026 Client 250 000 CR',{});
 assert.deepEqual(parsed.rows.slice(1).map(row=>row[4]),['-150000.00','250000.00']);
 const withBalance=pdfLines('Solde initial: 1 000 000\nDate Narration Amount Direction Balance\n05/11/2026 Fournisseur 150 000 DR 850 000\n06/11/2026 Client 250 000 CR 1 100 000',{});
 assert.deepEqual(withBalance.rows.slice(1).map(row=>row[4]),['-150000.00','250000.00']);
 assert.deepEqual(withBalance.rows.slice(1).map(row=>row[6]),['850000.00','1100000.00']);
});

test('OCR : montant négatif entre parenthèses',()=>{
 const parsed=pdfLines('Date Description Amount\n05/11/2026 Frais (150,00)',{});
 assert.equal(parsed.rows[1]?.[4],'-150.00');
});
