import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {after,test} from 'node:test';
import ExcelJS from 'exceljs';
import type{RowDataPacket}from'mysql2/promise';
import{createApp}from'../src/app.js';
import{pool}from'../src/config/database.js';
import{createMysqlActor}from'./helpers/mysql-auth-session-fixture.js';

const enabled=process.env.FINAL_ACCOUNTING_OPENING_EXPORTS_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('report agence B : exports HTTP CSV, Excel et PDF cohérents',{skip:!enabled},async()=>{
 const[rows]=await pool.execute<RowDataPacket[]>(`SELECT e.agency_id agencyId,l.account_id accountId,l.debit FROM accounting_carryforward_entries ce JOIN accounting_entries e ON e.id=ce.accounting_entry_id JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts a ON a.id=l.account_id WHERE a.account_class=5 AND ce.run_id=(SELECT MAX(id) FROM accounting_carryforward_runs WHERE status='POSTED') ORDER BY l.debit DESC LIMIT 1`);
 const source=rows[0];assert.ok(source);assert.equal(Number(source.debit),900);
 const actor=await createMysqlActor({label:'REPORT_EXPORT',agencyId:String(source.agencyId),permissions:[{code:'accounting.advanced.export',scope:'AGENCY'},{code:'accounting.ledger.view',scope:'AGENCY'},{code:'accounting.balance.view',scope:'AGENCY'}]});
 const server=createApp().listen(0,'127.0.0.1');
 try{
  await new Promise<void>((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
  const address=server.address();assert.ok(address&&typeof address!=='string');
  const url=`http://127.0.0.1:${address.port}/api/accounting/advanced/export/ledger`;
  const params=`from=2011-01-01&to=2011-12-31&accountId=${source.accountId}`;
  for(const format of ['csv','xlsx','pdf']as const){
   const response=await fetch(`${url}/${format}?${params}`,{headers:{Authorization:`Bearer ${actor.accessToken}`}});
   if(response.status!==200)assert.fail(`${format}: HTTP ${response.status} ${await response.text()}`);
   const body=Buffer.from(await response.arrayBuffer());
   if(format==='csv'){
    const content=body.toString('utf8'),lines=content.trim().split(/\r?\n/);
    assert.equal(lines.length,2);assert.match(lines[1]!,/900/);assert.doesNotMatch(content,/\uFFFD/);
   }else if(format==='xlsx'){
    const book=new ExcelJS.Workbook();await book.xlsx.load(body);const sheet=book.getWorksheet('Grand livre');assert.ok(sheet);assert.equal(sheet.rowCount,2);assert.equal(Number(sheet.getCell('J2').value),900);
   }else{
    assert.equal(body.subarray(0,5).toString(),'%PDF-');const content=execFileSync('pdftotext',['-layout','-','-'],{input:body,encoding:'utf8'});assert.match(content,/GRAND LIVRE/);assert.match(content,/900/);
   }
  }
  for(const format of ['csv','xlsx','pdf']as const){
   const response=await fetch(`http://127.0.0.1:${address.port}/api/accounting/advanced/export/balance/${format}?${params}`,{headers:{Authorization:`Bearer ${actor.accessToken}`}});
   if(response.status!==200)assert.fail(`balance/${format}: HTTP ${response.status} ${await response.text()}`);
   const body=Buffer.from(await response.arrayBuffer());
   if(format==='csv'){
    const lines=body.toString('utf8').trim().split(/\r?\n/);assert.equal(lines.length,2);assert.match(lines[1]!,/900/);
   }else if(format==='xlsx'){
    const book=new ExcelJS.Workbook();await book.xlsx.load(body);const sheet=book.getWorksheet('Balance générale');assert.ok(sheet);assert.equal(Number(sheet.getCell('C2').value),900);assert.equal(Number(sheet.getCell('D2').value),0);assert.equal(Number(sheet.getCell('F2').value),900);
   }else{
    assert.equal(body.subarray(0,5).toString(),'%PDF-');assert.match(execFileSync('pdftotext',['-layout','-','-'],{input:body,encoding:'utf8'}),/BALANCE GÉNÉRALE/);
   }
  }
 }finally{if(server.listening)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
