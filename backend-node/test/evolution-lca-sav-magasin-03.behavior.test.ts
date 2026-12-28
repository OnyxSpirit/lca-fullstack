import test from 'node:test';
import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';
import{resolve}from'node:path';

const root=resolve(import.meta.dirname,'..');
const migration=readFileSync(resolve(root,'database/migrations/140_sav_diagnostic_pricing_and_parts_quotes.sql'),'utf8');
const deductionMigration=readFileSync(resolve(root,'database/migrations/141_sav_diagnostic_deduction_quote_snapshot.sql'),'utf8');
const fulfillmentMigration=readFileSync(resolve(root,'database/migrations/142_part_customer_order_fulfillment.sql'),'utf8');
const workshop=readFileSync(resolve(root,'src/modules/workshop/workshop.routes.ts'),'utf8');
const parts=readFileSync(resolve(root,'src/modules/parts/part-sales.routes.ts'),'utf8');
const conditionalQualification=readFileSync(resolve(root,'scripts/qualification-conditional-integrations.sh'),'utf8');
const diagnosticsUi=readFileSync(resolve(root,'../frontend/src/modules/service/DiagnosticsPanel.tsx'),'utf8');
const quotationsUi=readFileSync(resolve(root,'../frontend/src/modules/parts/PartQuotationsPanel.tsx'),'utf8');

test('SAV-MAG-03 tarification historique conservatrice et facture diagnostic unique',()=>{
 assert.match(migration,/pricing_mode ENUM\('UNKNOWN','FREE','PAID'\) NOT NULL DEFAULT 'UNKNOWN'/);
 assert.match(migration,/UNIQUE KEY uq_invoice_service_diagnostic/);
 assert.match(workshop,/diagnostic_completed_at/);
 assert.match(workshop,/service-diagnostics\/:id\/invoice/);
 assert.match(workshop,/SELECT id,invoice_number FROM invoices WHERE service_diagnostic_id=\?/);
 assert.doesNotMatch(migration,/UPDATE service_diagnostics\s+SET pricing_mode/);
});

test('SAV-MAG-03 gratuit explicite, payant positif et paiement non préalable',()=>{
 assert.match(workshop,/\['FREE','PAID'\]/);
 assert.match(workshop,/amount<=0/);
 assert.match(workshop,/pricing_accepted_at=NOW\(\)/);
 assert.doesNotMatch(workshop,/payment.*service-diagnostics\/:id\/complete/i);
 assert.match(workshop,/taxMode==='TAX_EXEMPT'/);
 assert.match(workshop,/service\.tax\.override/);
 assert.match(workshop,/tax_mode=\?,tax_justification=\?/);
});

test('SAV-MAG-03 déduction bornée, unique et distincte du paiement',()=>{
 assert.match(migration,/UNIQUE KEY uq_repair_order_diagnostic_deduction/);
 assert.match(deductionMigration,/quoted_diagnostic_deduction_ht/);
 assert.match(workshop,/Math\.min\(Number\(diagnostic\.quoted_diagnostic_deduction_ht/);
 assert.match(workshop,/Déduction diagnostic HT/);
 assert.match(workshop,/Déduction des frais de diagnostic/);
 assert.match(workshop,/discount_total/);
});

test('SAV-MAG-03 devis Magasin sans contrôle bloquant de stock',()=>{
 const create=parts.slice(parts.indexOf("partSalesRouter.post('/part-quotations'"),parts.indexOf("partSalesRouter.post('/part-quotations/:id/issue'"));
 const pricing=parts.slice(parts.indexOf("async function priceQuotation"),parts.indexOf("partSalesRouter.post('/part-quotations'"));
 assert.match(create,/await priceQuotation/);
 assert.match(pricing,/FROM parts WHERE id=\? AND is_active=TRUE/);
 assert.doesNotMatch(create+pricing,/Stock disponible insuffisant|reserved_stock=reserved_stock/);
 assert.match(parts,/GREATEST\(qi.quantity-COALESCE\(SUM\(st.current_stock-st.reserved_stock\),0\),0\) missing_quantity/);
 assert.match(parts,/part-quotations\/:id\/document/);
 assert.match(parts,/archivePartQuotation/);
});

test('SAV-MAG-03 acceptation Magasin idempotente sans commande fournisseur automatique',()=>{
 const accept=parts.slice(parts.indexOf("partSalesRouter.post('/part-quotations/:id/accept'"),parts.indexOf("partSalesRouter.post('/part-quotations/:id/refuse'"));
 assert.match(accept,/SELECT id,order_number FROM part_customer_orders WHERE quotation_id=\? FOR UPDATE/);
 assert.match(accept,/INSERT INTO part_customer_orders/);
 assert.match(accept,/parts:supply-need-created/);
 assert.doesNotMatch(accept,/purchase_orders|INSERT INTO purchase/);
});

test('SAV-MAG-03 réutilise achats et stock pour réception et livraison partielle',()=>{
 assert.match(fulfillmentMigration,/part_customer_order_supply_links/);
 assert.match(fulfillmentMigration,/part_customer_order_reservations/);
 assert.match(parts,/part-customer-orders\/:id\/reservations/);
 assert.match(parts,/part-customer-orders\/:id\/deliveries/);
 assert.match(parts,/part_customer_delivery/);
});

test('SAV-MAG-03 scopes exclusivement OWN ou AGENCY',()=>{
 assert.match(migration,/WHERE existing.scope IN\('OWN','AGENCY'\)/);
 assert.doesNotMatch(migration,/'GLOBAL'/);
});

test('SAV-MAG-03 rend la nouvelle intégration MySQL obligatoire',()=>{
 assert.match(conditionalQualification,/inventory_count" = "215"/);
 assert.match(conditionalQualification,/export RUN_SAV_MAGASIN_03_MYSQL=1/);
});

test('SAV-MAG-03 interface catalogue, disponibilité, recherche et refus motivé',()=>{
 assert.match(diagnosticsUi,/Recherche par référence ou désignation/);
 assert.match(diagnosticsUi,/disponible : \{part\.availableStock\}/);
 assert.doesNotMatch(diagnosticsUi,/Identifiant de la pièce/);
 assert.match(quotationsUi,/Rechercher par devis ou destinataire/);
 assert.match(quotationsUi,/Rechercher une pièce/);
 assert.match(quotationsUi,/Enregistrer le refus/);
});
