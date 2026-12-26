import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {Request} from 'express';
import {crmLeadScope} from '../src/modules/crm/crm-visibility.js';

const read=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const crm=read('src/modules/crm/crm.routes.ts');
const sales=read('src/modules/sales/sale.service.ts');
const auth=read('src/modules/rbac/rbac.service.ts');
const request=(scope:'OWN'|'AGENCY',user='10',agency='1')=>({
  user:{sub:user,agencyId:agency},query:{},rbac:{permissions:new Map([['crm.pipeline.advance',scope]])},
}) as unknown as Request;

test('CRM-NEG-01 la vente réelle conserve sa transition Gagné, sans bloquer la matrice manuelle validée',()=>{
  assert.match(crm,/negotiation:\['new','contacted','qualified','appointment','test_drive','offer','won','lost'\]/);
  assert.match(sales,/if\(input\.quotationId\)await assertAgencyBusinessPermission\(request,'quotations\.convert'\)/);
  assert.match(sales,/UPDATE opportunities SET stage='won',won_at=NOW\(\)/);
  assert.match(sales,/UPDATE leads SET status='converted',converted_at=NOW\(\)/);
});

test('CRM-NEG-02 Négociation vers Perdu reste autorisée et historisée',()=>{
  assert.match(crm,/stage==='lost'.*assertAgencyBusinessPermission\(request,'crm\.prospect\.lose'\)/);
  assert.match(crm,/lost_reason=\?,lost_at=IF\(\?='lost',NOW\(\),NULL\)/);
  assert.match(crm,/INSERT INTO activities[\s\S]*Étape CRM mise à jour/);
});

test('CRM-NEG-03 permission absente refusée sans exception de rôle',()=>{
  assert.match(crm,/requireAgencyBusinessPermission\('crm\.pipeline\.advance'\)/);
  assert.match(auth,/if\(!context\.permissions\.has\(permission\)\)throw new HttpError\(403/);
  assert.doesNotMatch(crm,/SUPER_ADMIN|isSuperAdmin/);
});

test('CRM-NEG-04 OWN et AGENCY restent bornés et les anciens scopes sont refusés',()=>{
  assert.match(crmLeadScope(request('OWN'),'crm.pipeline.advance').sql,/assigned_user_id=\?/);
  assert.match(crmLeadScope(request('AGENCY'),'crm.pipeline.advance').sql,/=\?/);
  for(const invalid of['CONCESSION','GLOBAL'])assert.throws(()=>crmLeadScope(request(invalid as 'AGENCY'),'crm.pipeline.advance'),/Scope métier invalide/);
});

test('CRM-NEG-05/06 SUPER_ADMIN et rôle dynamique utilisent les mêmes permissions persistées',()=>{
  assert.doesNotMatch(crm,/rbac\?\.isSuperAdmin|roleCode|SUPER_ADMIN/);
  assert.match(sales,/targetAgency\(request,'sales\.create'/);
  assert.match(sales,/assertAgencyBusinessPermission(?:InContext)?\([^\n]*'quotations\.convert'\)/);
});

test('CRM-NEG-07/08 succès persisté puis relu depuis MySQL',()=>{
  assert.ok(sales.indexOf('const result=await createMultiSale')<sales.indexOf("changeType:'sale'"));
  assert.ok(sales.lastIndexOf("UPDATE opportunities SET stage='won'")<sales.lastIndexOf("changeType:'sale'"));
  assert.match(read('src/modules/sales/sale-multi.service.ts'),/UPDATE opportunities SET stage='won'/);
  assert.match(crm,/response\.json\(mapLead\(await accessibleLead/);
});
