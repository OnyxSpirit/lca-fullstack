import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/modules/hr/HrAdministrationPage.tsx', import.meta.url), 'utf8');

test('formulaires RH : qualification saisie, chargée et transmise sous permission', () => {
  const create = page.slice(page.indexOf('const createEmployee='), page.indexOf('const openEmployee='));
  const update = page.slice(page.indexOf('const updateEmployee='), page.indexOf('const employeeRows'));
  const createForm = page.slice(page.indexOf('title="Créer un dossier employé"'), page.indexOf('title="Créer un dossier employé"') + 4000);
  const editForm = page.slice(page.indexOf('<p className="text-xs">Matricule :'), page.indexOf('<p className="text-xs">Matricule :') + 4000);
  assert.match(createForm, /name="isWorkshopTechnician" type="checkbox"/);
  assert.match(createForm, /Cet employé est un technicien/);
  assert.doesNotMatch(createForm, /name="employeeNumber"/);
  assert.match(editForm, /defaultChecked=\{Boolean\(selectedEmployee\?\.is_workshop_technician\)\}/);
  assert.match(create, /can\("hr\.employee\.technician\.manage"\).*isWorkshopTechnician:new FormData\(e\.currentTarget\)\.get\("isWorkshopTechnician"\)==="on"/);
  assert.match(update, /can\('hr\.employee\.technician\.manage'\).*isWorkshopTechnician:data\.get\('isWorkshopTechnician'\)==='on'/);
});
