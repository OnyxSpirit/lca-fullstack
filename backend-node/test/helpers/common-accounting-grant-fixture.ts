import {randomUUID} from 'node:crypto';
import type {ResultSetHeader} from 'mysql2/promise';
import {pool} from '../../src/config/database.js';

/** Droits fictifs explicites sur chaque agence active, sans rôle système. */
export async function grantCommonAccountingTestPermissions(userId:string,permissions:string[]){
 const suffix=randomUUID().replaceAll('-','').slice(0,12);
 const[created]=await pool.execute<ResultSetHeader>('INSERT INTO roles(name,code,is_system,is_active) VALUES(?,?,FALSE,TRUE)',[`Comptable fictif ${suffix}`,`FCT${suffix}`]);
 const roleId=String(created.insertId);
 for(const code of permissions){
  const[grant]=await pool.execute<ResultSetHeader>("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code=? AND is_active=TRUE",[roleId,code]);
  if(grant.affectedRows!==1)throw new Error(`Permission de qualification absente : ${code}`);
 }
 await pool.execute("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) SELECT ?,id,FALSE,'ACTIVE' FROM agencies WHERE is_active=TRUE ON DUPLICATE KEY UPDATE status='ACTIVE'",[userId]);
 await pool.execute('INSERT IGNORE INTO user_agency_roles(user_agency_id,role_id) SELECT id,? FROM user_agencies WHERE user_id=? AND status=\'ACTIVE\'',[roleId,userId]);
 return roleId;
}
