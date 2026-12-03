import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import request from 'supertest';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { createApp } from '../src/app.js';
import { issueTestAccessToken } from './helpers/auth-session-fixture.js';
import { pool } from '../src/config/database.js';

const enabled = process.env.LCA_SAV_RH_API_MYSQL === '1';
if (enabled) after(async () => { await pool.end(); });

test('API RH : création, qualification, immutabilité et références des deux types de prestataires', { skip: !enabled }, async () => {
  const token = issueTestAccessToken({
    userId: '1', agencyId: '1', roles: ['TEST_ROLE'], mockRbac: true,
    permissions: [
      { code: 'hr.employees.manage', scope: 'AGENCY' },
      { code: 'hr.employees.view', scope: 'AGENCY' },
      { code: 'hr.employee.technician.manage', scope: 'AGENCY' },
      { code: 'hr.providers.manage', scope: 'AGENCY' },
      { code: 'hr.providers.view', scope: 'AGENCY' },
      { code: 'workshop.technicians.view', scope: 'AGENCY' },
      { code: 'workshop.technicians.manage', scope: 'AGENCY' },
      { code: 'workshop.productivity.view', scope: 'AGENCY' },
    ],
  });
  const app = createApp();
  const unique = `Qualification${Date.now()}`;
  const employee = await request(app).post('/api/hr/employees').set('Authorization', `Bearer ${token}`).send({
    firstName: unique, lastName: 'Technicien', agencyId: '1', hireDate: '2026-12-03', isWorkshopTechnician: true,
  });
  assert.equal(employee.status, 201, JSON.stringify(employee.body));
  assert.match(employee.body.employee_number, /^RH-\d{6,}$/);
  const employeeId = String(employee.body.id);
  const candidates = await request(app).get('/api/workshop/technicians?agencyId=1').set('Authorization', `Bearer ${token}`);
  assert.equal(candidates.status, 200, JSON.stringify(candidates.body));
  const candidate = candidates.body.find((row: { employee_profile_id: string }) => row.employee_profile_id === employeeId);
  assert.equal(candidate?.user_id, null);
  assert.equal(candidate?.employee_code, employee.body.employee_number);
  const statistics = await request(app).get('/api/workshop/stats?from=2026-12-03&to=2026-12-03').set('Authorization', `Bearer ${token}`);
  assert.equal(statistics.status, 200, JSON.stringify(statistics.body));
  assert.equal(Number.isFinite(statistics.body.technicians), true);
  const projected = await request(app).post('/api/workshop/technicians').set('Authorization', `Bearer ${token}`).send({ employeeId });
  assert.equal(projected.status, 201, JSON.stringify(projected.body));
  assert.match(String(projected.body.id), /^\d+$/);
  const multiAgencyConnection = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
  });
  let secondAgencyId: string;
  try {
    const [base] = await multiAgencyConnection.execute<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=1');
    const [secondAgency] = await multiAgencyConnection.execute<import('mysql2/promise').ResultSetHeader>(
      'INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [base[0]!.concession_id, `Agence ${unique}`, `AG${Date.now()}`]);
    secondAgencyId = String(secondAgency.insertId);
    const [role] = await multiAgencyConnection.execute<import('mysql2/promise').ResultSetHeader>(
      'INSERT INTO roles(name,code,is_system) VALUES(?,?,FALSE)', [`Rôle ${unique}`, `HR${Date.now()}`]);
    await multiAgencyConnection.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code='hr.employees.manage'", [role.insertId]);
    for (const agency of ['1', secondAgencyId]) {
      await multiAgencyConnection.execute("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,FALSE,'ACTIVE') ON DUPLICATE KEY UPDATE status='ACTIVE'", ['1', agency]);
      const [assignment] = await multiAgencyConnection.execute<RowDataPacket[]>('SELECT id FROM user_agencies WHERE user_id=1 AND agency_id=?', [agency]);
      await multiAgencyConnection.execute('INSERT INTO user_agency_roles(user_agency_id,role_id) VALUES(?,?)', [assignment[0]!.id, role.insertId]);
    }
  } finally { await multiAgencyConnection.end(); }
  const linked = await request(app).put(`/api/hr/employees/${employeeId}/agency-assignments`).set('Authorization', `Bearer ${token}`).send({ agencyIds: ['1', secondAgencyId] });
  assert.equal(linked.status, 200, JSON.stringify(linked.body));
  const agencyCandidates = await request(app).get(`/api/hr/employees/${employeeId}/agency-candidates`).set('Authorization', `Bearer ${token}`);
  assert.equal(agencyCandidates.status, 200, JSON.stringify(agencyCandidates.body));
  assert.equal(agencyCandidates.body.some((row: { id: string; assigned: boolean }) => String(row.id) === secondAgencyId && row.assigned), true);
  const secondToken = issueTestAccessToken({
    userId: '1', agencyId: secondAgencyId, roles: ['TEST_ROLE'], mockRbac: true,
    permissions: [{ code: 'workshop.technicians.view', scope: 'AGENCY' }],
  });
  const secondCandidates = await request(app).get(`/api/workshop/technicians?agencyId=${secondAgencyId}`).set('Authorization', `Bearer ${secondToken}`);
  assert.equal(secondCandidates.status, 200, JSON.stringify(secondCandidates.body));
  assert.equal(secondCandidates.body.some((row: { employee_profile_id: string }) => row.employee_profile_id === employeeId), true);
  const arbitrary = await request(app).post('/api/hr/employees').set('Authorization', `Bearer ${token}`).send({
    firstName: `${unique}Autre`, lastName: 'Technicien', agencyId: '1', hireDate: '2026-12-03', employeeNumber: 'LIBRE-1',
  });
  assert.equal(arbitrary.status, 400);
  const immutable = await request(app).patch(`/api/hr/employees/${employeeId}`).set('Authorization', `Bearer ${token}`).send({ employeeNumber: 'LIBRE-2' });
  assert.equal(immutable.status, 400);
  const updated = await request(app).patch(`/api/hr/employees/${employeeId}`).set('Authorization', `Bearer ${token}`).send({ isWorkshopTechnician: false });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  const removedCandidates = await request(app).get('/api/workshop/technicians?agencyId=1').set('Authorization', `Bearer ${token}`);
  assert.equal(removedCandidates.status, 200);
  assert.equal(removedCandidates.body.some((row: { employee_profile_id: string }) => row.employee_profile_id === employeeId), false);
  const removedSecondCandidates = await request(app).get(`/api/workshop/technicians?agencyId=${secondAgencyId}`).set('Authorization', `Bearer ${secondToken}`);
  assert.equal(removedSecondCandidates.status, 200);
  assert.equal(removedSecondCandidates.body.some((row: { employee_profile_id: string }) => row.employee_profile_id === employeeId), false);
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
  });
  try {
    const [employees] = await connection.execute<RowDataPacket[]>('SELECT employee_number,is_workshop_technician FROM employee_profiles WHERE id=?', [employeeId]);
    assert.equal(employees[0]?.employee_number, employee.body.employee_number);
    assert.equal(Number(employees[0]?.is_workshop_technician), 0);
    const [historicalProjection] = await connection.execute<RowDataPacket[]>('SELECT user_id,employee_profile_id FROM technicians WHERE id=?', [projected.body.id]);
    assert.equal(historicalProjection[0]?.user_id, null);
    assert.equal(String(historicalProjection[0]?.employee_profile_id), employeeId);
  } finally { await connection.end(); }
  const individual = await request(app).post('/api/hr/providers').set('Authorization', `Bearer ${token}`).send({
    agencyId: '1', identityType: 'INDIVIDUAL', firstName: unique, lastName: 'Prestataire', serviceNature: 'Qualification',
  });
  assert.equal(individual.status, 201, JSON.stringify(individual.body));
  assert.match(individual.body.providerCode, /^RH-PRE-\d{6,}$/);
  const company = await request(app).post('/api/hr/providers').set('Authorization', `Bearer ${token}`).send({
    agencyId: '1', identityType: 'COMPANY', companyName: `${unique} SARL`, serviceNature: 'Qualification',
  });
  assert.equal(company.status, 201, JSON.stringify(company.body));
  assert.match(company.body.providerCode, /^RH-PRE-\d{6,}$/);
  assert.equal(Number(company.body.providerCode.slice(7)), Number(individual.body.providerCode.slice(7)) + 1);
});
