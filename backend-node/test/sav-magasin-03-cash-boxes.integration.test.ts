import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import mysql,{type RowDataPacket} from 'mysql2/promise';
import {createOperationalCashBox,listOperationalCashBoxes,reactivateOperationalCashBox,retireOperationalCashBox,updateOperationalCashBox} from '../src/modules/treasury/operational-cash-boxes.service.js';
import {operationalPaymentDestination} from '../src/modules/treasury/operational-finance.service.js';
import {postMovement} from '../src/modules/treasury/treasury.service.js';

test('caisses SAV et Magasin : pluralité, moyens, soldes, retrait et isolation transactionnelle',{
  skip:process.env.LCA_CASH_BOX_QUALIFICATION!=='1',
},async()=>{
  const c=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT??3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
  await c.beginTransaction();
  try{
    const [[agency]]=await c.execute<RowDataPacket[]>('SELECT a.id,co.currency_code FROM agencies a JOIN concessions co ON co.id=a.concession_id ORDER BY a.id LIMIT 1');
    const [[actor]]=await c.execute<RowDataPacket[]>('SELECT id FROM users ORDER BY id LIMIT 1');
    const [methods]=await c.execute<RowDataPacket[]>('SELECT id FROM payment_methods WHERE is_active=TRUE ORDER BY id LIMIT 2');
    assert.ok(agency&&actor&&methods.length===2,'jeu fictif avec agence, utilisateur et deux moyens requis');
    const agencyId=String(agency.id),actorId=String(actor.id),methodIds=methods.map(row=>String(row.id));
    const created=[];
    for(const domain of ['SAV','PARTS'] as const)for(let index=0;index<2;index++)created.push({domain,...await createOperationalCashBox(c,{agencyId,domain,name:`Qualification ${domain} ${index} ${randomUUID().slice(0,6)}`,description:'Caisse fictive',methodIds,isActive:true,actorId})});
    assert.equal(new Set(created.map(box=>box.treasuryAccountId)).size,4);
    for(const domain of ['SAV','PARTS'] as const){
      const listed=await listOperationalCashBoxes(c,agencyId,domain);
      for(const box of created.filter(item=>item.domain===domain))assert.equal(listed.find(item=>item.id===box.id)?.methods.length,2);
    }
    const first=created[0]!;
    const [otherAgencies]=await c.execute<RowDataPacket[]>('SELECT id FROM agencies WHERE id<>? ORDER BY id LIMIT 1',[agencyId]);
    if(otherAgencies[0])await assert.rejects(()=>retireOperationalCashBox(c,{agencyId:String(otherAgencies[0]!.id),domain:'SAV',boxId:first.id,actorId,action:'deactivate'}),/introuvable/);
    await assert.rejects(()=>retireOperationalCashBox(c,{agencyId,domain:'PARTS',boxId:first.id,actorId,action:'deactivate'}),/introuvable/);
    const destination=await operationalPaymentDestination(c,{agencyId,domain:'SAV',methodId:methodIds[0]!,currencyCode:String(agency.currency_code),accountId:first.treasuryAccountId});
    assert.equal(String(destination.treasury_account_id),first.treasuryAccountId);
    assert.equal(destination.custody,'SERVICE');
    const movement=(accountId:string,direction:'IN'|'OUT',amount:number)=>postMovement(c,{accountId,direction,amount,currencyCode:String(agency.currency_code),valueDate:new Date().toISOString().slice(0,10),description:'Mouvement fictif de qualification',paymentMethodId:methodIds[0]!,reference:randomUUID(),sourceType:'QUALIFICATION_CASH_BOX',sourceId:randomUUID(),eventType:direction,createdBy:actorId,operationalTransit:true});
    await movement(first.treasuryAccountId,'IN',100);
    await assert.rejects(()=>retireOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id,actorId,action:'deactivate'}),/solde.*nul/);
    await assert.rejects(()=>updateOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id,name:'Caisse modifiée',description:'',methodIds:[methodIds[1]!]}),/Soldez ce moyen/);
    await movement(first.treasuryAccountId,'OUT',100);
    await assert.rejects(()=>retireOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id,actorId,action:'delete'}),/Désactivez/);
    await retireOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id,actorId,action:'deactivate'});
    const [beforeReactivation]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM treasury_movements WHERE account_id=?',[first.treasuryAccountId]);
    await reactivateOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id});
    const reactivated=(await listOperationalCashBoxes(c,agencyId,'SAV')).find(box=>box.id===first.id);
    assert.equal(reactivated?.isActive,true);
    assert.equal(reactivated?.methods.length,2);
    await assert.rejects(()=>reactivateOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id}),/déjà active/);
    const [afterReactivation]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM treasury_movements WHERE account_id=?',[first.treasuryAccountId]);
    assert.equal(Number(afterReactivation[0]?.total),Number(beforeReactivation[0]?.total),'la réactivation ne crée aucun mouvement');
    await retireOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id,actorId,action:'deactivate'});
    await retireOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id,actorId,action:'delete'});
    await assert.rejects(()=>reactivateOperationalCashBox(c,{agencyId,domain:'SAV',boxId:first.id}),/introuvable/);
    const deleted=(await listOperationalCashBoxes(c,agencyId,'SAV')).find(box=>box.id===first.id);
    assert.equal(deleted?.isDeleted,true);
    assert.equal(deleted?.balance,0);
    const [history]=await c.execute<RowDataPacket[]>('SELECT COUNT(*) total FROM treasury_movements WHERE account_id=?',[first.treasuryAccountId]);
    assert.equal(Number(history[0]?.total),2,'la suppression logique conserve les mouvements');
    const second=created[1]!;
    await movement(second.treasuryAccountId,'IN',1);
    const departed=await movement(second.treasuryAccountId,'OUT',1);
    await c.execute(`INSERT INTO operational_transfer_postings(domain,transfer_id,agency_id,payment_method_id,source_account_id,destination_account_id,departure_movement_id,amount,currency_code)
      VALUES('SAV',?,?,?,?,?,?,1,?)`,[Number(String(Date.now()).slice(-11)),agencyId,methodIds[0],second.treasuryAccountId,first.treasuryAccountId,departed,agency.currency_code]);
    await assert.rejects(()=>retireOperationalCashBox(c,{agencyId,domain:'SAV',boxId:second.id,actorId,action:'deactivate'}),/transfert non clôturé/);
  }finally{await c.rollback();await c.end()}
});
