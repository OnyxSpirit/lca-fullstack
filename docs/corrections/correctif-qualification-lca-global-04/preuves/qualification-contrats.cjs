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
    const suffix = Date.now().toString(36);
    const insert = async (sql, values) => String((await pool.execute(sql, values))[0].insertId);
    const [group] = await query('SELECT id FROM groups_company ORDER BY id LIMIT 1');
    const concessionId = await insert('INSERT INTO concessions(group_id,name,code,currency_code) VALUES(?,?,?,?)', [group.id, 'Recette Contrats ' + suffix, 'RC' + suffix, 'XAF']);
    const agencyId = await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)', [concessionId, 'Recette Contrats', 'RCA' + suffix]);
    const actor = await createMysqlActor({ label: 'Contrats ' + suffix, agencyId, twoFactorVerified: true, permissions: [{code:'hr.contract.type.manage',scope:'AGENCY'}] });
    const api = supertest(createApp());
    const http = (verb, path = '') => api[verb]('/api/hr/contract-types' + path).set('Authorization', 'Bearer ' + actor.accessToken);
    const own = await createMysqlActor({ label: 'Contrats OWN ' + suffix, agencyId, twoFactorVerified:true, permissions:[{code:'hr.contract.type.manage',scope:'OWN'}] });
    const outside = await api.get('/api/hr/contract-types?concessionId=' + (Number(concessionId)+1) + '&page=1&pageSize=10').set('Authorization','Bearer ' + actor.accessToken);
    assert.equal(outside.status,403,outside.text);
    const ownList = await api.get('/api/hr/contract-types?page=1&pageSize=10').set('Authorization','Bearer ' + own.accessToken);
    assert.equal(ownList.status,403,ownList.text);
    const payload = { name: 'Contrat à durée indéterminée', durationKind: 'INDEFINITE', standardDurationMonths: null, concessionId };
    const replies = await Promise.all([http('post').send(payload), http('post').send(payload)]);
    assert.deepEqual(replies.map(res => res.status).sort(), [201,409], replies.map(res => res.text).join(' | '));
    const {id} = replies.find(res => res.status === 201).body;
    const [created] = await query('SELECT code,name FROM employee_contract_types WHERE id=?', [id]);
    assert.equal(created.code, 'CONTRAT_A_DUREE_INDETERMINEE');
    const patched = await http('patch', '/' + id).send({...payload,name:'Contrat permanent',isActive:true});
    assert.equal(patched.status,200,patched.text);
    const [renamed] = await query('SELECT code,name FROM employee_contract_types WHERE id=?', [id]);
    assert.deepEqual([renamed.code,renamed.name],[created.code,'Contrat permanent']);
    const forbidden = await http('patch', '/' + id).send({...payload,code:'AUTRE',isActive:true});
    assert.equal(forbidden.status,409,forbidden.text);
    const fixed = await http('post').send({...payload,name:'CDD — six mois',durationKind:'FIXED_TERM',standardDurationMonths:6});
    assert.equal(fixed.status,201,fixed.text);
    const [term] = await query('SELECT code,standard_duration_months FROM employee_contract_types WHERE id=?', [fixed.body.id]);
    assert.deepEqual([term.code,term.standard_duration_months],['CDD_SIX_MOIS',6]);
    for (let index = 0; index < 13; index++) {
      const item = await http('post').send({...payload,name:'Paginer contrat ' + String(index).padStart(2,'0'),durationKind:'FIXED_TERM',standardDurationMonths:12});
      assert.equal(item.status,201,item.text);
      if (index === 12) assert.equal((await http('patch','/' + item.body.id).send({...payload,name:'Paginer contrat 12',durationKind:'FIXED_TERM',standardDurationMonths:12,isActive:false})).status,200);
    }
    const longName = 'Équipe — ' + 'É'.repeat(95);
    const long = await http('post').send({...payload,name:longName,code:'CODE_NON_UTILISE'});
    assert.equal(long.status,201,long.text);
    const [longEntry] = await query('SELECT code FROM employee_contract_types WHERE id=?',[long.body.id]);
    assert.equal(longEntry.code,'EQUIPE_'+'E'.repeat(43));
    const filter = '?search=Paginer&active=true&durationKind=FIXED_TERM&pageSize=10';
    const [first,second,empty,legacy,invalidSize] = await Promise.all([
      http('get',filter + '&page=1'),
      http('get',filter + '&page=2'),
      http('get','?search=RechercheSansRésultat&page=1&pageSize=20'),
      http('get','?active=true'),
      http('get','?page=1&pageSize=25')
    ]);
    assert.equal(first.status,200,first.text);
    assert.equal(second.status,200,second.text);
    assert.deepEqual([first.body.total,first.body.totalPages,first.body.items.length,second.body.total,second.body.items.length],[12,2,10,12,2]);
    assert.deepEqual([...first.body.items,...second.body.items].map(item=>item.name), Array.from({length:12},(_,index)=>'Paginer contrat '+String(index).padStart(2,'0')));
    assert.ok([...first.body.items,...second.body.items].every(item=>item.is_used===false));
    assert.equal(empty.body.total,0);
    assert.ok(Array.isArray(legacy.body));
    assert.equal(invalidSize.status,400,invalidSize.text);
    const largerCatalog = Array.from({length:62},(_,index)=>[
      concessionId,'VOLUME_'+String(index).padStart(2,'0'),'Catalogue volumineux '+String(index).padStart(2,'0'),'FIXED_TERM',12,
    ]);
    await pool.query('INSERT INTO employee_contract_types(concession_id,code,name,duration_kind,standard_duration_months) VALUES ?', [largerCatalog]);
    const checks = [
      ['G04-082','?search=CDD_SIX_MOIS&page=1&pageSize=10',200, body=>assert.deepEqual(body.items.map(item=>item.code),['CDD_SIX_MOIS'])],
      ['G04-083','?search=Paginer&active=false&page=1&pageSize=10',200, body=>assert.deepEqual(body.items.map(item=>[item.name,item.is_active]),[['Paginer contrat 12',false]])],
      ['G04-084','?search=Paginer&durationKind=INDEFINITE&page=1&pageSize=10',200, body=>assert.equal(body.total,0)],
      ['G04-085',filter+'&page=99',200, body=>assert.deepEqual([body.page,body.totalPages,body.items.length],[2,2,2])],
      ['G04-086','?search=volumineux&page=2&pageSize=20',200, body=>assert.deepEqual([body.pageSize,body.items.length,body.totalPages,body.items[0].code],[20,20,4,'VOLUME_20'])],
      ['G04-087','?search=volumineux&page=2&pageSize=50',200, body=>assert.deepEqual([body.pageSize,body.items.length,body.totalPages,body.items[0].code],[50,12,2,'VOLUME_50'])],
      ['G04-088','?search=volumineux&page=1&pageSize=100',200, body=>assert.deepEqual([body.pageSize,body.items.length,body.totalPages,body.items.at(-1).code],[100,62,1,'VOLUME_61'])],
      ['G04-089','?page=0&pageSize=10',400, body=>assert.match(body.message,/Pagination invalide/)],
      ['G04-090','?page=1.5&pageSize=10',400, body=>assert.match(body.message,/Pagination invalide/)],
    ];
    for (const [caseId,parameters,status,verify] of checks) {
      const result = await http('get',parameters);
      assert.equal(result.status,status,result.text);
      verify(result.body);
      console.log(JSON.stringify({case:caseId,parameters,status,total:result.body.total,page:result.body.page,pageSize:result.body.pageSize,items:result.body.items?.length}));
    }
    const beforeRejected = await query('SELECT COUNT(*) total FROM employee_contract_types WHERE concession_id=?',[concessionId]);
    const invalidContracts = [
      ['G04-091','Intitulé vide',{name:'   '},/Nom/],
      ['G04-092','Intitulé au-delà de 120 caractères',{name:'N'.repeat(121)},/Nom/],
      ['G04-093','Nature de durée inconnue',{durationKind:'UNKNOWN'},/Nature de durée/],
      ['G04-094','Durée déterminée omise',{durationKind:'FIXED_TERM',standardDurationMonths:undefined},/Durée standard/],
      ['G04-095','Durée déterminée nulle',{durationKind:'FIXED_TERM',standardDurationMonths:0},/Durée standard/],
      ['G04-096','Durée déterminée fractionnaire',{durationKind:'FIXED_TERM',standardDurationMonths:1.5},/Durée standard/],
      ['G04-097','Durée déterminée supérieure à 600 mois',{durationKind:'FIXED_TERM',standardDurationMonths:601},/Durée standard/],
      ['G04-098','Description au-delà de 500 caractères',{description:'D'.repeat(501)},/Description/],
    ];
    for (const [caseId,objective,changes,message] of invalidContracts) {
      const response=await http('post').send({...payload,name:caseId,...changes});
      assert.equal(response.status,400,response.text);
      assert.match(response.body.message,message);
      console.log(JSON.stringify({case:caseId,objective,http:response.status,message:response.body.message}));
    }
    assert.deepEqual(await query('SELECT COUNT(*) total FROM employee_contract_types WHERE concession_id=?',[concessionId]),beforeRejected);
    for (const [caseId,months] of [['G04-099',1],['G04-100',600]]) {
      const response=await http('post').send({...payload,name:'Durée limite '+months,durationKind:'FIXED_TERM',standardDurationMonths:months});
      assert.equal(response.status,201,response.text);
      const [stored]=await query('SELECT standard_duration_months FROM employee_contract_types WHERE id=?',[response.body.id]);
      assert.equal(Number(stored.standard_duration_months),months);
      console.log(JSON.stringify({case:caseId,http:response.status,months:Number(stored.standard_duration_months)}));
    }
    const badFilter=await http('get','?durationKind=UNKNOWN&page=1&pageSize=10');
    assert.equal(badFilter.status,400,badFilter.text);
    assert.match(badFilter.body.message,/Nature de durée/);
    console.log(JSON.stringify({case:'G04-101',http:badFilter.status,message:badFilter.body.message}));
    console.log(JSON.stringify({case:'COR-10',page1:first.body.items.length,page2:second.body.items.length,total:first.body.total,empty:empty.body.total,legacy:legacy.status,invalidSize:invalidSize.status,foreignConcession:outside.status,ownCatalog:ownList.status}));
    console.log(JSON.stringify({case:'COR-09',concurrent:[201,409],rename:patched.status,changeCode:forbidden.status,code:renamed.code,fixed:term,maxCodeLength:longEntry.code.length}));
  } finally {
    await pool.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
