import { Router, type Request } from 'express';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { query } from '../../config/database.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { HttpError } from '../../shared/http-error.js';
import { assertPermission, can, rbac, type PermissionScope } from '../rbac/rbac.service.js';
import { withCurrentAgencyAuthorization } from '../rbac/agency-authorization.js';
import { writeAudit } from '../activity/audit-writer.js';
import { nextHrReference } from './hr-reference-sequence.js';
import { parseAllocation, resolveAssignmentAllocation } from './hr-contribution-allocation.js';
import { effectiveContributionAllocation } from './hr-contribution-calculation.js';

export const hrContributionRouter = Router();
type Body = Record<string, unknown>;
const tx = <T>(request: Request, work: (connection: PoolConnection) => Promise<T>) => withCurrentAgencyAuthorization(request, work);
const id = (value: unknown) => { const out = String(value ?? ''); if (!/^[1-9]\d*$/.test(out)) throw new HttpError(400, 'Identifiant invalide.'); return out; };
const text = (value: unknown, label: string, required = false, max = 500) => { const out = typeof value === 'string' ? value.trim() : ''; if (required && !out) throw new HttpError(400, `${label} obligatoire.`); if (out.length > max) throw new HttpError(400, `${label} trop long.`); return out || null; };
const date = (value: unknown, label: string) => { const out = String(value ?? ''); const parsed = new Date(`${out}T00:00:00Z`); if (!/^\d{4}-\d{2}-\d{2}$/.test(out) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== out) throw new HttpError(400, `${label} invalide.`); return out; };
const predicate = (request: Request, scope: PermissionScope | null) => scope === 'AGENCY' ? { sql: 'ep.agency_id=?', values: [request.user!.agencyId] } : scope === 'OWN' ? { sql: 'ep.user_id=?', values: [request.user!.sub] } : (() => { throw new HttpError(403, 'Périmètre invalide.'); })();
async function concession(request: Request) { const [row] = await query<RowDataPacket[]>('SELECT concession_id FROM agencies WHERE id=?', [request.user!.agencyId]); if (!row) throw new HttpError(403, 'Agence invalide.'); return String(row.concession_id); }
async function audit(connection: PoolConnection, request: Request, entity: string, entityId: string, action: string, value: unknown) { await writeAudit(connection, request, { module: 'hr', entityType: entity, entityId, action, newValues: value }); }

function calculation(body: Body) {
  const mode = String(body.calculationMode), base = body.calculationBase == null || body.calculationBase === '' ? null : String(body.calculationBase), periodicity = String(body.periodicity ?? 'MONTHLY');
  const raw = String(body.calculationValue ?? ''), value = Number(raw);
  if (!['FIXED', 'PERCENTAGE'].includes(mode) || !(mode === 'FIXED' ? /^\d+(?:\.\d{1,2})?$/ : /^\d+(?:\.\d{1,4})?$/).test(raw) || !Number.isFinite(value) || value <= 0 || (mode === 'PERCENTAGE' && value > 100)) throw new HttpError(400, 'Mode ou valeur de calcul invalide.');
  if ((mode === 'FIXED' && base !== null) || (mode === 'PERCENTAGE' && !['BASE_SALARY', 'GROSS_REMUNERATION'].includes(String(base)))) throw new HttpError(400, 'Assiette de calcul invalide.');
  if (!['MONTHLY', 'ONE_TIME'].includes(periodicity)) throw new HttpError(400, 'Périodicité invalide.');
  return { mode, base, periodicity, value };
}
async function lockEmployee(connection: PoolConnection, request: Request, employeeId: string) {
  const scope = await assertPermission(request, 'hr.contribution.assign');
  if (scope !== 'AGENCY') throw new HttpError(403, 'Le scope AGENCY est requis.');
  const p = predicate(request, scope), [rows] = await connection.execute<RowDataPacket[]>(`SELECT ep.* FROM employee_profiles ep WHERE ep.id=? AND ${p.sql} FOR UPDATE`, [employeeId, ...p.values]);
  if (!rows[0]) throw new HttpError(404, 'Employé introuvable.');
  return rows[0];
}
async function createAssignment(connection: PoolConnection, request: Request, employee: RowDataPacket, body: Body) {
  const typeId = id(body.contributionTypeId), start = date(body.effectiveStart, 'Début'), end = body.effectiveEnd ? date(body.effectiveEnd, 'Fin') : null;
  if (end && end < start) throw new HttpError(400, 'Période d’affectation invalide.');
  const [types] = await connection.execute<RowDataPacket[]>('SELECT id,contribution_side,default_allocation_mode,default_employee_share_percent FROM employee_contribution_types WHERE id=? AND concession_id=? AND is_active=TRUE FOR UPDATE', [typeId, employee.concession_id]);
  if (!types[0]) throw new HttpError(409, 'Cotisation active introuvable.');
  const side = resolveAssignmentAllocation(types[0].default_allocation_mode, types[0].default_employee_share_percent, body);
  const [overlaps] = await connection.execute<RowDataPacket[]>("SELECT id FROM employee_contribution_assignments WHERE employee_profile_id=? AND contribution_type_id=? AND status='ACTIVE' AND deleted_at IS NULL AND effective_start<=COALESCE(?,'9999-12-31') AND COALESCE(effective_end,'9999-12-31')>=? LIMIT 1 FOR UPDATE", [employee.id, typeId, end, start]);
  if (overlaps[0]) throw new HttpError(409, 'Cette cotisation est déjà affectée sur la période choisie.');
  let result: ResultSetHeader;
  try { [result] = await connection.execute<ResultSetHeader>('INSERT INTO employee_contribution_assignments(employee_profile_id,contribution_type_id,allocation_mode,employee_share_percent,allocation_origin,effective_start,effective_end,created_by) VALUES(?,?,?,?,?,?,?,?)', [employee.id, typeId, side.mode, side.share, side.origin, start, end, request.user!.sub]); }
  catch (error: any) { if (error?.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Cette cotisation est déjà affectée sur la période choisie.'); throw error; }
  await audit(connection, request, 'employee_contribution_assignment', String(result.insertId), 'contribution.assignment.created', { employeeId: String(employee.id), typeId, start, end, ...side });
  return String(result.insertId);
}
const mapType = (row: RowDataPacket) => ({ ...row, id: String(row.id), concession_id: String(row.concession_id), calculation_value: Number(row.calculation_value), default_employee_share_percent: row.default_employee_share_percent == null ? null : Number(row.default_employee_share_percent), is_active: Boolean(row.is_active) });
const mapAssignment = (row: RowDataPacket) => { const effective = effectiveContributionAllocation(row as any); return { ...effective, id: String(row.id), employee_profile_id: String(row.employee_profile_id), contribution_type_id: String(row.contribution_type_id), calculation_value: Number(row.calculation_value), default_employee_share_percent: row.default_employee_share_percent == null ? null : Number(row.default_employee_share_percent), employee_share_percent: Number(effective.employee_share_percent ?? (row.contribution_side === 'EMPLOYER' ? 0 : 100)), allocation_mode: effective.allocation_mode ?? row.contribution_side, allocation_origin: row.allocation_origin ?? 'HISTORICAL', is_active: Boolean(row.is_active) }; };

hrContributionRouter.get('/hr/contribution-types', asyncHandler(async (request, response) => {
  const context = await rbac(request), permission = can(context, 'hr.contribution.manage') ? 'hr.contribution.manage' : can(context, 'hr.contribution.assign') ? 'hr.contribution.assign' : 'hr.contribution.view';
  if (await assertPermission(request, permission) !== 'AGENCY') throw new HttpError(403, 'Le scope AGENCY est requis.');
  const where = ['concession_id=?']; if (request.query.active === 'true') where.push('is_active=TRUE');
  const rows = await query<RowDataPacket[]>(`SELECT * FROM employee_contribution_types WHERE ${where.join(' AND ')} ORDER BY label,id`, [await concession(request)]);
  response.json(rows.map(mapType));
}));
hrContributionRouter.post('/hr/contribution-types', asyncHandler(async (request, response) => {
  if (await assertPermission(request, 'hr.contribution.manage') !== 'AGENCY') throw new HttpError(403, 'Le scope AGENCY est requis.');
  const body = request.body as Body, value = calculation(body), side = parseAllocation(body), label = text(body.label, 'Intitulé', true, 120)!, cid = await concession(request);
  const result = await tx(request, async connection => {
    try {
      const code = await nextHrReference(connection, 'CONTRIBUTION');
      const [created] = await connection.execute<ResultSetHeader>('INSERT INTO employee_contribution_types(concession_id,code,label,description,contribution_side,default_allocation_mode,default_employee_share_percent,calculation_mode,calculation_value,calculation_base,periodicity,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', [cid, code, label, text(body.description, 'Description'), side.mode === 'EMPLOYER' ? 'EMPLOYER' : 'EMPLOYEE', side.mode, side.share, value.mode, value.value, value.base, value.periodicity, request.user!.sub, request.user!.sub]);
      await audit(connection, request, 'employee_contribution_type', String(created.insertId), 'contribution.type.created', { code, ...value, ...side });
      return String(created.insertId);
    } catch (error: any) { if (error?.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Cet intitulé existe déjà.'); throw error; }
  });
  response.status(201).json({ id: result });
}));
hrContributionRouter.patch('/hr/contribution-types/:id', asyncHandler(async (request, response) => {
  if (await assertPermission(request, 'hr.contribution.manage') !== 'AGENCY') throw new HttpError(403, 'Le scope AGENCY est requis.');
  const body = request.body as Body, statusOnly = Object.keys(body).every(key => key === 'isActive'), value = statusOnly ? null : calculation(body), side = statusOnly ? null : parseAllocation(body), cid = await concession(request);
  if (typeof body.isActive !== 'boolean') throw new HttpError(400, 'État invalide.');
  await tx(request, async connection => {
    const [rows] = await connection.execute<RowDataPacket[]>('SELECT * FROM employee_contribution_types WHERE id=? AND concession_id=? FOR UPDATE', [id(request.params.id), cid]);
    const current = rows[0]; if (!current) throw new HttpError(404, 'Cotisation introuvable.');
    if (body.code != null && String(body.code) !== String(current.code)) throw new HttpError(409, 'Le code de cotisation est immuable.');
    try {
      if (statusOnly) await connection.execute('UPDATE employee_contribution_types SET is_active=?,updated_by=? WHERE id=?', [body.isActive, request.user!.sub, current.id]);
      else await connection.execute('UPDATE employee_contribution_types SET label=?,description=?,default_allocation_mode=?,default_employee_share_percent=?,calculation_mode=?,calculation_value=?,calculation_base=?,periodicity=?,is_active=?,updated_by=? WHERE id=?', [text(body.label, 'Intitulé', true, 120), text(body.description, 'Description'), side!.mode, side!.share, value!.mode, value!.value, value!.base, value!.periodicity, body.isActive, request.user!.sub, current.id]);
    }
    catch (error: any) { if (error?.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Cet intitulé existe déjà.'); throw error; }
    await audit(connection, request, 'employee_contribution_type', String(current.id), 'contribution.type.updated', { ...value, ...side, isActive: body.isActive });
  });
  response.json({ success: true });
}));
hrContributionRouter.get('/hr/employees/:employeeId/contributions', asyncHandler(async (request, response) => {
  const employeeId = id(request.params.employeeId), p = predicate(request, await assertPermission(request, 'hr.contribution.view'));
  const rows = await query<RowDataPacket[]>(`SELECT a.*,t.code,t.label,t.description,t.contribution_side,t.default_allocation_mode,t.default_employee_share_percent,t.calculation_mode,t.calculation_value,t.calculation_base,t.periodicity,t.is_active FROM employee_contribution_assignments a JOIN employee_profiles ep ON ep.id=a.employee_profile_id JOIN employee_contribution_types t ON t.id=a.contribution_type_id WHERE a.employee_profile_id=? AND a.deleted_at IS NULL AND ${p.sql} ORDER BY a.effective_start DESC,a.id DESC`, [employeeId, ...p.values]);
  response.json(rows.map(mapAssignment));
}));
hrContributionRouter.post('/hr/employees/:employeeId/contributions', asyncHandler(async (request, response) => {
  const employeeId = id(request.params.employeeId);
  const assignmentId = await tx(request, async connection => createAssignment(connection, request, await lockEmployee(connection, request, employeeId), request.body as Body));
  response.status(201).json({ id: assignmentId });
}));
hrContributionRouter.patch('/hr/employees/:employeeId/contributions/:assignmentId/allocation', asyncHandler(async (request, response) => {
  const employeeId = id(request.params.employeeId), assignmentId = id(request.params.assignmentId), body = request.body as Body;
  await tx(request, async connection => {
    const employee = await lockEmployee(connection, request, employeeId);
    const [rows] = await connection.execute<RowDataPacket[]>('SELECT a.*,a.effective_end<CURDATE() AS ended,t.default_allocation_mode,t.default_employee_share_percent FROM employee_contribution_assignments a JOIN employee_contribution_types t ON t.id=a.contribution_type_id WHERE a.id=? AND a.employee_profile_id=? AND a.status=\'ACTIVE\' AND a.deleted_at IS NULL AND t.concession_id=? FOR UPDATE', [assignmentId, employeeId, employee.concession_id]);
    const current = rows[0]; if (!current) throw new HttpError(404, 'Affectation introuvable.');
    if (Number(current.ended)) throw new HttpError(409, 'Une affectation historique terminée ne peut pas être modifiée.');
    const useDefault = body.useDefault === true;
    if (body.useDefault != null && typeof body.useDefault !== 'boolean') throw new HttpError(400, 'Choix de répartition invalide.');
    if (!useDefault && body.allocationMode == null) throw new HttpError(400, 'Mode de prise en charge obligatoire.');
    const side = resolveAssignmentAllocation(current.default_allocation_mode, current.default_employee_share_percent, body, useDefault);
    await connection.execute('UPDATE employee_contribution_assignments SET allocation_mode=?,employee_share_percent=?,allocation_origin=? WHERE id=?', [side.mode, side.share, side.origin, assignmentId]);
    await audit(connection, request, 'employee_contribution_assignment', assignmentId, 'contribution.assignment.allocation.updated', side);
  });
  response.json({ success: true });
}));
hrContributionRouter.patch('/hr/employees/:employeeId/contributions/:assignmentId/end', asyncHandler(async (request, response) => {
  const employeeId = id(request.params.employeeId), assignmentId = id(request.params.assignmentId), end = date(request.body.effectiveEnd, 'Fin');
  await tx(request, async connection => {
    await lockEmployee(connection, request, employeeId);
    const [rows] = await connection.execute<RowDataPacket[]>('SELECT * FROM employee_contribution_assignments WHERE id=? AND employee_profile_id=? AND status=\'ACTIVE\' AND deleted_at IS NULL FOR UPDATE', [assignmentId, employeeId]);
    const current = rows[0]; if (!current) throw new HttpError(404, 'Affectation introuvable.');
    if (end < String(current.effective_start).slice(0, 10)) throw new HttpError(400, 'Fin antérieure au début de l’affectation.');
    if (current.effective_end && end > String(current.effective_end).slice(0, 10)) throw new HttpError(409, 'Une affectation terminée ne peut pas être prolongée.');
    await connection.execute('UPDATE employee_contribution_assignments SET effective_end=? WHERE id=?', [end, assignmentId]);
    await audit(connection, request, 'employee_contribution_assignment', assignmentId, 'contribution.assignment.ended', { end });
  });
  response.json({ success: true });
}));
hrContributionRouter.post('/hr/employees/:employeeId/contributions/:assignmentId/cancel', asyncHandler(async (request, response) => {
  const employeeId = id(request.params.employeeId), assignmentId = id(request.params.assignmentId);
  await tx(request, async connection => {
    await lockEmployee(connection, request, employeeId);
    const [rows] = await connection.execute<RowDataPacket[]>("SELECT *, (effective_start<=CURDATE() AND (effective_end IS NULL OR effective_end>=CURDATE())) in_progress FROM employee_contribution_assignments WHERE id=? AND employee_profile_id=? AND deleted_at IS NULL FOR UPDATE", [assignmentId, employeeId]);
    const current = rows[0]; if (!current) throw new HttpError(404, 'Affectation introuvable.');
    if (current.status !== 'ACTIVE' || !Number(current.in_progress)) throw new HttpError(409, 'Seule une affectation en cours peut être annulée.');
    await connection.execute("UPDATE employee_contribution_assignments SET status='CANCELLED',cancelled_at=NOW(),cancelled_by=? WHERE id=?", [request.user!.sub, assignmentId]);
    await audit(connection, request, 'employee_contribution_assignment', assignmentId, 'contribution.assignment.cancelled', { employeeId });
  });
  response.json({ success: true });
}));
hrContributionRouter.delete('/hr/employees/:employeeId/contributions/:assignmentId', asyncHandler(async (request, response) => {
  const employeeId = id(request.params.employeeId), assignmentId = id(request.params.assignmentId);
  await tx(request, async connection => {
    await lockEmployee(connection, request, employeeId);
    const [rows] = await connection.execute<RowDataPacket[]>("SELECT * FROM employee_contribution_assignments WHERE id=? AND employee_profile_id=? AND deleted_at IS NULL FOR UPDATE", [assignmentId, employeeId]);
    const current = rows[0]; if (!current) throw new HttpError(404, 'Affectation introuvable.');
    if (current.status !== 'CANCELLED') throw new HttpError(409, 'Annulez cette affectation avant de la supprimer.');
    await connection.execute('UPDATE employee_contribution_assignments SET deleted_at=NOW(),deleted_by=? WHERE id=?', [request.user!.sub, assignmentId]);
    await audit(connection, request, 'employee_contribution_assignment', assignmentId, 'contribution.assignment.deleted', { employeeId, cancelledAt: current.cancelled_at });
  });
  response.json({ success: true });
}));
// Compatibilité du remplacement global : seules les affectations non historiques sont remplacées.
hrContributionRouter.put('/hr/employees/:employeeId/contributions', asyncHandler(async (request, response) => {
  const employeeId = id(request.params.employeeId), items = (request.body as Body).assignments;
  if (!Array.isArray(items) || items.length > 100) throw new HttpError(400, 'Liste de cotisations invalide.');
  const wanted = items.map((raw: Body) => ({ ...raw, contributionTypeId: id(raw.contributionTypeId), effectiveStart: date(raw.effectiveStart, 'Début'), effectiveEnd: raw.effectiveEnd ? date(raw.effectiveEnd, 'Fin') : null }));
  if (new Set(wanted.map(item => item.contributionTypeId)).size !== wanted.length) throw new HttpError(409, 'Une cotisation ne peut être affectée deux fois dans la même configuration.');
  await tx(request, async connection => {
    const employee = await lockEmployee(connection, request, employeeId);
    const [clock] = await connection.execute<RowDataPacket[]>("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') today,DATE_FORMAT(DATE_SUB(CURDATE(),INTERVAL 1 DAY),'%Y-%m-%d') yesterday");
    const today = String(clock[0]!.today), yesterday = String(clock[0]!.yesterday);
    const [existing] = await connection.execute<RowDataPacket[]>('SELECT * FROM employee_contribution_assignments WHERE employee_profile_id=? AND status=\'ACTIVE\' AND deleted_at IS NULL AND (effective_end IS NULL OR effective_end>=CURDATE()) FOR UPDATE', [employeeId]);
    const keep = new Set<string>();
    for (const item of wanted) {
      if (item.effectiveEnd && item.effectiveEnd < item.effectiveStart) throw new HttpError(400, 'Période d’affectation invalide.');
      const same = existing.find(row => String(row.contribution_type_id) === item.contributionTypeId && String(row.effective_start) === item.effectiveStart && (row.effective_end == null ? null : String(row.effective_end)) === item.effectiveEnd);
      if (same) keep.add(String(same.id));
    }
    for (const row of existing) {
      if (keep.has(String(row.id))) continue;
      if (String(row.effective_start) >= today) throw new HttpError(409, 'Une affectation débutant aujourd’hui ou à venir doit être terminée individuellement.');
      await connection.execute('UPDATE employee_contribution_assignments SET effective_end=? WHERE id=?', [yesterday, row.id]);
    }
    for (const item of wanted) {
      if (existing.some(row => keep.has(String(row.id)) && String(row.contribution_type_id) === item.contributionTypeId)) continue;
      await createAssignment(connection, request, employee, item);
    }
    await audit(connection, request, 'employee_profile', employeeId, 'contribution.assignments.updated', { count: wanted.length });
  });
  response.json({ success: true, count: wanted.length });
}));
