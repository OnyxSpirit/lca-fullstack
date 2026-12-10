import type { Request } from "express";
import type {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import { query } from "../../config/database.js";
import { HttpError } from "../../shared/http-error.js";
import { emitToDomainAgenciesAndGlobals } from "../../realtime/socket.js";
import {
  assertPermission,
  type PermissionScope,
} from "../rbac/rbac.service.js";
import { writeAudit } from "../activity/audit-writer.js";
import { consumeReservation } from "./treasury-coverage.service.js";
import{withCurrentAgencyAuthorization}from'../rbac/agency-authorization.js';
import{formatDocumentAmount}from'../documents/document-money.js';
import {insertWithStableCode} from '../../shared/stable-code.js';
const treasuryTransaction=<T>(request:Request,work:(connection:PoolConnection)=>Promise<T>)=>withCurrentAgencyAuthorization(request,(connection)=>work(connection));

type Permission =
  | "treasury.view"
  | "treasury.account.manage"
  | "treasury.category.manage"
  | "treasury.transfer.create"
  | "treasury.receipt.create"
  | "treasury.disbursement.create"
  | "treasury.reverse";
const id = (v: unknown) => {
  const x = String(v ?? "");
  if (!/^[1-9]\d*$/.test(x)) throw new HttpError(400, "Identifiant invalide");
  return x;
};
const txt = (v: unknown, label: string, required = false, max = 255) => {
  const x = typeof v === "string" ? v.trim() : "";
  if (required && !x) throw new HttpError(400, `${label} obligatoire`);
  if (x.length > max) throw new HttpError(400, `${label} trop long`);
  return x || null;
};
const amount = (v: unknown) => {
  const x = Number(v);
  if (
    !Number.isFinite(x) ||
    x <= 0 ||
    x > 9999999999999.99 ||
    !/^\d+(?:\.\d{1,2})?$/.test(String(v))
  )
    throw new HttpError(
      400,
      "Montant strictement positif requis (2 décimales maximum)",
    );
  return x;
};
const date = (v: unknown) => {
  const x = String(v ?? "");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(x) ||
    Number.isNaN(Date.parse(`${x}T00:00:00Z`))
  )
    throw new HttpError(400, "Date de valeur invalide");
  return x;
};
const manualDate = (v: unknown) => {
  const x = date(v),
    parsed = new Date(`${x}T00:00:00Z`);
  if (
    parsed.toISOString().slice(0, 10) !== x ||
    x > new Date().toISOString().slice(0, 10)
  )
    throw new HttpError(
      400,
      "La date de valeur doit être une date réelle non future",
    );
  return x;
};
const requestId = (v: unknown) => {
  const x = String(v ?? "").toLowerCase();
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      x,
    )
  )
    throw new HttpError(400, "Identifiant de requête invalide");
  return x;
};
const scope = (r: Request, p: Permission) => r.rbac?.permissions.get(p);
async function actor(r: Request, c?: PoolConnection) {
  const sql =
      "SELECT a.id agency_id,a.concession_id,c.currency_code FROM agencies a JOIN concessions c ON c.id=a.concession_id WHERE a.id=?",
    rows = c
      ? (await c.execute<RowDataPacket[]>(sql, [r.user!.agencyId]))[0]
      : await query<RowDataPacket[]>(sql, [r.user!.agencyId]);
  if (!rows[0]) throw new HttpError(403, "Agence utilisateur introuvable");
  return rows[0];
}
function predicate(
  r: Request,
  p: Permission,
  alias = "a",
): { sql: string; params: any[] } {
  const s = scope(r, p);


  if (s === "AGENCY")
    return { sql: `${alias}.agency_id=?`, params: [r.user!.agencyId] };
  throw new HttpError(
    403,
    `Le scope OWN ne gouverne pas la trésorerie collective (${p})`,
  );
}
function categoryPredicate(
  r: Request,
  p: Permission,
  alias = "tc",
): { sql: string; params: any[] } {
  const s = scope(r, p);

  if (s === "AGENCY")
    return {
      sql: `${alias}.concession_id=(SELECT concession_id FROM agencies WHERE id=?)`,
      params: [r.user!.agencyId],
    };
  throw new HttpError(
    403,
    `Le scope OWN ne gouverne pas les catégories collectives (${p})`,
  );
}
async function audit(
  c: PoolConnection,
  r: Request,
  type: string,
  entityId: string,
  action: string,
  values: unknown,
) {
  await writeAudit(c, r, {
    module: "treasury",
    entityType: type,
    entityId,
    action,
    newValues: values,
  });
}
async function agencies(c: PoolConnection, concessionId: string) {
  const [rows] = await c.execute<RowDataPacket[]>(
    "SELECT id FROM agencies WHERE concession_id=?",
    [concessionId],
  );
  return rows.map((x) => String(x.id));
}
async function accountFor(
  c: PoolConnection,
  r: Request,
  value: unknown,
  p: Permission,
  lock = false,
) {
  const accountId = id(value),
    pred = predicate(r, p, "ta"),
    [rows] = await c.execute<RowDataPacket[]>(
      `SELECT ta.* FROM treasury_accounts ta WHERE ta.id=? AND ${pred.sql}${lock ? " FOR UPDATE" : ""}`,
      [accountId, ...pred.params],
    );
  if (!rows[0])
    throw new HttpError(
      404,
      "Compte de trésorerie introuvable dans ce périmètre",
    );
  return rows[0];
}
async function target(
  r: Request,
  p: Permission,
  agencyValue: unknown,
  concessionValue: unknown,
  c?: PoolConnection,
) {
  const a = await actor(r, c),
    s = scope(r, p);
  const activeAgency=String(r.agencyRbac?.activeAgencyId??a.agency_id);
  if (s === "OWN" || !s) throw new HttpError(403, "Scope collectif requis");
  let agencyId = agencyValue == null ? null : id(agencyValue),
    concessionId =
      concessionValue == null ? String(a.concession_id) : id(concessionValue);
  if (s === "AGENCY") {
    if(agencyId!=null&&agencyId!==activeAgency)throw new HttpError(403,'Agence hors du périmètre actif');
    agencyId=activeAgency;
    concessionId = String(a.concession_id);
  }

  if (agencyId) {
    const sql =
        "SELECT id,concession_id FROM agencies WHERE id=? AND is_active=TRUE",
      rows = c
        ? (await c.execute<RowDataPacket[]>(sql, [agencyId]))[0]
        : await query<RowDataPacket[]>(sql, [agencyId]);
    if (!rows[0] || String(rows[0].concession_id) !== concessionId)
      throw new HttpError(400, "Agence incompatible avec la concession");
  }
  return { agencyId, concessionId, currency: String(a.currency_code) };
}
const duplicate = (e: unknown) => {
  if ((e as { code?: string })?.code === "ER_DUP_ENTRY")
    throw new HttpError(409, "Code ou événement de trésorerie déjà utilisé");
  throw e;
};

export async function listAccounts(r: Request) {
  const p = predicate(r, "treasury.view", "ta");
  return query<RowDataPacket[]>(
    `SELECT ta.*,a.name agency_name,c.name concession_name,
      CASE WHEN EXISTS(SELECT 1 FROM operational_cash_boxes cb WHERE cb.treasury_account_id=ta.id AND cb.domain='SAV') OR EXISTS(SELECT 1 FROM sav_transit_accounts st WHERE st.treasury_account_id=ta.id) OR EXISTS(SELECT 1 FROM operational_payment_routes opr WHERE opr.treasury_account_id=ta.id AND opr.domain='SAV' AND opr.custody='SERVICE') THEN 'SAV'
        WHEN EXISTS(SELECT 1 FROM operational_cash_boxes cb WHERE cb.treasury_account_id=ta.id AND cb.domain='PARTS') OR EXISTS(SELECT 1 FROM parts_transit_accounts pt WHERE pt.treasury_account_id=ta.id) OR EXISTS(SELECT 1 FROM operational_payment_routes opr WHERE opr.treasury_account_id=ta.id AND opr.domain='PARTS' AND opr.custody='SERVICE') THEN 'PARTS' ELSE NULL END operational_domain,
      NOT(EXISTS(SELECT 1 FROM treasury_movements hx WHERE hx.account_id=ta.id) OR EXISTS(SELECT 1 FROM treasury_reservations hr WHERE hr.account_id=ta.id) OR EXISTS(SELECT 1 FROM treasury_account_mappings hf WHERE hf.treasury_account_id=ta.id) OR EXISTS(SELECT 1 FROM bank_statements hb WHERE hb.account_id=ta.id)) attachment_mutable,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.direction='IN' THEN tm.amount WHEN tm.status='POSTED' THEN -tm.amount ELSE 0 END),0) balance,COALESCE((SELECT SUM(tr.active_amount) FROM treasury_reservations tr WHERE tr.account_id=ta.id AND tr.status='ACTIVE'),0) reserved_amount,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.direction='IN' THEN tm.amount WHEN tm.status='POSTED' THEN -tm.amount ELSE 0 END),0)-COALESCE((SELECT SUM(tr.active_amount) FROM treasury_reservations tr WHERE tr.account_id=ta.id AND tr.status='ACTIVE'),0) available_balance FROM treasury_accounts ta JOIN concessions c ON c.id=ta.concession_id LEFT JOIN agencies a ON a.id=ta.agency_id LEFT JOIN treasury_movements tm ON tm.account_id=ta.id WHERE ${p.sql} AND NOT EXISTS(SELECT 1 FROM operational_cash_boxes removed WHERE removed.treasury_account_id=ta.id AND removed.is_deleted=TRUE) GROUP BY ta.id,a.name,c.name ORDER BY ta.is_active DESC,ta.name`,
    p.params,
  );
}
export async function accountTerritories(r: Request) {
  const granted = scope(r, "treasury.account.manage"), current = await actor(r);
  if (!granted || granted === "OWN") throw new HttpError(403, "Scope collectif requis");
  const concessions = await query<RowDataPacket[]>("SELECT id,name FROM concessions WHERE id=? AND is_active=TRUE", [current.concession_id]);
  if (!concessions.length) return { concessions: [], agencies: [] };
  const ids = concessions.map((x) => String(x.id));
  const placeholders = ids.map(() => "?").join(",");
  const agenciesRows = await query<RowDataPacket[]>(`SELECT id,name,concession_id FROM agencies WHERE is_active=TRUE AND concession_id IN (${placeholders}) AND id=? ORDER BY name`, [...ids,r.agencyRbac?.activeAgencyId??r.user!.agencyId]);
  return {
    concessions: concessions.map((x) => ({ id: String(x.id), name: String(x.name) })),
    agencies: agenciesRows.map((x) => ({ id: String(x.id), name: String(x.name), concessionId: String(x.concession_id) })),
  };
}
export async function getAccount(r: Request, value: unknown) {
  const p = predicate(r, "treasury.view", "ta"),
    rows = await query<RowDataPacket[]>(
      `SELECT ta.*,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.direction='IN' THEN tm.amount WHEN tm.status='POSTED' THEN -tm.amount ELSE 0 END),0) balance FROM treasury_accounts ta LEFT JOIN treasury_movements tm ON tm.account_id=ta.id WHERE ta.id=? AND ${p.sql} GROUP BY ta.id`,
      [id(value), ...p.params],
    );
  if (!rows[0])
    throw new HttpError(
      404,
      "Compte de trésorerie introuvable dans ce périmètre",
    );
  return rows[0];
}
export async function createAccount(r: Request, b: any) {
  if (b?.attachmentType != null && b.attachmentType !== 'AGENCY')
    throw new HttpError(400, "Un nouveau compte doit être rattaché à une agence");
  if (scope(r,'treasury.account.manage') !== 'AGENCY')
    throw new HttpError(403, "Le scope AGENCY est requis pour gérer un compte");
  const t = await target(
      r,
      "treasury.account.manage",
      b?.agencyId ?? r.agencyRbac?.activeAgencyId ?? r.user!.agencyId,
      null,
    ),
    type = String(b?.accountType ?? "");
  if (!["CASH", "BANK", "OTHER"].includes(type))
    throw new HttpError(400, "Type de compte invalide");
  const currency = String(b?.currencyCode ?? t.currency).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new HttpError(400, "Devise invalide");
  try {
    const result = await treasuryTransaction(r,async (c) => {
      const name=txt(b?.name, "Nom", true, 150)!;
      const {result:x,code:generatedCode}=await insertWithStableCode(async generated=>(await c.execute<ResultSetHeader>(
        "INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,description,account_type,currency_code,created_by) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          t.concessionId,
          t.agencyId,
          'AGENCY',
          generated,
          name,
          txt(b?.description, "Description", false, 1000),
          type,
          currency,
          r.user!.sub,
        ],
      ))[0],name,50);
      const accountId = String(x.insertId);
      if (b?.openingBalance != null) {
        const opening = amount(b.openingBalance),
          justification = txt(
            b?.openingJustification,
            "Justification du solde d’ouverture",
            true,
            1000,
          );
        await postMovement(c, {
          accountId,
          direction: "IN",
          amount: opening,
          currencyCode: currency,
          valueDate: date(b?.openingDate),
          description: justification!,
          reference: txt(b?.openingReference, "Référence", false, 150),
          sourceType: "OPENING_BALANCE",
          sourceId: accountId,
          eventType: "OPENED",
          createdBy: r.user!.sub,
        });
      }
      await audit(
        c,
        r,
        "treasury_account",
        accountId,
        "treasury.account.created",
        { ...t, attachmentType:'AGENCY', code:generatedCode, type, currency },
      );
      return { id: accountId, agencies: await agencies(c, t.concessionId) };
    });
    emitToDomainAgenciesAndGlobals('treasury',result.agencies, "treasury:account-updated", {
      id: result.id,
    });
    return { id: result.id };
  } catch (e) {
    duplicate(e);
  }
}
export async function updateAccount(r: Request, value: unknown, b: any) {
  const result = await treasuryTransaction(r,async (c) => {
    const a = await accountFor(c, r, value, "treasury.account.manage", true),
      name = txt(b?.name, "Nom", true, 150),
      description = txt(b?.description, "Description", false, 1000),
      type = String(b?.accountType ?? a.account_type),
      requestedAttachment = b?.attachmentType == null ? String(a.attachment_type ?? '') : String(b.attachmentType);
    await assertOrdinaryTreasuryAccount(c,String(a.id));
    if (!["CASH", "BANK", "OTHER"].includes(type))
      throw new HttpError(400, "Type de compte invalide");
    let nextAgency = a.agency_id == null ? null : String(a.agency_id), nextConcession = String(a.concession_id);
    if (requestedAttachment && (requestedAttachment !== String(a.attachment_type ?? '') || b?.agencyId != null || b?.concessionId != null)) {
      if (!['AGENCY','CONCESSION'].includes(requestedAttachment)) throw new HttpError(400,'Rattachement invalide');
      if (requestedAttachment === 'AGENCY' && (b?.agencyId == null || b.agencyId === '')) throw new HttpError(400,'Agence obligatoire pour un compte d’agence');
      if (requestedAttachment === 'CONCESSION' && b?.agencyId != null && b.agencyId !== '') throw new HttpError(400,'Une agence ne doit pas être renseignée pour un compte de concession');
      if (scope(r,'treasury.account.manage') !== 'AGENCY') throw new HttpError(403,'Le scope AGENCY est requis pour gérer un compte');
      const [history] = await c.execute<RowDataPacket[]>(`SELECT
        EXISTS(SELECT 1 FROM treasury_movements WHERE account_id=?) movements,
        EXISTS(SELECT 1 FROM treasury_reservations WHERE account_id=?) reservations,
        EXISTS(SELECT 1 FROM treasury_account_mappings WHERE treasury_account_id=?) mappings,
        EXISTS(SELECT 1 FROM bank_statements WHERE account_id=?) statements`,[a.id,a.id,a.id,a.id]);
      if (Object.values(history[0] ?? {}).some(Number)) throw new HttpError(409,'Le rattachement est verrouillé car le compte possède un historique ou un engagement financier');
      const next = await target(r,'treasury.account.manage',requestedAttachment==='AGENCY'?b?.agencyId:null,b?.concessionId,c);
      nextAgency=next.agencyId;nextConcession=next.concessionId;
    }
    await c.execute("UPDATE treasury_accounts SET name=?,description=?,account_type=?,attachment_type=?,agency_id=?,concession_id=? WHERE id=?",
      [name, description, type, requestedAttachment || null, nextAgency, nextConcession, a.id]);
    await audit(
      c,
      r,
      "treasury_account",
      String(a.id),
      "treasury.account.updated",
      { name, description, type, attachmentType: requestedAttachment || null, agencyId: nextAgency, concessionId: nextConcession },
    );
    return {
      id: String(a.id),
      agencies: await agencies(c, String(a.concession_id)),
    };
  });
  emitToDomainAgenciesAndGlobals('treasury',result.agencies, "treasury:account-updated", {
    id: result.id,
  });
  return { id: result.id };
}
export async function accountStatus(
  r: Request,
  value: unknown,
  isActive: unknown,
) {
  if (typeof isActive !== "boolean")
    throw new HttpError(400, "Statut invalide");
  const result = await treasuryTransaction(r,async (c) => {
    const a = await accountFor(c, r, value, "treasury.account.manage", true);
    await assertOrdinaryTreasuryAccount(c,String(a.id));
    await c.execute("UPDATE treasury_accounts SET is_active=? WHERE id=?", [
      isActive,
      a.id,
    ]);
    await audit(
      c,
      r,
      "treasury_account",
      String(a.id),
      "treasury.account.status",
      { isActive },
    );
    return {
      id: String(a.id),
      isActive,
      agencies: await agencies(c, String(a.concession_id)),
    };
  });
  emitToDomainAgenciesAndGlobals('treasury',result.agencies, "treasury:account-updated", {
    id: result.id,
    isActive,
  });
  return { id: result.id, isActive };
}
export async function listCategories(r: Request) {
  const p = categoryPredicate(r, "treasury.view");
  return query<RowDataPacket[]>(
    `SELECT tc.*,COUNT(tm.id) usage_count FROM treasury_categories tc LEFT JOIN treasury_movements tm ON tm.category_id=tc.id WHERE ${p.sql} GROUP BY tc.id ORDER BY tc.is_active DESC,tc.name`,
    p.params,
  );
}
async function categoryConcession(r: Request, requested: unknown) {
  const a = await actor(r),
    s = scope(r, "treasury.category.manage");
  if (s !== "AGENCY")
    throw new HttpError(403,"Le scope AGENCY est requis pour gérer les catégories");
  if (requested != null && requested !== "" && id(requested) !== String(a.concession_id))
    throw new HttpError(403,"Concession hors périmètre de l’agence active");
  return String(a.concession_id);
}
export async function createCategory(r: Request, b: any) {
  const concessionId = await categoryConcession(r, b?.concessionId),
    direction = String(b?.allowedDirection ?? "BOTH");
  if (!["IN", "OUT", "BOTH"].includes(direction))
    throw new HttpError(400, "Sens de catégorie invalide");
  try {
    return await treasuryTransaction(r,async (c) => {
      const name=txt(b?.name, "Nom", true, 150)!;
      const {result:x,code:generatedCode}=await insertWithStableCode(async generated=>(await c.execute<ResultSetHeader>(
        "INSERT INTO treasury_categories(concession_id,code,name,description,allowed_direction,created_by) VALUES(?,?,?,?,?,?)",
        [
          concessionId,
          generated,
          name,
          txt(b?.description, "Description", false, 1000),
          direction,
          r.user!.sub,
        ],
      ))[0],name,50);
      await audit(
        c,
        r,
        "treasury_category",
        String(x.insertId),
        "treasury.category.created",
        { direction, code:generatedCode },
      );
      return { id: String(x.insertId) };
    });
  } catch (e) {
    duplicate(e);
  }
}
export async function updateCategory(r: Request, value: unknown, b: any) {
  const concessionId = await categoryConcession(r, b?.concessionId),
    direction = String(b?.allowedDirection ?? "");
  if (!["IN", "OUT", "BOTH"].includes(direction))
    throw new HttpError(400, "Sens de catégorie invalide");
  return treasuryTransaction(r,async (c) => {
    const p =
        { sql: "concession_id=?", params: [concessionId] },
      [rows] = await c.execute<RowDataPacket[]>(
        `SELECT * FROM treasury_categories WHERE id=? AND ${p.sql} FOR UPDATE`,
        [id(value), ...p.params],
      ),
      category = rows[0];
    if (!category) throw new HttpError(404, "Catégorie introuvable");
    const name = txt(b?.name, "Nom", true, 150),
      description = txt(b?.description, "Description", false, 1000);
    await c.execute(
      "UPDATE treasury_categories SET name=?,description=?,allowed_direction=? WHERE id=?",
      [name, description, direction, category.id],
    );
    await audit(
      c,
      r,
      "treasury_category",
      String(category.id),
      "treasury.category.updated",
      { name, description, direction },
    );
    return { id: String(category.id) };
  });
}
export async function categoryStatus(
  r: Request,
  value: unknown,
  isActive: unknown,
) {
  if (typeof isActive !== "boolean")
    throw new HttpError(400, "Statut invalide");
  const concessionId = await categoryConcession(r, null);
  return treasuryTransaction(r,async (c) => {
    const p =
        { sql: "concession_id=?", params: [concessionId] },
      [rows] = await c.execute<RowDataPacket[]>(
        `SELECT * FROM treasury_categories WHERE id=? AND ${p.sql} FOR UPDATE`,
        [id(value), ...p.params],
      );
    if (!rows[0]) throw new HttpError(404, "Catégorie introuvable");
    await c.execute("UPDATE treasury_categories SET is_active=? WHERE id=?", [
      isActive,
      rows[0].id,
    ]);
    await audit(
      c,
      r,
      "treasury_category",
      String(rows[0].id),
      "treasury.category.status",
      { isActive },
    );
    return { id: String(rows[0].id), isActive };
  });
}
export type MovementInput = {
  accountId: string;
  direction: "IN" | "OUT";
  amount: number;
  currencyCode: string;
  categoryId?: string | null;
  valueDate: string;
  description: string;
  paymentMethodId?: string | null;
  reference?: string | null;
  counterparty?: string | null;
  sourceType: string;
  sourceId: string;
  eventType: string;
  transferId?: string | null;
  reversalOfId?: string | null;
  reservationId?: string | null;
  createdBy: string;
  allowInactiveAccount?: boolean;
  partsTransit?: boolean;
  operationalTransit?: boolean;
  allowInactiveCategory?: boolean;
  allowCategoryDirectionMismatch?: boolean;
};
export type TreasuryFaultPoint =
  | "TRANSFER_AFTER_OUT"
  | "TRANSFER_REVERSAL_AFTER_FIRST";
export type TreasuryFaultHook = (
  point: TreasuryFaultPoint,
) => void | Promise<void>;
async function assertOrdinaryTreasuryAccount(c:PoolConnection,accountId:string){
  const [box]=await c.execute<RowDataPacket[]>('SELECT id FROM operational_cash_boxes WHERE treasury_account_id=? FOR SHARE',[accountId]);
  if(box[0])throw new HttpError(409,'Ce compte appartient à une caisse de service');
  const [transit]=await c.execute<RowDataPacket[]>('SELECT agency_id FROM parts_transit_accounts WHERE treasury_account_id=? FOR SHARE',[accountId]);
  if(transit[0])throw new HttpError(409,'Ce compte est réservé aux opérations de la caisse de transit Magasin');
  const [sav]=await c.execute<RowDataPacket[]>('SELECT agency_id FROM sav_transit_accounts WHERE treasury_account_id=? FOR SHARE',[accountId]);
  if(sav[0])throw new HttpError(409,'Ce compte est réservé aux opérations de la caisse de transit SAV');
  const [operational]=await c.execute<RowDataPacket[]>("SELECT domain FROM operational_payment_routes WHERE treasury_account_id=? AND custody='SERVICE' AND is_active=TRUE LIMIT 1 FOR SHARE",[accountId]);
  if(operational[0])throw new HttpError(409,'Ce compte est réservé aux opérations d’une caisse de service');
}

export async function postMovement(c: PoolConnection, x: MovementInput) {
  const [rows] = await c.execute<RowDataPacket[]>(
      "SELECT ta.is_active,ta.currency_code,ta.attachment_type,tc.id category_id,tc.is_active category_active,tc.allowed_direction FROM treasury_accounts ta LEFT JOIN treasury_categories tc ON tc.id=? AND tc.concession_id=ta.concession_id WHERE ta.id=? FOR UPDATE",
      [x.categoryId ?? null, x.accountId],
    ),
    context = rows[0];
  if (!context) throw new HttpError(404, "Compte de trésorerie introuvable");
  if(!x.partsTransit&&!x.operationalTransit)await assertOrdinaryTreasuryAccount(c,x.accountId);
  if (!context.attachment_type)
    throw new HttpError(409, "Rattachement historique du compte à qualifier avant toute opération financière");
  if (!context.is_active && !x.allowInactiveAccount)
    throw new HttpError(409, "Compte de trésorerie inactif");
  if (String(context.currency_code) !== x.currencyCode)
    throw new HttpError(409, "Devise du mouvement incompatible avec le compte");
  if (x.categoryId != null) {
    if (!context.category_id)
      throw new HttpError(400, "Catégorie incompatible avec le compte");
    if (!context.category_active && !x.allowInactiveCategory)
      throw new HttpError(409, "Catégorie de trésorerie inactive");
    if (
      context.allowed_direction !== "BOTH" &&
      context.allowed_direction !== x.direction &&
      !x.allowCategoryDirectionMismatch
    )
      throw new HttpError(
        409,
        "Sens du mouvement incompatible avec la catégorie",
      );
  }
  if (x.direction === "OUT") {
    const [reservations] = await c.execute<RowDataPacket[]>(
      "SELECT id,active_amount FROM treasury_reservations WHERE account_id=? AND status='ACTIVE' ORDER BY id FOR UPDATE",
      [x.accountId],
    );
    const protectedAmount = reservations.reduce(
      (sum, row) =>
        sum +
        (x.reservationId != null && String(row.id) === String(x.reservationId)
          ? 0
          : Number(row.active_amount)),
      0,
    );
    const [balances] = await c.execute<RowDataPacket[]>(
      "SELECT COALESCE(SUM(CASE WHEN status='POSTED' AND direction='IN' THEN amount WHEN status='POSTED' THEN -amount ELSE 0 END),0) balance FROM treasury_movements WHERE account_id=?",
      [x.accountId],
    );
    const available = Number(balances[0]?.balance ?? 0) - protectedAmount;
    if (available < x.amount)
      throw new HttpError(
        409,
        `Liquidité non réservée insuffisante : disponible ${available.toFixed(2)}`,
      );
  }
  const [result] = await c.execute<ResultSetHeader>(
    "INSERT INTO treasury_movements(account_id,direction,amount,currency_code,category_id,value_date,description,payment_method_id,reference,counterparty,source_type,source_id,event_type,transfer_id,reversal_of_id,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [
      x.accountId,
      x.direction,
      x.amount,
      x.currencyCode,
      x.categoryId ?? null,
      x.valueDate,
      x.description,
      x.paymentMethodId ?? null,
      x.reference ?? null,
      x.counterparty ?? null,
      x.sourceType,
      x.sourceId,
      x.eventType,
      x.transferId ?? null,
      x.reversalOfId ?? null,
      x.createdBy,
    ],
  );
  return String(result.insertId);
}
type ManualDirection = "IN" | "OUT";
async function createManualOperation(
  r: Request,
  b: any,
  direction: ManualDirection,
) {
  const permission: Permission =
      direction === "IN"
        ? "treasury.receipt.create"
        : "treasury.disbursement.create",
    clientRequestId = requestId(b?.clientRequestId),
    value = amount(b?.amount),
    valueDate = manualDate(b?.valueDate),
    description = txt(b?.description, "Motif", true, 1000)!,
    categoryId = id(b?.categoryId),
    counterparty = txt(
      b?.counterparty,
      direction === "IN" ? "Provenance" : "Bénéficiaire",
      true,
      255,
    )!,
    handedTo =
      direction === "OUT"
        ? txt(b?.handedTo, "Personne recevant les fonds", false, 255)
        : null,
    reference = txt(b?.reference, "Référence", false, 150),
    paymentMethodId =
      b?.paymentMethodId == null || b.paymentMethodId === ""
        ? null
        : id(b.paymentMethodId);
  if (description.length < 3)
    throw new HttpError(400, "Le motif doit contenir au moins 3 caractères");
  if (counterparty.length < 2)
    throw new HttpError(
      400,
      `${direction === "IN" ? "Provenance" : "Bénéficiaire"} trop court`,
    );
  const result = await treasuryTransaction(r,async (c) => {
    const account = await accountFor(c, r, b?.accountId, permission, true);
    if (!account.is_active)
      throw new HttpError(409, "Compte de trésorerie inactif");
    const [existingRows] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM treasury_manual_operations WHERE created_by=? AND client_request_id=? FOR UPDATE",
        [r.user!.sub, clientRequestId],
      ),
      existing = existingRows[0];
    if (existing) {
      const same =
        String(existing.account_id) === String(account.id) &&
        existing.direction === direction &&
        Number(existing.amount) === value &&
        String(existing.category_id) === categoryId &&
        String(existing.value_date) === valueDate &&
        String(existing.description) === description &&
        String(existing.counterparty) === counterparty &&
        String(existing.handed_to ?? "") === String(handedTo ?? "") &&
        String(existing.reference ?? "") === String(reference ?? "") &&
        String(existing.payment_method_id ?? "") ===
          String(paymentMethodId ?? "");
      if (!same)
        throw new HttpError(
          409,
          "Cet identifiant de requête a déjà été utilisé avec un contenu différent",
        );
      const [movements] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM treasury_movements WHERE source_type=? AND source_id=? AND event_type='POSTED' FOR UPDATE",
        [
          direction === "IN" ? "MANUAL_RECEIPT" : "MANUAL_DISBURSEMENT",
          String(existing.id),
        ],
      );
      if (!movements[0])
        throw new HttpError(
          409,
          "Opération manuelle incohérente sans mouvement comptabilisé",
        );
      return {
        id: String(existing.id),
        movementId: String(movements[0].id),
        concessionId: String(existing.concession_id),
        duplicate: true,
      };
    }
    if (paymentMethodId) {
      const [methods] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM payment_methods WHERE id=? AND is_active=TRUE",
        [paymentMethodId],
      );
      if (!methods[0])
        throw new HttpError(400, "Moyen de paiement invalide ou inactif");
    }
    if (
      b?.currencyCode != null &&
      String(b.currencyCode).toUpperCase() !== String(account.currency_code)
    )
      throw new HttpError(409, "Devise incompatible avec le compte");
    if (direction === "OUT") {
      const [balanceRows] = await c.execute<RowDataPacket[]>(
        "SELECT COALESCE(SUM(CASE WHEN status='POSTED' AND direction='IN' THEN amount WHEN status='POSTED' THEN -amount ELSE 0 END),0)>=CAST(? AS DECIMAL(15,2)) sufficient FROM treasury_movements WHERE account_id=?",
        [value, account.id],
      );
      if (!Number(balanceRows[0]?.sufficient))
        throw new HttpError(409, "Solde disponible insuffisant");
    }
    const [created] = await c.execute<ResultSetHeader>(
        "INSERT INTO treasury_manual_operations(concession_id,agency_id,account_id,direction,amount,currency_code,category_id,value_date,description,payment_method_id,reference,counterparty,handed_to,client_request_id,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          account.concession_id,
          account.agency_id,
          account.id,
          direction,
          value,
          account.currency_code,
          categoryId,
          valueDate,
          description,
          paymentMethodId,
          reference,
          counterparty,
          handedTo,
          clientRequestId,
          r.user!.sub,
        ],
      ),
      operationId = String(created.insertId),
      movementId = await postMovement(c, {
        accountId: String(account.id),
        direction,
        amount: value,
        currencyCode: String(account.currency_code),
        categoryId,
        valueDate,
        description,
        paymentMethodId,
        reference,
        counterparty,
        sourceType:
          direction === "IN" ? "MANUAL_RECEIPT" : "MANUAL_DISBURSEMENT",
        sourceId: operationId,
        eventType: "POSTED",
        createdBy: r.user!.sub,
      });
    await audit(
      c,
      r,
      "treasury_manual_operation",
      operationId,
      direction === "IN"
        ? "treasury.manual_receipt.posted"
        : "treasury.manual_disbursement.posted",
      {
        movementId,
        accountId: String(account.id),
        amount: value,
        currencyCode: String(account.currency_code),
        categoryId,
        valueDate,
        clientRequestId,
      },
    );
    return {
      id: operationId,
      movementId,
      concessionId: String(account.concession_id),
      duplicate: false,
    };
  });
  if (!result.duplicate) {
    const targetAgencies = await query<RowDataPacket[]>(
      "SELECT id FROM agencies WHERE concession_id=?",
      [result.concessionId],
    );
    emitToDomainAgenciesAndGlobals('treasury',
      targetAgencies.map((x) => String(x.id)),
      "treasury:movement-posted",
      { id: result.movementId, manualOperationId: result.id },
    );
  }
  return {
    id: result.id,
    movementId: result.movementId,
    duplicate: result.duplicate,
  };
}
export const createManualReceipt = (r: Request, b: any) =>
  createManualOperation(r, b, "IN");
export const createManualDisbursement = (r: Request, b: any) =>
  createManualOperation(r, b, "OUT");
const budgetExpenseScope = (
  r: Request,
  s: PermissionScope | null,
  alias = "b",
) => {


  if (s === "AGENCY")
    return {
      sql: `${alias}.scope_type='agency' AND ${alias}.agency_id=?`,
      params: [r.user!.agencyId],
    };
  throw new HttpError(
    403,
    "Le scope OWN ou sans périmètre ne gouverne pas les dépenses budgétaires collectives",
  );
};
export async function assertBudgetExpenseApproved(value: unknown) {
  const expenseId = id(value),
    rows = await query<RowDataPacket[]>(
      "SELECT approval_status FROM budget_expenses WHERE id=?",
      [expenseId],
    );
  if (!rows[0]) throw new HttpError(404, "Dépense budgétaire introuvable");
  if (String(rows[0].approval_status) !== "approved")
    throw new HttpError(409, "Seule une dépense approuvée peut être décaissée");
}
export async function budgetExpenseDisburse(
  r: Request,
  value: unknown,
  b: any,
) {
  const expenseId = id(value),
    clientRequestId = requestId(b?.clientRequestId),
    sum = amount(b?.amount),
    valueDate = manualDate(b?.valueDate),
    description = txt(b?.description, "Motif", true, 1000)!,
    categoryId = id(b?.categoryId),
    beneficiary = txt(b?.beneficiary, "Bénéficiaire", true, 255)!,
    handedTo = txt(b?.handedTo, "Personne recevant les fonds", false, 255),
    reference = txt(b?.reference, "Référence", false, 150),
    paymentMethodId =
      b?.paymentMethodId == null || b.paymentMethodId === ""
        ? null
        : id(b.paymentMethodId),
    supplierInvoiceId =
      b?.supplierInvoiceId == null ? null : id(b.supplierInvoiceId),
    operationalDomain = b?.operationalDomain==null?null:String(b.operationalDomain),
    budgetScope = await assertPermission(r, "hr.expense.disburse");
  if(operationalDomain){
    if(!['SAV','PARTS'].includes(operationalDomain))throw new HttpError(400,'Service financier invalide');
    await assertPermission(r,operationalDomain==='SAV'?'service.transit.expense':'parts.transit.expense');
  }
  await assertPermission(r, "treasury.disbursement.create");
  if (description.length < 3)
    throw new HttpError(400, "Le motif doit contenir au moins 3 caractères");
  if (beneficiary.length < 2)
    throw new HttpError(400, "Bénéficiaire trop court");
  const result = await treasuryTransaction(r,async (c) => {
    const bp = budgetExpenseScope(r, budgetScope),
      [expenses] = await c.execute<RowDataPacket[]>(
        `SELECT e.*,b.scope_type,b.agency_id,b.concession_id,COALESCE(b.concession_id,ba.concession_id) target_concession_id,co.currency_code concession_currency FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id JOIN concessions co ON co.id=COALESCE(b.concession_id,ba.concession_id) WHERE e.id=? AND ${bp.sql} FOR UPDATE`,
        [expenseId, ...bp.params],
      ),
      expense = expenses[0];
    if (!expense)
      throw new HttpError(
        404,
        "Dépense budgétaire introuvable dans ce périmètre",
      );
    const account = await accountFor(
      c,
      r,
      b?.accountId,
      "treasury.disbursement.create",
      true,
    );
    if (!account.is_active)
      throw new HttpError(409, "Compte de trésorerie inactif");
    if (String(account.concession_id) !== String(expense.target_concession_id))
      throw new HttpError(
        409,
        "Compte Treasury incompatible avec la concession de la dépense",
      );
    if (expense.scope_type === 'agency' && !(
      (account.attachment_type === 'AGENCY' && String(account.agency_id) === String(expense.agency_id)) ||
      account.attachment_type === 'CONCESSION'
    )) throw new HttpError(409, 'Compte incompatible avec l’agence de la dépense');
    if (String(account.currency_code) !== String(expense.concession_currency))
      throw new HttpError(409, "Devise du compte incompatible avec la dépense");
    if(operationalDomain){
      if(!paymentMethodId||String(account.agency_id)!==String(r.agencyRbac?.activeAgencyId)||expense.scope_type!=='agency'||String(expense.agency_id)!==String(account.agency_id))throw new HttpError(409,'Dépense opérationnelle hors agence ou sans moyen de paiement');
      const [routes]=await c.execute<RowDataPacket[]>("SELECT id FROM operational_payment_routes WHERE agency_id=? AND domain=? AND payment_method_id=? AND treasury_account_id=? AND custody='SERVICE' AND is_active=TRUE FOR SHARE",[account.agency_id,operationalDomain,paymentMethodId,account.id]);
      if(!routes[0])throw new HttpError(409,'Ce compte ne détient pas les fonds du service pour ce moyen');
      const [available]=await c.execute<RowDataPacket[]>("SELECT COALESCE(SUM(CASE WHEN direction='IN' THEN amount ELSE -amount END),0) balance FROM treasury_movements WHERE account_id=? AND payment_method_id=? AND status='POSTED'",[account.id,paymentMethodId]);
      if(Math.round(Number(available[0]?.balance??0)*100)<Math.round(sum*100))throw new HttpError(409,'Fonds opérationnels insuffisants pour ce moyen');
    }
    const [existingRows] = await c.execute<RowDataPacket[]>(
        "SELECT * FROM budget_expense_disbursements WHERE created_by=? AND client_request_id=? FOR UPDATE",
        [r.user!.sub, clientRequestId],
      ),
      existing = existingRows[0];
    if (existing) {
      const same =
        String(existing.budget_expense_id) === expenseId &&
        String(existing.treasury_account_id) === String(account.id) &&
        Number(existing.amount) === sum &&
        String(existing.treasury_category_id) === categoryId &&
        String(existing.value_date) === valueDate &&
        String(existing.description) === description &&
        String(existing.beneficiary) === beneficiary &&
        String(existing.handed_to ?? "") === String(handedTo ?? "") &&
        String(existing.reference ?? "") === String(reference ?? "") &&
        String(existing.payment_method_id ?? "") ===
          String(paymentMethodId ?? "");
      if (!same)
        throw new HttpError(
          409,
          "Cet identifiant de requête a déjà été utilisé avec un contenu différent",
        );
      const [movements] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM treasury_movements WHERE source_type='BUDGET_EXPENSE_DISBURSEMENT' AND source_id=? AND event_type='POSTED' FOR UPDATE",
        [existing.id],
      );
      if (!movements[0])
        throw new HttpError(
          409,
          "Décaissement budgétaire incohérent sans mouvement comptabilisé",
        );
      return {
        id: String(existing.id),
        movementId: String(movements[0].id),
        expenseId,
        concessionId: String(expense.target_concession_id),
        duplicate: true,
      };
    }
    if (supplierInvoiceId) {
      const [invoices] = await c.execute<RowDataPacket[]>(
          "SELECT id,total,status,currency_code FROM supplier_invoices WHERE id=? AND budget_expense_id=? FOR UPDATE",
          [supplierInvoiceId, expenseId],
        ),
        invoice = invoices[0];
      if (!invoice || invoice.status !== "VALIDATED")
        throw new HttpError(
          409,
          "Facture fournisseur non validée ou imputation budgétaire incohérente",
        );
      if (String(invoice.currency_code) !== String(expense.concession_currency))
        throw new HttpError(
          409,
          "Devise de la facture incompatible avec la dépense",
        );
      const [debt] = await c.execute<RowDataPacket[]>(
        `SELECT COALESCE((SELECT SUM(amount) FROM supplier_credit_notes WHERE supplier_invoice_id=? AND status='VALIDATED'),0) credits,COALESCE((SELECT SUM(CASE WHEN reversal.id IS NULL THEN d.amount ELSE 0 END) FROM budget_expense_disbursements d JOIN treasury_movements original ON original.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(original.source_id AS UNSIGNED)=d.id AND original.event_type='POSTED' LEFT JOIN treasury_movements reversal ON reversal.reversal_of_id=original.id WHERE d.budget_expense_id=?),0) paid`,
        [supplierInvoiceId, expenseId],
      );
      if (
        sum >
        Number(invoice.total) -
          Number(debt[0]?.credits ?? 0) -
          Number(debt[0]?.paid ?? 0)
      )
        throw new HttpError(
          409,
          "Montant supérieur au solde fournisseur restant",
        );
    }
    if (paymentMethodId) {
      const [methods] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM payment_methods WHERE id=? AND is_active=TRUE",
        [paymentMethodId],
      );
      if (!methods[0])
        throw new HttpError(400, "Moyen de paiement invalide ou inactif");
    }
    const [netRows] = await c.execute<RowDataPacket[]>(
        `SELECT COALESCE(SUM(CASE WHEN reversal.id IS NULL THEN d.amount ELSE 0 END),0) net FROM budget_expense_disbursements d JOIN treasury_movements original ON original.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(original.source_id AS UNSIGNED)=d.id AND original.event_type='POSTED' LEFT JOIN treasury_movements reversal ON reversal.reversal_of_id=original.id WHERE d.budget_expense_id=?`,
        [expenseId],
      ),
      remaining = Number(expense.amount) - Number(netRows[0]?.net ?? 0);
    if (sum > remaining)
      throw new HttpError(409, "Montant supérieur au reste à décaisser");
    const [balanceRows] = await c.execute<RowDataPacket[]>(
      "SELECT COALESCE(SUM(CASE WHEN status='POSTED' AND direction='IN' THEN amount WHEN status='POSTED' THEN -amount ELSE 0 END),0)>=CAST(? AS DECIMAL(15,2)) sufficient FROM treasury_movements WHERE account_id=?",
      [sum, account.id],
    );
    if (!Number(balanceRows[0]?.sufficient))
      throw new HttpError(409, "Solde disponible insuffisant");
    const [created] = await c.execute<ResultSetHeader>(
        "INSERT INTO budget_expense_disbursements(budget_expense_id,treasury_account_id,amount,currency_code,treasury_category_id,payment_method_id,beneficiary,handed_to,reference,description,value_date,client_request_id,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          expenseId,
          account.id,
          sum,
          account.currency_code,
          categoryId,
          paymentMethodId,
          beneficiary,
          handedTo,
          reference,
          description,
          valueDate,
          clientRequestId,
          r.user!.sub,
        ],
      ),
      disbursementId = String(created.insertId),
      movementId = await postMovement(c, {
        accountId: String(account.id),
        direction: "OUT",
        amount: sum,
        currencyCode: String(account.currency_code),
        categoryId,
        valueDate,
        description,
        paymentMethodId,
        reference,
        counterparty: beneficiary,
        sourceType: "BUDGET_EXPENSE_DISBURSEMENT",
        sourceId: disbursementId,
        eventType: "POSTED",
        reservationId: b?.reservationId ?? null,
        createdBy: r.user!.sub,
        operationalTransit:Boolean(operationalDomain),
      });
    if(b?.providerPaymentSnapshot){const s=b.providerPaymentSnapshot;await c.execute('INSERT INTO provider_remuneration_payment_snapshots(provider_remuneration_id,budget_expense_disbursement_id,provider_payment_instrument_id,instrument_type,label_snapshot,masked_reference_snapshot,encrypted_payload_snapshot,payload_iv_snapshot,payload_tag_snapshot,key_version_snapshot,payment_reference,created_by)VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[s.remunerationId,disbursementId,s.instrumentId,s.instrumentType,s.label,s.maskedReference,s.encryptedPayload,s.iv,s.tag,s.keyVersion,reference,r.user!.sub])}
    await consumeReservation(
      c,
      r,
      b?.reservationId,
      expenseId,
      String(account.id),
      disbursementId,
      sum,
    );
    await audit(
      c,
      r,
      "budget_expense_disbursement",
      disbursementId,
      "budget.expense.disbursement.posted",
      {
        expenseId,
        movementId,
        accountId: String(account.id),
        amount: sum,
        currencyCode: String(account.currency_code),
        reservationId: b?.reservationId ?? null,
        supplierInvoiceId,
      },
    );
    return {
      id: disbursementId,
      movementId,
      expenseId,
      concessionId: String(expense.target_concession_id),
      duplicate: false,
    };
  });
  if (!result.duplicate) {
    const targetAgencies = await query<RowDataPacket[]>(
      "SELECT id FROM agencies WHERE concession_id=?",
      [result.concessionId],
    );
    emitToDomainAgenciesAndGlobals('treasury',
      targetAgencies.map((x) => String(x.id)),
      "treasury:movement-posted",
      {
        id: result.movementId,
        budgetExpenseId: result.expenseId,
        budgetExpenseDisbursementId: result.id,
      },
    );
  }
  return {
    id: result.id,
    movementId: result.movementId,
    duplicate: result.duplicate,
  };
}
export async function budgetExpenseDisbursements(r: Request, value: unknown) {
  const expenseId = id(value),
    s = await assertPermission(r, "hr.expense.view"),
    bp = budgetExpenseScope(r, s),
    [expense] = await query<RowDataPacket[]>(
      `SELECT e.id,e.amount,b.scope_type,b.agency_id,b.concession_id FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE e.id=? AND ${bp.sql}`,
      [expenseId, ...bp.params],
    );
  if (!expense)
    throw new HttpError(
      404,
      "Dépense budgétaire introuvable dans ce périmètre",
    );
  const rows = await query<RowDataPacket[]>(
      `SELECT d.*,tm.id movement_id,ta.name account_name,tc.name category_name,CONCAT_WS(' ',u.first_name,u.last_name) author_name,EXISTS(SELECT 1 FROM treasury_movements reversal WHERE reversal.reversal_of_id=tm.id) is_reversed FROM budget_expense_disbursements d JOIN treasury_movements tm ON tm.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(tm.source_id AS UNSIGNED)=d.id AND tm.event_type='POSTED' JOIN treasury_accounts ta ON ta.id=d.treasury_account_id JOIN treasury_categories tc ON tc.id=d.treasury_category_id LEFT JOIN users u ON u.id=d.created_by WHERE d.budget_expense_id=? ORDER BY d.created_at DESC,d.id DESC`,
      [expenseId],
    ),
    net = rows.reduce(
      (total, x) => total + (Number(x.is_reversed) ? 0 : Number(x.amount)),
      0,
    ),
    total = Number(expense.amount),
    remaining = Math.max(0, total - net),
    financialStatus =
      net === 0
        ? "NOT_DISBURSED"
        : remaining === 0
          ? "DISBURSED"
          : "PARTIALLY_DISBURSED";
  return {
    expenseAmount: total,
    disbursedAmount: net,
    remainingAmount: remaining,
    financialStatus,
    items: rows.map((x) => ({
      ...x,
      id: String(x.id),
      movement_id: String(x.movement_id),
      amount: Number(x.amount),
      is_reversed: Boolean(x.is_reversed),
    })),
  };
}
export async function journal(r: Request, q: any) {
  const p = predicate(r, "treasury.view", "ta"),
    page = Math.max(1, Number(q.page) || 1),
    pageSize = Math.min(100, Math.max(1, Number(q.pageSize) || 25)),
    where = [p.sql],
    params: any[] = [...p.params];
  for (const [field, column] of [
    ["accountId", "tm.account_id"],
    ["categoryId", "tm.category_id"],
    ["direction", "tm.direction"],
    ["sourceType", "tm.source_type"],
  ] as const)
    if (q[field]) {
      where.push(`${column}=?`);
      params.push(String(q[field]));
    }
  if (q.from) {
    where.push("tm.value_date>=?");
    params.push(date(q.from));
  }
  if (q.to) {
    where.push("tm.value_date<=?");
    params.push(date(q.to));
  }
  if (q.reference) {
    where.push("(tm.reference LIKE ? OR tm.source_id LIKE ?)");
    params.push(
      `%${String(q.reference).slice(0, 100)}%`,
      `%${String(q.reference).slice(0, 100)}%`,
    );
  }
  const clause = where.join(" AND "),
    [count] = await query<RowDataPacket[]>(
      `SELECT COUNT(*) total FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id WHERE ${clause}`,
      params,
    ),
    items = await query<RowDataPacket[]>(
      `SELECT tm.*,EXISTS(SELECT 1 FROM treasury_movements reversal WHERE reversal.reversal_of_id=tm.id) is_reversed,ta.name account_name,tc.name category_name,(SELECT d.budget_expense_id FROM budget_expense_disbursements d WHERE tm.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND d.id=CAST(tm.source_id AS UNSIGNED)) budget_expense_id,CONCAT_WS(' ',u.first_name,u.last_name) author_name FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id LEFT JOIN treasury_categories tc ON tc.id=tm.category_id LEFT JOIN users u ON u.id=tm.created_by WHERE ${clause} ORDER BY tm.value_date DESC,tm.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize],
    );
  return {
    items,
    page,
    pageSize,
    total: Number(count?.total ?? 0),
    totalPages: Math.ceil(Number(count?.total ?? 0) / pageSize),
  };
}
export async function journalExport(r: Request, q: any) {
  const scope = await assertPermission(r, "treasury.view"),
    p = predicate(r, "treasury.view", "ta"),
    where = [p.sql],
    params: any[] = [...p.params],
    criteria: Record<string, string> = {};
  for (const [field, column] of [
    ["accountId", "tm.account_id"],
    ["categoryId", "tm.category_id"],
    ["direction", "tm.direction"],
    ["sourceType", "tm.source_type"],
  ] as const)
    if (q[field]) {
      const value = String(q[field]);
      if (field === "direction" && !["IN", "OUT"].includes(value))
        throw new HttpError(400, "Sens invalide");
      where.push(`${column}=?`);
      params.push(value);
      criteria[field] = value;
    }
  if (q.from) {
    const value = date(q.from);
    where.push("tm.value_date>=?");
    params.push(value);
    criteria.from = value;
  }
  if (q.to) {
    const value = date(q.to);
    where.push("tm.value_date<=?");
    params.push(value);
    criteria.to = value;
  }
  if (criteria.from && criteria.to && criteria.from > criteria.to)
    throw new HttpError(400, "La date de début doit précéder la date de fin");
  if (q.reference) {
    const value = String(q.reference).trim().slice(0, 100);
    where.push("(tm.reference LIKE ? OR tm.source_id LIKE ?)");
    params.push(`%${value}%`, `%${value}%`);
    criteria.reference = value;
  }
  const rows = await query<RowDataPacket[]>(
    `SELECT tm.id,tm.value_date,tm.direction,tm.amount,tm.currency_code,tm.description,tm.reference,tm.source_type,tm.source_id,tm.event_type,tm.status,tm.reversal_of_id,ta.name account_name,tc.name category_name,pm.name payment_method_name,CONCAT_WS(' ',u.first_name,u.last_name) author_name,a.name agency_name,c.name concession_name,EXISTS(SELECT 1 FROM treasury_movements reversal WHERE reversal.reversal_of_id=tm.id) is_reversed FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id JOIN concessions c ON c.id=ta.concession_id LEFT JOIN agencies a ON a.id=ta.agency_id LEFT JOIN treasury_categories tc ON tc.id=tm.category_id LEFT JOIN payment_methods pm ON pm.id=tm.payment_method_id LEFT JOIN users u ON u.id=tm.created_by WHERE ${where.join(" AND ")} ORDER BY tm.value_date DESC,tm.id DESC`,
    params,
  );
  const [actor] = await query<RowDataPacket[]>(
    "SELECT concession_id FROM agencies WHERE id=?",
    [r.user!.agencyId],
  );
  await treasuryTransaction(r,async (connection) =>
    writeAudit(connection, r, {
      module: "treasury",
      entityType: "treasury_export",
      entityId: String(r.user!.sub),
      action: "treasury.journal.exported",
      newValues: {
        section: "journal_financier_normalise",
        criteria,
        rowCount: rows.length,
      },
      context:
        {
              mode: "EXPLICIT",
              agencyId: scope === "AGENCY" ? String(r.user!.agencyId) : null,
              concessionId: actor ? String(actor.concession_id) : null,
            },
    }),
  );
  return rows;
}
export async function movement(r: Request, value: unknown) {
  const p = predicate(r, "treasury.view", "ta"),
    rows = await query<RowDataPacket[]>(
      `SELECT tm.*,ta.name account_name,tc.name category_name FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id LEFT JOIN treasury_categories tc ON tc.id=tm.category_id WHERE tm.id=? AND ${p.sql}`,
      [id(value), ...p.params],
    );
  if (!rows[0]) throw new HttpError(404, "Mouvement introuvable");
  return rows[0];
}
export async function summary(r: Request, q: any) {
  const p = predicate(r, "treasury.view", "ta"),
    dateParams: any[] = [],
    dates = [] as string[];
  if (q.from) {
    dates.push("tm.value_date>=?");
    dateParams.push(date(q.from));
  }
  if (q.to) {
    dates.push("tm.value_date<=?");
    dateParams.push(date(q.to));
  }
  const extra = dates.length ? ` AND ${dates.join(" AND ")}` : "",
    rows = await query<RowDataPacket[]>(
      `SELECT ta.currency_code,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.transfer_id IS NULL AND tm.direction='IN' THEN tm.amount ELSE 0 END),0) total_in,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.transfer_id IS NULL AND tm.direction='OUT' THEN tm.amount ELSE 0 END),0) total_out,COALESCE(SUM(CASE WHEN tm.status='POSTED' AND tm.transfer_id IS NOT NULL AND tm.direction='OUT' THEN tm.amount ELSE 0 END),0) internal_transfers FROM treasury_accounts ta LEFT JOIN treasury_movements tm ON tm.account_id=ta.id${extra} WHERE ${p.sql} GROUP BY ta.currency_code ORDER BY ta.currency_code`,
      [...dateParams, ...p.params],
    );
  return { byCurrency: rows.map(row=>({currencyCode:String(row.currency_code),totalIn:Number(row.total_in),totalOut:Number(row.total_out),balance:Number(row.total_in)-Number(row.total_out),internalTransfers:Number(row.internal_transfers)})) };
}
export async function manualOptions() {
  return {
    paymentMethods: await query<RowDataPacket[]>(
      "SELECT id,name,code,requires_reference FROM payment_methods WHERE is_active=TRUE ORDER BY name",
    ),
  };
}
/** Poste les deux mouvements dans la transaction appelante, après verrouillage des comptes. */
export async function postTreasuryTransfer(
  c: PoolConnection,
  input: {
    source: RowDataPacket;
    destination: RowDataPacket;
    value: number;
    valueDate: string;
    description: string;
    reference?: string | null;
    actorId: string;
    partsTransit?: boolean;
    operationalTransit?: boolean;
    paymentMethodId?: string;
  },
  fault?: TreasuryFaultHook,
) {
  const {source, destination, value, valueDate, description, reference, actorId} = input;
  if (String(source.id) === String(destination.id))
    throw new HttpError(400, "Les comptes source et destination doivent être distincts");
  if (!source.is_active || !destination.is_active)
    throw new HttpError(409, "Les deux comptes doivent être actifs");
  if (!source.attachment_type || !destination.attachment_type)
    throw new HttpError(409, "Rattachement historique d’un compte à qualifier avant transfert");
  if (source.currency_code !== destination.currency_code)
    throw new HttpError(409, "Transfert inter-devise refusé sans moteur de change");
  if (String(source.concession_id) !== String(destination.concession_id))
    throw new HttpError(409, "Transfert inter-concessions interdit");

  const [balanceRows] = await c.execute<RowDataPacket[]>(
    "SELECT COALESCE((SELECT SUM(CASE WHEN status='POSTED' AND direction='IN' THEN amount WHEN status='POSTED' THEN -amount ELSE 0 END) FROM treasury_movements WHERE account_id=? FOR SHARE),0)-COALESCE((SELECT SUM(active_amount) FROM treasury_reservations WHERE account_id=? AND status='ACTIVE' FOR SHARE),0) available",
    [source.id, source.id],
  );
  const available = Number(balanceRows[0]?.available ?? 0);
  if (value > available)
    throw new HttpError(409, `Montant supérieur aux liquidités librement disponibles (${formatDocumentAmount(available,String(source.currency_code))})`);

  const [created] = await c.execute<ResultSetHeader>(
    "INSERT INTO treasury_transfers(source_account_id,destination_account_id,amount,currency_code,value_date,reference,description,created_by) VALUES(?,?,?,?,?,?,?,?)",
    [source.id, destination.id, value, source.currency_code, valueDate, reference ?? null, description, actorId],
  );
  const transferId = String(created.insertId);
  const movement = {
    amount: value,
    currencyCode: source.currency_code,
    valueDate,
    description,
    reference,
    sourceType: "TRANSFER",
    sourceId: transferId,
    transferId,
    createdBy: actorId,
    paymentMethodId: input.paymentMethodId,
    partsTransit: input.partsTransit,
    operationalTransit: input.operationalTransit,
  };
  await postMovement(c, {
    ...movement,
    accountId: String(source.id),
    direction: "OUT",
    eventType: "DEBIT",
  });
  await fault?.("TRANSFER_AFTER_OUT");
  await postMovement(c, {
    ...movement,
    accountId: String(destination.id),
    direction: "IN",
    eventType: "CREDIT",
  });
  return transferId;
}

export async function transfer(r: Request, b: any, fault?: TreasuryFaultHook) {
  const value = amount(b?.amount),
    valueDate = date(b?.valueDate),
    description = txt(b?.description, "Motif", true, 1000)!;
  try {
    const result = await treasuryTransaction(r,async (c) => {
      const ids = [id(b?.sourceAccountId), id(b?.destinationAccountId)].sort(
        (a, b) => Number(a) - Number(b),
      );
      await c.execute(
        `SELECT id FROM treasury_accounts WHERE id IN (?,?) ORDER BY id FOR UPDATE`,
        ids,
      );
      const source = await accountFor(
          c,
          r,
          b.sourceAccountId,
          "treasury.transfer.create",
        ),
        destination = await accountFor(
          c,
          r,
          b.destinationAccountId,
          "treasury.transfer.create",
        );
      const transferId = await postTreasuryTransfer(c, {
        source,
        destination,
        value,
        valueDate,
        description,
        reference: txt(b?.reference, "Référence", false, 150),
        actorId: r.user!.sub,
      }, fault);
      await audit(
        c,
        r,
        "treasury_transfer",
        transferId,
        "treasury.transfer.posted",
        {
          source: String(source.id),
          destination: String(destination.id),
          amount: value,
        },
      );
      return {
        id: transferId,
        agencies: await agencies(c, String(source.concession_id)),
      };
    });
    emitToDomainAgenciesAndGlobals('treasury',result.agencies, "treasury:movement-posted", {
      transferId: result.id,
    });
    return { id: result.id };
  } catch (e) {
    duplicate(e);
  }
}
export async function reverse(
  r: Request,
  value: unknown,
  b: any,
  fault?: TreasuryFaultHook,
) {
  const movementId = id(value),
    reason = txt(b?.reason, "Motif de contrepassation", true, 1000)!,
    valueDate = date(b?.valueDate);
  try {
    const result = await treasuryTransaction(r,async (c) => {
      const original = await accountForMovement(c, r, movementId, true);
      if (
        original.reversal_of_id ||
        original.source_type === "REVERSAL" ||
        original.source_type === "TRANSFER_REVERSAL"
      )
        throw new HttpError(
          409,
          "Une contre-écriture ne peut pas être contrepassée",
        );
      if(original.transfer_id&&original.source_type==='TRANSFER')
        return reverseTransfer(c,r,String(original.transfer_id),reason,valueDate,fault);
      if (original.status !== 'POSTED' || !['MANUAL_RECEIPT','MANUAL_DISBURSEMENT'].includes(String(original.source_type)) || original.transfer_id)
        throw new HttpError(409, 'Seules les entrées et sorties manuelles peuvent être contrepassées depuis le journal financier');
      const [manual]=await c.execute<RowDataPacket[]>(`SELECT id FROM treasury_manual_operations WHERE id=? AND account_id=? AND direction=? AND amount=? FOR UPDATE`,[original.source_id,original.account_id,original.direction,original.amount]);
      if(!manual[0]||original.source_type!==(original.direction==='IN'?'MANUAL_RECEIPT':'MANUAL_DISBURSEMENT'))
        throw new HttpError(409,'Le mouvement ne correspond pas à une opération manuelle vérifiée');
      const [previous]=await c.execute<RowDataPacket[]>('SELECT id FROM treasury_movements WHERE reversal_of_id=? LIMIT 1 FOR UPDATE',[movementId]);
      if(previous[0])throw new HttpError(409,'Ce mouvement a déjà été contrepassé');
      if (original.direction === "IN") {
        const [balanceRows] = await c.execute<RowDataPacket[]>(
          "SELECT COALESCE(SUM(CASE WHEN status='POSTED' AND direction='IN' THEN amount WHEN status='POSTED' THEN -amount ELSE 0 END),0)>=CAST(? AS DECIMAL(15,2)) sufficient FROM treasury_movements WHERE account_id=?",
          [original.amount, original.account_id],
        );
        if (!Number(balanceRows[0]?.sufficient))
          throw new HttpError(
            409,
            "Solde disponible insuffisant pour contrepasser cette entrée",
          );
      }
      const reversalId = await postMovement(c, {
        accountId: String(original.account_id),
        direction: original.direction === "IN" ? "OUT" : "IN",
        amount: Number(original.amount),
        currencyCode: String(original.currency_code),
        categoryId: original.category_id ? String(original.category_id) : null,
        valueDate,
        description: reason,
        reference: original.reference,
        sourceType: "REVERSAL",
        sourceId: movementId,
        eventType: "REVERSED",
        reversalOfId: movementId,
        createdBy: r.user!.sub,
        allowInactiveAccount: true,
        allowInactiveCategory: true,
        allowCategoryDirectionMismatch: true,
      });
      await audit(
        c,
        r,
        "treasury_movement",
        reversalId,
        "treasury.movement.reversed",
        { originalId: movementId, reason },
      );
      return {
        id: reversalId,
        originalId: movementId,
        agencies: await agencies(c, String(original.concession_id)),
      };
    });
    emitToDomainAgenciesAndGlobals('treasury',result.agencies, "treasury:movement-reversed", {
      id: result.id,
      originalId: result.originalId,
    });
    return { id: result.id, originalId: result.originalId };
  } catch (e) {
    duplicate(e);
  }
}
async function accountForMovement(
  c: PoolConnection,
  r: Request,
  movementId: string,
  lock = false,
) {
  const p = predicate(r, "treasury.reverse", "ta"),
    [rows] = await c.execute<RowDataPacket[]>(
      `SELECT tm.*,ta.concession_id FROM treasury_movements tm JOIN treasury_accounts ta ON ta.id=tm.account_id WHERE tm.id=? AND ${p.sql}${lock ? " FOR UPDATE" : ""}`,
      [movementId, ...p.params],
    );
  if (!rows[0]) throw new HttpError(404, "Mouvement introuvable");
  return rows[0];
}
async function reverseTransfer(
  c: PoolConnection,
  r: Request,
  transferId: string,
  reason: string,
  valueDate: string,
  fault?: TreasuryFaultHook,
) {
  const [initial] = await c.execute<RowDataPacket[]>(
      "SELECT * FROM treasury_transfers WHERE id=?",
      [transferId],
    ),
    candidate = initial[0];
  if (!candidate) throw new HttpError(404, "Transfert introuvable");
  if (candidate.reversal_of_id)
    throw new HttpError(
      409,
      "Une contre-écriture ne peut pas être contrepassée",
    );
  const ids = [
    String(candidate.source_account_id),
    String(candidate.destination_account_id),
  ].sort((a, b) => Number(a) - Number(b));
  await c.execute(
    "SELECT id FROM treasury_accounts WHERE id IN (?,?) ORDER BY id FOR UPDATE",
    ids,
  );
  const [transfers] = await c.execute<RowDataPacket[]>(
      "SELECT * FROM treasury_transfers WHERE id=? FOR UPDATE",
      [transferId],
    ),
    t = transfers[0];
  if (!t) throw new HttpError(404, "Transfert introuvable");
  if (t.reversal_of_id)
    throw new HttpError(
      409,
      "Une contre-écriture ne peut pas être contrepassée",
    );
  const source = await accountFor(
    c,
    r,
    t.source_account_id,
    "treasury.reverse",
  );
  await accountFor(c, r, t.destination_account_id, "treasury.reverse");
  const [created] = await c.execute<ResultSetHeader>(
      "INSERT INTO treasury_transfers(source_account_id,destination_account_id,amount,currency_code,value_date,description,reversal_of_id,created_by) VALUES(?,?,?,?,?,?,?,?)",
      [
        t.destination_account_id,
        t.source_account_id,
        t.amount,
        t.currency_code,
        valueDate,
        reason,
        t.id,
        r.user!.sub,
      ],
    ),
    newId = String(created.insertId),
    [movements] = await c.execute<RowDataPacket[]>(
      "SELECT * FROM treasury_movements WHERE transfer_id=? ORDER BY id FOR UPDATE",
      [t.id],
    );
  for (const [index, m] of movements.entries()) {
    await postMovement(c, {
      accountId: String(m.account_id),
      direction: m.direction === "IN" ? "OUT" : "IN",
      amount: Number(m.amount),
      currencyCode: String(m.currency_code),
      valueDate,
      description: reason,
      sourceType: "TRANSFER_REVERSAL",
      sourceId: newId,
      eventType: m.direction === "IN" ? "DEBIT" : "CREDIT",
      transferId: newId,
      reversalOfId: String(m.id),
      createdBy: r.user!.sub,
      allowInactiveAccount: true,
    });
    if (index === 0) await fault?.("TRANSFER_REVERSAL_AFTER_FIRST");
  }
  await audit(c, r, "treasury_transfer", newId, "treasury.transfer.reversed", {
    originalId: transferId,
    reason,
  });
  return {
    id: newId,
    originalId: transferId,
    agencies: await agencies(c, String(source.concession_id)),
  };
}
