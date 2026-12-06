import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import request from 'supertest';
import type { RowDataPacket } from 'mysql2/promise';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/database.js';
import { issueTestAccessToken } from './helpers/auth-session-fixture.js';

const enabled = process.env.LCA_HR_LCA05_MYSQL === '1';
if (enabled) after(async () => { await pool.end(); });

test('LCA-05 : modèles communs, attribution historisée et périmètre agence sur MySQL isolé', { skip: !enabled }, async () => {
  const app = createApp();
  const permissions = ['hr.contract.type.manage', 'hr.contract.manage', 'hr.contract.view', 'hr.employees.manage', 'hr.employees.view', 'hr.provider.contract.manage', 'hr.provider.contract.view', 'hr.providers.manage', 'hr.providers.view'].map(code => ({ code, scope: 'AGENCY' as const }));
  const token = issueTestAccessToken({ userId: '1', agencyId: '1', roles: ['TEST_ROLE'], mockRbac: true, permissions });
  const auth = (query: request.Test) => query.set('Authorization', `Bearer ${token}`);
  const unique = `Q05-${Date.now()}`;
  const [agency] = await pool.execute<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=1');
  const concessionId = String(agency[0]?.concession_id);
  assert.ok(concessionId);
  const [documents] = await pool.execute<RowDataPacket[]>(`SELECT t.id,c.code FROM document_types t JOIN document_categories c ON c.id=t.category_id WHERE c.code IN ('JURIDIQUE_ADMINISTRATION','VEHICULES') AND t.is_active=TRUE ORDER BY t.id`);
  const legal = documents.find(row => row.code === 'JURIDIQUE_ADMINISTRATION');
  const vehicle = documents.find(row => row.code === 'VEHICULES');
  assert.ok(legal && vehicle);
  const eligible = await auth(request(app).get('/api/hr/contract-types/provider-document-types'));
  assert.equal(eligible.status, 200, JSON.stringify(eligible.body));
  assert.ok(eligible.body.some((row: { id: string }) => row.id === String(legal!.id)));
  assert.ok(!eligible.body.some((row: { id: string }) => row.id === String(vehicle!.id)));
  const [beforeFinance] = await pool.execute<RowDataPacket[]>('SELECT (SELECT COUNT(*) FROM provider_remunerations) remuneration_count,(SELECT COUNT(*) FROM budget_expenses) expense_count,(SELECT COUNT(*) FROM treasury_movements) movement_count');

  const employeeModel = await auth(request(app).post('/api/hr/contract-types')).send({
    concessionId, name: `${unique} salarié`, applicability: 'EMPLOYEE',
    durationKind: 'FIXED_TERM', standardDurationMonths: 12, description: 'Contrat salarié',
  });
  assert.equal(employeeModel.status, 201, JSON.stringify(employeeModel.body));
  const employeeId = String(employeeModel.body.id);
  const employeeUpdate = await auth(request(app).patch(`/api/hr/contract-types/${employeeId}`)).send({
    name: `${unique} salarié modifié`, applicability: 'EMPLOYEE', durationKind: 'FIXED_TERM',
    standardDurationMonths: 18, description: 'Contrat salarié actualisé', isActive: true,
  });
  assert.equal(employeeUpdate.status, 200, JSON.stringify(employeeUpdate.body));
  const employee = await auth(request(app).post('/api/hr/employees')).send({
    firstName: unique, lastName: 'Salarié', agencyId: '1', hireDate: '2026-12-06',
  });
  assert.equal(employee.status, 201, JSON.stringify(employee.body));
  const employeeContract = await auth(request(app).post(`/api/hr/employees/${employee.body.id}/contracts`)).send({
    contractTypeId: employeeId, startDate: '2026-12-06',
  });
  assert.equal(employeeContract.status, 201, JSON.stringify(employeeContract.body));
  const disableEmployeeModel = await auth(request(app).patch(`/api/hr/contract-types/${employeeId}`)).send({ isActive: false });
  assert.equal(disableEmployeeModel.status, 200);
  const activationOfAttributed = await auth(request(app).post(`/api/hr/contracts/${employeeContract.body.id}/activate`)).send({});
  assert.equal(activationOfAttributed.status, 200, JSON.stringify(activationOfAttributed.body));
  const employeeSnapshot = await auth(request(app).get(`/api/hr/contracts/${employeeContract.body.id}`));
  assert.equal(employeeSnapshot.body.duration_months_snapshot, 18);
  assert.equal(employeeSnapshot.body.status, 'ACTIVE');

  const modelBody = {
    concessionId, name: `${unique} périodique`, description: 'Description initiale',
    applicability: 'PROVIDER', durationKind: 'FIXED_TERM',
    providerDurationValue: 6, providerDurationUnit: 'DAY',
    providerServiceSubject: 'Entretien technique', providerCompensationMode: 'PERIODIC',
    providerPeriodicity: 'MONTHLY', providerContractualAmount: 10000,
    providerPaymentTerms: 'Paiement mensuel après constatation',
    providerSpecialConditions: 'Intervention sur site',
    providerRequirements: [{ documentTypeId: String(legal!.id), stage: 'PAYMENT', required: false }],
  };
  const badDocument = await auth(request(app).post('/api/hr/contract-types')).send({
    ...modelBody, name: `${unique} rejet GED`,
    providerRequirements: [{ documentTypeId: String(vehicle!.id), stage: 'ACTIVATION', required: true }],
  });
  assert.equal(badDocument.status, 409, JSON.stringify(badDocument.body));
  const model = await auth(request(app).post('/api/hr/contract-types')).send(modelBody);
  assert.equal(model.status, 201, JSON.stringify(model.body));
  const modelId = String(model.body.id);
  const detail = await auth(request(app).get(`/api/hr/contract-types/${modelId}`));
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.provider_requirements[0].documentTypeId, String(legal!.id));
  const activeProviders = await auth(request(app).get('/api/hr/contract-types?active=true&for=PROVIDER'));
  assert.equal(activeProviders.status, 200);
  assert.ok(activeProviders.body.some((row: { id: string }) => row.id === modelId));
  assert.ok(!activeProviders.body.some((row: { id: string }) => row.id === employeeId));

  const provider = await auth(request(app).post('/api/hr/providers')).send({
    agencyId: '1', identityType: 'COMPANY', companyName: `${unique} SARL`, serviceNature: 'Qualification contractuelle',
  });
  assert.equal(provider.status, 201, JSON.stringify(provider.body));
  const providerId = String(provider.body.id);
  const pdf = await auth(request(app).get(`/api/hr/providers/${providerId}/pdf`));
  assert.equal(pdf.status, 200, JSON.stringify(pdf.body));
  assert.match(String(pdf.headers['content-disposition']), /^inline;/);
  assert.match(String(pdf.headers['content-type']), /^application\/pdf/);
  const assignments = await auth(request(app).get(`/api/hr/providers/${providerId}/assignments`));
  assert.equal(assignments.status, 200);
  const assignmentId = String(assignments.body[0]?.id);
  assert.ok(assignmentId);
  const created = await auth(request(app).post(`/api/hr/providers/${providerId}/contracts`)).send({
    assignmentId, contractTypeId: modelId, startDate: '2026-12-06',
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const contractId = String(created.body.id);
  const original = await auth(request(app).get(`/api/hr/provider-contracts/${contractId}`));
  assert.equal(original.status, 200, JSON.stringify(original.body));
  assert.equal(original.body.status, 'DRAFT');
  assert.equal(original.body.contractual_end_date, '2026-12-11');
  assert.equal(original.body.contractual_amount, 10000);
  assert.equal(original.body.duration_value_snapshot, 6);
  assert.equal(original.body.duration_unit_snapshot, 'DAY');
  assert.equal(original.body.requirements[0].document_type_name, detail.body.provider_requirements[0].documentTypeName);

  const amendedModel = await auth(request(app).patch(`/api/hr/contract-types/${modelId}`)).send({
    ...modelBody, name: `${unique} périodique révisé`, providerDurationValue: 10,
    providerContractualAmount: 20000, providerRequirements: [], isActive: true,
  });
  assert.equal(amendedModel.status, 200, JSON.stringify(amendedModel.body));
  const preserved = await auth(request(app).get(`/api/hr/provider-contracts/${contractId}`));
  assert.equal(preserved.body.contractual_amount, 10000);
  assert.equal(preserved.body.contractual_end_date, '2026-12-11');
  assert.equal(preserved.body.type_name_snapshot, modelBody.name);
  assert.equal(preserved.body.requirements.length, 1);
  const individual = await auth(request(app).patch(`/api/hr/provider-contracts/${contractId}`)).send({
    serviceSubject: 'Entretien personnalisé', contractualAmount: 12000,
  });
  assert.equal(individual.status, 200, JSON.stringify(individual.body));
  const individuallyAmended = await auth(request(app).get(`/api/hr/provider-contracts/${contractId}`));
  assert.equal(individuallyAmended.body.contractual_amount, 12000);
  assert.equal(individuallyAmended.body.contractual_end_date, '2026-12-11');
  const unchangedModel = await auth(request(app).get(`/api/hr/contract-types/${modelId}`));
  assert.equal(unchangedModel.body.provider_contractual_amount, 20000);

  const disabled = await auth(request(app).patch(`/api/hr/contract-types/${modelId}`)).send({ isActive: false });
  assert.equal(disabled.status, 200);
  const activeAfter = await auth(request(app).get('/api/hr/contract-types?active=true&for=PROVIDER'));
  assert.ok(!activeAfter.body.some((row: { id: string }) => row.id === modelId));
  const rejectedNew = await auth(request(app).post(`/api/hr/providers/${providerId}/contracts`)).send({ assignmentId, contractTypeId: modelId, startDate: '2026-12-07' });
  assert.equal(rejectedNew.status, 409);
  assert.equal((await auth(request(app).get(`/api/hr/provider-contracts/${contractId}`))).status, 200);

  const fixed = await auth(request(app).post('/api/hr/contract-types')).send({
    ...modelBody, name: `${unique} forfait`, durationKind: 'INDEFINITE',
    providerDurationValue: null, providerDurationUnit: null, providerCompensationMode: 'FIXED',
    providerPeriodicity: null, providerRequirements: [],
  });
  assert.equal(fixed.status, 201, JSON.stringify(fixed.body));
  const fixedContract = await auth(request(app).post(`/api/hr/providers/${providerId}/contracts`)).send({
    assignmentId, contractTypeId: String(fixed.body.id), startDate: '2026-12-06',
  });
  assert.equal(fixedContract.status, 201, JSON.stringify(fixedContract.body));
  const fixedDetail = await auth(request(app).get(`/api/hr/provider-contracts/${fixedContract.body.id}`));
  assert.equal(fixedDetail.body.contractual_end_date, null);
  assert.equal(fixedDetail.body.compensation_mode, 'FIXED');

  const installment = await auth(request(app).post('/api/hr/contract-types')).send({
    ...modelBody, name: `${unique} échéances`, providerCompensationMode: 'INSTALLMENTS',
    providerPeriodicity: null, providerRequirements: [],
    providerInstallmentsTemplate: [{ offsetDays: 0, amount: 4000 }, { offsetDays: 1, amount: 6000 }],
  });
  assert.equal(installment.status, 201, JSON.stringify(installment.body));
  const installmentContract = await auth(request(app).post(`/api/hr/providers/${providerId}/contracts`)).send({
    assignmentId, contractTypeId: String(installment.body.id), startDate: '2026-12-06',
  });
  assert.equal(installmentContract.status, 201, JSON.stringify(installmentContract.body));
  const schedule = await auth(request(app).get(`/api/hr/provider-contracts/${installmentContract.body.id}`));
  assert.deepEqual(schedule.body.installments.map((item: { due_date: string; amount: number }) => [item.due_date, item.amount]), [['2026-12-06', 4000], ['2026-12-07', 6000]]);

  const otherAgencyToken = issueTestAccessToken({ userId: '1', agencyId: '2', roles: ['TEST_ROLE'], mockRbac: true, permissions });
  const crossAgency = await request(app).post(`/api/hr/providers/${providerId}/contracts`).set('Authorization', `Bearer ${otherAgencyToken}`).send({
    assignmentId, contractTypeId: String(fixed.body.id), startDate: '2026-12-08',
  });
  assert.ok([403, 404, 409].includes(crossAgency.status), JSON.stringify(crossAgency.body));
  const ownToken = issueTestAccessToken({ userId: '1', agencyId: '1', roles: ['TEST_ROLE'], mockRbac: true, permissions: [{ code: 'hr.provider.contract.manage', scope: 'OWN' }] });
  const own = await request(app).post(`/api/hr/providers/${providerId}/contracts`).set('Authorization', `Bearer ${ownToken}`).send({
    assignmentId, contractTypeId: String(fixed.body.id), startDate: '2026-12-08',
  });
  assert.equal(own.status, 403);
  const [afterFinance] = await pool.execute<RowDataPacket[]>('SELECT (SELECT COUNT(*) FROM provider_remunerations) remuneration_count,(SELECT COUNT(*) FROM budget_expenses) expense_count,(SELECT COUNT(*) FROM treasury_movements) movement_count');
  assert.deepEqual(afterFinance[0], beforeFinance[0]);
});
