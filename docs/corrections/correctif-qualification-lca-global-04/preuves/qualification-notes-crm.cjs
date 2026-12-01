const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const load=file=>import(pathToFileURL(process.cwd()+'/'+file).href);
const supertest=createRequire(process.cwd()+'/package.json')('supertest');
async function main(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 assert.equal(process.env.DB_HOST+':'+process.env.DB_PORT,'127.0.0.1:33403');
 const {createApp}=await load('src/app.ts');
 const {pool,query}=await load('src/config/database.ts');
 const {createMysqlActor}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [concession]=await query('SELECT id FROM concessions ORDER BY id LIMIT 1');
  const suffix=Date.now().toString(36);
  const insert=async(sql,args)=>(await pool.execute(sql,args))[0].insertId;
  const agencyId=String(await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession.id,'Notes CRM de recette','NCR'+suffix]));
  const actor=await createMysqlActor({label:'Notes '+suffix,agencyId,twoFactorVerified:true,permissions:['crm.prospect.create','crm.prospect.update','crm.prospect.view'].map(code=>({code,scope:'OWN'}))});
  const api=supertest(createApp());
  const http=(verb,path)=>api[verb]('/api'+path).set('Authorization','Bearer '+actor.accessToken);
  const leadId=await insert("INSERT INTO leads(agency_id,assigned_user_id,created_by,lead_type,status,priority,first_name,last_name,email) VALUES(?,?,?,'individual','new','medium','Recette','Notes',?)",[agencyId,actor.userId,actor.userId,'recette-'+suffix+'@test.invalid']);
  await insert("INSERT INTO opportunities(lead_id,assigned_user_id,title,stage,notes) VALUES(?,?,?,'new',?)",[leadId,actor.userId,'Véhicule électrique','Observation historique']);
  const leadPath='/leads/'+leadId;
  const checkPdf=async(key,expected,absent)=>{
   const pdf=await http('get',leadPath+'/official-pdf').buffer(true).parse((res,done)=>{const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>done(null,Buffer.concat(chunks)));});
   assert.equal(pdf.status,200);
   const file=join(process.env.LCA_GLOBAL04_PROOF,'notes-prospect-'+key+'.pdf');
   await writeFile(file,pdf.body);
   const contents=execFileSync('/usr/bin/pdftotext',[file,'-'],{encoding:'utf8'});
   assert.ok(contents.includes(expected));
   assert.ok(contents.includes('Véhicule électrique'));
   if(absent)assert.ok(!contents.includes(absent));
  };
  for(const [key,note,display] of [['historique',undefined,'Observation historique'],['modifie','Nouvelle observation en français','Nouvelle observation en français'],['efface',null,'Aucune note renseignée']]){
   if(note!==undefined){
    const edited=await http('patch',leadPath).send({notes:note});
    assert.equal(edited.status,200,edited.text);
   }
   const current=await http('get',leadPath);
   assert.equal(current.status,200,current.text);
   assert.equal(current.body.notes,note===null?'':display);
   await checkPdf(key,display,note!==undefined?'Observation historique':null);
  }
  const outsider=await createMysqlActor({label:'Autre commercial '+suffix,agencyId,twoFactorVerified:true,permissions:[{code:'crm.prospect.view',scope:'OWN'}]});
  const hidden=await api.get('/api'+leadPath+'/official-pdf').set('Authorization','Bearer '+outsider.accessToken);
  assert.equal(hidden.status,404,hidden.text);
  console.log(JSON.stringify({case:'COR-23',notes:['historique','modifiée','effacée'],scope:'OWN',otherOwner:hidden.status}));
 }finally{await pool.end();}
}
main().catch(error=>{console.error(error);process.exitCode=1});
