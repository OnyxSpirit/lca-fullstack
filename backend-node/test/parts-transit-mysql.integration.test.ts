import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:https';
import {once} from 'node:events';
import WebSocket from 'ws';
import test from 'node:test';
import type {RowDataPacket} from 'mysql2/promise';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {createRealtimeServer} from '../src/realtime/socket.js';
import {execute,pool,query,transaction} from '../src/config/database.js';
import {discover,processEvent} from '../src/modules/accounting/accounting-integration.service.js';
import {postMovement} from '../src/modules/treasury/treasury.service.js';
import {archiveInvoice} from '../src/modules/documents/business-document.service.js';
import {documentHash,storeDocument} from '../src/modules/documents/document-storage.js';
import {createMysqlActor} from './helpers/mysql-auth-session-fixture.js';
import {createSavCashAccount,saveOperationalRoute} from '../src/modules/treasury/operational-finance.service.js';
import {PNG} from 'pngjs';

const enabled=process.env.PARTS_TRANSIT_MYSQL_TEST==='1';
test.after(()=>pool.end());

test('Transit Magasin : réservation concurrente, confirmation comptable unique et isolation', {skip:!enabled}, async(t)=>{
  assert.match(process.env.DB_NAME??'',/^(?:lca_int_sm_|lca_finres_integrations_test$|lca_finres_fresh_20261209$|lca_lab_integrations$)/);
  const suffix=randomUUID().slice(0,8);
  const insert=async(sql:string,params:unknown[])=>String((await execute(sql,params)).insertId);
  const concession=await insert('INSERT INTO concessions(code,name) VALUES(?,?)',[`TS${suffix}`,'Transit fictif']);
  const agency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`TA${suffix}`,'Agence fictive']);
  const otherAgency=await insert('INSERT INTO agencies(concession_id,code,name) VALUES(?,?,?)',[concession,`TB${suffix}`,'Autre agence fictive']);
  const permissions=['parts.transit.view','parts.transit.initiate','parts.transit.confirm','parts.transit.resolve','parts.transit.configure','parts.sale.collect','billing.payment.collect','billing.payment.cancel','billing.payment.refund','billing.invoice.cancel','service.transit.view','service.billing.collect','service.transit.configure','document.signature.apply','stamp.use'].map(code=>({code,scope:'AGENCY' as const}));
  const actor=await createMysqlActor({label:'Qualification transit',agencyId:agency,permissions});
  const stamp=await insert("INSERT INTO service_stamps(concession_id,agency_id,name,document_context,created_by) VALUES(?,?,'Cachet transit fictif','INVOICE',?)",[concession,agency,actor.userId]);
  await execute('INSERT INTO service_stamp_agencies(stamp_id,agency_id,created_by) VALUES(?,?,?)',[stamp,agency,actor.userId]);
  await execute('INSERT INTO service_stamp_role_authorizations(stamp_id,role_id,created_by) VALUES(?,?,?)',[stamp,actor.roleId,actor.userId]);
  await execute("INSERT INTO service_stamp_document_types(stamp_id,document_type,created_by) VALUES(?,'INVOICE',?)",[stamp,actor.userId]);
  await execute("INSERT INTO document_mark_policies(concession_id,agency_id,document_type,trigger_status,signature_required,stamp_required,default_stamp_id,created_by) VALUES(?,?,'INVOICE','issued',TRUE,TRUE,?,?)",[concession,agency,stamp,actor.userId]);
  const mark=async(name:string,color:number)=>{const png=new PNG({width:72,height:36});for(let y=7;y<29;y++)for(let x=8;x<64;x++){const offset=(y*png.width+x)*4;png.data[offset+color]=170;png.data[offset+3]=255}const buffer=PNG.sync.write(png),stored=await storeDocument({originalName:name,mimeType:'image/png',buffer},agency);return[`ged:${stored.storageKey}`,buffer.length,documentHash(buffer)] as const};
  await execute("INSERT INTO user_signature_versions(user_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[actor.userId,...await mark('signature-transit-fictive.png',2),actor.userId]);
  await execute("INSERT INTO service_stamp_versions(stamp_id,version,file_url,mime_type,file_size,file_hash,created_by) VALUES(?,1,?,'image/png',?,?,?)",[stamp,...await mark('cachet-transit-fictif.png',0),actor.userId]);
  const other=await createMysqlActor({label:'Transit hors agence',agencyId:otherAgency,permissions});
  const denied=await createMysqlActor({label:'Transit SAV seul',agencyId:agency,permissions:[{code:'service.transit.view',scope:'AGENCY'}]});

  const makeTransitActor=(label:string,code:string)=>createMysqlActor({
    label,agencyId:agency,permissions:[{code,scope:'AGENCY'}],
  });
  const initiator=await makeTransitActor('Initiation Magasin seulement','parts.transit.initiate');
  const confirmer=await makeTransitActor('Confirmation Magasin seulement','parts.transit.confirm');
  const resolver=await makeTransitActor('Résolution Magasin seulement','parts.transit.resolve');

  const account=(code:string)=>insert(
    "INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by) VALUES(?,?,'AGENCY',?,?,'CASH','XAF',?)",
    [concession,agency,code,code,actor.userId],
  );
  const app=createApp();
  const observed=new Map<string,string[]>();
  if(process.env.PARTS_TRANSIT_TLS_DIR){
    const ca=readFileSync(`${process.env.PARTS_TRANSIT_TLS_DIR}/recette.crt`);
    const key=readFileSync(`${process.env.PARTS_TRANSIT_TLS_DIR}/recette.key`);
    const server=createServer({cert:ca,key},app);
    const {io}=createRealtimeServer(server);
    t.after(()=>new Promise<void>(resolve=>io.close(()=>resolve())));
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const address=server.address();
    assert.ok(address&&typeof address!=='string');
    const connect=(label:string,token:string)=>new Promise<void>((resolve,reject)=>{
      const frames:string[]=[];
      observed.set(label,frames);
      const socket=new WebSocket(`wss://127.0.0.1:${address.port}/socket.io/?EIO=4&transport=websocket`,{ca,rejectUnauthorized:true});
      let refresh:ReturnType<typeof setInterval>|undefined;
      const timeout=setTimeout(()=>{
        clearInterval(refresh);
        reject(new Error(`Délai WSS dépassé pour ${label} (${frames.map(frame=>frame.slice(0,15)).join(', ')})`));
      },10000);
      socket.on('close',()=>{clearTimeout(timeout);clearInterval(refresh);reject(new Error(`Session WSS fermée pour ${label}`));});
      socket.on('error',reject);
      socket.on('message',raw=>{
        const message=String(raw);
        frames.push(message);
        if(message.startsWith('0'))socket.send(`40/realtime,${JSON.stringify({token})}`);
        else if(message.startsWith('40/realtime,'))refresh=setInterval(()=>{
          if(socket.readyState===WebSocket.OPEN)socket.send('42/realtime,1["agency:refresh",{}]');
        },250);
        else if(message.startsWith('43/realtime,1')&&message.includes('"ok":true')){clearTimeout(timeout);clearInterval(refresh);resolve();}
        else if(message==='2')socket.send('3');
      });
    });
    await Promise.all([
      connect('Magasin',actor.accessToken),connect('SAV',denied.accessToken),connect('Autre agence',other.accessToken),
    ]);
  }
  const api=request(app);
  const auth=(call:request.Test,token=actor.accessToken)=>call.set('Authorization',`Bearer ${token}`);
  const configuration=()=>auth(api.post('/api/parts/transit/configuration'));
  const configured=await configuration();
  assert.equal(configured.status,201,configured.text);
  assert.equal((await configuration()).status,200);
  const source=String(configured.body.id),destination=await account('DESTINATION'),incompatible=await account('AUTRE');
  await execute('INSERT INTO treasury_flow_configurations(concession_id,is_ready,activated_at,activated_by) VALUES(?,TRUE,NOW(),?)',[concession,actor.userId]);
  const [cashMethods]=await query<RowDataPacket[]>("SELECT id FROM payment_methods WHERE code='CASH' AND is_active=TRUE");
  assert.ok(cashMethods);const method=String(cashMethods.id);
  await execute('INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,created_by,updated_by) VALUES(?,?,?,?,?,?)',
    [concession,agency,method,destination,actor.userId,actor.userId]);
  const routed=await auth(api.post('/api/operational-finance/PARTS/routes')).send({paymentMethodId:method,treasuryAccountId:source,custody:'SERVICE',fundKind:'CASH'});
  assert.equal(routed.status,201,routed.text);
  const savCash=await transaction(async c=>{const cash=await createSavCashAccount(c,agency,actor.userId);await saveOperationalRoute(c,{agencyId:agency,domain:'SAV',methodId:method,accountId:cash.id,custody:'SERVICE',fundKind:'CASH',actorId:actor.userId});return cash.id});
  const customer=await insert('INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,?,?,?)',
    [`TC${suffix}`,agency,'Client','Fictif',actor.userId]);
  const invoice=await insert("INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,total,amount_paid,balance_due) VALUES(?,?,?,'parts','issued',CURRENT_DATE,100,0,100)",
    [`TF${suffix}`,customer,agency]);
  await insert('INSERT INTO part_sales(sale_number,customer_id,agency_id,invoice_id,currency_code,total,idempotency_key,created_by) VALUES(?,?,?,?,?,?,?,?)',
    [`TV${suffix}`,customer,agency,invoice,'XAF',100,randomUUID(),actor.userId]);
  await archiveInvoice(invoice,actor.userId);
  const destinations=await auth(api.get(`/api/parts/invoices/${invoice}/payment-destinations`)).query({paymentMethodId:method});
  assert.equal(destinations.status,200,destinations.text);
  assert.deepEqual(destinations.body.items.map((row:{id:string})=>row.id),[source]);
  const collect=(amount:number,treasuryAccountId=source,idempotencyKey=randomUUID())=>auth(api.post(`/api/parts/invoices/${invoice}/payments`))
    .send({paymentMethodId:method,treasuryAccountId,amount,idempotencyKey});
  assert.equal((await collect(100,destination)).status,409);
  const paymentKey=randomUUID();
  const collected=await collect(40,source,paymentKey);
  assert.equal(collected.status,201,collected.text);
  assert.equal(collected.body.balanceDue,60);
  assert.equal((await collect(40,source,paymentKey)).status,200);
  assert.equal((await collect(39,source,paymentKey)).status,409);
  const cancelled=await auth(api.post(`/api/payments/${collected.body.id}/cancel`)).send({reason:'Annulation fictive',idempotencyKey:randomUUID()});
  assert.equal(cancelled.status,201,cancelled.text);
  assert.equal(cancelled.body.balance,100);
  const settled=await collect(100);
  assert.equal(settled.status,201,settled.text);
  assert.equal(settled.body.balanceDue,0);
  const history=await auth(api.get('/api/parts/transit/receipts'));
  assert.equal(history.status,200,history.text);
  assert.equal(history.body.total,2);
  assert.ok(history.body.items.every((row:{sale_number:string})=>row.sale_number===`TV${suffix}`));
  await assert.rejects(transaction(c=>postMovement(c,{
    accountId:source,direction:'OUT',amount:5,currencyCode:'XAF',valueDate:'2026-12-02',description:'Écriture manuelle fictive',
    sourceType:'PAYMENT',sourceId:`AUTRE-${suffix}`,eventType:'CONFIRMED',createdBy:actor.userId,
  })),/réservé aux opérations/);
  const init=(amount:number,key=randomUUID(),destinationAccountId=destination)=>auth(api.post('/api/parts/transit'))
    .send({paymentMethodId:method,destinationAccountId,amount,idempotencyKey:key});
  assert.equal((await auth(api.get('/api/parts/transit'),denied.accessToken)).status,403);
  const targets=await auth(api.get('/api/parts/transit/destinations')).query({paymentMethodId:method});
  assert.equal(targets.status,200,targets.text);
  assert.deepEqual(targets.body.map((row:{id:string})=>row.id),[destination]);
  assert.equal((await init(50,randomUUID(),incompatible)).status,409);

  const first=await Promise.all([init(70),init(70)]);
  assert.deepEqual(first.map(result=>result.status).sort(),[201,409],first.map(result=>result.text).join('\n'));
  const reserved=first.find(result=>result.status===201)!.body.id;
  const listing=await auth(api.get('/api/parts/transit'));
  assert.equal(listing.status,200,listing.text);
  assert.equal(listing.body.balances[0].available,30);
  const [departure]=await query<RowDataPacket[]>("SELECT COUNT(*) total FROM treasury_movements WHERE source_type='OPERATIONAL_TRANSFER' AND source_id=? AND event_type='DEPARTED' AND account_id=? AND direction='OUT'",[`PARTS:${reserved}`,source]);
  assert.equal(Number(departure.total),1);
  const [pending]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM treasury_movements WHERE account_id=?',[destination]);
  assert.equal(Number(pending.total),0);
  assert.equal((await auth(api.post(`/api/parts/transit/${reserved}/confirm`),other.accessToken)).status,404);
  assert.equal((await auth(api.post(`/api/parts/transit/${reserved}/reject`)).send({reason:'Refus fictif'})).status,200);
  const returnedRejected=await auth(api.post(`/api/parts/transit/${reserved}/cancel`)).send({reason:'Restitution des fonds refusés fictifs'});
  assert.equal(returnedRejected.status,200,returnedRejected.text);
  assert.equal((await auth(api.get('/api/parts/transit'))).body.balances[0].available,100);
  const initiationPayload={paymentMethodId:method,destinationAccountId:destination,amount:70,idempotencyKey:randomUUID()};
  const requestReservation=(token:string)=>auth(api.post('/api/parts/transit'),token).send(initiationPayload);
  assert.equal((await requestReservation(resolver.accessToken)).status,403);
  assert.equal((await requestReservation(confirmer.accessToken)).status,403);
  const toCancel=await requestReservation(initiator.accessToken);
  assert.equal(toCancel.status,201,toCancel.text);
  const cancelTransfer=(token=resolver.accessToken)=>auth(api.post(`/api/parts/transit/${toCancel.body.id}/cancel`),token)
    .send({reason:'Annulation de la réservation fictive'});
  assert.equal((await cancelTransfer(initiator.accessToken)).status,403);
  assert.equal((await cancelTransfer(confirmer.accessToken)).status,403);
  assert.equal((await auth(api.post(`/api/parts/transit/${toCancel.body.id}/confirm`),resolver.accessToken)).status,403);
  const cancelledTransfer=await cancelTransfer();
  assert.equal(cancelledTransfer.status,200,cancelledTransfer.text);
  assert.equal(cancelledTransfer.body.status,'ANNULE');
  assert.equal(cancelledTransfer.body.treasuryTransferId,null);
  assert.equal((await cancelTransfer()).body.duplicate,true);
  const cancelledListing=await auth(api.get('/api/parts/transit')).query({status:'ANNULE',pageSize:20});
  assert.equal(cancelledListing.status,200,cancelledListing.text);
  assert.equal(cancelledListing.body.balances[0].available,100);
  assert.equal(cancelledListing.body.transfers.pageSize,20);
  assert.deepEqual(new Set(cancelledListing.body.transfers.items.map((row:{id:string})=>String(row.id))),new Set([String(toCancel.body.id),String(reserved)]));
  const [afterCancellation]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM treasury_movements WHERE account_id=?',[destination]);
  assert.equal(Number(afterCancellation.total),0);
  const key=randomUUID();
  const transfer=await init(100,key);
  assert.equal(transfer.status,201,transfer.text);
  assert.equal((await init(100,key)).status,200);
  assert.equal((await init(90,key)).status,409);

  const confirm=(token=actor.accessToken)=>auth(api.post(`/api/parts/transit/${transfer.body.id}/confirm`),token);
  assert.equal((await confirm(initiator.accessToken)).status,403);
  const confirmed=await Promise.all([confirm(),confirm(confirmer.accessToken)]);
  assert.deepEqual(confirmed.map(result=>result.status),[200,200],confirmed.map(result=>result.text).join('\n'));
  assert.equal(confirmed[0].body.treasuryTransferId,confirmed[1].body.treasuryTransferId);
  assert.deepEqual(confirmed.map(result=>result.body.duplicate).sort(),[false,true]);
  const legs=await query<RowDataPacket[]>("SELECT account_id,direction,amount FROM treasury_movements WHERE source_type='OPERATIONAL_TRANSFER' AND source_id=? ORDER BY id",
    [`PARTS:${transfer.body.id}`]);
  assert.deepEqual(legs.map(row=>[String(row.account_id),row.direction,Number(row.amount)]),[[source,'OUT',100],[destination,'IN',100]]);
  const [receipt]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM payments WHERE invoice_id=?',[invoice]);
  assert.equal(Number(receipt.total),2);
  const cancelKey=randomUUID();
  const cancelTransferred=()=>auth(api.post(`/api/payments/${settled.body.id}/cancel`))
    .send({reason:'Annulation après transfert',idempotencyKey:cancelKey});
  const reverted=await cancelTransferred();
  assert.equal(reverted.status,201,reverted.text);
  assert.equal(reverted.body.balance,100);
  assert.equal((await cancelTransferred()).status,200);
  const recoveries=await query<RowDataPacket[]>('SELECT treasury_transfer_id,amount FROM parts_transit_recoveries WHERE payment_id=?',[settled.body.id]);
  assert.equal(recoveries.length,1);
  assert.equal(Number(recoveries[0].amount),100);
  const recoveryLegs=await query<RowDataPacket[]>('SELECT account_id,direction,amount FROM treasury_movements WHERE transfer_id=? ORDER BY id',
    [recoveries[0].treasury_transfer_id]);
  assert.deepEqual(recoveryLegs.map(row=>[String(row.account_id),row.direction,Number(row.amount)]),[[destination,'OUT',100],[source,'IN',100]]);
  const updated=await auth(api.get('/api/parts/transit'));
  assert.equal(updated.status,200,updated.text);
  assert.equal(Number(updated.body.balances[0].transferred),0);
  assert.equal(Number(updated.body.balances[0].available),0);
  const paidAgain=await collect(100);
  assert.equal(paidAgain.status,201,paidAgain.text);
  const partial=await init(70);
  assert.equal(partial.status,201,partial.text);
  const pendingCancellation=await auth(api.post(`/api/payments/${paidAgain.body.id}/cancel`))
    .send({reason:'Réservation encore active',idempotencyKey:randomUUID()});
  assert.equal(pendingCancellation.status,409,pendingCancellation.text);
  assert.match(pendingCancellation.text,/en attente/);
  assert.equal((await auth(api.post(`/api/parts/transit/${partial.body.id}/confirm`))).status,200);
  const [creditDate]=await query<RowDataPacket[]>("SELECT DATE_FORMAT(CURRENT_DATE,'%Y-%m-%d') value");
  const credit=await auth(api.post(`/api/invoices/${invoice}/credit-notes`))
    .send({amount:50,reason:'Avoir fictif',issueDate:String(creditDate.value),idempotencyKey:randomUUID()});
  assert.equal(credit.status,201,credit.text);
  const refundKey=randomUUID();
  const refund=()=>auth(api.post(`/api/payments/${paidAgain.body.id}/refund`))
    .send({creditNoteId:credit.body.id,amount:50,reason:'Remboursement partiel fictif',idempotencyKey:refundKey});
  const refunded=await refund();
  assert.equal(refunded.status,201,refunded.text);
  assert.equal(refunded.body.paid,50);
  assert.equal((await refund()).status,200);
  const [partialRecovery]=await query<RowDataPacket[]>('SELECT SUM(amount) total FROM parts_transit_recoveries WHERE payment_id=?',[paidAgain.body.id]);
  assert.equal(Number(partialRecovery.total),20);
  const afterRefund=await auth(api.get('/api/parts/transit'));
  assert.equal(afterRefund.status,200,afterRefund.text);
  assert.equal(Number(afterRefund.body.balances[0].total),240);
  assert.equal(Number(afterRefund.body.balances[0].refunds),190);
  assert.equal(Number(afterRefund.body.balances[0].transferred),50);
  assert.equal(afterRefund.body.balances[0].available,0);
  const cancellations=await query<RowDataPacket[]>(
    'SELECT id FROM payment_cancellations WHERE payment_id IN (?,?) ORDER BY id',[collected.body.id,settled.body.id]);
  const [paymentRefund]=await query<RowDataPacket[]>('SELECT id FROM payment_refunds WHERE payment_id=?',[paidAgain.body.id]);
  assert.equal(cancellations.length,2);
  assert.ok(paymentRefund);
  const accounting=await pool.getConnection();
  try {
    await accounting.beginTransaction();
    await accounting.execute(`UPDATE accounting_automation_control
      SET enabled=TRUE,started_at=(SELECT created_at FROM invoices WHERE id=?) WHERE id=1`,[invoice]);
    await discover(accounting);
    await discover(accounting);
    const [events]=await accounting.execute<RowDataPacket[]>(`SELECT event_type,source_id,
      JSON_UNQUOTE(JSON_EXTRACT(payload,'$.treasuryAccountId')) account_id
      FROM accounting_integration_events WHERE agency_id=? ORDER BY event_type,source_id`,[agency]);
    assert.deepEqual(events.filter(row=>!String(row.event_type).startsWith('OPERATIONAL_')).map(row=>[row.event_type,String(row.source_id),row.account_id]),[
      ['CREDIT_NOTE_ISSUED',String(credit.body.id),null],
      ['INVOICE_ISSUED',invoice,null],
      ...cancellations.map(row=>['PAYMENT_CANCELLED',String(row.id),source]),
      ['PAYMENT_CONFIRMED',String(paidAgain.body.id),source],
      ['PAYMENT_REFUNDED',String(paymentRefund.id),source],
    ]);
    assert.ok(events.some(row=>row.event_type==='OPERATIONAL_TRANSFER_DEPARTED'&&String(row.account_id)===source));
    assert.ok(events.some(row=>row.event_type==='OPERATIONAL_TRANSFER_RECEIVED'&&String(row.account_id)===destination));
    assert.ok(events.some(row=>row.event_type==='OPERATIONAL_RECOVERY_IN'&&String(row.account_id)===source));
  } finally {
    await accounting.rollback();
    accounting.release();
  }
  const fiscalYear=await insert("INSERT INTO accounting_fiscal_years(code,name,start_date,end_date,status,created_by) VALUES(?,?,MAKEDATE(YEAR(CURRENT_DATE),1),LAST_DAY(CONCAT(YEAR(CURRENT_DATE),'-12-01')),'OPEN',?)",[`FY${suffix}`,`Exercice transit ${suffix}`,actor.userId]);
  await execute("INSERT INTO accounting_periods(fiscal_year_id,period_number,name,start_date,end_date,status) VALUES(?,1,?,MAKEDATE(YEAR(CURRENT_DATE),1),LAST_DAY(CONCAT(YEAR(CURRENT_DATE),'-12-01')),'OPEN')",[fiscalYear,`Période transit ${suffix}`]);
  const journal=await insert("INSERT INTO accounting_journals(code,name,journal_type,is_active,created_by) VALUES(?,?,'MISCELLANEOUS',TRUE,?)",[`JT${suffix}`,`Journal transit ${suffix}`,actor.userId]);
  const accountFor=async(prefix:string,label:string)=>insert("INSERT INTO accounting_accounts(reference_version_id,number,label,account_class,account_type,is_postable,is_active,created_by) SELECT id,?,?,'5','BALANCE_SHEET',TRUE,TRUE,? FROM accounting_reference_versions ORDER BY id LIMIT 1",[`${prefix}${suffix}`,label,actor.userId]);
  const sourceAccount=await accountFor('571','Caisse Magasin fictive'),centralAccount=await accountFor('572','Caisse centrale fictive'),transitAccount=await accountFor('573','Transit Magasin fictif');
  for(const [treasury,accountId] of [[source,sourceAccount],[destination,centralAccount]])await execute("INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,created_by) VALUES(?,?,?,MAKEDATE(YEAR(CURRENT_DATE),1),?)",[treasury,accountId,agency,actor.userId]);
  await execute("INSERT INTO accounting_operational_transit_mappings(agency_id,domain,accounting_account_id,effective_from,created_by) VALUES(?,'PARTS',?,MAKEDATE(YEAR(CURRENT_DATE),1),?)",[agency,transitAccount,actor.userId]);
  const schemeEvents=['OPERATIONAL_TRANSFER_DEPARTED','OPERATIONAL_TRANSFER_RECEIVED','OPERATIONAL_RECOVERY_OUT','OPERATIONAL_RECOVERY_IN'];
  for(const eventType of schemeEvents){
    const scheme=await insert("INSERT INTO accounting_schemes(domain_code,condition_domain,event_type,name,journal_id,agency_id,effective_from,status,created_by) VALUES('TRESORERIE','PARTS',?,?,?,?,MAKEDATE(YEAR(CURRENT_DATE),1),'ACTIVE',?)",[eventType,`Schéma ${eventType} ${suffix}`,journal,agency,actor.userId]);
    const debitTransit=eventType==='OPERATIONAL_TRANSFER_DEPARTED'||eventType==='OPERATIONAL_RECOVERY_OUT';
    await execute("INSERT INTO accounting_scheme_lines(scheme_id,line_order,side,amount_component,account_source,account_id,label) VALUES(?,1,'DEBIT','AMOUNT',?,NULL,'Débit'),(?,2,'CREDIT','AMOUNT',?,NULL,'Crédit')",[scheme,debitTransit?'OPERATIONAL_TRANSIT':'TREASURY',scheme,debitTransit?'TREASURY':'OPERATIONAL_TRANSIT']);
  }
  await execute('UPDATE accounting_automation_control SET enabled=TRUE,started_at=(SELECT created_at FROM invoices WHERE id=?) WHERE id=1',[invoice]);
  await discover();
  const transferMovementIds=await query<RowDataPacket[]>("SELECT id FROM treasury_movements WHERE source_type='OPERATIONAL_TRANSFER' AND source_id=? AND event_type IN('DEPARTED','RECEIVED') ORDER BY id",[`PARTS:${transfer.body.id}`]);
  const recoveryMovementIds=await query<RowDataPacket[]>('SELECT id FROM treasury_movements WHERE transfer_id=? ORDER BY id',[recoveries[0].treasury_transfer_id]);
  const movementIds=[...transferMovementIds,...recoveryMovementIds];
  assert.equal(movementIds.length,4);
  const postingEvents=await query<RowDataPacket[]>(`SELECT e.id,e.event_type FROM accounting_integration_events e WHERE e.agency_id=? AND e.event_type IN('OPERATIONAL_TRANSFER_DEPARTED','OPERATIONAL_TRANSFER_RECEIVED','OPERATIONAL_RECOVERY_OUT','OPERATIONAL_RECOVERY_IN') AND e.source_id IN(${movementIds.map(()=>'?').join(',')}) ORDER BY e.id`,[agency,...movementIds.map(row=>String(row.id))]);
  assert.equal(postingEvents.length,4);
  assert.deepEqual(new Set(postingEvents.map(row=>row.event_type)),new Set(schemeEvents));
  const entryIds:string[]=[];
  for(const event of postingEvents){const posted=await processEvent(String(event.id),actor.userId);assert.equal(posted.status,'POSTED',JSON.stringify(posted));entryIds.push(String(posted.entryId));assert.equal((await processEvent(String(event.id),actor.userId)).duplicate,true)}
  const netLines=await query<RowDataPacket[]>(`SELECT account_id,ROUND(SUM(debit-credit),2) balance FROM accounting_entry_lines WHERE entry_id IN(${entryIds.map(()=>'?').join(',')}) GROUP BY account_id ORDER BY account_id`,entryIds);
  assert.deepEqual(netLines.map(row=>[String(row.account_id),Number(row.balance)]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))),[[sourceAccount,0],[centralAccount,0],[transitAccount,0]].sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));

  const vehicle=await insert("INSERT INTO vehicles(agency_id,stock_number,identity_brand,identity_model,is_commercial_stock) VALUES(?,?,?, ?,FALSE)",
    [agency,`TSA${suffix}`,'Véhicule','Fictif']);
  const order=await insert("INSERT INTO repair_orders(order_number,customer_id,vehicle_id,agency_id,status,created_by) VALUES(?,?,?,?,'invoiced',?)",
    [`TOR${suffix}`,customer,vehicle,agency,actor.userId]);
  const workshopInvoice=await insert("INSERT INTO invoices(invoice_number,customer_id,agency_id,repair_order_id,invoice_type,status,issue_date,total,amount_paid,balance_due) VALUES(?,?,?,?,'workshop','issued',CURRENT_DATE,60,0,60)",
    [`TSF${suffix}`,customer,agency,order]);
  await archiveInvoice(workshopInvoice,actor.userId);
  const workshopPayment=await auth(api.post(`/api/sav/invoices/${workshopInvoice}/payments`))
    .send({paymentMethodId:method,treasuryAccountId:savCash,amount:60,idempotencyKey:randomUUID()});
  assert.equal(workshopPayment.status,201,workshopPayment.text);
  const sav=await auth(api.get('/api/sav/transit'));
  assert.equal(sav.status,200,sav.text);
  assert.equal(Number(sav.body.balances[0].total),60);
  const parts=await auth(api.get('/api/parts/transit'));
  assert.equal(parts.status,200,parts.text);
  assert.equal(Number(parts.body.balances[0].total),240);
  assert.equal(Number(parts.body.balances[0].refunds),190);
  const [workshopReceipt]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM parts_transit_receipts WHERE payment_id=?',[workshopPayment.body.id]);
  assert.equal(Number(workshopReceipt.total),0);
  // Représente un encaissement conservé après l'introduction du transit Magasin.
  const historicalInvoice=await insert(`INSERT INTO invoices
    (invoice_number,customer_id,agency_id,invoice_type,status,issue_date,total,amount_paid,balance_due)
    VALUES(?,?,?,'parts','paid',CURRENT_DATE,25,25,0)`,[`THF${suffix}`,customer,agency]);
  await insert(`INSERT INTO part_sales
    (sale_number,customer_id,agency_id,invoice_id,currency_code,total,idempotency_key,created_by)
    VALUES(?,?,?,?,'XAF',25,?,?)`,[`THV${suffix}`,customer,agency,historicalInvoice,randomUUID(),actor.userId]);
  const historicalPayment=await insert(`INSERT INTO payments
    (payment_number,invoice_id,customer_id,payment_method_id,treasury_account_id,received_by,amount,payment_date,status,idempotency_key)
    VALUES(?,?,?,?,?,?,25,CURRENT_DATE,'confirmed',?)`,
    [`THP${suffix}`,historicalInvoice,customer,method,destination,actor.userId,randomUUID()]);
  const historicalMovement=await transaction(c=>postMovement(c,{
    accountId:destination,direction:'IN',amount:25,currencyCode:'XAF',valueDate:new Date().toISOString().slice(0,10),
    description:'Encaissement Magasin antérieur au transit',paymentMethodId:method,
    sourceType:'PAYMENT',sourceId:historicalPayment,eventType:'CONFIRMED',createdBy:actor.userId,
  }));
  const legacyBalance=await auth(api.get('/api/parts/transit'));
  assert.equal(legacyBalance.status,200,legacyBalance.text);
  assert.equal(Number(legacyBalance.body.balances[0].total),240);
  assert.equal(Number(legacyBalance.body.balances[0].refunds),190);
  const historicalKey=randomUUID();
  const cancelHistorical=()=>auth(api.post(`/api/payments/${historicalPayment}/cancel`))
    .send({reason:'Annulation de contrôle sur le compte historique',idempotencyKey:historicalKey});
  const historicalCancellation=await cancelHistorical();
  assert.equal(historicalCancellation.status,201,historicalCancellation.text);
  assert.equal((await cancelHistorical()).status,200);
  const reversals=await query<RowDataPacket[]>(
    'SELECT account_id,direction,amount FROM treasury_movements WHERE reversal_of_id=?',[historicalMovement]);
  assert.deepEqual(reversals.map(row=>[String(row.account_id),row.direction,Number(row.amount)]),[[destination,'OUT',25]]);
  const [historicalLinks]=await query<RowDataPacket[]>(`SELECT
    (SELECT COUNT(*) FROM parts_transit_receipts WHERE payment_id=?) receipts,
    (SELECT COUNT(*) FROM parts_transit_recoveries WHERE payment_id=?) recoveries`,[historicalPayment,historicalPayment]);
  assert.equal(Number(historicalLinks.receipts),0);
  assert.equal(Number(historicalLinks.recoveries),0);
  for(const [code,name,accountType,kind] of [
    ['BANK_TRANSFER','Virement bancaire','BANK','ACCOUNTING_RECONCILIATION'],
    ['CARD','Carte bancaire','BANK','ACCOUNTING_RECONCILIATION'],
    ['MOBILE_MONEY','Mobile Money','OTHER','ACCOUNTING_RECONCILIATION'],
    ['CHECK','Chèque','BANK','PHYSICAL_TRANSFER'],
  ]){
    const methodId=await insert('INSERT INTO payment_methods(code,name,requires_reference) VALUES(?,?,TRUE)',[`${code}_${suffix}`,`${name} ${suffix}`]);
    const accountId=await insert(`INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by)
      VALUES(?,?,'AGENCY',?,?,?,'XAF',?)`,[concession,agency,code,name,accountType,actor.userId]);
    const serviceAccount=await insert(`INSERT INTO treasury_accounts(concession_id,agency_id,attachment_type,code,name,account_type,currency_code,created_by)
      VALUES(?,?,'AGENCY',?,?,?,'XAF',?)`,[concession,agency,`SERVICE-${code}`,`Compte Magasin ${name}`,accountType,actor.userId]);
    await execute(`INSERT INTO treasury_account_mappings(concession_id,agency_id,payment_method_id,treasury_account_id,created_by,updated_by)
      VALUES(?,?,?,?,?,?)`,[concession,agency,methodId,accountId,actor.userId,actor.userId]);
    await transaction(c=>saveOperationalRoute(c,{agencyId:agency,domain:'PARTS',methodId,accountId:serviceAccount,custody:'SERVICE',fundKind:code==='CHECK'?'CHEQUE':code==='BANK_TRANSFER'?'BANK':'ELECTRONIC',actorId:actor.userId}));
    const invoiceId=await insert(`INSERT INTO invoices(invoice_number,customer_id,agency_id,invoice_type,status,issue_date,total,balance_due)
      VALUES(?,?,?,'parts','issued',CURRENT_DATE,75,75)`,[`F-${code}-${suffix}`,customer,agency]);
    await insert('INSERT INTO part_sales(sale_number,customer_id,agency_id,invoice_id,currency_code,total,idempotency_key,created_by) VALUES(?,?,?,?,?,?,?,?)',
      [`V-${code}-${suffix}`,customer,agency,invoiceId,'XAF',75,randomUUID(),actor.userId]);
    await archiveInvoice(invoiceId,actor.userId);
    const readBalances=async()=>{
      const response=await auth(api.get('/api/parts/transit'));
      assert.equal(response.status,200,response.text);
      return new Map<string,number>(response.body.balances.map((row:{paymentMethodId:string;total:string})=>
        [String(row.paymentMethodId),Number(row.total)]));
    };
    const before=await readBalances();
    assert.equal(before.get(methodId),0,name);
    const mixed=code==='BANK_TRANSFER';
    if(mixed){
      // Paiements antérieurs à la confirmation, représentés sans mouvement de trésorerie.
      for(const status of ['pending','rejected']){
        await insert(`INSERT INTO payments(payment_number,invoice_id,customer_id,payment_method_id,received_by,
          amount,payment_date,status,idempotency_key) VALUES(?,?,?,?,?,10,CURRENT_DATE,?,?)`,
          [`TECH-${status}-${suffix}`,invoiceId,customer,methodId,actor.userId,status,randomUUID()]);
      }
      assert.deepEqual(await readBalances(),before);
      const advance=await auth(api.post(`/api/parts/invoices/${invoiceId}/payments`)).send({
        paymentMethodId:method,treasuryAccountId:source,amount:25,idempotencyKey:randomUUID(),
      });
      assert.equal(advance.status,201,advance.text);
      assert.equal(advance.body.balanceDue,50);
      const afterAdvance=await readBalances();
      assert.equal(afterAdvance.get(method),Number(before.get(method))+25);
      assert.equal(afterAdvance.get(methodId),0);
    }
    const amount=mixed?50:75;
    const payment=await auth(api.post(`/api/parts/invoices/${invoiceId}/payments`)).send({
      paymentMethodId:methodId,treasuryAccountId:serviceAccount,amount,reference:`RECETTE-${code}`,idempotencyKey:randomUUID(),
    });
    assert.equal(payment.status,201,`${name}: ${payment.text}`);
    assert.equal(payment.body.balanceDue,0);
    assert.equal((await readBalances()).get(methodId),amount);
    const send=(destinationAccountId:string)=>auth(api.post('/api/parts/transit'))
      .send({paymentMethodId:methodId,destinationAccountId,amount,idempotencyKey:randomUUID()});
    assert.equal((await send(destination)).status,409,name);
    const moved=await send(accountId);
    assert.equal(moved.status,201,moved.text);
    const [transferRow]=await query<RowDataPacket[]>('SELECT operation_kind FROM parts_transit_transfers WHERE id=?',[moved.body.id]);
    assert.equal(transferRow.operation_kind,kind,name);
    const [pendingMovement]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM treasury_movements WHERE account_id=?',[accountId]);
    assert.equal(Number(pendingMovement.total),0,name);
    const confirmation=await auth(api.post(`/api/parts/transit/${moved.body.id}/confirm`));
    assert.equal(confirmation.status,200,confirmation.text);
    const legs=await query<RowDataPacket[]>("SELECT account_id,direction,amount FROM treasury_movements WHERE source_type='OPERATIONAL_TRANSFER' AND source_id=? ORDER BY id",[`PARTS:${moved.body.id}`]);
    assert.deepEqual(legs.map(row=>[String(row.account_id),row.direction,Number(row.amount)]),[[serviceAccount,'OUT',amount],[accountId,'IN',amount]],name);
  }

  if(observed.size){
    const event=(frames:string[])=>frames.some(frame=>frame.includes('"parts:transit-changed"'));
    for(let attempt=0;attempt<10&&!event(observed.get('Magasin')!);attempt++)
      await new Promise(resolve=>setTimeout(resolve,100));
    assert.ok(event(observed.get('Magasin')!),'Signal de transit absent sur la session habilitée');
    assert.equal(event(observed.get('SAV')!),false);
    assert.equal(event(observed.get('Autre agence')!),false);
  }
  const roleOperator=await createMysqlActor({label:'Gestionnaire des rôles de recette',agencyId:agency,
    permissions:['roles.view','roles.update','roles.permissions.manage','service.transit.view'].map(code=>({code,scope:'AGENCY' as const}))});
  const [legacy]=await query<RowDataPacket[]>("SELECT id FROM permissions WHERE code='quotations.create'");
  await execute("INSERT INTO role_permissions(role_id,permission_id,scope) VALUES(?,?,'AGENCY')",[denied.roleId,legacy.id]);
  const catalog=await auth(api.get('/api/permissions'),roleOperator.accessToken);
  assert.equal(catalog.status,200,catalog.text);
  assert.ok(catalog.body.some((row:{code:string})=>row.code==='proformas.create'));
  assert.ok(catalog.body.every((row:{code:string})=>row.code!=='quotations.create'));
  const previousRole=await auth(api.get(`/api/roles/${denied.roleId}/permissions`),roleOperator.accessToken);
  assert.equal(previousRole.status,200,previousRole.text);
  assert.ok(previousRole.body.permissions.every((row:{code:string})=>row.code!=='quotations.create'));
  const saved=await auth(api.patch(`/api/roles/${denied.roleId}`),roleOperator.accessToken)
    .send({permissions:previousRole.body.permissions.map((row:{id:string;scope:string})=>({permissionId:String(row.id),scope:row.scope}))});
  assert.equal(saved.status,200,saved.text);
  const [legacyAfterSave]=await query<RowDataPacket[]>('SELECT scope FROM role_permissions WHERE role_id=? AND permission_id=?',[denied.roleId,legacy.id]);
  assert.equal(legacyAfterSave.scope,'AGENCY');
  const invalid=await auth(api.patch(`/api/roles/${denied.roleId}`),roleOperator.accessToken)
    .send({permissions:[{permissionId:String(legacy.id),scope:'AGENCY'}]});
  assert.equal(invalid.status,400,invalid.text);
  const personal=await createMysqlActor({label:'Agent pro forma',agencyId:agency,
    permissions:['proformas.view','proformas.export','proformas.create','proformas.update','proformas.issue','proformas.cancel'].map(code=>({code,scope:'OWN' as const}))});
  const agencyDocs=await createMysqlActor({label:'Responsable pro forma',agencyId:agency,
    permissions:['proformas.view','proformas.export','proformas.create','proformas.update','proformas.issue','proformas.cancel','vehicles.view'].map(code=>({code,scope:'AGENCY' as const}))});
  const outsideDocs=await createMysqlActor({label:'Pro forma autre agence',agencyId:otherAgency,
    permissions:['proformas.view','proformas.export'].map(code=>({code,scope:'AGENCY' as const}))});
  const ownRef=`PRO-OWN-${suffix}`,otherRef=`PRO-AGENCY-${suffix}`;
  const proforma=(responsible:string,creator:string,ref:string)=>insert(`
    INSERT INTO proformas(customer_id,agency_id,responsible_user_id,created_by,proforma_number,valid_until,subtotal,total)
    VALUES(?,?,?,?,?,DATE_ADD(CURRENT_DATE,INTERVAL 30 DAY),200,200)`,[customer,agency,responsible,creator,ref]);
  const owned=await proforma(personal.userId,agencyDocs.userId,ownRef);
  const another=await proforma(agencyDocs.userId,personal.userId,otherRef);
  for(const documentId of [owned,another])await execute(
    'INSERT INTO proforma_items(proforma_id,vehicle_id,description,unit_price,line_total) VALUES(?,?,?,?,?)',
    [documentId,vehicle,'Véhicule de recette',200,200],
  );
  const listProformas=(token:string)=>auth(api.get('/api/proformas'),token).query({status:'all',search:suffix,page:1,pageSize:10});
  const ownList=await listProformas(personal.accessToken),agencyList=await listProformas(agencyDocs.accessToken);
  assert.equal(ownList.status,200,ownList.text);
  assert.equal(ownList.body.total,1);
  assert.deepEqual(ownList.body.items.map((row:{id:string})=>row.id),[owned]);
  assert.equal(agencyList.status,200,agencyList.text);
  assert.equal(agencyList.body.total,2);
  assert.equal((await listProformas(outsideDocs.accessToken)).body.total,0);
  assert.equal((await listProformas(denied.accessToken)).status,403);
  for(const route of ['', '/pdf', '/history']){
    assert.equal((await auth(api.get(`/api/proformas/${another}${route}`),personal.accessToken)).status,404);
    assert.equal((await auth(api.get(`/api/proformas/${owned}${route}`),outsideDocs.accessToken)).status,404);
    assert.equal((await auth(api.get(`/api/proformas/${owned}${route}`),personal.accessToken)).status,200);
  }
  const commercialVehicle=await insert(`INSERT INTO vehicles(agency_id,stock_number,identity_brand,identity_model,is_commercial_stock)
    VALUES(?,?,?,?,TRUE)`,[agency,`CV-${suffix}`,'Marque fictive','Modèle commercial']);
  const draftPayload={customerId:customer,validUntil:'2099-01-01',clientRequestId:randomUUID(),
    items:[{vehicleId:commercialVehicle,quantity:1,unitPrice:200}]};
  assert.equal((await auth(api.post('/api/proformas'),denied.accessToken).send(draftPayload)).status,403);
  assert.equal((await auth(api.post('/api/proformas'),personal.accessToken).send(draftPayload)).status,404);
  const created=await auth(api.post('/api/proformas'),agencyDocs.accessToken).send(draftPayload);
  assert.equal(created.status,201,created.text);
  assert.equal((await auth(api.patch(`/api/proformas/${owned}`),denied.accessToken).send({notes:'Contrôle'})).status,403);
  assert.equal((await auth(api.patch(`/api/proformas/${another}`),personal.accessToken).send({notes:'Contrôle'})).status,404);
  assert.equal((await auth(api.patch(`/api/proformas/${owned}`),personal.accessToken).send({notes:'Contrôle autorisé'})).status,200);
  assert.equal((await auth(api.post(`/api/proformas/${another}/issue`),personal.accessToken)).status,404);
  assert.equal((await auth(api.post(`/api/proformas/${another}/cancel`),personal.accessToken).send({reason:'Contrôle'})).status,404);
  const cancelledDraft=await auth(api.post(`/api/proformas/${created.body.id}/cancel`),agencyDocs.accessToken).send({reason:'Contrôle technique'});
  assert.equal(cancelledDraft.status,200,cancelledDraft.text);
  assert.equal(cancelledDraft.body.status,'cancelled');
  const issued=await auth(api.post(`/api/proformas/${owned}/issue`),agencyDocs.accessToken);
  assert.equal(issued.status,200,issued.text);
  const archived=await auth(api.get(`/api/proformas/${owned}/pdf`),personal.accessToken);
  assert.equal(archived.status,200,archived.text);
  assert.match(archived.headers['content-type'],/application\/pdf/);
  assert.equal((await auth(api.get(`/api/proformas/${owned}/pdf`),outsideDocs.accessToken)).status,404);
  const downloaded=await auth(api.get(`/api/proformas/${owned}/pdf`),personal.accessToken).query({download:'true'});
  assert.equal(downloaded.status,200,downloaded.text);
  assert.match(downloaded.headers['content-disposition'],/^attachment/);
  assert.match(archived.headers['content-disposition'],/^inline/);
  assert.deepEqual(downloaded.body,archived.body);
  assert.equal((await auth(api.post(`/api/proformas/${owned}/cancel`),personal.accessToken).send({reason:'Contrôle'})).status,409);
  const [gedArchive]=await query<RowDataPacket[]>('SELECT id,title FROM documents WHERE source_key=?',[`proforma:${owned}:issued:v1`]);
  assert.ok(gedArchive);
  const gedRoles=[
    {label:'GED sans pro forma',site:agency,permissions:[{code:'customers.view',scope:'AGENCY'}],expected:403},
    {label:'GED agence',site:agency,permissions:[{code:'proformas.view',scope:'AGENCY'}],expected:200},
    {label:'GED hors agence',site:otherAgency,permissions:[{code:'proformas.view',scope:'AGENCY'}],expected:403},
    {label:'GED propre non responsable',site:agency,permissions:[{code:'proformas.view',scope:'OWN'}],expected:403},
  ] as const;
  for(const profile of gedRoles){
    const reader=await createMysqlActor({label:profile.label,agencyId:profile.site,permissions:[
      {code:'ged.view',scope:'AGENCY'},...profile.permissions,
    ]});
    const downloaded=await auth(api.get(`/api/documents/${gedArchive.id}/download`),reader.accessToken);
    assert.equal(downloaded.status,profile.expected,downloaded.text);
    const list=await auth(api.get('/api/documents'),reader.accessToken).query({search:gedArchive.title});
    assert.equal(list.status,200,list.text);
    assert.equal(list.body.items.some((row:{id:string})=>row.id===String(gedArchive.id)),profile.expected===200);
  }
  await execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code='ged.view'",[personal.roleId]);
  const ownGed=await auth(api.get(`/api/documents/${gedArchive.id}/download`),personal.accessToken);
  assert.equal(ownGed.status,200,ownGed.text);
  assert.deepEqual(ownGed.body,archived.body);

});
