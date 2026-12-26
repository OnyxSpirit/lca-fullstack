import type {Request} from 'express';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {transactionWithDeadlockRetry} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {writeAudit} from '../activity/audit-writer.js';
import {partValuationReport} from './part-valuation.service.js';

const id=(value:unknown)=>{const result=String(value??'');if(!/^[1-9]\d*$/.test(result))throw new HttpError(400,'Identifiant invalide');return result};
const date=(value:unknown)=>{const result=String(value??'');if(!/^\d{4}-\d{2}-\d{2}$/.test(result)||Number.isNaN(Date.parse(`${result}T00:00:00Z`)))throw new HttpError(400,'Date comptable invalide');return result};
const cents=(value:number)=>Math.round(value*100);

/** Prépare une seule imputation par source ; validation et comptabilisation suivent le moteur comptable existant. */
export async function preparePartValuationPosting(request:Request,body:Record<string,unknown>){
 const partId=id(body.partId),journalId=id(body.journalId),periodId=id(body.periodId),accountingDate=date(body.accountingDate),agencyId=String(request.agencyRbac?.activeAgencyId??'');
 if(request.rbac?.permissions.get('accounting.entry.create')!=='AGENCY'||!agencyId)throw new HttpError(403,'Comptabilité hors du périmètre de l’agence');
 const report=await partValuationReport(agencyId,partId);
 if(!report.quantityMatches)throw new HttpError(409,'Stock physique et mouvements incohérents');
 if(!report.policy.stockAccountId||!report.policy.offsetAccountId)throw new HttpError(409,'Comptes de stock non configurés');
 const movementId=body.movementId==null?null:id(body.movementId),openingId=body.openingId==null?null:id(body.openingId);
 if(movementId&&openingId)throw new HttpError(400,'Une seule source de valorisation est autorisée');
 if(report.policy.inventoryRegime==='PERIODIC'&&(movementId||openingId))throw new HttpError(409,'Le régime périodique se comptabilise à la fin de période');
 if(report.policy.inventoryRegime==='PERPETUAL'&&!movementId&&!openingId)throw new HttpError(400,'Mouvement ou ouverture requis en inventaire permanent');
 return transactionWithDeadlockRetry(async connection=>{
  const[policies]=await connection.execute<RowDataPacket[]>('SELECT * FROM part_valuation_policies WHERE id=? AND agency_id=? AND part_id=? FOR UPDATE',[report.policy.id,agencyId,partId]);
  const policy=policies[0];if(!policy)throw new HttpError(409,'Politique de valorisation modifiée');
  const[periods]=await connection.execute<RowDataPacket[]>(`SELECT p.id,p.fiscal_year_id,p.status,p.start_date,p.end_date,y.status year_status FROM accounting_periods p JOIN accounting_fiscal_years y ON y.id=p.fiscal_year_id WHERE p.id=? AND ? BETWEEN p.start_date AND p.end_date AND ? BETWEEN y.start_date AND y.end_date FOR UPDATE`,[periodId,accountingDate,accountingDate]);
  const period=periods[0];if(!period||period.status!=='OPEN'||period.year_status!=='OPEN')throw new HttpError(409,'Période comptable non ouverte');
  if(policy.inventory_regime==='PERIODIC'&&(period.end_date instanceof Date?period.end_date.toISOString().slice(0,10):String(period.end_date).slice(0,10))!==accountingDate)throw new HttpError(409,'La variation périodique se comptabilise à la date de fin de période');
  const[journals]=await connection.execute<RowDataPacket[]>('SELECT id FROM accounting_journals WHERE id=? AND is_active=TRUE',[journalId]);if(!journals[0])throw new HttpError(409,'Journal comptable indisponible');
  let sourceKey:string,amount:number,positive:boolean,label:string,sourceId:string;
  if(movementId){
   const[movements]=await connection.execute<RowDataPacket[]>(`SELECT m.id,m.quantity,m.agency_id,m.part_id,s.cost_status,s.total_cost FROM part_movements m JOIN part_movement_valuation_snapshots s ON s.movement_id=m.id WHERE m.id=? AND s.policy_id=? FOR UPDATE`,[movementId,policy.id]);
   const movement=movements[0];if(!movement||String(movement.agency_id)!==agencyId||String(movement.part_id)!==partId)throw new HttpError(404,'Mouvement valorisé introuvable');
   if(movement.cost_status!=='KNOWN')throw new HttpError(409,'Le coût de ce mouvement reste inconnu');
   sourceKey=`PART_STOCK_MOVEMENT:${movementId}:VALUATION`;amount=Number(movement.total_cost);positive=Number(movement.quantity)>0;label=`Valorisation du mouvement ${movementId}`;sourceId=movementId;
  }else if(openingId){
   const[openings]=await connection.execute<RowDataPacket[]>('SELECT id,quantity,unit_cost FROM part_valuation_openings WHERE id=? AND policy_id=? FOR UPDATE',[openingId,policy.id]);const opening=openings[0];if(!opening)throw new HttpError(404,'Ouverture de stock introuvable');if(opening.unit_cost==null)throw new HttpError(409,'Coût d’ouverture inconnu');
   sourceKey=`PART_STOCK_OPENING:${openingId}`;amount=Number(opening.quantity)*Number(opening.unit_cost);positive=true;label=`Valorisation d’ouverture ${openingId}`;sourceId=openingId;
  }else{
   const[lockedStocks]=await connection.execute<RowDataPacket[]>('SELECT id FROM part_stocks WHERE part_id=? AND agency_id=? ORDER BY id FOR UPDATE',[partId,agencyId]);void lockedStocks;
   const[latest]=await connection.execute<RowDataPacket[]>('SELECT COALESCE(MAX(id),0) last_id FROM part_movements WHERE part_id=? AND agency_id=?',[partId,agencyId]);
   if(String(latest[0]!.last_id)!==String(report.lastMovementId))throw new HttpError(409,'Le stock a changé ; relancez la valorisation de période');
   const[openings]=await connection.execute<RowDataPacket[]>('SELECT id,quantity,unit_cost FROM part_valuation_openings WHERE policy_id=? ORDER BY id FOR UPDATE',[policy.id]);
   if(openings.length!==report.openings.length||openings.some((row,index)=>String(row.id)!==report.openings[index]!.id||Number(row.quantity)!==report.openings[index]!.quantity||(row.unit_cost==null?null:Number(row.unit_cost))!==report.openings[index]!.unitCost))throw new HttpError(409,'Le coût d’ouverture a changé ; relancez la valorisation de période');
   const[links]=await connection.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM part_valuation_reversals r JOIN part_movements m ON m.id=r.movement_id WHERE r.agency_id=? AND m.part_id=? AND m.id>?',[agencyId,partId,policy.start_movement_id]);
   if(Number(links[0]!.total)!==report.reversalCount)throw new HttpError(409,'Les retours ont changé ; relancez la valorisation de période');
   if(report.stockValue==null)throw new HttpError(409,'Coût de stock incomplet');
   const[pending]=await connection.execute<RowDataPacket[]>("SELECT id,source_key FROM accounting_entries WHERE agency_id=? AND source_type='PART_STOCK' AND source_key LIKE ? AND status IN ('DRAFT','VALIDATED') LIMIT 1 FOR UPDATE",[agencyId,`PART_STOCK_PERIOD:${policy.id}:%`]);
   if(pending[0]&&String(pending[0].source_key)!==`PART_STOCK_PERIOD:${policy.id}:${periodId}`)throw new HttpError(409,'Une valorisation de période précédente attend sa comptabilisation');
   const[book]=await connection.execute<RowDataPacket[]>("SELECT COALESCE(SUM(l.debit-l.credit),0) balance FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id WHERE e.agency_id=? AND e.status IN ('POSTED','REVERSED') AND l.account_id=?",[agencyId,policy.stock_account_id]);
   sourceKey=`PART_STOCK_PERIOD:${policy.id}:${periodId}`;amount=report.stockValue-Number(book[0]!.balance);positive=amount>0;amount=Math.abs(amount);label=`Variation de stock de la période ${periodId}`;sourceId=periodId;
  }
  const[existing]=await connection.execute<RowDataPacket[]>('SELECT id,status FROM accounting_entries WHERE source_key=? FOR UPDATE',[sourceKey]);
  if(existing[0])return{id:String(existing[0].id),status:String(existing[0].status),duplicate:true,sourceKey};
  if(!Number.isFinite(amount)||cents(amount)<=0)throw new HttpError(409,'Aucun montant de valorisation à comptabiliser');
  amount=cents(amount)/100;
  const[created]=await connection.execute<ResultSetHeader>(`INSERT INTO accounting_entries(journal_id,fiscal_year_id,period_id,agency_id,draft_reference,label,accounting_date,currency_code,status,source_type,source_id,source_key,created_by) VALUES(?,?,?,?,?, ?,?,'XAF','DRAFT','PART_STOCK',?,?,?)`,[journalId,period.fiscal_year_id,periodId,agencyId,sourceKey.slice(0,80),label,accountingDate,sourceId,sourceKey,request.user!.sub]);
  const debit=positive?policy.stock_account_id:policy.offset_account_id,credit=positive?policy.offset_account_id:policy.stock_account_id;
  await connection.execute('INSERT INTO accounting_entry_lines(entry_id,line_order,account_id,agency_id,label,debit,credit) VALUES(?,1,?,?,?, ?,0),(?,2,?,?,?,0,?)',[created.insertId,debit,agencyId,label,amount,created.insertId,credit,agencyId,label,amount]);
  await writeAudit(connection,request,{module:'accounting',entityType:'accounting_entry',entityId:String(created.insertId),action:'CREATE',newValues:{sourceKey,amount,inventoryRegime:policy.inventory_regime},context:{mode:'EXPLICIT',agencyId}});
  return{id:String(created.insertId),status:'DRAFT',duplicate:false,sourceKey};
 });
}
