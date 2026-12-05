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
