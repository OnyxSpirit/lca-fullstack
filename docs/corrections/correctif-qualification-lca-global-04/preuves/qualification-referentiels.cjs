const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {createRequire} = require('node:module');
const {pathToFileURL} = require('node:url');
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href);
const supertest = createRequire(process.cwd() + '/package.json')('supertest');

async function main() {
  assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT,'127.0.0.1:33403');
  const {createApp} = await load('src/app.ts');
  const {pool,query} = await load('src/config/database.ts');
  const {createMysqlActor} = await load('test/helpers/mysql-auth-session-fixture.ts');
  try {
    const suffix = randomUUID().slice(0,8).toUpperCase();
    const [seed] = await query("SELECT a.id FROM agencies a JOIN delivery_checklist_categories c ON c.concession_id=a.concession_id WHERE c.code='PREPARATION_DU_VEHICULE' ORDER BY a.id LIMIT 1");
    assert.ok(seed);
    const agencyId = String(seed.id);
    const actor = await createMysqlActor({agencyId,label:'Référentiels '+suffix,twoFactorVerified:true,permissions:[
      'settings.documents.view','settings.documents.manage','delivery.checklist.config.view','delivery.checklist.config.manage',
    ].map(code=>({code,scope:'AGENCY'}))});
    const reader = await createMysqlActor({agencyId,label:'Lecture '+suffix,twoFactorVerified:true,permissions:[
      'settings.documents.view','delivery.checklist.config.view',
    ].map(code=>({code,scope:'AGENCY'}))});
    const api = supertest(createApp());
    const request = (verb,path,token=actor.accessToken) => api[verb]('/api'+path).set('Authorization','Bearer '+token);
    const report = (number,data) => console.log(JSON.stringify({case:'G04-'+number,...data}));
    const gedPath = '/settings/document-references';
    const configPath = '/delivery-checklist-config';
    const ged = await request('get',gedPath);
    assert.equal(ged.status,200,ged.text);
    const sales = ged.body.categories.find(category=>category.code==='VENTES_COMMERCIAL');
    const invoice = ged.body.types.find(type=>type.code==='FACTURE_CLIENT');
    assert.ok(sales && invoice);
    assert.equal(String(invoice.categoryId),String(sales.id));
    report(185,{category:sales.code,type:invoice.code});
    const config = await request('get',configPath);
    assert.equal(config.status,200,config.text);
    const preparation = config.body.find(category=>category.code==='PREPARATION_DU_VEHICULE');
    assert.ok(preparation);
    assert.ok(preparation.items.some(item=>item.code==='NETTOYAGE_INTERIEUR' && String(item.category_id)===String(preparation.id)));
    report(186,{category:preparation.code,item:'NETTOYAGE_INTERIEUR',linked:true});

    async function createPair(path, body, equivalent, code, table, first, relation) {
      let id;
      for (const [index,input] of [body,equivalent].entries()) {
        const result = await request('post',path).send(input);
        assert.equal(result.status,201,result.text);
        const expected = index===0 ? code : code+'_2';
        assert.equal(result.body.code,expected);
        const [row] = await query('SELECT * FROM '+table+' WHERE id=?',[result.body.id]);
        assert.deepEqual([row.name,row.code],[input.name,expected]);
        if(relation) assert.equal(String(row[relation[0]]),relation[1]);
        report(first+index,{http:result.status,id:result.body.id,code:row.code});
        if(index===0) id=String(result.body.id);
      }
      return id;
    }

    const categoryId = await createPair('/settings/document-categories',{name:'Pièces d’échange '+suffix},{name:'Pieces d echange '+suffix},'PIECES_D_ECHANGE_'+suffix,'document_categories',187);
    await createPair('/settings/document-types',{name:'Reçu d’échange '+suffix,categoryId},{name:'Recu d echange '+suffix,categoryId},'RECU_D_ECHANGE_'+suffix,'document_types',189,['category_id',categoryId]);
    const checklistId = await createPair(configPath+'/categories',{name:'Éléments de départ '+suffix},{name:'Elements de depart '+suffix},'ELEMENTS_DE_DEPART_'+suffix,'delivery_checklist_categories',191);
    await createPair(configPath+'/categories/'+checklistId+'/items',{name:'Clés vérifiées '+suffix},{name:'Cles verifiees '+suffix},'CLES_VERIFIEES_'+suffix,'delivery_checklist_items',193,['category_id',checklistId]);

    for (const [index,[path,table]] of [['/settings/document-categories','document_categories'],[configPath+'/categories','delivery_checklist_categories']].entries()) {
      const name = 'Lecture seule '+suffix;
      const result = await request('post',path,reader.accessToken).send({name});
      assert.equal(result.status,403,result.text);
      const [row] = await query('SELECT COUNT(*) total FROM '+table+' WHERE name=?',[name]);
      assert.equal(Number(row.total),0);
      report(195+index,{http:result.status,created:0});
    }
  } finally {
    await pool.end();
  }
}
main().catch(error => {console.error(error);process.exitCode=1;});
