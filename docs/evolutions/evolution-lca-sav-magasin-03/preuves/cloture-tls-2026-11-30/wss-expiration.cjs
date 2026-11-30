const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const WebSocket=createRequire(process.cwd()+'/package.json')('ws');
const load=path=>import(pathToFileURL(resolve(path)).href);
function connect(token){
 return new Promise((resolve,reject)=>{
  const endpoint=new URL(process.env.LCA_WSS_URL);
  const ws=new WebSocket(endpoint,{rejectUnauthorized:true,ca:readFileSync(process.env.LCA_WSS_CA_PATH),origin:'https://'+endpoint.host});
  const timer=setTimeout(()=>{ws.close();reject(Error('WSS timeout'));},5000);
  ws.on('error',error=>{clearTimeout(timer);reject(error);});
  ws.on('message',data=>{
   const frame=data.toString();
   if(frame.startsWith('0'))ws.send('40/realtime,'+JSON.stringify({token}));
   if(frame==='2')ws.send('3');
   if(frame.startsWith('40/realtime,')||frame.startsWith('44/realtime,')){clearTimeout(timer);ws.close();resolve(frame);}
  });
 });
}
async function run(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 const {query,pool}=await load('src/config/database.ts');
 const {createMysqlActor,issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
 try{
  const [agency]=await query('SELECT id FROM agencies ORDER BY id LIMIT 1');
  const actor=await createMysqlActor({label:'WSS-expiration',agencyId:String(agency.id),permissions:[{code:'service.diagnostic.view',scope:'AGENCY'}]});
  assert.match(await connect(actor.accessToken),/^40\/realtime,/);
  const expired=await issueMysqlAccessToken({userId:actor.userId,email:actor.email,agencyId:String(agency.id),expiresIn:-1,twoFactorVerified:true});
  assert.match(await connect(expired.accessToken),/^44\/realtime,/);
  console.log(JSON.stringify({test:'Jeton expiré sur WSS vérifié',sessionValide:'acceptée',sessionExpiree:'refusée'}));
 }finally{await pool.end();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
