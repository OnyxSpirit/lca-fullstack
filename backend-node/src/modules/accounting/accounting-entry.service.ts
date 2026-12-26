import type { Request } from "express";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { query, transactionWithDeadlockRetry } from "../../config/database.js";
import { HttpError } from "../../shared/http-error.js";
import { writeAudit } from "../activity/audit-writer.js";
import {onAssetEntryPosted,onAssetEntryReversed} from './accounting-asset-events.service.js';
type Line = {
  accountId: string;
  label: string;
  debit: string;
  credit: string;
  agencyId: string | null;
  dueDate: string | null;
};
const rid = (v: unknown) => {
  const x = String(v ?? "");
  if (!/^\d+$/.test(x)) throw new HttpError(400, "Identifiant invalide");
  return x;
};
const txt = (v: unknown, n: string, max = 255) => {
  if (typeof v !== "string" || !v.trim() || v.trim().length > max)
    throw new HttpError(400, `${n} est invalide`);
  return v.trim();
};
const day = (v: unknown) => {
  const x = String(v ?? "");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(x) ||
    Number.isNaN(Date.parse(`${x}T00:00:00Z`))
  )
    throw new HttpError(400, "La date comptable est invalide");
  return x;
};
const storedDay=(v:unknown)=>v instanceof Date?v.toISOString().slice(0,10):String(v).slice(0,10);
export const cents = (v: unknown) => {
  const x = String(v ?? "0").trim();
  if (!/^\d{1,17}(\.\d{1,2})?$/.test(x))
    throw new HttpError(
      422,
      "Chaque montant doit être positif, fini et limité à deux décimales",
    );
  const [a = "0", b = ""] = x.split(".");
  return BigInt(a) * 100n + BigInt((b + "00").slice(0, 2));
};
const amount = (v: unknown) => {
  const c = cents(v);
  return `${c / 100n}.${String(c % 100n).padStart(2, "0")}`;
};
const centsAmount = (c: bigint) =>
  `${c / 100n}.${String(c % 100n).padStart(2, "0")}`;
const displayCents = (value: bigint) => {
  const [whole, fraction] = centsAmount(value).split(".");
  return `${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}${fraction === "00" ? "" : `,${fraction}`} FCFA`;
};
async function selectedThirdParty(c:PoolConnection,agencyId:string,typeRaw:unknown,idRaw:unknown){
  if(!typeRaw&&!idRaw)return null;
  const type=String(typeRaw??''),partyId=rid(idRaw);
  if(type!=='CUSTOMER'&&type!=='SUPPLIER')throw new HttpError(400,'Type de tiers invalide');
  const[rows]=type==='CUSTOMER'
    ?await c.execute<RowDataPacket[]>("SELECT id,COALESCE(NULLIF(company_name,''),TRIM(CONCAT_WS(' ',first_name,last_name))) name FROM customers WHERE id=? AND agency_id=?",[partyId,agencyId])
    :await c.execute<RowDataPacket[]>('SELECT id,name FROM suppliers WHERE id=?',[partyId]);
  if(!rows[0])throw new HttpError(404,'Tiers comptable introuvable dans ce périmètre');
  return{type,id:partyId,name:String(rows[0].name)};
}
export function validateLines(raw: unknown): Line[] {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 200)
    throw new HttpError(
      422,
      "Une écriture doit contenir entre 2 et 200 lignes",
    );
  let debits = 0n,
    credits = 0n;
  const lines = raw.map((x: any, i) => {
    const debit = cents(x.debit),
      credit = cents(x.credit);
    if (debit > 0n === credit > 0n)
      throw new HttpError(
        422,
        `La ligne ${i + 1} doit comporter soit un débit, soit un crédit`,
      );
    debits += debit;
    credits += credit;
    return {
      accountId: rid(x.accountId),
      label: txt(x.label ?? `Ligne ${i + 1}`, "Libellé de ligne"),
      debit: amount(x.debit),
      credit: amount(x.credit),
      agencyId: x.agencyId ? rid(x.agencyId) : null,
      dueDate: x.dueDate == null || x.dueDate === '' ? null : day(x.dueDate),
    };
  });
  if (debits !== credits)
    throw new HttpError(
      422,
      `L’écriture est déséquilibrée : écart de ${displayCents(debits > credits ? debits - credits : credits - debits)}`,
    );
  return lines;
}
const scope = (r: Request, alias = "e") => {
  const p = r.rbac?.permissions.get("accounting.entry.view"),
    agency = String(r.agencyRbac?.activeAgencyId ?? "");
  return { sql: `${alias}.agency_id=?`, params: [agency] };
};
async function territory(
  r: Request,
  agencyId: string | null,
  permissionCode = "accounting.entry.create",
) {
  const permission = r.rbac?.permissions.get(permissionCode),
    activeAgency = String(r.agencyRbac?.activeAgencyId ?? "");
  if (!agencyId) {
    throw new HttpError(
      403,
      "Une écriture centrale exige une portée comptable centrale",
    );
    return;
  }
  if (permission === "AGENCY" && activeAgency === agencyId) return;
  throw new HttpError(403, "Cette agence n’est pas autorisée");
}
const audit = (
  c: PoolConnection,
  r: Request,
  id: string,
  action: string,
  oldValues?: unknown,
  newValues?: unknown,
  agencyId?: string | null,
) =>
  writeAudit(c, r, {
    module: "accounting",
    entityType: "accounting_entry",
    entityId: id,
    action,
    oldValues,
    newValues,
    context: agencyId
      ? { mode: "EXPLICIT", agencyId }
      : { mode: "GLOBAL", note: "Écriture comptable centrale" },
  });
async function assertContext(
  c: PoolConnection,
  journalId: string,
  periodId: string,
  date: string,
  lines: Line[],
) {
  const [journals] = await c.execute<RowDataPacket[]>(
    "SELECT id,code,is_active FROM accounting_journals WHERE id=?",
    [journalId],
  );
  const [periods] = await c.execute<RowDataPacket[]>(
    "SELECT p.*,y.status year_status FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE p.id=? FOR UPDATE",
    [periodId],
  );
  if (!journals[0]?.is_active)
    throw new HttpError(422, "Le journal comptable est introuvable ou inactif");
  const p = periods[0];
  if (!p || date < storedDay(p.start_date) || date > storedDay(p.end_date))
    throw new HttpError(
      422,
      "La date comptable n’appartient pas à la période sélectionnée",
    );
  if (p.status !== "OPEN" || p.year_status === "CLOSED")
    throw new HttpError(409, "Un brouillon exige une période ouverte et un exercice non clôturé");
  const ids = [...new Set(lines.map((x) => x.accountId))],
    [accounts] = await c.query<RowDataPacket[]>(
      `SELECT id,is_active,is_postable FROM accounting_accounts WHERE id IN(${ids.map(() => "?").join(",")}) FOR UPDATE`,
      ids,
    );
  if (
    accounts.length !== ids.length ||
    accounts.some((a) => !a.is_active || !a.is_postable)
  )
    throw new HttpError(
      422,
      "Toutes les lignes doivent utiliser des comptes actifs et imputables",
    );
  return { journal: journals[0], period: p };
}
async function replaceLines(c: PoolConnection, entryId: string, lines: Line[]) {
  await c.execute("DELETE FROM accounting_entry_lines WHERE entry_id=?", [
    entryId,
  ]);
  for (let i = 0; i < lines.length; i++) {
    const x = lines[i]!;
    await c.execute(
      "INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit,currency_code,due_date) VALUES(?,?,?,?,?,?,?,'XAF',?)",
      [entryId, i + 1, x.accountId, x.agencyId, x.label, x.debit, x.credit, x.dueDate],
    );
  }
}
export async function list(r: Request) {
  const page = Math.max(1, Number(r.query.page) || 1),
    size = Math.min(100, Math.max(10, Number(r.query.pageSize) || 10)),
    s = scope(r),
    where = [s.sql],
    params: any[] = [...s.params];
  for (const [k, col] of [
    ["status", "e.status"],
    ["journalId", "e.journal_id"],
    ["periodId", "e.period_id"],
    ["agencyId", "e.agency_id"],
  ] as const)
    if (r.query[k]) {
      where.push(`${col}=?`);
      params.push(String(r.query[k]));
    }
  if (r.query.search) {
    where.push(
      "(e.entry_number LIKE ? OR e.draft_reference LIKE ? OR e.label LIKE ? OR e.external_reference LIKE ?)",
    );
    params.push(...Array(4).fill(`%${String(r.query.search).slice(0, 100)}%`));
  }
  const base = `FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id JOIN accounting_periods p ON p.id=e.period_id LEFT JOIN agencies a ON a.id=e.agency_id WHERE ${where.join(" AND ")}`,
    [items, count, summary] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT e.id,e.entry_number entryNumber,e.draft_reference draftReference,e.label,e.accounting_date accountingDate,e.currency_code currencyCode,e.status,e.version,e.agency_id agencyId,a.name agencyName,j.code journalCode,j.name journalName,p.name periodName,e.created_at createdAt,e.posted_at postedAt,(SELECT SUM(debit) FROM accounting_entry_lines WHERE entry_id=e.id) totalDebit ${base} ORDER BY e.accounting_date DESC,e.id DESC LIMIT ? OFFSET ?`,
        [...params, size, (page - 1) * size],
      ),
      query<RowDataPacket[]>(`SELECT COUNT(*) total ${base}`, params),
      query<RowDataPacket[]>(
        `SELECT e.status,COUNT(*) total ${base} GROUP BY e.status`,
        params,
      ),
    ]);
  return {
    items,
    page,
    pageSize: size,
    total: Number(count[0]?.total ?? 0),
    summary: Object.fromEntries(
      summary.map((x) => [x.status, Number(x.total)]),
    ),
  };
}
export async function thirdParties(r:Request,typeRaw:unknown){
 const type=String(typeRaw??''),agencyId=String(r.agencyRbac?.activeAgencyId??'');
 if(type==='CUSTOMER')return query<RowDataPacket[]>("SELECT id,customer_code code,COALESCE(NULLIF(company_name,''),TRIM(CONCAT_WS(' ',first_name,last_name))) name FROM customers WHERE agency_id=? ORDER BY name LIMIT 500",[agencyId]);
 if(type==='SUPPLIER')return query<RowDataPacket[]>('SELECT id,code,name FROM suppliers WHERE is_active=TRUE ORDER BY name LIMIT 500');
 throw new HttpError(400,'Type de tiers invalide');
}
export async function detail(r: Request, entryId: string) {
  rid(entryId);
  const s = scope(r);
  const rows = await query<RowDataPacket[]>(
    `SELECT e.*,j.code journalCode,j.name journalName,p.name periodName,y.code fiscalYearCode,a.name agencyName FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id JOIN accounting_periods p ON p.id=e.period_id JOIN accounting_fiscal_years y ON y.id=e.fiscal_year_id LEFT JOIN agencies a ON a.id=e.agency_id WHERE e.id=? AND ${s.sql}`,
    [entryId, ...s.params],
  );
  if (!rows[0]) throw new HttpError(404, "Écriture comptable introuvable");
  const [lines, history] = await Promise.all([
    query<RowDataPacket[]>(
      "SELECT l.id,l.line_order lineOrder,l.account_id accountId,a.number accountNumber,a.label accountLabel,l.label,l.debit,l.credit,l.agency_id agencyId,l.due_date dueDate FROM accounting_entry_lines l JOIN accounting_accounts a ON a.id=l.account_id WHERE l.entry_id=? ORDER BY l.line_order",
      [entryId],
    ),
    query<RowDataPacket[]>(
      "SELECT action,old_values oldValues,new_values newValues,created_at createdAt,user_id userId FROM audit_logs WHERE module='accounting' AND entity_type='accounting_entry' AND entity_id=? ORDER BY id",
      [entryId],
    ),
  ]);
  return { ...rows[0], lines, history };
}
export async function exportRows(r: Request) {
  const s = scope(r);
  return query<RowDataPacket[]>(
    `SELECT e.entry_number entryNumber,e.draft_reference draftReference,e.accounting_date accountingDate,j.code journalCode,e.status,e.label entryLabel,a.name agencyName,l.line_order lineOrder,ac.number accountNumber,ac.label accountLabel,l.label lineLabel,l.debit,l.credit,e.currency_code currencyCode FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id LEFT JOIN agencies a ON a.id=e.agency_id JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts ac ON ac.id=l.account_id WHERE ${s.sql} ORDER BY e.accounting_date,e.id,l.line_order LIMIT 10000`,
    s.params,
  );
}
export async function saveInTransaction(c: PoolConnection, r: Request, entryId: string | null, b: any) {
  const journalId = rid(b.journalId),
    periodId = rid(b.periodId),
    accountingDate = day(b.accountingDate),
    label = txt(b.label, "Libellé"),
    reference = txt(b.reference, "Référence", 80),
    agencyId = b.agencyId ? rid(b.agencyId) : null,
    lines = validateLines(b.lines).map((x) => ({ ...x, agencyId }));
  if (String(b.currencyCode ?? "XAF") !== "XAF")
    throw new HttpError(
      422,
      "La comptabilisation en devise étrangère nécessite un taux validé et n’est pas encore autorisée",
    );
  await territory(
    r,
    agencyId,
    entryId ? "accounting.entry.update" : "accounting.entry.create",
  );
    const ctx = await assertContext(
      c,
      journalId,
      periodId,
      accountingDate,
      lines,
    );
    const thirdParty=await selectedThirdParty(c,String(agencyId),b.thirdPartyType,b.thirdPartyId);
    if (entryId) {
      rid(entryId);
      const [rows] = await c.execute<RowDataPacket[]>(
          "SELECT * FROM accounting_entries WHERE id=? FOR UPDATE",
          [entryId],
        ),
        old = rows[0];
      if (!old) throw new HttpError(404, "Écriture comptable introuvable");
      await territory(r, old.agency_id, "accounting.entry.update");
      if (old.status !== "DRAFT" || old.source_type !== "MANUAL")
        throw new HttpError(409, "Seul un brouillon manuel peut être modifié");
      if (Number(old.version) !== Number(b.version))
        throw new HttpError(
          409,
          "Le brouillon a été modifié par un autre utilisateur",
        );
      await c.execute(
        "UPDATE accounting_entries SET journal_id=?,fiscal_year_id=?,period_id=?,agency_id=?,draft_reference=?,label=?,accounting_date=?,external_reference=?,third_party_type=?,third_party_id=?,third_party_name=?,version=version+1 WHERE id=?",
        [
          journalId,
          ctx.period.fiscal_year_id,
          periodId,
          agencyId,
          reference,
          label,
          accountingDate,
          b.externalReference ?? null,
          thirdParty?.type??null,
          thirdParty?.id??null,
          thirdParty?.name??null,
          entryId,
        ],
      );
      await replaceLines(c, entryId, lines);
      await audit(
        c,
        r,
        entryId,
        "UPDATE",
        old,
        { reference, label, lineCount: lines.length },
        agencyId,
      );
      return { id: entryId, version: Number(old.version) + 1 };
    }
    const [result] = await c.execute<any>(
      "INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,draft_reference,label,accounting_date,currency_code,external_reference,third_party_type,third_party_id,third_party_name,source_type,source_id,source_key,created_by) VALUES(?,?,?,?,?,?,?,'XAF',?,?,?,?,'MANUAL',NULL,NULL,?)",
      [
        journalId,
        ctx.period.fiscal_year_id,
        periodId,
        agencyId,
        reference,
        label,
        accountingDate,
        b.externalReference ?? null,
        thirdParty?.type??null,
        thirdParty?.id??null,
        thirdParty?.name??null,
        r.user!.sub,
      ],
    );
    const newId = String(result.insertId);
    await replaceLines(c, newId, lines);
    await audit(
      c,
      r,
      newId,
      "CREATE",
      null,
      { reference, label, lineCount: lines.length },
      agencyId,
    );
    return { id: newId, version: 1 };
}
export async function save(r: Request, entryId: string | null, b: any) {
  return transactionWithDeadlockRetry(c => saveInTransaction(c, r, entryId, b));
}
export async function abandonDraft(r: Request, entryId: string, body: any) {
  rid(entryId);
  const reason = txt(body?.reason, "Motif d’abandon", 500);
  return transactionWithDeadlockRetry(async (c) => {
    const [rows] = await c.execute<RowDataPacket[]>(
      "SELECT * FROM accounting_entries WHERE id=? FOR UPDATE", [entryId],
    );
    const entry = rows[0];
    if (!entry) throw new HttpError(404, "Écriture comptable introuvable");
    await territory(r, entry.agency_id, "accounting.entry.update");
    if (entry.status !== "DRAFT" || entry.source_type !== "MANUAL")
      throw new HttpError(409, "Seul un brouillon manuel peut être abandonné");
    if (Number(entry.version) !== Number(body?.version))
      throw new HttpError(409, "Le brouillon a été modifié par un autre utilisateur");
    const [linkedAcquisitions] = await c.execute<RowDataPacket[]>(
      'SELECT movement_id FROM accounting_acquisition_decisions WHERE accounting_entry_id=? FOR UPDATE',
      [entryId],
    );
    await c.execute(
      "UPDATE accounting_entries SET status='CANCELLED',version=version+1 WHERE id=?",
      [entryId],
    );
    for(const linked of linkedAcquisitions)await writeAudit(c,r,{
      module:'accounting',entityType:'accounting_acquisition',entityId:String(linked.movement_id),
      action:'UNLINK_ENTRY',oldValues:{entryId},newValues:{entryId:null,reason},
      context:{mode:'EXPLICIT',agencyId:String(entry.agency_id)},
    });
    await c.execute(
      "UPDATE accounting_acquisition_decisions SET accounting_entry_id=NULL,linked_by=NULL,linked_at=NULL WHERE accounting_entry_id=?",
      [entryId],
    );
    await audit(c, r, entryId, "CANCEL", {status:entry.status,version:entry.version},
      {status:"CANCELLED",reason}, entry.agency_id);
    return {id:entryId,status:"CANCELLED",version:Number(entry.version)+1};
  });
}
async function lockedBalanced(c: PoolConnection, entryId: string) {
  const [sum] = await c.execute<RowDataPacket[]>(
      "SELECT COUNT(*) lineCount,CAST(COALESCE(SUM(debit),0) AS CHAR) debit,CAST(COALESCE(SUM(credit),0) AS CHAR) credit FROM accounting_entry_lines WHERE entry_id=?",
      [entryId],
    ),
    x = sum[0];
  if (
    !x ||
    Number(x.lineCount) < 2 ||
    cents(x.debit) !== cents(x.credit) ||
    cents(x.debit) === 0n
  )
    throw new HttpError(
      422,
      "L’écriture doit comporter au moins deux lignes et être équilibrée",
    );
  const [accounts] = await c.execute<RowDataPacket[]>(
    "SELECT a.id,a.is_active,a.is_postable FROM accounting_accounts a JOIN accounting_entry_lines l ON l.account_id=a.id WHERE l.entry_id=? FOR UPDATE",
    [entryId],
  );
  if (
    accounts.length !== Number(x.lineCount) ||
    accounts.some((a) => !a.is_active || !a.is_postable)
  )
    throw new HttpError(
      422,
      "Toutes les lignes doivent utiliser des comptes actifs et imputables",
    );
  return x;
}
export async function validate(r: Request, entryId: string) {
  rid(entryId);
  return transactionWithDeadlockRetry(async (c) => {
    const [rows] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM accounting_entries WHERE id=? FOR UPDATE",
        [entryId],
      ),
      e = rows[0];
    if (!e) throw new HttpError(404, "Écriture comptable introuvable");
    await territory(r, e.agency_id, "accounting.entry.validate");
    if (e.status !== "DRAFT")
      throw new HttpError(409, "Seul un brouillon peut être validé");
    await lockedBalanced(c, entryId);
    await c.execute(
      "UPDATE accounting_entries SET status='VALIDATED',validated_by=?,validated_at=NOW(),version=version+1 WHERE id=?",
      [r.user!.sub, entryId],
    );
    await audit(
      c,
      r,
      entryId,
      "VALIDATE",
      { status: e.status },
      { status: "VALIDATED" },
      e.agency_id,
    );
    return { id: entryId, status: "VALIDATED" };
  });
}
async function nextNumber(c: PoolConnection, e: RowDataPacket) {
  await c.execute(
    "INSERT INTO accounting_sequences(journal_id,fiscal_year_id,last_number) VALUES(?,?,0) ON DUPLICATE KEY UPDATE last_number=last_number",
    [e.journal_id, e.fiscal_year_id],
  );
  const [seq] = await c.execute<RowDataPacket[]>(
      "SELECT last_number FROM accounting_sequences WHERE journal_id=? AND fiscal_year_id=? FOR UPDATE",
      [e.journal_id, e.fiscal_year_id],
    ),
    next = Number(seq[0]!.last_number) + 1;
  await c.execute(
    "UPDATE accounting_sequences SET last_number=? WHERE journal_id=? AND fiscal_year_id=?",
    [next, e.journal_id, e.fiscal_year_id],
  );
  return `${e.journal_code}-${e.fiscal_year_code}-${String(next).padStart(6, "0")}`;
}
export async function post(r: Request, entryId: string) {
  rid(entryId);
  return transactionWithDeadlockRetry(async (c) => {
    const [rows] = await c.execute<RowDataPacket[]>(
        "SELECT e.*,j.code journal_code,y.code fiscal_year_code FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id JOIN accounting_fiscal_years y ON y.id=e.fiscal_year_id WHERE e.id=? FOR UPDATE",
        [entryId],
      ),
      e = rows[0];
    if (!e) throw new HttpError(404, "Écriture comptable introuvable");
    await territory(r, e.agency_id, "accounting.entry.post");
    if (e.status === "POSTED" || e.status === "REVERSED")
      return { id: entryId, status: e.status, entryNumber: e.entry_number };
    if (e.status !== "VALIDATED")
      throw new HttpError(
        409,
        "L’écriture doit être validée avant comptabilisation",
      );
    const [periods] = await c.execute<RowDataPacket[]>(
      "SELECT p.status,y.status year_status FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE p.id=? AND ? BETWEEN p.start_date AND p.end_date AND ? BETWEEN y.start_date AND y.end_date FOR UPDATE",
      [e.period_id,e.accounting_date,e.accounting_date],
    );
    if (periods[0]?.status !== "OPEN" || periods[0]?.year_status !== "OPEN")
      throw new HttpError(409, "L’exercice et la période comptables doivent être ouverts à la date de l’écriture");
    await lockedBalanced(c, entryId);
    await onAssetEntryPosted(c,r,e);
    const number = await nextNumber(c, e);
    await c.execute(
      "UPDATE accounting_entries SET status='POSTED',entry_number=?,posted_by=?,posted_at=NOW(),version=version+1 WHERE id=?",
      [number, r.user!.sub, entryId],
    );
    await audit(
      c,
      r,
      entryId,
      "POST",
      { status: e.status },
      { status: "POSTED", entryNumber: number },
      e.agency_id,
    );
    return { id: entryId, status: "POSTED", entryNumber: number };
  });
}
export async function reverse(r: Request, entryId: string, b: any) {
  rid(entryId);
  const reason = txt(b.reason, "Motif", 500),
    date = day(b.accountingDate);
  return transactionWithDeadlockRetry(async (c) => {
    const [rows] = await c.execute<RowDataPacket[]>(
        "SELECT e.*,j.code journal_code,y.code fiscal_year_code FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id JOIN accounting_fiscal_years y ON y.id=e.fiscal_year_id WHERE e.id=? FOR UPDATE",
        [entryId],
      ),
      e = rows[0];
    if (!e) throw new HttpError(404, "Écriture comptable introuvable");
    await territory(r, e.agency_id, "accounting.entry.reverse");
    const [regularizations] = await c.execute<RowDataPacket[]>(
      'SELECT planned_reversal_date FROM accounting_regularizations WHERE entry_id=? FOR UPDATE',[entryId]);
    if (regularizations[0] && date < storedDay(regularizations[0].planned_reversal_date))
      throw new HttpError(422, 'La contrepassation précède la date prévue de régularisation');
    if (e.status !== "POSTED")
      throw new HttpError(
        409,
        "Seule une écriture comptabilisée peut être contrepassée",
      );
    const [existing] = await c.execute<RowDataPacket[]>(
      "SELECT id FROM accounting_entries WHERE reversal_of_id=?",
      [entryId],
    );
    if (existing[0])
      throw new HttpError(409, "Cette écriture a déjà été contrepassée");
    await c.execute(
      `UPDATE accounting_match_batches m
       JOIN accounting_entry_lines l ON l.id=m.debit_line_id OR l.id=m.credit_line_id
       SET m.undone_by=?,m.undone_at=NOW(),m.undo_reason=?
       WHERE l.entry_id=? AND m.undone_at IS NULL`,
      [r.user!.sub,`Contrepassation : ${reason}`,entryId],
    );
    await onAssetEntryReversed(c,r,e);
    const [periods] = await c.execute<RowDataPacket[]>(
        "SELECT p.*,y.code fiscal_year_code FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE ? BETWEEN p.start_date AND p.end_date AND ? BETWEEN y.start_date AND y.end_date AND p.status='OPEN' AND y.status='OPEN' ORDER BY p.start_date LIMIT 1 FOR UPDATE",
        [date,date],
      ),
      p = periods[0];
    if (!p)
      throw new HttpError(
        409,
        "Aucune période ouverte ne couvre la date de contrepassation",
      );
    const [result] = await c.execute<any>(
      "INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,draft_reference,label,accounting_date,currency_code,status,source_type,third_party_type,third_party_id,third_party_name,reversal_of_id,reversal_reason,created_by,validated_by,posted_by,validated_at,posted_at) VALUES(?,?,?,?,?,?,?,?,'POSTED','REVERSAL',?,?,?,?,?,?, ?,?,NOW(),NOW())",
      [
        e.journal_id,
        p.fiscal_year_id,
        p.id,
        e.agency_id,
        `CP-${e.entry_number}`,
        `Contrepassation — ${e.label}`,
        date,
        e.currency_code,
        e.third_party_type,
        e.third_party_id,
        e.third_party_name,
        entryId,
        reason,
        r.user!.sub,
        r.user!.sub,
        r.user!.sub,
      ],
    );
    const reversalId = String(result.insertId);
    await c.execute(
      "INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit,currency_code,due_date,third_party_type,third_party_id,third_party_name) SELECT ?,line_order,account_id,agency_id,CONCAT('Contrepassation — ',label),credit,debit,currency_code,due_date,third_party_type,third_party_id,third_party_name FROM accounting_entry_lines WHERE entry_id=?",
      [reversalId, entryId],
    );
    const reverseEntry = {
        ...e,
        fiscal_year_id: p.fiscal_year_id,
        fiscal_year_code: p.fiscal_year_code,
      },
      number = await nextNumber(c, reverseEntry);
    await c.execute("UPDATE accounting_entries SET entry_number=? WHERE id=?", [
      number,
      reversalId,
    ]);
    await c.execute(
      "UPDATE accounting_entries SET status='REVERSED',reversed_by_id=?,reversal_reason=?,version=version+1 WHERE id=?",
      [reversalId, reason, entryId],
    );
    await audit(
      c,
      r,
      entryId,
      "REVERSE",
      { status: "POSTED" },
      { status: "REVERSED", reversalId, reason },
      e.agency_id,
    );
    return {
      id: entryId,
      status: "REVERSED",
      reversalId,
      reversalNumber: number,
    };
  });
}
