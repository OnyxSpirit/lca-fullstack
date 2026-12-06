import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/database.js';
import { issueTestAccessToken } from './helpers/auth-session-fixture.js';
import { frenchLocalDate, localDateToPeriod, localToday } from '../../frontend/src/modules/hr/remunerationPeriodDate.js';

const token = issueTestAccessToken({
  userId: '10', email: 'rh@example.test', roles: ['HR_TEST'], agencyId: '1',
  permissions: [{ code: 'hr.provider.remuneration.view', scope: 'AGENCY' }],
});
const foreignToken = issueTestAccessToken({
  userId: '11', email: 'autre-rh@example.test', roles: ['HR_TEST'], agencyId: '2',
  permissions: [{ code: 'hr.provider.remuneration.view', scope: 'AGENCY' }],
});
const ownToken = issueTestAccessToken({
  userId: '12', email: 'personnel@example.test', roles: ['HR_TEST'], agencyId: '1',
  permissions: [{ code: 'hr.provider.remuneration.view', scope: 'OWN' }],
});
const originalExecute = pool.execute.bind(pool);
let failList = false;
let lastList: { sql: string; params: unknown[] } | null = null;

before(() => {
  (pool as any).execute = async (sql: string, params: unknown[] = []) => {
    if (sql.includes('FROM provider_remunerations pr JOIN provider_contracts pc')) {
      lastList = { sql, params };
      if (failList) throw new Error('Erreur SQL fictive');
      return [[], []];
    }
    return originalExecute(sql as any, params as any);
  };
});
after(() => { (pool as any).execute = originalExecute; });

test('rémunérations prestataires : route montée, liste vide et filtre agence', async () => {
  const response = await request(createApp()).get('/api/hr/provider-remunerations').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, []);
  assert.match(lastList!.sql, /pr\.agency_id=\?/);
  assert.deepEqual(lastList!.params, ['1']);
});

test('traitement financier : filtre VALIDATED et liste vide distincte des erreurs', async () => {
  const response = await request(createApp()).get('/api/hr/provider-remunerations?status=VALIDATED').set('Authorization', `Bearer ${token}`);
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, []);
  assert.deepEqual(lastList!.params, ['1', 'VALIDATED']);
  failList = true;
  try {
    const failed = await request(createApp()).get('/api/hr/provider-remunerations?status=VALIDATED').set('Authorization', `Bearer ${token}`);
    assert.equal(failed.status, 500);
    assert.notDeepEqual(failed.body, []);
  } finally { failList = false; }
});

test('rémunérations prestataires : cloisonnement agence et refus du scope OWN', async () => {
  const foreign = await request(createApp()).get('/api/hr/provider-remunerations').set('Authorization', `Bearer ${foreignToken}`);
  assert.equal(foreign.status, 200);
  assert.deepEqual(foreign.body, []);
  assert.deepEqual(lastList!.params, ['2']);
  const own = await request(createApp()).get('/api/hr/provider-remunerations').set('Authorization', `Bearer ${ownToken}`);
  assert.equal(own.status, 403);
});

test('date civile locale : affichage français, mois API et validation', () => {
  assert.equal(localDateToPeriod('2026-12-06'), '2026-12');
  assert.equal(frenchLocalDate('2026-12-06'), '06/12/2026');
  assert.equal(localDateToPeriod('2026-02-30'), null);
  assert.equal(localDateToPeriod('2026-13-06'), null);
  assert.equal(localDateToPeriod('2026-12-'), null);
  assert.equal(localToday(new Date(2026, 11, 6, 23, 59)), '2026-12-06');
});
