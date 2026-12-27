import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {Request} from 'express';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {classifyAcquisition,createFixedAsset,linkAcquisitionEntry} from '../src/modules/accounting/accounting-acquisition.service.js';
import {postYearResult} from '../src/modules/accounting/accounting-year-result.service.js';
import {closePeriod,closeYear,postCarryforward,prepareCarryforward,prepareClosure,prepareYear} from '../src/modules/accounting/accounting-advanced.service.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {grantCommonAccountingTestPermissions} from './helpers/common-accounting-grant-fixture.js';
import {createMultiVehicleSaleFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.GOAL04B_INTEGRATED_CYCLE_TEST==='1';
if(enabled)after(()=>pool.end());

test('GOAL-04B : cycle comptable intégré N/N+1, sources intermodules et absence de doublon',{skip:!enabled,timeout:180000},async()=>{
 assert.match(process.env.DB_NAME??'',/^lca_[a-z0-9_]+$/);
 const f=await createMultiVehicleSaleFixture({vehicleCount:2,vehicleTypes:['new','used']});
 const {agencyId,concessionId,customerId}=f,stamp=f.suffix;
 const cycleDate=new Date(Date.now()-86400000).toISOString().slice(0,10);
 const permissions=['accounting.entry.create','accounting.entry.view','accounting.entry.validate','accounting.entry.post','accounting.closure.manage','accounting.carryforward.manage','accounting.statement.view'];
 const actor=await createMysqlActor({label:`Cycle ${stamp}`,agencyId,permissions:permissions.map(code=>({code,scope:'AGENCY'}))});
 await grantCommonAccountingTestPermissions(actor.userId,['accounting.closure.manage','accounting.carryforward.manage']);
 const insert=async(sql:string,params:unknown[]=[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const year=await insert("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,DATE_SUB(CURRENT_DATE(),INTERVAL 1 YEAR),DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),'OPEN',?)",[`CY${stamp}`,`Exercice N ${stamp}`,actor.userId]);
 const period=await insert("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,'Période N',DATE_SUB(CURRENT_DATE(),INTERVAL 1 YEAR),DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),'OPEN')",[year]);
 const nextYear=await insert("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,CURRENT_DATE(),DATE_SUB(DATE_ADD(CURRENT_DATE(),INTERVAL 1 YEAR),INTERVAL 1 DAY),'OPEN',?)",[`CN${stamp}`,`Exercice N+1 ${stamp}`,actor.userId]);
 await insert("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,'Période N+1',CURRENT_DATE(),DATE_SUB(DATE_ADD(CURRENT_DATE(),INTERVAL 1 YEAR),INTERVAL 1 DAY),'OPEN')",[nextYear]);
 const journal=await insert("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'MISCELLANEOUS',TRUE,?)",[`CJ${stamp}`,`Journal ${stamp}`,actor.userId]);
 const opening=await insert("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'OPENING',TRUE,?)",[`CO${stamp}`,`Ouverture ${stamp}`,actor.userId]);
 const account=async(klass:number,tag:string)=>insert('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${tag}${stamp}`.slice(0,20),`Compte ${tag} ${stamp}`,klass,[6,7].includes(klass)?'MANAGEMENT':'BALANCE_SHEET',actor.userId]);
 const accounts={client:await account(4,'CLI'),supplier:await account(4,'FOU'),salary:await account(4,'SAL'),tax:await account(4,'TVA'),cash:await account(5,'CAI'),bank:await account(5,'BAN'),stock:await account(3,'STK'),asset:await account(2,'IMM'),depreciation:await account(2,'AMO'),expense:await account(6,'DOT'),wage:await account(6,'REM'),newRevenue:await account(7,'VN'),usedRevenue:await account(7,'VO'),savRevenue:await account(7,'SAV'),partsRevenue:await account(7,'MAG'),bankRevenue:await account(7,'FIN'),result:await account(1,'RES')};
 const perms=new Map(permissions.map(code=>[code,'AGENCY'])),r={user:{sub:actor.userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false,permissions:perms},rbac:{permissions:perms},query:{},ip:'127.0.0.1',get:()=>undefined} as unknown as Request;
 const scheme=async(eventType:string,options:{invoiceType?:string;supplierKind?:string;direction?:string},lines:Array<[string,string,string,string|null,string]>)=>{
  const id=await insert("INSERT INTO accounting_schemes(code,domain_code,event_type,name,journal_id,agency_id,effective_from,activation_date,status,condition_invoice_type,condition_supplier_kind,condition_direction,created_by) VALUES(?,'CYCLE',?,?,?,?, '2026-01-01','2026-01-01','ACTIVE',?,?,?,?)",[`CS${randomUUID().slice(0,8)}`,eventType,`Schéma ${stamp}`,journal,agencyId,options.invoiceType??null,options.supplierKind??null,options.direction??null,actor.userId]);
  for(const[index,[side,component,source,accountId,label]]of lines.entries())await pool.execute('INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,?,?,?)',[id,index+1,side,component,source,accountId,label]);
 };
 await scheme('INVOICE_ISSUED',{invoiceType:'vehicle'},[['DEBIT','TOTAL','FIXED',accounts.client,'Client'],['CREDIT','VEHICLE_NEW_HT','FIXED',accounts.newRevenue,'Vente VN'],['CREDIT','VEHICLE_USED_HT','FIXED',accounts.usedRevenue,'Vente VO'],['CREDIT','TAX','FIXED',accounts.tax,'TVA']]);
 for(const[type,revenue]of [['workshop',accounts.savRevenue],['parts',accounts.partsRevenue]] as const)await scheme('INVOICE_ISSUED',{invoiceType:type},[['DEBIT','TOTAL','FIXED',accounts.client,'Client'],['CREDIT','TOTAL','FIXED',revenue,'Vente']]);
 await scheme('PAYMENT_CONFIRMED',{},[['DEBIT','AMOUNT','TREASURY',null,'Caisse'],['CREDIT','AMOUNT','FIXED',accounts.client,'Client']]);
 await scheme('SUPPLIER_INVOICE_VALIDATED',{supplierKind:'GOODS'},[['DEBIT','TOTAL','FIXED',accounts.stock,'Stock'],['CREDIT','TOTAL','FIXED',accounts.supplier,'Fournisseur']]);
 await scheme('SUPPLIER_INVOICE_VALIDATED',{supplierKind:'SERVICE'},[['DEBIT','TOTAL','FIXED',accounts.asset,'Immobilisation'],['CREDIT','TOTAL','FIXED',accounts.supplier,'Fournisseur']]);
 await scheme('HR_REMUNERATION_VALIDATED',{},[['DEBIT','GROSS','FIXED',accounts.wage,'Rémunération'],['CREDIT','NET_PAYABLE','FIXED',accounts.salary,'Salarié']]);
 await scheme('TREASURY_MANUAL_POSTED',{direction:'IN'},[['DEBIT','AMOUNT','TREASURY',null,'Banque'],['CREDIT','AMOUNT','FIXED',accounts.bankRevenue,'Produit financier']]);

 const created=await f.auth(f.api.post('/api/invoices')).send({invoiceType:'vehicle',customerId,saleId:f.saleId,issueDate:cycleDate,idempotencyKey:randomUUID(),items:f.physical.map(line=>({vehicleId:String(line.vehicle_id),description:String(line.description),quantity:1,unitPrice:Number(line.unit_price),discount:Number(line.discount)}))});assert.equal(created.status,201,created.text);const invoiceId=String(created.body.id);
 const issued=await f.auth(f.api.patch(`/api/invoices/${invoiceId}/status`)).send({status:'issued'});assert.equal(issued.status,200,issued.text);
 const secondary:Record<'SAV'|'MAGASIN',string>={SAV:'',MAGASIN:''};
 for(const[domain,type,total]of [['SAV','workshop',500],['MAGASIN','parts',300]] as const)secondary[domain]=await insert("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,subtotal,total,balance_due,created_by) VALUES(?,?,?,?, 'issued',DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),?,?,?,?)",[`${domain}${stamp}`,customerId,agencyId,type,total,total,total,actor.userId]);
 const method=(await pool.execute<RowDataPacket[]>("SELECT id FROM payment_methods WHERE code='CASH' AND is_active=TRUE LIMIT 1"))[0];assert.equal(method.length,1);
 const cashAccount=await insert("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,?,'CASH','XAF',?)",[concessionId,agencyId,`TC${stamp}`,`Caisse ${stamp}`,actor.userId]);
 const bankAccount=await insert("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,?,'BANK','XAF',?)",[concessionId,agencyId,`TB${stamp}`,`Banque ${stamp}`,actor.userId]);
 await pool.execute('INSERT INTO treasury_flow_configurations(concession_id,is_ready,activated_at,activated_by) VALUES(?,TRUE,NOW(),?)',[concessionId,actor.userId]);
 await pool.execute('INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,created_by,updated_by) VALUES(?,?,?,?,?,?)',[concessionId,agencyId,method[0]!.id,cashAccount,actor.userId,actor.userId]);
 for(const[treasury,ledger]of [[cashAccount,accounts.cash],[bankAccount,accounts.bank]])await pool.execute('INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,is_active,created_by) VALUES(?,?,?,? ,TRUE,?)',[treasury,ledger,agencyId,'2026-01-01',actor.userId]);
 const paid=await f.auth(f.api.post(`/api/invoices/${invoiceId}/payments`)).send({paymentMethodId:String(method[0]!.id),treasuryAccountId:cashAccount,amount:1000000,paymentDate:cycleDate,idempotencyKey:randomUUID()});assert.equal(paid.status,201,paid.text);
 const[payments]=await pool.execute<RowDataPacket[]>("SELECT id FROM payments WHERE invoice_id=? AND status='confirmed'",[invoiceId]);assert.equal(payments.length,1);

 const supplier=await insert('INSERT INTO suppliers(name,code) VALUES(?,?)',[`Fournisseur ${stamp}`,`FS${stamp}`]);
 const acquisitions:Array<{kind:'GOODS'|'SERVICE';invoiceId:string;movementId:string}>=[];
 for(const[kind,amount]of [['GOODS',300],['SERVICE',500]] as const){
  const reference=`${kind}${stamp}`;
  const supplierInvoice=await insert("INSERT INTO supplier_invoices(supplier_id,agency_id,concession_id,supplier_reference,invoice_date,received_date,due_date,currency_code,invoice_kind,subtotal,tax_total,total,status,created_by,validated_by,validated_at) VALUES(?,?,?,?,DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),'XAF',?,?,0,?,'VALIDATED',?,?,NOW())",[supplier,agencyId,concessionId,reference,kind,amount,amount,actor.userId,actor.userId]);
  const stockItem=await insert('INSERT INTO internal_stock_items(agency_id,designation,reference,unit,current_quantity,created_by) VALUES(?,?,?,?,1,?)',[agencyId,kind==='GOODS'?'Pièce fictive':'Équipement fictif',`IT${kind}${stamp}`,'pièce',actor.userId]);
  const movement=await insert("INSERT INTO internal_stock_movements(item_id,agency_id,movement_type,quantity,quantity_before,quantity_after,unit_acquisition_cost,total_acquisition_cost,supporting_document_reference,movement_date,performed_by) VALUES(?,?,'entry',1,0,1,?,?,?,DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),?)",[stockItem,agencyId,amount,amount,reference,actor.userId]);
  assert.equal((await classifyAcquisition(r,movement,kind==='GOODS'?'STOCK':'FIXED_ASSET')).treatment,kind==='GOODS'?'STOCK':'FIXED_ASSET');
  acquisitions.push({kind,invoiceId:supplierInvoice,movementId:movement});
 }
 const asset=await createFixedAsset(r,acquisitions[1]!.movementId,{assetCode:`AS${stamp}`,description:'Équipement fictif',quantity:1,acquisitionValue:'500.00',depreciableBase:'500.00',residualValue:'0.00',inServiceDate:'2026-01-01',usefulLifeMonths:12,depreciationMethod:'LINEAR',depreciationFrequency:'MONTHLY',assetAccountId:accounts.asset,depreciationAccountId:accounts.depreciation,expenseAccountId:accounts.expense});assert.ok(asset.id);
 const employee=await insert("INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,hire_date,employment_status,created_by) VALUES(?,?,?,?,?,'2026-01-01','active',?)",[concessionId,agencyId,'Employé','Fictif',`EM${stamp}`,actor.userId]);
 const salaryHistory=await insert("INSERT INTO salary_history(employee_profile_id,amount,effective_date,created_by) VALUES(?,100,'2026-01-01',?)",[employee,actor.userId]);
 const remuneration=await insert("INSERT INTO hr_remunerations(employee_profile_id,concession_id,agency_id,period_start,period_end,salary_history_id,salary_amount,gross_amount,payable_amount,currency_code,validation_status,prepared_by,validated_by,validated_at) VALUES(?,?,?,'2026-11-01','2026-11-30',?,100,100,100,'XAF','VALIDATED',?,?,NOW())",[employee,concessionId,agencyId,salaryHistory,actor.userId,actor.userId]);
 const bankMovement=await insert("INSERT INTO treasury_movements(account_id,direction,amount,currency_code,value_date,description,source_type,source_id,event_type,status,created_by) VALUES(?,'IN',100,'XAF',DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),'Produit bancaire fictif','BANK_TEST',?,'POSTED','POSTED',?)",[bankAccount,`BM${stamp}`,actor.userId]);
 const statement=await insert("INSERT INTO bank_statements(account_id,agency_id,concession_id,currency_code,period_start,period_end,opening_balance,closing_balance,total_credits,line_count,file_name,file_hash,source_content,mapping_json,decimal_separator,delimiter,status,imported_by,validated_by,validated_at) VALUES(?,?,?,'XAF',DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),0,100,100,1,?,SHA2(?,256),?,JSON_OBJECT(),'DOT','SEMICOLON','VALIDATED',?,?,NOW())",[bankAccount,agencyId,concessionId,`releve-${stamp}.csv`,stamp,Buffer.from(`Date;Libellé;Montant\n${cycleDate};Produit;100`),actor.userId,actor.userId]);
 const statementLine=await insert("INSERT INTO bank_statement_lines(statement_id,line_number,operation_date,description,signed_amount,balance_after,raw_data) VALUES(?,1,DATE_SUB(CURRENT_DATE(),INTERVAL 1 DAY),'Produit bancaire fictif',100,100,JSON_OBJECT())",[statement]);
 const group=await insert("INSERT INTO bank_reconciliation_groups(agency_id,concession_id,currency_code,status,match_level,total_bank_amount,total_erp_amount,difference_amount,client_request_id,payload_hash,prepared_by,validated_by,validated_at) VALUES(?,?,'XAF','VALIDATED','CERTAIN',100,100,0,?,SHA2(?,256),?,?,NOW())",[agencyId,concessionId,randomUUID(),stamp,actor.userId,actor.userId]);
 await insert('INSERT INTO bank_reconciliation_allocations(group_id,statement_line_id,treasury_movement_id,allocated_amount) VALUES(?,?,?,100)',[group,statementLine,bankMovement]);

 await pool.execute("UPDATE accounting_automation_control SET enabled=TRUE,started_at=DATE_SUB(NOW(),INTERVAL 1 DAY) WHERE id=1");await discover();
 const keys=[`INVOICE_ISSUED:${invoiceId}`,...Object.values(secondary).map(id=>`INVOICE_ISSUED:${id}`),`PAYMENT_CONFIRMED:${payments[0]!.id}`,...acquisitions.map(item=>`SUPPLIER_INVOICE_VALIDATED:${item.invoiceId}`),`HR_REMUNERATION_VALIDATED:${remuneration}`,`TREASURY_MANUAL_POSTED:${bankMovement}`];
 const posted=new Map<string,string>();
 for(const key of keys){const[events]=await pool.execute<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=? AND agency_id=?',[key,agencyId]);assert.equal(events.length,1,key);const result=await processEvent(String(events[0]!.id),actor.userId);assert.equal(result.status,'POSTED',`${key}: ${JSON.stringify(result)}`);assert.ok(result.entryId);posted.set(key,String(result.entryId));const duplicate=await processEvent(String(events[0]!.id),actor.userId);assert.equal(duplicate.duplicate,true,key);}
 for(const item of acquisitions){const linked=await linkAcquisitionEntry(r,item.movementId,posted.get(`SUPPLIER_INVOICE_VALIDATED:${item.invoiceId}`)!);assert.equal(linked.changed,true);}
 const[entries]=await pool.execute<RowDataPacket[]>(`SELECT e.source_key,e.fiscal_year_id,e.agency_id,e.third_party_type,e.third_party_id,ROUND(SUM(l.debit),2) debit,ROUND(SUM(l.credit),2) credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key IN(${keys.map(()=>'?').join(',')}) GROUP BY e.id`,keys);
 assert.equal(entries.length,keys.length);for(const entry of entries){assert.equal(String(entry.fiscal_year_id),year);assert.equal(String(entry.agency_id),agencyId);assert.equal(Number(entry.debit),Number(entry.credit));assert.ok(Number(entry.debit)>0);}
 assert.equal(entries.filter(entry=>entry.third_party_type==='CUSTOMER').length,4);assert.equal(entries.filter(entry=>entry.third_party_type==='SUPPLIER').length,2);
 const[bankLink]=await pool.execute<RowDataPacket[]>('SELECT a.allocated_amount,m.account_id FROM bank_reconciliation_allocations a JOIN treasury_movements m ON m.id=a.treasury_movement_id WHERE a.group_id=?',[group]);assert.equal(bankLink.length,1);assert.equal(String(bankLink[0]!.account_id),bankAccount);assert.equal(Number(bankLink[0]!.allocated_amount),100);
 const[stockLink]=await pool.execute<RowDataPacket[]>('SELECT treatment,accounting_entry_id FROM accounting_acquisition_decisions WHERE movement_id IN (?,?) ORDER BY movement_id',[acquisitions[0]!.movementId,acquisitions[1]!.movementId]);assert.deepEqual(stockLink.map(row=>row.treatment).sort(),['FIXED_ASSET','STOCK']);assert.ok(stockLink.every(row=>row.accounting_entry_id));
 const[assetLink]=await pool.execute<RowDataPacket[]>('SELECT acquisition_value,asset_account_id FROM accounting_fixed_assets WHERE id=? AND acquisition_movement_id=?',[asset.id,acquisitions[1]!.movementId]);assert.equal(Number(assetLink[0]!.acquisition_value),500);assert.equal(String(assetLink[0]!.asset_account_id),accounts.asset);
 const[ledger]=await pool.execute<RowDataPacket[]>("SELECT a.account_class,SUM(l.debit-l.credit) net FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.agency_id=? AND e.status='POSTED' GROUP BY a.account_class",[year,agencyId]);
 assert.equal(ledger.reduce((sum,row)=>sum+Number(row.net),0),0);
 assert.equal((await prepareYear(r,year)).status,'BLOCKED');
 const result=await postYearResult(r,year,journal,accounts.result);assert.equal(result.entryIds.length,1);await assert.rejects(()=>postYearResult(r,year,journal,accounts.result),/déjà déterminé/);
 const[income]=await pool.execute<RowDataPacket[]>("SELECT SUM(subtotal-discount_total) net FROM invoices WHERE id IN (?,?,?)",[invoiceId,secondary.SAV,secondary.MAGASIN]);
 const expectedResult=Number(income[0]!.net)+100-100;
 const[postedResult]=await pool.execute<RowDataPacket[]>('SELECT SUM(l.debit-l.credit) balance FROM accounting_entry_lines l WHERE l.entry_id=? AND l.account_id=?',[result.entryIds[0],accounts.result]);
 assert.equal(Number(postedResult[0]!.balance),-expectedResult);
 assert.equal((await prepareClosure(r,period)).status,'PREPARED');assert.equal((await closePeriod(r,period)).status,'CLOSED');assert.equal((await prepareYear(r,year)).status,'PREPARED');assert.equal((await closeYear(r,year)).status,'CLOSED');
 assert.equal((await prepareCarryforward(r,year,nextYear,opening)).status,'PREPARED');const carried=await postCarryforward(r,year,nextYear);assert.equal(carried.entryIds.length,1);
 const[balances]=await pool.execute<RowDataPacket[]>("SELECT a.id,a.account_class,SUM(l.debit-l.credit) balance FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.agency_id=? AND e.status='POSTED' GROUP BY a.id",[nextYear,agencyId]);
 assert.ok(balances.length>0);assert.equal(balances.reduce((sum,row)=>sum+Number(row.balance),0),0);assert.ok(balances.every(row=>![6,7].includes(Number(row.account_class))));
 const[closing]=await pool.execute<RowDataPacket[]>("SELECT a.id,a.account_class,SUM(l.debit-l.credit) balance FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.agency_id=? AND e.status='POSTED' GROUP BY a.id",[year,agencyId]);
 const openingByAccount=new Map(balances.map(row=>[String(row.id),Number(row.balance)]));
 for(const row of closing)if(![6,7].includes(Number(row.account_class)))assert.equal(openingByAccount.get(String(row.id)),Number(row.balance),`report du compte ${row.id}`);
 const[carriedTiers]=await pool.execute<RowDataPacket[]>("SELECT l.third_party_type,COUNT(*) total FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.fiscal_year_id=? AND e.source_type='CARRYFORWARD' AND l.third_party_type IN ('CUSTOMER','SUPPLIER') GROUP BY l.third_party_type",[nextYear]);
 assert.ok(carriedTiers.some(row=>row.third_party_type==='CUSTOMER'&&Number(row.total)>0));
 assert.ok(carriedTiers.some(row=>row.third_party_type==='SUPPLIER'&&Number(row.total)>0));
 for(const key of keys){const[count]=await pool.execute<RowDataPacket[]>("SELECT COUNT(*) total FROM accounting_entries WHERE source_key=? AND agency_id=? AND status='POSTED'",[key,agencyId]);assert.equal(Number(count[0]!.total),1,key);}
});
