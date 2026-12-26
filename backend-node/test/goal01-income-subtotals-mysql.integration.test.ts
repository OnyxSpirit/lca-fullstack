import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import ExcelJS from 'exceljs';
import httpRequest from 'supertest';
import type {Request} from 'express';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {pool} from '../src/config/database.js';
import {prepareStatement} from '../src/modules/accounting/accounting-statement.service.js';
import {grantCommonAccountingTestPermissions} from './helpers/common-accounting-grant-fixture.js';
import {issueMysqlAccessToken} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.GOAL01_INCOME_SUBTOTALS_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('GOAL-01 : soldes intermédiaires SYSCOHADA configurés et comparatif N/N-1',{skip:!enabled},async()=>{
 const stamp=randomUUID().replaceAll('-','').slice(0,10).toUpperCase(),insert=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const concession=await insert('INSERT INTO concessions(name,code) VALUES(?,?)',[`SIG ${stamp}`,`GI${stamp}`]);
 const agency=await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession,`Agence ${stamp}`,`GIA${stamp}`]);
 const user=await insert('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agency,'Test','SIG',`sig-${stamp}@example.invalid`,'integration-only']);
 const fiscal=async(code:string,start:string,end:string)=>{const year=await insert("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`${code}${stamp}`,`Exercice ${code}`,start,end,user]);const period=await insert("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[year,`Période ${code}`,start,end]);return{year,period}};
 const previous=await fiscal('GP','2015-01-01','2015-12-31'),current=await fiscal('GC','2016-01-01','2016-12-31');
 const journal=await insert("INSERT INTO accounting_journals(code,name,journal_type,created_by) VALUES(?,?,'MISCELLANEOUS',?)",[`GI${stamp}`.slice(0,12),`Journal ${stamp}`,user]);
 const [[reference]]=await pool.query<RowDataPacket[]>('SELECT id FROM accounting_reference_versions ORDER BY id LIMIT 1');
 const account=async(number:string,klass:number,kind:string)=>insert('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,created_by) VALUES(?,?,?,?,?,?)',[reference.id,`${number}${stamp}`,`Compte ${number}`,klass,kind,user]);
 const cash=await account('51',5,'BALANCE_SHEET'),inventory=await account('31',3,'BALANCE_SHEET'),sales=await account('701',7,'MANAGEMENT'),purchases=await account('601',6,'MANAGEMENT'),stockChange=await account('6031',6,'MANAGEMENT');
 const post=async(scope:{year:string;period:string},number:number,lines:{accountId:string;debit:number;credit:number}[])=>{const entry=await insert("INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,entry_number,draft_reference,label,accounting_date,status,created_by,posted_by) VALUES(?,?,?,?,?,?,?,'2015-06-15','POSTED',?,?)",[journal,scope.year,scope.period,agency,`GI-${stamp}-${scope.year}-${number}`,`GI-${stamp}-${scope.year}-${number}`,'Opération fictive',user,user]);for(const[index,line]of lines.entries())await pool.execute('INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit) VALUES(?,?,?,?,?,?,?)',[entry,index+1,line.accountId,agency,`Ligne ${index+1}`,line.debit,line.credit])};
 await post(previous,1,[{accountId:cash,debit:80,credit:0},{accountId:sales,debit:0,credit:80}]);await post(previous,2,[{accountId:purchases,debit:40,credit:0},{accountId:cash,debit:0,credit:40}]);
 await post(current,1,[{accountId:cash,debit:100,credit:0},{accountId:sales,debit:0,credit:100}]);await post(current,2,[{accountId:purchases,debit:60,credit:0},{accountId:cash,debit:0,credit:60}]);await post(current,3,[{accountId:inventory,debit:5,credit:0},{accountId:stockChange,debit:0,credit:5}]);
 const template=await insert("INSERT INTO accounting_statement_templates(code,name,statement_type,reference_source,validation_status,created_by,validated_by) VALUES(?,?,'INCOME_STATEMENT',?,'VALIDATED',?,?)",[`GI${stamp}`,`Résultat ${stamp}`,'Guide d’application SYSCOHADA, titre IX',user,user]);
 const codes='TA TB TC TD TE TF TG TH TI TJ TK TL TM TN TO RA RB RC RD RE RF RG RH RI RJ RK RL RM RN RO RP RQ RS'.split(' ');
 for(const[index,code]of codes.entries()){const prefix=code==='TA'?`701${stamp}`:code==='RA'?`601${stamp}`:code==='RB'?`6031${stamp}`:`99${String(index).padStart(3,'0')}`;await pool.execute('INSERT INTO accounting_statement_mappings(template_id,line_code,line_label,account_prefix,balance_side,display_order,note_reference) VALUES(?,?,?,?,?,?,?)',[template,code,`Poste fictif ${code}`,prefix,'NET',index+1,code==='TA'?'N-21':null])}
 const permissions=new Map([['accounting.statement.view','AGENCY']]);await grantCommonAccountingTestPermissions(user,['accounting.statement.view']);
 const request={user:{sub:user},agencyRbac:{activeAgencyId:agency,isSuperAdmin:false,permissions},rbac:{permissions},query:{},ip:'127.0.0.1',get:()=>undefined}as unknown as Request;
 const statement=await prepareStatement(request,template,current.year,previous.year),byCode=new Map(statement.lines.map(line=>[line.code,line]));
 assert.equal(statement.lines.length,42);assert.deepEqual(statement.lines.slice(0,5).map(line=>line.code),['TA','RA','RB','XA','TB']);assert.deepEqual([byCode.get('TB')?.amount,byCode.get('TB')?.comparativeAmount],[0,0]);
 assert.deepEqual(['TA','RA','RB','XA','XB','XC','XD','XE','XF','XG','XH','XI'].map(code=>[code,byCode.get(code)?.amount,byCode.get(code)?.comparativeAmount]),[['TA',100,80],['RA',-60,-40],['RB',5,0],['XA',45,40],['XB',100,80],['XC',45,40],['XD',45,40],['XE',45,40],['XF',0,0],['XG',45,40],['XH',0,0],['XI',45,40]]);
 assert.deepEqual(statement.incomeSummary,{netResult:45,postedResult:null,reconciled:null});assert.equal(statement.incomePresentation,'SYSCOHADA');assert.equal(byCode.get('TA')?.noteReference,'N-21');
 assert.equal(byCode.get('RA')?.noteReference,'22');assert.equal(byCode.get('TE')?.noteReference,'6');
 const session=await issueMysqlAccessToken({userId:user,email:`sig-${stamp}@example.invalid`,agencyId:agency});
 const api=httpRequest(createApp()),authorization=(call:httpRequest.Test)=>call.set('Authorization',`Bearer ${session.accessToken}`),binary=(call:httpRequest.Test)=>call.buffer(true).parse((response:any,callback:any)=>{const chunks:Buffer[]=[];response.on('data',(chunk:Buffer)=>chunks.push(chunk));response.on('end',()=>callback(null,Buffer.concat(chunks)));response.on('error',callback)});
 const csv=await authorization(api.get(`/api/accounting/advanced/statements/runs/${statement.runId}/export/csv`));assert.equal(csv.status,200,csv.text);assert.match(csv.text,/"XI";"Résultat net de l’exercice";"";"45";"40"/);assert.match(csv.text,/"TA";"Ventes de marchandises";"N-21";"100";"80"/);
 const excel=await authorization(binary(api.get(`/api/accounting/advanced/statements/runs/${statement.runId}/export/xlsx`)));assert.equal(excel.status,200,excel.text);const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(excel.body);const worksheet=workbook.getWorksheet('État préparatoire');assert.ok(worksheet);assert.ok(worksheet.getRows(1,worksheet.rowCount)?.some(row=>row.getCell('A').value==='XI'&&row.getCell('D').value===45&&row.getCell('E').value===40));
 const pdf=await authorization(binary(api.get(`/api/accounting/advanced/statements/runs/${statement.runId}/export/pdf`)));assert.equal(pdf.status,200,pdf.text);const pdfText=execFileSync('pdftotext',['-layout','-','-'],{input:pdf.body,encoding:'utf8'});assert.match(pdfText,/Compte de résultat/i);assert.match(pdfText,/Résultat net de l’exercice/);assert.match(pdfText,/N-21/);assert.match(execFileSync('pdfinfo',['-'],{input:pdf.body,encoding:'utf8'}),/Pages:\s+1\b/);
 await pool.execute("UPDATE accounting_statement_mappings SET note_reference='99' WHERE template_id=? AND line_code='TA'",[template]);await assert.rejects(()=>prepareStatement(request,template,current.year,previous.year),/renvoi de note incompatible/);
});
