const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const load = path => import(pathToFileURL(process.cwd() + '/' + path).href);
const supertest = createRequire(process.cwd() + '/package.json')('supertest');

async function main() {
  assert.match(process.env.DB_NAME, /^lca_sav_magasin_03_test_reprise_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT, '127.0.0.1:33403');
  const { createApp } = await load('src/app.ts');
  const { query, pool } = await load('src/config/database.ts');
  const { createMysqlActor } = await load('test/helpers/mysql-auth-session-fixture.ts');
  try {
    const [concession] = await query('SELECT id FROM concessions ORDER BY id LIMIT 1');
    const suffix = Date.now().toString(36);
    const insert = async (sql, values) => String((await pool.execute(sql, values))[0].insertId);
    const agencyId = await insert('INSERT INTO agencies(concession_id, name, code) VALUES(?, ?, ?)', [concession.id, 'Recette Showroom ' + suffix, 'RS' + suffix]);
    const actor = await createMysqlActor({ label: 'Retour ' + suffix, agencyId, twoFactorVerified: true, permissions: ['showroom.view', 'showroom.visitor.update', 'showroom.status.update', 'crm.prospect.update'].map(code => ({ code, scope: 'AGENCY' })) });
    const vehicleId = await insert("INSERT INTO vehicles(agency_id,identity_brand,identity_model,vin,status,mileage) VALUES(?,'Recette','Showroom',?,'available',100)", [agencyId, 'RS' + suffix]);
    const visitId = await insert("INSERT INTO showroom_visits(origin,visitor_name,vehicle_id,agency_id,assigned_user_id,status) VALUES('showroom','Visiteur recette',?,?,?,'in_progress')", [vehicleId, agencyId, actor.userId]);
    const api = supertest(createApp());
    const http = (verb, path) => api[verb]('/api/showroom' + path).set('Authorization', 'Bearer ' + actor.accessToken);
    const started = await http('post', '/' + visitId + '/test-drives').send({ vehicleId, mileageOut: 100, licenseNumber: 'Permis fictif', durationMinutes: 30 });
    assert.equal(started.status, 201, started.text);
    assert.equal(started.body.status, 'in_progress');
    const route = '/test-drives/' + started.body.id + '/complete';
    const invalid = await http('patch', route).send({ mileageIn: 99 });
    assert.equal(invalid.status, 400, invalid.text);
    const returned = await http('patch', route).send({ mileageIn: 102, customerFeedback: 'Retour fictif', internalNotes: 'Observation de recette' });
    assert.equal(returned.status, 200, returned.text);
    const [state] = await query('SELECT td.status,td.duration_minutes,TIMESTAMPDIFF(SECOND,td.started_at,td.returned_at) elapsed_seconds,td.customer_feedback,td.internal_notes,v.status vehicle_status,v.mileage,td.advisor_id FROM showroom_test_drives td JOIN vehicles v ON v.id=td.vehicle_id WHERE td.id=?', [started.body.id]);
    assert.ok(Number(state.elapsed_seconds) >= 0 && Number(state.elapsed_seconds) < 60);
    assert.deepEqual([state.status, state.vehicle_status, Number(state.mileage), String(state.advisor_id), state.customer_feedback, state.internal_notes], ['completed', 'available', 102, actor.userId, 'Retour fictif', 'Observation de recette']);
    const repeated = await http('patch', route).send({ mileageIn: 102 });
    assert.equal(repeated.status, 409, repeated.text);
    console.log(JSON.stringify({case:'COR-18', start:started.status, invalidMileage:invalid.status, close:returned.status, replay:repeated.status, ...state}));
  } finally {
    await pool.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
