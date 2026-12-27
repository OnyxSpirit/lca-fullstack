import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const compact=(value:string)=>value.replace(/\s+/g,'');

test('COM-01 Perdu utilise une modale contrôlée',()=>{const crm=compact(read('../src/modules/crm/CrmPage.tsx'));assert.match(crm,/Marquerl’opportunitécommeperdue/);assert.match(crm,/Lemotifdeperteestobligatoire/);assert.match(crm,/lostReason:lostReason\.trim\(\)/);assert.match(crm,/<ModalisOpen=\{Boolean\(lostLead\)\}/)});
test('COM-02 le pipeline libre coexiste avec les actions métier indépendantes',()=>{const crm=compact(read('../src/modules/crm/CrmPage.tsx')),creation=compact(read('../src/modules/crm/NewLeadModal.tsx'));assert.match(creation,/<selectvalue=\{formData\.stage\}disabled/);assert.match(crm,/PlanifierunRDV/);assert.match(crm,/Créeruneproforma/);assert.match(crm,/Entrerennégociation/);assert.match(crm,/stages\.map\(\(s\).*<option/s);assert.match(crm,/!\["GAGNE","PERDU"\]\.includes\(selectedLead\.stage\)/)});
test('COM-03/05 le devis précharge l’opportunité et la vente transmet les deux FK',()=>{const quote=read('../src/modules/crm/QuotationModal.tsx'),sale=read('../src/modules/sales/SaleWizardModal.tsx');assert.match(quote,/opportunityId:lead\.opportunityId/);assert.match(quote,/sellingPriceHT/);assert.match(sale,/opportunityId:sourceProformaId\?\(sourceProforma\.data\?\.opportunity_id\?\?undefined\):initialOpportunityId/);assert.match(sale,/quotationId:sourceProformaId\?undefined:\(sourceQuotation\?\.id\?\?initialQuotationId\)/)});
test('COM-04 le sélecteur commercial suit sales.assign et exclut le Super Admin système',()=>{
  const sale=read('../src/modules/sales/SaleWizardModal.tsx');
  const hooks=read('../src/api/erpHooks.ts');
  const routes=read('../../backend-node/src/modules/sales/sale.routes.ts');
  const service=read('../../backend-node/src/modules/sales/sale.service.ts');
  assert.match(sale,/auth\.can\('sales\.assign'\)&&auth\.permissionScope\('sales\.assign'\)!=='OWN'/);
  assert.match(sale,/canAssign&&!ownScope&&<label[^>]*>Commercial actif/);
  assert.match(sale,/useSaleSalespersonCandidatesQuery\(agencyId,isOpen&&canAssign&&!ownScope\)/);
  assert.match(hooks,/\/sales\/salesperson-candidates/);
  assert.match(routes,/salesperson-candidates',requireAgencyBusinessPermission\('sales\.assign'\)/);
  assert.match(service,/eligibleSalespeople\s*=.*?operationalCandidateSql\('u'\)/s);
  assert.doesNotMatch(sale,/SALES_AGENT|SALES_MANAGER|DIRECTION|DIRECTOR/);
});
test('COM-06/07 la fiche permet l’édition et affiche la vraie timeline',()=>{const crm=read('../src/modules/crm/CrmPage.tsx');assert.match(crm,/Modifier le prospect/);assert.match(crm,/useUpdateLead/);assert.match(crm,/useLeadActivitiesQuery/);assert.match(crm,/activity\.assignedUserName/);assert.match(crm,/Notes initiales/)});
test('COM-10 les mutations importantes exposent chargement et anti double clic',()=>{const crm=read('../src/modules/crm/CrmPage.tsx'),quote=read('../src/modules/crm/QuotationModal.tsx'),sale=read('../src/modules/sales/SaleWizardModal.tsx');assert.match(crm,/activityMutation\.isPending/);assert.match(quote,/create\.isPending/);assert.match(sale,/createSale\.isPending/)});
test('COM-09 la GED filtre les entités avec une politique de permissions partagée',()=>{const page=read('../src/modules/documents/DocumentsGedPage.tsx'),policy=read('../src/modules/documents/documentPolicy.ts');assert.match(page,/documentEntitiesForPermissions/);assert.match(page,/useDocumentReferences/);assert.match(policy,/sales\.view/);assert.doesNotMatch(policy,/SALES_REP|SALES_MANAGER|DIRECTOR/)});
test('le Showroom désactive un essai CRM sans rendez-vous et préserve les essais hors CRM',()=>{const page=read('../src/modules/showroom/ShowroomPage.tsx'),hooks=read('../src/api/erpHooks.ts');assert.match(page,/Boolean\(visit\.leadId\)&&!visit\.canStartTestDrive/);assert.match(page,/Planifiez d’abord un rendez-vous/);assert.match(hooks,/canStartTestDrive: Boolean\(r\.canStartTestDrive\)/)});
test('les vues devis distinguent le propriétaire commercial du créateur',()=>{const crm=compact(read('../src/modules/crm/CrmPage.tsx')),customer=compact(read('../src/modules/customers/CustomerDetailPage.tsx'));for(const page of [crm,customer]){assert.match(page,/Commercial:/);assert.match(page,/Créépar:/)}});
