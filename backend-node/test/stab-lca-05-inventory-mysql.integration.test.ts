import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import test,{after} from 'node:test';
import supertest from 'supertest';
import ExcelJS from 'exceljs';
import type{ResultSetHeader,RowDataPacket}from'mysql2/promise';
import{createApp}from'../src/app.js';
import{pool,query}from'../src/config/database.js';
import{createMysqlActor}from'./helpers/mysql-auth-session-fixture.js';

const enabled=process.env.STAB_LCA05_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('STAB-LCA-05 : stock nul, multi-emplacements et exports sélectifs intégraux',{skip:!enabled,timeout:120000},async()=>{
 assert.equal(process.env.DB_NAME,'lca_stab05');
 const tag=randomUUID().slice(0,8).toUpperCase(),api=supertest(createApp());
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const concession=await add('INSERT INTO concessions(code,name) VALUES(?,?)',[`ST5${tag}`,'Concession fictive STAB05']);
 const agency=await add('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`A${tag}`,'Agence fictive STAB05']);
 const other=await add('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`B${tag}`,'Autre agence fictive']);
 const category=await add('INSERT INTO part_categories(code,name) VALUES(?,?)',[`ST5${tag}`,`Catégorie fictive ${tag}`]);
 const first=await add("INSERT INTO locations(agency_id,name,type) VALUES(?,'Magasin A','warehouse')",[agency]);
 const second=await add("INSERT INTO locations(agency_id,name,type) VALUES(?,'Magasin B','warehouse')",[agency]);
 const stocked=await add('INSERT INTO parts(category_id,reference,name) VALUES(?,?,?)',[category,`ST5${tag}A`,'Pièce avec stock']);
 const empty=await add('INSERT INTO parts(category_id,reference,name) VALUES(?,?,?)',[category,`ST5${tag}B`,'Pièce sans mouvement']);
 await add('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock,reserved_stock) VALUES(?,?,?,?,?)',[stocked,agency,first,5,1]);
 await add('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock,reserved_stock) VALUES(?,?,?,?,?)',[stocked,agency,second,7,2]);
 const actor=await createMysqlActor({label:'Inventaire fictif STAB05',agencyId:agency,permissions:[{code:'parts.inventory.view',scope:'AGENCY'},{code:'parts.stock.view',scope:'AGENCY'}]});
 const outsider=await createMysqlActor({label:'Agence étrangère fictive STAB05',agencyId:other,permissions:[{code:'parts.inventory.view',scope:'AGENCY'}]});
 const auth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${actor.accessToken}`);
 await add("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,stock_before,stock_after,reference_type,performed_by) VALUES(?,?,?,'purchase',5,0,5,'purchase_order',?)",[stocked,agency,first,actor.userId]);
 const scope={agencyId:agency,categoryId:category,reference:`ST5${tag}`};
 for(const filter of [{categoryId:category},{reference:`ST5${tag}`},{from:'2000-01-01'},{to:'2099-12-31'},{type:'purchase'},{categoryId:category,reference:`ST5${tag}`,from:'2000-01-01',to:'2099-12-31',type:'purchase'}]){const response=await auth(api.get('/api/parts-inventory').query({agencyId:agency,...filter}));assert.equal(response.status,200,response.text);assert.equal(response.body.total,1,JSON.stringify(filter))}
 const reset=await auth(api.get('/api/parts-inventory').query({agencyId:agency}));assert.equal(reset.status,200);assert.ok(reset.body.total>=1);
 const stocks=await auth(api.get('/api/parts-inventory/stocks').query(scope));assert.equal(stocks.status,200,stocks.text);
 assert.equal(stocks.body.length,3);assert.equal(stocks.body.filter((row:any)=>row.part_id===stocked).reduce((sum:number,row:any)=>sum+Number(row.current_stock),0),12);
 assert.equal(Number(stocks.body.find((row:any)=>row.part_id===empty)?.current_stock),0);
 for(const filter of [{categoryId:category},{reference:`ST5${tag}`},{categoryId:category,reference:`ST5${tag}`}]){const response=await auth(api.get('/api/parts-inventory/stocks').query({agencyId:agency,...filter}));assert.equal(response.status,200,response.text);assert.equal(response.body.length,3)}
 const future=await auth(api.get('/api/parts-inventory').query({...scope,from:'2099-01-01',type:'sale'}));assert.equal(future.status,200,future.text);assert.equal(future.body.total,0);assert.equal(future.body.totals.current_stock,12);
 for(let index=0;index<25;index++)await add("INSERT INTO part_movements(part_id,agency_id,location_id,movement_type,quantity,stock_before,stock_after,reference_type,performed_by) VALUES(?,?,?,'reservation',1,5,5,'repair_order',?)",[stocked,agency,first,actor.userId]);
 const firstPage=await auth(api.get('/api/parts-inventory').query({...scope,page:1,pageSize:10}));assert.equal(firstPage.status,200);assert.equal(firstPage.body.items.length,10);assert.equal(firstPage.body.total,26);
 const count=Number((await query<RowDataPacket[]>('SELECT COUNT(*) amount FROM part_movements WHERE agency_id=?',[agency]))[0]!.amount);
 const csv=await auth(api.get('/api/parts-inventory/export-filtered/csv').query({...scope,scope:'full'}));assert.equal(csv.status,200,csv.text);assert.match(csv.text,/Stock actuel[\s\S]*Historique des mouvements/);assert.match(csv.text,/Pièce sans mouvement/);assert.equal((csv.text.match(/MVT-PR-/g)??[]).length,26,'l’export doit dépasser la pagination affichée');
 const stockCsv=await auth(api.get('/api/parts-inventory/export-filtered/csv').query({...scope,scope:'stock'}));assert.equal(stockCsv.status,200);assert.doesNotMatch(stockCsv.text,/Historique des mouvements/);
 const historyCsv=await auth(api.get('/api/parts-inventory/export-filtered/csv').query({...scope,scope:'history'}));assert.equal(historyCsv.status,200);assert.doesNotMatch(historyCsv.text,/Stock actuel/);
 const binary=(response:NodeJS.ReadableStream,done:(error:Error|null,data?:Buffer)=>void)=>{const chunks:Buffer[]=[];response.on('data',(chunk:Buffer)=>chunks.push(chunk));response.on('end',()=>done(null,Buffer.concat(chunks)));response.on('error',(error:Error)=>done(error))};
 const xlsx=await auth(api.get('/api/parts-inventory/export-filtered/xlsx').query({...scope,scope:'full'}).buffer(true).parse(binary));assert.equal(xlsx.status,200,xlsx.text);const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(xlsx.body);assert.deepEqual(workbook.worksheets.map(sheet=>sheet.name),['Stock actuel','Historique des mouvements']);assert.equal(workbook.worksheets[0]!.getCell('E2').type,ExcelJS.ValueType.Number);
 const pdf=await auth(api.get('/api/parts-inventory/export-filtered/pdf').query({...scope,scope:'full'}));assert.equal(pdf.status,200,pdf.text);assert.match(pdf.headers['content-type'],/pdf/);const extraction=spawnSync('pdftotext',['-','-'],{input:pdf.body,encoding:'utf8'});assert.equal(extraction.status,0,extraction.stderr);assert.ok(extraction.stdout.indexOf('STOCK ACTUEL')<extraction.stdout.indexOf('HISTORIQUE DES MOUVEMENTS'));assert.doesNotMatch(extraction.stdout,/VALIDATION OFFICIELLE/i);
 const stockPdf=await auth(api.get('/api/parts-inventory/export-filtered/pdf').query({...scope,scope:'stock',from:'2099-01-01',type:'sale'}));assert.equal(stockPdf.status,200,stockPdf.text);const stockText=spawnSync('pdftotext',['-','-'],{input:stockPdf.body,encoding:'utf8'});assert.equal(stockText.status,0);assert.match(stockText.stdout,/STOCK ACTUEL/);assert.doesNotMatch(stockText.stdout,/MOUVEMENTS TROUVÉS|HISTORIQUE DES MOUVEMENTS|DU\s+2099/i);
 assert.equal(Number((await query<RowDataPacket[]>('SELECT COUNT(*) amount FROM part_movements WHERE agency_id=?',[agency]))[0]!.amount),count);
 const forbidden=await api.get('/api/parts-inventory/stocks').query({agencyId:agency,reference:`ST5${tag}`}).set('Authorization',`Bearer ${outsider.accessToken}`);assert.equal(forbidden.status,403);
});
