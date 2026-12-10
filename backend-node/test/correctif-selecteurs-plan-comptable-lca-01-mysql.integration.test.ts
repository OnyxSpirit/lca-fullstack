import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import {pool,query} from '../src/config/database.js';
import {accounts,accountById,createAccount,updateAccount} from '../src/modules/accounting/accounting.service.js';
import {saveScheme,toggleScheme} from '../src/modules/accounting/accounting-integration.service.js';
import {save as saveEntry} from '../src/modules/accounting/accounting-entry.service.js';

test('sélecteurs et imputabilité : qualification MySQL 8.4 sur copie isolée', {skip:process.env.RUN_ACCOUNTING_SELECTOR_MYSQL!=='1'}, async t=>{
  const stamp=Date.now().toString().slice(-12),label=`Sélecteur fictif ${stamp}`;
  try{
    const [root]=await query<RowDataPacket[]>("SELECT id,reference_version_id FROM accounting_accounts WHERE number='4' AND is_reference=TRUE LIMIT 1");
    const [user]=await query<RowDataPacket[]>('SELECT id FROM users ORDER BY id LIMIT 1');
    const [concession]=await query<RowDataPacket[]>('SELECT id FROM concessions ORDER BY id LIMIT 1');
    const [journal]=await query<RowDataPacket[]>("SELECT id FROM accounting_journals WHERE is_active=TRUE ORDER BY id LIMIT 1");
    const [period]=await query<RowDataPacket[]>("SELECT id,start_date FROM accounting_periods WHERE status='OPEN' ORDER BY id LIMIT 1");
    assert.ok(root&&user&&concession&&journal&&period,'La copie doit inclure les prérequis comptables');
    const [agencyResult]=await pool.execute<any>('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession.id,`Agence fictive ${stamp}`,`Q${stamp}`]);
    const agencyId=String(agencyResult.insertId),userId=String(user.id);
    const request=(params:Record<string,string>={})=>({query:params,user:{sub:userId},agencyRbac:{activeAgencyId:agencyId,isSuperAdmin:false},rbac:{permissions:new Map([['accounting.entry.create','AGENCY']])},ip:'127.0.0.1',get:()=>undefined}) as unknown as Request;
    const number=(index:number)=>`4${stamp}${String(index).padStart(4,'0')}`;
    const insert=async(start:number,count:number)=>{
      for(let offset=0;offset<count;offset+=100){
        const size=Math.min(100,count-offset),rows=Array.from({length:size},(_,i)=>start+offset+i);
        await pool.execute(`INSERT INTO accounting_accounts(reference_version_id,parent_id,number,label,account_class,account_type,is_postable,is_active,created_by) VALUES ${rows.map(()=>'(?,?,?,?,4,\'BALANCE_SHEET\',TRUE,TRUE,?)').join(',')}`,
          rows.flatMap(i=>[root.reference_version_id,root.id,number(i),`${label} numéro ${i}`,userId]));
      }
    };
    await insert(0,148);
    await t.test('T-SEL-01 à 04 : 148 options et recherche serveur par code ou intitulé',async()=>{
      const first=await accounts(request({page:'1',pageSize:'100',search:label,status:'active'}));
      const second=await accounts(request({page:'2',pageSize:'100',search:label,status:'active'}));
      assert.equal(first.total,148);assert.equal(first.items.length,100);assert.equal(second.items.length,48);
      const byCode=await accounts(request({page:'1',pageSize:'100',search:number(147),status:'active'}));
      const byLabel=await accounts(request({page:'1',pageSize:'100',search:`${label} numéro 147`,status:'active'}));
      assert.ok(byCode.items.some(item=>item.number===number(147)));
      assert.ok(byLabel.items.some(item=>item.number===number(147)));
    });
    await insert(148,900);
    const [late]=await query<RowDataPacket[]>('SELECT id FROM accounting_accounts WHERE number=?',[number(1047)]);
    const [early]=await query<RowDataPacket[]>('SELECT id FROM accounting_accounts WHERE number=?',[number(0)]);
    assert.ok(late&&early);
    await t.test('T-SEL-05, 08 et 10 : 1 048 options, pages successives et récupération hors page',async()=>{
      const last=await accounts(request({page:'11',pageSize:'100',search:label,status:'active'}));
      assert.equal(last.total,1048);assert.equal(last.items.length,48);assert.ok(last.items.some(item=>item.id===String(late.id)));
      assert.equal((await accountById(String(late.id)))?.number,number(1047));
      const table=await accounts(request({page:'1',pageSize:'20'}));
      assert.equal(table.pageSize,20);
    });
    const group=await createAccount(request(),{parentId:String(late.id),number:`${number(1047)}1`,label:`Regroupement ${stamp}`,isPostable:false});
    await t.test('T-SEL-06 et T-IMP-01, 03, 06 : création sous un parent éloigné et regroupement persistant',async()=>{
      assert.equal((await accountById(group.id))?.isPostable,0);
      const child=await createAccount(request(),{parentId:group.id,number:`${number(1047)}11`,label:`Sous-compte ${stamp}`,isPostable:true});
      assert.equal((await accountById(child.id))?.isPostable,1);
    });
    await t.test('T-IMP-02, 04 et 09 : compte imputable, modification autorisée et classe protégée',async()=>{
      const created=await createAccount(request(),{parentId:String(early.id),number:`${number(0)}1`,label:`Compte libre ${stamp}`,isPostable:true});
      assert.equal((await accountById(created.id))?.isPostable,1);
      await updateAccount(request(),created.id,{isPostable:false});
      assert.equal((await accountById(created.id))?.isPostable,0);
      await assert.rejects(()=>updateAccount(request(),String(root.id),{isPostable:true}),/protégé/);
    });
    await t.test('T-SEL-07 et T-IMP-05, 07 : schéma sur compte imputable, refus du regroupement et dépendance',async()=>{
      const body={code:`QSEL_${randomUUID().slice(0,8)}`.toUpperCase(),domainCode:'VENTES',eventType:'INVOICE_ISSUED',name:`Schéma fictif ${stamp}`,journalId:String(journal.id),effectiveFrom:'2099-01-01',lines:[
        {side:'DEBIT',amountComponent:'TOTAL',accountSource:'FIXED',accountId:String(late.id),label:'Débit fictif'},
        {side:'CREDIT',amountComponent:'TOTAL',accountSource:'FIXED',accountId:String(early.id),label:'Crédit fictif'},
      ]};
      await assert.rejects(()=>saveScheme(request(),{...body,lines:[{...body.lines[0],accountId:group.id},body.lines[1]]}),/actif et imputable/);
      const saved=await saveScheme(request(),body);assert.ok(saved.id);
      await toggleScheme(request(),saved.id,true,'2099-01-01');
      await assert.rejects(()=>updateAccount(request(),String(late.id),{isPostable:false}),/schéma comptable actif/);
    });
    await t.test('T-IMP-05 : liaison comptable active protégée',async()=>{
      const [cashRoot]=await query<RowDataPacket[]>("SELECT id FROM accounting_accounts WHERE number='5' AND is_reference=TRUE LIMIT 1");
      assert.ok(cashRoot);
      const mapped=await createAccount(request(),{parentId:String(cashRoot.id),number:`5${stamp}0000`,label:`Compte de trésorerie fictif ${stamp}`,isPostable:true});
      const [treasury]=await pool.execute<any>("INSERT INTO treasury_accounts(concession_id,agency_id,code,name,account_type,currency_code,created_by) VALUES(?,?,?,?,'CASH','XAF',?)",[concession.id,agencyId,`MAP${stamp}`,`Caisse fictive ${stamp}`,userId]);
      await pool.execute('INSERT INTO accounting_treasury_mappings(treasury_account_id,accounting_account_id,agency_id,effective_from,created_by) VALUES(?,?,?,?,?)',[treasury.insertId,mapped.id,agencyId,'2026-01-01',userId]);
      const [linked]=await query<RowDataPacket[]>("SELECT a.id FROM accounting_accounts a JOIN accounting_treasury_mappings m ON m.accounting_account_id=a.id WHERE a.id=? AND m.is_active=TRUE AND a.is_reference=FALSE AND NOT EXISTS(SELECT 1 FROM accounting_entry_lines l WHERE l.account_id=a.id) AND NOT EXISTS(SELECT 1 FROM accounting_scheme_lines l JOIN accounting_schemes s ON s.id=l.scheme_id WHERE l.account_id=a.id AND s.status='ACTIVE') LIMIT 1",[mapped.id]);
      assert.ok(linked,'Une liaison fictive active est requise dans la copie isolée');
      await assert.rejects(()=>updateAccount(request(),String(linked.id),{isPostable:false}),/liaison comptable active/);
    });
    await t.test('T-IMP-05 : réactivation d’un schéma refusée si un compte est devenu non imputable',async()=>{
      const [candidate]=await query<RowDataPacket[]>('SELECT id FROM accounting_accounts WHERE number=?',[number(500)]);
      const [counterpart]=await query<RowDataPacket[]>('SELECT id FROM accounting_accounts WHERE number=?',[number(501)]);
      assert.ok(candidate&&counterpart);
      const scheme=await saveScheme(request(),{code:`QACT_${randomUUID().slice(0,8)}`.toUpperCase(),domainCode:'VENTES',eventType:'PAYMENT_CONFIRMED',name:`Réactivation fictive ${stamp}`,journalId:String(journal.id),effectiveFrom:'2099-01-01',lines:[
        {side:'DEBIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(candidate.id),label:'Débit fictif'},
        {side:'CREDIT',amountComponent:'AMOUNT',accountSource:'FIXED',accountId:String(counterpart.id),label:'Crédit fictif'},
      ]});
      await toggleScheme(request(),scheme.id,false);
      await updateAccount(request(),String(candidate.id),{isPostable:false});
      await assert.rejects(()=>toggleScheme(request(),scheme.id,true,'2099-01-01'),/actif et imputable/);
      await updateAccount(request(),String(candidate.id),{isPostable:true});
      assert.equal((await toggleScheme(request(),scheme.id,true,'2099-01-01')).changed,true);
    });
    await t.test('T-SEL-09 et T-IMP-07, 08 : exclusion et refus du non-imputable, brouillon admissible',async()=>{
      const eligible=await accounts(request({page:'1',pageSize:'100',search:`Regroupement ${stamp}`,status:'active',postable:'true'}));
      assert.equal(eligible.total,0);
      const base={journalId:String(journal.id),periodId:String(period.id),agencyId,accountingDate:String(period.start_date).slice(0,10),label:'Brouillon fictif',reference:`Q-${stamp}`,lines:[
        {accountId:group.id,label:'Débit',debit:'100',credit:'0'},
        {accountId:String(early.id),label:'Crédit',debit:'0',credit:'100'},
      ]};
      await assert.rejects(()=>saveEntry(request(),null,base),/actifs et imputables/);
      const saved=await saveEntry(request(),null,{...base,lines:[{...base.lines[0],accountId:String(late.id)},base.lines[1]]});
      assert.ok(saved.id);
      await assert.rejects(()=>updateAccount(request(),String(early.id),{isPostable:false}),/écritures comptables/);
    });
    await t.test('T-IMP-10 : consultation historique et conservation des lignes comptables',async()=>{
      const [count]=await query<RowDataPacket[]>('SELECT COUNT(*) total FROM accounting_entry_lines');
      assert.ok(Number(count.total)>0);
      assert.equal((await accountById(String(early.id)))?.isPostable,1);
      await updateAccount(request(),group.id,{isActive:false});
      assert.equal((await accountById(group.id))?.isActive,0);
      assert.equal((await accounts(request({search:`Regroupement ${stamp}`,status:'active'}))).total,0);
      const [audit]=await query<RowDataPacket[]>("SELECT COUNT(*) total FROM audit_logs WHERE module='accounting' AND entity_type='accounting_account' AND entity_id=?",[group.id]);
      assert.ok(Number(audit.total)>=2);
    });
  }finally{await pool.end()}
});
