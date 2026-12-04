import type { Request } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { query } from '../../config/database.js';
import { HttpError } from '../../shared/http-error.js';
import { resolveRequestAgencyContext } from '../rbac/agency-authorization.js';
import { financialFilters, financialReport, type FinancialFilters, type FinancialSection } from './financial-report.service.js';

const sections:FinancialSection[]=['customers','budgets','suppliers','remunerations','coverage'];
const numeric=(rows:RowDataPacket[])=>rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key,typeof value==='bigint'?Number(value):value==null?value:Number.isFinite(Number(value))&&value!==''?Number(value):value])));
const scope=(alias:string,f:FinancialFilters)=>f.agencyId?{sql:`${alias}.agency_id=?`,params:[f.agencyId]}:{sql:`(${alias}.agency_id IN(SELECT a.id FROM agencies a WHERE a.concession_id=(SELECT concession_id FROM agencies WHERE id=?)) OR ${alias}.agency_id IS NULL AND ${alias}.concession_id=(SELECT concession_id FROM agencies WHERE id=?))`,params:[f.actorAgencyId,f.actorAgencyId]};
const currency=(alias:string,f:FinancialFilters)=>f.currency?{sql:` AND ${alias}.currency_code=?`,params:[f.currency]}:{sql:'',params:[]as unknown[]};
const granularity=(value:unknown)=>{const x=String(value??'day');if(!['day','week','month','quarter','year'].includes(x))throw new HttpError(400,'Granularité invalide');return x as 'day'|'week'|'month'|'quarter'|'year'};
const bucket=(g:ReturnType<typeof granularity>)=>g==='day'?'DATE(tm.value_date)':g==='week'?"DATE_FORMAT(DATE_SUB(tm.value_date,INTERVAL WEEKDAY(tm.value_date) DAY),'%Y-%m-%d')":g==='month'?"DATE_FORMAT(tm.value_date,'%Y-%m-01')":g==='quarter'?"CONCAT(YEAR(tm.value_date),'-T',QUARTER(tm.value_date))":"CAST(YEAR(tm.value_date) AS CHAR)";

async function optionalReport(r:Request,section:FinancialSection){try{return await financialReport(r,section)}catch(error){if(error instanceof HttpError&&error.status===403)return null;throw error}}

async function centralOperationalFunds(f:FinancialFilters){
  // Un compte de concession est partagé : seules les opérations rattachables à
  // l'agence active peuvent être ajoutées à son total, jamais son solde entier.
  return query<RowDataPacket[]>(`SELECT currencyCode,SUM(amount) amount FROM (
    SELECT tm.currency_code currencyCode,SUM(IF(tm.direction='IN',tm.amount,-tm.amount)) amount
    FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id
    LEFT JOIN payments p ON tm.source_type='PAYMENT' AND CAST(tm.source_id AS UNSIGNED)=p.id
    LEFT JOIN payment_refunds pr ON tm.source_type='PAYMENT_REFUND' AND CAST(tm.source_id AS UNSIGNED)=pr.id
    LEFT JOIN payment_cancellations pc ON tm.source_type='PAYMENT_CANCELLATION' AND CAST(tm.source_id AS UNSIGNED)=pc.id
    JOIN invoices i ON i.id=COALESCE(p.invoice_id,pr.invoice_id,pc.invoice_id) AND i.invoice_type IN('parts','workshop')
    WHERE tm.status='POSTED' AND tm.value_date<=? AND ta.agency_id IS NULL AND i.agency_id=?
      AND ta.concession_id=(SELECT concession_id FROM agencies WHERE id=?)
    GROUP BY tm.currency_code
    UNION ALL
    SELECT tm.currency_code,SUM(tm.amount)
    FROM operational_transfer_postings otp JOIN treasury_movements tm ON tm.id=otp.receipt_movement_id
    JOIN treasury_accounts ta ON ta.id=tm.account_id
    WHERE otp.agency_id=? AND tm.status='POSTED' AND tm.value_date<=? AND ta.agency_id IS NULL
    GROUP BY tm.currency_code
    UNION ALL
    SELECT tm.currency_code,-SUM(tm.amount)
    FROM (SELECT DISTINCT sr.treasury_transfer_id,st.agency_id FROM sav_transit_recoveries sr JOIN sav_transit_transfers st ON st.id=sr.transfer_id
          UNION SELECT DISTINCT pr.treasury_transfer_id,pt.agency_id FROM parts_transit_recoveries pr JOIN parts_transit_transfers pt ON pt.id=pr.transfer_id) recovery
    JOIN treasury_movements tm ON tm.transfer_id=recovery.treasury_transfer_id AND tm.direction='OUT'
    JOIN treasury_accounts ta ON ta.id=tm.account_id
    WHERE recovery.agency_id=? AND tm.status='POSTED' AND tm.value_date<=? AND ta.agency_id IS NULL
    GROUP BY tm.currency_code
  ) attributed GROUP BY currencyCode`,[f.asOf,f.agencyId,f.agencyId,f.agencyId,f.asOf,f.agencyId,f.asOf]);
}

async function centralUnattributedOutflows(f:FinancialFilters){
  return query<RowDataPacket[]>(`SELECT DISTINCT tm.currency_code currencyCode
    FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id
    WHERE ta.agency_id IS NULL AND tm.status='POSTED' AND tm.direction='OUT' AND tm.value_date<=?
      AND tm.account_id IN(
        SELECT r.treasury_account_id FROM operational_payment_routes r WHERE r.agency_id=? AND r.custody='CENTRAL'
        UNION SELECT otp.destination_account_id FROM operational_transfer_postings otp WHERE otp.agency_id=?
      )
      AND NOT (tm.source_type='PAYMENT_REFUND' AND EXISTS(
        SELECT 1 FROM payment_refunds pr JOIN invoices i ON i.id=pr.invoice_id
        WHERE pr.id=CAST(tm.source_id AS UNSIGNED) AND i.invoice_type IN('parts','workshop')))
      AND NOT (tm.source_type='PAYMENT_CANCELLATION' AND EXISTS(
        SELECT 1 FROM payment_cancellations pc JOIN invoices i ON i.id=pc.invoice_id
        WHERE pc.id=CAST(tm.source_id AS UNSIGNED) AND i.invoice_type IN('parts','workshop')))
      AND NOT EXISTS(SELECT 1 FROM sav_transit_recoveries sr WHERE sr.treasury_transfer_id=tm.transfer_id)
      AND NOT EXISTS(SELECT 1 FROM parts_transit_recoveries pr WHERE pr.treasury_transfer_id=tm.transfer_id)`,[f.asOf,f.agencyId,f.agencyId]);
}

export async function dashboard(r:Request){
 const f=await financialFilters(r,'treasury'),g=granularity(r.query.granularity),s=scope('ta',f),c=currency('ta',f),context=await resolveRequestAgencyContext(r);
 const [treasury,accounts,trends,sources,methods,agencies,bank,operationalTransit,centralFunds,unattributedOutflows,...optional]=await Promise.all([
  financialReport(r,'treasury'),
  query<RowDataPacket[]>(`SELECT ta.currency_code currencyCode,ta.account_type accountType,COUNT(*) accountCount,COALESCE(SUM(mv.balance),0) balance,COALESCE(SUM(res.reserved),0) reserved FROM treasury_accounts ta LEFT JOIN (SELECT account_id,SUM(IF(direction='IN',amount,-amount)) balance FROM treasury_movements WHERE status='POSTED' AND value_date<=? GROUP BY account_id) mv ON mv.account_id=ta.id LEFT JOIN (SELECT account_id,SUM(active_amount) reserved FROM treasury_reservations WHERE status='ACTIVE' GROUP BY account_id) res ON res.account_id=ta.id WHERE ${s.sql}${c.sql} GROUP BY ta.currency_code,ta.account_type ORDER BY ta.currency_code,ta.account_type`,[f.asOf,...s.params,...c.params]),
  query<RowDataPacket[]>(`SELECT ${bucket(g)} bucket,tm.currency_code currencyCode,COALESCE(SUM(CASE WHEN tm.transfer_id IS NULL AND tm.source_type<>'OPERATIONAL_TRANSFER' AND tm.direction='IN' THEN tm.amount ELSE 0 END),0) inflows,COALESCE(SUM(CASE WHEN tm.transfer_id IS NULL AND tm.source_type<>'OPERATIONAL_TRANSFER' AND tm.direction='OUT' THEN tm.amount ELSE 0 END),0) outflows,COUNT(CASE WHEN tm.transfer_id IS NULL AND tm.source_type<>'OPERATIONAL_TRANSFER' THEN 1 END) operationCount,COALESCE(SUM(CASE WHEN tm.direction='IN' THEN tm.amount ELSE -tm.amount END),0) netChange FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id WHERE tm.status='POSTED' AND tm.value_date>=? AND tm.value_date<DATE_ADD(?,INTERVAL 1 DAY) AND ${s.sql}${currency('tm',f).sql} GROUP BY bucket,tm.currency_code ORDER BY MIN(tm.value_date)`,[f.from,f.to,...s.params,...currency('tm',f).params]),
  query<RowDataPacket[]>(`SELECT tm.currency_code currencyCode,tm.direction,tm.source_type source,COUNT(*) operationCount,SUM(tm.amount) amount FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id WHERE tm.status='POSTED' AND tm.transfer_id IS NULL AND tm.value_date>=? AND tm.value_date<DATE_ADD(?,INTERVAL 1 DAY) AND ${s.sql}${currency('tm',f).sql} GROUP BY tm.currency_code,tm.direction,tm.source_type ORDER BY amount DESC`,[f.from,f.to,...s.params,...currency('tm',f).params]),
  query<RowDataPacket[]>(`SELECT tm.currency_code currencyCode,COALESCE(pm.name,'Non renseigné') label,COUNT(*) operationCount,SUM(tm.amount) amount FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id LEFT JOIN payment_methods pm ON pm.id=tm.payment_method_id WHERE tm.status='POSTED' AND tm.transfer_id IS NULL AND tm.source_type<>'OPERATIONAL_TRANSFER' AND tm.direction='IN' AND tm.value_date>=? AND tm.value_date<DATE_ADD(?,INTERVAL 1 DAY) AND ${s.sql}${currency('tm',f).sql} GROUP BY tm.currency_code,pm.id,pm.name ORDER BY amount DESC`,[f.from,f.to,...s.params,...currency('tm',f).params]),
  query<RowDataPacket[]>(`SELECT ta.currency_code currencyCode,ta.agency_id agencyId,COALESCE(a.name,'Comptes concession') agencyName,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.value_date<=? THEN IF(tm.direction='IN',tm.amount,-tm.amount) ELSE 0 END),0) balance,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.value_date>=? AND tm.value_date<DATE_ADD(?,INTERVAL 1 DAY) AND tm.transfer_id IS NULL AND tm.source_type<>'OPERATIONAL_TRANSFER' AND tm.direction='IN' THEN tm.amount ELSE 0 END),0) inflows,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.value_date>=? AND tm.value_date<DATE_ADD(?,INTERVAL 1 DAY) AND tm.transfer_id IS NULL AND tm.source_type<>'OPERATIONAL_TRANSFER' AND tm.direction='OUT' THEN tm.amount ELSE 0 END),0) outflows FROM treasury_accounts ta LEFT JOIN agencies a ON a.id=ta.agency_id LEFT JOIN treasury_movements tm ON tm.account_id=ta.id WHERE ${s.sql}${c.sql} GROUP BY ta.currency_code,ta.agency_id,a.name ORDER BY ta.currency_code,agencyName`,[f.asOf,f.from,f.to,f.from,f.to,...s.params,...c.params]),
  context.permissions.has('treasury.reconciliation.view')?query<RowDataPacket[]>(`SELECT ta.currency_code currencyCode,ta.id accountId,ta.name accountName,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.value_date<=? THEN IF(tm.direction='IN',tm.amount,-tm.amount) ELSE 0 END),0) erpBalance,(SELECT bs.closing_balance FROM bank_statements bs WHERE bs.account_id=ta.id AND bs.status='VALIDATED' ORDER BY bs.period_end DESC,bs.id DESC LIMIT 1) bankBalance,(SELECT bs.period_end FROM bank_statements bs WHERE bs.account_id=ta.id AND bs.status='VALIDATED' ORDER BY bs.period_end DESC,bs.id DESC LIMIT 1) lastStatementDate,(SELECT COUNT(*) FROM bank_statements bs WHERE bs.account_id=ta.id AND bs.status='DRAFT') pendingStatements,(SELECT COUNT(*) FROM bank_statement_lines bl JOIN bank_statements bs ON bs.id=bl.statement_id WHERE bs.account_id=ta.id AND bs.status='VALIDATED' AND NOT EXISTS(SELECT 1 FROM bank_reconciliations br WHERE br.statement_line_id=bl.id AND br.status='VALIDATED')) unmatchedLines FROM treasury_accounts ta LEFT JOIN treasury_movements tm ON tm.account_id=ta.id WHERE ta.account_type='BANK' AND ${s.sql}${c.sql} GROUP BY ta.id,ta.name,ta.currency_code ORDER BY ta.name`,[f.asOf,...s.params,...c.params]):Promise.resolve([] as RowDataPacket[]),
  query<RowDataPacket[]>(`SELECT otp.domain,otp.currency_code currencyCode,SUM(otp.amount) amount,COUNT(*) transferCount FROM operational_transfer_postings otp JOIN agencies a ON a.id=otp.agency_id WHERE otp.created_at<DATE_ADD(?,INTERVAL 1 DAY) AND (otp.decided_at IS NULL OR otp.decided_at>=DATE_ADD(?,INTERVAL 1 DAY)) AND (? IS NULL OR otp.agency_id=?) AND (? IS NULL OR otp.currency_code=?) AND a.concession_id=(SELECT concession_id FROM agencies WHERE id=?) GROUP BY otp.domain,otp.currency_code`,[f.asOf,f.asOf,f.agencyId,f.agencyId,f.currency,f.currency,f.actorAgencyId]),
  centralOperationalFunds(f),
  centralUnattributedOutflows(f),
  ...sections.map(section=>optionalReport(r,section)),
 ]);
 const transitByCurrency=new Map<string,number>();for(const row of operationalTransit)transitByCurrency.set(String(row.currencyCode),(transitByCurrency.get(String(row.currencyCode))??0)+Number(row.amount));
 const centralByCurrency=new Map<string,number>();for(const row of centralFunds)centralByCurrency.set(String(row.currencyCode),Number(row.amount));
 const incompleteCurrencies=new Set(unattributedOutflows.map(row=>String(row.currencyCode)));
 const consolidated=treasury.rows.map(row=>{const currencyCode=String(row.currencyCode),inTransit=transitByCurrency.get(currencyCode)??0,centralOperationalFunds=centralByCurrency.get(currencyCode)??0,centralAttributionIncomplete=incompleteCurrencies.has(currencyCode);return{...row,operationalTransit:inTransit,centralOperationalFunds,centralAttributionIncomplete,totalFunds:centralAttributionIncomplete?null:Number(row.closingBalance)+inTransit+centralOperationalFunds}});
 return{meta:{...treasury.meta,granularity:g,availableSections:sections.filter((_,i)=>optional[i]!=null)},treasury:consolidated,accounts:numeric(accounts),trends:numeric(trends),sources:numeric(sources),paymentMethods:numeric(methods),agencies:numeric(agencies),bank:numeric(bank),operationalTransit:numeric(operationalTransit),sections:Object.fromEntries(sections.map((name,i)=>[name,optional[i]?.rows??null]))};
}

export async function activities(r:Request,exporting=false){
 const f=await financialFilters(r,'treasury',exporting),s=scope('ta',f),page=Math.max(1,Number(r.query.page)||1),pageSize=exporting?Math.min(10000,Math.max(1,Number(r.query.limit)||10000)):Math.min(100,Math.max(10,Number(r.query.pageSize)||25)),search=String(r.query.search??'').trim().slice(0,100),source=String(r.query.source??'').trim().slice(0,64),params:unknown[]=[f.from,f.to,...s.params,...currency('tm',f).params],where=[`tm.value_date>=?`,`tm.value_date<DATE_ADD(?,INTERVAL 1 DAY)`,s.sql];if(f.currency)where.push('tm.currency_code=?');if(source){where.push('tm.source_type=?');params.push(source)}if(search){where.push('(tm.reference LIKE ? OR tm.description LIKE ? OR tm.source_id LIKE ?)');params.push(`%${search}%`,`%${search}%`,`%${search}%`)}
 const base=`FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id LEFT JOIN agencies a ON a.id=ta.agency_id LEFT JOIN users u ON u.id=tm.created_by WHERE ${where.join(' AND ')}`,[count,rows]=await Promise.all([query<RowDataPacket[]>(`SELECT COUNT(*) total ${base}`,params),query<RowDataPacket[]>(`SELECT tm.id,tm.created_at occurredAt,tm.value_date valueDate,tm.source_type eventType,tm.source_id sourceId,tm.reference,tm.description,tm.direction,tm.amount,tm.currency_code currencyCode,tm.status,tm.reversal_of_id reversalOfId,tm.transfer_id transferId,ta.id accountId,ta.name accountName,ta.agency_id agencyId,COALESCE(a.name,'Concession') agencyName,CONCAT_WS(' ',u.first_name,u.last_name) authorName ${base} ORDER BY tm.value_date DESC,tm.id DESC LIMIT ? OFFSET ?`,[...params,pageSize,(page-1)*pageSize])]);return{items:numeric(rows),page,pageSize,total:Number(count[0]?.total??0)};
}
