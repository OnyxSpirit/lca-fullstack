import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import ExcelJS from 'exceljs';
import type {RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';

test('exports auxiliaire et journaux : HTTP, RBAC, CSV, Excel et PDF réels', {skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'}, async()=>{
  const [source]=await query<RowDataPacket[]>(`SELECT e.id entryId,e.agency_id agencyId,e.accounting_date accountingDate,e.third_party_name thirdPartyName,j.code journalCode,a.number accountNumber
    FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id
    JOIN accounting_accounts a ON a.id=l.account_id JOIN accounting_journals j ON j.id=e.journal_id
    WHERE e.status IN('POSTED','REVERSED') AND a.account_class=4 AND e.third_party_id IS NOT NULL
    ORDER BY e.id DESC LIMIT 1`);
  assert.ok(source,'Une écriture de qualification avec tiers est requise');
  const actor=await createMysqlActor({label:'EXPORT_COMPTABLE',agencyId:String(source.agencyId),permissions:[
    {code:'accounting.advanced.export',scope:'AGENCY'},
    {code:'accounting.ledger.view',scope:'AGENCY'},
    {code:'accounting.balance.view',scope:'AGENCY'},
    {code:'accounting.journal.advanced.view',scope:'AGENCY'},
    {code:'accounting.entry.view',scope:'AGENCY'},
  ]});
  const server=createApp().listen(0,'127.0.0.1');
  try{
    await new Promise<void>((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
    const address=server.address();assert.ok(address&&typeof address!=='string');
    const base=`http://127.0.0.1:${address.port}/api/accounting/advanced/export`;
    const withoutAuth=await fetch(`${base}/auxiliaries/csv`);assert.equal(withoutAuth.status,401);
    const year=new Date(source.accountingDate).getUTCFullYear(),from=`${year}-01-01`,to=`${year}-12-31`;
    for(const [report,filename,label,numericCell] of [['ledger','grand-livre-comptable','Grand livre','H2'],['balance','balance-generale','Balance générale','C2'],['auxiliaries','balance-auxiliaire','Balance auxiliaire','C2'],['journals','synthese-journaux-comptables','Journaux comptables','B2']] as const){
      for(const format of ['csv','xlsx','pdf'] as const){
        const response=await fetch(`${base}/${report}/${format}?from=${from}&to=${to}`,{headers:{Authorization:`Bearer ${actor.accessToken}`}});
        if(response.status!==200)assert.fail(`${report}/${format}: HTTP ${response.status} ${await response.text()}`);
        assert.match(response.headers.get('content-disposition')??'',new RegExp(`${filename}\\.${format}`));
        const body=Buffer.from(await response.arrayBuffer());assert.ok(body.length>100,`${report}/${format}`);
        if(format==='csv'){
          const content=body.toString('utf8');assert.doesNotMatch(content,/\uFFFD/);
          assert.match(content,new RegExp(report==='auxiliaries'? '"Tiers";"Compte"' : report==='journals'?'"Journal";"Pièces"':report==='ledger'?'"Compte";"Date"':'"Compte";"Intitulé"'));
          assert.match(content,new RegExp(report==='auxiliaries'?String(source.thirdPartyName):report==='journals'?String(source.journalCode):String(source.accountNumber)));
        }else if(format==='xlsx'){
          const book=new ExcelJS.Workbook();await book.xlsx.load(body);const sheet=book.getWorksheet(label);assert.ok(sheet);
          assert.ok(sheet.rowCount>1);assert.equal(typeof sheet.getCell(numericCell).value,'number');
          if(report==='ledger'||report==='journals')assert.ok(sheet.getCell(report==='ledger'?'B2':'C2').value instanceof Date);
        }else{
          assert.equal(body.subarray(0,5).toString(),'%PDF-');
          const text=execFileSync('pdftotext',['-layout','-','-'],{input:body,encoding:'utf8'});
          assert.match(text,/Période du/);assert.match(text,/FCFA/);assert.doesNotMatch(text,/\uFFFD|Valeur non reconnue/);
          assert.match(text,new RegExp(report==='ledger'?'GRAND LIVRE':report==='balance'?'BALANCE GÉNÉRALE':report==='auxiliaries'?'BALANCE AUXILIAIRE':'JOURNAUX COMPTABLES'));
          if(process.env.ACCOUNTING_EXPORT_OUTPUT)await writeFile(`${process.env.ACCOUNTING_EXPORT_OUTPUT}/${filename}-http.pdf`,body);
        }
      }
    }
    const piece=await fetch(`http://127.0.0.1:${address.port}/api/accounting/entries/${source.entryId}/pdf`,{headers:{Authorization:`Bearer ${actor.accessToken}`}});
    if(piece.status!==200)assert.fail(`Pièce comptable: HTTP ${piece.status} ${await piece.text()}`);
    const pieceBytes=Buffer.from(await piece.arrayBuffer());assert.equal(pieceBytes.subarray(0,5).toString(),'%PDF-');
    assert.match(execFileSync('pdftotext',['-layout','-','-'],{input:pieceBytes,encoding:'utf8'}),/FCFA/);
    if(process.env.ACCOUNTING_EXPORT_OUTPUT)await writeFile(`${process.env.ACCOUNTING_EXPORT_OUTPUT}/piece-comptable-http.pdf`,pieceBytes);
  }finally{
    if(server.listening)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    await pool.end();
  }
});
