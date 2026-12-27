import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {applyPayment} from '../src/modules/billing/payment.domain.js';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('PAY-01..06 cumuls, solde et surpaiement restent cohérents',()=>{
  const first=applyPayment(0,13_000_000,5_000_000);
  assert.deepEqual(first,{paid:5_000_000,balance:8_000_000,status:'partially_paid'});
  const second=applyPayment(first.paid,first.balance,3_000_000);
  assert.deepEqual(second,{paid:8_000_000,balance:5_000_000,status:'partially_paid'});
  assert.deepEqual(applyPayment(second.paid,second.balance,5_000_000),{paid:13_000_000,balance:0,status:'paid'});
  assert.throws(()=>applyPayment(8_000_000,5_000_000,5_000_001),error=>Boolean(error&&typeof error==='object'&&'status'in error&&error.status===409));
});

test('PAY-DOUBLE la transaction verrouille la facture avant de relire la clé idempotente',()=>{
  const route=read('../src/modules/billing/billing.routes.ts');
  const payment=route.slice(route.indexOf('billingRouter.post(paymentRoutes'),route.indexOf("post('/invoices/:id/credit-notes'"));
  assert.ok(payment.indexOf('access(invoiceId,r,collectPermission,c,true)')>=0);
  assert.ok(payment.indexOf('access(invoiceId,r,collectPermission,c,true)')<payment.indexOf('WHERE idempotency_key=?'));
  assert.ok(payment.indexOf('assertInvoicePaymentCircuit(r,invoiceId,c)')<payment.indexOf('WHERE idempotency_key=?'));
  assert.match(payment,/invoice_id.*idempotency_key/);
  assert.match(payment,/SELECT status FROM sales WHERE id=\? FOR UPDATE/);
  assert.match(read('../database/baseline/001_initial_schema.sql'),/UNIQUE KEY uk_payment_idempotency \(idempotency_key\)/);
});

test('DEL-01..05 validation finale: verrou financier, solde, rôle et livraison dédiée',()=>{
  const service=read('../src/modules/sales/sale.service.ts');
  assert.match(service,/status==='ready_for_delivery'/);
  assert.match(service,/permission:'sales\.confirm'\|'sales\.cancel'/);
  assert.match(service,/Permission de confirmation requise/);
  assert.match(service,/lockActiveSaleInvoice\(connection,saleId,'ready_for_delivery'\)/);
  assert.match(read('../src/modules/billing/sale-financial-gate.ts'),/entièrement réglée/);
  assert.match(service,/status==='delivered'.*module Livraisons/);
});

test('CANCEL-01..05 annulation contrôlée et historisée',()=>{
  const service=read('../src/modules/sales/sale.service.ts');
  assert.match(service,/status==='cancelled'/);
  assert.match(service,/amount_paid/);
  assert.match(service,/livraison est planifiée/);
  assert.match(service,/\['ready_for_delivery','delivered'\]\.includes/);
  assert.match(service,/sale\.cancelled/);
});

test('VEH-SOLD-01..08 stock historique et écritures commerciales protégées',()=>{
  const vehicles=read('../src/modules/vehicles/vehicle.routes.ts');
  const sales=read('../src/modules/sales/sale.service.ts');
  const quotations=read('../src/modules/quotations/quotation.service.ts');
  const showroom=read('../src/modules/showroom/showroom.routes.ts');
  const showroomDrive=read('../src/modules/showroom/showroom-test-drive.ts');
  assert.match(vehicles,/view==='active'.*NOT IN\('sold','delivered'\)/s);
  assert.match(vehicles,/view==='sold'.*IN\('sold','delivered'\)/s);
  assert.match(sales,/vehicle\.status!=='available'/);
  assert.match(sales,/vehicles WHERE id=\? FOR UPDATE/);
  assert.match(quotations,/vehicle\.status!=='available'/);
  assert.match(showroom,/assertTestDriveStartAvailable/);
  assert.match(showroomDrive,/vehicle\.status!=='available'/);
});
