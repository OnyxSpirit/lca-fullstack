import assert from 'node:assert/strict';
import { test } from 'node:test';
import mysql, { type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

const enabled = process.env.LCA_HR_TECH_MYSQL === '1';

test('MySQL 8.4 : qualification technicien, rattachements multi-agences et conservation historique', { skip: !enabled }, async () => {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
  });
  const key = `TECHRH${Date.now()}`;
  try {
    const [concession] = await connection.execute<ResultSetHeader>('INSERT INTO concessions(name,code) VALUES(?,?)', [key, key]);
    const [first] = await connection.execute<ResultSetHeader>('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [concession.insertId, 'Agence A', `${key}A`]);
    const [second] = await connection.execute<ResultSetHeader>('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [concession.insertId, 'Agence B', `${key}B`]);
    const [otherConcession] = await connection.execute<ResultSetHeader>('INSERT INTO concessions(name,code) VALUES(?,?)', [`${key} Autre`, `${key}C`]);
    const [foreign] = await connection.execute<ResultSetHeader>('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [otherConcession.insertId, 'Agence étrangère', `${key}F`]);
    const [employee] = await connection.execute<ResultSetHeader>(
      "INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,hire_date,is_workshop_technician) VALUES(?,?,?,'Technicien',?,CURRENT_DATE,TRUE)",
      [concession.insertId, first.insertId, key, `RH-${Date.now()}`]);
    await connection.execute("INSERT INTO employee_agency_assignments(employee_profile_id,agency_id) VALUES(?,?),(?,?)",
      [employee.insertId, first.insertId, employee.insertId, second.insertId]);
    const selectable = async (agencyId: number) => {
      const [rows] = await connection.execute<RowDataPacket[]>(
        "SELECT ep.id FROM employee_profiles ep WHERE ep.id=? AND ep.employment_status='active' AND ep.is_workshop_technician=TRUE AND EXISTS(SELECT 1 FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=ep.id AND eaa.agency_id=? AND eaa.assignment_status='ACTIVE')",
        [employee.insertId, agencyId]);
      return rows.length === 1;
    };
    assert.equal(await selectable(first.insertId), true);
    assert.equal(await selectable(second.insertId), true);
    assert.equal(await selectable(foreign.insertId), false);
    await connection.execute('UPDATE employee_profiles SET is_workshop_technician=FALSE WHERE id=?', [employee.insertId]);
    assert.equal(await selectable(first.insertId), false);
    assert.equal(await selectable(second.insertId), false);
    const [history] = await connection.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM employee_agency_assignments WHERE employee_profile_id=?', [employee.insertId]);
    assert.equal(Number(history[0]?.total), 2);
    await connection.execute("UPDATE employee_profiles SET is_workshop_technician=TRUE,employment_status='inactive' WHERE id=?", [employee.insertId]);
    assert.equal(await selectable(second.insertId), false);
  } finally {
    await connection.end();
  }
});
