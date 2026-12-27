import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool} from '../../config/database.js';
import {HttpError} from '../../shared/http-error.js';
import {calculatePartValuation,type PartValuationMethod,type ValuationInput} from './part-valuation-calculator.js';

type Policy={id:string;agency_id:string;part_id:string;method:PartValuationMethod;inventory_regime:'PERIODIC'|'PERPETUAL';start_movement_id:string;stock_account_id:string|null;offset_account_id:string|null};

export async function createPartValuationPolicy(c:PoolConnection,agencyId:string,partId:string,userId:string,body:{method:unknown;inventoryRegime:unknown;stockAccountId?:unknown;offsetAccountId?:unknown}){
 const method=String(body.method),regime=String(body.inventoryRegime);
 if(!['CUMP','FIFO'].includes(method)||!['PERIODIC','PERPETUAL'].includes(regime))throw new HttpError(400,'Méthode ou régime de valorisation invalide');
 const[parts]=await c.execute<RowDataPacket[]>('SELECT id FROM parts WHERE id=? AND is_active=TRUE FOR UPDATE',[partId]);
 if(!parts[0])throw new HttpError(404,'Pièce introuvable');
 const[prior]=await c.execute<RowDataPacket[]>('SELECT id FROM part_valuation_policies WHERE agency_id=? AND part_id=? FOR UPDATE',[agencyId,partId]);
 if(prior[0])throw new HttpError(409,'La méthode de valorisation de cette pièce est déjà fixée');
 const account=(raw:unknown)=>raw==null||raw===''?null:/^[1-9]\d*$/.test(String(raw))?String(raw):null;
 const stockAccount=account(body.stockAccountId),offsetAccount=account(body.offsetAccountId);
 if((body.stockAccountId!=null&&!stockAccount)||(body.offsetAccountId!=null&&!offsetAccount))throw new HttpError(400,'Compte de valorisation invalide');
 if((stockAccount==null)!==(offsetAccount==null))throw new HttpError(400,'Les deux comptes de rapprochement sont requis ensemble');
 if(stockAccount===offsetAccount&&stockAccount!=null)throw new HttpError(400,'Les deux comptes doivent être distincts');
 if(stockAccount){const[accounts]=await c.execute<RowDataPacket[]>('SELECT id,account_class,is_postable,is_active FROM accounting_accounts WHERE id IN (?,?) FOR UPDATE',[stockAccount,offsetAccount]);
  if(accounts.length!==2||accounts.some(row=>!row.is_postable||!row.is_active)||!accounts.some(row=>String(row.id)===stockAccount&&String(row.account_class)==='3'))throw new HttpError(409,'Comptes de rapprochement incompatibles');}
 if(stockAccount){const[linked]=await c.execute<RowDataPacket[]>('SELECT id FROM part_valuation_policies WHERE agency_id=? AND stock_account_id=? LIMIT 1',[agencyId,stockAccount]);if(linked[0])throw new HttpError(409,'Ce compte de stock est déjà réservé à une autre pièce de cette agence');}
 const[stocks]=await c.execute<RowDataPacket[]>('SELECT id,current_stock FROM part_stocks WHERE part_id=? AND agency_id=? FOR UPDATE',[partId,agencyId]);
 const[latest]=await c.execute<RowDataPacket[]>('SELECT COALESCE(MAX(id),0) last_id FROM part_movements WHERE part_id=? AND agency_id=?',[partId,agencyId]);
 const[created]=await c.execute<ResultSetHeader>('INSERT INTO part_valuation_policies(agency_id,part_id,method,inventory_regime,start_movement_id,stock_account_id,offset_account_id,created_by) VALUES(?,?,?,?,?,?,?,?)',[agencyId,partId,method,regime,latest[0]!.last_id,stockAccount,offsetAccount,userId]);
 for(const stock of stocks)if(Number(stock.current_stock)>0)await c.execute('INSERT INTO part_valuation_openings(policy_id,part_stock_id,quantity) VALUES(?,?,?)',[created.insertId,stock.id,stock.current_stock]);
 return{policyId:String(created.insertId),method,inventoryRegime:regime,unknownOpeningCount:stocks.filter(stock=>Number(stock.current_stock)>0).length};
}

export async function regularizePartValuationOpening(c:PoolConnection,agencyId:string,partId:string,openingId:string,userId:string,rawCost:unknown,rawReference:unknown){
 const cost=Number(rawCost),reference=String(rawReference??'').trim();
 if(!Number.isFinite(cost)||cost<0||!reference||reference.length>150)throw new HttpError(400,'Coût et justificatif de régularisation requis');
 const[rows]=await c.execute<RowDataPacket[]>(`SELECT o.id,o.unit_cost FROM part_valuation_openings o JOIN part_valuation_policies p ON p.id=o.policy_id WHERE o.id=? AND p.agency_id=? AND p.part_id=? FOR UPDATE`,[openingId,agencyId,partId]);
 if(!rows[0])throw new HttpError(404,'Ouverture de valorisation introuvable');
 if(rows[0].unit_cost!=null)throw new HttpError(409,'Ce coût historique a déjà été régularisé');
 await c.execute('UPDATE part_valuation_openings SET unit_cost=?,cost_document_reference=?,regularized_by=?,regularized_at=NOW() WHERE id=?',[cost,reference,userId,openingId]);
 return{openingId,unitCost:cost,documentReference:reference};
}

export async function linkPartValuationReturn(c:PoolConnection,agencyId:string,partId:string,movementId:string,originalId:string,userId:string){
 const[policies]=await c.execute<RowDataPacket[]>('SELECT id FROM part_valuation_policies WHERE agency_id=? AND part_id=? FOR UPDATE',[agencyId,partId]);if(!policies[0])throw new HttpError(404,'Méthode de valorisation non configurée');
 const[rows]=await c.execute<RowDataPacket[]>('SELECT id,quantity,movement_type FROM part_movements WHERE id IN (?,?) AND agency_id=? AND part_id=? FOR UPDATE',[movementId,originalId,agencyId,partId]);
 const current=rows.find(row=>String(row.id)===movementId),original=rows.find(row=>String(row.id)===originalId);
 if(!current||!original||Number(current.quantity)<=0||Number(original.quantity)>=0||!['return','sav_return','sale_return'].includes(String(current.movement_type)))throw new HttpError(409,'Le retour et sa sortie d’origine sont incompatibles');
 const[prior]=await c.execute<RowDataPacket[]>('SELECT original_movement_id FROM part_valuation_reversals WHERE movement_id=? FOR UPDATE',[movementId]);
 if(prior[0]){if(String(prior[0].original_movement_id)===originalId)return{changed:false};throw new HttpError(409,'Ce retour est déjà rapproché d’une autre sortie');}
 const[used]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(m.quantity),0) quantity FROM part_valuation_reversals r JOIN part_movements m ON m.id=r.movement_id WHERE r.original_movement_id=?',[originalId]);
 if(Number(used[0]!.quantity)+Number(current.quantity)>Math.abs(Number(original.quantity))+.000001)throw new HttpError(409,'La quantité des retours dépasse la sortie d’origine');
 await c.execute('INSERT INTO part_valuation_reversals(movement_id,original_movement_id,agency_id,documented_by) VALUES(?,?,?,?)',[movementId,originalId,agencyId,userId]);
 return{changed:true};
}

export async function partValuationReport(agencyId:string,partId:string){
 const c=await pool.getConnection();try{await c.beginTransaction();
 const[policies]=await c.execute<RowDataPacket[]>('SELECT * FROM part_valuation_policies WHERE agency_id=? AND part_id=? FOR UPDATE',[agencyId,partId]);const policy=policies[0] as Policy|undefined;
 if(!policy)throw new HttpError(404,'Méthode de valorisation non configurée');
 const[openings]=await c.execute<RowDataPacket[]>(`SELECT o.id,o.quantity,o.unit_cost,o.cost_document_reference,s.location_id FROM part_valuation_openings o JOIN part_stocks s ON s.id=o.part_stock_id WHERE o.policy_id=? ORDER BY o.id`,[policy.id]);
 const[movements]=await c.execute<RowDataPacket[]>("SELECT id,part_id,agency_id,location_id,movement_type,quantity,stock_before,unit_cost,correlation_key FROM part_movements WHERE part_id=? AND agency_id=? AND id>? AND movement_type NOT IN ('reservation','release') ORDER BY id",[partId,agencyId,policy.start_movement_id]);
 const[reversals]=await c.execute<RowDataPacket[]>('SELECT movement_id,original_movement_id FROM part_valuation_reversals WHERE agency_id=? AND movement_id IN (SELECT id FROM part_movements WHERE part_id=? AND id>?)',[agencyId,partId,policy.start_movement_id]);
 const originalByReturn=new Map(reversals.map(row=>[String(row.movement_id),String(row.original_movement_id)]));
 const openingInputs:ValuationInput[]=openings.map(row=>({id:`OUV-${row.id}`,partId,agencyId,locationId:row.location_id==null?null:String(row.location_id),movementType:'opening',quantity:Number(row.quantity),stockBefore:0,unitCost:row.unit_cost==null?null:Number(row.unit_cost),correlationKey:null}));
 const movementInputs:ValuationInput[]=movements.map(row=>({id:String(row.id),partId,agencyId,locationId:row.location_id==null?null:String(row.location_id),movementType:String(row.movement_type),quantity:Number(row.quantity),stockBefore:row.stock_before==null?null:Number(row.stock_before),unitCost:row.unit_cost==null?null:Number(row.unit_cost),correlationKey:row.correlation_key==null?null:String(row.correlation_key),reversesMovementId:originalByReturn.get(String(row.id))??null}));
 const calculated=calculatePartValuation([...openingInputs,...movementInputs],policy.method);
 const valuedMovements=calculated.rows.slice(openings.length);
 const[existingSnapshots]=await c.execute<RowDataPacket[]>('SELECT movement_id,policy_id,cost_status,quantity,unit_cost,total_cost FROM part_movement_valuation_snapshots WHERE policy_id=? FOR UPDATE',[policy.id]);
 const snapshots=new Map(existingSnapshots.map(row=>[String(row.movement_id),row]));
 for(const row of valuedMovements){const prior=snapshots.get(row.movementId),known=row.totalCost!=null,status=known?'KNOWN':'UNKNOWN';
  if(prior?.cost_status==='KNOWN'){
   if(String(prior.policy_id)!==String(policy.id)||Math.abs(Number(prior.quantity)-row.quantity)>0.000001||!known||Math.abs(Number(prior.total_cost)-row.totalCost!)>0.01)throw new HttpError(409,`Coût figé incompatible pour le mouvement ${row.movementId}`);
   continue;
  }
  if(prior){if(known)await c.execute('UPDATE part_movement_valuation_snapshots SET cost_status=?,unit_cost=?,total_cost=?,unknown_quantity=0,allocations=? WHERE movement_id=?',[status,row.unitCost,row.totalCost,JSON.stringify(row.allocations),row.movementId]);continue;}
  await c.execute('INSERT INTO part_movement_valuation_snapshots(movement_id,policy_id,method,cost_status,quantity,unit_cost,total_cost,unknown_quantity,allocations) VALUES(?,?,?,?,?,?,?,?,?)',[row.movementId,policy.id,policy.method,status,row.quantity,row.unitCost,row.totalCost,row.unknownQuantity,JSON.stringify(row.allocations)]);
 }
 const[physical]=await c.execute<RowDataPacket[]>('SELECT COALESCE(SUM(current_stock),0) quantity FROM part_stocks WHERE part_id=? AND agency_id=?',[partId,agencyId]);
 const expectedQuantity=Number(openings.reduce((sum,row)=>sum+Number(row.quantity),0))+movements.reduce((sum,row)=>sum+Number(row.quantity),0);
 const physicalQuantity=Number(physical[0]!.quantity);
 let accountingReconciliation:{status:string;bookValue:number|null;difference:number|null;accountingPeriodStatus:string|null}={status:'ACCOUNTS_NOT_CONFIGURED',bookValue:null,difference:null,accountingPeriodStatus:null};
 if(policy.stock_account_id!=null){const[book]=await c.execute<RowDataPacket[]>("SELECT COALESCE(SUM(l.debit-l.credit),0) balance FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id WHERE e.agency_id=? AND e.status IN ('POSTED','REVERSED') AND l.account_id=?",[agencyId,policy.stock_account_id]);const bookValue=Math.round(Number(book[0]!.balance)*100)/100;
  const[period]=await c.execute<RowDataPacket[]>("SELECT status FROM accounting_periods WHERE CURRENT_DATE BETWEEN start_date AND end_date ORDER BY id DESC LIMIT 1");const periodStatus=period[0]?String(period[0].status):null;
  const difference=calculated.stockValue==null?null:Math.round((bookValue-calculated.stockValue)*100)/100;
  const status=!Number.isFinite(bookValue)?'BOOK_BALANCE_INVALID':calculated.stockValue==null?'UNKNOWN_COST':policy.inventory_regime==='PERIODIC'&&periodStatus!=='CLOSED'?'PERIOD_END_PENDING':Math.abs(difference!)<=.01?'MATCHED':'DIFFERENCE';
  accountingReconciliation={status,bookValue,difference,accountingPeriodStatus:periodStatus};}
 const result={policy:{id:String(policy.id),method:policy.method,inventoryRegime:policy.inventory_regime,stockAccountId:policy.stock_account_id,offsetAccountId:policy.offset_account_id},openings:openings.map(row=>({id:String(row.id),quantity:Number(row.quantity),unitCost:row.unit_cost==null?null:Number(row.unit_cost),documentReference:row.cost_document_reference})),movements:valuedMovements,stockValue:calculated.stockValue,knownValue:calculated.knownValue,unknownQuantity:calculated.unknownQuantity,expectedQuantity,physicalQuantity,quantityMatches:Math.abs(expectedQuantity-physicalQuantity)<.000001,lastMovementId:movements.length?String(movements.at(-1)!.id):String(policy.start_movement_id),reversalCount:reversals.length,accountingReconciliation};
 await c.commit();return result;
 }catch(error){await c.rollback();throw error}finally{c.release()}
}

export async function partValuationSummary(agencyId:string,partIds?:string[]){
 if(partIds?.length===0)return{knownValue:0,stockValue:0,unknownArticleCount:0,valuationIncomplete:false};
 const where=partIds?` AND part_id IN (${partIds.map(()=>'?').join(',')})`:'';
 const[stocks]=await pool.execute<RowDataPacket[]>(`SELECT part_id,COALESCE(SUM(current_stock),0) quantity FROM part_stocks WHERE agency_id=?${where} GROUP BY part_id HAVING quantity>0`,[agencyId,...(partIds??[])]);
 const ids=partIds??stocks.map(row=>String(row.part_id));
 if(!ids.length)return{knownValue:0,stockValue:0,unknownArticleCount:0,valuationIncomplete:false};
 const[policies]=await pool.execute<RowDataPacket[]>(`SELECT part_id FROM part_valuation_policies WHERE agency_id=? AND part_id IN (${ids.map(()=>'?').join(',')})`,[agencyId,...ids]);
 const configured=new Set(policies.map(row=>String(row.part_id)));
 const physical=new Map(stocks.map(row=>[String(row.part_id),Number(row.quantity)]));
 let knownValue=0,unknownArticleCount=0;
 for(const partId of ids){const quantity=physical.get(partId)??0;if(!configured.has(partId)){if(quantity>0)unknownArticleCount++;continue}const report=await partValuationReport(agencyId,partId);if(quantity>0){knownValue+=report.knownValue;if(report.unknownQuantity>0||!report.quantityMatches)unknownArticleCount++}}
 knownValue=Math.round(knownValue*100)/100;
 return{knownValue,stockValue:unknownArticleCount?null:knownValue,unknownArticleCount,valuationIncomplete:unknownArticleCount>0};
}
