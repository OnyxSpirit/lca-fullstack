import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {lockActiveSaleInvoice} from '../src/modules/billing/sale-financial-gate.js';
import {createMultiVehicleInvoiceFixture,createMultiVehicleSaleFixture} from './helpers/multi-vehicle-qualification-fixture.js';

const enabled=process.env.MULTI_VEHICLE_MIXED_NATURE_TEST==='1';
if(enabled)after(()=>pool.end());

test('VTE-MULTI facture mixte VN/VO : snapshots et ventilation comptable par nature',{
 skip:!enabled,timeout:120000,
},async()=>{
 assert.ok(process.env.GED_STORAGE_DIR,'Répertoire GED fictif requis');
 const fixture=await createMultiVehicleSaleFixture({vehicleCount:2,vehicleTypes:['new','used']});
 const{saleId,agencyId,actor}=fixture;
 const{invoiceId}=await createMultiVehicleInvoiceFixture(fixture);
 const issued=await fixture.auth(fixture.api.patch(`/api/invoices/${invoiceId}/status`)).send({status:'issued'});assert.equal(issued.status,200,issued.text);
 const gate=await pool.getConnection();try{await assert.rejects(()=>lockActiveSaleInvoice(gate,saleId,'preparation'),(error:unknown)=>typeof error==='object'&&error!==null&&'status' in error&&error.status===409)}finally{gate.release()}
 const[items]=await pool.execute<RowDataPacket[]>('SELECT vehicle_nature_snapshot,line_total FROM invoice_items WHERE invoice_id=? ORDER BY vehicle_id',[invoiceId]);assert.deepEqual(items.map(item=>item.vehicle_nature_snapshot).sort(),['NEW','USED']);
 const[header]=await pool.execute<RowDataPacket[]>('SELECT total,tax_total FROM invoices WHERE id=?',[invoiceId]);assert.equal(header.length,1);
 const add=async(sql:string,params:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,params))[0].insertId);
 const stamp=fixture.suffix,yearCode=String(new Date().getFullYear()),from=`${yearCode}-01-01`,to=`${yearCode}-12-31`;
 const year=await add("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'OPEN',?)",[`MXY${stamp}`,`Exercice mixte ${stamp}`,from,to,actor.userId]);
 await add("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,?,?,'OPEN')",[year,`Période ${stamp}`,from,to]);
 const journal=await add("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'SALES',TRUE,?)",[`MXJ${stamp}`,`Journal ${stamp}`,actor.userId]);
 const account=async(klass:number,label:string)=>add('INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,?, ?,TRUE,TRUE,? FROM accounting_reference_versions LIMIT 1',[`${klass}${label}${stamp}`.slice(0,20),`Compte ${label} ${stamp}`,klass,klass===7?'MANAGEMENT':'BALANCE_SHEET',actor.userId]);
 const receivable=await account(4,'CLI'),newRevenue=await account(7,'NEU'),usedRevenue=await account(7,'OCC'),tax=await account(4,'TVA');
 const scheme=await add("INSERT INTO accounting_schemes(code,domain_code,condition_invoice_type,condition_invoice_origin,condition_vehicle_nature,event_type,name,journal_id,agency_id,effective_from,activation_date,status,created_by) VALUES(?,'VENTES','vehicle','STANDARD','MIXED','INVOICE_ISSUED',?,?,?, ?,?,'ACTIVE',?)",[`MXS${randomUUID().slice(0,8)}`,`Schéma ${stamp}`,journal,agencyId,from,from,actor.userId]);
 for(const[index,[side,component,accountId,label]]of ([['DEBIT','TOTAL',receivable,'Client'],['CREDIT','VEHICLE_NEW_HT',newRevenue,'Vente VN'],['CREDIT','VEHICLE_USED_HT',usedRevenue,'Vente VO'],['CREDIT','TAX',tax,'Taxe']]as const).entries())await pool.execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,?,?,?,'FIXED',?,?)",[scheme,index+1,side,component,accountId,label]);
 await pool.execute('UPDATE accounting_automation_control SET enabled=TRUE,started_at=? WHERE id=1',[from]);
 await discover();const[events]=await pool.execute<RowDataPacket[]>('SELECT id FROM accounting_integration_events WHERE source_key=?',[`INVOICE_ISSUED:${invoiceId}`]);assert.equal(events.length,1);
 const posted=await processEvent(String(events[0]!.id),actor.userId);assert.equal(posted.status,'POSTED',JSON.stringify(posted));
 const[entries]=await pool.execute<RowDataPacket[]>("SELECT l.account_id,l.debit,l.credit FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id WHERE e.source_key=? AND e.status='POSTED' ORDER BY l.line_order",[`INVOICE_ISSUED:${invoiceId}`]);
 assert.equal(entries.length,4);assert.equal(Number(entries[0]!.debit),Number(header[0]!.total));assert.deepEqual(entries.slice(1,3).map(row=>String(row.account_id)),[newRevenue,usedRevenue]);
 assert.equal(entries.slice(1).reduce((sum,row)=>sum+Number(row.credit),0),Number(header[0]!.total));
 assert.equal(Number(entries[3]!.credit),Number(header[0]!.tax_total));
});
