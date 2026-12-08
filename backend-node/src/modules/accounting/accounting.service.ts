import type { Request } from "express";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { query, transaction } from "../../config/database.js";
import { HttpError } from "../../shared/http-error.js";
import { writeAudit } from "../activity/audit-writer.js";

const id = (v: unknown) => {
  const x = String(v ?? "");
  if (!/^\d+$/.test(x)) throw new HttpError(400, "Identifiant invalide");
  return x;
};
const text = (v: unknown, name: string, max = 255) => {
  if (typeof v !== "string" || !v.trim() || v.trim().length > max)
    throw new HttpError(400, `${name} est invalide`);
  return v.trim();
};
const date = (v: unknown, name: string) => {
  const x = String(v ?? "");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(x) ||
    Number.isNaN(Date.parse(`${x}T00:00:00Z`))
  )
    throw new HttpError(400, `${name} doit être au format AAAA-MM-JJ`);
  return x;
};
const bool = (v: unknown) => v === true || v === 1 || v === "1";
const page = (r: Request) => {
  const p = Math.max(1, Number(r.query.page) || 1),
    size = Math.min(100, Math.max(1, Number(r.query.pageSize) || 10));
  return { p, size, offset: (p - 1) * size };
};
const globalAudit = (
  c: PoolConnection,
  r: Request,
  entityType: string,
  entityId: string,
  action: string,
  oldValues?: unknown,
  newValues?: unknown,
) =>
  writeAudit(c, r, {
    module: "accounting",
    entityType,
    entityId,
    action,
    oldValues,
    newValues,
    context: { mode: "GLOBAL", note: "Référentiel comptable central LCA" },
  });
const duplicate = (e: unknown, message: string) => {
  if (
    e &&
    typeof e === "object" &&
    "code" in e &&
    String(e.code) === "ER_DUP_ENTRY"
  )
    throw new HttpError(409, message);
  throw e;
};

export async function accounts(r: Request) {
  const { p, size, offset } = page(r),
    where = ["TRUE"],
    params: unknown[] = [];
  if (r.query.search) {
    where.push("(a.number LIKE ? OR a.label LIKE ?)");
    params.push(`%${r.query.search}%`, `%${r.query.search}%`);
  }
  if (r.query.class) {
    where.push("a.account_class=?");
    params.push(Number(r.query.class));
  }
  if (r.query.type) {
    where.push("a.account_type=?");
    params.push(String(r.query.type));
  }
  if (r.query.status) {
    where.push("a.is_active=?");
    params.push(r.query.status === "active" ? 1 : 0);
  }
  if (r.query.postable === "true") where.push("a.is_postable=TRUE");
  const w = where.join(" AND "),
    [items, total] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT a.id,a.number,a.label,a.account_class accountClass,a.account_type accountType,a.is_reference isReference,a.is_postable isPostable,a.is_active isActive,a.parent_id parentId,p.number parentNumber,v.code referenceCode,a.updated_at updatedAt FROM accounting_accounts a JOIN accounting_reference_versions v ON v.id=a.reference_version_id LEFT JOIN accounting_accounts p ON p.id=a.parent_id WHERE ${w} ORDER BY LENGTH(a.number),a.number LIMIT ? OFFSET ?`,
        [...params, size, offset],
      ),
      query<RowDataPacket[]>(
        `SELECT COUNT(*) total FROM accounting_accounts a WHERE ${w}`,
        params,
      ),
    ]);
  return {
    items,
    page: p,
    pageSize: size,
    total: Number(total[0]?.total ?? 0),
  };
}
export async function accountById(accountId: string) {
  return (await query<RowDataPacket[]>(
    "SELECT a.id,a.number,a.label,a.account_class accountClass,a.account_type accountType,a.is_reference isReference,a.is_postable isPostable,a.is_active isActive,a.parent_id parentId,p.number parentNumber FROM accounting_accounts a LEFT JOIN accounting_accounts p ON p.id=a.parent_id WHERE a.id=?",
    [id(accountId)],
  ))[0] ?? null;
}
export async function exportAccounts(r: Request) {
  const where = ["TRUE"],
    params: unknown[] = [];
  if (r.query.search) {
    where.push("(a.number LIKE ? OR a.label LIKE ?)");
    params.push(`%${r.query.search}%`, `%${r.query.search}%`);
  }
  if (r.query.class) {
    where.push("a.account_class=?");
    params.push(Number(r.query.class));
  }
  if (r.query.type) {
    where.push("a.account_type=?");
    params.push(String(r.query.type));
  }
  if (r.query.status) {
    where.push("a.is_active=?");
    params.push(r.query.status === "active" ? 1 : 0);
  }
  return query<RowDataPacket[]>(
    `SELECT a.id,a.number,a.label,a.account_class accountClass,a.account_type accountType,a.is_reference isReference,a.is_postable isPostable,a.is_active isActive,a.parent_id parentId,p.number parentNumber,v.code referenceCode,a.updated_at updatedAt FROM accounting_accounts a JOIN accounting_reference_versions v ON v.id=a.reference_version_id LEFT JOIN accounting_accounts p ON p.id=a.parent_id WHERE ${where.join(" AND ")} ORDER BY LENGTH(a.number),a.number`,
    params,
  );
}
export async function accountHistory(accountId: string) {
  id(accountId);
  return query<RowDataPacket[]>(
    "SELECT id,action,old_values oldValues,new_values newValues,created_at createdAt,user_id userId FROM audit_logs WHERE module='accounting' AND entity_type='accounting_account' AND entity_id=? ORDER BY id DESC LIMIT 100",
    [accountId],
  );
}
export async function createAccount(r: Request, b: any) {
  const number = text(b.number, "Numéro", 20);
  if (!/^\d{2,20}$/.test(number))
    throw new HttpError(400, "Le numéro doit contenir entre 2 et 20 chiffres");
  const label = text(b.label, "Intitulé");
  const parentId = id(b.parentId);
  if (b.isPostable != null && typeof b.isPostable !== "boolean")
    throw new HttpError(400, "Choisissez Compte imputable ou Compte de regroupement");
  const postable = b.isPostable ?? true;
  try {
    return await transaction(async (c) => {
      const [parents] = await c.execute<RowDataPacket[]>(
          "SELECT id,reference_version_id,number,account_class,is_active FROM accounting_accounts WHERE id=? FOR UPDATE",
          [parentId],
        ),
        parent = parents[0];
      if (!parent || !parent.is_active)
        throw new HttpError(409, "Le compte parent est introuvable ou inactif");
      if (
        !number.startsWith(String(parent.number)) ||
        number === String(parent.number)
      )
        throw new HttpError(
          400,
          "Le numéro de subdivision doit prolonger le numéro du compte parent",
        );
      const [result] = await c.execute<any>(
        "INSERT INTO accounting_accounts(reference_version_id,parent_id,number,label,account_class,account_type,is_reference,is_postable,created_by) VALUES(?,?,?,?,?,IF(?<=5,'BALANCE_SHEET',IF(?<=8,'MANAGEMENT','SPECIAL')),FALSE,?,?)",
        [
          parent.reference_version_id,
          parentId,
          number,
          label,
          parent.account_class,
          parent.account_class,
          parent.account_class,
          postable,
          r.user!.sub,
        ],
      );
      await globalAudit(
        c,
        r,
        "accounting_account",
        String(result.insertId),
        "CREATE",
        null,
        { number, label, parentId, isPostable: postable },
      );
      return { id: String(result.insertId), number, label, isPostable: postable };
    });
  } catch (e) {
    return duplicate(e, "Un compte porte déjà ce numéro dans cette version");
  }
}
export async function updateAccount(r: Request, accountId: string, b: any) {
  id(accountId);
  return transaction(async (c) => {
    const [rows] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM accounting_accounts WHERE id=? FOR UPDATE",
        [accountId],
      ),
      old = rows[0];
    if (!old) throw new HttpError(404, "Compte comptable introuvable");
    if (old.is_reference && b.label != null)
      throw new HttpError(
        409,
        "L’intitulé d’un compte de référence est protégé",
      );
    if (b.isPostable != null && typeof b.isPostable !== "boolean")
      throw new HttpError(400, "Le caractère imputable doit être choisi explicitement");
    const label = b.label == null ? old.label : text(b.label, "Intitulé"),
      active = b.isActive == null ? Boolean(old.is_active) : bool(b.isActive),
      postable = b.isPostable == null ? Boolean(old.is_postable) : b.isPostable;
    if (old.is_reference && postable !== Boolean(old.is_postable))
      throw new HttpError(409, "Le caractère imputable d’un compte de référence est protégé");
    if (old.is_postable && !postable) {
      const dependencies: Array<[string,string]> = [
        ["SELECT 1 FROM accounting_entry_lines WHERE account_id=? LIMIT 1", "des écritures comptables"],
        ["SELECT 1 FROM accounting_scheme_lines l JOIN accounting_schemes s ON s.id=l.scheme_id WHERE l.account_id=? AND s.status='ACTIVE' LIMIT 1", "un schéma comptable actif"],
        ["SELECT 1 FROM accounting_treasury_mappings WHERE accounting_account_id=? AND is_active=TRUE LIMIT 1", "une liaison comptable active"],
        ["SELECT 1 FROM accounting_fixed_assets WHERE asset_account_id=? OR depreciation_account_id=? OR expense_account_id=? LIMIT 1", "une immobilisation comptable"],
      ];
      for (const [sql, description] of dependencies) {
        const [linked] = await c.execute<RowDataPacket[]>(sql, sql.includes("accounting_fixed_assets") ? [accountId,accountId,accountId] : [accountId]);
        if (linked.length) throw new HttpError(409, `Ce compte reste imputable car il est utilisé par ${description}.`);
      }
    }
    await c.execute(
      "UPDATE accounting_accounts SET label=?,is_active=?,is_postable=?,updated_by=? WHERE id=?",
      [label, active, postable, r.user!.sub, accountId],
    );
    await globalAudit(c, r, "accounting_account", accountId, "UPDATE", old, {
      label,
      isActive: active,
      isPostable: postable,
    });
    return { id: accountId, label, isActive: active, isPostable: postable };
  });
}
export async function importAccounts(r: Request, rows: any[]) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 5000)
    throw new HttpError(
      400,
      "Le fichier doit contenir entre 1 et 5 000 comptes",
    );
  return transaction(async (c) => {
    const [versions] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM accounting_reference_versions WHERE status='ACTIVE' ORDER BY effective_date DESC LIMIT 1",
      ),
      version = versions[0];
    if (!version) throw new HttpError(409, "Aucune version comptable active");
    let created = 0,
      updated = 0;
    for (const raw of rows) {
      const number = text(raw.number ?? raw.numero, "Numéro", 20),
        label = text(raw.label ?? raw.intitule, "Intitulé");
      if (!/^\d{1,20}$/.test(number))
        throw new HttpError(400, `Numéro invalide : ${number}`);
      const accountClass = Number(number[0]);
      if (accountClass < 1 || accountClass > 9)
        throw new HttpError(400, `Classe invalide : ${number}`);
      const [parentRows] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM accounting_accounts WHERE reference_version_id=? AND number=?",
        [version.id, number.slice(0, -1)],
      );
      const [result] = await c.execute<any>(
        "INSERT INTO accounting_accounts(reference_version_id,parent_id,number,label,account_class,account_type,is_reference,is_postable,created_by) VALUES(?,?,?,?,?,IF(?<=5,'BALANCE_SHEET',IF(?<=8,'MANAGEMENT','SPECIAL')),FALSE,?,?) ON DUPLICATE KEY UPDATE label=IF(is_reference,label,VALUES(label)),updated_by=VALUES(created_by)",
        [
          version.id,
          parentRows[0]?.id ?? null,
          number,
          label,
          accountClass,
          accountClass,
          accountClass,
          number.length > 1,
          r.user!.sub,
        ],
      );
      result.affectedRows === 1 ? created++ : updated++;
    }
    await globalAudit(
      c,
      r,
      "accounting_reference_version",
      String(version.id),
      "IMPORT",
      null,
      { created, updated, total: rows.length },
    );
    return { created, updated, total: rows.length };
  });
}

export async function fiscalYears() {
  return query<RowDataPacket[]>(
    "SELECT y.id,y.code,y.name,y.start_date startDate,y.end_date endDate,y.status,y.updated_at updatedAt,p.id periodId,p.period_number periodNumber,p.name periodName,p.start_date periodStart,p.end_date periodEnd,p.status periodStatus FROM accounting_fiscal_years y LEFT JOIN accounting_periods p ON p.fiscal_year_id=y.id ORDER BY y.start_date DESC,p.period_number",
  );
}
export async function createFiscalYear(r: Request, b: any) {
  const code = text(b.code, "Code", 30),
    name = text(b.name, "Intitulé", 160),
    start = date(b.startDate, "Date de début"),
    end = date(b.endDate, "Date de fin");
  if (start > end)
    throw new HttpError(400, "La date de fin doit suivre la date de début");
  try {
    return await transaction(async (c) => {
      const [overlap] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM accounting_fiscal_years WHERE start_date<=? AND end_date>=? LIMIT 1 FOR UPDATE",
        [end, start],
      );
      if (overlap[0])
        throw new HttpError(409, "Cet exercice chevauche un exercice existant");
      const [result] = await c.execute<any>(
        "INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,?,?,'DRAFT',?)",
        [code, name, start, end, r.user!.sub],
      );
      let cursor = new Date(`${start}T00:00:00Z`),
        limit = new Date(`${end}T00:00:00Z`),
        n = 1;
      while (cursor <= limit && n <= 13) {
        const first = cursor.toISOString().slice(0, 10),
          last = new Date(
            Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0),
          );
        if (last > limit) last.setTime(limit.getTime());
        await c.execute(
          "INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status,updated_by) VALUES(?,?,?, ?,?,'OPEN',?)",
          [
            result.insertId,
            n,
            `Période ${n}`,
            first,
            last.toISOString().slice(0, 10),
            r.user!.sub,
          ],
        );
        cursor = new Date(
          Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1),
        );
        n++;
      }
      await globalAudit(
        c,
        r,
        "accounting_fiscal_year",
        String(result.insertId),
        "CREATE",
        null,
        { code, name, start, end, periods: n - 1 },
      );
      return { id: String(result.insertId) };
    });
  } catch (e) {
    return duplicate(e, "Le code de l’exercice existe déjà");
  }
}
export async function fiscalYearStatus(
  r: Request,
  fiscalYearId: string,
  status: unknown,
) {
  id(fiscalYearId);
  const next = String(status);
  if (!["OPEN", "CLOSED"].includes(next))
    throw new HttpError(400, "Statut d’exercice invalide");
  return transaction(async (c) => {
    const [rows] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM accounting_fiscal_years WHERE id=? FOR UPDATE",
        [fiscalYearId],
      ),
      old = rows[0];
    if (!old) throw new HttpError(404, "Exercice comptable introuvable");
    if (old.status === next) return { id: fiscalYearId, status: next };
    if (next === "CLOSED") {
      const [periods] = await c.execute<RowDataPacket[]>(
        "SELECT COUNT(*) total,SUM(status='CLOSED') closed FROM accounting_periods WHERE fiscal_year_id=? FOR UPDATE",
        [fiscalYearId],
      );
      if (Number(periods[0]?.total) !== Number(periods[0]?.closed))
        throw new HttpError(
          409,
          "Toutes les périodes doivent être clôturées avant l’exercice",
        );
    }
    await c.execute(
      "UPDATE accounting_fiscal_years SET status=?,updated_by=? WHERE id=?",
      [next, r.user!.sub, fiscalYearId],
    );
    await globalAudit(
      c,
      r,
      "accounting_fiscal_year",
      fiscalYearId,
      next === "OPEN" ? "OPEN" : "CLOSE",
      old,
      { status: next },
    );
    return { id: fiscalYearId, status: next };
  });
}
export async function periodStatus(
  r: Request,
  periodId: string,
  status: unknown,
) {
  id(periodId);
  const next = String(status);
  if (!["OPEN", "CLOSED"].includes(next))
    throw new HttpError(400, "Statut de période invalide");
  return transaction(async (c) => {
    const [rows] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM accounting_periods WHERE id=? FOR UPDATE",
        [periodId],
      ),
      old = rows[0];
    if (!old) throw new HttpError(404, "Période introuvable");
    if (old.status === next) return { id: periodId, status: next };
    await c.execute(
      "UPDATE accounting_periods SET status=?,updated_by=? WHERE id=?",
      [next, r.user!.sub, periodId],
    );
    await globalAudit(
      c,
      r,
      "accounting_period",
      periodId,
      next === "CLOSED" ? "CLOSE" : "REOPEN",
      old,
      { status: next },
    );
    return { id: periodId, status: next };
  });
}

export async function journals(r: Request) {
  const { p, size, offset } = page(r),
    search = String(r.query.search ?? "");
  const items = await query<RowDataPacket[]>(
      "SELECT id,code,name,journal_type journalType,is_active isActive,updated_at updatedAt FROM accounting_journals WHERE (?='' OR code LIKE ? OR name LIKE ?) ORDER BY code LIMIT ? OFFSET ?",
      [search, `%${search}%`, `%${search}%`, size, offset],
    ),
    tot = await query<RowDataPacket[]>(
      "SELECT COUNT(*) total FROM accounting_journals WHERE (?='' OR code LIKE ? OR name LIKE ?)",
      [search, `%${search}%`, `%${search}%`],
    );
  return { items, page: p, pageSize: size, total: Number(tot[0]?.total ?? 0) };
}
export async function journalHistory(journalId: string) {
  id(journalId);
  return query<RowDataPacket[]>(
    "SELECT a.id,a.action,a.old_values oldValues,a.new_values newValues,a.created_at createdAt,a.user_id userId,u.first_name firstName,u.last_name lastName FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id WHERE a.module='accounting' AND a.entity_type='accounting_journal' AND a.entity_id=? ORDER BY a.id DESC LIMIT 100",
    [journalId],
  );
}
export async function saveJournal(
  r: Request,
  journalId: string | null,
  b: any,
) {
  const code = text(b.code, "Code", 12).toUpperCase();
  if (!/^[A-Z0-9_-]{2,12}$/.test(code))
    throw new HttpError(400, "Le code du journal est invalide");
  const name = text(b.name, "Intitulé", 160),
    kind = String(b.journalType);
  if (
    ![
      "SALES",
      "PURCHASES",
      "BANK",
      "CASH",
      "MISCELLANEOUS",
      "OPENING",
    ].includes(kind)
  )
    throw new HttpError(400, "Type de journal invalide");
  try {
    return await transaction(async (c) => {
      const [sameNames] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM accounting_journals WHERE LOWER(TRIM(name))=LOWER(TRIM(?)) AND id<>? LIMIT 1 FOR UPDATE",
        [name, journalId ?? 0],
      );
      if (sameNames[0])
        throw new HttpError(409, "Un journal porte déjà cet intitulé");
      if (journalId) {
        id(journalId);
        const [rows] = await c.execute<RowDataPacket[]>(
          "SELECT * FROM accounting_journals WHERE id=? FOR UPDATE",
          [journalId],
        );
        if (!rows[0]) throw new HttpError(404, "Journal introuvable");
        await c.execute(
          "UPDATE accounting_journals SET code=?,name=?,journal_type=?,is_active=?,updated_by=? WHERE id=?",
          [
            code,
            name,
            kind,
            b.isActive == null ? rows[0].is_active : bool(b.isActive),
            r.user!.sub,
            journalId,
          ],
        );
        await globalAudit(
          c,
          r,
          "accounting_journal",
          journalId,
          "UPDATE",
          rows[0],
          b,
        );
        return { id: journalId };
      }
      const [result] = await c.execute<any>(
        "INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,?,?,?)",
        [code, name, kind, true, r.user!.sub],
      );
      await globalAudit(
        c,
        r,
        "accounting_journal",
        String(result.insertId),
        "CREATE",
        null,
        b,
      );
      return { id: String(result.insertId) };
    });
  } catch (e) {
    const key = e && typeof e === "object" && "message" in e ? String(e.message) : "";
    return duplicate(e, key.includes("uq_accounting_journal_name") ? "Un journal porte déjà cet intitulé" : "Le code de journal existe déjà");
  }
}

export async function mappings(r:Request) {
  const agencyId=String(r.agencyRbac?.activeAgencyId??'');if(!agencyId)throw new HttpError(403,'Agence active requise');
  return query<RowDataPacket[]>(
    "SELECT m.id,m.effective_from effectiveFrom,m.effective_to effectiveTo,m.is_active isActive,m.agency_id agencyId,ag.name agencyName,t.id treasuryAccountId,t.name treasuryAccountName,t.account_type treasuryAccountType,t.currency_code currencyCode,a.id accountingAccountId,a.number accountingNumber,a.label accountingLabel FROM accounting_treasury_mappings m JOIN treasury_accounts t ON t.id=m.treasury_account_id JOIN agencies active_agency ON active_agency.id=? AND active_agency.concession_id=t.concession_id JOIN accounting_accounts a ON a.id=m.accounting_account_id LEFT JOIN agencies ag ON ag.id=m.agency_id WHERE (m.agency_id=? OR m.agency_id IS NULL) AND (t.agency_id=? OR t.agency_id IS NULL) ORDER BY m.is_active DESC,m.effective_from DESC,m.id DESC",
    [agencyId,agencyId,agencyId],
  );
}
export async function mappingHistory(r:Request,mappingId: string) {
  id(mappingId);
  const agencyId=String(r.agencyRbac?.activeAgencyId??'');if(!agencyId)throw new HttpError(403,'Agence active requise');
  const visible=await query<RowDataPacket[]>("SELECT m.id FROM accounting_treasury_mappings m JOIN treasury_accounts t ON t.id=m.treasury_account_id JOIN agencies active_agency ON active_agency.id=? AND active_agency.concession_id=t.concession_id WHERE m.id=? AND (m.agency_id=? OR m.agency_id IS NULL) AND (t.agency_id=? OR t.agency_id IS NULL)",[agencyId,mappingId,agencyId,agencyId]);
  if(!visible[0])throw new HttpError(404,'Liaison comptable introuvable dans cette agence');
  return query<RowDataPacket[]>(
    "SELECT a.id,a.action,a.old_values oldValues,a.new_values newValues,a.created_at createdAt,a.user_id userId,u.first_name firstName,u.last_name lastName FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id WHERE a.module='accounting' AND a.entity_type='accounting_mapping' AND a.entity_id=? ORDER BY a.id DESC LIMIT 100",
    [mappingId],
  );
}
export async function saveMapping(
  r: Request,
  mappingId: string | null,
  b: any,
) {
  const treasuryId = id(b.treasuryAccountId),
    accountId = id(b.accountingAccountId),
    agencyId = String(r.agencyRbac?.activeAgencyId??''),
    effective = date(b.effectiveFrom, "Date de prise d’effet");
  if(!agencyId||b.agencyId&&id(b.agencyId)!==agencyId)throw new HttpError(403,'Liaison hors agence active');
  return transaction(async (c) => {
    const [[treasury], [account], [agencies]] = await Promise.all([
      c.execute<RowDataPacket[]>(
        "SELECT id,account_type,agency_id,concession_id FROM treasury_accounts WHERE id=? AND is_active=TRUE",
        [treasuryId],
      ),
      c.execute<RowDataPacket[]>(
        "SELECT id,number,is_active,is_postable FROM accounting_accounts WHERE id=? FOR UPDATE",
        [accountId],
      ),
      c.execute<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=?',[agencyId]),
    ]);
    if (!treasury[0] || !account[0]?.is_active || !account[0]?.is_postable)
      throw new HttpError(
        409,
        "Les comptes sélectionnés doivent être actifs et le compte comptable imputable",
      );
    if (!String(account[0].number).startsWith("5"))
      throw new HttpError(
        409,
        "Un compte Treasury doit être lié à un compte comptable de classe 5",
      );
    if (!agencies[0]||String(treasury[0].concession_id)!==String(agencies[0].concession_id)||treasury[0].agency_id&&String(treasury[0].agency_id)!==agencyId)
      throw new HttpError(
        409,
        "L’agence de la liaison est incompatible avec le compte Treasury",
      );
    const [conflicts] = await c.execute<RowDataPacket[]>(
      "SELECT id FROM accounting_treasury_mappings WHERE treasury_account_id=? AND is_active=TRUE AND effective_from<=? AND (effective_to IS NULL OR effective_to>=?) AND id<>? FOR UPDATE",
      [treasuryId, effective, effective, mappingId ?? 0],
    );
    if (conflicts[0])
      throw new HttpError(
        409,
        "Une liaison active existe déjà pour ce compte et cette date",
      );
    if (mappingId) {
      id(mappingId);
      const [previous] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM accounting_treasury_mappings WHERE id=? FOR UPDATE",
        [mappingId],
      );
      if (!previous[0]) throw new HttpError(404, "Liaison comptable introuvable");
      if(String(previous[0].agency_id)!==agencyId)throw new HttpError(403,'Liaison hors agence active');
      await c.execute(
        "UPDATE accounting_treasury_mappings SET treasury_account_id=?,accounting_account_id=?,agency_id=?,effective_from=?,is_active=?,updated_by=? WHERE id=?",
        [
          treasuryId,
          accountId,
          agencyId,
          effective,
          b.isActive == null ? true : bool(b.isActive),
          r.user!.sub,
          mappingId,
        ],
      );
      await globalAudit(
        c,
        r,
        "accounting_mapping",
        mappingId,
        "UPDATE",
        previous[0],
        b,
      );
      return { id: mappingId };
    }
    const [result] = await c.execute<any>(
      "INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,is_active,created_by) VALUES(?,?,?,?,TRUE,?)",
      [treasuryId, accountId, agencyId, effective, r.user!.sub],
    );
    await globalAudit(
      c,
      r,
      "accounting_mapping",
      String(result.insertId),
      "CREATE",
      null,
      b,
    );
    return { id: String(result.insertId) };
  });
}
