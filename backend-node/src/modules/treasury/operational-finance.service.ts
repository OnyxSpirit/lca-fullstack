import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';
import {postMovement,postTreasuryTransfer} from './treasury.service.js';

export type OperationalDomain='SAV'|'PARTS';
export type Custody='SERVICE'|'CENTRAL';
export type FundKind='CASH'|'CHEQUE'|'ELECTRONIC'|'BANK'|'OTHER';

const validId=(value:unknown)=>{const result=String(value??'');if(!/^[1-9]\d*$/.test(result))throw new HttpError(400,'Identifiant invalide');return result};
const moneyCents=(value:unknown)=>{const number=Number(value),scaled=Math.round(number*100);if(!Number.isSafeInteger(scaled)||scaled<=0||Math.abs(number*100-scaled)>0.000001)throw new HttpError(400,'Montant invalide');return scaled};

/** Le verrou d'agence sérialise encaissements, transferts et dépenses du service. */
export async function lockOperationalAgency(c:PoolConnection,agencyId:string){
  const [rows]=await c.execute<RowDataPacket[]>('SELECT a.id,a.concession_id,co.currency_code FROM agencies a JOIN concessions co ON co.id=a.concession_id WHERE a.id=? FOR UPDATE',[agencyId]);
  if(!rows[0])throw new HttpError(404,'Agence introuvable');
  return rows[0];
}

export async function createSavCashAccount(c:PoolConnection,agencyId:string,actorId:string){
  const agency=await lockOperationalAgency(c,agencyId);
  const [old]=await c.execute<RowDataPacket[]>('SELECT treasury_account_id FROM sav_transit_accounts WHERE agency_id=? FOR UPDATE',[agencyId]);
  if(old[0])return{id:String(old[0].treasury_account_id),duplicate:true};
  const [created]=await c.execute<ResultSetHeader>("INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,'Caisse de transit SAV','CASH',?,?)",[agency.concession_id,agencyId,`TRANSIT-SAV-${agencyId}`,agency.currency_code,actorId]);
  await c.execute('INSERT INTO sav_transit_accounts(agency_id,treasury_account_id,configured_by) VALUES(?,?,?)',[agencyId,created.insertId,actorId]);
  return{id:String(created.insertId),duplicate:false};
}

async function isServiceCashAccount(c:PoolConnection,domain:OperationalDomain,agencyId:string,accountId:string,methodId?:string){
  const [boxes]=await c.execute<RowDataPacket[]>(`SELECT cb.id FROM operational_cash_boxes cb ${methodId?'JOIN operational_cash_box_methods cbm ON cbm.cash_box_id=cb.id AND cbm.payment_method_id=?':''} WHERE cb.agency_id=? AND cb.domain=? AND cb.treasury_account_id=? AND cb.is_deleted=FALSE LIMIT 1 FOR SHARE`,methodId?[methodId,agencyId,domain,accountId]:[agencyId,domain,accountId]);
  if(boxes[0])return true;
  const table=domain==='SAV'?'sav_transit_accounts':'parts_transit_accounts';
  const [rows]=await c.execute<RowDataPacket[]>(`SELECT treasury_account_id FROM ${table} WHERE agency_id=? AND treasury_account_id=? FOR SHARE`,[agencyId,accountId]);
  return Boolean(rows[0]);
}

export async function validateOperationalRoute(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;methodId:string;accountId:string;custody:Custody;fundKind:FundKind}){
  const {agencyId,domain,methodId,accountId,custody,fundKind}=input;
  const agency=await lockOperationalAgency(c,agencyId);
  const [methods]=await c.execute<RowDataPacket[]>('SELECT id,code FROM payment_methods WHERE id=? AND is_active=TRUE FOR SHARE',[methodId]);
  if(!methods[0])throw new HttpError(409,'Moyen de paiement inactif ou introuvable');
  const expectedKind:Record<string,FundKind>={CASH:'CASH',CHECK:'CHEQUE',CARD:'ELECTRONIC',MOBILE_MONEY:'ELECTRONIC',BANK_TRANSFER:'BANK',BANK_FINANCING:'BANK'};
  if(expectedKind[String(methods[0].code)]&&expectedKind[String(methods[0].code)]!==fundKind||String(methods[0].code)!=='CASH'&&fundKind==='CASH')throw new HttpError(409,'Nature des fonds incompatible avec le moyen de paiement');
  const [accounts]=await c.execute<RowDataPacket[]>('SELECT * FROM treasury_accounts WHERE id=? FOR UPDATE',[accountId]);
  const account=accounts[0];
  if(!account||!account.is_active||!account.attachment_type||String(account.concession_id)!==String(agency.concession_id)||String(account.currency_code)!==String(agency.currency_code)||account.agency_id!=null&&String(account.agency_id)!==agencyId)throw new HttpError(409,'Compte financier inactif, hors agence ou de devise incompatible');
  if(fundKind==='CASH'){
    if(custody!=='SERVICE'||!await isServiceCashAccount(c,domain,agencyId,accountId,methodId))throw new HttpError(409,'Les espèces doivent être affectées à une caisse active du service autorisée pour ce moyen');
  }else if(custody==='SERVICE'){
    if(String(account.agency_id)!==agencyId||await isServiceCashAccount(c,domain,agencyId,accountId))throw new HttpError(409,'Ce moyen nécessite un compte propre au service, distinct de la caisse espèces');
  }
  if(custody==='CENTRAL'){
    const [mapped]=await c.execute<RowDataPacket[]>('SELECT id FROM treasury_account_mappings WHERE agency_id=? AND payment_method_id=? AND treasury_account_id=? AND is_active=TRUE FOR SHARE',[agencyId,methodId,accountId]);
    if(!mapped[0])throw new HttpError(409,'Le compte central n’est pas une destination active de ce moyen');
  }
  if(custody==='SERVICE'){
    const [inbound]=await c.execute<RowDataPacket[]>("SELECT id FROM operational_transfer_postings WHERE destination_account_id=? AND status='EN_ATTENTE_RECEPTION' LIMIT 1 FOR SHARE",[accountId]);
    if(inbound[0])throw new HttpError(409,'Ce compte attend la réception d’un transfert et ne peut pas devenir une caisse opérationnelle');
  }
  const other=domain==='SAV'?'PARTS':'SAV';
  const [shared]=await c.execute<RowDataPacket[]>("SELECT domain,custody FROM operational_payment_routes WHERE agency_id=? AND treasury_account_id=? AND is_active=TRUE FOR SHARE",[agencyId,accountId]);
  if(custody==='CENTRAL'&&shared.some(row=>String(row.custody)==='SERVICE')||custody==='SERVICE'&&shared.some(row=>String(row.domain)===other||String(row.custody)==='CENTRAL'))throw new HttpError(409,'Ce compte est déjà affecté à une autre détention financière');
  return account;
}

export async function saveOperationalRoute(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;methodId:string;accountId:string;custody:Custody;fundKind:FundKind;actorId:string}){
  await validateOperationalRoute(c,input);
  const [old]=await c.execute<RowDataPacket[]>('SELECT id,treasury_account_id,custody,fund_kind FROM operational_payment_routes WHERE agency_id=? AND domain=? AND payment_method_id=? FOR UPDATE',[input.agencyId,input.domain,input.methodId]);
  if(old[0]){
    if(String(old[0].treasury_account_id)!==input.accountId||String(old[0].custody)!==input.custody){
      const currentBalance=await operationalMethodBalance(c,String(old[0].treasury_account_id),input.methodId);
      const [pending]=await c.execute<RowDataPacket[]>("SELECT id FROM operational_transfer_postings WHERE agency_id=? AND domain=? AND payment_method_id=? AND status='EN_ATTENTE_RECEPTION' LIMIT 1 FOR SHARE",[input.agencyId,input.domain,input.methodId]);
      if(Math.abs(currentBalance)>0.000001||pending[0])throw new HttpError(409,'Des fonds ou transferts actifs utilisent encore cette affectation ; soldez-les avant de changer de compte');
    }
    await c.execute('UPDATE operational_payment_routes SET treasury_account_id=?,custody=?,fund_kind=?,is_active=TRUE,configured_by=? WHERE id=?',[input.accountId,input.custody,input.fundKind,input.actorId,old[0].id]);
    return{id:String(old[0].id),updated:true};
  }
  const [created]=await c.execute<ResultSetHeader>('INSERT INTO operational_payment_routes(agency_id,domain,payment_method_id,treasury_account_id,custody,fund_kind,configured_by) VALUES(?,?,?,?,?,?,?)',[input.agencyId,input.domain,input.methodId,input.accountId,input.custody,input.fundKind,input.actorId]);
  return{id:String(created.insertId),updated:false};
}

export async function listOperationalPaymentDestinations(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;methodId:string;currencyCode:string}){
  const agency=await lockOperationalAgency(c,input.agencyId);
  const [flows]=await c.execute<RowDataPacket[]>('SELECT is_ready,activated_at FROM treasury_flow_configurations WHERE concession_id=? FOR SHARE',[agency.concession_id]);
  const flowReady=Boolean(flows[0]?.is_ready&&flows[0]?.activated_at);
  const [methods]=await c.execute<RowDataPacket[]>('SELECT code FROM payment_methods WHERE id=? AND is_active=TRUE FOR SHARE',[input.methodId]);
  if(!methods[0])throw new HttpError(409,'Moyen de paiement inactif ou introuvable');
  const fundKind:Record<string,FundKind>={CASH:'CASH',CHECK:'CHEQUE',CARD:'ELECTRONIC',MOBILE_MONEY:'ELECTRONIC',BANK_TRANSFER:'BANK',BANK_FINANCING:'BANK'};
  const [boxes]=await c.execute<RowDataPacket[]>(`SELECT ta.id treasury_account_id,ta.code,ta.name,ta.account_type,ta.agency_id account_agency_id,ta.currency_code,
    'SERVICE' custody,? fund_kind FROM operational_cash_boxes cb
    JOIN operational_cash_box_methods cbm ON cbm.cash_box_id=cb.id AND cbm.payment_method_id=?
    JOIN treasury_accounts ta ON ta.id=cb.treasury_account_id AND ta.is_active=TRUE
    WHERE cb.agency_id=? AND cb.domain=? AND cb.is_deleted=FALSE AND ta.agency_id=? AND ta.concession_id=? AND ta.currency_code=?`,[fundKind[String(methods[0].code)]??'OTHER',input.methodId,input.agencyId,input.domain,input.agencyId,agency.concession_id,input.currencyCode]);
  const [routes]=flowReady?await c.execute<RowDataPacket[]>(`SELECT ta.id treasury_account_id,ta.code,ta.name,ta.account_type,ta.agency_id account_agency_id,ta.currency_code,r.custody,r.fund_kind
    FROM operational_payment_routes r JOIN treasury_accounts ta ON ta.id=r.treasury_account_id AND ta.is_active=TRUE
    WHERE r.agency_id=? AND r.domain=? AND r.payment_method_id=? AND r.is_active=TRUE AND ta.currency_code=?`,[input.agencyId,input.domain,input.methodId,input.currencyCode]):[[] as RowDataPacket[]];
  const byAccount=new Map<string,RowDataPacket>();
  for(const row of [...routes,...boxes])byAccount.set(String(row.treasury_account_id),row);
  return [...byAccount.values()];
}

export async function operationalPaymentDestination(c:PoolConnection,input:{agencyId:string;domain:OperationalDomain;methodId:string;currencyCode:string;accountId?:string}){
  if(input.accountId){
    const destinations=await listOperationalPaymentDestinations(c,input);
    const selected=destinations.find(row=>String(row.treasury_account_id)===input.accountId);
    if(!selected)throw new HttpError(409,'Caisse inactive ou incompatible avec ce moyen de paiement et cette agence');
    if(selected.custody==='SERVICE')return selected;
  }
  const [routes]=await c.execute<RowDataPacket[]>(`SELECT r.*,ta.code,ta.name,ta.account_type,ta.agency_id account_agency_id,ta.concession_id,ta.currency_code,ta.is_active
    FROM operational_payment_routes r JOIN treasury_accounts ta ON ta.id=r.treasury_account_id
    WHERE r.agency_id=? AND r.domain=? AND r.payment_method_id=? AND r.is_active=TRUE FOR UPDATE`,[input.agencyId,input.domain,input.methodId]);
  const route=routes[0];
  if(!route)throw new HttpError(409,'Aucune affectation financière explicite pour ce service, cette agence et ce moyen de paiement');
  if(input.accountId&&String(route.treasury_account_id)!==input.accountId)throw new HttpError(409,'Destination financière différente de la caisse sélectionnée');
  const [flows]=await c.execute<RowDataPacket[]>(`SELECT fc.is_ready,fc.activated_at FROM agencies a JOIN treasury_flow_configurations fc ON fc.concession_id=a.concession_id WHERE a.id=? FOR SHARE`,[input.agencyId]);
  if(!flows[0]?.is_ready||!flows[0]?.activated_at)throw new HttpError(409,'Intégration Trésorerie inactive pour cette concession');
  await validateOperationalRoute(c,{agencyId:input.agencyId,domain:input.domain,methodId:input.methodId,accountId:String(route.treasury_account_id),custody:route.custody,fundKind:route.fund_kind});
  if(String(route.currency_code)!==input.currencyCode)throw new HttpError(409,'Devise de la destination incompatible');
  return route;
}

export async function operationalAccountBalance(c:PoolConnection,accountId:string){
  const [rows]=await c.execute<RowDataPacket[]>("SELECT COALESCE(SUM(CASE WHEN direction='IN' THEN amount ELSE -amount END),0) balance FROM treasury_movements WHERE account_id=? AND status='POSTED'",[accountId]);
  return Number(rows[0]?.balance??0);
}

export async function operationalMethodBalance(c:PoolConnection,accountId:string,methodId:string){
  const [rows]=await c.execute<RowDataPacket[]>("SELECT COALESCE(SUM(CASE WHEN direction='IN' THEN amount ELSE -amount END),0) balance FROM treasury_movements WHERE account_id=? AND payment_method_id=? AND status='POSTED'",[accountId,methodId]);
  return Number(rows[0]?.balance??0);
}

/** Lie chaque départ SAV à des règlements précis pour préserver les remboursements. */
export async function allocateSavReceipts(c:PoolConnection,input:{transferId:string;agencyId:string;methodId:string;sourceId:string;amount:number}){
  const requested=moneyCents(input.amount);
  const [receipts]=await c.execute<RowDataPacket[]>(`SELECT p.id,p.amount FROM sav_transit_receipts sr JOIN payments p ON p.id=sr.payment_id
    JOIN treasury_movements tm ON tm.id=sr.treasury_movement_id
    WHERE sr.agency_id=? AND p.payment_method_id=? AND p.status='confirmed' AND tm.account_id=? ORDER BY p.id FOR SHARE`,[input.agencyId,input.methodId,input.sourceId]);
  const [used]=await c.execute<RowDataPacket[]>(`SELECT sa.payment_id,sa.amount FROM sav_transit_allocations sa JOIN sav_transit_transfers st ON st.id=sa.transfer_id
    WHERE st.agency_id=? AND st.payment_method_id=? AND st.status IN('EN_ATTENTE_RECEPTION','CONFIRME','REFUSE') FOR SHARE`,[input.agencyId,input.methodId]);
  const [refunds]=await c.execute<RowDataPacket[]>(`SELECT pr.payment_id,pr.amount FROM payment_refunds pr JOIN sav_transit_receipts sr ON sr.payment_id=pr.payment_id WHERE sr.agency_id=? FOR SHARE`,[input.agencyId]);
  const [cancellations]=await c.execute<RowDataPacket[]>(`SELECT pc.payment_id FROM payment_cancellations pc JOIN sav_transit_receipts sr ON sr.payment_id=pc.payment_id WHERE sr.agency_id=? FOR SHARE`,[input.agencyId]);
  const [recoveries]=await c.execute<RowDataPacket[]>(`SELECT payment_id,amount FROM sav_transit_recoveries WHERE transfer_id IN(SELECT id FROM sav_transit_transfers WHERE agency_id=? AND payment_method_id=?) FOR SHARE`,[input.agencyId,input.methodId]);
  const cancelled=new Set(cancellations.map(row=>String(row.payment_id))),deducted=new Map<string,number>();
  for(const row of [...used,...refunds])deducted.set(String(row.payment_id),(deducted.get(String(row.payment_id))??0)+Math.round(Number(row.amount)*100));
  for(const row of recoveries)deducted.set(String(row.payment_id),(deducted.get(String(row.payment_id))??0)-Math.round(Number(row.amount)*100));
  let remaining=requested;
  for(const receipt of receipts){
    const paymentId=String(receipt.id);
    if(cancelled.has(paymentId))continue;
    const take=Math.min(remaining,Math.round(Number(receipt.amount)*100)-(deducted.get(paymentId)??0));
    if(take<=0)continue;
    await c.execute('INSERT INTO sav_transit_allocations(transfer_id,payment_id,amount) VALUES(?,?,?)',[input.transferId,paymentId,take/100]);
    remaining-=take;
    if(!remaining)break;
  }
  if(remaining)throw new HttpError(409,'Encaissements SAV disponibles insuffisants pour ce transfert');
}

export async function prepareSavTransitAdjustment(c:PoolConnection,input:{agencyId:string;paymentId:string;amount:number;kind:'REFUND'|'CANCELLATION';key:string;actorId:string;valueDate:string}){
  await lockOperationalAgency(c,input.agencyId);
  const [receipts]=await c.execute<RowDataPacket[]>('SELECT p.amount,p.payment_method_id FROM sav_transit_receipts sr JOIN payments p ON p.id=sr.payment_id WHERE sr.payment_id=? AND sr.agency_id=? FOR UPDATE',[input.paymentId,input.agencyId]);
  if(!receipts[0])return false;
  const [allocations]=await c.execute<RowDataPacket[]>(`SELECT sa.transfer_id,sa.amount,st.status,st.transfer_number,otp.source_account_id,otp.destination_account_id
    FROM sav_transit_allocations sa JOIN sav_transit_transfers st ON st.id=sa.transfer_id
    JOIN operational_transfer_postings otp ON otp.domain='SAV' AND otp.transfer_id=st.id
    WHERE sa.payment_id=? AND st.status IN('EN_ATTENTE_RECEPTION','CONFIRME','REFUSE') ORDER BY st.id FOR SHARE`,[input.paymentId]);
  const [refunds]=await c.execute<RowDataPacket[]>('SELECT amount FROM payment_refunds WHERE payment_id=? FOR SHARE',[input.paymentId]);
  const [recoveries]=await c.execute<RowDataPacket[]>('SELECT transfer_id,amount FROM sav_transit_recoveries WHERE payment_id=? FOR SHARE',[input.paymentId]);
  const cents=(v:unknown)=>Math.round(Number(v)*100),pastRefunds=refunds.reduce((sum,row)=>sum+cents(row.amount),0),pending=allocations.filter(row=>row.status!=='CONFIRME').reduce((sum,row)=>sum+cents(row.amount),0),payable=cents(receipts[0].amount)-pastRefunds-pending;
  if(cents(input.amount)>payable)throw new HttpError(409,'Le montant est affecté à un transfert SAV non restitué ; annulez-le après restitution des fonds');
  const recovered=new Map<string,number>();for(const row of recoveries)recovered.set(String(row.transfer_id),(recovered.get(String(row.transfer_id))??0)+cents(row.amount));
  const confirmed=allocations.filter(row=>row.status==='CONFIRME').map(row=>({transfer_id:String(row.transfer_id),source_account_id:String(row.source_account_id),destination_account_id:String(row.destination_account_id),transfer_number:String(row.transfer_number),remaining:cents(row.amount)-(recovered.get(String(row.transfer_id))??0)}));
  const transferred=confirmed.reduce((sum,row)=>sum+Math.max(0,row.remaining),0);
  let toRecover=Math.max(0,cents(input.amount)-Math.max(0,payable-transferred));
  for(const allocation of confirmed){
    if(toRecover<=0)break;
    const value=Math.min(toRecover,allocation.remaining);
    if(value<=0)continue;
    const [accounts]=await c.execute<RowDataPacket[]>('SELECT * FROM treasury_accounts WHERE id IN (?,?) ORDER BY id FOR UPDATE',[allocation.source_account_id,allocation.destination_account_id]);
    const source=accounts.find(row=>String(row.id)===String(allocation.destination_account_id)),destination=accounts.find(row=>String(row.id)===String(allocation.source_account_id));
    if(!source||!destination)throw new HttpError(409,'Compte de récupération du transfert SAV introuvable');
    const treasuryTransferId=await postTreasuryTransfer(c,{source,destination,value:value/100,valueDate:input.valueDate,description:`Retour de fonds du transfert ${allocation.transfer_number} pour régulariser un règlement SAV`,reference:`REC-${allocation.transfer_number}`,actorId:input.actorId,operationalTransit:true,paymentMethodId:String(receipts[0].payment_method_id)});
    await c.execute('INSERT INTO sav_transit_recoveries(transfer_id,payment_id,treasury_transfer_id,event_kind,event_key,amount) VALUES(?,?,?,?,?,?)',[allocation.transfer_id,input.paymentId,treasuryTransferId,input.kind,input.key,value/100]);
    toRecover-=value;
  }
  if(toRecover>0)throw new HttpError(409,'Fonds déjà transférés insuffisants pour ce remboursement SAV');
  return true;
}

export async function departOperationalTransfer(c:PoolConnection,input:{domain:OperationalDomain;transferId:string;agencyId:string;methodId:string;sourceId:string;destinationId:string;amount:number;currencyCode:string;actorId:string;reference:string}){
  const agency=await lockOperationalAgency(c,input.agencyId),amountCents=moneyCents(input.amount);
  const [previous]=await c.execute<RowDataPacket[]>('SELECT id FROM operational_transfer_postings WHERE domain=? AND transfer_id=? FOR UPDATE',[input.domain,input.transferId]);
  if(previous[0])throw new HttpError(409,'Départ financier déjà enregistré');
  const [accounts]=await c.execute<RowDataPacket[]>(`SELECT id,agency_id,concession_id,currency_code,is_active FROM treasury_accounts WHERE id IN (?,?) ORDER BY id FOR UPDATE`,[input.sourceId,input.destinationId]);
  if(accounts.length!==2||input.sourceId===input.destinationId||accounts.some(row=>!row.is_active||String(row.concession_id)!==String(agency.concession_id)||String(row.currency_code)!==input.currencyCode||row.agency_id!=null&&String(row.agency_id)!==input.agencyId))throw new HttpError(409,'Comptes de transfert incompatibles');
  const [mapped]=await c.execute<RowDataPacket[]>('SELECT id FROM treasury_account_mappings WHERE agency_id=? AND payment_method_id=? AND treasury_account_id=? AND is_active=TRUE FOR SHARE',[input.agencyId,input.methodId,input.destinationId]);
  if(!mapped[0])throw new HttpError(409,'Destination incompatible avec le mode de paiement');
  const [reserved]=await c.execute<RowDataPacket[]>(`SELECT id FROM operational_payment_routes WHERE treasury_account_id=? AND custody='SERVICE' AND is_active=TRUE LIMIT 1 FOR SHARE`,[input.destinationId]);
  if(reserved[0])throw new HttpError(409,'La destination appartient à une caisse opérationnelle');
  const [cashBox]=await c.execute<RowDataPacket[]>('SELECT id FROM operational_cash_boxes WHERE treasury_account_id=? LIMIT 1 FOR SHARE',[input.destinationId]);
  if(cashBox[0])throw new HttpError(409,'La destination appartient à une caisse de service');
  const sourceRoute=await operationalPaymentDestination(c,{agencyId:input.agencyId,domain:input.domain,methodId:input.methodId,currencyCode:input.currencyCode,accountId:input.sourceId});
  if(sourceRoute.custody!=='SERVICE'||String(sourceRoute.treasury_account_id)!==input.sourceId)throw new HttpError(409,'Ces fonds ne sont pas détenus par la caisse opérationnelle');
  if(Math.round((await operationalMethodBalance(c,input.sourceId,input.methodId))*100)<amountCents)throw new HttpError(409,'Fonds disponibles insuffisants pour ce moyen de paiement');
  const movementId=await postMovement(c,{accountId:input.sourceId,direction:'OUT',amount:amountCents/100,currencyCode:input.currencyCode,valueDate:new Date().toISOString().slice(0,10),description:`Départ du transfert ${input.reference}`,paymentMethodId:input.methodId,reference:input.reference,sourceType:'OPERATIONAL_TRANSFER',sourceId:`${input.domain}:${input.transferId}`,eventType:'DEPARTED',createdBy:input.actorId,operationalTransit:true});
  const [created]=await c.execute<ResultSetHeader>(`INSERT INTO operational_transfer_postings(domain,transfer_id,agency_id,payment_method_id,source_account_id,destination_account_id,departure_movement_id,amount,currency_code) VALUES(?,?,?,?,?,?,?,?,?)`,[input.domain,input.transferId,input.agencyId,input.methodId,input.sourceId,input.destinationId,movementId,amountCents/100,input.currencyCode]);
  return{id:String(created.insertId),movementId};
}

export async function decideOperationalTransfer(c:PoolConnection,input:{domain:OperationalDomain;transferId:string;agencyId:string;decision:'CONFIRME'|'ANNULE';actorId:string;reference:string}){
  await lockOperationalAgency(c,input.agencyId);
  const [rows]=await c.execute<RowDataPacket[]>('SELECT * FROM operational_transfer_postings WHERE domain=? AND transfer_id=? AND agency_id=? FOR UPDATE',[input.domain,input.transferId,input.agencyId]);
  const posting=rows[0];
  if(!posting)throw new HttpError(409,'Transfert historique sans départ financier : reprise manuelle nécessaire');
  if(posting.status===input.decision)return{id:String(posting.id),duplicate:true,status:posting.status};
  if(posting.status!=='EN_ATTENTE_RECEPTION')throw new HttpError(409,'Ce transfert a déjà été clôturé');
  const receiving=input.decision==='CONFIRME',accountId=String(receiving?posting.destination_account_id:posting.source_account_id);
  const movementId=await postMovement(c,{accountId,direction:'IN',amount:Number(posting.amount),currencyCode:String(posting.currency_code),valueDate:new Date().toISOString().slice(0,10),description:`${receiving?'Réception':'Restitution'} du transfert ${input.reference}`,paymentMethodId:String(posting.payment_method_id),reference:input.reference,sourceType:'OPERATIONAL_TRANSFER',sourceId:`${input.domain}:${input.transferId}`,eventType:receiving?'RECEIVED':'CANCELLED',createdBy:input.actorId,operationalTransit:true});
  await c.execute(`UPDATE operational_transfer_postings SET status=?,${receiving?'receipt_movement_id':'return_movement_id'}=?,decided_at=NOW() WHERE id=?`,[input.decision,movementId,posting.id]);
  return{id:String(posting.id),movementId,duplicate:false,status:input.decision};
}
