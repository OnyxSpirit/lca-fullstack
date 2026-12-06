import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import jwt from 'jsonwebtoken';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { pool, query } from '../src/config/database.js';
import { assignMysqlAgencyRole } from './helpers/mysql-auth-session-fixture.js';

const enabled = process.env.HR_REC40_MYSQL_TEST === '1';
if (enabled) after(() => pool.end());

test('RH-REC-40 : annulation, reprise et concurrence en MySQL isolé', { skip: !enabled, timeout: 180000 }, async () => {
  const add = async (sql: string, params: unknown[] = []) => String((await pool.execute<ResultSetHeader>(sql, params))[0].insertId);
  const suffix = randomUUID().slice(0, 8);
  const concession = await add('INSERT INTO concessions(name,code,currency_code) VALUES(?,?,?)', [`RH04 ${suffix}`, `R4${suffix}`, 'XAF']);
  const agency = await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [concession, 'Agence RH04', `R4A${suffix}`]);
  const otherAgency = await add('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [concession, 'Autre agence RH04', `R4B${suffix}`]);
  const role = await add('INSERT INTO roles(name,code) VALUES(?,?)', [`RH04 ${suffix}`, `RH04_${suffix}`]);
  for (const code of ['hr.salary.view', 'hr.remuneration.view', 'hr.remuneration.prepare', 'hr.remuneration.submit'])
    await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code=?", [role, code]);
  const ownRole = await add('INSERT INTO roles(name,code) VALUES(?,?)', [`RH04 OWN ${suffix}`, `RH04_OWN_${suffix}`]);
  for (const code of ['hr.salary.view', 'hr.remuneration.view', 'hr.remuneration.prepare'])
    await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'OWN' FROM permissions WHERE code=?", [ownRole, code]);
  const user = async (firstName: string, agencyId: string, roleId = role) => {
    const uid = await add('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)', [agencyId, firstName, 'RH04', `${firstName}-${suffix}@test.local`, 'unused']);
    await assignMysqlAgencyRole({ userId: uid, agencyId, roleId });
    const sid = randomUUID();
    await pool.execute('INSERT INTO refresh_tokens(id,user_id,token_hash,expires_at,active_agency_id) VALUES(?,?,?,DATE_ADD(NOW(),INTERVAL 1 HOUR),?)', [sid, uid, randomUUID().replaceAll('-', '').padEnd(64, '0'), agencyId]);
    return { uid, sid, agencyId };
  };
  const preparer = await user('Preparateur', agency);
  const outsider = await user('Autre', otherAgency);
  const own = await user('Personnel', agency, ownRole);
  const api = supertest(createApp());
  const auth = (request: supertest.Test, actor: typeof preparer) => request.set('Authorization', `Bearer ${jwt.sign({ sub: actor.uid, sid: actor.sid, email: 'rh04@test.local', roles: [], agencyId: actor.agencyId }, process.env.JWT_ACCESS_SECRET!, { expiresIn: '10m' })}`);

  const employee = await add("INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,hire_date,employment_status,created_by) VALUES(?,?,'Alice','RH04',?,'2025-01-01','active',?)", [concession, agency, `EMP${suffix}`, preparer.uid]);
  const contractType = await add('INSERT INTO employee_contract_types(concession_id,code,name,created_by) VALUES(?,?,?,?)', [concession, `CDI${suffix}`, 'CDI RH04', preparer.uid]);
  await pool.execute("INSERT INTO employee_contracts(employee_profile_id,concession_id,contract_type_id,type_code_snapshot,type_name_snapshot,reference,start_date,status,activated_at,created_by) VALUES(?,?,?,?,?,?,'2025-01-01','ACTIVE',NOW(),?)", [employee, concession, contractType, `CDI${suffix}`, 'CDI RH04', `CTR${suffix}`, preparer.uid]);
  await pool.execute("INSERT INTO salary_history(employee_profile_id,amount,effective_date,created_by) VALUES(?,300000,'2026-01-01',?)", [employee, preparer.uid]);
  const bonusType = await add('INSERT INTO employee_bonus_types(concession_id,code,label,created_by) VALUES(?,?,?,?)', [concession, `BON${suffix}`, 'Prime RH04', preparer.uid]);
  const bonus = await add("INSERT INTO employee_bonuses(employee_profile_id,concession_id,agency_id_snapshot,bonus_type_id,type_code_snapshot,type_label_snapshot,amount,currency_code,reference_date,reason,status,submitted_by,submitted_at,approved_by,approved_at,created_by) VALUES(?,?,?,?,?,?,10000,'XAF','2026-11-15','Prime validée','APPROVED',?,NOW(),?,NOW(),?)", [employee, concession, agency, bonusType, `BON${suffix}`, 'Prime RH04', preparer.uid, preparer.uid, preparer.uid]);
  const leaveType = await add("INSERT INTO employee_leave_types(concession_id,code,label,remuneration_treatment,created_by) VALUES(?,?,?,'UNPAID',?)", [concession, `ABS${suffix}`, 'Absence RH04', preparer.uid]);
  const leave = await add("INSERT INTO employee_leaves(employee_profile_id,concession_id,agency_id_snapshot,leave_type_id,type_code_snapshot,type_label_snapshot,origin,start_date,end_date,reason,payroll_deduction_amount,status,submitted_by,submitted_at,decided_by,decided_at,created_by) VALUES(?,?,?,?,?,?,'HR_ENTRY','2026-11-10','2026-11-11','Absence validée',5000,'APPROVED',?,NOW(),?,NOW(),?)", [employee, concession, agency, leaveType, `ABS${suffix}`, 'Absence RH04', preparer.uid, preparer.uid, preparer.uid]);
  const contributionType = await add("INSERT INTO employee_contribution_types(concession_id,code,label,contribution_side,default_allocation_mode,default_employee_share_percent,calculation_mode,calculation_value,periodicity,created_by) VALUES(?,?,?,'EMPLOYEE','EMPLOYEE',100,'FIXED',2000,'ONE_TIME',?)", [concession, `COT${suffix}`, 'Cotisation RH04', preparer.uid]);
  const assignment = await add("INSERT INTO employee_contribution_assignments(employee_profile_id,contribution_type_id,allocation_mode,employee_share_percent,allocation_origin,effective_start,created_by) VALUES(?,?,'EMPLOYEE',100,'DEFAULT','2026-01-01',?)", [employee, contributionType, preparer.uid]);

  assert.equal((await auth(api.post('/api/hr/remunerations/prepare'), own).send({ period: '2026-11' })).status, 403);
  const first = await auth(api.post('/api/hr/remunerations/prepare'), preparer).send({ period: '2026-11' });
  assert.equal(first.status, 201, first.text);
  assert.equal(first.body.count, 1);
  const firstId = String(first.body.ids[0]);
  const original = (await query<RowDataPacket[]>('SELECT salary_amount,bonus_amount,payable_amount FROM hr_remunerations WHERE id=?', [firstId]))[0]!;
  assert.deepEqual([Number(original.salary_amount), Number(original.bonus_amount), Number(original.payable_amount)], [300000, 10000, 303000]);
  assert.equal((await auth(api.post(`/api/hr/remunerations/${firstId}/cancel`), preparer).send({ reason: '' })).status, 400);
  assert.equal((await auth(api.post(`/api/hr/remunerations/${firstId}/cancel`), outsider).send({ reason: 'Hors agence' })).status, 404);
  const cancelled = await auth(api.post(`/api/hr/remunerations/${firstId}/cancel`), preparer).send({ reason: 'Erreur de salaire' });
  assert.equal(cancelled.status, 200, cancelled.text);
  assert.equal((await auth(api.post(`/api/hr/remunerations/${firstId}/cancel`), preparer).send({ reason: 'Deuxième annulation' })).status, 409);
  const old = (await query<RowDataPacket[]>('SELECT validation_status,cancellation_reason,cancelled_by,cancelled_at,salary_amount,bonus_amount,payable_amount,budget_expense_id FROM hr_remunerations WHERE id=?', [firstId]))[0]!;
  assert.deepEqual([old.validation_status, old.cancellation_reason, String(old.cancelled_by)], ['CANCELLED', 'Erreur de salaire', preparer.uid]);
  assert.ok(old.cancelled_at);
  assert.equal(old.budget_expense_id, null);
  assert.deepEqual([Number(old.salary_amount), Number(old.bonus_amount), Number(old.payable_amount)], [300000, 10000, 303000]);
  const history = await auth(api.get(`/api/hr/remunerations/${firstId}/history`), preparer);
  assert.equal(history.status, 200, history.text);
  assert.deepEqual(history.body.map((entry: { action: string }) => entry.action), ['PREPARED', 'CANCELLED']);
  assert.equal(history.body[1].reason, 'Erreur de salaire');
  assert.equal(history.body[1].actor_name, 'Preparateur RH04');
  assert.equal((await auth(api.get(`/api/hr/remunerations?period=2026-11&status=CANCELLED`), preparer)).body[0].remaining_amount, 0);

  await pool.execute("INSERT INTO salary_history(employee_profile_id,amount,effective_date,created_by) VALUES(?,330000,'2026-11-01',?)", [employee, preparer.uid]);
  const attempts = await Promise.all([auth(api.post('/api/hr/remunerations/prepare'), preparer).send({ period: '2026-11' }), auth(api.post('/api/hr/remunerations/prepare'), preparer).send({ period: '2026-11' })]);
  assert.equal(attempts.reduce((total, response) => total + Number(response.body.count), 0), 1);
  const active = await query<RowDataPacket[]>("SELECT id,salary_amount,bonus_amount,payable_amount FROM hr_remunerations WHERE employee_profile_id=? AND period_start='2026-11-01' AND validation_status<>'CANCELLED'", [employee]);
  assert.equal(active.length, 1);
  const secondId = String(active[0]!.id);
  assert.notEqual(secondId, firstId);
  assert.deepEqual([Number(active[0]!.salary_amount), Number(active[0]!.bonus_amount), Number(active[0]!.payable_amount)], [330000, 10000, 333000]);
  const consumption = await query<RowDataPacket[]>('SELECT rb.remuneration_id,rb.consumption_active FROM hr_remuneration_bonuses rb WHERE rb.employee_bonus_id=? ORDER BY rb.remuneration_id', [bonus]);
  assert.deepEqual(consumption.map(row => [String(row.remuneration_id), Number(row.consumption_active)]), [[firstId, 0], [secondId, 1]]);
  const leaveConsumption = await query<RowDataPacket[]>('SELECT remuneration_id,consumption_active FROM hr_remuneration_leave_deductions WHERE employee_leave_id=? ORDER BY remuneration_id', [leave]);
  assert.deepEqual(leaveConsumption.map(row => [String(row.remuneration_id), Number(row.consumption_active)]), [[firstId, 0], [secondId, 1]]);
  const contributionSnapshots = await query<RowDataPacket[]>('SELECT remuneration_id,amount_snapshot FROM hr_remuneration_contributions WHERE assignment_id=? ORDER BY remuneration_id', [assignment]);
  assert.deepEqual(contributionSnapshots.map(row => [String(row.remuneration_id), Number(row.amount_snapshot)]), [[firstId, 2000], [secondId, 2000]]);
  assert.equal((await auth(api.post(`/api/hr/remunerations/${secondId}/submit`), preparer).send({})).status, 200);
  assert.equal((await auth(api.post(`/api/hr/remunerations/${secondId}/cancel`), preparer).send({ reason: 'Trop tard' })).status, 409);
  await pool.execute("UPDATE hr_remunerations SET validation_status='DRAFT' WHERE id=?", [secondId]);
  assert.equal((await auth(api.post(`/api/hr/remunerations/${secondId}/cancel`), preparer).send({ reason: 'Retour artificiel au brouillon' })).status, 409);
  await pool.execute("UPDATE hr_remunerations SET validation_status='SUBMITTED' WHERE id=?", [secondId]);

  const concurrentDraft = await auth(api.post('/api/hr/remunerations/prepare'), preparer).send({ period: '2026-12' });
  assert.equal(concurrentDraft.body.count, 1, concurrentDraft.text);
  const concurrentId = String(concurrentDraft.body.ids[0]);
  const race = await Promise.all([auth(api.post(`/api/hr/remunerations/${concurrentId}/submit`), preparer).send({}), auth(api.post(`/api/hr/remunerations/${concurrentId}/cancel`), preparer).send({ reason: 'Annulation concurrente' })]);
  assert.deepEqual(race.map(response => response.status).sort(), [200, 409]);
  const terminal = (await query<RowDataPacket[]>('SELECT validation_status FROM hr_remunerations WHERE id=?', [concurrentId]))[0]!.validation_status;
  assert.ok(terminal === 'SUBMITTED' || terminal === 'CANCELLED');
});
