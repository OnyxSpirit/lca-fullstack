import assert from 'node:assert/strict';
import {readContractFileSync as readFileSync} from './helpers/source-contract';
import {test} from 'node:test';
const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('QUOTE-FE-01/02 : devis historiques masqués dans CRM, consultation centrale conditionnée par quotations.view',()=>{
  const crm=read('../src/modules/crm/CrmPage.tsx'),quotations=read('../src/modules/sales/QuotationsSection.tsx'),hooks=read('../src/api/erpHooks.ts');
  assert.match(crm,/canViewQuotations = false/);assert.match(crm,/useLeadQuotationsQuery\(selectedLead\?\.opportunityId,canViewQuotations,?\)/);
  assert.match(quotations,/useQuotationsPageQuery\(\{ page, pageSize, sortBy, sortOrder \}, canView\)/);assert.match(hooks,/requestEnabled&&Boolean\(opportunityId\)/);
});

test('QUOTE-FE-03/04/05/06 : pro forma et vente directe ont des permissions indépendantes du devis historique',()=>{
  const crm=read('../src/modules/crm/CrmPage.tsx');
  for(const permission of ['proformas.create','sales.create'])assert.match(crm,new RegExp(`can\\(["']${permission.replaceAll('.','\\.')}["']\\)`),permission);
  assert.match(crm,/canConvertQuotation = false/);
  assert.match(crm,/canCreateSale\s*&&\s*selectedLead\.opportunityId/);
  assert.doesNotMatch(crm,/crm\.offer\.prepare/);
});

test('QUOTE-FE-07 : remise pilotée par quotations.discount.manage',()=>{
  const modal=read('../src/modules/crm/QuotationModal.tsx');assert.match(modal,/can\('quotations\.discount\.manage'\)/);assert.match(modal,/disabled=\{!canManageDiscount\}/);
});

test('QUOTE-FE-08/09 : état expiré bloque préventivement la conversion et le backend reste autoritaire',()=>{
  const crm=read('../src/modules/crm/CrmPage.tsx'),hooks=read('../src/api/erpHooks.ts');assert.match(crm,/quotationCanConvert/);assert.match(crm,/disabled=\{!convertibleQuotation\}/);
  assert.match(hooks,/\/quotations\/\$\{id\}\/cancel/);assert.match(hooks,/\/quotations\/\$\{id\}\/validate/);
});

test('QUOTE-FE-10 : aucun nom de rôle historique ne décide des actions Devis',()=>{
  for(const file of ['../src/modules/crm/CrmPage.tsx','../src/modules/crm/QuotationModal.tsx','../src/modules/sales/QuotationsSection.tsx'])assert.doesNotMatch(read(file),/SALES_AGENT|SALES_REP|SALES_MANAGER|DIRECTOR|roles\.includes|ROLE_PERMISSIONS/);
});
