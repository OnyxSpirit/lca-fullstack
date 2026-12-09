import type {RowDataPacket} from 'mysql2/promise';
import {query} from '../../config/database.js';

export const frenchExportDate=(iso:string)=>{
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match?`${match[3]}/${match[2]}/${match[1]}`:iso;
};

export async function financialExportAgencyName(agencyId:string|null){
  if(!agencyId)return'Toutes les agences autorisées';
  const [agency]=await query<RowDataPacket[]>('SELECT name FROM agencies WHERE id=?',[agencyId]);
  if(!agency)throw new Error('Agence du rapport financier introuvable');
  return String(agency.name);
}
