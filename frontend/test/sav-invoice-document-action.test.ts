import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../src/modules/service/SavBusinessSections.tsx',import.meta.url),'utf8');
const billing=source.slice(source.indexOf('export const SavBillingSection='),source.indexOf('type Balance='));

test('Facturation SAV ouvre l’archive de la facture sélectionnée sans quitter la page',()=>{
  assert.match(billing,/openOfficialPdf\(`\/sav\/invoices\/\$\{encodeURIComponent\(invoiceId\)\}\/pdf`\)/);
  assert.match(billing,/onClick=\{\(\)=>viewInvoice\(invoice\.id\)\}>Document/);
  assert.doesNotMatch(billing,/navigate\(`\/billing\//);
  assert.match(billing,/InvoicePaymentForm invoice=\{invoice\} canCollect=\{can\('service\.billing\.collect'\)&&can\('billing\.payment\.collect'\)\}/);
  assert.match(billing,/apiRequest<SavInvoicePage>\(`\/sav\/invoices\?/);
});
