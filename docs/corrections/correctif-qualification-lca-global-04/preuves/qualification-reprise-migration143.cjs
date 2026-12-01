const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const fromBackend = createRequire(process.cwd() + '/package.json');
const mysql = fromBackend('mysql2/promise');

async function main() {
  assert.match(process.env.DB_NAME, /^lca_global04_test_migration143_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT, '127.0.0.1:33403');
  const { bootstrapDatabase } = await import(pathToFileURL(process.cwd() + '/src/scripts/database-bootstrap.ts').href);
  const database = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  async function one(sql, params = []) {
    const [[row]] = await database.execute(sql, params);
    return row;
  }
  try {
    const version = async () => Number((await one('SELECT MAX(version) AS level FROM schema_migrations')).level);
    const category = async (code) => one('SELECT id, code FROM document_categories WHERE code=?', [code]);
    const type = async (code) => one('SELECT id, code FROM document_types WHERE code=?', [code]);
    const step = async (number) => one('SELECT status FROM schema_migration_steps WHERE version=143 AND step_no=?', [number]);
    assert.equal(await version(), 142);
    const categoryId = (await category('VEHICLES')).id;
    const typeId = (await type('IDENTITY_CARD')).id;
    const [fixture] = await database.execute(
      'INSERT INTO document_categories (code,name) VALUES (?,?)',
      ['VEHICULES', 'Catégorie personnalisée de recette 143'],
    );
    await assert.rejects(bootstrapDatabase(), (error) =>
      error.code === 'ER_DUP_ENTRY' && /uk_document_category_code/.test(error.message));
    assert.equal(await version(), 142);
    assert.equal(await step(1), undefined);
    assert.equal((await category('VEHICLES')).id, categoryId);
    assert.equal(Number((await category('VEHICULES')).id), Number(fixture.insertId));
    console.log(JSON.stringify({cas:'Collision sur un code personnalisé',niveau:142,identifiantsConserves:true,etape1Validee:false}));

    await database.execute('UPDATE document_categories SET code=? WHERE id=?', ['RECETTE_PERSONNALISEE_143', fixture.insertId]);
    const interruption = new Error('Interruption injectée après le DML de l’étape 2');
    await assert.rejects(bootstrapDatabase({faultHook(event) {
      if (event.version === 143 && event.step === 2 && event.phase === 'after-statement-before-journal') throw interruption;
    }}), (error) => error === interruption);
    assert.equal(await version(), 142);
    assert.equal((await step(1)).status, 'APPLIED');
    assert.equal(await step(2), undefined);
    assert.equal((await category('VEHICULES')).id, categoryId);
    assert.equal((await type('IDENTITY_CARD')).id, typeId);
    assert.equal(await type('PIECE_D_IDENTITE'), undefined);
    console.log(JSON.stringify({cas:'Interruption dans la transaction DML',niveau:142,etape1:'APPLIED',etape2Annulee:true}));

    assert.equal((await bootstrapDatabase()).version, 143);
    assert.equal((await type('PIECE_D_IDENTITE')).id, typeId);
    assert.equal((await category('VEHICULES')).id, categoryId);
    assert.equal(Number((await category('RECETTE_PERSONNALISEE_143')).id), Number(fixture.insertId));
    const journal = await one("SELECT COUNT(*) total, SUM(status='APPLIED') applied FROM schema_migration_steps WHERE version=143");
    assert.ok(Number(journal.total) >= 4);
    assert.equal(Number(journal.total), Number(journal.applied));
    assert.equal((await bootstrapDatabase()).version, 143);
    console.log(JSON.stringify({cas:'Reprise et rejeu du runner',niveau:143,etapes:Number(journal.total),identifiantsConserves:true}));
  } finally {
    await database.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
