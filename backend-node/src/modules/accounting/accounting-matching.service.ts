import type { Request } from 'express';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { query, transactionWithDeadlockRetry } from '../../config/database.js';
import { HttpError } from '../../shared/http-error.js';
import { writeAudit } from '../activity/audit-writer.js';
import { cents } from './accounting-entry.service.js';

const id = (value: unknown) => {
  const result = String(value ?? '');
  if (!/^\d+$/.test(result)) throw new HttpError(400, 'Identifiant invalide');
  return result;
};
const reason = (value: unknown) => {
  const result = String(value ?? '').trim();
  if (!result || result.length > 500) throw new HttpError(400, 'Motif obligatoire (500 caractères au maximum)');
  return result;
};
const agency = (r: Request) => {
  const result = String(r.agencyRbac?.activeAgencyId ?? '');
  if (!/^\d+$/.test(result)) throw new HttpError(403, 'Agence active requise');
  return result;
};
const money = (amount: bigint) => `${amount / 100n}.${String(amount % 100n).padStart(2, '0')}`;

async function lockedLine(c: PoolConnection, lineId: string) {
  const [rows] = await c.execute<RowDataPacket[]>(
    `SELECT l.id,l.account_id,l.agency_id,l.debit,l.credit,l.currency_code,
      COALESCE(l.third_party_type,e.third_party_type) party_type,
      COALESCE(l.third_party_id,e.third_party_id) party_id,
      e.status,e.source_type,a.account_class
     FROM accounting_entry_lines l
     JOIN accounting_entries e ON e.id=l.entry_id
     JOIN accounting_accounts a ON a.id=l.account_id
     WHERE l.id=? FOR UPDATE`, [lineId]);
  return rows[0];
}

export async function match(r: Request, body: any) {
  const debitId = id(body?.debitLineId), creditId = id(body?.creditLineId);
  if (debitId === creditId) throw new HttpError(422, 'Deux lignes distinctes sont nécessaires');
  const value = cents(body?.amount), motive = reason(body?.reason), agencyId = agency(r);
  if (value <= 0n) throw new HttpError(422, 'Le montant doit être positif');
  return transactionWithDeadlockRetry(async c => {
    // Lock order is stable across concurrent matching requests.
    const first = await lockedLine(c, BigInt(debitId) < BigInt(creditId) ? debitId : creditId);
    const second = await lockedLine(c, BigInt(debitId) < BigInt(creditId) ? creditId : debitId);
    const debit = String(first?.id) === debitId ? first : second;
    const credit = String(first?.id) === creditId ? first : second;
    if (!debit || !credit) throw new HttpError(404, 'Ligne comptable introuvable');
    if (String(debit.agency_id) !== agencyId || String(credit.agency_id) !== agencyId)
      throw new HttpError(403, 'Lettrage hors agence interdit');
    if (debit.status !== 'POSTED' || credit.status !== 'POSTED' || debit.source_type === 'REVERSAL' || credit.source_type === 'REVERSAL')
      throw new HttpError(409, 'Seules des écritures comptabilisées et non contrepassées peuvent être lettrées');
    if (Number(debit.account_class) !== 4 || Number(credit.account_class) !== 4 ||
        String(debit.account_id) !== String(credit.account_id) ||
        String(debit.currency_code) !== String(credit.currency_code) ||
        !['CUSTOMER','SUPPLIER'].includes(String(debit.party_type)) ||
        String(debit.party_type) !== String(credit.party_type) ||
        !debit.party_id || String(debit.party_id) !== String(credit.party_id) ||
        cents(debit.debit) === 0n || cents(credit.credit) === 0n)
      throw new HttpError(422, 'Compte, tiers, devise ou sens de ligne incompatibles');
    const [used] = await c.execute<RowDataPacket[]>(
      `SELECT debit_line_id debitId,credit_line_id creditId,amount FROM accounting_match_batches
       WHERE undone_at IS NULL AND (debit_line_id IN (?,?) OR credit_line_id IN (?,?))`,
      [debitId,creditId,debitId,creditId]);
    const debitUsed = used.reduce((sum, x) => sum + (String(x.debitId) === debitId ? cents(x.amount) : 0n), 0n);
    const creditUsed = used.reduce((sum, x) => sum + (String(x.creditId) === creditId ? cents(x.amount) : 0n), 0n);
    if (debitUsed + value > cents(debit.debit) || creditUsed + value > cents(credit.credit))
      throw new HttpError(409, 'Le montant dépasse le solde non lettré');
    const [insert] = await c.execute<any>(
      `INSERT INTO accounting_match_batches(agency_id,account_id,third_party_type,third_party_id,debit_line_id,credit_line_id,amount,reason,created_by)
       VALUES(?,?,?,?,?,?,?,?,?)`,
      [agencyId,debit.account_id,debit.party_type,debit.party_id,debitId,creditId,money(value),motive,r.user!.sub]);
    const batchId = String(insert.insertId);
    await writeAudit(c,r,{module:'accounting',entityType:'accounting_match',entityId:batchId,action:'MATCH',newValues:{debitId,creditId,amount:money(value),reason:motive},context:{mode:'EXPLICIT',agencyId}});
    return {id:batchId,amount:money(value),debitRemaining:money(cents(debit.debit)-debitUsed-value),creditRemaining:money(cents(credit.credit)-creditUsed-value)};
  });
}

export async function unmatch(r: Request, batchRaw: unknown, body: any) {
  const batchId = id(batchRaw), motive = reason(body?.reason), agencyId = agency(r);
  return transactionWithDeadlockRetry(async c => {
    const [rows] = await c.execute<RowDataPacket[]>('SELECT * FROM accounting_match_batches WHERE id=? FOR UPDATE',[batchId]);
    const batch = rows[0];
    if (!batch) throw new HttpError(404,'Lettrage introuvable');
    if (String(batch.agency_id) !== agencyId) throw new HttpError(403,'Délettrage hors agence interdit');
    if (batch.undone_at) throw new HttpError(409,'Ce lettrage est déjà annulé');
    await c.execute('UPDATE accounting_match_batches SET undone_by=?,undone_at=NOW(),undo_reason=? WHERE id=?',[r.user!.sub,motive,batchId]);
    await writeAudit(c,r,{module:'accounting',entityType:'accounting_match',entityId:batchId,action:'UNMATCH',oldValues:{amount:batch.amount},newValues:{reason:motive},context:{mode:'EXPLICIT',agencyId}});
    return {id:batchId,undone:true};
  });
}

export async function listMatches(r: Request) {
  const agencyId = agency(r), partyType = String(r.query.partyType ?? ''), partyId = String(r.query.partyId ?? '');
  if (partyType && !['CUSTOMER','SUPPLIER'].includes(partyType)) throw new HttpError(400,'Type de tiers invalide');
  return query<RowDataPacket[]>(
    `SELECT id,account_id accountId,third_party_type partyType,third_party_id partyId,debit_line_id debitLineId,
      credit_line_id creditLineId,amount,reason,created_at createdAt,undone_at undoneAt,undo_reason undoReason
     FROM accounting_match_batches WHERE agency_id=? AND (?='' OR third_party_type=?) AND (?='' OR third_party_id=?)
     ORDER BY id DESC LIMIT 500`,[agencyId,partyType,partyType,partyId,partyId]);
}
