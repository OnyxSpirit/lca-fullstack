import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import supertest from 'supertest';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { createApp } from '../src/app.js';
import { pool, query } from '../src/config/database.js';
import { createMysqlActor } from './helpers/mysql-auth-session-fixture.js';

const enabled = process.env.COTISATIONS_LCA_01_MYSQL_TEST === '1';
if (enabled) after(() => pool.end());
const add = async (sql: string, values: unknown[]) => String((await pool.execute<ResultSetHeader>(sql, values))[0].insertId);

test('cotisations : API création, affectation par défaut, préparation et restitution des six combinaisons', { skip: !enabled, timeout: 120000 }, async () => {
  const suffix = randomUUID().slice(0, 8), api = supertest(createApp());
  const concession = await add('INSERT INTO concessions(name,code,currency_code) VALUES(?,?,?)', [`Cotisations ${suffix}`, `CC${suffix}`, 'XAF']);
  const agency = await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [concession, 'Agence fictive', `AC${suffix}`]);
  const actor = await createMysqlActor({ label: `Cotisations ${suffix}`, agencyId: agency, permissions: [
    'hr.salary.view', 'hr.remuneration.view', 'hr.remuneration.prepare', 'hr.contribution.view', 'hr.contribution.manage', 'hr.contribution.assign',
  ].map(code => ({ code, scope: 'AGENCY' as const })) });
  const auth = (request: supertest.Test) => request.set('Authorization', `Bearer ${actor.accessToken}`);
  const contractType = await add('INSERT INTO employee_contract_types(concession_id,code,name,created_by) VALUES(?,?,?,?)', [concession, `CDI${suffix}`, 'CDI fictif', actor.userId]);
  const bonusType = await add('INSERT INTO employee_bonus_types(concession_id,code,label,created_by) VALUES(?,?,?,?)', [concession, `PRI${suffix}`, 'Prime fictive', actor.userId]);
  const employee = async (name: string, bonusDate = '2026-12-15') => {
    const id = await add("INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,hire_date,employment_status,created_by) VALUES(?,?,'Test',?,?,'2025-01-01','active',?)", [concession, agency, name, `EMP${name}${suffix}`, actor.userId]);
    await pool.execute("INSERT INTO employee_contracts(employee_profile_id,concession_id,contract_type_id,type_code_snapshot,type_name_snapshot,reference,start_date,status,activated_at,created_by) VALUES(?,?,?,?,?,?,'2025-01-01','ACTIVE',NOW(),?)", [id, concession, contractType, `CDI${suffix}`, 'CDI fictif', `CTR${name}${suffix}`, actor.userId]);
    await pool.execute("INSERT INTO salary_history(employee_profile_id,amount,effective_date,created_by) VALUES(?,400000,'2026-01-01',?)", [id, actor.userId]);
    await pool.execute("INSERT INTO employee_bonuses(employee_profile_id,concession_id,agency_id_snapshot,bonus_type_id,type_code_snapshot,type_label_snapshot,amount,currency_code,reference_date,reason,status,submitted_by,submitted_at,approved_by,approved_at,created_by) VALUES(?,?,?,?,?,?,50000,'XAF',?,'Prime fictive','APPROVED',?,NOW(),?,NOW(),?)", [id, concession, agency, bonusType, `PRI${suffix}`, 'Prime fictive', bonusDate, actor.userId, actor.userId, actor.userId]);
    return id;
  };
  const bonus = async (employeeId: string, date: string) => {
    await pool.execute("INSERT INTO employee_bonuses(employee_profile_id,concession_id,agency_id_snapshot,bonus_type_id,type_code_snapshot,type_label_snapshot,amount,currency_code,reference_date,reason,status,submitted_by,submitted_at,approved_by,approved_at,created_by) VALUES(?,?,?,?,?,?,50000,'XAF',?,'Prime fictive','APPROVED',?,NOW(),?,NOW(),?)", [employeeId, concession, agency, bonusType, `PRI${suffix}`, 'Prime fictive', date, actor.userId, actor.userId, actor.userId]);
  };
  const type = async (label: string, calculationMode: 'FIXED' | 'PERCENTAGE', allocationMode: 'EMPLOYEE' | 'EMPLOYER' | 'SHARED', employeeSharePercent: number) => {
    const response = await auth(api.post('/api/hr/contribution-types')).send({ label, description: '', calculationMode,
      calculationValue: calculationMode === 'FIXED' ? 25000 : 10, calculationBase: calculationMode === 'FIXED' ? null : 'GROSS_REMUNERATION',
      periodicity: 'MONTHLY', allocationMode, employeeSharePercent, employerSharePercent: 100 - employeeSharePercent });
    assert.equal(response.status, 201, response.text);
    return String(response.body.id);
  };
  const assign = async (employeeId: string, typeId: string) => {
    const response = await auth(api.post(`/api/hr/employees/${employeeId}/contributions`)).send({ contributionTypeId: typeId, effectiveStart: '2026-01-01' });
    assert.equal(response.status, 201, response.text);
    return String(response.body.id);
  };
  const prepare = (employeeId: string, period: string) => auth(api.post('/api/hr/remunerations/prepare')).send({ period, employeeIds: [employeeId] });
  const cases = [
    ['COT-T01', 'FIXED', 'EMPLOYEE', 100, 25000, 25000, 0, 425000],
    ['COT-T02', 'FIXED', 'EMPLOYER', 0, 25000, 0, 25000, 450000],
    ['COT-T03', 'FIXED', 'SHARED', 50, 25000, 12500, 12500, 437500],
    ['COT-T04', 'PERCENTAGE', 'EMPLOYEE', 100, 45000, 45000, 0, 405000],
    ['COT-T05', 'PERCENTAGE', 'EMPLOYER', 0, 45000, 0, 45000, 450000],
    ['COT-T06', 'PERCENTAGE', 'SHARED', 50, 45000, 22500, 22500, 427500],
    ['COT-T07', 'FIXED', 'SHARED', 40, 25000, 10000, 15000, 440000],
  ] as const;
  const subjects: { employeeId: string; typeId: string; assignmentId: string; remunerationId: string }[] = [];
  for (const [label, calculationMode, allocationMode, share, total, employeePart, employerPart, net] of cases) {
    const employeeId = await employee(label), typeId = await type(`${label} ${suffix}`, calculationMode, allocationMode, share);
    const assignmentId = await assign(employeeId, typeId);
    const [savedType] = await query<RowDataPacket[]>('SELECT default_allocation_mode,default_employee_share_percent,calculation_mode,calculation_value,calculation_base,periodicity FROM employee_contribution_types WHERE id=?', [typeId]);
    assert.deepEqual([savedType.default_allocation_mode, Number(savedType.default_employee_share_percent), savedType.calculation_mode, Number(savedType.calculation_value), savedType.periodicity], [allocationMode, share, calculationMode, calculationMode === 'FIXED' ? 25000 : 10, 'MONTHLY']);
    assert.equal(savedType.calculation_base, calculationMode === 'FIXED' ? null : 'GROSS_REMUNERATION');
    const [savedAssignment] = await query<RowDataPacket[]>('SELECT allocation_origin,allocation_mode,employee_share_percent FROM employee_contribution_assignments WHERE id=?', [assignmentId]);
    assert.deepEqual([savedAssignment.allocation_origin, savedAssignment.allocation_mode, Number(savedAssignment.employee_share_percent)], ['DEFAULT', allocationMode, share]);
    const response = await prepare(employeeId, '2026-12');
    assert.equal(response.status, 201, response.text);
    assert.equal(response.body.count, 1);
    const remunerationId = String(response.body.ids[0]);
    const [saved] = await query<RowDataPacket[]>('SELECT gross_amount,employee_contribution_amount,employer_contribution_amount,payable_amount FROM hr_remunerations WHERE id=?', [remunerationId]);
    assert.deepEqual([Number(saved.gross_amount), Number(saved.employee_contribution_amount), Number(saved.employer_contribution_amount), Number(saved.payable_amount)], [450000, employeePart, employerPart, net]);
    const [snapshot] = await query<RowDataPacket[]>('SELECT amount_snapshot,employee_amount_snapshot,employer_amount_snapshot,allocation_mode_snapshot,employee_share_percent_snapshot,base_amount_snapshot FROM hr_remuneration_contributions WHERE remuneration_id=?', [remunerationId]);
    assert.deepEqual([Number(snapshot.amount_snapshot), Number(snapshot.employee_amount_snapshot), Number(snapshot.employer_amount_snapshot), snapshot.allocation_mode_snapshot, Number(snapshot.employee_share_percent_snapshot)], [total, employeePart, employerPart, allocationMode, share]);
    assert.equal(snapshot.base_amount_snapshot == null ? null : Number(snapshot.base_amount_snapshot), calculationMode === 'FIXED' ? null : 450000);
    const listed = await auth(api.get(`/api/hr/remunerations?period=2026-12&employeeId=${employeeId}`));
    assert.equal(listed.status, 200, listed.text);
    const returned = listed.body.find((row: { id: string }) => row.id === remunerationId);
    assert.deepEqual([returned.gross_amount, returned.employee_contribution_amount, returned.employer_contribution_amount, returned.payable_amount], [450000, employeePart, employerPart, net]);
    const components = await auth(api.get(`/api/hr/remunerations/${remunerationId}/components`));
    assert.equal(components.status, 200, components.text);
    assert.deepEqual([Number(components.body.contributions[0].employee_amount_snapshot), Number(components.body.contributions[0].employer_amount_snapshot)], [employeePart, employerPart]);
    subjects.push({ employeeId, typeId, assignmentId, remunerationId });
  }

  const current = subjects[0];
  const changed = await auth(api.patch(`/api/hr/contribution-types/${current.typeId}`)).send({ label: `COT-T01 ${suffix}`, description: '',
    calculationMode: 'FIXED', calculationValue: 25000, calculationBase: null, periodicity: 'MONTHLY',
    allocationMode: 'EMPLOYER', employeeSharePercent: 0, employerSharePercent: 100, isActive: true });
  assert.equal(changed.status, 200, changed.text);
  await bonus(current.employeeId, '2027-01-15');
  const nextDefault = await prepare(current.employeeId, '2027-01');
  assert.equal(nextDefault.status, 201, nextDefault.text);
  assert.equal(nextDefault.body.count, 1);
  const [nextRow] = await query<RowDataPacket[]>('SELECT employee_contribution_amount,employer_contribution_amount,payable_amount FROM hr_remunerations WHERE id=?', [nextDefault.body.ids[0]]);
  assert.deepEqual([Number(nextRow.employee_contribution_amount), Number(nextRow.employer_contribution_amount), Number(nextRow.payable_amount)], [0, 25000, 450000]);
  const [oldSnapshot] = await query<RowDataPacket[]>('SELECT employee_amount_snapshot,employer_amount_snapshot FROM hr_remuneration_contributions WHERE remuneration_id=?', [current.remunerationId]);
  assert.deepEqual([Number(oldSnapshot.employee_amount_snapshot), Number(oldSnapshot.employer_amount_snapshot)], [25000, 0]);

  const personalized = subjects[2];
  const custom = await auth(api.patch(`/api/hr/employees/${personalized.employeeId}/contributions/${personalized.assignmentId}/allocation`)).send({ allocationMode: 'EMPLOYEE', employeeSharePercent: 100, employerSharePercent: 0 });
  assert.equal(custom.status, 200, custom.text);
  const revised = await auth(api.patch(`/api/hr/contribution-types/${personalized.typeId}`)).send({ label: `COT-T03 ${suffix}`, description: '',
    calculationMode: 'FIXED', calculationValue: 25000, calculationBase: null, periodicity: 'MONTHLY',
    allocationMode: 'EMPLOYER', employeeSharePercent: 0, employerSharePercent: 100, isActive: true });
  assert.equal(revised.status, 200, revised.text);
  await bonus(personalized.employeeId, '2027-02-15');
  const nextCustom = await prepare(personalized.employeeId, '2027-02');
  assert.equal(nextCustom.status, 201, nextCustom.text);
  const [customRow] = await query<RowDataPacket[]>('SELECT employee_contribution_amount,employer_contribution_amount,payable_amount FROM hr_remunerations WHERE id=?', [nextCustom.body.ids[0]]);
  assert.deepEqual([Number(customRow.employee_contribution_amount), Number(customRow.employer_contribution_amount), Number(customRow.payable_amount)], [25000, 0, 425000]);
  const [customAssignment] = await query<RowDataPacket[]>('SELECT allocation_origin FROM employee_contribution_assignments WHERE id=?', [personalized.assignmentId]);
  assert.equal(customAssignment.allocation_origin, 'CUSTOM');

  const legacyEmployee = await employee('LEGACY');
  const legacyType = await type(`COT-LEGACY ${suffix}`, 'FIXED', 'EMPLOYER', 0);
  const legacyAssignment = await add("INSERT INTO employee_contribution_assignments(employee_profile_id,contribution_type_id,allocation_mode,employee_share_percent,allocation_origin,effective_start,created_by) VALUES(?,?,'EMPLOYEE',100,NULL,'2026-01-01',?)", [legacyEmployee, legacyType, actor.userId]);
  const ambiguous = await prepare(legacyEmployee, '2026-12');
  assert.equal(ambiguous.status, 409, ambiguous.text);
  assert.match(ambiguous.text, /répartition historique/);
  assert.equal((await query<RowDataPacket[]>('SELECT id FROM hr_remunerations WHERE employee_profile_id=?', [legacyEmployee])).length, 0);
  const reset = await auth(api.patch(`/api/hr/employees/${legacyEmployee}/contributions/${legacyAssignment}/allocation`)).send({ useDefault: true });
  assert.equal(reset.status, 200, reset.text);
  const resolved = await prepare(legacyEmployee, '2026-12');
  assert.equal(resolved.status, 201, resolved.text);
  const [resolvedRow] = await query<RowDataPacket[]>('SELECT employee_contribution_amount,employer_contribution_amount,payable_amount FROM hr_remunerations WHERE id=?', [resolved.body.ids[0]]);
  assert.deepEqual([Number(resolvedRow.employee_contribution_amount), Number(resolvedRow.employer_contribution_amount), Number(resolvedRow.payable_amount)], [0, 25000, 450000]);
});
