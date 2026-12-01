import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {after,before,test} from 'node:test';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {assertTestDriveReturned} from '../src/modules/quotations/quotation.service.js';
import {RbacTestSessionFixture} from './support/rbac-test-session.js';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const row=(status:string|null,returnedAt:string|null)=>({test_drive_status:status,test_drive_returned_at:returnedAt}) as any;
const authFixture=new RbacTestSessionFixture();
let restorePool:()=>void;
before(()=>{restorePool=authFixture.installPoolMock(pool)});
after(()=>restorePool());

test('TEST-DRIVE-01/02 un essai démarré reste en cours et bloque le devis avec une erreur métier',()=>{
  const showroom=read('../src/modules/showroom/showroom.routes.ts');
  assert.equal([...showroom.matchAll(/duration_minutes,started_at,created_by\) VALUES\([^\n]+IF\(\?,NOW\(\),NULL\)[^\n]+period\.status==='in_progress'/g)].length,2);
  assert.match(showroom,/if\(period\.status==='in_progress'\)await markCrmTestDriveStarted/);
  assert.throws(()=>assertTestDriveReturned(row('in_progress',null)),error=>Boolean(error&&typeof error==='object'&&'status'in error&&(error as any).status===409&&/retour du véhicule doit être enregistré/.test((error as Error).message)));
});

test('TEST-DRIVE-04/05 un retour completed daté reste exposé sans coupler la disponibilité du devis',()=>{
  assert.doesNotThrow(()=>assertTestDriveReturned(row('completed','2026-09-10T12:00:00.000Z')));
  const showroom=read('../src/modules/showroom/showroom.routes.ts'),crm=read('../src/modules/crm/crm.routes.ts');
  assert.match(showroom,/status='completed',mileage_in=\?,returned_at=NOW\(\)/);
  assert.match(showroom,/Retour essai routier confirmé/);
  assert.match(crm,/canCreateQuotation:!row\.archived_at&&!\['won','lost'\]\.includes\(row\.stage\)/);
});

test('TEST-DRIVE-06 aucun essai terminé ne permet de créer un devis',()=>{
  assert.throws(()=>assertTestDriveReturned(row(null,null)),/retour du véhicule doit être enregistré/);
  const service=read('../src/modules/quotations/quotation.service.ts');
  assert.match(service,/assertTestDriveReturned\(opportunity\)/);
  assert.match(service,/td\.status<>'cancelled'/);
});

test('TEST-DRIVE-07 un véhicule vendu reste refusé au lancement',()=>{
  const policy=read('../src/modules/showroom/showroom-test-drive.ts');
  assert.match(policy,/vehicle\.status!=='available'/);
  assert.match(policy,/Véhicule indisponible pour un essai/);
});

test('TEST-DRIVE-08 le commercial simple ne peut pas confirmer lui-même le retour physique',async()=>{
  const token=authFixture.createRbacTestSession({user:{id:'10',agencyId:'1'},roleCode:'ROLE_SALES_WITHOUT_SHOWROOM_RETURN'}).accessToken;
  const response=await request(createApp()).patch('/api/showroom/test-drives/1/complete').set('Authorization',`Bearer ${token}`).send({mileageIn:10});
  assert.equal(response.status,403);
});

test('la finalisation du retour et la création du devis revérifient leur état sous transaction',()=>{
  const showroom=read('../src/modules/showroom/showroom.routes.ts'),quotation=read('../src/modules/quotations/quotation.service.ts');
  assert.match(showroom,/showroom_test_drives[\s\S]*FOR UPDATE/);
  assert.match(quotation,/WHERE o\.id=\? FOR UPDATE/);
  assert.match(quotation,/assertTestDriveReturned\(opportunity\)/);
});
