import assert from 'node:assert/strict';
import {readContractFileSync as readFileSync} from './helpers/source-contract';
import {test} from 'node:test';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('TEST-DRIVE-03 le CRM dissocie la pro forma de l’étape technique de l’essai',()=>{
  const page=read('../src/modules/crm/CrmPage.tsx');
  assert.match(page,/canCreateProforma=can\(['"]proformas\.create['"]\)/);
  assert.match(page,/canCreateProforma\s*&&\s*selectedLead\.stage\s*!==\s*['"]PERDU['"]\s*&&\s*\(selectedLead\.stage\s*!==\s*['"]GAGNE['"]\s*\|\|\s*selectedLead\.saleAssociation\.state\s*===\s*['"]NONE['"]\)/);
  assert.doesNotMatch(page,/disabled=\{!selectedLead\.canCreateQuotation\}/);
});

test('TEST-DRIVE-05 le retour synchronise Showroom, CRM et véhicules sans piloter le devis',()=>{
  const page=read('../src/modules/crm/CrmPage.tsx'),hooks=read('../src/api/erpHooks.ts'),bootstrap=read('../src/components/AppBootstrap.tsx');
  assert.match(page,/navigate\(`\/proformas\?opportunityId=/);
  const completeDrive=hooks.slice(hooks.indexOf('completeDrive: useMutation'),hooks.indexOf('cancelDrive: useMutation'));
  assert.match(completeDrive,/erpKeys\.leads/);
  assert.match(completeDrive,/erpKeys\.vehicles/);
  assert.match(bootstrap,/'showroom:test-drive-completed':\s*\['showroom'\]/);
  assert.match(bootstrap,/event\.startsWith\('showroom:test-drive-'\)/);
  assert.match(bootstrap,/queryKey:erpKeys\.leads/);
  assert.match(read('../src/modules/crm/CrmTestDriveModal.tsx'),/useLeadTestDriveStateQuery\(lead\?\.id\)/);
});

test('TEST-DRIVE-08 départ commercial et confirmation physique du retour utilisent des permissions distinctes',()=>{
  const showroom=read('../src/modules/showroom/ShowroomPage.tsx');
  assert.match(showroom,/canManageTestDrive=can\('showroom\.visitor\.update'\)/);
  assert.match(showroom,/canReturnTestDrive=can\('showroom\.status\.update'\)/);
  assert.doesNotMatch(showroom,/SALES_AGENT|SALES_MANAGER|DIRECTOR|RECEPTIONIST|roles\.includes/);
});

test('l’état du retour est lu depuis le backend, pas reconstruit artificiellement',()=>{
  const hooks=read('../src/api/erpHooks.ts'),types=read('../src/types/index.ts');
  assert.match(hooks,/testDriveStatus: r\.testDriveStatus \?\? null/);
  assert.match(hooks,/canCreateQuotation: Boolean\(r\.canCreateQuotation\)/);
  assert.match(types,/testDriveStatus\?: 'planned' \| 'in_progress' \| 'completed' \| 'cancelled'/);
});
