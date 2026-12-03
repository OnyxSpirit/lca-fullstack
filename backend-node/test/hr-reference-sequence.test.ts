import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PoolConnection } from 'mysql2/promise';
import { nextHrReference } from '../src/modules/hr/hr-reference-sequence.js';

test('les deux séquences RH reprennent les références historiques et restent distinctes', async () => {
  const counters = { EMPLOYEE: 2, PROVIDER: 0 };
  const calls: string[] = [];
  const connection = {
    async execute(sql: string, args: unknown[]) {
      calls.push(sql);
      const kind = args[0] as keyof typeof counters;
      if (sql.startsWith('SELECT last_number')) return [[{ last_number: counters[kind] }]];
      if (sql.startsWith('SELECT MAX')) return [[{ maximum: args[0] === 4 ? 8 : 12 }]];
      if (sql.startsWith('UPDATE hr_reference_sequences')) counters[args[1] as keyof typeof counters] = Number(args[0]);
      return [[], []];
    },
  } as unknown as PoolConnection;
  assert.equal(await nextHrReference(connection, 'EMPLOYEE'), 'RH-000009');
  assert.equal(await nextHrReference(connection, 'PROVIDER'), 'RH-PRE-000013');
  assert.equal(counters.EMPLOYEE, 9);
  assert.equal(counters.PROVIDER, 13);
  assert.equal(calls.filter(sql => sql.includes('FOR UPDATE')).length, 2);
});
