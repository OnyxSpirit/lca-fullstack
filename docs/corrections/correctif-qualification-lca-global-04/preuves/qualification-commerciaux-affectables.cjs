const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {createRequire} = require('node:module');
const {pathToFileURL} = require('node:url');
const backend = createRequire(process.cwd() + '/package.json');
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href);

async function main() {
  assert.match(process.env.DB_NAME, /^lca_global04_test_integrations_[0-9]+_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT, '127.0.0.1:33403');
  const {pool,query} = await load('src/config/database.ts');
  const {createApp} = await load('src/app.ts');
  const {createMysqlActor} = await load('test/helpers/mysql-auth-session-fixture.ts');
  const api = backend('supertest')(createApp());
  const path = '/api/sales/salesperson-candidates';
  const get = (actor, suffix = '') => api.get(path+suffix).set('Authorization','Bearer '+actor.accessToken);
  try {
    const suffix = randomUUID().slice(0,8);
    const [concession] = await query('SELECT id FROM concessions ORDER BY id LIMIT 1');
    const agency = async name => String((await pool.execute(
      'INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession.id,name,name+'-'+suffix]
    ))[0].insertId);
    const home = await agency('Recette affectation A');
    const other = await agency('Recette affectation B');
    const actor = async (label,agencyId,permissions) => createMysqlActor({label,agencyId,permissions,twoFactorVerified:true});
    const assignment = scope => [{code:'sales.assign',scope}];
    const seller = (label,agencyId) => actor(label,agencyId,[{code:'sales.create',scope:'OWN'}]);
    const allowed = await actor('Gestionnaire '+suffix,home,assignment('AGENCY'));
    const own = await actor('Périmètre personnel '+suffix,home,assignment('OWN'));
    const local = await seller('Commercial local '+suffix,home);
    const remote = await seller('Commercial distant '+suffix,other);
    const inactive = await seller('Commercial inactif '+suffix,home);
    await pool.execute('UPDATE users SET is_active=FALSE WHERE id=?',[inactive.userId]);

    const localDirectory = await get(allowed);
    assert.equal(localDirectory.status,200,localDirectory.text);
    assert.deepEqual(localDirectory.body.map(candidate=>String(candidate.id)),[local.userId]);
    console.log(JSON.stringify({cas:'G04-078',local:local.userId,inactifExclu:inactive.userId,retour:localDirectory.body}));

    const foreignQuery = await get(allowed,'?agencyId='+other);
    assert.equal(foreignQuery.status,200);
    assert.equal(foreignQuery.body.some(candidate=>String(candidate.id)===remote.userId),false);
    assert.deepEqual(foreignQuery.body,localDirectory.body);
    console.log(JSON.stringify({cas:'G04-079',agenceActive:home,agenceDemandee:other,commercialEtrangerAbsent:true}));

    const personal = await get(own);
    assert.equal(personal.status,403);
    console.log(JSON.stringify({cas:'G04-080',perimetre:'OWN',http:personal.status}));

    const noAssignment = await get(local);
    assert.equal(noAssignment.status,403);
    console.log(JSON.stringify({cas:'G04-081',permissionAffectation:false,http:noAssignment.status}));
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
