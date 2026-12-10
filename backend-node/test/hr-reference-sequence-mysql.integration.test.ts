import assert from 'node:assert/strict';
import { test } from 'node:test';
import mysql, { type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { nextHrReference } from '../src/modules/hr/hr-reference-sequence.js';

const enabled = process.env.LCA_HR_REF_MYSQL === '1';

test('MySQL 8.4 : reprise historique, concurrence et unicité des références RH', { skip: !enabled }, async () => {
  const pool = mysql.createPool({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
    connectionLimit: 12,
  });
  const fixture = `QUALRH${Date.now()}`;
  try {
    const [concession] = await pool.execute<ResultSetHeader>(
      'INSERT INTO concessions(name,code) VALUES(?,?)', ['Qualification RH', fixture]);
    const concessionId = concession.insertId;
    const [agency] = await pool.execute<ResultSetHeader>(
      'INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [concessionId, 'Agence de qualification', fixture]);
    const agencyId = agency.insertId;
    const [current] = await pool.execute<RowDataPacket[]>(
      "SELECT (SELECT COALESCE(MAX(CAST(SUBSTRING(employee_number,4) AS UNSIGNED)),0) FROM employee_profiles WHERE employee_number REGEXP '^RH-[0-9]+$') employee_max,(SELECT COALESCE(MAX(CAST(SUBSTRING(provider_code,8) AS UNSIGNED)),0) FROM provider_profiles WHERE provider_code REGEXP '^RH-PRE-[0-9]+$') provider_max",
    );
    const legacyEmployee = `RH-${String(Number(current[0]!.employee_max) + 100).padStart(6, '0')}`;
    const legacyProvider = `RH-PRE-${String(Number(current[0]!.provider_max) + 100).padStart(6, '0')}`;
    const [employee] = await pool.execute<ResultSetHeader>(
      "INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,hire_date) VALUES(?,?,?,'Historique',?,CURRENT_DATE)",
      [concessionId, agencyId, fixture, legacyEmployee]);
    const [identity] = await pool.execute<ResultSetHeader>(
      "INSERT INTO personnel_identities(identity_code,identity_type,concession_id,first_name,last_name) VALUES(?,'INDIVIDUAL',?,?,'Historique')",
      [fixture, concessionId, fixture]);
    const [provider] = await pool.execute<ResultSetHeader>(
      "INSERT INTO provider_profiles(personnel_identity_id,provider_code,service_nature) VALUES(?,?,'Qualification')",
      [identity.insertId, legacyProvider]);
    const [counters] = await pool.execute<RowDataPacket[]>(
      "SELECT reference_type,last_number FROM hr_reference_sequences WHERE reference_type IN ('EMPLOYEE','PROVIDER')",
    );
    const counter = (kind: string) => Number(counters.find(row => row.reference_type === kind)?.last_number ?? 0);
    async function assign(kind: 'EMPLOYEE' | 'PROVIDER', index: number): Promise<string> {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const reference = await nextHrReference(connection as PoolConnection, kind);
        if (kind === 'EMPLOYEE') {
          await connection.execute(
            'INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,hire_date,is_workshop_technician) VALUES(?,?,?,?,?,CURRENT_DATE,TRUE)',
            [concessionId, agencyId, fixture, `Concurrent ${index}`, reference]);
        } else {
          const [id] = await connection.execute<ResultSetHeader>(
            "INSERT INTO personnel_identities(identity_code,identity_type,concession_id,first_name,last_name) VALUES(?,'INDIVIDUAL',?,?,?)",
            [`${fixture}-${index}`, concessionId, fixture, `Concurrent ${index}`]);
          await connection.execute('INSERT INTO provider_profiles(personnel_identity_id,provider_code,service_nature) VALUES(?,?,?)',
            [id.insertId, reference, 'Qualification']);
        }
        await connection.commit();
        return reference;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
    const employees = await Promise.all(Array.from({ length: 8 }, (_, index) => assign('EMPLOYEE', index)));
    const providers = await Promise.all(Array.from({ length: 8 }, (_, index) => assign('PROVIDER', index)));
    assert.equal(new Set(employees).size, 8);
    assert.equal(new Set(providers).size, 8);
    assert.equal(employees[0], `RH-${String(Math.max(Number(current[0]!.employee_max) + 100, counter('EMPLOYEE')) + 1).padStart(6, '0')}`);
    assert.equal(providers[0], `RH-PRE-${String(Math.max(Number(current[0]!.provider_max) + 100, counter('PROVIDER')) + 1).padStart(6, '0')}`);
    const [history] = await pool.execute<RowDataPacket[]>(
      'SELECT (SELECT employee_number FROM employee_profiles WHERE id=?) employee_number,(SELECT provider_code FROM provider_profiles WHERE id=?) provider_code',
      [employee.insertId, provider.insertId]);
    assert.equal(history[0]?.employee_number, legacyEmployee);
    assert.equal(history[0]?.provider_code, legacyProvider);
  } finally {
    await pool.end();
  }
});
