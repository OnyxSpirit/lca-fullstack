import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createServer as createSecureServer} from 'node:https';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {after,test} from 'node:test';
import supertest from 'supertest';
import WebSocket from 'ws';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {createRealtimeServer} from '../src/realtime/socket.js';
import {createUserNotification} from '../src/modules/notifications/notification.service.js';
import {issueMysqlAccessToken} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.URGENT_NOTIFICATION_WSS_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

function waitMessage(socket:WebSocket,predicate:(message:string)=>boolean,timeout=5000){return new Promise<string>((resolve,reject)=>{
 const timer=setTimeout(()=>{cleanup();reject(new Error('Délai WSS dépassé'))},timeout);
 const listener=(raw:WebSocket.RawData)=>{const value=String(raw);if(value==='2')socket.send('3');if(predicate(value)){cleanup();resolve(value)}};
 const error=(cause:Error)=>{cleanup();reject(cause)};
 const cleanup=()=>{clearTimeout(timer);socket.off('message',listener);socket.off('error',error)};
 socket.on('message',listener);socket.on('error',error);
})}

test('LCA-11 — notification persistée, transmise via WSS TLS et récupérée après reconnexion',{skip:!enabled,timeout:30000},async()=>{
 assert.match(process.env.DB_NAME??'',/isolated|test|multi_api_|integrations|lca_stab03/i);
 const caPath=process.env.LCA_WSS_CA_PATH,url=process.env.LCA_WSS_URL;
 assert.ok(caPath&&url,'Certificat CA et URL WSS de qualification requis');
 const [agency]=await query<RowDataPacket[]>('SELECT id FROM agencies ORDER BY id LIMIT 1');assert.ok(agency);
 const [role]=await query<RowDataPacket[]>("SELECT r.id FROM roles r JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id WHERE r.code='SUPER_ADMIN' AND r.is_system=TRUE AND p.code='notifications.view' LIMIT 1");assert.ok(role);
 const suffix=randomUUID().slice(0,8),email=`urgent-wss-${suffix}@test.invalid`;
 const [created]=await pool.execute<ResultSetHeader>("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active) VALUES(?,'WSS','Qualification',?,'unused',TRUE)",[agency.id,email]);
 const user=String(created.insertId);await pool.execute('INSERT INTO user_roles(user_id,role_id) VALUES(?,?)',[user,role.id]);
 const session=await issueMysqlAccessToken({userId:user,email,agencyId:String(agency.id),twoFactorVerified:true});
 const certPath=process.env.LCA_WSS_CERT_PATH,keyPath=process.env.LCA_WSS_KEY_PATH;
 const http=certPath&&keyPath?createSecureServer({cert:readFileSync(certPath),key:readFileSync(keyPath)},createApp()):createServer(createApp()),realtime=createRealtimeServer(http);
 const backendPort=Number(process.env.LCA_WSS_BACKEND_PORT??39101);
 assert.ok(Number.isInteger(backendPort)&&backendPort>0&&backendPort<65536,'Port backend WSS invalide');
 await new Promise<void>(resolve=>http.listen(backendPort,process.env.LCA_WSS_BIND_HOST??'127.0.0.1',resolve));
 const api=supertest(createApp()),auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${session.accessToken}`);
 const connect=async()=>{const ws=new WebSocket(url,{rejectUnauthorized:true,ca:readFileSync(caPath),origin:new URL(url).origin.replace('wss:','https:')});await waitMessage(ws,message=>message.startsWith('0'));ws.send(`40/realtime,${JSON.stringify({token:session.accessToken})}`);await waitMessage(ws,message=>message.startsWith('40/realtime'));return ws};
 try{
  const socket=await connect();const eventKey=`urgent-wss-${suffix}`;
  const event=waitMessage(socket,message=>message.includes('notifications:created'));
  const first=await createUserNotification({userId:user,subject:'Événement WSS fictif',message:'Événement WSS fictif',actorType:'system',operationAgencyId:String(agency.id),eventKey});
  assert.ok(first);assert.match(await event,/notifications:created/);
  socket.close();
  const missed=await createUserNotification({userId:user,subject:'Événement manqué fictif',message:'Événement manqué fictif',actorType:'system',operationAgencyId:String(agency.id),eventKey:`${eventKey}-missed`});assert.ok(missed);
  const reconnected=await connect();
  const inbox=await auth(api.get('/api/notifications'));assert.equal(inbox.status,200,inbox.text);
  assert.ok(inbox.body.items.some((item:{id:string})=>item.id===first.id));
  assert.ok(inbox.body.items.some((item:{id:string})=>item.id===missed.id));
  const count=await auth(api.get('/api/notifications/unread-count'));assert.equal(count.status,200,count.text);assert.equal(count.body.unreadCount,inbox.body.unreadCount);
  assert.equal(await createUserNotification({userId:user,subject:'Événement WSS fictif',message:'Événement WSS fictif',actorType:'system',operationAgencyId:String(agency.id),eventKey}),null);
  assert.equal(Number((await query<RowDataPacket[]>('SELECT COUNT(*) total FROM notifications WHERE user_id=? AND event_key=?',[user,eventKey]))[0]!.total),1);
  reconnected.close();
 }finally{
  await new Promise<void>(resolve=>realtime.io.close(()=>resolve()));
  await new Promise<void>(resolve=>http.close(()=>resolve()));
 }
});
