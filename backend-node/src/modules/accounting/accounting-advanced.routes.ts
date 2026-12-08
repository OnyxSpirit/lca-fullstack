import{Router}from'express';
import{financialWorkbook}from'../reports/financial-workbook.js';
import{asyncHandler}from'../../middleware/error-handler.js';import{requireAgencyPermission as permit}from'../rbac/agency-authorization.js';import{financialCsv,type CsvValue}from'../reports/report.csv.js';import{getBusinessIdentity}from'../settings/setting-resolver.js';import{auxiliaryColumns,balanceColumns,journalSummaryColumns,ledgerColumns,renderAccountingTable}from'./accounting-document.js';
import{documentDate}from'../documents/vehicle-document-specs.js';import*as s from'./accounting-advanced.service.js';
import{previewHistoricalThirdParties,applyHistoricalThirdParty}from'./accounting-third-party-backfill.service.js';
export const accountingAdvancedRouter=Router();
accountingAdvancedRouter.get('/accounting/advanced/ledger',permit('accounting.ledger.view'),asyncHandler(async(r,res)=>res.json(await s.ledger(r))));
accountingAdvancedRouter.get('/accounting/advanced/balance',permit('accounting.balance.view'),asyncHandler(async(r,res)=>res.json(await s.balance(r))));
accountingAdvancedRouter.get('/accounting/advanced/auxiliaries',permit('accounting.balance.view'),asyncHandler(async(r,res)=>res.json(await s.auxiliaries(r))));
accountingAdvancedRouter.get('/accounting/advanced/historical-third-parties',permit('accounting.balance.view'),asyncHandler(async(r,res)=>res.json(await previewHistoricalThirdParties(r))));
accountingAdvancedRouter.post('/accounting/advanced/historical-third-parties/:id/attach',permit('accounting.entry.update'),asyncHandler(async(r,res)=>res.json(await applyHistoricalThirdParty(r,String(r.params.id),r.body?.expectedPartyId))));
accountingAdvancedRouter.get('/accounting/advanced/journals',permit('accounting.journal.advanced.view'),asyncHandler(async(r,res)=>res.json(await s.journalsAdvanced(r))));
accountingAdvancedRouter.post('/accounting/advanced/controls/run',permit('accounting.control.execute'),asyncHandler(async(r,res)=>res.status(201).json(await s.runControls(r))));
accountingAdvancedRouter.get('/accounting/advanced/controls',permit('accounting.control.view'),asyncHandler(async(r,res)=>res.json(await s.controlRuns(r))));
accountingAdvancedRouter.get('/accounting/advanced/controls/:id',permit('accounting.control.view'),asyncHandler(async(r,res)=>res.json(await s.controlDetail(r,String(r.params.id)))));
accountingAdvancedRouter.get('/accounting/advanced/closures',permit('accounting.closure.manage'),asyncHandler(async(_r,res)=>res.json(await s.closures())));
accountingAdvancedRouter.post('/accounting/advanced/periods/:id/prepare',permit('accounting.closure.manage'),asyncHandler(async(r,res)=>res.json(await s.prepareClosure(r,String(r.params.id)))));
accountingAdvancedRouter.post('/accounting/advanced/periods/:id/close',permit('accounting.closure.manage'),asyncHandler(async(r,res)=>res.json(await s.closePeriod(r,String(r.params.id)))));
accountingAdvancedRouter.post('/accounting/advanced/periods/:id/reopen',permit('accounting.closure.manage'),asyncHandler(async(r,res)=>res.json(await s.reopenPeriod(r,String(r.params.id),r.body?.reason))));
accountingAdvancedRouter.post('/accounting/advanced/fiscal-years/:id/prepare-close',permit('accounting.closure.manage'),asyncHandler(async(r,res)=>res.json(await s.prepareYear(r,String(r.params.id)))));
accountingAdvancedRouter.post('/accounting/advanced/carryforward/prepare',permit('accounting.carryforward.manage'),asyncHandler(async(r,res)=>res.json(await s.prepareCarryforward(r,String(r.body?.sourceFiscalYearId),String(r.body?.destinationFiscalYearId)))));
accountingAdvancedRouter.get('/accounting/advanced/statements/templates',permit('accounting.statement.view'),asyncHandler(async(_r,res)=>res.json(await s.statementTemplates())));
accountingAdvancedRouter.get('/accounting/advanced/exchange/profiles',permit('accounting.exchange.view'),asyncHandler(async(_r,res)=>res.json(await s.exchangeProfiles())));
async function completeLedger(r:any){const first=await s.ledger(r,{page:1,pageSize:200}),items=[...first.items];for(let page=2;items.length<first.total;page++){const next=await s.ledger(r,{page,pageSize:200});if(!next.items.length)throw new Error('Export comptable incomplet');items.push(...next.items)}return{...first,items}}
accountingAdvancedRouter.get('/accounting/advanced/export/:report/:format',permit('accounting.advanced.export'),asyncHandler(async(r,res)=>{
 const report=String(r.params.report),format=String(r.params.format);
 if(!['ledger','balance','auxiliaries','journals'].includes(report))return res.status(400).json({message:'Rapport inconnu'});
 if(!['csv','xlsx','pdf'].includes(format))return res.status(400).json({message:'Format invalide'});
 const from=String(r.query.from??'1900-01-01'),to=String(r.query.to??'2999-12-31');
 const period={from,to};
 const date=(value:unknown)=>value==null?'—':documentDate(value).split(' à ')[0];
 let rows:CsvValue[][],pdfRows:any[][],columns:any[],numericColumns:number[],dateColumns:number[]=[],name:string,title:string,totals:CsvValue[]|undefined;
 if(report==='ledger'){
  const data=await completeLedger(r);name='grand-livre-comptable';title='GRAND LIVRE COMPTABLE';columns=ledgerColumns;numericColumns=[8,9,10];dateColumns=[2];
  rows=[['Compte','Date','Pièce','Journal','Référence','Libellé','Agence','Débit','Crédit','Solde'],...data.items.map((x:any)=>[`${x.accountNumber} — ${x.accountLabel}`,date(x.accountingDate),x.entryNumber,x.journalCode,x.reference,x.label,x.agencyName,Number(x.debit),Number(x.credit),Number(x.runningBalance)])];
  pdfRows=data.items.map((x:any)=>[date(x.accountingDate),x.entryNumber,x.journalCode,x.accountNumber,x.label||x.entryLabel,Number(x.debit),Number(x.credit),Number(x.runningBalance)]);
  totals=['','','','','TOTAUX',Number(data.totals?.debit??0),Number(data.totals?.credit??0),''];
 }else if(report==='balance'){
  const data=await s.balance(r);name='balance-generale';title='BALANCE GÉNÉRALE';columns=balanceColumns;numericColumns=[3,4,5,6];
  rows=[['Compte','Intitulé','Ouverture','Débit période','Crédit période','Solde'],...data.items.map((x:any)=>[x.accountNumber,x.accountLabel,Number(x.opening),Number(x.movementDebit),Number(x.movementCredit),Number(x.closing)])];
  pdfRows=rows.slice(1);totals=['','TOTAUX',...[2,3,4,5].map(i=>pdfRows.reduce((sum,row)=>sum+Number(row[i]),0))];
 }else if(report==='auxiliaries'){
  const data=await s.auxiliaries(r);name='balance-auxiliaire';title='BALANCE AUXILIAIRE';columns=auxiliaryColumns;numericColumns=[3,4,5,6];
  rows=[['Tiers','Compte','Ouverture','Débit période','Crédit période','Solde'],...data.items.map((x:any)=>[x.thirdPartyName??`Tiers n° ${x.thirdPartyId}`,x.accountNumber,Number(x.opening),Number(x.movementDebit),Number(x.movementCredit),Number(x.closing)])];
  pdfRows=rows.slice(1);totals=['','TOTAUX',...[2,3,4,5].map(i=>pdfRows.reduce((sum,row)=>sum+Number(row[i]),0))];
 }else{
  const data=await s.journalsAdvanced(r);name='synthese-journaux-comptables';title='SYNTHÈSE DES JOURNAUX COMPTABLES';columns=journalSummaryColumns;numericColumns=[2,5,6];dateColumns=[3,4];
  rows=[['Journal','Pièces','Première date','Dernière date','Débit','Crédit','Séquence'],...data.map((x:any)=>[`${x.code} — ${x.name}`,Number(x.entryCount),date(x.firstDate),date(x.lastDate),Number(x.debit),Number(x.credit),x.sequenceStatus==='CONTINUOUS'?'Continue':'À vérifier'])];
  pdfRows=rows.slice(1);totals=['TOTAUX',pdfRows.reduce((sum,row)=>sum+Number(row[1]),0),'','',pdfRows.reduce((sum,row)=>sum+Number(row[4]),0),pdfRows.reduce((sum,row)=>sum+Number(row[5]),0),''];
 }
 if(format==='csv'){
  res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename="${name}.csv"`);
  return res.end(financialCsv(rows));
 }
 if(format==='xlsx'){
  const excelRows=rows.map((row,index)=>index===0?row:row.map((value,column)=>dateColumns.includes(column+1)&&typeof value==='string'&&/^\d{2}\/\d{2}\/\d{4}$/.test(value)?new Date(`${value.slice(6,10)}-${value.slice(3,5)}-${value.slice(0,2)}T12:00:00Z`):value));
  const{book}=financialWorkbook({sheetName:report==='ledger'?'Grand livre':report==='balance'?'Balance générale':report==='auxiliaries'?'Balance auxiliaire':'Journaux comptables',rows:excelRows,numericColumns:report==='ledger'?[8,9,10]:numericColumns,dateColumns,currencyColumns:report==='ledger'?[8,9,10]:report==='journals'?[5,6]:[3,4,5,6]});
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="${name}.xlsx"`);await book.xlsx.write(res);return res.end();
 }
 const agencyId=String(r.agencyRbac?.activeAgencyId??r.user?.agencyId??''),identity=await getBusinessIdentity(agencyId);
 const pdf=await renderAccountingTable({identity,title,reference:`${pdfRows.length} ligne(s)`,period,columns,rows:pdfRows,totals});
 res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="${name}.pdf"`);return res.end(pdf);
}));
