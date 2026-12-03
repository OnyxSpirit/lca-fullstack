import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

/** A single InnoDB row serializes each concession-wide sequence. */
export async function nextHrReference(connection: PoolConnection, kind: 'EMPLOYEE' | 'PROVIDER'): Promise<string> {
  const prefix = kind === 'EMPLOYEE' ? 'RH-' : 'RH-PRE-';
  const table = kind === 'EMPLOYEE' ? 'employee_profiles' : 'provider_profiles';
  const column = kind === 'EMPLOYEE' ? 'employee_number' : 'provider_code';
  await connection.execute('INSERT INTO hr_reference_sequences(reference_type,last_number) VALUES(?,0) ON DUPLICATE KEY UPDATE last_number=last_number', [kind]);
  const [counter] = await connection.execute<RowDataPacket[]>('SELECT last_number FROM hr_reference_sequences WHERE reference_type=? FOR UPDATE', [kind]);
  const [historical] = await connection.execute<RowDataPacket[]>(`SELECT MAX(CAST(SUBSTRING(${column}, ?) AS UNSIGNED)) maximum FROM ${table} WHERE ${column} REGEXP ?`, [prefix.length + 1, `^${prefix}[0-9]{6,}$`]);
  const next = Math.max(Number(counter[0]?.last_number ?? 0), Number(historical[0]?.maximum ?? 0)) + 1;
  if (!Number.isSafeInteger(next)) throw new Error('Séquence RH épuisée.');
  await connection.execute('UPDATE hr_reference_sequences SET last_number=? WHERE reference_type=?', [next, kind]);
  return `${prefix}${String(next).padStart(6, '0')}`;
}
