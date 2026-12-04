import {randomUUID} from 'node:crypto';
import type {PoolConnection,ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';
import {postMovement,postTreasuryTransfer} from '../treasury/treasury.service.js';
import {departOperationalTransfer,decideOperationalTransfer,lockOperationalAgency,operationalPaymentDestination} from '../treasury/operational-finance.service.js';

export async function lockPartsTransit(c:PoolConnection,agencyId:string){
  await c.execute('SELECT id FROM agencies WHERE id=? FOR UPDATE',[agencyId]);
  const [accounts]=await c.execute<RowDataPacket[]>(`
    SELECT ta.* FROM parts_transit_accounts pt
    JOIN treasury_accounts ta ON ta.id=pt.treasury_account_id
    JOIN agencies a ON a.id=pt.agency_id AND a.concession_id=ta.concession_id
    WHERE pt.agency_id=? AND ta.agency_id=a.id AND ta.attachment_type='AGENCY' AND ta.is_active=TRUE
    FOR UPDATE`,[agencyId]);
  if(!accounts[0])throw new HttpError(409,'Aucun compte de transit Magasin actif pour cette agence');
  return accounts[0];
}

async function compatibleDestination(c:PoolConnection,source:RowDataPacket,agencyId:string,methodId:string,destinationId:string){
  const [accounts]=await c.execute<RowDataPacket[]>(`
    SELECT ta.*,pm.code payment_code,pm.name payment_name
    FROM treasury_account_mappings m
    JOIN treasury_accounts ta ON ta.id=m.treasury_account_id
    JOIN payment_methods pm ON pm.id=m.payment_method_id
    WHERE m.agency_id=? AND m.payment_method_id=? AND ta.id=? AND m.is_active=TRUE
      AND pm.is_active=TRUE AND ta.is_active=TRUE AND ta.concession_id=? AND ta.currency_code=?
      AND (ta.agency_id IS NULL OR ta.agency_id=?)
      AND NOT EXISTS(SELECT 1 FROM parts_transit_accounts pt WHERE pt.treasury_account_id=ta.id)
      AND NOT EXISTS(SELECT 1 FROM operational_cash_boxes cb WHERE cb.treasury_account_id=ta.id)
    FOR UPDATE`,[agencyId,methodId,destinationId,source.concession_id,source.currency_code,agencyId]);
  if(!accounts[0])throw new HttpError(409,'Destination incompatible avec ce moyen de paiement');
  return accounts[0];
}

const cents=(value:unknown)=>Math.round(Number(value)*100);

export async function requestPartsTransitTransfer(c:PoolConnection,input:{
  agencyId:string;methodId:string;sourceAccountId?:string;destinationId:string;amount:number;actorId:string;key:string;reference:string|null;notes:string|null;
}){
  const {agencyId,methodId,destinationId,amount,actorId,key,reference,notes}=input;
  const requested=cents(amount);
  if(!Number.isSafeInteger(requested)||requested<=0||requested>999999999999999)throw new HttpError(400,'Montant du transfert invalide');

  const agency=await lockOperationalAgency(c,agencyId);
  const route=await operationalPaymentDestination(c,{agencyId,domain:'PARTS',methodId,currencyCode:String(agency.currency_code),accountId:input.sourceAccountId});
  if(route.custody!=='SERVICE')throw new HttpError(409,'Ce moyen est reçu directement en trésorerie centrale');
  const [sources]=await c.execute<RowDataPacket[]>('SELECT * FROM treasury_accounts WHERE id=? FOR UPDATE',[route.treasury_account_id]);
  const source=sources[0];
  if(!source)throw new HttpError(409,'Compte de transit Magasin introuvable');
  const [previous]=await c.execute<RowDataPacket[]>('SELECT * FROM parts_transit_transfers WHERE agency_id=? AND idempotency_key=? FOR UPDATE',[agencyId,key]);
  if(previous[0]){
    const row=previous[0];
    if(String(row.payment_method_id)!==methodId||String(row.destination_account_id)!==destinationId||
      cents(row.amount)!==requested||row.reference!==reference||row.notes!==notes)
      throw new HttpError(409,'Cette référence de demande correspond à un autre transfert');
    return {id:String(row.id),transferNumber:String(row.transfer_number),duplicate:true};
  }
  const destination=await compatibleDestination(c,source,agencyId,methodId,destinationId);
  // Des lectures verrouillantes évitent de réutiliser le snapshot ouvert
  // pendant la résolution RBAC avant l’acquisition du verrou d’agence.
  const [receipts]=await c.execute<RowDataPacket[]>(`
    SELECT p.id,p.amount FROM parts_transit_receipts pt JOIN payments p ON p.id=pt.payment_id
    JOIN treasury_movements tm ON tm.id=pt.treasury_movement_id
    WHERE pt.agency_id=? AND p.payment_method_id=? AND p.status='confirmed' AND tm.account_id=?
    ORDER BY p.id FOR SHARE`,[agencyId,methodId,source.id]);
  const [deductions]=await c.execute<RowDataPacket[]>(`
    SELECT pa.payment_id,pa.amount
    FROM parts_transit_allocations pa JOIN parts_transit_transfers st ON st.id=pa.transfer_id
    WHERE st.agency_id=? AND st.payment_method_id=? AND (st.status IN ('EN_ATTENTE_RECEPTION','CONFIRME') OR(st.status='REFUSE' AND EXISTS(SELECT 1 FROM operational_transfer_postings otp WHERE otp.domain='PARTS' AND otp.transfer_id=st.id)))
    FOR SHARE`,[agencyId,methodId]);
  const [refunds]=await c.execute<RowDataPacket[]>(`
    SELECT pr.payment_id,pr.amount FROM payment_refunds pr
    JOIN parts_transit_receipts pt ON pt.payment_id=pr.payment_id
    JOIN payments p ON p.id=pt.payment_id
    WHERE pt.agency_id=? AND p.payment_method_id=? FOR SHARE`,[agencyId,methodId]);
  const [cancellations]=await c.execute<RowDataPacket[]>(`
    SELECT pc.payment_id FROM payment_cancellations pc
    JOIN parts_transit_receipts pt ON pt.payment_id=pc.payment_id
    JOIN payments p ON p.id=pt.payment_id
    WHERE pt.agency_id=? AND p.payment_method_id=? FOR SHARE`,[agencyId,methodId]);
  const [recoveries]=await c.execute<RowDataPacket[]>(`
    SELECT pr.payment_id,-pr.amount amount FROM parts_transit_recoveries pr
    JOIN parts_transit_transfers st ON st.id=pr.transfer_id
    WHERE st.agency_id=? AND st.payment_method_id=? FOR SHARE`,[agencyId,methodId]);
  const cancelledIds=new Set(cancellations.map(row=>String(row.payment_id)));
  const deductedByPayment=new Map<string,number>();
  for(const row of [...deductions,...refunds,...recoveries]){
    const paymentId=String(row.payment_id);
    deductedByPayment.set(paymentId,(deductedByPayment.get(paymentId)??0)+cents(row.amount));
  }
  let remaining=requested;
  const allocations=[];
  for(const receipt of receipts){
    const paymentId=String(receipt.id);
    if(cancelledIds.has(paymentId))continue;
    const used=Math.min(remaining,cents(receipt.amount)-(deductedByPayment.get(paymentId)??0));
    if(used<=0)continue;
    allocations.push({paymentId,amount:used/100});
    remaining-=used;
    if(!remaining)break;
  }
  if(remaining){
    const [internalCredits]=await c.execute<RowDataPacket[]>(`SELECT COALESCE(SUM(payment.amount),0) total
      FROM sav_parts_internal_invoice_payments payment
      JOIN operational_cash_boxes box ON box.id=payment.destination_cash_box_id
      WHERE box.treasury_account_id=? AND payment.payment_method_id=? FOR SHARE`,[source.id,methodId]);
    const [unallocatedTransfers]=await c.execute<RowDataPacket[]>(`SELECT posting.amount,
      COALESCE((SELECT SUM(allocation.amount) FROM parts_transit_allocations allocation WHERE allocation.transfer_id=posting.transfer_id),0) allocated
      FROM operational_transfer_postings posting
      WHERE posting.domain='PARTS' AND posting.source_account_id=? AND posting.payment_method_id=?
        AND posting.status IN ('EN_ATTENTE_RECEPTION','CONFIRME') FOR SHARE`,[source.id,methodId]);
    const availableInternal=cents(internalCredits[0]?.total??0)-unallocatedTransfers.reduce((sum,row)=>sum+cents(row.amount)-cents(row.allocated),0);
    if(remaining>availableInternal)throw new HttpError(409,'Fonds disponibles insuffisants');
  }

  const transferNumber=`TRM-${randomUUID().toUpperCase()}`;
  const kind=['CASH','CHEQUE'].includes(String(route.fund_kind))?'PHYSICAL_TRANSFER':'ACCOUNTING_RECONCILIATION';
  const [created]=await c.execute<ResultSetHeader>(`
    INSERT INTO parts_transit_transfers(agency_id,payment_method_id,destination_account_id,transfer_number,idempotency_key,
      amount,currency_code,operation_kind,reference,notes,initiated_by)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[agencyId,methodId,destinationId,transferNumber,key,requested/100,source.currency_code,kind,reference,notes,actorId]);
  for(const allocation of allocations)
    await c.execute('INSERT INTO parts_transit_allocations(transfer_id,payment_id,amount) VALUES(?,?,?)',
      [created.insertId,allocation.paymentId,allocation.amount]);
  await departOperationalTransfer(c,{domain:'PARTS',transferId:String(created.insertId),agencyId,methodId,sourceId:String(source.id),destinationId,amount:requested/100,currencyCode:String(source.currency_code),actorId,reference:transferNumber});
  return {id:String(created.insertId),transferNumber,duplicate:false};
}

export async function decidePartsTransitTransfer(c:PoolConnection,input:{
  agencyId:string;transferId:string;decision:'CONFIRME'|'REFUSE'|'ANNULE';reason:string|null;actorId:string;
}){
  const {agencyId,transferId,decision,reason,actorId}=input;
  const [rows]=await c.execute<RowDataPacket[]>('SELECT * FROM parts_transit_transfers WHERE id=? AND agency_id=? FOR UPDATE',[transferId,agencyId]);
  const transfer=rows[0];
  if(!transfer)throw new HttpError(404,'Transfert Magasin introuvable');
  const [financialRows]=await c.execute<RowDataPacket[]>("SELECT id FROM operational_transfer_postings WHERE domain='PARTS' AND transfer_id=? FOR UPDATE",[transferId]);
  const financial=Boolean(financialRows[0]);
  if(transfer.status===decision)return {id:transferId,status:decision,duplicate:true,treasuryTransferId:transfer.treasury_transfer_id};
  if(transfer.status!=='EN_ATTENTE_RECEPTION'&&!(financial&&transfer.status==='REFUSE'&&decision==='ANNULE'))throw new HttpError(409,'Ce transfert Magasin a déjà reçu une décision');
  if(decision!=='CONFIRME'&&!reason)throw new HttpError(400,'Le motif de la décision est obligatoire');
  let treasuryTransferId:string|null=null;
  if(decision==='CONFIRME'){
    if(financial){
      await decideOperationalTransfer(c,{domain:'PARTS',transferId,agencyId,decision:'CONFIRME',actorId,reference:String(transfer.transfer_number)});
      await c.execute(`UPDATE parts_transit_transfers SET status='CONFIRME',decided_by=?,decided_at=NOW(),decision_reason=? WHERE id=?`,[actorId,reason,transferId]);
      return {id:transferId,status:'CONFIRME',duplicate:false,treasuryTransferId:null};
    }
    const source=await lockPartsTransit(c,agencyId);
    const destination=await compatibleDestination(c,source,agencyId,String(transfer.payment_method_id),String(transfer.destination_account_id));
    const [dates]=await c.execute<RowDataPacket[]>("SELECT DATE_FORMAT(CURRENT_DATE,'%Y-%m-%d') value_date");
    treasuryTransferId=await postTreasuryTransfer(c,{
      source,destination,value:Number(transfer.amount),valueDate:String(dates[0]?.value_date),
      description:`Transfert de la caisse de transit Magasin ${transfer.transfer_number}`,
      reference:transfer.transfer_number,actorId,partsTransit:true,
    });
  }
  if(decision==='ANNULE'){
    if(financial)await decideOperationalTransfer(c,{domain:'PARTS',transferId,agencyId,decision:'ANNULE',actorId,reference:String(transfer.transfer_number)});
  }
  await c.execute(`UPDATE parts_transit_transfers SET status=?,treasury_transfer_id=?,decided_by=?,decided_at=NOW(),decision_reason=?
    WHERE id=?`,[decision,treasuryTransferId,actorId,reason,transferId]);
  return {id:transferId,status:decision,duplicate:false,treasuryTransferId};
}

export async function configurePartsTransit(c:PoolConnection,agencyId:string,actorId:string){
  const [agencies]=await c.execute<RowDataPacket[]>(`
    SELECT a.concession_id,c.currency_code FROM agencies a JOIN concessions c ON c.id=a.concession_id WHERE a.id=? FOR UPDATE`,[agencyId]);
  const agency=agencies[0];
  if(!agency)throw new HttpError(404,'Agence introuvable');
  const [existing]=await c.execute<RowDataPacket[]>('SELECT treasury_account_id FROM parts_transit_accounts WHERE agency_id=? FOR UPDATE',[agencyId]);
  if(existing[0])return {id:String(existing[0].treasury_account_id),duplicate:true};
  const [account]=await c.execute<ResultSetHeader>(`
    INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by)
      VALUES(?,?,'AGENCY',?,'Caisse de transit Magasin','OTHER',?,?)`,[agency.concession_id,agencyId,`TRANSIT-MAG-${agencyId}`,agency.currency_code,actorId]);
  await c.execute('INSERT INTO parts_transit_accounts(agency_id,treasury_account_id,configured_by) VALUES(?,?,?)',[agencyId,account.insertId,actorId]);
  return {id:String(account.insertId),duplicate:false};
}

export async function postPartsTransitReceipt(c:PoolConnection,source:RowDataPacket,input:{
  agencyId:string;paymentId:string;methodId:string;amount:number;currencyCode:string;valueDate:string;description:string;reference:string;actorId:string;
}){
  const {agencyId,paymentId,methodId,amount,currencyCode,valueDate,description,reference,actorId}=input;
  if(source.currency_code!==currencyCode)throw new HttpError(409,'Devise incompatible avec la caisse de transit Magasin');
  const [mappings]=await c.execute<RowDataPacket[]>(`
    SELECT m.treasury_account_id FROM treasury_account_mappings m
    JOIN treasury_flow_configurations fc ON fc.concession_id=m.concession_id AND fc.is_ready=TRUE AND fc.activated_at IS NOT NULL
    WHERE m.agency_id=? AND m.payment_method_id=? AND m.is_active=TRUE AND m.concession_id=? FOR SHARE`,
    [agencyId,methodId,source.concession_id]);
  if(!mappings[0])throw new HttpError(409,'Aucune destination comptable active pour ce moyen de paiement');
  await compatibleDestination(c,source,agencyId,methodId,String(mappings[0].treasury_account_id));
  const movementId=await postMovement(c,{
    accountId:String(source.id),direction:'IN',amount,currencyCode,valueDate,description,reference,paymentMethodId:methodId,
    sourceType:'PAYMENT',sourceId:paymentId,eventType:'CONFIRMED',createdBy:actorId,partsTransit:true,
  });
  await c.execute('INSERT INTO parts_transit_receipts(payment_id,agency_id,treasury_movement_id) VALUES(?,?,?)',[paymentId,agencyId,movementId]);
  return {movementId,agencyIds:[agencyId]};
}

export async function preparePartsTransitAdjustment(c:PoolConnection,input:{
  agencyId:string;paymentId:string;amount:number;kind:'REFUND'|'CANCELLATION';key:string;actorId:string;valueDate:string;
}){
  const {agencyId,paymentId,amount,kind,key,actorId,valueDate}=input;
  await c.execute('SELECT id FROM agencies WHERE id=? FOR UPDATE',[agencyId]);
  const [receipts]=await c.execute<RowDataPacket[]>(`
    SELECT p.amount,p.payment_method_id FROM parts_transit_receipts pt JOIN payments p ON p.id=pt.payment_id
    WHERE pt.payment_id=? AND pt.agency_id=? FOR UPDATE`,[paymentId,agencyId]);
  if(!receipts[0])return false;
  const [allocations]=await c.execute<RowDataPacket[]>(`
    SELECT pa.transfer_id,pa.amount,st.status,st.destination_account_id,st.transfer_number,otp.source_account_id
    FROM parts_transit_allocations pa JOIN parts_transit_transfers st ON st.id=pa.transfer_id
    LEFT JOIN operational_transfer_postings otp ON otp.domain='PARTS' AND otp.transfer_id=st.id
    WHERE pa.payment_id=? AND (st.status IN ('EN_ATTENTE_RECEPTION','CONFIRME') OR(st.status='REFUSE' AND EXISTS(SELECT 1 FROM operational_transfer_postings otp WHERE otp.domain='PARTS' AND otp.transfer_id=st.id)))
    ORDER BY st.id FOR SHARE`,[paymentId]);
  const [refunds]=await c.execute<RowDataPacket[]>('SELECT amount FROM payment_refunds WHERE payment_id=? FOR SHARE',[paymentId]);
  const [recoveries]=await c.execute<RowDataPacket[]>('SELECT transfer_id,amount FROM parts_transit_recoveries WHERE payment_id=? FOR SHARE',[paymentId]);
  const pastRefunds=refunds.reduce((sum,row)=>sum+cents(row.amount),0);
  const pending=allocations.filter(row=>row.status==='EN_ATTENTE_RECEPTION'||row.status==='REFUSE').reduce((sum,row)=>sum+cents(row.amount),0);
  const payable=cents(receipts[0].amount)-pastRefunds-pending;
  if(cents(amount)>payable)
    throw new HttpError(409,'Le montant est réservé à un transfert Magasin en attente. Annulez ou refusez d’abord la demande correspondante.');

  const recovered=new Map<string,number>();
  for(const row of recoveries){
    const transferId=String(row.transfer_id);
    recovered.set(transferId,(recovered.get(transferId)??0)+cents(row.amount));
  }
  const confirmed=allocations.filter(row=>row.status==='CONFIRME').map(row=>({
    transfer_id:String(row.transfer_id),
    destination_account_id:String(row.destination_account_id),
    source_account_id:row.source_account_id==null?null:String(row.source_account_id),
    transfer_number:String(row.transfer_number),
    remaining:cents(row.amount)-(recovered.get(String(row.transfer_id))??0),
  }));
  const transferred=confirmed.reduce((sum,row)=>sum+row.remaining,0);
  let toRecover=Math.max(0,cents(amount)-Math.max(0,payable-transferred));
  if(!toRecover)return true;

  const transit=await lockPartsTransit(c,agencyId);
  for(const allocation of confirmed){
    if(allocation.remaining<=0)continue;
    const value=Math.min(toRecover,allocation.remaining);
    const [sources]=await c.execute<RowDataPacket[]>('SELECT * FROM treasury_accounts WHERE id=? FOR UPDATE',[allocation.destination_account_id]);
    const source=sources[0];
    if(!source)throw new HttpError(409,'Compte de destination du transfert initial introuvable');
    const [originalSources]=allocation.source_account_id?await c.execute<RowDataPacket[]>('SELECT * FROM treasury_accounts WHERE id=? FOR UPDATE',[allocation.source_account_id]):[[transit] as RowDataPacket[]] as [RowDataPacket[]];
    const originalSource=originalSources[0];
    if(!originalSource)throw new HttpError(409,'Compte source du transfert initial introuvable');
    const recoveryId=await postTreasuryTransfer(c,{
      source,destination:originalSource,value:value/100,valueDate,
      description:`Retour de fonds du transfert ${allocation.transfer_number} pour régulariser un règlement Magasin`,
      reference:String(allocation.transfer_number),actorId,partsTransit:true,paymentMethodId:String(receipts[0].payment_method_id),
    });
    await c.execute(`
      INSERT INTO parts_transit_recoveries(transfer_id,payment_id,treasury_transfer_id,event_kind,event_key,amount)
      VALUES(?,?,?,?,?,?)`,[allocation.transfer_id,paymentId,recoveryId,kind,key,value/100]);
    toRecover-=value;
    if(!toRecover)break;
  }
  if(toRecover)throw new HttpError(409,'Les retours de fonds ne couvrent pas la régularisation du règlement Magasin');
  return true;
}
