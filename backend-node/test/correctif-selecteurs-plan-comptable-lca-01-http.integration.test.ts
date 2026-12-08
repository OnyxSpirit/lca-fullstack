import test from 'node:test';
import assert from 'node:assert/strict';
import type {RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

test('API comptes : compte hors page, recherche et RBAC conservé', {skip:process.env.RUN_ACCOUNTING_SELECTOR_MYSQL!=='1'},async()=>{
  const [account]=await query<RowDataPacket[]>("SELECT id,number FROM accounting_accounts WHERE number='4' AND is_reference=TRUE LIMIT 1");
  const [agency]=await query<RowDataPacket[]>('SELECT id FROM agencies WHERE is_active=TRUE ORDER BY id LIMIT 1');
  assert.ok(account&&agency);
  const viewer=await createMysqlActor({label:'SELECTEUR_COMPTABLE_LECTURE',agencyId:String(agency.id),permissions:[{code:'accounting.chart.view',scope:'AGENCY'}]});
  const denied=await createMysqlActor({label:'SELECTEUR_COMPTABLE_SANS_DROIT',agencyId:String(agency.id),permissions:[]});
  const server=createApp().listen(0,'127.0.0.1');
  try{
    await new Promise<void>((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
    const address=server.address();assert.ok(address&&typeof address!=='string');
    const base=`http://127.0.0.1:${address.port}/api/accounting/accounts`;
    const view=(path:string)=>fetch(`${base}${path}`,{headers:{Authorization:`Bearer ${viewer.accessToken}`}});
    const detail=await view(`/${account.id}`);assert.equal(detail.status,200);
    assert.equal((await detail.json()).number,account.number);
    const search=await view(`?search=${account.number}&page=1&pageSize=20`);assert.equal(search.status,200);
    assert.ok((await search.json()).items.some((item:{id:string})=>item.id===String(account.id)));
    assert.equal((await fetch(`${base}/${account.id}`)).status,401);
    assert.equal((await fetch(`${base}/${account.id}`,{headers:{Authorization:`Bearer ${denied.accessToken}`}})).status,403);
  }finally{
    if(server.listening)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    await pool.end();
  }
});
