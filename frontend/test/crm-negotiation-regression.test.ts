import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const page=read('src/modules/crm/CrmPage.tsx');
const compactPage=page.replace(/\s+/g,'');
const hooks=read('src/api/erpHooks.ts');
const bootstrap=read('src/components/AppBootstrap.tsx');

test('CRM-NEG-09 Pipeline reflète Gagné et Perdu',()=>{
  assert.match(compactPage,/stage:"GAGNE",label:"Gagné\(Vente\)"/);
  assert.match(compactPage,/stage:"PERDU",label:"Perdu"/);
  assert.match(compactPage,/kanbanQueries\[kanbanDbStages\.indexOf/);
});

test('CRM-NEG-10 la fiche et la vue Liste utilisent la même source autoritaire',()=>{
  assert.match(compactPage,/constleadsQuery=useLeadsPageQuery\(/);
  assert.match(compactPage,/pageSize\}/);
  assert.match(compactPage,/useState\(10\)/);
  assert.match(compactPage,/constfilteredLeads=viewMode==="kanban"\?kanbanQueries\.flatMap/);
  assert.match(compactPage,/setSelectedLead\(lead\)/);
  assert.match(page,/Créer une vente/);
  assert.match(page,/Marquer comme perdu/);
});

test('CRM-NEG-11 les query keys paginées restent invalidées par préfixe',()=>{
  assert.match(hooks,/invalidateQueries\(\{ queryKey: erpKeys\.leads \}\)/);
  assert.match(hooks,/leadQueryKey\(filters\.search,filters\.priority,filters\.stage,filters\.commercialId\),'page'/);
});

test('CRM-NEG-12 realtime recharge sans réinjecter un ancien état',()=>{
  assert.match(bootstrap,/crm:lead-updated/);
  assert.match(bootstrap,/invalidateQueries\(\{queryKey:erpKeys\.leads\}\)/);
  assert.match(bootstrap,/synchronizePermissions\(refreshPermissions,logout\)/);
  assert.match(bootstrap,/isDefinitiveAuthenticationFailure\(error\)/);
  assert.doesNotMatch(bootstrap,/setQueryData[\s\S]{0,200}crm:lead-updated/);
});

test('CRM-NEG vente directe suit sales.create et le devis historique reste hors de la fiche CRM',()=>{
  assert.match(compactPage,/canCreateSale=can\("sales\.create"\),canConvertQuotation=false/);
  assert.match(compactPage,/canViewQuotations=false/);
  assert.match(compactPage,/canCreateSale&&selectedLead\.opportunityId&&selectedLead\.customerId/);
  assert.match(compactPage,/canUpdateStage&&canLoseLead/);
  assert.match(page,/Un devis émis, archivé, non expiré et non déjà converti est requis/);
});
