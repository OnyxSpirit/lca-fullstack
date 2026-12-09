import test from 'node:test';
import assert from 'node:assert/strict';
import type {Request} from 'express';
import {pool} from '../src/config/database.ts';
import {saveScheme,toggleScheme,schemeDetail,schemeHistory,processEvent,historicalPreview} from '../src/modules/accounting/accounting-integration.service.ts';
import {closeTransitMapping,saveTransitMapping,transitMappings} from '../src/modules/accounting/accounting-operational-mapping.service.ts';

test('les schémas rejettent doublons et chevauchements et conservent leur historique',{skip:process.env.RUN_ACCOUNTING_RECETTE_MYSQL!=='1'},async()=>{
 const stamp=Date.now().toString(36).toUpperCase(),c=await pool.getConnection();
 let agencyId='',userId='',journalId='',debitId='',creditId='';
 try{
  await c.beginTransaction();
  const[co]:any=await c.execute('INSERT INTO concessions(name,code) VALUES(?,?)',[`Concession ${stamp}`,`C${stamp}`]);
  const[ag]:any=await c.execute('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[co.insertId,`Agence ${stamp}`,`A${stamp}`]);agencyId=String(ag.insertId);
  const[u]:any=await c.execute('INSERT INTO users(agency_id,first_name,last_name,email,password_hash) VALUES(?,?,?,?,?)',[agencyId,'Test','Schémas',`scheme-${stamp}@example.invalid`,'integration-only']);userId=String(u.insertId);
  const[j]:any=await c.execute("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`J${stamp}`.slice(0,12),`Journal ${stamp}`,userId]);journalId=String(j.insertId);
  const[d]:any=await c.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'4','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`41${stamp}`.slice(0,20),`Client ${stamp}`,userId]);debitId=String(d.insertId);
  const[k]:any=await c.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'7','MANAGEMENT',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`70${stamp}`.slice(0,20),`Produit ${stamp}`,userId]);creditId=String(k.insertId);
  await c.commit();
 }catch(error){await c.rollback();throw error}finally{c.release()}
 const request={user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions:new Map([['accounting.mapping.manage','AGENCY']])},ip:'127.0.0.1',get:()=>undefined,query:{}} as unknown as Request;
 const body=(code:string,name:string,from:string,to?:string)=>({code,domainCode:'VENTES',eventType:'INVOICE_ISSUED',name,journalId,effectiveFrom:from,effectiveTo:to,lines:[{side:'DEBIT',amountComponent:'TOTAL',accountSource:'FIXED',accountId:debitId,label:'Client'},{side:'CREDIT',amountComponent:'TOTAL',accountSource:'FIXED',accountId:creditId,label:'Vente'}]});
 const first=await saveScheme(request,body(`A${stamp}`,`Schéma ${stamp}`,'2099-01-01','2099-06-30'));
 await assert.rejects(()=>saveScheme(request,body(`A${stamp}`,`Autre ${stamp}`,'2099-07-01')),/code de schéma existe déjà/i);
 await assert.rejects(()=>saveScheme(request,body(`B${stamp}`,`Schéma ${stamp}`,'2099-07-01')),/intitulé/i);
 const overlapping=await saveScheme(request,body(`C${stamp}`,`Chevauchement ${stamp}`,'2099-06-30'));
 const second=await saveScheme(request,body(`D${stamp}`,`Suite ${stamp}`,'2099-07-01'));
 assert.equal((await schemeDetail(request,first.id)).lines.length,2);
 await assert.rejects(()=>toggleScheme(request,first.id,true,'2026-01-01'),/prospective/i);
 await toggleScheme(request,first.id,true,'2099-01-01');
 await assert.rejects(()=>toggleScheme(request,overlapping.id,true,'2099-06-30'),/Chevauchement/i);
 await toggleScheme(request,first.id,false);
 await toggleScheme(request,first.id,true,'2099-01-01');
 const history=await schemeHistory(request,first.id);
 assert.deepEqual(history.map(x=>x.action).slice(0,4),['ACTIVATE','DEACTIVATE','ACTIVATE','CREATE']);
 const[rows]:any=await pool.execute('SELECT code,status FROM accounting_schemes WHERE id IN (?,?) ORDER BY id',[first.id,second.id]);
 assert.equal(rows.length,2);assert.equal(rows[0].status,'ACTIVE');
 const[transitAccount]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'5','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`58${stamp}`.slice(0,20),`Transit ${stamp}`,userId]);
 const[cashAccount]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'5','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`57${stamp}`.slice(0,20),`Caisse ${stamp}`,userId]);
 const[partsTransitAccount]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'5','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`56${stamp}`.slice(0,20),`Transit Magasin ${stamp}`,userId]);
 const[partsCashAccount]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'5','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`55${stamp}`.slice(0,20),`Caisse Magasin ${stamp}`,userId]);
 const mapping=await saveTransitMapping(request,{domain:'SAV',accountingAccountId:String(transitAccount.insertId),effectiveFrom:'2099-01-01'});
 assert.ok(mapping.id);
 const denied={...request,agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions:new Map([['accounting.mapping.manage','OWN']])}} as unknown as Request;
 await assert.rejects(()=>saveTransitMapping(denied,{domain:'PARTS',accountingAccountId:String(transitAccount.insertId),effectiveFrom:'2099-01-01'}),/Permission comptable de l’agence requise/);
 const[foreignAgency]:any=await pool.execute('INSERT INTO agencies(concession_id,name,code) SELECT concession_id,?,? FROM agencies WHERE id=?',[`Agence étrangère ${stamp}`,`B${stamp}`,agencyId]);
 const foreign={...request,agencyRbac:{activeAgencyId:String(foreignAgency.insertId),isSuperAdmin:false,permissions:new Map([['accounting.mapping.manage','AGENCY'],['accounting.mapping.view','AGENCY']])}} as unknown as Request;
 assert.equal((await transitMappings(foreign)).some((item:any)=>String(item.id)===mapping.id),false);
 await assert.rejects(()=>closeTransitMapping(foreign,mapping.id,{effectiveTo:'2099-12-31'}),/introuvable dans cette agence/);
 await assert.rejects(()=>saveTransitMapping(request,{domain:'SAV',accountingAccountId:String(transitAccount.insertId),effectiveFrom:'2099-02-01'}),/déjà/);
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Brazzaville'}),tomorrow=new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Africa/Brazzaville'});
 const partsMapping=await saveTransitMapping(request,{domain:'PARTS',accountingAccountId:String(transitAccount.insertId),effectiveFrom:today});
 await closeTransitMapping(request,partsMapping.id,{effectiveTo:today});
 assert.ok((await saveTransitMapping(request,{domain:'PARTS',accountingAccountId:String(partsTransitAccount.insertId),effectiveFrom:tomorrow})).id);
 const operational=await saveScheme(request,{...body(`E${stamp}`,`Départ SAV ${stamp}`,'2099-01-01'),eventType:'OPERATIONAL_TRANSFER_DEPARTED',conditionDomain:'SAV',lines:[{side:'DEBIT',amountComponent:'AMOUNT',accountSource:'OPERATIONAL_TRANSIT',label:'Transit SAV'},{side:'CREDIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(cashAccount.insertId),label:'Caisse SAV'}]});
 assert.equal((await pool.execute<any>('SELECT status FROM accounting_schemes WHERE id=?',[operational.id]))[0][0].status,'DRAFT');
 await toggleScheme(request,operational.id,true,'2099-01-01');
 const partsScheme=await saveScheme(request,{...body(`P${stamp}`,`Départ Magasin ${stamp}`,'2099-01-01'),eventType:'OPERATIONAL_TRANSFER_DEPARTED',conditionDomain:'PARTS',lines:[{side:'DEBIT',amountComponent:'AMOUNT',accountSource:'OPERATIONAL_TRANSIT',label:'Transit Magasin'},{side:'CREDIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(partsCashAccount.insertId),label:'Caisse Magasin'}]});
 await toggleScheme(request,partsScheme.id,true,'2099-01-01');
 const[year]:any=await pool.execute("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,'2099-01-01','2099-12-31','OPEN',?)",[`Y${stamp}`,`Exercice ${stamp}`,userId]);
 await pool.execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,'2099-01-01','2099-12-31','OPEN')",[year.insertId,`Période ${stamp}`]);
 const[event]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('OPERATIONAL_TRANSFER',?,'OPERATIONAL_TRANSFER_DEPARTED',?,?,?,'XAF',?,?,?,?)",[stamp,`QUAL-SAV-${stamp}`,agencyId,'2099-02-01',`QUAL-SAV-${stamp}`,'Départ fictif',JSON.stringify({amount:'1000.00',domain:'SAV'}),userId]);
 assert.equal((await processEvent(String(event.insertId),userId)).status,'REGULARIZE');
 await pool.execute('UPDATE accounting_schemes SET activation_date=? WHERE id=?',[today,operational.id]);
 const posted=await processEvent(String(event.insertId),userId);assert.equal(posted.status,'POSTED',JSON.stringify(posted));
 const[posting]:any=await pool.execute('SELECT account_id,debit,credit FROM accounting_entry_lines WHERE entry_id=? ORDER BY line_order',[posted.entryId]);
 assert.equal(String(posting[0].account_id),String(transitAccount.insertId));assert.equal(String(posting[1].account_id),String(cashAccount.insertId));assert.equal(Number(posting[0].debit),1000);assert.equal(Number(posting[1].credit),1000);
 assert.equal((await processEvent(String(event.insertId),userId)).duplicate,true);
 const[raceEvent]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('OPERATIONAL_TRANSFER',?,'OPERATIONAL_TRANSFER_DEPARTED',?,?,?,'XAF',?,?,?,?)",[`RACE-${stamp}`,`RACE-SAV-${stamp}`,agencyId,'2099-02-01',`RACE-SAV-${stamp}`,'Départ concurrent fictif',JSON.stringify({amount:'1000.00',domain:'SAV'}),userId]);
 const races=await Promise.all([processEvent(String(raceEvent.insertId),userId),processEvent(String(raceEvent.insertId),userId)]);assert.ok(races.every(result=>result.status==='POSTED'));assert.equal(races.filter(result=>result.duplicate).length,1);
 const[raceEntries]:any=await pool.execute('SELECT COUNT(*) total FROM accounting_entries WHERE source_key=?',[`RACE-SAV-${stamp}`]);assert.equal(Number(raceEntries[0].total),1);
 await pool.execute('UPDATE accounting_schemes SET activation_date=? WHERE id=?',[today,partsScheme.id]);
 const[partsEvent]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('OPERATIONAL_TRANSFER',?,'OPERATIONAL_TRANSFER_DEPARTED',?,?,?,'XAF',?,?,?,?)",[`PARTS-${stamp}`,`QUAL-PARTS-${stamp}`,agencyId,'2099-02-01',`QUAL-PARTS-${stamp}`,'Départ magasin fictif',JSON.stringify({amount:'1000.00',domain:'PARTS'}),userId]);
 const partsPosted=await processEvent(String(partsEvent.insertId),userId);assert.equal(partsPosted.status,'POSTED',JSON.stringify(partsPosted));
 const[partsLines]:any=await pool.execute('SELECT account_id FROM accounting_entry_lines WHERE entry_id=? ORDER BY line_order',[partsPosted.entryId]);
 assert.equal(String(partsLines[0].account_id),String(partsTransitAccount.insertId));assert.equal(String(partsLines[1].account_id),String(partsCashAccount.insertId));
 const[centralAccount]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'5','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`54${stamp}`.slice(0,20),`Centre ${stamp}`,userId]);
 const recoveryCases=[
  {eventType:'OPERATIONAL_RECOVERY_OUT',code:`O${stamp}`,name:`Retour sortant ${stamp}`,debit:{side:'DEBIT',amountComponent:'AMOUNT',accountSource:'OPERATIONAL_TRANSIT',label:'Transit SAV'},credit:{side:'CREDIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(centralAccount.insertId),label:'Centre'},accounts:[transitAccount.insertId,centralAccount.insertId]},
  {eventType:'OPERATIONAL_RECOVERY_IN',code:`I${stamp}`,name:`Retour entrant ${stamp}`,debit:{side:'DEBIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(cashAccount.insertId),label:'Caisse SAV'},credit:{side:'CREDIT',amountComponent:'AMOUNT',accountSource:'OPERATIONAL_TRANSIT',label:'Transit SAV'},accounts:[cashAccount.insertId,transitAccount.insertId]},
 ];
 for(const item of recoveryCases){
  const scheme=await saveScheme(request,{...body(item.code,item.name,'2099-01-01'),eventType:item.eventType,conditionDomain:'SAV',lines:[item.debit,item.credit]});
  await toggleScheme(request,scheme.id,true,'2099-01-01');
  await pool.execute('UPDATE accounting_schemes SET activation_date=? WHERE id=?',[today,scheme.id]);
  const[recoveryEvent]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES(?,?,?,?,?,?,'XAF',?,?,?,?)",['OPERATIONAL_RECOVERY',`REC-${item.eventType}-${stamp}`,item.eventType,`REC-${item.eventType}-${stamp}`,agencyId,'2099-03-01',`REC-${item.eventType}-${stamp}`,'Retour fictif',JSON.stringify({amount:'1000.00',domain:'SAV'}),userId]);
  const result=await processEvent(String(recoveryEvent.insertId),userId);assert.equal(result.status,'POSTED',JSON.stringify(result));
  const[lines]:any=await pool.execute('SELECT account_id,debit,credit FROM accounting_entry_lines WHERE entry_id=? ORDER BY line_order',[result.entryId]);
  assert.deepEqual(lines.map((line:any)=>String(line.account_id)),item.accounts.map(String));
  assert.equal(Number(lines[0].debit),1000);assert.equal(Number(lines[1].credit),1000);
 }
 const preview=await historicalPreview({...request,query:{from:'2099-02-01',to:'2099-02-01',eventType:'OPERATIONAL_TRANSFER_DEPARTED'}} as Request);assert.equal(Number(preview.summary[0]?.withEntry),3);assert.equal(preview.readOnly,true);
 const[customer]:any=await pool.execute('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',[`MIX-${stamp}`,agencyId,'Client','Mixte',userId]);
 const[vehicle]:any=await pool.execute('INSERT INTO vehicles(agency_id,vin,identity_brand,identity_model,created_by) VALUES(?,?,?,?,?)',[agencyId,`VIN${stamp}`,'Marque fictive','Modèle fictif',userId]);
 const[repair]:any=await pool.execute('INSERT INTO repair_orders(order_number,customer_id,vehicle_id,agency_id,created_by) VALUES(?,?,?,?,?)',[`RO-${stamp}`,customer.insertId,vehicle.insertId,agencyId,userId]);
 const[labor]:any=await pool.execute("INSERT INTO repair_order_items(repair_order_id,item_type,description,quantity,unit_price,line_total) VALUES(?,'labor','Main-d’œuvre fictive',1,50000,50000)",[repair.insertId]);
 const[part]:any=await pool.execute('INSERT INTO parts(reference,name) VALUES(?,?)',[`P-${stamp}`,'Pièce fictive']);
 const[partRevenue]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'7','MANAGEMENT',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`71${stamp}`.slice(0,20),`Produit pièces ${stamp}`,userId]);
 const[laborRevenue]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'7','MANAGEMENT',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`72${stamp}`.slice(0,20),`Produit main-d’œuvre ${stamp}`,userId]);
 const[diagnosticRevenue]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'7','MANAGEMENT',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`73${stamp}`.slice(0,20),`Produit diagnostic ${stamp}`,userId]);
 const[taxAccount]:any=await pool.execute("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'4','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`44${stamp}`.slice(0,20),`Taxe ${stamp}`,userId]);
 const mixed=await saveScheme(request,{...body(`M${stamp}`,`Facture mixte ${stamp}`,'2099-07-01'),conditionInvoiceType:'workshop',lines:[
  {side:'DEBIT',amountComponent:'TOTAL',accountSource:'FIXED',accountId:debitId,label:'Client'},
  {side:'CREDIT',amountComponent:'PART_HT',accountSource:'FIXED',accountId:String(partRevenue.insertId),label:'Pièces'},
  {side:'CREDIT',amountComponent:'LABOR_HT',accountSource:'FIXED',accountId:String(laborRevenue.insertId),label:'Main-d’œuvre'},
  {side:'CREDIT',amountComponent:'DIAGNOSTIC_HT',accountSource:'FIXED',accountId:String(diagnosticRevenue.insertId),label:'Diagnostic'},
  {side:'CREDIT',amountComponent:'TAX',accountSource:'FIXED',accountId:String(taxAccount.insertId),label:'TVA'},
 ]});
 await toggleScheme(request,mixed.id,true,'2099-07-01');
 await pool.execute('UPDATE accounting_schemes SET activation_date=? WHERE id=?',[today,mixed.id]);
 const vehicleScheme=await saveScheme(request,{...body(`V${stamp}`,`Facture véhicule ${stamp}`,'2099-07-01'),conditionInvoiceType:'vehicle'});
 await toggleScheme(request,vehicleScheme.id,true,'2099-07-01');
 await pool.execute('UPDATE accounting_schemes SET activation_date=? WHERE id=?',[today,vehicleScheme.id]);
 const[vehicleInvoice]:any=await pool.execute("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,created_by) VALUES(?,?,?,'vehicle','issued','2099-08-01',500,0,0,500,500,'XAF',?)",[`VEH-${stamp}`,customer.insertId,agencyId,userId]);
 await pool.execute('INSERT INTO invoice_items(invoice_id,vehicle_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,?,?,1,500,0,0,0,500)',[vehicleInvoice.insertId,vehicle.insertId,'Véhicule fictif']);
 const[vehicleEvent]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('INVOICE',?,'INVOICE_ISSUED',?,?,'2099-08-01','XAF',?,?,?,?)",[vehicleInvoice.insertId,`VEH-EVENT-${stamp}`,agencyId,`VEH-${stamp}`,'Facture véhicule fictive',JSON.stringify({total:500}),userId]);
 const vehiclePosted=await processEvent(String(vehicleEvent.insertId),userId);assert.equal(vehiclePosted.status,'POSTED',JSON.stringify(vehiclePosted));
 const[vehicleLines]:any=await pool.execute('SELECT account_id FROM accounting_entry_lines WHERE entry_id=? ORDER BY line_order',[vehiclePosted.entryId]);assert.equal(String(vehicleLines[1].account_id),creditId);
 for(const [index,discount,tax,total] of [[0,0,0,170000],[1,10000,28800,188800]] as const){
  const[inv]:any=await pool.execute("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,created_by) VALUES(?,?,?,'workshop','issued','2099-08-01',170000,?,?,?,?, 'XAF',?)",[`MIX-${index}-${stamp}`,customer.insertId,agencyId,discount,tax,total,total,userId]);
  await pool.execute('INSERT INTO invoice_items(invoice_id,part_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,?,?,1,100000,?,?,?,?)',[inv.insertId,part.insertId,'Pièce fictive',discount,index?18:0,index?16200:0,100000-discount]);
  await pool.execute('INSERT INTO invoice_items(invoice_id,repair_order_item_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,?,?,1,50000,0,?,?,50000)',[inv.insertId,labor.insertId,'Main-d’œuvre fictive',index?18:0,index?9000:0]);
  await pool.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total,source_type,source_id) VALUES(?,'Diagnostic fictif',1,20000,0,?,?,20000,'SERVICE_DIAGNOSTIC',?)",[inv.insertId,index?18:0,index?3600:0,inv.insertId]);
  const[ev]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('INVOICE',?,'INVOICE_ISSUED',?,?,'2099-08-01','XAF',?,?,?,?)",[inv.insertId,`MIX-EVENT-${index}-${stamp}`,agencyId,`MIX-${index}-${stamp}`,'Facture mixte fictive',JSON.stringify({total}),userId]);
  const result=await processEvent(String(ev.insertId),userId);assert.equal(result.status,'POSTED',JSON.stringify(result));
  const[ventilation]:any=await pool.execute('SELECT account_id,debit,credit FROM accounting_entry_lines WHERE entry_id=? ORDER BY line_order',[result.entryId]);
  assert.equal(Number(ventilation.reduce((sum:number,item:any)=>sum+Number(item.debit),0)),total);
  assert.equal(Number(ventilation.reduce((sum:number,item:any)=>sum+Number(item.credit),0)),total);
  assert.equal(Number(ventilation.find((item:any)=>String(item.account_id)===String(partRevenue.insertId)).credit),100000-discount);
  assert.equal(Number(ventilation.find((item:any)=>String(item.account_id)===String(laborRevenue.insertId)).credit),50000);
  assert.equal(Number(ventilation.find((item:any)=>String(item.account_id)===String(diagnosticRevenue.insertId)).credit),20000);
  if(index)assert.equal(Number(ventilation.find((item:any)=>String(item.account_id)===String(taxAccount.insertId)).credit),28800);
 }
 const[deductionInvoice]:any=await pool.execute("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,created_by) VALUES(?,?,?,'workshop','issued','2099-08-02',150000,20000,0,130000,130000,'XAF',?)",[`DED-${stamp}`,customer.insertId,agencyId,userId]);
 await pool.execute('INSERT INTO invoice_items(invoice_id,part_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,?,?,1,100000,0,0,0,100000)',[deductionInvoice.insertId,part.insertId,'Pièce fictive']);
 await pool.execute('INSERT INTO invoice_items(invoice_id,repair_order_item_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,?,?,1,50000,0,0,0,50000)',[deductionInvoice.insertId,labor.insertId,'Main-d’œuvre fictive']);
 await pool.execute("INSERT INTO invoice_items(invoice_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total,source_type,source_id) VALUES(?,'Déduction diagnostic',1,0,20000,0,0,0,'DIAGNOSTIC_DEDUCTION',?)",[deductionInvoice.insertId,deductionInvoice.insertId]);
 const[deductionEvent]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('INVOICE',?,'INVOICE_ISSUED',?,?,'2099-08-02','XAF',?,?,?,?)",[deductionInvoice.insertId,`DED-EVENT-${stamp}`,agencyId,`DED-${stamp}`,'Déduction fictive',JSON.stringify({total:130000}),userId]);
 const deductionPosted=await processEvent(String(deductionEvent.insertId),userId);assert.equal(deductionPosted.status,'POSTED',JSON.stringify(deductionPosted));
 const[deductionLines]:any=await pool.execute('SELECT account_id,debit,credit FROM accounting_entry_lines WHERE entry_id=?',[deductionPosted.entryId]);
 assert.equal(Number(deductionLines.find((item:any)=>String(item.account_id)===String(diagnosticRevenue.insertId)).debit),20000);
 assert.equal(Number(deductionLines.reduce((sum:number,item:any)=>sum+Number(item.debit),0)),150000);
 assert.equal(Number(deductionLines.reduce((sum:number,item:any)=>sum+Number(item.credit),0)),150000);
 const[badInvoice]:any=await pool.execute("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,discount_total,tax_total,total,balance_due,currency_code,created_by) VALUES(?,?,?,'workshop','issued','2099-08-03',170000,0,0,170000,170000,'XAF',?)",[`BAD-${stamp}`,customer.insertId,agencyId,userId]);
 await pool.execute('INSERT INTO invoice_items(invoice_id,part_id,description,quantity,unit_price,discount,tax_rate,tax_amount,line_total) VALUES(?,?,?,1,100000,0,0,0,100000)',[badInvoice.insertId,part.insertId,'Ligne partielle fictive']);
 const[badEvent]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('INVOICE',?,'INVOICE_ISSUED',?,?,'2099-08-03','XAF',?,?,?,?)",[badInvoice.insertId,`BAD-EVENT-${stamp}`,agencyId,`BAD-${stamp}`,'Facture incohérente fictive',JSON.stringify({total:170000}),userId]);
 const rejected=await processEvent(String(badEvent.insertId),userId);assert.equal(rejected.status,'REGULARIZE');assert.match(String(rejected.error),/Ventilation impossible/);
 const[agency]:any=await pool.execute('SELECT concession_id FROM agencies WHERE id=?',[agencyId]);
 const[treasury]:any=await pool.execute("INSERT INTO treasury_accounts(concession_id,agency_id,code,name,account_type,currency_code,created_by) VALUES(?,?,?,?,'CASH','XAF',?)",[agency[0].concession_id,agencyId,`REV-${stamp}`,`Caisse contrepassée ${stamp}`,userId]);
 const[originalMovement]:any=await pool.execute("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,source_type,source_id,event_type,status,created_by) VALUES(?,'OUT',1000,'XAF','2099-09-01','Sortie fictive','MANUAL',?,'POSTED','POSTED',?)",[treasury.insertId,`ORIG-${stamp}`,userId]);
 const[unpostedInverseMovement]:any=await pool.execute("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,source_type,source_id,event_type,status,reversal_of_id,created_by) VALUES(?,'IN',1000,'XAF','2099-09-02','Restitution fictive','MANUAL',?,'REVERSED','POSTED',?,?)",[treasury.insertId,`INV-${stamp}`,originalMovement.insertId,userId]);
 const[reversedEvent]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('TREASURY_MOVEMENT',?,'TREASURY_MANUAL_POSTED',?,?,'2099-09-01','XAF',?,?,?,?)",[originalMovement.insertId,`REVERSED-${stamp}`,agencyId,`REV-${stamp}`,'Mouvement contrepassé fictif',JSON.stringify({amount:1000,treasuryAccountId:String(treasury.insertId),direction:'OUT'}),userId]);
 const ignored=await processEvent(String(reversedEvent.insertId),userId);assert.equal(ignored.status,'IGNORED');
 const[withoutEntry]:any=await pool.execute('SELECT accounting_entry_id FROM accounting_integration_events WHERE id=?',[reversedEvent.insertId]);assert.equal(withoutEntry[0].accounting_entry_id,null);
 const[unpairedInverse]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('TREASURY_MOVEMENT',?,'TREASURY_MANUAL_POSTED',?,?,'2099-09-02','XAF',?,?,?,?)",[unpostedInverseMovement.insertId,`UNPAIRED-${stamp}`,agencyId,`UNPAIRED-${stamp}`,'Inverse sans écriture originale',JSON.stringify({amount:'1000.00',direction:'IN',treasuryAccountId:String(treasury.insertId)}),userId]);
 const ignoredInverse=await processEvent(String(unpairedInverse.insertId),userId);assert.equal(ignoredInverse.status,'IGNORED');
 const[inverseWithoutEntry]:any=await pool.execute('SELECT accounting_entry_id FROM accounting_integration_events WHERE id=?',[unpairedInverse.insertId]);assert.equal(inverseWithoutEntry[0].accounting_entry_id,null);
 for(const direction of ['OUT','IN'] as const){
  const scheme=await saveScheme(request,{...body(`T${direction[0]}${stamp}`,`Mouvement ${direction} ${stamp}`,'2099-01-01'),eventType:'TREASURY_MANUAL_POSTED',conditionDirection:direction,lines:direction==='OUT'?[{side:'DEBIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(transitAccount.insertId),label:'Transit'},{side:'CREDIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(cashAccount.insertId),label:'Caisse'}]:[{side:'DEBIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(cashAccount.insertId),label:'Caisse'},{side:'CREDIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(transitAccount.insertId),label:'Transit'}]});
  await toggleScheme(request,scheme.id,true,'2099-01-01');
  await pool.execute('UPDATE accounting_schemes SET activation_date=? WHERE id=?',[today,scheme.id]);
 }
 const[paidMovement]:any=await pool.execute("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,source_type,source_id,event_type,status,created_by) VALUES(?,'OUT',1000,'XAF','2099-09-03','Sortie avant contrepassation','MANUAL',?,'POSTED','POSTED',?)",[treasury.insertId,`PAID-${stamp}`,userId]);
 const treasuryEvent=async(sourceId:string,direction:'OUT'|'IN',key:string)=>{
  const[result]:any=await pool.execute("INSERT INTO accounting_integration_events(source_type,source_id,event_type,source_key,agency_id,event_date,currency_code,reference,label,payload,created_by) VALUES('TREASURY_MOVEMENT',?,'TREASURY_MANUAL_POSTED',?,?,'2099-09-03','XAF',?,?,?,?)",[sourceId,key,agencyId,key,'Mouvement fictif',JSON.stringify({amount:'1000.00',direction,treasuryAccountId:String(treasury.insertId)}),userId]);
  return String(result.insertId);
 };
 const paidEvent=await treasuryEvent(String(paidMovement.insertId),'OUT',`PAID-EVENT-${stamp}`);
 const paidEntry=await processEvent(paidEvent,userId);assert.equal(paidEntry.status,'POSTED',JSON.stringify(paidEntry));
 const[inverseMovement]:any=await pool.execute("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,source_type,source_id,event_type,status,reversal_of_id,created_by) VALUES(?,'IN',1000,'XAF','2099-09-03','Contrepassation postérieure','MANUAL',?,'REVERSED','POSTED',?,?)",[treasury.insertId,`INVERSE-${stamp}`,paidMovement.insertId,userId]);
 const inverseEvent=await treasuryEvent(String(inverseMovement.insertId),'IN',`INVERSE-EVENT-${stamp}`);
 const inverseEntry=await processEvent(inverseEvent,userId);assert.equal(inverseEntry.status,'POSTED',JSON.stringify(inverseEntry));
 assert.equal((await processEvent(paidEvent,userId)).duplicate,true);
 const[net]:any=await pool.execute('SELECT account_id,SUM(debit-credit) balance FROM accounting_entry_lines WHERE entry_id IN (?,?) GROUP BY account_id ORDER BY account_id',[paidEntry.entryId,inverseEntry.entryId]);
 assert.equal(net.length,2);assert.ok(net.every((row:any)=>Number(row.balance)===0));
 await pool.end();
});
