import type {Request} from 'express';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {query} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';

/** Une opération commune exige le droit AGENCY sur chaque agence active. */
export async function assertCommonAccountingPermission(request:Request,permission:string,connection?:PoolConnection){
 const userId=String(request.user?.sub??'');
 if(!/^[1-9]\d*$/.test(userId)||!request.agencyRbac?.activeAgencyId||request.agencyRbac.permissions.get(permission)!=='AGENCY')throw new HttpError(403,'Permission comptable commune insuffisante');
 const sql=`SELECT a.id,
  EXISTS(SELECT 1 FROM user_agencies ua JOIN user_agency_roles uar ON uar.user_agency_id=ua.id
   JOIN roles r ON r.id=uar.role_id AND r.is_active=TRUE AND r.is_system=FALSE
   JOIN role_permissions rp ON rp.role_id=r.id AND rp.scope='AGENCY'
   JOIN permissions p ON p.id=rp.permission_id AND p.code=? AND p.is_active=TRUE
   WHERE ua.user_id=? AND ua.agency_id=a.id AND ua.status='ACTIVE') agencyGrant,
  EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.is_active=TRUE AND r.is_system=TRUE
   JOIN role_permissions rp ON rp.role_id=r.id AND rp.scope='AGENCY'
   JOIN permissions p ON p.id=rp.permission_id AND p.code=? AND p.is_active=TRUE
   WHERE ur.user_id=?) systemGrant
  FROM agencies a WHERE a.is_active=TRUE ORDER BY a.id`;
 const params=[permission,userId,permission,userId];
 const rows=connection?(await connection.execute<RowDataPacket[]>(sql,params))[0]:await query<RowDataPacket[]>(sql,params);
 if(!rows.length||rows.some(row=>Number(row.agencyGrant)!==1&&Number(row.systemGrant)!==1))throw new HttpError(403,'Permission comptable absente sur au moins une agence concernée');
 return rows.map(row=>String(row.id));
}
