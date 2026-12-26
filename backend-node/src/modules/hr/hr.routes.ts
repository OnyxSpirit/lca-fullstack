import { Router, type Request } from "express";
import type {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import { query } from "../../config/database.js";
import { asyncHandler } from "../../middleware/error-handler.js";
import { requireAgencyPermission as requirePermission } from "../rbac/agency-authorization.js";
import { HttpError } from "../../shared/http-error.js";
import {
  emitToAgenciesAndGlobals,
  emitToAgencyAndGlobals,
} from "../../realtime/socket.js";
import {
  assertPermission,
  can,
  rbac,
  type PermissionScope,
} from "../rbac/rbac.service.js";
import { stockUnit } from "./hr-stock-validation.js";
import { getBusinessIdentity } from "../settings/setting-resolver.js";
import { renderEmployeeDocument } from "./employee-document.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { writeAudit } from "../activity/audit-writer.js";
import { notifyPermissions } from "../notifications/notification.service.js";
import { documentMultipart, type MultipartRequest } from "../documents/document-multipart.js";
import { readEmployeePhoto, removeEmployeePhoto, saveEmployeePhoto } from "./hr-employee-photo.js";
import { syncEmployeePersonnelIdentity } from "./personnel-identity.service.js";
import { nextHrReference } from "./hr-reference-sequence.js";

import {withCurrentAgencyAuthorization} from '../rbac/agency-authorization.js';
export const hrRouter = Router();
const hrTransaction=<T>(request:Request,work:(connection:PoolConnection)=>Promise<T>)=>withCurrentAgencyAuthorization(request,(connection)=>work(connection));
type Input = Record<string, unknown>;
const id = (v: unknown) => {
  const x = String(v ?? "");
  if (!/^\d+$/.test(x) || x === "0")
    throw new HttpError(400, "Identifiant invalide.");
  return x;
};
const text = (v: unknown, label: string, required = false, max = 190) => {
  const x = typeof v === "string" ? v.trim() : "";
  if (required && !x) throw new HttpError(400, `${label} obligatoire.`);
  if (x.length > max) throw new HttpError(400, `${label} trop long.`);
  return x || null;
};
const date = (v: unknown, label: string) => {
  const x = String(v ?? "");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(x) ||
    Number.isNaN(Date.parse(`${x}T00:00:00Z`))
  )
    throw new HttpError(400, `${label} invalide.`);
  return x;
};
const positive = (v: unknown, label: string, scale = 2) => {
  const raw = String(v ?? "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(raw))
    throw new HttpError(400, `${label} invalide.`);
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0)
    throw new HttpError(400, `${label} doit être supérieur à zéro.`);
  return n.toFixed(scale);
};
const nonNegative = (v: unknown, label: string, scale = 3) => {
  const raw = String(v ?? "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(raw))
    throw new HttpError(400, `${label} invalide.`);
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0)
    throw new HttpError(400, `${label} ne peut pas être négatif.`);
  return n.toFixed(scale);
};
const stockThreshold = (v: unknown) => {
  const value = nonNegative(v, "Seuil minimum");
  if (Number(value) > 99999999999.999)
    throw new HttpError(400, "Seuil minimum hors limites.");
  return value;
};
const categoryCode = (v: unknown) => {
  const value = String(v ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (!/^[A-Z0-9_]{1,50}$/.test(value))
    throw new HttpError(400, "Code catégorie invalide.");
  return value;
};
const optionalId = (v: unknown) => (v == null || v === "" ? null : id(v));
const pagination = (q: Input) => {
  const page = Math.max(1, Math.min(100000, Number(q.page) || 1)),
    pageSize = Math.max(1, Math.min(100, Number(q.pageSize) || 20));
  return { page, pageSize, offset: (page - 1) * pageSize };
};
const reportPeriod = (q: Input) => {
  const now = new Date(),
    defaultFrom = `${now.getUTCFullYear()}-01-01`,
    defaultTo = `${now.getUTCFullYear()}-12-31`,
    from = q.from == null ? defaultFrom : date(q.from, "Date de début"),
    to = q.to == null ? defaultTo : date(q.to, "Date de fin");
  if (from > to) throw new HttpError(400, "Période invalide.");
  return { from, to };
};
const andPredicates = (...values: { sql: string; params: any[] }[]) => ({
  sql: values.map((x) => `(${x.sql})`).join(" AND "),
  params: values.flatMap((x) => x.params),
});
const scopeFor = async (r: Request, permission: string) =>
  await assertPermission(r, permission);
function agencyPredicate(
  r: Request,
  scope: PermissionScope | null,
  agencyAlias = "a",
  userAlias?: string,
) {


  if (scope === "AGENCY")
    return { sql: `${agencyAlias}.id=?`, params: [r.user!.agencyId] };
  if (scope === "OWN" && userAlias)
    return { sql: `${userAlias}.id=?`, params: [r.user!.sub] };
  throw new HttpError(
    403,
    "Le scope OWN ne s’applique pas à cette opération collective.",
  );
}
function employeePredicate(
  r: Request,
  scope: PermissionScope | null,
  alias = "ep",
) {


  if (scope === "AGENCY")
    return { sql: `${alias}.agency_id=?`, params: [r.user!.agencyId] };
  if (scope === "OWN")
    return { sql: `${alias}.user_id=?`, params: [r.user!.sub] };
  throw new HttpError(403, "Périmètre employé invalide.");
}
function budgetPredicate(r: Request, scope: PermissionScope | null) {


  if (scope === "AGENCY")
    return {
      sql: "b.scope_type='agency' AND b.agency_id=?",
      params: [r.user!.agencyId],
    };
  throw new HttpError(403, "Le scope OWN ne s’applique pas aux budgets.");
}
async function audit(
  c: PoolConnection,
  r: Request,
  type: string,
  entityId: string,
  action: string,
  value: unknown,
) {
  await writeAudit(c, r, {
    module: "hr",
    entityType: type,
    entityId,
    action,
    newValues: value,
  });
}
async function approvalHistory(
  c: PoolConnection,
  r: Request,
  entityType: "budget" | "expense",
  entityId: string,
  action:
    | "created"
    | "submitted"
    | "approved"
    | "rejected"
    | "reopened"
    | "cancelled"
    | "closed",
  oldStatus: string | null,
  newStatus: string,
  reason: string | null = null,
) {
  await c.execute(
    "INSERT INTO budget_approval_history(entity_type,entity_id,action,old_status,new_status,reason,actor_id) VALUES(?,?,?,?,?,?,?)",
    [entityType, entityId, action, oldStatus, newStatus, reason, r.user!.sub],
  );
}
const decisionReason = (value: unknown, label = "Motif") => {
  const reason = text(value, label, true, 500)!;
  if (reason.length < 3)
    throw new HttpError(400, `${label} doit contenir au moins 3 caractères.`);
  return reason;
};
function emitEmployeeChange(
  employeeId: string,
  agencyId: string | null,
  action: string,
) {
  const payload = { employeeId, agencyId, action };
  if (agencyId)
    emitToAgencyAndGlobals(agencyId, "hr:employee-updated", payload);
  else emitToAgenciesAndGlobals([], "hr:employee-updated", payload);
}
async function assertAgencyTarget(
  r: Request,
  permission: string,
  agencyId: string,
) {
  const scope = await scopeFor(r, permission);
  const p = agencyPredicate(r, scope, "a");
  const rows = await query<RowDataPacket[]>(
    `SELECT a.id FROM agencies a WHERE a.id=? AND a.is_active=TRUE AND ${p.sql}`,
    [agencyId, ...p.params],
  );
  if (!rows[0]) throw new HttpError(403, "Agence hors périmètre.");
  return rows[0];
}
async function activeActorAgency(r: Request) {
  if (!r.user!.agencyId)
    throw new HttpError(403, "Aucune agence n’est associée à votre compte.");
  const [row] = await query<RowDataPacket[]>(
    "SELECT id,concession_id,name FROM agencies WHERE id=? AND is_active=TRUE",
    [r.user!.agencyId],
  );
  if (!row)
    throw new HttpError(
      403,
      "Votre agence de rattachement est inactive ou introuvable.",
    );
  return row;
}
async function actorConcession(r: Request) {
  const [rows] = await query<RowDataPacket[]>(
    "SELECT concession_id FROM agencies WHERE id=?",
    [r.user!.agencyId],
  );
  if (!rows) throw new HttpError(403, "Agence de rattachement invalide.");
  return String(rows.concession_id);
}
async function categoryManagementConcession(r: Request, requested?: unknown) {
  const scope = await scopeFor(r, "hr.stock.manage");
  if (scope !== "AGENCY")
    throw new HttpError(403, "Le scope AGENCY est requis pour gérer ce référentiel collectif.");
  const concessionId = await actorConcession(r);
  if (requested != null && requested !== "" && id(requested) !== concessionId)
    throw new HttpError(403, "Concession hors périmètre de l’agence active.");
  return concessionId;
}
async function budgetCategoryConcession(
  r: Request,
  permission: string,
  requested?: unknown,
  administration = false,
) {
  const scope = await scopeFor(r, permission);
  if (scope === "OWN")
    throw new HttpError(
      403,
      administration
        ? "Le scope AGENCY est requis pour administrer les catégories."
        : "Le scope OWN ne s’applique pas aux catégories budgétaires.",
    );

  const actor = await activeActorAgency(r),
    concessionId = String(actor.concession_id);
  if (requested != null && requested !== "" && id(requested) !== concessionId)
    throw new HttpError(403, "Concession hors périmètre.");
  return concessionId;
}
async function lockedBudgetCategory(
  c: PoolConnection,
  categoryId: string,
  concessionId: string,
  activeOnly = true,
) {
  const [rows] = await c.execute<RowDataPacket[]>(
    `SELECT id,concession_id,code,name,is_active FROM budget_categories WHERE id=? AND concession_id=?${activeOnly ? " AND is_active=TRUE" : ""} FOR UPDATE`,
    [categoryId, concessionId],
  );
  if (!rows[0])
    throw new HttpError(
      400,
      activeOnly
        ? "Catégorie budgétaire active introuvable dans cette concession."
        : "Catégorie budgétaire introuvable dans cette concession.",
    );
  return rows[0];
}
async function employee(
  r: Request,
  permission: string,
  employeeId: string,
  lock?: PoolConnection,
) {
  const scope = await scopeFor(r, permission),
    p = employeePredicate(r, scope);
  if (lock) {
    const [locked] = await lock.execute<RowDataPacket[]>(
      `SELECT ep.* FROM employee_profiles ep WHERE ep.id=? AND ${p.sql} FOR UPDATE`,
      [employeeId, ...p.params],
    );
    if (!locked[0])
      throw new HttpError(404, "Employé introuvable dans votre périmètre.");
  }
  const sql = `SELECT ep.*,a.name agency_name,c.name concession_name,u.email account_email,u.is_active account_active,u.agency_id account_agency_id,CASE WHEN ep.user_id IS NOT NULL THEN u.avatar_path ELSE ep.photo_path END avatar_path,aa.name account_agency_name,(SELECT GROUP_CONCAT(DISTINCT role.code ORDER BY role.code) FROM user_roles ur JOIN roles role ON role.id=ur.role_id WHERE ur.user_id=u.id) account_roles,(SELECT GROUP_CONCAT(eaa.agency_id ORDER BY eaa.agency_id) FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=ep.id AND eaa.assignment_status='ACTIVE') assignment_agency_ids FROM employee_profiles ep JOIN concessions c ON c.id=ep.concession_id LEFT JOIN agencies a ON a.id=ep.agency_id LEFT JOIN users u ON u.id=ep.user_id LEFT JOIN agencies aa ON aa.id=u.agency_id WHERE ep.id=? AND ${p.sql}`;
  const rows = lock
    ? (await lock.execute<RowDataPacket[]>(sql, [employeeId, ...p.params]))[0]
    : await query<RowDataPacket[]>(sql, [employeeId, ...p.params]);
  if (!rows[0])
    throw new HttpError(404, "Employé introuvable dans votre périmètre.");
  return rows[0];
}
const employeeJson = (x: RowDataPacket) => ({
  ...x,
  id: String(x.id),
  user_id: x.user_id == null ? null : String(x.user_id),
  concession_id: String(x.concession_id),
  agency_id: x.agency_id == null ? null : String(x.agency_id),
  agency_ids: x.assignment_agency_ids
    ? String(x.assignment_agency_ids).split(",")
    : x.agency_id == null ? [] : [String(x.agency_id)],
  account_agency_id:
    x.account_agency_id == null ? null : String(x.account_agency_id),
  account_active: x.user_id == null ? null : Boolean(x.account_active),
  account_roles: Array.isArray(x.account_roles)
    ? x.account_roles
    : x.account_roles
      ? String(x.account_roles).split(",")
      : [],
});
async function stockItem(
  r: Request,
  permission: string,
  itemId: string,
  c?: PoolConnection,
  activeOnly = false,
) {
  const scope = await scopeFor(r, permission),
    p = agencyPredicate(r, scope, "a"),
    sql = `SELECT i.* FROM internal_stock_items i JOIN agencies a ON a.id=i.agency_id WHERE i.id=?${activeOnly ? " AND i.is_active=TRUE" : ""} AND ${p.sql}${c ? " FOR UPDATE" : ""}`;
  const rows = c
    ? (await c.execute<RowDataPacket[]>(sql, [itemId, ...p.params]))[0]
    : await query<RowDataPacket[]>(sql, [itemId, ...p.params]);
  if (!rows[0])
    throw new HttpError(
      404,
      activeOnly
        ? "Article actif introuvable dans votre périmètre."
        : "Article introuvable dans votre périmètre.",
    );
  return rows[0];
}
async function budget(
  r: Request,
  permission: string,
  budgetId: string,
  c?: PoolConnection,
) {
  const scope = await scopeFor(r, permission),
    p = budgetPredicate(r, scope),
    sql = `SELECT b.*,COALESCE(b.concession_id,ba.concession_id) target_concession_id FROM budgets b LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE b.id=? AND ${p.sql}${c ? " FOR UPDATE" : ""}`;
  const rows = c
    ? (await c.execute<RowDataPacket[]>(sql, [budgetId, ...p.params]))[0]
    : await query<RowDataPacket[]>(sql, [budgetId, ...p.params]);
  if (!rows[0])
    throw new HttpError(404, "Budget introuvable dans votre périmètre.");
  return rows[0];
}

hrRouter.get(
  "/hr/employees",
  requirePermission("hr.employees.view"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.employees.view"),
      p = employeePredicate(r, scope),
      { page, pageSize, offset } = pagination(r.query),
      params = [...p.params] as any[];
    let where = p.sql;
    if (r.query.status) {
      const s = String(r.query.status);
      if (!["active", "inactive", "departed"].includes(s))
        throw new HttpError(400, "Statut invalide.");
      where += " AND ep.employment_status=?";
      params.push(s);
    }
    if (r.query.agencyId) {
      await assertAgencyTarget(r, "hr.employees.view", id(r.query.agencyId));
      where += " AND ep.agency_id=?";
      params.push(r.query.agencyId);
    }
    if (r.query.account === "linked") where += " AND ep.user_id IS NOT NULL";
    else if (r.query.account === "unlinked") where += " AND ep.user_id IS NULL";
    else if (r.query.account && r.query.account !== "all")
      throw new HttpError(400, "Filtre compte ERP invalide.");
    if (r.query.search) {
      const q = `%${String(r.query.search).trim().slice(0, 120)}%`;
      where +=
        " AND (CONCAT_WS(' ',ep.first_name,ep.last_name) LIKE ? OR ep.email LIKE ? OR ep.employee_number LIKE ? OR ep.position_title LIKE ?)";
      params.push(q, q, q, q);
    }
    const context = await rbac(r),
      salaryAllowed = can(context, "hr.salary.view"),
      salaryScope = context.permissions.get("hr.salary.view"),
      salaryVisibility = salaryAllowed
        ? employeePredicate(r, salaryScope ?? null)
        : null;
    const salarySelection = salaryVisibility
      ? `, CASE WHEN ${salaryVisibility.sql} THEN (SELECT sh.amount FROM salary_history sh WHERE sh.employee_profile_id=ep.id AND sh.effective_date<=CURDATE() ORDER BY sh.effective_date DESC,sh.id DESC LIMIT 1) ELSE NULL END current_salary`
      : "";
    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT COUNT(*) total FROM employee_profiles ep WHERE ${where}`,
        params,
      ),
      query<RowDataPacket[]>(
        `SELECT ep.*,a.name agency_name,c.name concession_name,u.email account_email,u.is_active account_active,u.agency_id account_agency_id,CASE WHEN ep.user_id IS NOT NULL THEN u.avatar_path ELSE ep.photo_path END avatar_path,GROUP_CONCAT(DISTINCT r.code ORDER BY r.code) account_roles${salarySelection} FROM employee_profiles ep JOIN concessions c ON c.id=ep.concession_id LEFT JOIN agencies a ON a.id=ep.agency_id LEFT JOIN users u ON u.id=ep.user_id LEFT JOIN user_roles ur ON ur.user_id=u.id LEFT JOIN roles r ON r.id=ur.role_id WHERE ${where} GROUP BY ep.id ORDER BY ep.last_name,ep.first_name,ep.id LIMIT ? OFFSET ?`,
        [...(salaryVisibility?.params ?? []), ...params, pageSize, offset],
      ),
    ]);
    res.json({
      items: rows.map((x) => ({
        ...x,
        id: String(x.id),
        user_id: x.user_id == null ? null : String(x.user_id),
        concession_id: String(x.concession_id),
        agency_id: x.agency_id == null ? null : String(x.agency_id),
        account_agency_id:
          x.account_agency_id == null ? null : String(x.account_agency_id),
        account_active: x.user_id == null ? null : Boolean(x.account_active),
        account_roles: x.account_roles
          ? String(x.account_roles).split(",")
          : [],
        current_salary:
          salaryAllowed && x.current_salary != null
            ? Number(x.current_salary)
            : undefined,
      })),
      total: Number(countRows[0]?.total ?? 0),
      page,
      pageSize,
    });
  }),
);

hrRouter.post(
  "/hr/employees",
  requirePermission("hr.employees.manage"),
  asyncHandler(async (r, res) => {
    const body = r.body as Input,
      firstName = text(body.firstName, "Prénom", true, 100)!,
      lastName = text(body.lastName, "Nom", true, 100)!,
      agencyId = optionalId(body.agencyId),
      scope = await scopeFor(r, "hr.employees.manage");
    let concessionId: string;
    if (agencyId) {
      const agency = await assertAgencyTarget(
        r,
        "hr.employees.manage",
        agencyId,
      );
      const rows = await query<RowDataPacket[]>(
        "SELECT concession_id FROM agencies WHERE id=?",
        [agency.id],
      );
      if (!rows[0]) throw new HttpError(400, "Agence introuvable.");
      concessionId = String(rows[0].concession_id);
    } else throw new HttpError(
        403,
        "Un employé doit être rattaché à une agence.",
      );
    if (Object.hasOwn(body, 'isWorkshopTechnician')) {
      await assertPermission(r, 'hr.employee.technician.manage');
      if (typeof body.isWorkshopTechnician !== 'boolean') throw new HttpError(400, 'Qualification de technicien invalide.');
    }
    const employeeId = await hrTransaction(r,async (c) => {
      const employeeNumber = await nextHrReference(c, 'EMPLOYEE');
      if (Object.hasOwn(body, 'employeeNumber')) throw new HttpError(400, 'Le matricule est attribué automatiquement.');
      const [result] = await c.execute<ResultSetHeader>(
        "INSERT INTO employee_profiles(user_id,concession_id,agency_id,first_name,last_name,email,phone,employee_number,position_title,hire_date,employment_status,is_workshop_technician,created_by,updated_by) VALUES(NULL,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          concessionId,
          agencyId,
          firstName,
          lastName,
          text(body.email, "E-mail", false, 190),
          text(body.phone, "Téléphone", false, 50),
          employeeNumber,
          text(body.positionTitle, "Fonction", false, 120),
          date(body.hireDate, "Date d’embauche"),
          "active",
          Boolean(body.isWorkshopTechnician),
          r.user!.sub,
          r.user!.sub,
        ],
      );
      await c.execute(
        "INSERT INTO employee_agency_assignments(employee_profile_id,agency_id,created_by,updated_by) VALUES(?,?,?,?)",
        [result.insertId, agencyId, r.user!.sub, r.user!.sub],
      );
      await syncEmployeePersonnelIdentity(c, String(result.insertId));
      await audit(
        c,
        r,
        "employee",
        String(result.insertId),
        "employee.created",
        { employeeNumber, concessionId, agencyId, linkedUserId: null },
      );
      return String(result.insertId);
    });
    emitEmployeeChange(employeeId, agencyId, "created");
    res.status(201).json(await employee(r, "hr.employees.manage", employeeId));
  }),
);

hrRouter.get(
  "/hr/employees/eligible-users",
  requirePermission("hr.employee.account.manage"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.employee.account.manage");
    let p: { sql: string; params: any[] };
    if (scope === "AGENCY")
      p = { sql: "u.agency_id=?", params: [r.user!.agencyId] };
    else p = { sql: "u.id=?", params: [r.user!.sub] };
    const rows = await query<RowDataPacket[]>(
      `SELECT u.id,u.first_name,u.last_name,u.email,u.is_active,u.agency_id,a.name agency_name FROM users u JOIN agencies a ON a.id=u.agency_id WHERE u.is_active=TRUE AND ${p.sql} AND NOT EXISTS(SELECT 1 FROM employee_profiles ep WHERE ep.user_id=u.id) AND NOT EXISTS(SELECT 1 FROM user_roles ur JOIN roles rr ON rr.id=ur.role_id WHERE ur.user_id=u.id AND rr.code='SUPER_ADMIN' AND rr.is_system=TRUE) ORDER BY u.last_name,u.first_name`,
      p.params,
    );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        agency_id: String(x.agency_id),
        is_active: Boolean(x.is_active),
      })),
    );
  }),
);

hrRouter.get(
  "/hr/employees/:id",
  requirePermission("hr.employees.view"),
  asyncHandler(async (r, res) =>
    res.json(
      employeeJson(await employee(r, "hr.employees.view", id(r.params.id))),
    ),
  ),
);

hrRouter.get(
  "/hr/employees/:id/photo",
  requirePermission("hr.employees.view"),
  asyncHandler(async (r, res) => {
    const current=await employee(r,"hr.employees.view",id(r.params.id));
    if(current.user_id!=null)throw new HttpError(409,"La photographie de cet employé est gérée depuis son profil utilisateur.");
    const photo=await readEmployeePhoto(current.photo_path);
    res.setHeader('Content-Type',photo.mime);
    res.setHeader('Cache-Control','private, max-age=300');
    res.end(photo.buffer);
  }),
);

hrRouter.post(
  "/hr/employees/:id/photo",
  requirePermission("hr.employees.manage"),
  documentMultipart,
  asyncHandler(async (r, res) => {
    const employeeId=id(r.params.id),before=await employee(r,"hr.employees.manage",employeeId);
    if(before.user_id!=null)throw new HttpError(409,"La photographie de cet employé est gérée depuis son profil utilisateur.");
    const next=await saveEmployeePhoto((r as MultipartRequest).documentFile);
    let previous:unknown;
    try{
      await hrTransaction(r,async c=>{
        const current=await employee(r,"hr.employees.manage",employeeId,c);
        if(current.user_id!=null)throw new HttpError(409,"La photographie de cet employé est gérée depuis son profil utilisateur.");
        previous=current.photo_path;
        await c.execute('UPDATE employee_profiles SET photo_path=?,updated_by=? WHERE id=?',[next,r.user!.sub,employeeId]);
        await syncEmployeePersonnelIdentity(c,employeeId);
        await audit(c,r,'employee',employeeId,'employee.photo_updated',{hadPhoto:Boolean(previous),hasPhoto:true});
      });
    }catch(error){await removeEmployeePhoto(next);throw error}
    await removeEmployeePhoto(previous);
    emitEmployeeChange(employeeId,before.agency_id==null?null:String(before.agency_id),'photo-updated');
    res.status(201).json(employeeJson(await employee(r,"hr.employees.manage",employeeId)));
  }),
);

hrRouter.delete(
  "/hr/employees/:id/photo",
  requirePermission("hr.employees.manage"),
  asyncHandler(async (r,res)=>{
    const employeeId=id(r.params.id);let previous:unknown,agencyId:string|null=null;
    await hrTransaction(r,async c=>{
      const current=await employee(r,"hr.employees.manage",employeeId,c);
      if(current.user_id!=null)throw new HttpError(409,"La photographie de cet employé est gérée depuis son profil utilisateur.");
      previous=current.photo_path;agencyId=current.agency_id==null?null:String(current.agency_id);
      if(previous){await c.execute('UPDATE employee_profiles SET photo_path=NULL,updated_by=? WHERE id=?',[r.user!.sub,employeeId]);await syncEmployeePersonnelIdentity(c,employeeId);await audit(c,r,'employee',employeeId,'employee.photo_removed',{hadPhoto:true,hasPhoto:false})}
    });
    await removeEmployeePhoto(previous);
    emitEmployeeChange(employeeId,agencyId,'photo-removed');
    res.json(employeeJson(await employee(r,"hr.employees.manage",employeeId)));
  }),
);

hrRouter.get(
  "/hr/employees/:id/pdf",
  requirePermission("hr.employees.view"),
  asyncHandler(async (r, res) => {
    const employeeId = id(r.params.id),
      mode = String(r.query.mode ?? "standard");
    if (!["standard", "complete"].includes(mode))
      throw new HttpError(400, "Mode de fiche employé invalide.");
    const current = await employee(r, "hr.employees.view", employeeId);
    let salaries: RowDataPacket[] | undefined;
    if (mode === "complete") {
      await employee(r, "hr.salary.view", employeeId);
      salaries = await query<RowDataPacket[]>(
        "SELECT amount,effective_date,created_at FROM salary_history WHERE employee_profile_id=? ORDER BY effective_date DESC,id DESC",
        [employeeId],
      );
    }
    const contracts = await query<RowDataPacket[]>(
      `SELECT type_name_snapshot,reference,start_date,contractual_end_date,effective_end_date,status,CASE WHEN status='ACTIVE' AND start_date>CURDATE() THEN 'SCHEDULED' WHEN status='ACTIVE' AND COALESCE(effective_end_date,contractual_end_date) IS NOT NULL AND COALESCE(effective_end_date,contractual_end_date)<CURDATE() THEN 'EXPIRED' ELSE status END effective_status FROM employee_contracts WHERE employee_profile_id=? ORDER BY start_date DESC,id DESC`,
      [employeeId],
    );
    let avatar: Buffer | null = null;
    if (current.user_id!=null&&current.avatar_path?.startsWith("/uploads/avatars/")) {
      const root = path.resolve(process.env.UPLOAD_DIR ?? "uploads", "avatars"),
        target = path.resolve(
          process.env.UPLOAD_DIR ?? "uploads",
          String(current.avatar_path).replace(/^\/uploads\//, ""),
        );
      if (target.startsWith(`${root}${path.sep}`))
        avatar = await readFile(target).catch(() => null);
    } else if(current.user_id==null&&current.photo_path){
      avatar=(await readEmployeePhoto(current.photo_path).catch(()=>null))?.buffer??null;
    }
    const identity = await getBusinessIdentity(
        String(current.agency_id ?? r.user!.agencyId),
      ),
      pdf = await renderEmployeeDocument({
        identity,
        employee: current,
        contracts,
        salaryHistory: salaries,
        avatar,
        complete: mode === "complete",
      });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="fiche-employe-${current.employee_number}.pdf"`,
    );
    res.end(pdf);
  }),
);

hrRouter.post(
  "/hr/employees/:id/link-user",
  requirePermission("hr.employee.account.manage"),
  asyncHandler(async (r, res) => {
    const employeeId = id(r.params.id),
      userId = id(r.body.userId);
    const agencyId = await hrTransaction(r,async (c) => {
      const current = await employee(
        r,
        "hr.employee.account.manage",
        employeeId,
        c,
      );
      if (current.user_id != null) {
        if (String(current.user_id) === userId)
          return current.agency_id == null ? null : String(current.agency_id);
        throw new HttpError(409, "Cet employé possède déjà un compte ERP lié.");
      }
      const [users] = await c.execute<RowDataPacket[]>(
          "SELECT u.id,u.is_active,a.concession_id FROM users u JOIN agencies a ON a.id=u.agency_id WHERE u.id=? FOR UPDATE",
          [userId],
        ),
        user = users[0];
      if (!user || !user.is_active)
        throw new HttpError(409, "Compte ERP actif et éligible introuvable.");
      if (String(user.concession_id) !== String(current.concession_id))
        throw new HttpError(403, "Compte ERP hors concession RH.");
      const [linked] = await c.execute<RowDataPacket[]>(
        "SELECT id FROM employee_profiles WHERE user_id=? FOR UPDATE",
        [userId],
      );
      if (linked[0])
        throw new HttpError(409, "Ce compte ERP est déjà lié à un employé.");
      try {
        await c.execute(
          "UPDATE employee_profiles SET user_id=?,updated_by=? WHERE id=?",
          [userId, r.user!.sub, employeeId],
        );
        await syncEmployeePersonnelIdentity(c,employeeId);
      } catch (error: any) {
        if (error?.code === "ER_DUP_ENTRY")
          throw new HttpError(409, "Ce compte ERP est déjà lié à un employé.");
        throw error;
      }
      await audit(c, r, "employee", employeeId, "employee.user_linked", {
        userId,
      });
      return current.agency_id == null ? null : String(current.agency_id);
    });
    emitEmployeeChange(employeeId, agencyId, "account-linked");
    res.json(
      employeeJson(await employee(r, "hr.employee.account.manage", employeeId)),
    );
  }),
);

hrRouter.post(
  "/hr/employees/:id/unlink-user",
  requirePermission("hr.employee.account.manage"),
  asyncHandler(async (r, res) => {
    const employeeId = id(r.params.id);
    const agencyId = await hrTransaction(r,async (c) => {
      const current = await employee(
        r,
        "hr.employee.account.manage",
        employeeId,
        c,
      );
      if (current.user_id != null) {
        await c.execute(
          "UPDATE employee_profiles SET user_id=NULL,updated_by=? WHERE id=?",
          [r.user!.sub, employeeId],
        );
        await syncEmployeePersonnelIdentity(c,employeeId);
        await audit(c, r, "employee", employeeId, "employee.user_unlinked", {
          userId: String(current.user_id),
        });
      }
      return current.agency_id == null ? null : String(current.agency_id);
    });
    emitEmployeeChange(employeeId, agencyId, "account-unlinked");
    res.json(
      employeeJson(await employee(r, "hr.employee.account.manage", employeeId)),
    );
  }),
);

hrRouter.patch(
  "/hr/employees/:id",
  requirePermission("hr.employees.manage"),
  asyncHandler(async (r, res) => {
    const employeeId = id(r.params.id),
      body = r.body as Input,
      status = body.status == null ? null : String(body.status);
    if (status && !["active", "inactive", "departed"].includes(status))
      throw new HttpError(400, "Statut RH invalide.");
    const agencies = await hrTransaction(r,async (c) => {
      const current = await employee(r, "hr.employees.manage", employeeId, c),
        sets: string[] = [],
        values: any[] = [];
      if (Object.hasOwn(body, "firstName")) {
        sets.push("first_name=?");
        values.push(text(body.firstName, "Prénom", true, 100));
      }
      if (Object.hasOwn(body, "lastName")) {
        sets.push("last_name=?");
        values.push(text(body.lastName, "Nom", true, 100));
      }
      if (Object.hasOwn(body, "email")) {
        sets.push("email=?");
        values.push(text(body.email, "E-mail", false, 190));
      }
      if (Object.hasOwn(body, "phone")) {
        sets.push("phone=?");
        values.push(text(body.phone, "Téléphone", false, 50));
      }
      if (Object.hasOwn(body, "employeeNumber")) throw new HttpError(400, "Le matricule est immuable.");
      if (Object.hasOwn(body, "positionTitle")) {
        sets.push("position_title=?");
        values.push(text(body.positionTitle, "Fonction", false, 120));
      }
      if (Object.hasOwn(body, "hireDate")) {
        sets.push("hire_date=?");
        values.push(date(body.hireDate, "Date d’embauche"));
      }
      if (status) {
        sets.push("employment_status=?");
        values.push(status);
      }
      if (Object.hasOwn(body, "isWorkshopTechnician")) {
        await assertPermission(r, "hr.employee.technician.manage");
        if (typeof body.isWorkshopTechnician !== "boolean") throw new HttpError(400, "Qualification de technicien invalide.");
        sets.push("is_workshop_technician=?");
        values.push(Boolean(body.isWorkshopTechnician));
      }
      if (!sets.length) throw new HttpError(400, "Aucune modification valide.");
      sets.push("updated_by=?");
      values.push(r.user!.sub);
      await c.execute(
        `UPDATE employee_profiles SET ${sets.join(",")} WHERE id=?`,
        [...values, employeeId],
      );
      await syncEmployeePersonnelIdentity(c,employeeId);
      await audit(c, r, "employee", employeeId, "employee.updated", {
        before: { status: current.employment_status },
        status,
      });
      const [assignments] = await c.execute<RowDataPacket[]>(
        "SELECT agency_id FROM employee_agency_assignments WHERE employee_profile_id=? AND assignment_status='ACTIVE'",
        [employeeId],
      );
      return assignments.map((row) => String(row.agency_id));
    });
    for (const agencyId of agencies) emitEmployeeChange(employeeId, agencyId, "updated");
    res.json({ success: true });
  }),
);

hrRouter.put(
  "/hr/employees/:id/agency-assignments",
  requirePermission("hr.employees.manage"),
  asyncHandler(async (r, res) => {
    const employeeId = id(r.params.id);
    if (!Array.isArray(r.body.agencyIds) || !r.body.agencyIds.length)
      throw new HttpError(400, "Sélectionnez au moins l'agence principale.");
    const agencyIds = [...new Set<string>(r.body.agencyIds.map(id))];
    if (await scopeFor(r, "hr.employees.manage") !== "AGENCY")
      throw new HttpError(403, "La gestion des rattachements exige le périmètre agence.");
    const actor = await rbac(r);
    const before = await hrTransaction(r, async (c) => {
      const current = await employee(r, "hr.employees.manage", employeeId, c);
      const primary = String(current.agency_id ?? "");
      if (!primary || !agencyIds.includes(primary))
        throw new HttpError(409, "L'agence principale doit rester rattachée.");
      const [agencies] = await c.execute<RowDataPacket[]>(
        `SELECT id,concession_id FROM agencies WHERE id IN (${agencyIds.map(() => "?").join(",")}) AND is_active=TRUE FOR UPDATE`,
        agencyIds,
      );
      if (agencies.length !== agencyIds.length || agencies.some((a) => String(a.concession_id) !== String(current.concession_id)))
        throw new HttpError(403, "Agence inactive ou hors de la concession.");
      if (!actor.isSuperAdmin) for (const target of agencyIds) {
        const [grants] = await c.execute<RowDataPacket[]>(
          `SELECT ua.id FROM user_agencies ua JOIN user_agency_roles uar ON uar.user_agency_id=ua.id JOIN roles role ON role.id=uar.role_id AND role.is_active=TRUE AND role.is_system=FALSE JOIN role_permissions rp ON rp.role_id=role.id AND rp.scope='AGENCY' JOIN permissions p ON p.id=rp.permission_id AND p.code='hr.employees.manage' AND p.is_active=TRUE WHERE ua.user_id=? AND ua.agency_id=? AND ua.status='ACTIVE' LIMIT 1 FOR SHARE`,
          [r.user!.sub, target],
        );
        if (!grants[0]) throw new HttpError(403, "Permission RH insuffisante dans une agence sélectionnée.");
      }
      const [existing] = await c.execute<RowDataPacket[]>(
        "SELECT agency_id FROM employee_agency_assignments WHERE employee_profile_id=? AND assignment_status='ACTIVE' FOR UPDATE",
        [employeeId],
      );
      await c.execute(
        `UPDATE employee_agency_assignments SET assignment_status='INACTIVE',updated_by=? WHERE employee_profile_id=? AND agency_id NOT IN (${agencyIds.map(() => "?").join(",")}) AND assignment_status='ACTIVE'`,
        [r.user!.sub, employeeId, ...agencyIds],
      );
      for (const agencyId of agencyIds) await c.execute(
        "INSERT INTO employee_agency_assignments(employee_profile_id,agency_id,assignment_status,created_by,updated_by) VALUES(?,?,'ACTIVE',?,?) ON DUPLICATE KEY UPDATE assignment_status='ACTIVE',updated_by=VALUES(updated_by)",
        [employeeId, agencyId, r.user!.sub, r.user!.sub],
      );
      await audit(c, r, "employee", employeeId, "employee.agency_assignments.updated", { agencyIds });
      return existing.map((row) => String(row.agency_id));
    });
    for (const agencyId of new Set([...before, ...agencyIds])) emitEmployeeChange(employeeId, agencyId, "agency-assignments-updated");
    res.json({ employeeId, agencyIds });
  }),
);

hrRouter.get(
  "/hr/employees/:id/agency-candidates",
  requirePermission("hr.employees.manage"),
  asyncHandler(async (r, res) => {
    if (await scopeFor(r, "hr.employees.manage") !== "AGENCY")
      throw new HttpError(403, "La gestion des rattachements exige le périmètre agence.");
    const current = await employee(r, "hr.employees.manage", id(r.params.id));
    const actor = await rbac(r);
    const grant = actor.isSuperAdmin ? "TRUE" : `EXISTS(SELECT 1 FROM user_agencies ua JOIN user_agency_roles uar ON uar.user_agency_id=ua.id JOIN roles role ON role.id=uar.role_id AND role.is_active=TRUE AND role.is_system=FALSE JOIN role_permissions rp ON rp.role_id=role.id AND rp.scope='AGENCY' JOIN permissions p ON p.id=rp.permission_id AND p.code='hr.employees.manage' AND p.is_active=TRUE WHERE ua.user_id=? AND ua.agency_id=a.id AND ua.status='ACTIVE')`;
    const rows = await query<RowDataPacket[]>(
      `SELECT a.id,a.name,EXISTS(SELECT 1 FROM employee_agency_assignments eaa WHERE eaa.employee_profile_id=? AND eaa.agency_id=a.id AND eaa.assignment_status='ACTIVE') assigned FROM agencies a WHERE a.concession_id=? AND a.is_active=TRUE AND (a.id=? OR ${grant}) ORDER BY a.name`,
      [current.id, current.concession_id, current.agency_id, ...(actor.isSuperAdmin ? [] : [r.user!.sub])],
    );
    res.json(rows.map((row) => ({ id: String(row.id), name: row.name, assigned: Boolean(row.assigned) })));
  }),
);

hrRouter.get(
  "/hr/employees/:id/salaries",
  requirePermission("hr.salary.view"),
  asyncHandler(async (r, res) => {
    const employeeId = id(r.params.id);
    await employee(r, "hr.salary.view", employeeId);
    const rows = await query<RowDataPacket[]>(
      `SELECT sh.id,sh.amount,sh.effective_date,sh.created_at,CONCAT_WS(' ',u.first_name,u.last_name) author_name FROM salary_history sh LEFT JOIN users u ON u.id=sh.created_by WHERE sh.employee_profile_id=? ORDER BY sh.effective_date DESC,sh.id DESC`,
      [employeeId],
    );
    res.json(
      rows.map((x) => ({ ...x, id: String(x.id), amount: Number(x.amount) })),
    );
  }),
);
hrRouter.post(
  "/hr/employees/:id/salaries",
  requirePermission("hr.salary.manage"),
  asyncHandler(async (r, res) => {
    const employeeId = id(r.params.id),
      amount = positive(r.body.amount, "Montant"),
      effectiveDate = date(r.body.effectiveDate, "Date d’effet");
    const salaryId = await hrTransaction(r,async (c) => {
      await employee(r, "hr.salary.manage", employeeId, c);
      try {
        const [result] = await c.execute<ResultSetHeader>(
          "INSERT INTO salary_history(employee_profile_id,amount,effective_date,created_by) VALUES(?,?,?,?)",
          [employeeId, amount, effectiveDate, r.user!.sub],
        );
        await audit(c, r, "salary", String(result.insertId), "salary.created", {
          employeeId,
          amount,
          effectiveDate,
        });
        return String(result.insertId);
      } catch (error: any) {
        if (error?.code === "ER_DUP_ENTRY")
          throw new HttpError(
            409,
            "Un salaire existe déjà à cette date d’effet.",
          );
        throw error;
      }
    });
    res
      .status(201)
      .json({ id: salaryId, amount: Number(amount), effectiveDate });
  }),
);

hrRouter.get(
  "/hr/stock-agencies",
  requirePermission("hr.stock.manage"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.stock.manage"),
      p = agencyPredicate(r, scope, "a"),
      rows = await query<RowDataPacket[]>(
        `SELECT a.id,a.name,a.code FROM agencies a WHERE a.is_active=TRUE AND ${p.sql} ORDER BY a.name`,
        p.params,
      );
    res.json(
      rows.map((x) => ({
        id: String(x.id),
        name: String(x.name),
        code: String(x.code),
      })),
    );
  }),
);
hrRouter.get(
  "/hr/stock-concessions",
  requirePermission("hr.stock.manage"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.stock.manage");
    if (scope !== "AGENCY")
      throw new HttpError(403, "Le scope AGENCY est requis pour gérer ce référentiel collectif.");
    const rows = await query<RowDataPacket[]>(
      "SELECT c.id,c.name FROM concessions c WHERE c.is_active=TRUE AND c.id=(SELECT concession_id FROM agencies WHERE id=?) ORDER BY c.name,c.id",
      [r.user!.agencyId],
    );
    res.json(rows.map((x) => ({ id: String(x.id), name: String(x.name) })));
  }),
);
hrRouter.get(
  "/hr/internal-stock-categories",
  asyncHandler(async (r, res) => {
    const context = await rbac(r),
      permission = can(context, "hr.stock.manage")
        ? "hr.stock.manage"
        : "hr.stock.view",
      scope = await scopeFor(r, permission);
    if (scope === "OWN")
      throw new HttpError(
        403,
        "Le scope OWN ne permet pas de consulter ce référentiel collectif.",
      );
    const params: unknown[] = [];
    let where = "1=1";
    {
      where = "c.concession_id=(SELECT concession_id FROM agencies WHERE id=?)";
      params.push(r.user!.agencyId);
    }
    if (r.query.active === "true") where += " AND c.is_active=TRUE";
    const rows = await query<RowDataPacket[]>(
      `SELECT c.id,c.concession_id,concession.name concession_name,c.code,c.name,c.is_active,c.created_at,c.updated_at FROM internal_stock_categories c JOIN concessions concession ON concession.id=c.concession_id WHERE ${where} ORDER BY c.name,c.id`,
      params,
    );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        concession_id: String(x.concession_id),
        concession_name: String(x.concession_name),
        is_active: Boolean(x.is_active),
      })),
    );
  }),
);
hrRouter.post(
  "/hr/internal-stock-categories",
  requirePermission("hr.stock.manage"),
  asyncHandler(async (r, res) => {
    const b = r.body as Input,
      concessionId = await categoryManagementConcession(r, b.concessionId),
      name = text(b.name, "Nom catégorie", true, 100)!,
      code = categoryCode(b.code);
    const categoryId = await hrTransaction(r,async (c) => {
      try {
        const [result] = await c.execute<ResultSetHeader>(
          "INSERT INTO internal_stock_categories(concession_id,code,name,is_active) SELECT ?,?,?,TRUE FROM concessions WHERE id=? AND is_active=TRUE",
          [concessionId, code, name, concessionId],
        );
        if (!result.affectedRows)
          throw new HttpError(400, "Concession inexistante ou inactive.");
        await audit(
          c,
          r,
          "internal_stock_category",
          String(result.insertId),
          "stock.category.created",
          { concessionId, code, name },
        );
        return String(result.insertId);
      } catch (error: any) {
        if (error?.code === "ER_DUP_ENTRY")
          throw new HttpError(
            409,
            "Ce code catégorie existe déjà dans cette concession.",
          );
        throw error;
      }
    });
    res.status(201).json({ id: categoryId });
  }),
);
hrRouter.patch(
  "/hr/internal-stock-categories/:id",
  requirePermission("hr.stock.manage"),
  asyncHandler(async (r, res) => {
    const categoryId = id(r.params.id),
      scope = await scopeFor(r, "hr.stock.manage");
    if (scope !== "AGENCY")
      throw new HttpError(403, "Le scope AGENCY est requis pour gérer ce référentiel collectif.");
    const concessionId = await actorConcession(r),
      b = r.body as Input,
      name = text(b.name, "Nom catégorie", true, 100)!,
      code = categoryCode(b.code);
    if (typeof b.isActive !== "boolean")
      throw new HttpError(400, "Statut catégorie invalide.");
    const isActive = b.isActive;
    await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          `SELECT id,concession_id,code,name,is_active FROM internal_stock_categories WHERE id=?${concessionId ? " AND concession_id=?" : ""} FOR UPDATE`,
          [categoryId, ...(concessionId ? [concessionId] : [])],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(404, "Catégorie introuvable dans votre périmètre.");
      try {
        await c.execute(
          "UPDATE internal_stock_categories SET code=?,name=?,is_active=? WHERE id=?",
          [code, name, isActive, categoryId],
        );
      } catch (error: any) {
        if (error?.code === "ER_DUP_ENTRY")
          throw new HttpError(
            409,
            "Ce code catégorie existe déjà dans cette concession.",
          );
        throw error;
      }
      await audit(
        c,
        r,
        "internal_stock_category",
        categoryId,
        "stock.category.updated",
        {
          before: {
            code: current.code,
            name: current.name,
            isActive: Boolean(current.is_active),
          },
          after: { code, name, isActive },
        },
      );
    });
    res.json({ success: true });
  }),
);
hrRouter.get(
  "/hr/internal-stock",
  requirePermission("hr.stock.view"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.stock.view"),
      p = agencyPredicate(r, scope, "a"),
      params = [...p.params] as unknown[];
    let where = p.sql;
    if (r.query.includeInactive !== "true") where += " AND i.is_active=TRUE";
    if (r.query.agencyId) {
      await assertAgencyTarget(r, "hr.stock.view", id(r.query.agencyId));
      where += " AND i.agency_id=?";
      params.push(r.query.agencyId);
    }
    if (r.query.search) {
      where +=
        " AND CONCAT_WS(' ',i.designation,i.reference,c.name,i.category) LIKE ?";
      params.push(`%${String(r.query.search).trim().slice(0, 120)}%`);
    }
    const rows = await query<RowDataPacket[]>(
      `SELECT i.*,COALESCE(c.name,i.category) category,c.code category_code,a.name agency_name,(i.current_quantity<=i.minimum_quantity) below_minimum FROM internal_stock_items i JOIN agencies a ON a.id=i.agency_id LEFT JOIN internal_stock_categories c ON c.id=i.category_id WHERE ${where} ORDER BY i.designation`,
      params,
    );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        agency_id: String(x.agency_id),
        category_id: x.category_id == null ? null : String(x.category_id),
        current_quantity: Number(x.current_quantity),
        minimum_quantity: Number(x.minimum_quantity),
        below_minimum: Number(x.below_minimum) === 1,
        is_active: Boolean(x.is_active),
      })),
    );
  }),
);
hrRouter.post(
  "/hr/internal-stock",
  requirePermission("hr.stock.manage"),
  asyncHandler(async (r, res) => {
    const b = r.body as Input,
      agencyId = id(b.agencyId),
      categoryId = id(b.categoryId);
    await assertAgencyTarget(r, "hr.stock.manage", agencyId);
    const designation = text(b.designation, "Désignation", true)!,
      unit = stockUnit(b.unit),
      minimum = stockThreshold(b.minimumQuantity ?? 0);
    const itemId = await hrTransaction(r,async (c) => {
      const [categories] = await c.execute<RowDataPacket[]>(
          "SELECT c.id,c.name FROM internal_stock_categories c JOIN agencies a ON a.concession_id=c.concession_id WHERE c.id=? AND c.is_active=TRUE AND a.id=? FOR UPDATE",
          [categoryId, agencyId],
        ),
        category = categories[0];
      if (!category)
        throw new HttpError(
          400,
          "Catégorie inactive, inexistante ou étrangère à la concession de l’agence.",
        );
      const [result] = await c.execute<ResultSetHeader>(
        "INSERT INTO internal_stock_items(agency_id,designation,reference,category,category_id,unit,minimum_quantity,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          agencyId,
          designation,
          text(b.reference, "Référence", false, 100),
          category.name,
          categoryId,
          unit,
          minimum,
          r.user!.sub,
          r.user!.sub,
        ],
      );
      await audit(
        c,
        r,
        "internal_stock_item",
        String(result.insertId),
        "stock.item.created",
        { agencyId, categoryId, designation },
      );
      return String(result.insertId);
    });
    res.status(201).json({ id: itemId });
  }),
);
hrRouter.patch(
  "/hr/internal-stock/:id/minimum-threshold",
  requirePermission("hr.stock.manage"),
  asyncHandler(async (r, res) => {
    const itemId = id(r.params.id),
      minimum = stockThreshold(r.body.minimumQuantity);
    await hrTransaction(r,async (c) => {
      const current = await stockItem(r, "hr.stock.manage", itemId, c, true);
      await c.execute(
        "UPDATE internal_stock_items SET minimum_quantity=?,updated_by=? WHERE id=?",
        [minimum, r.user!.sub, itemId],
      );
      await audit(
        c,
        r,
        "internal_stock_item",
        itemId,
        "stock.item.minimum.updated",
        {
          before: { minimumQuantity: Number(current.minimum_quantity) },
          after: { minimumQuantity: Number(minimum) },
        },
      );
    });
    res.json({ success: true, minimumQuantity: Number(minimum) });
  }),
);
hrRouter.patch(
  "/hr/internal-stock/:id/status",
  requirePermission("hr.stock.manage"),
  asyncHandler(async (r, res) => {
    const itemId = id(r.params.id),
      value = r.body.isActive;
    if (typeof value !== "boolean")
      throw new HttpError(400, "Statut article invalide.");
    await hrTransaction(r,async (c) => {
      const current = await stockItem(r, "hr.stock.manage", itemId, c);
      await c.execute(
        "UPDATE internal_stock_items SET is_active=?,updated_by=? WHERE id=?",
        [value, r.user!.sub, itemId],
      );
      await audit(
        c,
        r,
        "internal_stock_item",
        itemId,
        "stock.item.status.updated",
        {
          before: { isActive: Boolean(current.is_active) },
          after: { isActive: value },
        },
      );
    });
    res.json({ success: true, isActive: value });
  }),
);
hrRouter.get(
  "/hr/internal-stock/:id/movements",
  requirePermission("hr.stock.view"),
  asyncHandler(async (r, res) => {
    const itemId = id(r.params.id);
    await stockItem(r, "hr.stock.view", itemId);
    const rows = await query<RowDataPacket[]>(
      `SELECT m.*,CONCAT_WS(' ',u.first_name,u.last_name) author_name FROM internal_stock_movements m LEFT JOIN users u ON u.id=m.performed_by WHERE m.item_id=? ORDER BY m.movement_date DESC,m.id DESC`,
      [itemId],
    );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        item_id: String(x.item_id),
        agency_id: String(x.agency_id),
        quantity: Number(x.quantity),
        quantity_before: Number(x.quantity_before),
        quantity_after: Number(x.quantity_after),
        unit_acquisition_cost: x.unit_acquisition_cost == null ? null : Number(x.unit_acquisition_cost),
        total_acquisition_cost: x.total_acquisition_cost == null ? null : Number(x.total_acquisition_cost),
      })),
    );
  }),
);
hrRouter.post(
  "/hr/internal-stock/:id/movements",
  asyncHandler(async (r, res) => {
    const itemId = id(r.params.id),
      type = String(r.body.type ?? "");
    if (!["entry", "exit"].includes(type))
      throw new HttpError(400, "Type de mouvement invalide.");
    const permission = type === "entry" ? "hr.stock.entry" : "hr.stock.exit";
    await assertPermission(r, permission);
    const quantity = positive(r.body.quantity, "Quantité", 3),
      unitCost = r.body.unitAcquisitionCost == null || r.body.unitAcquisitionCost === "" ? null : positive(r.body.unitAcquisitionCost, "Prix unitaire d’acquisition", 2),
      movementId = await hrTransaction(r,async (c) => {
        if (type === "exit" && unitCost) throw new HttpError(400, "Un coût d’acquisition ne peut être saisi que pour une entrée.");
        const item = await stockItem(r, permission, itemId, c, true),
          before = Number(item.current_quantity),
          after =
            type === "entry"
              ? before + Number(quantity)
              : before - Number(quantity);
        if (after < 0)
          throw new HttpError(409, "Stock insuffisant pour cette sortie.");
        await c.execute(
          "UPDATE internal_stock_items SET current_quantity=?,updated_by=? WHERE id=?",
          [after.toFixed(3), r.user!.sub, itemId],
        );
        const [result] = await c.execute<ResultSetHeader>(
          "INSERT INTO internal_stock_movements(item_id,agency_id,movement_type,quantity,quantity_before,quantity_after,unit_acquisition_cost,total_acquisition_cost,movement_date,reason,reference,supporting_document_reference,performed_by) VALUES(?,?,?,?,?,?,?,?,COALESCE(?,NOW()),?,?,?,?)",
          [
            itemId,
            item.agency_id,
            type,
            quantity,
            before.toFixed(3),
            after.toFixed(3),
            unitCost,
            unitCost == null ? null : (Number(quantity) * Number(unitCost)).toFixed(2),
            r.body.movementDate
              ? `${date(r.body.movementDate, "Date")} 00:00:00`
              : null,
            text(r.body.reason, "Motif", false, 500),
            text(r.body.reference, "Référence", false, 100),
            text(r.body.supportingDocumentReference, "Référence justificatif", false, 190),
            r.user!.sub,
          ],
        );
        await audit(
          c,
          r,
          "internal_stock_movement",
          String(result.insertId),
          `stock.${type}`,
          { itemId, quantity, before, after, unitAcquisitionCost: unitCost == null ? null : Number(unitCost), totalAcquisitionCost: unitCost == null ? null : Number(quantity) * Number(unitCost), agencyId: String(item.agency_id) },
        );
        return String(result.insertId);
      });
    res.status(201).json({ id: movementId });
  }),
);

hrRouter.get('/hr/internal-stock/valuation',requirePermission('hr.stock.acquisition.view'),asyncHandler(async(r,res)=>{const scope=await scopeFor(r,'hr.stock.acquisition.view'),p=agencyPredicate(r,scope,'a'),rows=await query<RowDataPacket[]>(`SELECT i.id,i.agency_id,i.reference,i.designation,i.unit,i.current_quantity available_quantity,a.name agency_name,COALESCE(ac.acquired_quantity,0) acquired_quantity,ac.acquisition_value,COALESCE(sa.assigned_quantity,0) assigned_quantity,COALESCE(sa.returned_quantity,0) returned_quantity,COALESCE(sa.outstanding_quantity,0) outstanding_quantity,CASE WHEN ac.acquired_quantity>0 AND ac.costed_quantity=ac.acquired_quantity THEN ROUND(i.current_quantity*ac.acquisition_value/ac.acquired_quantity,2) ELSE NULL END available_value,CASE WHEN ac.acquired_quantity>0 AND ac.costed_quantity=ac.acquired_quantity THEN ROUND(COALESCE(sa.outstanding_quantity,0)*ac.acquisition_value/ac.acquired_quantity,2) ELSE NULL END assigned_value,CASE WHEN ac.acquired_quantity>0 AND ac.costed_quantity=ac.acquired_quantity THEN ROUND((i.current_quantity+COALESCE(sa.outstanding_quantity,0))*ac.acquisition_value/ac.acquired_quantity,2) ELSE NULL END held_value,COALESCE(ac.acquired_quantity>0 AND ac.costed_quantity=ac.acquired_quantity,FALSE) valuation_complete FROM internal_stock_items i JOIN agencies a ON a.id=i.agency_id LEFT JOIN(SELECT item_id,SUM(quantity) acquired_quantity,SUM(CASE WHEN unit_acquisition_cost IS NOT NULL THEN quantity ELSE 0 END) costed_quantity,SUM(total_acquisition_cost) acquisition_value FROM internal_stock_movements WHERE movement_type='entry' GROUP BY item_id)ac ON ac.item_id=i.id LEFT JOIN(SELECT item_id,SUM(quantity) assigned_quantity,SUM(returned_quantity) returned_quantity,SUM(quantity-returned_quantity) outstanding_quantity FROM internal_stock_assignments GROUP BY item_id)sa ON sa.item_id=i.id WHERE ${p.sql} ORDER BY i.designation`,p.params);res.json(rows.map(x=>({...x,id:String(x.id),agency_id:String(x.agency_id),available_quantity:Number(x.available_quantity),acquired_quantity:Number(x.acquired_quantity),assigned_quantity:Number(x.assigned_quantity),returned_quantity:Number(x.returned_quantity),outstanding_quantity:Number(x.outstanding_quantity),acquisition_value:x.acquisition_value==null?null:Number(x.acquisition_value),available_value:x.available_value==null?null:Number(x.available_value),assigned_value:x.assigned_value==null?null:Number(x.assigned_value),held_value:x.held_value==null?null:Number(x.held_value),valuation_complete:Boolean(x.valuation_complete)})))}));

hrRouter.get('/hr/internal-stock/acquisitions',requirePermission('hr.stock.acquisition.view'),asyncHandler(async(r,res)=>{const scope=await scopeFor(r,'hr.stock.acquisition.view'),p=agencyPredicate(r,scope,'a'),rows=await query<RowDataPacket[]>(`SELECT m.id,m.item_id,i.reference item_reference,i.designation,COALESCE(c.name,i.category) category,m.movement_date acquisition_date,a.id agency_id,a.name agency_name,m.quantity,m.unit_acquisition_cost,m.total_acquisition_cost,m.reference movement_reference,m.supporting_document_reference,m.accounting_reference,m.accounted_at,d.treatment accounting_treatment,d.accounting_entry_id FROM internal_stock_movements m JOIN internal_stock_items i ON i.id=m.item_id JOIN agencies a ON a.id=m.agency_id LEFT JOIN internal_stock_categories c ON c.id=i.category_id LEFT JOIN accounting_acquisition_decisions d ON d.movement_id=m.id WHERE m.movement_type='entry' AND ${p.sql} ORDER BY m.movement_date DESC,m.id DESC`,p.params);res.json(rows.map(x=>({...x,id:String(x.id),item_id:String(x.item_id),agency_id:String(x.agency_id),quantity:Number(x.quantity),unit_acquisition_cost:x.unit_acquisition_cost==null?null:Number(x.unit_acquisition_cost),total_acquisition_cost:x.total_acquisition_cost==null?null:Number(x.total_acquisition_cost),accounting_entry_id:x.accounting_entry_id==null?null:String(x.accounting_entry_id)})))}));

hrRouter.patch('/hr/internal-stock/acquisitions/:id/accounting-reference',requirePermission('hr.stock.acquisition.manage'),asyncHandler(async(r,res)=>{const movementId=id(r.params.id),accountingReference=text(r.body.accountingReference,'Référence comptable',true,190)!;await hrTransaction(r,async c=>{const[rows]=await c.execute<RowDataPacket[]>('SELECT m.*,i.designation FROM internal_stock_movements m JOIN internal_stock_items i ON i.id=m.item_id WHERE m.id=? FOR UPDATE',[movementId]),movement=rows[0];if(!movement||movement.movement_type!=='entry'||movement.unit_acquisition_cost==null)throw new HttpError(404,'Acquisition valorisée introuvable.');await assertAgencyTarget(r,'hr.stock.acquisition.manage',String(movement.agency_id));const[decisions]=await c.execute<RowDataPacket[]>('SELECT accounting_entry_id FROM accounting_acquisition_decisions WHERE movement_id=? FOR UPDATE',[movementId]);if(decisions[0]?.accounting_entry_id)throw new HttpError(409,'Une écriture interne est déjà associée à cette acquisition.');try{await c.execute('UPDATE internal_stock_movements SET accounting_reference=?,accounted_at=NOW() WHERE id=?',[accountingReference,movementId])}catch(error:any){if(error?.code==='ER_DUP_ENTRY')throw new HttpError(409,'Cette référence comptable est déjà associée à une acquisition.');throw error}await audit(c,r,'internal_stock_movement',movementId,'stock.acquisition.accounting_reference.updated',{before:movement.accounting_reference??null,after:accountingReference,itemId:String(movement.item_id)})});res.json({success:true,accountingReference})}));

hrRouter.get('/hr/internal-stock/:id/fixed-assets',requirePermission('hr.stock.view'),asyncHandler(async(r,res)=>{const itemId=id(r.params.id),item=await stockItem(r,'hr.stock.view',itemId);const rows=await query<RowDataPacket[]>(`SELECT fa.id,fa.asset_code assetCode,fa.description,fa.quantity,COALESCE(SUM(sa.quantity-sa.returned_quantity),0) assignedQuantity FROM accounting_fixed_assets fa JOIN internal_stock_movements m ON m.id=fa.acquisition_movement_id LEFT JOIN internal_stock_assignments sa ON sa.fixed_asset_id=fa.id WHERE m.item_id=? AND fa.agency_id=? AND NOT EXISTS(SELECT 1 FROM accounting_fixed_asset_events ev WHERE ev.fixed_asset_id=fa.id AND ev.state='POSTED' AND ev.event_type IN('SALE','SCRAP')) GROUP BY fa.id,fa.asset_code,fa.description,fa.quantity ORDER BY fa.asset_code`,[itemId,item.agency_id]);res.json(rows.map(row=>({id:String(row.id),assetCode:String(row.assetCode),description:String(row.description),quantity:Number(row.quantity),assignedQuantity:Number(row.assignedQuantity)})))}));
hrRouter.get('/hr/internal-stock/:id/fixed-assets/:assetId/units',requirePermission('hr.stock.view'),asyncHandler(async(r,res)=>{const itemId=id(r.params.id),assetId=id(r.params.assetId),item=await stockItem(r,'hr.stock.view',itemId);const rows=await query<RowDataPacket[]>(`SELECT u.id,u.unit_code unitCode,u.serial_number serialNumber,s.id activeAssignmentId FROM accounting_fixed_asset_units u JOIN accounting_fixed_assets fa ON fa.id=u.fixed_asset_id JOIN internal_stock_movements m ON m.id=fa.acquisition_movement_id LEFT JOIN internal_stock_assignments s ON s.active_fixed_asset_unit_id=u.id WHERE fa.id=? AND fa.agency_id=? AND m.item_id=? ORDER BY u.unit_code`,[assetId,item.agency_id,itemId]);res.json(rows.map(row=>({...row,id:String(row.id),activeAssignmentId:row.activeAssignmentId==null?null:String(row.activeAssignmentId)})))}));
hrRouter.get('/hr/internal-stock/:id/assignments',requirePermission('hr.stock.view'),asyncHandler(async(r,res)=>{const itemId=id(r.params.id);await stockItem(r,'hr.stock.view',itemId);const rows=await query<RowDataPacket[]>('SELECT s.*,ep.first_name,ep.last_name,ep.employee_number,fa.asset_code fixed_asset_code,u.unit_code fixed_asset_unit_code FROM internal_stock_assignments s JOIN employee_profiles ep ON ep.id=s.employee_profile_id LEFT JOIN accounting_fixed_assets fa ON fa.id=s.fixed_asset_id LEFT JOIN accounting_fixed_asset_units u ON u.id=s.fixed_asset_unit_id WHERE s.item_id=? ORDER BY s.assigned_at DESC,s.id DESC',[itemId]);res.json(rows.map(x=>({...x,id:String(x.id),item_id:String(x.item_id),fixed_asset_id:x.fixed_asset_id==null?null:String(x.fixed_asset_id),fixed_asset_unit_id:x.fixed_asset_unit_id==null?null:String(x.fixed_asset_unit_id),employee_profile_id:String(x.employee_profile_id),quantity:Number(x.quantity),returned_quantity:Number(x.returned_quantity)})))}));

hrRouter.post('/hr/internal-stock/:id/assignments',requirePermission('hr.stock.assignment.manage'),asyncHandler(async(r,res)=>{const itemId=id(r.params.id),employeeId=id(r.body.employeeId),quantity=positive(r.body.quantity,'Quantité',3),assignedAt=date(r.body.assignedAt,'Date d’affectation'),assignmentId=await hrTransaction(r,async c=>{const item=await stockItem(r,'hr.stock.assignment.manage',itemId,c,true);const[employees]=await c.execute<RowDataPacket[]>('SELECT id FROM employee_profiles WHERE id=? AND agency_id=? FOR UPDATE',[employeeId,item.agency_id]);if(!employees[0])throw new HttpError(404,'Employé introuvable dans l’agence du stock.');if(Number(quantity)>Number(item.current_quantity))throw new HttpError(409,'Stock disponible insuffisant pour cette affectation.');
 const fixedAssetId=r.body.fixedAssetId?id(r.body.fixedAssetId):null;
 const fixedAssetUnitId=r.body.fixedAssetUnitId?id(r.body.fixedAssetUnitId):null;
 if(fixedAssetUnitId&&(!fixedAssetId||Number(quantity)!==1))throw new HttpError(422,'Une unité identifiée exige une affectation unitaire liée à son immobilisation.');
 if(fixedAssetId){const[assets]=await c.execute<RowDataPacket[]>(`SELECT fa.id,fa.quantity FROM accounting_fixed_assets fa JOIN internal_stock_movements m ON m.id=fa.acquisition_movement_id WHERE fa.id=? AND fa.agency_id=? AND m.item_id=? FOR UPDATE`,[fixedAssetId,item.agency_id,itemId]);if(!assets[0])throw new HttpError(409,'Immobilisation introuvable pour cet article et cette agence.');const[exits]=await c.execute<RowDataPacket[]>("SELECT id FROM accounting_fixed_asset_events WHERE fixed_asset_id=? AND (state='PREPARED' OR (state='POSTED' AND event_type IN('SALE','SCRAP'))) LIMIT 1 FOR UPDATE",[fixedAssetId]);if(exits[0])throw new HttpError(409,'Immobilisation sortie ou en cours de sortie.');const[assigned]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(quantity-returned_quantity),0) outstanding FROM internal_stock_assignments WHERE fixed_asset_id=?',[fixedAssetId]);if(Number(assigned[0]?.outstanding??0)+Number(quantity)>Number(assets[0].quantity))throw new HttpError(409,'La quantité affectée dépasse la quantité de cette immobilisation.');const[registered]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM accounting_fixed_asset_units WHERE fixed_asset_id=?',[fixedAssetId]);if(!fixedAssetUnitId){const[unidentified]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(quantity-returned_quantity),0) total FROM internal_stock_assignments WHERE fixed_asset_id=? AND fixed_asset_unit_id IS NULL',[fixedAssetId]);if(Number(quantity)+Number(unidentified[0]?.total??0)>Number(assets[0].quantity)-Number(registered[0]?.total??0))throw new HttpError(409,'Choisir une unité identifiée ou libérer une unité non identifiée.')}if(fixedAssetUnitId){const[units]=await c.execute<RowDataPacket[]>('SELECT id FROM accounting_fixed_asset_units WHERE id=? AND fixed_asset_id=? AND agency_id=? FOR UPDATE',[fixedAssetUnitId,fixedAssetId,item.agency_id]);if(!units[0])throw new HttpError(409,'Unité physique introuvable pour cette immobilisation et cette agence.');const[holders]=await c.execute<RowDataPacket[]>('SELECT id FROM internal_stock_assignments WHERE active_fixed_asset_unit_id=? FOR UPDATE',[fixedAssetUnitId]);if(holders[0])throw new HttpError(409,'Cette unité est déjà affectée.')}}
 await c.execute('UPDATE internal_stock_items SET current_quantity=current_quantity-?,updated_by=? WHERE id=?',[quantity,r.user!.sub,itemId]);const[q]=await c.execute<ResultSetHeader>('INSERT INTO internal_stock_assignments(item_id,fixed_asset_id,fixed_asset_unit_id,active_fixed_asset_unit_id,employee_profile_id,agency_id,quantity,assigned_at,notes,created_by,updated_by)VALUES(?,?,?,?,?,?,?,?,?,?,?)',[itemId,fixedAssetId,fixedAssetUnitId,fixedAssetUnitId,employeeId,item.agency_id,quantity,assignedAt,text(r.body.notes,'Notes',false,500),r.user!.sub,r.user!.sub]);await audit(c,r,'internal_stock_assignment',String(q.insertId),'stock.assignment.created',{itemId,employeeId,quantity:Number(quantity),salaryDeductionCreated:false,fixedAssetId,fixedAssetUnitId});return String(q.insertId)});res.status(201).json({id:assignmentId})}));

hrRouter.post('/hr/internal-stock/assignments/:id/return',requirePermission('hr.stock.assignment.manage'),asyncHandler(async(r,res)=>{const assignmentId=id(r.params.id),quantity=positive(r.body.quantity,'Quantité retournée',3),returnedAt=date(r.body.returnedAt,'Date de retour');await hrTransaction(r,async c=>{const[rows]=await c.execute<RowDataPacket[]>('SELECT s.*,i.agency_id FROM internal_stock_assignments s JOIN internal_stock_items i ON i.id=s.item_id WHERE s.id=? FOR UPDATE',[assignmentId]),x=rows[0];if(!x)throw new HttpError(404,'Affectation introuvable.');await assertAgencyTarget(r,'hr.stock.assignment.manage',String(x.agency_id));const remaining=Number(x.quantity)-Number(x.returned_quantity);if(Number(quantity)>remaining)throw new HttpError(409,'La quantité retournée dépasse la quantité encore affectée.');if(x.fixed_asset_unit_id&&Number(quantity)!==remaining)throw new HttpError(409,'Une unité identifiée doit être restituée intégralement.');const total=Number(x.returned_quantity)+Number(quantity),status=total===Number(x.quantity)?'RETURNED':'PARTIALLY_RETURNED';await c.execute('UPDATE internal_stock_assignments SET returned_quantity=?,returned_at=?,status=?,active_fixed_asset_unit_id=?,updated_by=? WHERE id=?',[total.toFixed(3),returnedAt,status,status==='RETURNED'?null:x.active_fixed_asset_unit_id,r.user!.sub,assignmentId]);await c.execute('UPDATE internal_stock_items SET current_quantity=current_quantity+?,updated_by=? WHERE id=?',[quantity,r.user!.sub,x.item_id]);await audit(c,r,'internal_stock_assignment',assignmentId,'stock.assignment.returned',{quantity:Number(quantity),status})});res.json({success:true})}));

hrRouter.get(
  "/hr/budget-categories",
  asyncHandler(async (r, res) => {
    const useFor = String(r.query.useFor ?? "view"),
      context = await rbac(r);
    let permission: string;
    if (useFor === "budget") permission = "hr.budget.manage";
    else if (useFor === "expense") permission = "hr.expense.create";
    else if (useFor === "administration")
      permission = can(context, "hr.budget.category.manage")
        ? "hr.budget.category.manage"
        : "hr.budget.category.view";
    else permission = "hr.budget.category.view";
    const administration =
        useFor === "administration" &&
        permission === "hr.budget.category.manage",
      concessionId = await budgetCategoryConcession(
        r,
        permission,
        r.query.concessionId,
        administration,
      ),
      includeInactive = r.query.includeInactive === "true";
    if (includeInactive && !administration)
      throw new HttpError(
        403,
        "Les catégories inactives sont réservées à l’administration.",
      );
    if ((useFor === "budget" || useFor === "expense") && !concessionId)
      throw new HttpError(400, "Concession cible obligatoire.");
    const params: unknown[] = [];
    let where = "1=1";
    if (concessionId) {
      where += " AND bc.concession_id=?";
      params.push(concessionId);
    }
    if (!includeInactive) where += " AND bc.is_active=TRUE";
    const rows = await query<RowDataPacket[]>(
      `SELECT bc.id,bc.concession_id,c.name concession_name,bc.code,bc.name,bc.is_active,bc.created_at,bc.updated_at FROM budget_categories bc JOIN concessions c ON c.id=bc.concession_id WHERE ${where} ORDER BY c.name,bc.name,bc.id`,
      params,
    );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        concession_id: String(x.concession_id),
        is_active: Boolean(x.is_active),
      })),
    );
  }),
);
hrRouter.get(
  "/hr/budget-category-concessions",
  requirePermission("hr.budget.category.manage"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.budget.category.manage");
    if (scope !== "AGENCY") throw new HttpError(403,"Le scope AGENCY est requis pour administrer les catégories.");
    const rows = await query<RowDataPacket[]>(
      "SELECT c.id,c.name FROM concessions c WHERE c.is_active=TRUE AND c.id=(SELECT concession_id FROM agencies WHERE id=?) ORDER BY c.name,c.id",
      [r.user!.agencyId],
    );
    res.json(rows.map((x) => ({ id: String(x.id), name: String(x.name) })));
  }),
);
hrRouter.post(
  "/hr/budget-categories",
  requirePermission("hr.budget.category.manage"),
  asyncHandler(async (r, res) => {
    const b = r.body as Input,
      concessionId = await budgetCategoryConcession(
        r,
        "hr.budget.category.manage",
        b.concessionId,
        true,
      ),
      code = categoryCode(b.code),
      name = text(b.name, "Nom catégorie", true, 100)!;
    if (!concessionId) throw new HttpError(400, "Concession obligatoire.");
    const categoryId = await hrTransaction(r,async (c) => {
      try {
        const [result] = await c.execute<ResultSetHeader>(
          "INSERT INTO budget_categories(concession_id,code,name,is_active,created_by,updated_by) SELECT ?,?,?,TRUE,?,? FROM concessions WHERE id=? AND is_active=TRUE",
          [concessionId, code, name, r.user!.sub, r.user!.sub, concessionId],
        );
        if (!result.affectedRows)
          throw new HttpError(400, "Concession inexistante ou inactive.");
        await audit(
          c,
          r,
          "budget_category",
          String(result.insertId),
          "budget.category.created",
          { concessionId, code, name },
        );
        return String(result.insertId);
      } catch (error: any) {
        if (error?.code === "ER_DUP_ENTRY")
          throw new HttpError(
            409,
            "Ce code ou ce nom de catégorie existe déjà dans cette concession.",
          );
        throw error;
      }
    });
    res.status(201).json({ id: categoryId });
  }),
);
hrRouter.patch(
  "/hr/budget-categories/:id",
  requirePermission("hr.budget.category.manage"),
  asyncHandler(async (r, res) => {
    const categoryId = id(r.params.id),
      b = r.body as Input,
      scope = await scopeFor(r, "hr.budget.category.manage");
    if (scope !== "AGENCY") throw new HttpError(403,"Le scope AGENCY est requis pour administrer les catégories.");
    const actorCategoryConcession=await actorConcession(r);
    const code = categoryCode(b.code),
      name = text(b.name, "Nom catégorie", true, 100)!;
    await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          "SELECT bc.id,bc.concession_id,bc.code,bc.name,bc.is_active,EXISTS(SELECT 1 FROM budgets b WHERE b.category_id=bc.id) OR EXISTS(SELECT 1 FROM budget_expenses e WHERE e.category_id=bc.id) is_used FROM budget_categories bc WHERE bc.id=? AND bc.concession_id=? FOR UPDATE",
          [categoryId,actorCategoryConcession],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(
          404,
          "Catégorie budgétaire introuvable dans votre périmètre.",
        );
      if (Boolean(current.is_used) && code !== String(current.code))
        throw new HttpError(
          409,
          "Le code d’une catégorie déjà utilisée est immuable.",
        );
      try {
        await c.execute(
          "UPDATE budget_categories SET code=?,name=?,updated_by=? WHERE id=?",
          [code, name, r.user!.sub, categoryId],
        );
      } catch (error: any) {
        if (error?.code === "ER_DUP_ENTRY")
          throw new HttpError(
            409,
            "Ce code ou ce nom de catégorie existe déjà dans cette concession.",
          );
        throw error;
      }
      await audit(
        c,
        r,
        "budget_category",
        categoryId,
        "budget.category.updated",
        {
          concessionId: String(current.concession_id),
          before: { code: current.code, name: current.name },
          after: { code, name },
        },
      );
    });
    res.json({ success: true });
  }),
);
hrRouter.patch(
  "/hr/budget-categories/:id/status",
  requirePermission("hr.budget.category.manage"),
  asyncHandler(async (r, res) => {
    const categoryId = id(r.params.id),
      value = r.body.isActive,
      scope = await scopeFor(r, "hr.budget.category.manage");
    if (scope !== "AGENCY") throw new HttpError(403,"Le scope AGENCY est requis pour administrer les catégories.");
    const actorCategoryConcession=await actorConcession(r);
    if (typeof value !== "boolean")
      throw new HttpError(400, "Statut catégorie invalide.");
    await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          "SELECT bc.id,bc.concession_id,bc.is_active FROM budget_categories bc WHERE bc.id=? AND bc.concession_id=? FOR UPDATE",
          [categoryId,actorCategoryConcession],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(
          404,
          "Catégorie budgétaire introuvable dans votre périmètre.",
        );
      await c.execute(
        "UPDATE budget_categories SET is_active=?,updated_by=? WHERE id=?",
        [value, r.user!.sub, categoryId],
      );
      await audit(
        c,
        r,
        "budget_category",
        categoryId,
        value ? "budget.category.activated" : "budget.category.deactivated",
        {
          concessionId: String(current.concession_id),
          before: { isActive: Boolean(current.is_active) },
          after: { isActive: value },
        },
      );
    });
    res.json({ success: true, isActive: value });
  }),
);

hrRouter.get(
  "/hr/budgets",
  requirePermission("hr.budget.view"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.budget.view"),
      p = budgetPredicate(r, scope),
      context = await rbac(r),
      createScope = context.permissions.get("hr.expense.create"),
      manageScope = context.permissions.get("hr.budget.manage"),
      scopeSql = (value: PermissionScope | null | undefined) =>
        value === "AGENCY"
              ? "b.scope_type='agency' AND b.agency_id=?"
              : "FALSE",
      createParams =
        createScope === "AGENCY"
          ? [r.user!.agencyId]
          : [],
      manageParams =
        manageScope === "AGENCY"
          ? [r.user!.agencyId]
          : [],
      rows = await query<RowDataPacket[]>(
        `SELECT b.*,COALESCE(b.concession_id,ba.concession_id) target_concession_id,a.name agency_name,c.name concession_name,c.currency_code,bc.code category_code,bc.name category_current_name,bc.is_active category_is_active,COALESCE((SELECT SUM(f.amount) FROM budget_fund_movements f WHERE f.budget_id=b.id),0) additional_funds,b.initial_amount+COALESCE((SELECT SUM(f.amount) FROM budget_fund_movements f WHERE f.budget_id=b.id),0) total_allocated,COALESCE(SUM(CASE WHEN e.approval_status='approved' THEN e.amount ELSE 0 END),0) spent,b.initial_amount+COALESCE((SELECT SUM(f.amount) FROM budget_fund_movements f WHERE f.budget_id=b.id),0)-COALESCE(SUM(CASE WHEN e.approval_status='approved' THEN e.amount ELSE 0 END),0) remaining,(${scopeSql(createScope)}) can_create_expense,(${scopeSql(manageScope)}) can_add_funds FROM budgets b LEFT JOIN agencies ba ON ba.id=b.agency_id LEFT JOIN agencies a ON a.id=b.agency_id LEFT JOIN concessions c ON c.id=COALESCE(b.concession_id,ba.concession_id) LEFT JOIN budget_categories bc ON bc.id=b.category_id LEFT JOIN budget_expenses e ON e.budget_id=b.id WHERE ${p.sql} GROUP BY b.id,ba.concession_id,a.name,c.name,c.currency_code,bc.code,bc.name,bc.is_active ORDER BY b.start_date DESC,b.id DESC`,
        [...createParams, ...manageParams, ...p.params],
      );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        agency_id: x.agency_id == null ? null : String(x.agency_id),
        concession_id: x.concession_id == null ? null : String(x.concession_id),
        target_concession_id: String(x.target_concession_id),
        category_id: x.category_id == null ? null : String(x.category_id),
        category_current_name: x.category_current_name ?? x.category,
        category_is_active:
          x.category_id == null ? null : Boolean(x.category_is_active),
        is_legacy: Boolean(x.is_legacy),
        initial_amount: Number(x.initial_amount),
        additional_funds: Number(x.additional_funds),
        total_allocated: Number(x.total_allocated),
        spent: Number(x.spent),
        remaining: Number(x.remaining),
        can_create_expense: Boolean(x.can_create_expense),
        can_add_funds: Boolean(x.can_add_funds),
      })),
    );
  }),
);
hrRouter.get(
  "/hr/budget-targets",
  requirePermission("hr.budget.manage"),
  asyncHandler(async (r, res) => {
    const scope = await scopeFor(r, "hr.budget.manage");
    if (scope === "OWN")
      throw new HttpError(403, "Le scope OWN ne s’applique pas aux budgets.");
    const actor = await activeActorAgency(r),
      agencyWhere =
        "a.id=?",
      agencyParams =
        [actor!.id],
      agencies = await query<RowDataPacket[]>(
        `SELECT a.id,a.name,a.concession_id FROM agencies a WHERE a.is_active=TRUE AND ${agencyWhere} ORDER BY a.name`,
        agencyParams,
      ),
      concessions: RowDataPacket[] = [];
    res.json({
      scope,
      agencies: agencies.map((x) => ({
        id: String(x.id),
        name: String(x.name),
        concessionId: String(x.concession_id),
      })),
      concessions: concessions.map((x) => ({
        id: String(x.id),
        name: String(x.name),
      })),
    });
  }),
);
hrRouter.get(
  "/hr/concessions",
  requirePermission("hr.budget.manage"),
  asyncHandler(async (r, res) => {
    await scopeFor(r, "hr.budget.manage");
    res.json([]);
  }),
);
hrRouter.post(
  "/hr/budgets",
  requirePermission("hr.budget.manage"),
  asyncHandler(async (r, res) => {
    const b = r.body as Input,
      scopeType = String(b.scopeType ?? "");
    if (scopeType !== "agency")
      throw new HttpError(400, "Portée budget invalide.");
    const scope = await scopeFor(r, "hr.budget.manage");
    await activeActorAgency(r);
    let agencyId: string | null = null,
      concessionId: string | null = null,
      targetConcessionId: string;
    if (scopeType === "agency") {
      agencyId = id(b.agencyId);
      await assertAgencyTarget(r, "hr.budget.manage", agencyId);
      const [target] = await query<RowDataPacket[]>(
        "SELECT concession_id FROM agencies WHERE id=? AND is_active=TRUE",
        [agencyId],
      );
      if (!target)
        throw new HttpError(403, "Agence cible inactive ou introuvable.");
      targetConcessionId = String(target.concession_id);
    } else throw new HttpError(400, "Portée budget invalide.");
    const categoryId = optionalId(b.categoryId),
      start = date(b.startDate, "Date de début"),
      end = date(b.endDate, "Date de fin");
    if (start > end)
      throw new HttpError(400, "La date de fin doit suivre la date de début.");
    const amount = positive(b.initialAmount, "Montant initial"),
      label = text(b.label, "Libellé", true)!;
    const budgetId = await hrTransaction(r,async (c) => {
      const category = categoryId
        ? await lockedBudgetCategory(c, categoryId, targetConcessionId, true)
        : null;
      const [result] = await c.execute<ResultSetHeader>(
        "INSERT INTO budgets(scope_type,agency_id,concession_id,label,initial_amount,start_date,end_date,category,category_id,status,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          scopeType,
          agencyId,
          concessionId,
          label,
          amount,
          start,
          end,
          category?.name ?? null,
          categoryId,
          "draft",
          r.user!.sub,
          r.user!.sub,
        ],
      );
      await approvalHistory(
        c,
        r,
        "budget",
        String(result.insertId),
        "created",
        null,
        "draft",
      );
      await audit(c, r, "budget", String(result.insertId), "budget.created", {
        scopeType,
        agencyId,
        concessionId,
        categoryId,
        amount,
        status: "draft",
      });
      return String(result.insertId);
    });
    res.status(201).json({ id: budgetId });
  }),
);
hrRouter.post(
  "/hr/budgets/:id/submit",
  requirePermission("hr.budget.submit"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id);
    await hrTransaction(r,async (c) => {
      const current = await budget(r, "hr.budget.submit", budgetId, c);
      if (!["draft", "rejected"].includes(String(current.status)))
        throw new HttpError(
          409,
          "Seul un budget brouillon ou rejeté peut être soumis.",
        );
      await c.execute(
        "UPDATE budgets SET status='submitted',submitted_by=?,submitted_at=NOW(),decided_by=NULL,decided_at=NULL,decision_reason=NULL,updated_by=? WHERE id=?",
        [r.user!.sub, r.user!.sub, budgetId],
      );
      await approvalHistory(
        c,
        r,
        "budget",
        budgetId,
        "submitted",
        String(current.status),
        "submitted",
      );
      await audit(c, r, "budget", budgetId, "budget.submitted", {
        oldStatus: current.status,
        newStatus: "submitted",
      });
    });
    res.json({ success: true, status: "submitted" });
  }),
);
hrRouter.patch("/hr/budgets/:id",requirePermission("hr.budget.manage"),asyncHandler(async(r,res)=>{const budgetId=id(r.params.id),body=r.body as Input;await hrTransaction(r,async c=>{const current=await budget(r,"hr.budget.manage",budgetId,c);if(!["draft","rejected"].includes(String(current.status)))throw new HttpError(409,"Seul un budget brouillon ou rejeté peut être corrigé.");const label=text(body.label,"Libellé",true)!,amount=positive(body.initialAmount,"Montant initial"),start=date(body.startDate,"Date de début"),end=date(body.endDate,"Date de fin"),categoryId=optionalId(body.categoryId);if(start>end)throw new HttpError(400,"La date de fin doit suivre la date de début.");const category=categoryId?await lockedBudgetCategory(c,categoryId,String(current.target_concession_id),true):null;await c.execute("UPDATE budgets SET label=?,initial_amount=?,start_date=?,end_date=?,category=?,category_id=?,updated_by=? WHERE id=?",[label,amount,start,end,category?.name??null,categoryId,r.user!.sub,budgetId]);await audit(c,r,"budget",budgetId,"budget.updated",{before:{label:current.label,amount:Number(current.initial_amount),startDate:current.start_date,endDate:current.end_date,categoryId:current.category_id},after:{label,amount,startDate:start,endDate:end,categoryId}})});res.json({success:true})}));
hrRouter.post(
  "/hr/budgets/:id/approve",
  requirePermission("hr.budget.approve"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id);
    await hrTransaction(r,async (c) => {
      const current = await budget(r, "hr.budget.approve", budgetId, c);
      if (String(current.status) !== "submitted")
        throw new HttpError(409, "Seul un budget soumis peut être approuvé.");
      await c.execute(
        "UPDATE budgets SET status='active',decided_by=?,decided_at=NOW(),decision_reason=NULL,updated_by=? WHERE id=?",
        [r.user!.sub, r.user!.sub, budgetId],
      );
      await approvalHistory(
        c,
        r,
        "budget",
        budgetId,
        "approved",
        "submitted",
        "active",
      );
      await audit(c, r, "budget", budgetId, "budget.approved", {
        oldStatus: "submitted",
        newStatus: "active",
      });
    });
    res.json({ success: true, status: "active" });
  }),
);
hrRouter.post(
  "/hr/budgets/:id/reject",
  requirePermission("hr.budget.approve"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id),
      reason = decisionReason(r.body.reason, "Motif du rejet");
    await hrTransaction(r,async (c) => {
      const current = await budget(r, "hr.budget.approve", budgetId, c);
      if (String(current.status) !== "submitted")
        throw new HttpError(409, "Seul un budget soumis peut être rejeté.");
      await c.execute(
        "UPDATE budgets SET status='rejected',decided_by=?,decided_at=NOW(),decision_reason=?,updated_by=? WHERE id=?",
        [r.user!.sub, reason, r.user!.sub, budgetId],
      );
      await approvalHistory(
        c,
        r,
        "budget",
        budgetId,
        "rejected",
        "submitted",
        "rejected",
        reason,
      );
      await audit(c, r, "budget", budgetId, "budget.rejected", { reason });
    });
    res.json({ success: true, status: "rejected" });
  }),
);
hrRouter.post(
  "/hr/budgets/:id/reopen",
  requirePermission("hr.budget.manage"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id);
    await hrTransaction(r,async (c) => {
      const current = await budget(r, "hr.budget.manage", budgetId, c);
      if (String(current.status) !== "rejected")
        throw new HttpError(
          409,
          "Seul un budget rejeté peut être remis en brouillon.",
        );
      await c.execute(
        "UPDATE budgets SET status='draft',decision_reason=NULL,updated_by=? WHERE id=?",
        [r.user!.sub, budgetId],
      );
      await approvalHistory(
        c,
        r,
        "budget",
        budgetId,
        "reopened",
        "rejected",
        "draft",
      );
      await audit(c, r, "budget", budgetId, "budget.reopened", {});
    });
    res.json({ success: true, status: "draft" });
  }),
);
hrRouter.post(
  "/hr/budgets/:id/cancel",
  requirePermission("hr.budget.manage"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id),
      reason = decisionReason(r.body.reason, "Motif de l’annulation");
    await hrTransaction(r,async (c) => {
      const current = await budget(r, "hr.budget.manage", budgetId, c);
      if (String(current.status) !== "draft")
        throw new HttpError(
          409,
          "Seul un budget brouillon sans engagement peut être annulé.",
        );
      const [engaged] = await c.execute<RowDataPacket[]>(
        "SELECT COUNT(*) total FROM budget_expenses WHERE budget_id=? AND approval_status='approved'",
        [budgetId],
      );
      if (Number(engaged[0]?.total))
        throw new HttpError(
          409,
          "Un budget comportant des engagements ne peut pas être annulé.",
        );
      await c.execute(
        "UPDATE budgets SET status='cancelled',decision_reason=?,updated_by=? WHERE id=?",
        [reason, r.user!.sub, budgetId],
      );
      await approvalHistory(
        c,
        r,
        "budget",
        budgetId,
        "cancelled",
        "draft",
        "cancelled",
        reason,
      );
      await audit(c, r, "budget", budgetId, "budget.cancelled", { reason });
    });
    res.json({ success: true, status: "cancelled" });
  }),
);
hrRouter.post(
  "/hr/budgets/:id/close",
  requirePermission("hr.budget.manage"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id),
      reason = decisionReason(r.body.reason, "Motif de la clôture");
    await hrTransaction(r,async (c) => {
      const current = await budget(r, "hr.budget.manage", budgetId, c);
      if (String(current.status) !== "active")
        throw new HttpError(409, "Seul un budget approuvé peut être clôturé.");
      // Lock every mutable child before evaluating closure. Expense creation and
      // approval both lock the parent budget, so this lock order serializes them
      // with closure and prevents a request from becoming stranded afterwards.
      const [expenses] = await c.execute<RowDataPacket[]>(
          "SELECT id,approval_status,amount FROM budget_expenses WHERE budget_id=? FOR UPDATE",
          [budgetId],
        ),
        [fundRequests] = await c.execute<RowDataPacket[]>(
          "SELECT id,status FROM budget_fund_requests WHERE budget_id=? FOR UPDATE",
          [budgetId],
        ),
        [reservations] = await c.execute<RowDataPacket[]>(
          "SELECT tr.id,tr.status,tr.active_amount FROM treasury_reservations tr JOIN budget_expenses e ON e.id=tr.budget_expense_id WHERE e.budget_id=? FOR UPDATE",
          [budgetId],
        ),
        pendingExpenses = expenses.filter((x) =>
          ["draft", "submitted"].includes(String(x.approval_status)),
        ).length,
        pendingFunds = fundRequests.filter(
          (x) => String(x.status) === "SUBMITTED",
        ).length,
        activeReservations = reservations.filter(
          (x) => String(x.status) === "ACTIVE" && Number(x.active_amount) > 0,
        ).length,
        [unpaidRows] = await c.execute<RowDataPacket[]>(
          `SELECT e.id FROM budget_expenses e WHERE e.budget_id=? AND e.approval_status='approved' AND e.amount>(SELECT COALESCE(SUM(CASE WHEN rev.id IS NULL THEN d.amount ELSE 0 END),0) FROM budget_expense_disbursements d JOIN treasury_movements tm ON tm.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(tm.source_id AS UNSIGNED)=d.id AND tm.event_type='POSTED' LEFT JOIN treasury_movements rev ON rev.reversal_of_id=tm.id WHERE d.budget_expense_id=e.id) FOR UPDATE`,
          [budgetId],
        );
      if (pendingExpenses || pendingFunds || activeReservations || unpaidRows.length)
        throw new HttpError(
          409,
          `Clôture refusée : ${pendingExpenses} dépense(s) à traiter, ${unpaidRows.length} engagement(s) non soldé(s), ${activeReservations} réservation(s) active(s) et ${pendingFunds} rallonge(s) en attente.`,
        );
      await c.execute(
        "UPDATE budgets SET status='closed',decision_reason=?,updated_by=? WHERE id=?",
        [reason, r.user!.sub, budgetId],
      );
      await approvalHistory(
        c,
        r,
        "budget",
        budgetId,
        "closed",
        "active",
        "closed",
        reason,
      );
      await audit(c, r, "budget", budgetId, "budget.closed", { reason });
    });
    res.json({ success: true, status: "closed" });
  }),
);
hrRouter.get(
  "/hr/budgets/:id/approval-history",
  requirePermission("hr.approval.history.view"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id);
    await budget(r, "hr.approval.history.view", budgetId);
    const rows = await query<RowDataPacket[]>(
      "SELECT h.*,CONCAT_WS(' ',u.first_name,u.last_name) actor_name FROM budget_approval_history h LEFT JOIN users u ON u.id=h.actor_id WHERE (h.entity_type='budget' AND h.entity_id=?) OR (h.entity_type='expense' AND h.entity_id IN(SELECT id FROM budget_expenses WHERE budget_id=?)) ORDER BY h.created_at DESC,h.id DESC",
      [budgetId, budgetId],
    );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        entity_id: String(x.entity_id),
      })),
    );
  }),
);
hrRouter.get(
  "/hr/budgets/:id/funds",
  requirePermission("hr.budget.view"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id);
    await budget(r, "hr.budget.view", budgetId);
    const rows = await query<RowDataPacket[]>(
      `SELECT f.id,f.budget_id,f.movement_type,f.amount,f.reason,f.reference,f.created_at,CONCAT_WS(' ',u.first_name,u.last_name) author_name FROM budget_fund_movements f LEFT JOIN users u ON u.id=f.created_by WHERE f.budget_id=? ORDER BY f.created_at DESC,f.id DESC`,
      [budgetId],
    );
    res.json(
      rows.map((x) => ({
        ...x,
        id: String(x.id),
        budget_id: String(x.budget_id),
        amount: Number(x.amount),
      })),
    );
  }),
);
hrRouter.post(
  "/hr/budgets/:id/funds",
  requirePermission("hr.budget.fund.request"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id),
      amount = positive(r.body.amount, "Montant"),
      reason = decisionReason(r.body.reason, "Motif de la rallonge"),
      reference = text(r.body.reference, "Référence", false, 100),
      requestId = await hrTransaction(r,async (c) => {
        const current = await budget(r, "hr.budget.fund.request", budgetId, c);
        if (String(current.status) !== "active")
          throw new HttpError(
            409,
            "Seul un budget approuvé peut recevoir une rallonge.",
          );
        const [result] = await c.execute<ResultSetHeader>(
          "INSERT INTO budget_fund_requests(budget_id,amount,reason,reference,requested_by) VALUES(?,?,?,?,?)",
          [budgetId, amount, reason, reference, r.user!.sub],
        );
        await audit(
          c,
          r,
          "budget_fund_request",
          String(result.insertId),
          "budget.fund.requested",
          {
            budgetId,
            amount,
            reason,
            reference,
            initialAmount: Number(current.initial_amount),
          },
        );
        return String(result.insertId);
      });
    res.status(201).json({ id: requestId, amount: Number(amount),status:"SUBMITTED" });
  }),
);
hrRouter.get("/hr/budget-fund-requests",requirePermission("hr.budget.fund.request.view"),asyncHandler(async(r,res)=>{const scope=await scopeFor(r,"hr.budget.fund.request.view"),p=budgetPredicate(r,scope),rows=await query<RowDataPacket[]>(`SELECT fr.*,b.label budget_label,CONCAT_WS(' ',u.first_name,u.last_name) requester_name,CONCAT_WS(' ',d.first_name,d.last_name) decider_name FROM budget_fund_requests fr JOIN budgets b ON b.id=fr.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id LEFT JOIN users u ON u.id=fr.requested_by LEFT JOIN users d ON d.id=fr.decided_by WHERE ${p.sql} ORDER BY fr.requested_at DESC,fr.id DESC`,p.params);res.json(rows.map(x=>({...x,id:String(x.id),budget_id:String(x.budget_id),amount:Number(x.amount),fund_movement_id:x.fund_movement_id==null?null:String(x.fund_movement_id)})))}));
hrRouter.post("/hr/budget-fund-requests/:id/approve",requirePermission("hr.budget.fund.approve"),asyncHandler(async(r,res)=>{const requestId=id(r.params.id),scope=await scopeFor(r,"hr.budget.fund.approve"),p=budgetPredicate(r,scope);const movementId=await hrTransaction(r,async c=>{const[rows]=await c.execute<RowDataPacket[]>(`SELECT fr.*,b.status budget_status FROM budget_fund_requests fr JOIN budgets b ON b.id=fr.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE fr.id=? AND ${p.sql} FOR UPDATE`,[requestId,...p.params]),row=rows[0];if(!row)throw new HttpError(404,"Demande de rallonge introuvable.");if(row.status!=="SUBMITTED")throw new HttpError(409,"Demande déjà traitée.");if(row.budget_status!=="active")throw new HttpError(409,"Le budget n’est plus actif.");const[result]=await c.execute<ResultSetHeader>("INSERT INTO budget_fund_movements(budget_id,movement_type,amount,reason,reference,created_by) VALUES(?,'additional_allocation',?,?,?,?)",[row.budget_id,row.amount,row.reason,row.reference,r.user!.sub]);const movementId=String(result.insertId);await c.execute("UPDATE budget_fund_requests SET status='APPROVED',decided_by=?,decided_at=NOW(),fund_movement_id=? WHERE id=?",[r.user!.sub,movementId,requestId]);await audit(c,r,"budget_fund_request",requestId,"budget.fund.approved",{movementId,amount:Number(row.amount)});return movementId});res.json({success:true,status:"APPROVED",movementId})}));
hrRouter.post("/hr/budget-fund-requests/:id/reject",requirePermission("hr.budget.fund.approve"),asyncHandler(async(r,res)=>{const requestId=id(r.params.id),why=decisionReason(r.body.reason,"Motif du rejet"),scope=await scopeFor(r,"hr.budget.fund.approve"),p=budgetPredicate(r,scope);await hrTransaction(r,async c=>{const[rows]=await c.execute<RowDataPacket[]>(`SELECT fr.* FROM budget_fund_requests fr JOIN budgets b ON b.id=fr.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE fr.id=? AND ${p.sql} FOR UPDATE`,[requestId,...p.params]),row=rows[0];if(!row)throw new HttpError(404,"Demande de rallonge introuvable.");if(row.status!=="SUBMITTED")throw new HttpError(409,"Demande déjà traitée.");await c.execute("UPDATE budget_fund_requests SET status='REJECTED',decided_by=?,decided_at=NOW(),decision_reason=? WHERE id=?",[r.user!.sub,why,requestId]);await audit(c,r,"budget_fund_request",requestId,"budget.fund.rejected",{reason:why})});res.json({success:true,status:"REJECTED"})}));
hrRouter.get("/hr/expenses",requirePermission("hr.expense.view"),asyncHandler(async(r,res)=>{
  const scope=await scopeFor(r,"hr.expense.view"),p=budgetPredicate(r,scope),{page,pageSize,offset}=pagination(r.query),where=[p.sql],values:any[]=[...p.params];
  if(r.query.budgetId){where.push("e.budget_id=?");values.push(id(r.query.budgetId))}
  if(r.query.status){const status=String(r.query.status);if(!["draft","submitted","approved","rejected","cancelled"].includes(status))throw new HttpError(400,"Statut de dépense invalide.");where.push("e.approval_status=?");values.push(status)}
  if(r.query.from){where.push("e.expense_date>=?");values.push(date(r.query.from,"Date de début"))}
  if(r.query.to){where.push("e.expense_date<=?");values.push(date(r.query.to,"Date de fin"))}
  if(r.query.search){const term=`%${String(r.query.search).trim().slice(0,120)}%`;where.push("(e.label LIKE ? OR e.reference LIKE ? OR b.label LIKE ?)");values.push(term,term,term)}
  const clause=where.join(" AND "),context=await rbac(r),disburseScope=context.permissions.get("hr.expense.disburse"),actorConcessionId=null;
  const [counts,rows]=await Promise.all([
    query<RowDataPacket[]>(`SELECT COUNT(*) total FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE ${clause}`,values),
    query<RowDataPacket[]>(`SELECT e.*,b.label budget_label,b.scope_type,b.agency_id,COALESCE(b.concession_id,ba.concession_id) target_concession_id,bc.name category_current_name,bc.is_active category_is_active,(SELECT COALESCE(SUM(CASE WHEN reversal.id IS NULL THEN d.amount ELSE 0 END),0) FROM budget_expense_disbursements d JOIN treasury_movements original ON original.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(original.source_id AS UNSIGNED)=d.id AND original.event_type='POSTED' LEFT JOIN treasury_movements reversal ON reversal.reversal_of_id=original.id WHERE d.budget_expense_id=e.id) disbursed_amount FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id LEFT JOIN budget_categories bc ON bc.id=e.category_id WHERE ${clause} ORDER BY e.expense_date DESC,e.id DESC LIMIT ? OFFSET ?`,[...values,pageSize,offset])
  ]);
  res.json({items:rows.map(x=>{const amount=Number(x.amount),paid=Number(x.disbursed_amount),remaining=Math.max(0,amount-paid),canDisburse=(false)||(disburseScope==="AGENCY"&&x.scope_type==="agency"&&String(x.agency_id)===String(r.user!.agencyId));return{...x,id:String(x.id),budget_id:String(x.budget_id),amount,disbursed_amount:paid,remaining_to_disburse:remaining,financial_status:paid===0?"NOT_DISBURSED":remaining===0?"DISBURSED":"PARTIALLY_DISBURSED",can_disburse:canDisburse}}),total:Number(counts[0]?.total??0),page,pageSize});
}));
hrRouter.get(
  "/hr/budgets/:id/expenses",
  requirePermission("hr.expense.view"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id),
      current = await budget(r, "hr.expense.view", budgetId),
      context = await rbac(r),
      disburseScope = context.permissions.get("hr.expense.disburse"),
      actorConcessionId =
        null,
      canDisburse =
        (false) ||
        (disburseScope === "AGENCY" &&
          current.scope_type === "agency" &&
          String(current.agency_id) === String(r.user!.agencyId));
    const rows = await query<RowDataPacket[]>(
      `SELECT e.*,bc.code category_code,bc.name category_current_name,bc.is_active category_is_active,CONCAT_WS(' ',u.first_name,u.last_name) author_name,(SELECT COALESCE(SUM(CASE WHEN reversal.id IS NULL THEN d.amount ELSE 0 END),0) FROM budget_expense_disbursements d JOIN treasury_movements original ON original.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(original.source_id AS UNSIGNED)=d.id AND original.event_type='POSTED' LEFT JOIN treasury_movements reversal ON reversal.reversal_of_id=original.id WHERE d.budget_expense_id=e.id) disbursed_amount FROM budget_expenses e LEFT JOIN budget_categories bc ON bc.id=e.category_id LEFT JOIN users u ON u.id=e.created_by WHERE e.budget_id=? ORDER BY e.expense_date DESC,e.id DESC`,
      [budgetId],
    );
    res.json(
      rows.map((x) => {
        const expenseAmount = Number(x.amount),
          disbursedAmount = Number(x.disbursed_amount),
          remainingAmount = Math.max(0, expenseAmount - disbursedAmount);
        return {
          ...x,
          id: String(x.id),
          budget_id: String(x.budget_id),
          category_id: x.category_id == null ? null : String(x.category_id),
          category_current_name: x.category_current_name ?? x.category,
          category_is_active:
            x.category_id == null ? null : Boolean(x.category_is_active),
          amount: expenseAmount,
          disbursed_amount: disbursedAmount,
          remaining_to_disburse: remainingAmount,
          financial_status:
            disbursedAmount === 0
              ? "NOT_DISBURSED"
              : remainingAmount === 0
                ? "DISBURSED"
                : "PARTIALLY_DISBURSED",
          can_disburse: canDisburse,
        };
      }),
    );
  }),
);
hrRouter.post(
  "/hr/budgets/:id/expenses",
  requirePermission("hr.expense.create"),
  asyncHandler(async (r, res) => {
    const budgetId = id(r.params.id),
      amount = positive(r.body.amount, "Montant"),
      expenseDate = date(r.body.expenseDate, "Date de dépense"),
      label = text(r.body.label, "Libellé", true)!,
      categoryId = optionalId(r.body.categoryId);
    const expenseId = await hrTransaction(r,async (c) => {
      const b = await budget(r, "hr.expense.create", budgetId, c);
      if (String(b.status) !== "active")
        throw new HttpError(
          409,
          "Le budget doit être approuvé avant toute demande de dépense.",
        );
      if (
        expenseDate < String(b.start_date) ||
        expenseDate > String(b.end_date)
      )
        throw new HttpError(
          409,
          "La dépense est hors de la période du budget.",
        );
      const category = categoryId
          ? await lockedBudgetCategory(
              c,
              categoryId,
              String(b.target_concession_id),
              true,
            )
          : null,
        [result] = await c.execute<ResultSetHeader>(
          "INSERT INTO budget_expenses(budget_id,label,amount,expense_date,category,category_id,reference,approval_status,created_by) VALUES(?,?,?,?,?,?,?,'draft',?)",
          [
            budgetId,
            label,
            amount,
            expenseDate,
            category?.name ?? null,
            categoryId,
            text(r.body.reference, "Référence", false, 100),
            r.user!.sub,
          ],
        );
      await approvalHistory(
        c,
        r,
        "expense",
        String(result.insertId),
        "created",
        null,
        "draft",
      );
      await audit(
        c,
        r,
        "budget_expense",
        String(result.insertId),
        "expense.created",
        { budgetId, categoryId, amount, status: "draft" },
      );
      return String(result.insertId);
    });
    res.status(201).json({ id: expenseId });
  }),
);
hrRouter.post(
  "/hr/expenses/:id/submit",
  requirePermission("hr.expense.submit"),
  asyncHandler(async (r, res) => {
    const expenseId = id(r.params.id),
      scope = await scopeFor(r, "hr.expense.submit"),
      p = budgetPredicate(r, scope);
    await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          `SELECT e.* FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE e.id=? AND ${p.sql} FOR UPDATE`,
          [expenseId, ...p.params],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(404, "Dépense introuvable dans votre périmètre.");
      if (!["draft", "rejected"].includes(String(current.approval_status)))
        throw new HttpError(
          409,
          "Seule une dépense brouillon ou rejetée peut être soumise.",
        );
      await c.execute(
        "UPDATE budget_expenses SET approval_status='submitted',submitted_by=?,submitted_at=NOW(),decided_by=NULL,decided_at=NULL,decision_reason=NULL WHERE id=?",
        [r.user!.sub, expenseId],
      );
      await approvalHistory(
        c,
        r,
        "expense",
        expenseId,
        "submitted",
        String(current.approval_status),
        "submitted",
      );
      await audit(c, r, "budget_expense", expenseId, "expense.submitted", {});
    });
    res.json({ success: true, status: "submitted" });
  }),
);
hrRouter.post(
  "/hr/expenses/:id/approve",
  requirePermission("hr.expense.approve"),
  asyncHandler(async (r, res) => {
    const expenseId = id(r.params.id),
      scope = await scopeFor(r, "hr.expense.approve"),
      p = budgetPredicate(r, scope);
    await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          `SELECT e.*,b.initial_amount,b.status FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE e.id=? AND ${p.sql} FOR UPDATE`,
          [expenseId, ...p.params],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(404, "Dépense introuvable dans votre périmètre.");
      if (String(current.approval_status) !== "submitted")
        throw new HttpError(
          409,
          "Seule une dépense soumise peut être approuvée.",
        );
      if (String(current.status) !== "active")
        throw new HttpError(409, "Le budget associé n’est pas approuvé.");
      const [funds] = await c.execute<RowDataPacket[]>(
          "SELECT COALESCE(SUM(amount),0) total FROM budget_fund_movements WHERE budget_id=?",
          [current.budget_id],
        ),
        [engaged] = await c.execute<RowDataPacket[]>(
          "SELECT COALESCE(SUM(amount),0) total FROM budget_expenses WHERE budget_id=? AND approval_status='approved' FOR UPDATE",
          [current.budget_id],
        ),
        remaining =
          Number(current.initial_amount) +
          Number(funds[0]?.total ?? 0) -
          Number(engaged[0]?.total ?? 0);
      if (Number(current.amount) > remaining)
        throw new HttpError(
          409,
          "Montant supérieur au budget disponible au moment de l’approbation.",
        );
      await c.execute(
        "UPDATE budget_expenses SET approval_status='approved',decided_by=?,decided_at=NOW(),decision_reason=NULL WHERE id=?",
        [r.user!.sub, expenseId],
      );
      await approvalHistory(
        c,
        r,
        "expense",
        expenseId,
        "approved",
        "submitted",
        "approved",
      );
      await audit(c, r, "budget_expense", expenseId, "expense.approved", {
        remainingBefore: remaining,
        amount: Number(current.amount),
      });
    });
    res.json({ success: true, status: "approved" });
  }),
);
hrRouter.post(
  "/hr/expenses/:id/reject",
  requirePermission("hr.expense.approve"),
  asyncHandler(async (r, res) => {
    const expenseId = id(r.params.id),
      reason = decisionReason(r.body.reason, "Motif du rejet"),
      scope = await scopeFor(r, "hr.expense.approve"),
      p = budgetPredicate(r, scope);
    await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          `SELECT e.* FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE e.id=? AND ${p.sql} FOR UPDATE`,
          [expenseId, ...p.params],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(404, "Dépense introuvable dans votre périmètre.");
      if (String(current.approval_status) !== "submitted")
        throw new HttpError(
          409,
          "Seule une dépense soumise peut être rejetée.",
        );
      await c.execute(
        "UPDATE budget_expenses SET approval_status='rejected',decided_by=?,decided_at=NOW(),decision_reason=? WHERE id=?",
        [r.user!.sub, reason, expenseId],
      );
      await approvalHistory(
        c,
        r,
        "expense",
        expenseId,
        "rejected",
        "submitted",
        "rejected",
        reason,
      );
      await audit(c, r, "budget_expense", expenseId, "expense.rejected", {
        reason,
      });
    });
    res.json({ success: true, status: "rejected" });
  }),
);
hrRouter.post(
  "/hr/expenses/:id/cancel",
  requirePermission("hr.expense.cancel"),
  asyncHandler(async (r, res) => {
    const expenseId = id(r.params.id),
      reason = decisionReason(r.body.reason, "Motif de l’annulation"),
      scope = await scopeFor(r, "hr.expense.cancel"),
      p = budgetPredicate(r, scope);
    const result=await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          `SELECT e.*,b.scope_type,b.agency_id,COALESCE(b.concession_id,ba.concession_id) target_concession_id FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE e.id=? AND ${p.sql} FOR UPDATE`,
          [expenseId, ...p.params],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(404, "Dépense introuvable dans votre périmètre.");
      if (String(current.approval_status) === "cancelled")
        throw new HttpError(409, "La dépense est déjà annulée.");
      const [paid] = await c.execute<RowDataPacket[]>(
        "SELECT COALESCE(SUM(CASE WHEN reversal.id IS NULL THEN d.amount ELSE 0 END),0) total FROM budget_expense_disbursements d JOIN treasury_movements tm ON tm.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(tm.source_id AS UNSIGNED)=d.id AND tm.event_type='POSTED' LEFT JOIN treasury_movements reversal ON reversal.reversal_of_id=tm.id WHERE d.budget_expense_id=?",
        [expenseId],
      );
      const disbursed=Number(paid[0]?.total??0);
      if (disbursed>0)
        throw new HttpError(
          409,
          disbursed<Number(current.amount)
            ? "Cette dépense est partiellement décaissée. Un traitement spécifique du solde restant est nécessaire."
            : "Cette dépense est totalement décaissée. Utilisez les mécanismes financiers de régularisation appropriés.",
        );
      const [reservations]=await c.execute<RowDataPacket[]>("SELECT id,status FROM treasury_reservations WHERE budget_expense_id=? AND status IN('SUBMITTED','ACTIVE') FOR UPDATE",[expenseId]);
      if(reservations.some(x=>x.status==='ACTIVE'))
        throw new HttpError(
          409,
          "Cette dépense possède une réservation de liquidités active. Veuillez d'abord faire annuler ou libérer la réservation.",
        );
      if(reservations.length)throw new HttpError(409,"Cette dépense possède une demande de réservation en attente. Veuillez d’abord la clôturer.");
      await c.execute(
        "UPDATE budget_expenses SET approval_status='cancelled',decided_by=?,decided_at=NOW(),decision_reason=? WHERE id=?",
        [r.user!.sub,reason, expenseId],
      );
      await approvalHistory(
        c,
        r,
        "expense",
        expenseId,
        "cancelled",
        String(current.approval_status),
        "cancelled",
        reason,
      );
      await audit(c, r, "budget_expense", expenseId, "expense.cancelled", {
        reason,previousStatus:String(current.approval_status),releasedCommitment:String(current.approval_status)==='approved'?Number(current.amount):0,
      });
      const agencyIds=current.scope_type==='agency'
        ?[String(current.agency_id)]
        :(await c.execute<RowDataPacket[]>('SELECT id FROM agencies WHERE concession_id=?',[current.target_concession_id]))[0].map(x=>String(x.id));
      return{agencyIds,label:String(current.label),reference:current.reference?String(current.reference):null};
    });
    emitToAgenciesAndGlobals(result.agencyIds,'hr:expense-updated',{id:expenseId,action:'cancelled'});
    for(const agencyId of result.agencyIds)await notifyPermissions({
      agencyId,
      permissions:['hr.expense.view'],
      excludeUserIds:[r.user!.sub],
      subject:'Dépense annulée',
      message:`La dépense « ${result.label} »${result.reference?` (${result.reference})`:''} a été annulée.`,
      eventType:'hr.expense.cancelled',
      referenceType:'budget_expense',
      referenceId:expenseId,
      eventKey:`hr.expense.cancelled:${expenseId}`,
      priority:'normal',
      actorType:'human',
      actorUserId:r.user!.sub,
    });
    res.json({ success: true, status: "cancelled" });
  }),
);

hrRouter.get(
  "/hr/overview",
  requirePermission("hr.view"),
  asyncHandler(async (r, res) => {
    const context = await rbac(r),
      result: Input = {};
    if (can(context, "hr.employees.view")) {
      const p = employeePredicate(
          r,
          context.permissions.get("hr.employees.view") ?? null,
        ),
        rows = await query<RowDataPacket[]>(
          `SELECT ep.agency_id,COALESCE(a.name,'Structure centrale') agency_name,COUNT(*) employees FROM employee_profiles ep LEFT JOIN agencies a ON a.id=ep.agency_id WHERE ep.employment_status='active' AND ${p.sql} GROUP BY ep.agency_id,a.name ORDER BY agency_name`,
          p.params,
        );
      result.headcountByAgency = rows.map((x) => ({
        agencyId: x.agency_id == null ? null : String(x.agency_id),
        agencyName: String(x.agency_name),
        employees: Number(x.employees),
      }));
      result.activeEmployees = rows.reduce(
        (sum, x) => sum + Number(x.employees),
        0,
      );
    }
    if (can(context, "hr.salary.view")) {
      const p = employeePredicate(
        r,
        context.permissions.get("hr.salary.view") ?? null,
      );
      const [row] = await query<RowDataPacket[]>(
        `SELECT COALESCE(SUM(sh.amount),0) total FROM employee_profiles ep JOIN salary_history sh ON sh.id=(SELECT x.id FROM salary_history x WHERE x.employee_profile_id=ep.id AND x.effective_date<=CURDATE() ORDER BY x.effective_date DESC,x.id DESC LIMIT 1) WHERE ep.employment_status='active' AND ${p.sql}`,
        p.params,
      );
      result.payroll = Number(row?.total ?? 0);
    }
    if (can(context, "hr.stock.view")) {
      const p = agencyPredicate(
        r,
        context.permissions.get("hr.stock.view") ?? null,
        "a",
      );
      const [row] = await query<RowDataPacket[]>(
        `SELECT COUNT(*) items,COALESCE(SUM(i.current_quantity<=i.minimum_quantity),0) low FROM internal_stock_items i JOIN agencies a ON a.id=i.agency_id WHERE i.is_active=TRUE AND ${p.sql}`,
        p.params,
      );
      result.stockItems = Number(row?.items ?? 0);
      result.lowStockItems = Number(row?.low ?? 0);
      result.stockStatus = [
        {
          label: "Stock normal",
          value: Math.max(0, Number(row?.items ?? 0) - Number(row?.low ?? 0)),
        },
        { label: "Sous seuil", value: Number(row?.low ?? 0) },
      ];
    }
    if (can(context, "hr.budget.view")) {
      const p = budgetPredicate(
        r,
        context.permissions.get("hr.budget.view") ?? null,
      );
      const [row] = await query<RowDataPacket[]>(
          `SELECT COALESCE(SUM(b.initial_amount+(SELECT COALESCE(SUM(f.amount),0) FROM budget_fund_movements f WHERE f.budget_id=b.id)),0) total,COALESCE(SUM((SELECT COALESCE(SUM(e.amount),0) FROM budget_expenses e WHERE e.budget_id=b.id AND e.approval_status='approved')),0) engaged,COALESCE(SUM((SELECT COALESCE(SUM(CASE WHEN reversal.id IS NULL THEN d.amount ELSE 0 END),0) FROM budget_expense_disbursements d JOIN budget_expenses e ON e.id=d.budget_expense_id JOIN treasury_movements original ON original.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(original.source_id AS UNSIGNED)=d.id AND original.event_type='POSTED' LEFT JOIN treasury_movements reversal ON reversal.reversal_of_id=original.id WHERE e.budget_id=b.id)),0) disbursed FROM budgets b LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE b.status='active' AND ${p.sql}`,
          p.params,
        ),
        total = Number(row?.total ?? 0),
        engaged = Number(row?.engaged ?? 0),
        disbursed = Number(row?.disbursed ?? 0);
      result.activeBudget = total;
      result.expenses = engaged;
      result.disbursedExpenses=disbursed;
      result.remainingToDisburse=Math.max(0,engaged-disbursed);
      result.remainingBudget = total - engaged;
      result.budgetSummary = [
        { label: "Alloué", value: total },
        { label: "Engagé", value: engaged },
        { label: "Décaissé", value: disbursed },
        { label: "Reste à décaisser", value: Math.max(0,engaged-disbursed) },
        { label: "Disponible", value: total - engaged },
      ];
    }
    if (can(context, "hr.expense.view")) {
      const p = budgetPredicate(
          r,
          context.permissions.get("hr.expense.view") ?? null,
        ),
        rows = await query<RowDataPacket[]>(
          `SELECT DATE_FORMAT(original.value_date,'%Y-%m') period,COALESCE(SUM(CASE WHEN reversal.id IS NULL THEN d.amount ELSE 0 END),0) spent FROM budget_expense_disbursements d JOIN budget_expenses e ON e.id=d.budget_expense_id JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id JOIN treasury_movements original ON original.source_type='BUDGET_EXPENSE_DISBURSEMENT' AND CAST(original.source_id AS UNSIGNED)=d.id AND original.event_type='POSTED' LEFT JOIN treasury_movements reversal ON reversal.reversal_of_id=original.id WHERE original.value_date>=DATE_SUB(DATE_FORMAT(CURDATE(),'%Y-%m-01'),INTERVAL 5 MONTH) AND original.value_date<=LAST_DAY(CURDATE()) AND ${p.sql} GROUP BY DATE_FORMAT(original.value_date,'%Y-%m') ORDER BY period`,
          p.params,
        );
      result.expenseTrend = rows.map((x) => ({
        period: String(x.period),
        spent: Number(x.spent),
      }));
      result.periodExpenses = rows.reduce((sum, x) => sum + Number(x.spent), 0);
    }
    res.json(result);
  }),
);

hrRouter.get(
  "/hr/reporting",
  requirePermission("hr.reporting.view"),
  asyncHandler(async (r, res) => {
    const context = await rbac(r),
      { from, to } = reportPeriod(r.query),
      out: Input = { period: { from, to } },
      reportScope = context.permissions.get("hr.reporting.view") ?? null,
      agencyId = r.query.agencyId ? id(r.query.agencyId) : null,
      concessionId = r.query.concessionId ? id(r.query.concessionId) : null,
      agencyFilter = agencyId ? " AND a.id=?" : "",
      concessionFilter = concessionId ? " AND a.concession_id=?" : "",
      organizationParams = [
        ...(agencyId ? [agencyId] : []),
        ...(concessionId ? [concessionId] : []),
      ];
    if (can(context, "hr.employees.view")) {
      const p = andPredicates(
          employeePredicate(
            r,
            context.permissions.get("hr.employees.view") ?? null,
          ),
          employeePredicate(r, reportScope),
        ),
        rows = await query<RowDataPacket[]>(
          `SELECT ep.agency_id,COALESCE(a.name,'Structure centrale') agency_name,c.id concession_id,c.name concession_name,COUNT(*) employees FROM employee_profiles ep LEFT JOIN agencies a ON a.id=ep.agency_id JOIN concessions c ON c.id=ep.concession_id WHERE ep.employment_status='active' AND ${p.sql}${agencyId ? " AND ep.agency_id=?" : ""}${concessionId ? " AND ep.concession_id=?" : ""} GROUP BY ep.agency_id,a.name,c.id,c.name ORDER BY agency_name`,
          [...p.params, ...organizationParams],
        );
      out.headcount = rows.map((x) => ({
        ...x,
        agency_id: x.agency_id == null ? null : String(x.agency_id),
        concession_id: String(x.concession_id),
        employees: Number(x.employees),
      }));
    }
    if (can(context, "hr.salary.view")) {
      const p = andPredicates(
          employeePredicate(
            r,
            context.permissions.get("hr.salary.view") ?? null,
          ),
          employeePredicate(r, reportScope),
        ),
        rows = await query<RowDataPacket[]>(
          `SELECT ep.agency_id,COALESCE(a.name,'Structure centrale') agency_name,COALESCE(SUM(sh.amount),0) payroll FROM employee_profiles ep LEFT JOIN agencies a ON a.id=ep.agency_id JOIN salary_history sh ON sh.id=(SELECT x.id FROM salary_history x WHERE x.employee_profile_id=ep.id AND x.effective_date<=CURDATE() ORDER BY x.effective_date DESC,x.id DESC LIMIT 1) WHERE ep.employment_status='active' AND ${p.sql}${agencyId ? " AND ep.agency_id=?" : ""}${concessionId ? " AND ep.concession_id=?" : ""} GROUP BY ep.agency_id,a.name ORDER BY agency_name`,
          [...p.params, ...organizationParams],
        );
      out.payroll = rows.map((x) => ({
        ...x,
        agency_id: x.agency_id == null ? null : String(x.agency_id),
        payroll: Number(x.payroll),
      }));
    }
    if (can(context, "hr.stock.view")) {
      const p = andPredicates(
          agencyPredicate(
            r,
            context.permissions.get("hr.stock.view") ?? null,
            "a",
          ),
          agencyPredicate(r, reportScope, "a"),
        ),
        rows = await query<RowDataPacket[]>(
          `SELECT a.id agency_id,a.name agency_name,COUNT(*) items,COALESCE(SUM(i.current_quantity<=i.minimum_quantity),0) low_items FROM internal_stock_items i JOIN agencies a ON a.id=i.agency_id WHERE i.is_active=TRUE AND ${p.sql}${agencyFilter}${concessionFilter} GROUP BY a.id,a.name ORDER BY a.name`,
          [...p.params, ...organizationParams],
        );
      out.stock = rows.map((x) => ({
        ...x,
        agency_id: String(x.agency_id),
        items: Number(x.items),
        low_items: Number(x.low_items),
      }));
    }
    if (can(context, "hr.budget.view")) {
      const p = andPredicates(
          budgetPredicate(r, context.permissions.get("hr.budget.view") ?? null),
          budgetPredicate(r, reportScope),
        ),
        budgetAgencyFilter = agencyId
          ? " AND b.scope_type='agency' AND b.agency_id=?"
          : "",
        budgetConcessionFilter = concessionId
          ? " AND COALESCE(b.concession_id,ba.concession_id)=?"
          : "",
        budgetParams = [
          ...p.params,
          ...(agencyId ? [agencyId] : []),
          ...(concessionId ? [concessionId] : []),
        ],
        rows = await query<RowDataPacket[]>(
          `SELECT b.category_id,bc.code category_code,COALESCE(bc.name,CASE WHEN b.category_id IS NULL THEN b.category END,'Sans catégorie') category_name,COALESCE(SUM(b.initial_amount),0) initial_amount,COALESCE(SUM((SELECT COALESCE(SUM(f.amount),0) FROM budget_fund_movements f WHERE f.budget_id=b.id)),0) additional_funds,COALESCE(SUM(b.initial_amount+(SELECT COALESCE(SUM(f.amount),0) FROM budget_fund_movements f WHERE f.budget_id=b.id)),0) total_allocated,COALESCE(SUM((SELECT COALESCE(SUM(e.amount),0) FROM budget_expenses e WHERE e.budget_id=b.id AND e.approval_status='approved' AND e.expense_date BETWEEN ? AND ?)),0) spent FROM budgets b LEFT JOIN agencies ba ON ba.id=b.agency_id LEFT JOIN budget_categories bc ON bc.id=b.category_id WHERE b.start_date<=? AND b.end_date>=? AND ${p.sql}${budgetAgencyFilter}${budgetConcessionFilter} GROUP BY b.category_id,bc.code,category_name ORDER BY category_name`,
          [from, to, to, from, ...budgetParams],
        );
      out.budgets = rows.map((x) => ({
        ...x,
        category_id: x.category_id == null ? null : String(x.category_id),
        initial_amount: Number(x.initial_amount),
        additional_funds: Number(x.additional_funds),
        total_allocated: Number(x.total_allocated),
        spent: Number(x.spent),
        remaining: Number(x.total_allocated) - Number(x.spent),
      }));
    }
    if (can(context, "hr.expense.view")) {
      const p = andPredicates(
          budgetPredicate(
            r,
            context.permissions.get("hr.expense.view") ?? null,
          ),
          budgetPredicate(r, reportScope),
        ),
        budgetAgencyFilter = agencyId
          ? " AND b.scope_type='agency' AND b.agency_id=?"
          : "",
        budgetConcessionFilter = concessionId
          ? " AND COALESCE(b.concession_id,ba.concession_id)=?"
          : "",
        budgetParams = [
          ...p.params,
          ...(agencyId ? [agencyId] : []),
          ...(concessionId ? [concessionId] : []),
        ],
        categoryRows = await query<RowDataPacket[]>(
          `SELECT e.category_id,bc.code category_code,COALESCE(bc.name,CASE WHEN e.category_id IS NULL THEN e.category END,'Sans catégorie') category_name,COALESCE(SUM(e.amount),0) spent FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id LEFT JOIN budget_categories bc ON bc.id=e.category_id WHERE e.approval_status='approved' AND e.expense_date BETWEEN ? AND ? AND ${p.sql}${budgetAgencyFilter}${budgetConcessionFilter} GROUP BY e.category_id,bc.code,category_name ORDER BY category_name`,
          [from, to, ...budgetParams],
        ),
        trendRows = await query<RowDataPacket[]>(
          `SELECT DATE_FORMAT(e.expense_date,'%Y-%m') period,COALESCE(SUM(e.amount),0) spent FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE e.approval_status='approved' AND e.expense_date BETWEEN ? AND ? AND ${p.sql}${budgetAgencyFilter}${budgetConcessionFilter} GROUP BY DATE_FORMAT(e.expense_date,'%Y-%m') ORDER BY period`,
          [from, to, ...budgetParams],
        );
      out.expenseCategories = categoryRows.map((x) => ({
        ...x,
        category_id: x.category_id == null ? null : String(x.category_id),
        spent: Number(x.spent),
      }));
      out.expenseTrend = trendRows.map((x) => ({
        period: String(x.period),
        spent: Number(x.spent),
      }));
    }
    res.json(out);
  }),
);

// Les montants et dates sont immuables en V1. Cette permission administre
// uniquement les métadonnées ; toute correction financière future devra être
// une annulation auditable plutôt qu'une réécriture de l'historique.
hrRouter.patch(
  "/hr/expenses/:id",
  requirePermission("hr.expense.manage"),
  asyncHandler(async (r, res) => {
    const expenseId = id(r.params.id),
      scope = await scopeFor(r, "hr.expense.manage"),
      p = budgetPredicate(r, scope),
      body = r.body as Input;
    await hrTransaction(r,async (c) => {
      const [rows] = await c.execute<RowDataPacket[]>(
          `SELECT e.id,e.budget_id,e.label,e.category,e.category_id,e.reference,e.approval_status,COALESCE(b.concession_id,ba.concession_id) target_concession_id FROM budget_expenses e JOIN budgets b ON b.id=e.budget_id LEFT JOIN agencies ba ON ba.id=b.agency_id WHERE e.id=? AND ${p.sql} FOR UPDATE`,
          [expenseId, ...p.params],
        ),
        current = rows[0];
      if (!current)
        throw new HttpError(404, "Dépense introuvable dans votre périmètre.");
      if (!["draft", "rejected"].includes(String(current.approval_status)))
        throw new HttpError(409, "Seule une dépense brouillon ou rejetée peut être modifiée.");
      const label = text(body.label, "Libellé", true)!,
        reference = text(body.reference, "Référence", false, 100),
        hasCategory = Object.hasOwn(body, "categoryId"),
        categoryId = hasCategory
          ? optionalId(body.categoryId)
          : current.category_id == null
            ? null
            : String(current.category_id),
        category =
          hasCategory && categoryId
            ? await lockedBudgetCategory(
                c,
                categoryId,
                String(current.target_concession_id),
                true,
              )
            : null,
        categoryName = hasCategory
          ? (category?.name ?? null)
          : current.category;
      await c.execute(
        "UPDATE budget_expenses SET label=?,category=?,category_id=?,reference=? WHERE id=?",
        [label, categoryName, categoryId, reference, expenseId],
      );
      await audit(
        c,
        r,
        "budget_expense",
        expenseId,
        "expense.metadata.updated",
        {
          before: {
            label: current.label,
            categoryId:
              current.category_id == null ? null : String(current.category_id),
            category: current.category,
            reference: current.reference,
          },
          after: { label, categoryId, category: categoryName, reference },
        },
      );
    });
    res.json({ success: true });
  }),
);
