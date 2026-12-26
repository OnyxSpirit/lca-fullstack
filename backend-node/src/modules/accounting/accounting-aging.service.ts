import type { Request } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { query } from '../../config/database.js';
import { HttpError } from '../../shared/http-error.js';
import { cents } from './accounting-entry.service.js';

const date = (value: unknown) => {
  const text = String(value ?? new Date().toISOString().slice(0,10));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(`${text}T00:00:00Z`)))
    throw new HttpError(400,'Date de balance âgée invalide');
  return text;
};
const money = (value: bigint) => `${value / 100n}.${String(value % 100n).padStart(2,'0')}`;
const iso = (value: unknown) => value instanceof Date ? value.toISOString().slice(0,10) : String(value).slice(0,10);
type Pending = {lineId:string;dueDate:string;entryNumber:string;reference:string;remaining:bigint};

export async function agedBalance(r: Request) {
  const agencyId = String(r.agencyRbac?.activeAgencyId ?? ''), partyType = String(r.query.type ?? ''), asOf = date(r.query.asOf);
  if (!/^\d+$/.test(agencyId)) throw new HttpError(403,'Agence active requise');
  if (!['CUSTOMER','SUPPLIER'].includes(partyType)) throw new HttpError(400,'Type de tiers invalide');
  const rows = await query<RowDataPacket[]>(
    `SELECT l.id lineId,l.account_id accountId,a.number accountNumber,
      COALESCE(l.third_party_id,e.third_party_id) partyId,
      COALESCE(l.third_party_name,e.third_party_name) partyName,
      l.debit,l.credit,l.currency_code currencyCode,e.entry_number entryNumber,e.draft_reference reference,
      COALESCE(l.due_date,ci.due_date,si.due_date,e.accounting_date) dueDate
     FROM accounting_entry_lines l
     JOIN accounting_entries e ON e.id=l.entry_id
     JOIN accounting_accounts a ON a.id=l.account_id
     LEFT JOIN invoices ci ON e.source_type='INVOICE' AND ci.id=CAST(e.source_id AS UNSIGNED) AND ci.agency_id=e.agency_id
     LEFT JOIN supplier_invoices si ON e.source_type='SUPPLIER_INVOICE' AND si.id=CAST(e.source_id AS UNSIGNED) AND si.agency_id=e.agency_id
     WHERE e.agency_id=? AND e.accounting_date<=? AND e.status IN('POSTED','REVERSED') AND e.reversal_of_id IS NULL
       AND (e.status='POSTED' OR NOT EXISTS(SELECT 1 FROM accounting_entries rev WHERE rev.reversal_of_id=e.id AND rev.accounting_date<=?))
       AND a.account_class=4 AND COALESCE(l.third_party_type,e.third_party_type)=?
       AND COALESCE(l.third_party_id,e.third_party_id) IS NOT NULL
     ORDER BY l.account_id,partyId,l.id LIMIT 10001`,[agencyId,asOf,asOf,partyType]);
  if (rows.length > 10000) throw new HttpError(422,'La balance âgée dépasse 10 000 lignes ; réduire la période ou demander un export par lot');
  const ids=new Set(rows.map(row=>String(row.lineId)));
  const matches=rows.length?await query<RowDataPacket[]>(`SELECT m.debit_line_id debitLineId,m.credit_line_id creditLineId,m.amount
   FROM accounting_match_batches m
   WHERE m.agency_id=? AND m.created_at<DATE_ADD(?,INTERVAL 1 DAY)
     AND (m.undone_at IS NULL OR m.undone_at>=DATE_ADD(?,INTERVAL 1 DAY))
     AND (m.debit_line_id IN (${rows.map(()=>'?').join(',')}) OR m.credit_line_id IN (${rows.map(()=>'?').join(',')}))`,
   [agencyId,asOf,asOf,...rows.map(row=>row.lineId),...rows.map(row=>row.lineId)]):[];
  const matchedObligations=new Map<string,bigint>(),matchedSettlements=new Map<string,bigint>();
  for(const match of matches){const debitId=String(match.debitLineId),creditId=String(match.creditLineId);if(!ids.has(debitId)||!ids.has(creditId))continue;
   const obligationId=partyType==='CUSTOMER'?debitId:creditId,settlementId=partyType==='CUSTOMER'?creditId:debitId,value=cents(match.amount);
   matchedObligations.set(obligationId,(matchedObligations.get(obligationId)??0n)+value);
   matchedSettlements.set(settlementId,(matchedSettlements.get(settlementId)??0n)+value);
  }
  const groups = new Map<string,{accountId:string;accountNumber:string;partyId:string;partyName:string;currencyCode:string;obligations:Pending[];settlements:bigint}>();
  for (const row of rows) {
    const key = [row.accountId,row.partyId,row.currencyCode].join(':');
    let group = groups.get(key);
    if (!group) {group={accountId:String(row.accountId),accountNumber:String(row.accountNumber),partyId:String(row.partyId),partyName:String(row.partyName??''),currencyCode:String(row.currencyCode),obligations:[],settlements:0n};groups.set(key,group);}
    const obligation = partyType==='CUSTOMER' ? cents(row.debit) : cents(row.credit);
    const settlement = partyType==='CUSTOMER' ? cents(row.credit) : cents(row.debit);
    if (obligation>0n) group.obligations.push({lineId:String(row.lineId),dueDate:iso(row.dueDate),entryNumber:String(row.entryNumber??''),reference:String(row.reference??''),remaining:obligation-(matchedObligations.get(String(row.lineId))??0n)});
    group.settlements += settlement-(matchedSettlements.get(String(row.lineId))??0n);
  }
  const result:any[]=[];
  const totals=[0n,0n,0n,0n,0n];
  for (const group of groups.values()) {
    group.obligations.sort((a,b)=>a.dueDate.localeCompare(b.dueDate) || (BigInt(a.lineId)<BigInt(b.lineId)?-1:1));
    let settlement=group.settlements;
    for (const item of group.obligations) {
      const applied=settlement<item.remaining?settlement:item.remaining;
      item.remaining-=applied;settlement-=applied;
      if (item.remaining<=0n) continue;
      const days=Math.floor((Date.parse(`${asOf}T00:00:00Z`)-Date.parse(`${item.dueDate}T00:00:00Z`))/86400000);
      const bucket=days<=0?0:days<=30?1:days<=60?2:days<=90?3:4;
      totals[bucket]!+=item.remaining;
      result.push({accountId:group.accountId,accountNumber:group.accountNumber,partyId:group.partyId,partyName:group.partyName,currencyCode:group.currencyCode,lineId:item.lineId,entryNumber:item.entryNumber,reference:item.reference,dueDate:item.dueDate,daysOverdue:Math.max(0,days),balanceDue:money(item.remaining),bucket});
    }
  }
  return {asOf,partyType,items:result,totals:{notDue:money(totals[0]!),days1To30:money(totals[1]!),days31To60:money(totals[2]!),days61To90:money(totals[3]!),over90:money(totals[4]!),total:money(totals.reduce((sum,x)=>sum+x,0n))}};
}
