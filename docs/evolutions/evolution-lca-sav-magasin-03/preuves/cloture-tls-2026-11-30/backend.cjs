const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const load=path=>import(pathToFileURL(resolve(path)).href);
async function start(){
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 assert.equal(process.env.DB_HOST+':'+process.env.DB_PORT,'127.0.0.1:33403');
 const {createApp}=await load('src/app.ts');
 const {createRealtimeServer}=await load('src/realtime/socket.ts');
 const server=createServer(createApp());
 createRealtimeServer(server);
 server.listen(34053,'127.0.0.1',()=>console.log('ERP Express 127.0.0.1:34053'));
}
start().catch(error=>{console.error(error);process.exitCode=1;});
