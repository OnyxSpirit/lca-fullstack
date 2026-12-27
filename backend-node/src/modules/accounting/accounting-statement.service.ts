import type{Request}from'express';
import type{PoolConnection,RowDataPacket}from'mysql2/promise';
import{query,transactionWithDeadlockRetry}from'../../config/database.js';
import{HttpError}from'../../shared/http-error.js';
import{assertCommonAccountingPermission}from'./accounting-common-authorization.js';
import{calculateSyscohadaCashFlow,validateCashFormulaLines,type CashFormulaLine}from'./accounting-syscohada-cash-flow.js';
import{syscohadaNormalNoteCatalog,validateNoteTableColumns,validateNoteTableRows,validateSyscohadaNoteTable,validateSyscohadaRequiredTotals,validateSyscohadaNoteSubtable,validateSyscohadaCapitalNote,validateSyscohadaFinancialProfitability,type NoteTableColumn,type NoteTableRow,type NoteSubtable}from'./accounting-note-tables.js';

const id=(raw:unknown)=>{const value=String(raw??'');if(!/^[1-9]\d*$/.test(value))throw new HttpError(400,'Identifiant invalide');return value};
const signed=(value:unknown)=>Number(value??0);
type StatementLine={code:string;label:string;order:number;amount:number;accounts:string[];side?:'ASSET'|'LIABILITY';gross?:number;amortization?:number;impairment?:number;net?:number;noteReference?:string|null;cashFlowCategory?:string|null};
const incomeLeaves=new Set('TA TB TC TD TE TF TG TH TI TJ TK TL TM TN TO RA RB RC RD RE RF RG RH RI RJ RK RL RM RN RO RP RQ RS'.split(' '));
// Ordre du modèle du compte de résultat du système normal (SYSCOHADA révisé).
const incomeOrder='TA RA RB XA TB TC TD XB TE TF TG TH TI RC RD RE RF RG RH RI RJ XC RK XD TJ RL XE TK TL TM RM RN XF XG TN TO RO RP XH RQ RS XI'.split(' ');
const incomeLabels=new Map<string,string>([
 ['TA','Ventes de marchandises'],['RA','Achats de marchandises'],['RB','Variation de stocks de marchandises'],['TB','Ventes de produits fabriqués'],['TC','Travaux et services vendus'],['TD','Produits accessoires'],['TE','Production stockée ou déstockage'],['TF','Production immobilisée'],['TG','Subventions d’exploitation'],['TH','Autres produits'],['TI','Transferts de charges d’exploitation'],['RC','Achats de matières premières et fournitures liées'],['RD','Variation de stocks de matières premières et fournitures liées'],['RE','Autres achats'],['RF','Variation de stocks d’autres approvisionnements'],['RG','Transports'],['RH','Services extérieurs'],['RI','Impôts et taxes'],['RJ','Autres charges'],['RK','Charges de personnel'],['TJ','Reprises d’amortissements, provisions et dépréciations'],['RL','Dotations aux amortissements, provisions et dépréciations'],['TK','Revenus financiers et assimilés'],['TL','Reprises de provisions et dépréciations financières'],['TM','Transferts de charges financières'],['RM','Frais financiers et charges assimilées'],['RN','Dotations aux provisions et dépréciations financières'],['TN','Produits des cessions d’immobilisations'],['TO','Autres produits hors activités ordinaires'],['RO','Valeurs comptables des cessions d’immobilisations'],['RP','Autres charges hors activités ordinaires'],['RQ','Participation des travailleurs'],['RS','Impôts sur le résultat'],
]);
const incomeNoteReferences=new Map<string,string>([
 ['TA','21'],['RA','22'],['RB','6'],['TB','21'],['TC','21'],['TD','21'],['TE','6'],['TF','21'],['TG','21'],['TH','21'],['TI','12'],['RC','22'],['RD','6'],['RE','22'],['RF','6'],['RG','23'],['RH','24'],['RI','25'],['RJ','26'],['RK','27'],['TJ','28'],['RL','3C et 28'],['TK','29'],['TL','28'],['TM','12'],['RM','29'],['RN','3C et 28'],['TN','3D'],['TO','30'],['RO','3D'],['RP','30'],['RQ','30'],
]);
const balanceAssetOrder='AD AE AF AG AH AI AJ AK AL AM AN AP AQ AR AS AZ BA BB BG BH BI BJ BK BQ BR BS BT BU BZ'.split(' ');
const balanceLiabilityOrder='CA CB CD CE CF CG CH CJ CL CM CP DA DB DC DD DF DH DI DJ DK DM DN DP DQ DR DT DV DZ'.split(' ');
const balanceLabels=new Map<string,string>([
 ['AE','Frais de développement et de prospection'],['AF','Brevets, licences, logiciels et droits similaires'],['AG','Fonds commercial et droit au bail'],['AH','Autres immobilisations incorporelles'],['AJ','Terrains'],['AK','Bâtiments'],['AL','Aménagements, agencements et installations'],['AM','Matériel, mobilier et actifs biologiques'],['AN','Matériel de transport'],['AP','Avances et acomptes versés sur immobilisations'],['AR','Titres de participation'],['AS','Autres immobilisations financières'],['BA','Actif circulant hors activités ordinaires'],['BB','Stocks et en-cours'],['BH','Fournisseurs, avances versées'],['BI','Clients'],['BJ','Autres créances'],['BQ','Titres de placement'],['BR','Valeurs à encaisser'],['BS','Banques, chèques postaux, caisse et assimilés'],['BU','Écart de conversion actif'],
 ['CA','Capital'],['CB','Apporteurs, capital non appelé (-)'],['CD','Primes liées au capital social'],['CE','Écarts de réévaluation'],['CF','Réserves indisponibles'],['CG','Réserves libres'],['CH','Report à nouveau (+ ou -)'],['CJ','Résultat net de l’exercice (bénéfice + ou perte -)'],['CL','Subventions d’investissement'],['CM','Provisions réglementées'],['DA','Emprunts et dettes financières diverses'],['DB','Dettes de location acquisition'],['DC','Provisions pour risques et charges'],['DH','Dettes circulantes hors activités ordinaires'],['DI','Clients, avances reçues'],['DJ','Fournisseurs d’exploitation'],['DK','Dettes fiscales et sociales'],['DM','Autres dettes'],['DN','Provisions pour risques à court terme'],['DQ','Banques, crédits d’escompte'],['DR','Banques, établissements financiers et crédits de trésorerie'],['DV','Écart de conversion passif'],
]);
const balanceNoteReferences=new Map<string,string>([
 ['AD','3'],['AI','3'],['AP','3'],['AQ','4'],['BA','5'],['BB','6'],['BH','17'],['BI','7'],['BJ','8'],['BQ','9'],['BR','10'],['BS','11'],['BU','12'],['CA','13'],['CB','13'],['CD','14'],['CE','3E'],['CF','14'],['CG','14'],['CH','14'],['CL','15A'],['CM','15A'],['DA','16A'],['DB','16A'],['DC','16A'],['DH','5'],['DI','7'],['DJ','17'],['DK','18'],['DM','19'],['DN','19'],['DQ','20'],['DR','20'],['DV','12'],
]);
const normalizedNote=(value:string)=>value.toUpperCase().replace(/^NOTE\s*/,'').replace(/^N[-\s]*/,'').replace(/\bET\b/g,'').replace(/[^A-Z0-9]/g,'');
const balanceGroups:[string,string,'ASSET'|'LIABILITY',string[]][]=[
 ['AD','Immobilisations incorporelles','ASSET',['AE','AF','AG','AH']],
 ['AI','Immobilisations corporelles','ASSET',['AJ','AK','AL','AM','AN']],
 ['AQ','Immobilisations financières','ASSET',['AR','AS']],
 ['AZ','Total actif immobilisé','ASSET',['AD','AI','AP','AQ']],
 ['BG','Créances et emplois assimilés','ASSET',['BH','BI','BJ']],
 ['BK','Total actif circulant','ASSET',['BA','BB','BG']],
 ['BT','Total trésorerie actif','ASSET',['BQ','BR','BS']],
 ['BZ','Total général actif','ASSET',['AZ','BK','BT','BU']],
 ['CP','Total capitaux propres et ressources assimilées','LIABILITY',['CA','CB','CD','CE','CF','CG','CH','CJ','CL','CM']],
 ['DD','Total dettes financières et ressources assimilées','LIABILITY',['DA','DB','DC']],
 ['DF','Total ressources stables','LIABILITY',['CP','DD']],
 ['DP','Total passif circulant','LIABILITY',['DH','DI','DJ','DK','DM','DN']],
 ['DT','Total trésorerie passif','LIABILITY',['DQ','DR']],
 ['DZ','Total général passif','LIABILITY',['DF','DP','DT','DV']],
];
const balanceGroupCodes=new Set(balanceGroups.map(([code])=>code));
const balanceLeafCodes=new Set([...balanceAssetOrder,...balanceLiabilityOrder].filter(code=>!balanceGroupCodes.has(code)));
const incomeSubtotals:[string,string,string[]][]=[
 ['XA','Marge commerciale',['TA','RA','RB']],
 ['XB','Chiffre d’affaires',['TA','TB','TC','TD']],
 ['XC','Valeur ajoutée',['XB','RA','RB','TE','TF','TG','TH','TI','RC','RD','RE','RF','RG','RH','RI','RJ']],
 ['XD','Excédent brut d’exploitation',['XC','RK']],
 ['XE','Résultat d’exploitation',['XD','TJ','RL']],
 ['XF','Résultat financier',['TK','TL','TM','RM','RN']],
 ['XG','Résultat des activités ordinaires',['XE','XF']],
 ['XH','Résultat hors activités ordinaires',['TN','TO','RO','RP']],
 ['XI','Résultat net de l’exercice',['XG','XH','RQ','RS']],
];
type CashAllocation={entryId:string;lineCode:string;amount:number;sourceReference:string;reason:string};
async function mappedAccountLines(c:PoolConnection,yearId:string,type:string,mappings:RowDataPacket[],cashAccountPrefixes?:string[],notesLimited=false,cashAllocations:CashAllocation[]=[]){
 let relevant:{number:unknown;balance:unknown}[];
 let cashSummary:{opening:number|null;movement:number;closing:number|null;unresolvedEntryIds:string[];regularizedEntryIds?:string[]}|undefined;
 let incomeSummary:{netResult:number;postedResult:number|null;reconciled:boolean|null}|undefined;
 if(type==='CASH_FLOW'){
  const[parts]=await c.execute<RowDataPacket[]>(`SELECT e.id entryId,l.id lineId,a.number,a.account_class accountClass,l.debit-l.credit balance,CASE WHEN e.source_type='CARRYFORWARD' OR j.journal_type='OPENING' THEN 1 ELSE 0 END isOpening FROM accounting_entries e JOIN accounting_journals j ON j.id=e.journal_id JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') ORDER BY e.id,l.id`,[yearId]);
  const entries=new Map<string,RowDataPacket[]>();for(const part of parts){const key=String(part.entryId);entries.set(key,[...(entries.get(key)??[]),part])}
  relevant=[];let opening=0,movementTotal=0,hasOpening=false;const unresolvedEntryIds:string[]=[],regularizedEntryIds:string[]=[];const usedAllocations=new Set<string>();
  for(const[entryId,lines]of entries){const isCash=(line:RowDataPacket)=>cashAccountPrefixes?cashAccountPrefixes.some(prefix=>String(line.number).startsWith(prefix)):Number(line.accountClass)===5;
   const cash=lines.filter(isCash),other=lines.filter(line=>!isCash(line)),movement=cash.reduce((sum,line)=>sum+signed(line.balance),0);
   if(Number(lines[0]?.isOpening)===1){opening+=movement;hasOpening=hasOpening||cash.length>0;continue}
   movementTotal+=movement;
   if(!cash.length||Math.abs(movement)<0.005)continue;
   if(cash.length!==1||!other.length||Math.abs(other.reduce((sum,line)=>sum+signed(line.balance),0)+movement)>0.005||other.some(line=>mappings.filter(mapping=>String(line.number).startsWith(String(mapping.account_prefix))&&mapping.balance_side==='NET').length!==1)){
    const allocations=cashAllocations.filter(item=>item.entryId===entryId);
    if(!allocations.length){unresolvedEntryIds.push(entryId);continue}
    if(Math.abs(allocations.reduce((sum,item)=>sum+item.amount,0)-movement)>0.005)throw new HttpError(409,`Écriture ${entryId} : ventilation de trésorerie non concordante`);
    for(const allocation of allocations){const mapping=mappings.find(item=>String(item.line_code)===allocation.lineCode&&item.balance_side==='NET');if(!mapping)throw new HttpError(422,`Écriture ${entryId} : rubrique de flux inconnue`);relevant.push({number:`régularisation:${entryId}:${allocation.lineCode}`,balance:allocation.amount,directCode:allocation.lineCode} as any)}
    usedAllocations.add(entryId);regularizedEntryIds.push(entryId);continue;
   }
   for(const line of other)relevant.push({number:line.number,balance:-signed(line.balance)});
  }
  if(cashAllocations.some(item=>!usedAllocations.has(item.entryId)))throw new HttpError(422,'Une régularisation vise une écriture absente, sans flux ou déjà déterminable');
  if(!unresolvedEntryIds.length&&Math.abs(relevant.reduce((sum,line)=>sum+signed(line.balance),0)-movementTotal)>0.005)throw new HttpError(409,'Les flux classés ne concordent pas avec la variation des comptes de trésorerie');
  if(hasOpening){const selector=cashAccountPrefixes?cashAccountPrefixes.map(()=>"a.number LIKE CONCAT(?, '%')").join(' OR '):'a.account_class=5';
   const[ledger]=await c.execute<RowDataPacket[]>(`SELECT COALESCE(SUM(l.debit-l.credit),0) closingBalance FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') AND (${selector})`,[yearId,...(cashAccountPrefixes??[])]);
   if(Math.abs(signed(ledger[0]?.closingBalance)-(opening+movementTotal))>0.005)throw new HttpError(409,'La trésorerie de clôture ne concorde pas avec les soldes comptables');
  }
  cashSummary={opening:hasOpening?opening:null,movement:movementTotal,closing:hasOpening?opening+movementTotal:null,unresolvedEntryIds,...(cashAllocations.length?{regularizedEntryIds}:{})};
 }else{
  const[accounts]=await c.execute<RowDataPacket[]>(`SELECT a.id,a.number,a.account_type,COALESCE(SUM(l.debit-l.credit),0) balance FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') AND (? <> 'INCOME_STATEMENT' OR COALESCE(e.source_type,'') <> 'YEAR_RESULT') GROUP BY a.id,a.number,a.account_type HAVING balance<>0 ORDER BY a.number`,[yearId,type]);
  relevant=accounts.filter(account=>type==='BALANCE_SHEET'?account.account_type==='BALANCE_SHEET':type==='INCOME_STATEMENT'?account.account_type==='MANAGEMENT':true).map(account=>({number:account.number,balance:account.balance}));
  if(type==='INCOME_STATEMENT'){const netResult=-relevant.reduce((sum,account)=>sum+signed(account.balance),0);
   const[posted]=await c.execute<RowDataPacket[]>(`SELECT COALESCE(SUM(l.credit-l.debit),0) amount,COUNT(DISTINCT e.id) entryCount FROM accounting_entries e JOIN accounting_entry_lines l ON l.entry_id=e.id JOIN accounting_accounts a ON a.id=l.account_id WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') AND e.source_type='YEAR_RESULT' AND a.account_type='BALANCE_SHEET'`,[yearId]);
   const postedResult=Number(posted[0]?.entryCount??0)>0?signed(posted[0]?.amount):null;
   incomeSummary={netResult,postedResult,reconciled:postedResult==null?null:Math.abs(postedResult-netResult)<=0.005};
   if(incomeSummary.reconciled===false)throw new HttpError(409,'Le résultat comptabilisé ne concorde pas avec les comptes de gestion historiques');
  }
 }
 const lines=new Map<string,StatementLine>();
 let matchedAccountCount=0;
 const detailedBalance=type==='BALANCE_SHEET'&&mappings.some(mapping=>mapping.presentation_side!=null);
 const configuredBalance=new Set(mappings.map(mapping=>String(mapping.line_code)));
 const officialBalance=detailedBalance&&configuredBalance.size===balanceLeafCodes.size&&[...configuredBalance].every(code=>balanceLeafCodes.has(code));
 if(officialBalance)for(const mapping of mappings){const code=String(mapping.line_code),expectedSide=balanceAssetOrder.includes(code)?'ASSET':'LIABILITY';if(mapping.presentation_side!==expectedSide||mapping.balance_side!=='NET')throw new HttpError(409,`Rubrique ${code} : côté ou solde incompatible avec le bilan SYSCOHADA`)}
 const configuredIncome=new Set(mappings.map(mapping=>String(mapping.line_code)));
 const officialIncome=type==='INCOME_STATEMENT'&&configuredIncome.size===incomeLeaves.size&&[...configuredIncome].every(code=>incomeLeaves.has(code));
 for(const account of relevant){
  const directCode=(account as typeof account&{directCode?:string}).directCode;
  const matches=directCode?mappings.filter(mapping=>String(mapping.line_code)===directCode).slice(0,1):mappings.filter(mapping=>String(account.number).startsWith(String(mapping.account_prefix)));
  if(notesLimited&&matches.length===0)continue;
  if(matches.length!==1)throw new HttpError(409,`Compte ${account.number} : ${matches.length?'correspondances multiples':'aucune correspondance'} dans l’état`);
  matchedAccountCount++;
  const mapping=matches[0]!,key=String(mapping.line_code),prior=lines.get(key);
  if(type==='CASH_FLOW'&&mapping.balance_side!=='NET')throw new HttpError(409,'Un flux de trésorerie doit conserver son montant net signé');
  if(officialIncome&&mapping.balance_side!=='NET')throw new HttpError(409,'Les postes du résultat SYSCOHADA exigent un solde signé non tronqué');
  const balance=signed(account.balance),amount=officialIncome?-balance:mapping.balance_side==='DEBIT'?Math.max(balance,0):mapping.balance_side==='CREDIT'?Math.max(-balance,0):balance;
  if(detailedBalance){const side=String(mapping.presentation_side),component=String(mapping.asset_component??'');
   if(!['ASSET','LIABILITY'].includes(side)||side==='ASSET'&&!['GROSS','AMORTIZATION','IMPAIRMENT'].includes(component)||side==='LIABILITY'&&component)throw new HttpError(409,`Rubrique ${key} : côté ou composante non paramétré`);
   if(prior&&(prior.label!==String(mapping.line_label)||prior.side!==side||prior.order!==Number(mapping.display_order)||prior.noteReference!==(mapping.note_reference??null)))throw new HttpError(409,`Rubrique ${key} incohérente`);
   const line:StatementLine=prior??{code:key,label:String(mapping.line_label),order:Number(mapping.display_order),amount:0,accounts:[],side:side as 'ASSET'|'LIABILITY',gross:0,amortization:0,impairment:0,net:0,noteReference:mapping.note_reference??null};
   if(side==='LIABILITY')line.amount-=balance;
   else if(component==='GROSS')line.gross!+=balance;
   else if(component==='AMORTIZATION')line.amortization!-=balance;
   else line.impairment!-=balance;
   if(side==='ASSET'){line.net=line.gross!-line.amortization!-line.impairment!;line.amount=line.net}
   line.accounts.push(String(account.number));lines.set(key,line);
  }else if(prior){if(prior.label!==String(mapping.line_label)||prior.noteReference!==(mapping.note_reference??null)||prior.cashFlowCategory!==(mapping.cash_flow_category??null))throw new HttpError(409,`Rubrique ${key} incohérente`);prior.amount+=amount;prior.accounts.push(String(account.number))}
  else lines.set(key,{code:key,label:String(mapping.line_label),order:Number(mapping.display_order),amount,accounts:[String(account.number)],noteReference:mapping.note_reference??null,cashFlowCategory:mapping.cash_flow_category??null});
 }
 if(officialIncome){const configured=configuredIncome;
  for(const code of incomeLeaves){if(lines.has(code))continue;const mapping=mappings.find(item=>String(item.line_code)===code)!;lines.set(code,{code,label:String(mapping.line_label),order:Number(mapping.display_order),amount:0,accounts:[],noteReference:mapping.note_reference??null})}
  for(const[code,label,dependencies]of incomeSubtotals){if(!dependencies.every(dependency=>configured.has(dependency)||lines.has(dependency)))continue;
   const amount=dependencies.reduce((sum,dependency)=>sum+(lines.get(dependency)?.amount??0),0);
   const order=Math.max(...dependencies.map(dependency=>lines.get(dependency)?.order??Number(mappings.find(mapping=>mapping.line_code===dependency)?.display_order??0)))+0.1;
   lines.set(code,{code,label,order,amount,accounts:[]});
  }
  for(const line of lines.values()){line.order=incomeOrder.indexOf(line.code)+1;line.label=incomeLabels.get(line.code)??line.label;const reference=incomeNoteReferences.get(line.code);if(reference&&line.noteReference&&normalizedNote(line.noteReference)!==normalizedNote(reference))throw new HttpError(409,`Rubrique ${line.code} : renvoi de note incompatible avec le SYSCOHADA`);line.noteReference=line.noteReference??reference??null}
  const officialNet=lines.get('XI');if(officialNet&&incomeSummary&&Math.abs(officialNet.amount-incomeSummary.netResult)>0.005)throw new HttpError(409,'Les soldes intermédiaires ne concordent pas avec le résultat net comptable');
 }
 if(officialBalance){
  for(const code of balanceLeafCodes){if(lines.has(code))continue;const mapping=mappings.find(item=>String(item.line_code)===code)!;lines.set(code,{code,label:String(mapping.line_label),order:Number(mapping.display_order),amount:0,accounts:[],side:String(mapping.presentation_side) as 'ASSET'|'LIABILITY',gross:0,amortization:0,impairment:0,net:0,noteReference:mapping.note_reference??null})}
  for(const[code,label,side,dependencies]of balanceGroups){const parts=dependencies.map(dependency=>lines.get(dependency)!);const gross=side==='ASSET'?parts.reduce((sum,line)=>sum+(line.gross??0),0):0,amortization=side==='ASSET'?parts.reduce((sum,line)=>sum+(line.amortization??0),0):0,impairment=side==='ASSET'?parts.reduce((sum,line)=>sum+(line.impairment??0),0):0,amount=parts.reduce((sum,line)=>sum+line.amount,0);lines.set(code,{code,label,order:0,amount,accounts:[],side,gross,amortization,impairment,net:side==='ASSET'?gross-amortization-impairment:0})}
  for(const line of lines.values()){line.order=(line.side==='ASSET'?balanceAssetOrder:balanceLiabilityOrder).indexOf(line.code)+1+(line.side==='LIABILITY'?balanceAssetOrder.length:0);line.label=balanceLabels.get(line.code)??line.label;const reference=balanceNoteReferences.get(line.code);if(reference&&line.noteReference&&normalizedNote(line.noteReference)!==normalizedNote(reference))throw new HttpError(409,`Rubrique ${line.code} : renvoi de note incompatible avec le SYSCOHADA`);line.noteReference=line.noteReference??reference??null}
 }
 if(type==='BALANCE_SHEET'&&Math.abs(relevant.reduce((sum,row)=>sum+signed(row.balance),0))>0.005)throw new HttpError(409,'Le bilan ne concorde pas avec la balance patrimoniale');
 const balanceTotals=detailedBalance?officialBalance?{asset:lines.get('BZ')!.amount,liability:lines.get('DZ')!.amount}:{asset:[...lines.values()].filter(line=>line.side==='ASSET').reduce((sum,line)=>sum+line.amount,0),liability:[...lines.values()].filter(line=>line.side==='LIABILITY').reduce((sum,line)=>sum+line.amount,0)}:undefined;
 if(balanceTotals&&Math.abs(balanceTotals.asset-balanceTotals.liability)>0.005)throw new HttpError(409,'Le bilan détaillé ne concorde pas entre actif et passif');
 return{lines,sourceAccountCount:notesLimited?matchedAccountCount:relevant.length,cashSummary,balanceTotals,incomeSummary,officialIncome,officialBalance};
}

export async function prepareStatement(r:Request,templateRaw:unknown,yearRaw:unknown,comparativeYearRaw?:unknown,noteDisclosuresRaw?:unknown,cashAccountPrefixesRaw?:unknown,cashAllocationsRaw?:unknown){
 const templateId=id(templateRaw),yearId=id(yearRaw);
 const cashAccountPrefixes=cashAccountPrefixesRaw==null?undefined:Array.isArray(cashAccountPrefixesRaw)&&cashAccountPrefixesRaw.length>0&&cashAccountPrefixesRaw.length<=50&&cashAccountPrefixesRaw.every(value=>typeof value==='string'&&/^\d{1,20}$/.test(value))?[...new Set(cashAccountPrefixesRaw as string[])]:null;
 if(cashAccountPrefixes===null)throw new HttpError(422,'Préfixes des comptes de trésorerie invalides');
 const cashAllocations:CashAllocation[]=[];
 if(cashAllocationsRaw!=null){if(!Array.isArray(cashAllocationsRaw)||cashAllocationsRaw.length>500)throw new HttpError(422,'Régularisations de trésorerie invalides');for(const item of cashAllocationsRaw){const entryId=id(item?.entryId),lineCode=String(item?.lineCode??''),amount=Number(item?.amount),sourceReference=String(item?.sourceReference??'').trim(),reason=String(item?.reason??'').trim();if(!/^[A-Za-z0-9_-]{1,60}$/.test(lineCode)||!Number.isFinite(amount)||Math.abs(amount)<0.005||!sourceReference||sourceReference.length>500||reason.length<10||reason.length>2000)throw new HttpError(422,'Régularisation de trésorerie invalide');cashAllocations.push({entryId,lineCode,amount,sourceReference,reason})}}
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.statement.view',c);
  const[templates]=await c.execute<RowDataPacket[]>('SELECT * FROM accounting_statement_templates WHERE id=? FOR UPDATE',[templateId]),template=templates[0];
  if(!template||!template.is_active||template.validation_status!=='VALIDATED')throw new HttpError(409,'Un modèle actif et validé est requis');
  if(!['BALANCE_SHEET','INCOME_STATEMENT','CASH_FLOW','NOTES'].includes(String(template.statement_type)))throw new HttpError(409,'Type d’état inconnu');
  const[years]=await c.execute<RowDataPacket[]>('SELECT id,start_date,end_date,status FROM accounting_fiscal_years WHERE id=?',[yearId]);
  if(!years[0])throw new HttpError(404,'Exercice introuvable');
  const type=String(template.statement_type);
  if(cashAllocations.length&&type!=='CASH_FLOW')throw new HttpError(422,'Régularisations réservées aux flux de trésorerie');
  const[noteSections]=type==='NOTES'?await c.execute<RowDataPacket[]>('SELECT s.id,s.code,s.label,s.source_kind,s.is_required,s.reference_source,s.display_order,t.columns tableColumns FROM accounting_statement_note_sections s LEFT JOIN accounting_statement_note_tables t ON t.section_id=s.id WHERE s.template_id=? ORDER BY s.display_order,s.id',[templateId]):[[]as RowDataPacket[]];
  const[subtableRows]=type==='NOTES'?await c.execute<RowDataPacket[]>('SELECT st.section_id,st.code,st.label,st.display_order,st.columns FROM accounting_statement_note_subtables st JOIN accounting_statement_note_sections s ON s.id=st.section_id WHERE s.template_id=? ORDER BY st.display_order,st.id',[templateId]):[[]as RowDataPacket[]];
  const subtablesBySection=new Map<string,NoteSubtable[]>();for(const row of subtableRows){const key=String(row.section_id),list=subtablesBySection.get(key)??[];list.push({code:String(row.code),label:String(row.label),displayOrder:Number(row.display_order),columns:validateNoteTableColumns(row.columns)});subtablesBySection.set(key,list)}
  const normalNoteLabels=new Map(syscohadaNormalNoteCatalog),normalNotes=type==='NOTES'&&noteSections.length===normalNoteLabels.size&&noteSections.every(section=>Boolean(section.is_required)&&normalNoteLabels.get(String(section.code))===String(section.label));
  const[mappings]=await c.execute<RowDataPacket[]>('SELECT id,line_code,line_label,account_prefix,balance_side,display_order,presentation_side,asset_component,note_reference,cash_flow_category FROM accounting_statement_mappings WHERE template_id=? ORDER BY display_order,id',[templateId]);
  const[formulaRows]=await c.execute<RowDataPacket[]>('SELECT line_code,note_reference,terms FROM accounting_statement_formula_lines WHERE template_id=?',[templateId]);
  const cashFormulas=formulaRows as CashFormulaLine[];
  if(cashFormulas.length){if(type!=='CASH_FLOW')throw new HttpError(409,'Règles de flux sur un autre type d’état');validateCashFormulaLines(cashFormulas,new Set(mappings.map(mapping=>String(mapping.line_code))))}
  if(!mappings.length&&!noteSections.length)throw new HttpError(409,'Aucune correspondance comptable validée');
  if(noteSections.some(section=>section.source_kind==='ACCOUNT_BALANCE'&&!mappings.some(mapping=>mapping.line_code===section.code)))throw new HttpError(409,'Une note chiffrée ne possède pas de correspondance comptable');
  const current=await mappedAccountLines(c,yearId,type,mappings,cashAccountPrefixes,noteSections.length>0,cashAllocations);
  const noteDisclosures=new Map<string,{text:string;sourceReference:string;status:'PROVIDED'|'NOT_APPLICABLE';tableRows:NoteTableRow[];subtableRows:Map<string,NoteTableRow[]>;pcgoConformityDeclared:boolean;externalPersonnelInvoiceAmount:number|null}>();
  if(type==='NOTES'){
   if(!Array.isArray(noteDisclosuresRaw)&&!(noteSections.length&&noteDisclosuresRaw==null))throw new HttpError(422,'Les notes doivent fournir les commentaires et références sources');
   const allowed=new Set((noteSections.length?noteSections:mappings).map(item=>String(item.code??item.line_code)));
   for(const item of (noteDisclosuresRaw??[]) as any[]){const code=String(item?.code??''),text=String(item?.text??'').trim(),sourceReference=String(item?.sourceReference??'').trim(),status=item?.status==='NOT_APPLICABLE'?'NOT_APPLICABLE':item?.status==null||item?.status==='PROVIDED'?'PROVIDED':null;
    if(!allowed.has(code)||noteDisclosures.has(code)||!status||!text||text.length>4000||!sourceReference||sourceReference.length>500||status==='NOT_APPLICABLE'&&text.length<10||item?.pcgoConformityDeclared!=null&&(code!=='2'||typeof item.pcgoConformityDeclared!=='boolean'))throw new HttpError(422,'Note annexe ou référence source invalide');
    const externalPersonnelInvoiceAmount=item?.externalPersonnelInvoiceAmount==null?null:item.externalPersonnelInvoiceAmount;
    if(externalPersonnelInvoiceAmount!=null&&(code!=='27B'||status!=='PROVIDED'||typeof externalPersonnelInvoiceAmount!=='number'||!Number.isFinite(externalPersonnelInvoiceAmount)||externalPersonnelInvoiceAmount<0))throw new HttpError(422,'Note 27B : facturation du personnel extérieur invalide');
    const section=noteSections.find(row=>String(row.code)===code),columns:NoteTableColumn[]|null=section?.tableColumns?validateNoteTableColumns(section.tableColumns):null;
    const subtables=subtablesBySection.get(String(section?.id))??[];
    if(!columns&&item?.tableRows!=null||status==='NOT_APPLICABLE'&&(item?.tableRows?.length||item?.subtables?.length)||!subtables.length&&item?.subtables!=null)throw new HttpError(422,'Tableau de note non applicable');
    const tableRows=columns&&status==='PROVIDED'?validateNoteTableRows(item?.tableRows,columns):[];
    if(columns&&tableRows.length)validateSyscohadaNoteTable(code,columns,tableRows);
    const subtableData=new Map<string,NoteTableRow[]>();if(status==='PROVIDED'&&subtables.length){if(!Array.isArray(item?.subtables)||item.subtables.length!==subtables.length)throw new HttpError(422,'Toutes les grilles de la note doivent être renseignées');for(const table of subtables){const submitted=item.subtables.find((entry:any)=>entry?.code===table.code);if(!submitted||subtableData.has(table.code))throw new HttpError(422,'Grille de note invalide');const rows=validateNoteTableRows(submitted.rows,table.columns);validateSyscohadaNoteSubtable(code,table.code,table.columns,rows);subtableData.set(table.code,rows)}if(item.subtables.some((entry:any)=>!subtables.some(table=>table.code===entry?.code)))throw new HttpError(422,'Grille de note inconnue')}
    if(code==='13'&&status==='PROVIDED'&&subtables.map(table=>table.code).join('|')==='CAPITAL|DETENTEURS')validateSyscohadaCapitalNote(subtableData);
    noteDisclosures.set(code,{text,sourceReference,status,tableRows,subtableRows:subtableData,pcgoConformityDeclared:code==='2'&&status==='PROVIDED'&&item?.pcgoConformityDeclared===true,externalPersonnelInvoiceAmount});
   }
   if(!noteSections.length&&(!current.lines.size||[...current.lines.keys()].some(code=>!noteDisclosures.has(code))))throw new HttpError(409,'Chaque note chiffrée exige un commentaire et une référence source');
  }
  const previousEnd=new Date(Date.parse(`${String(years[0].start_date).slice(0,10)}T00:00:00Z`)-86_400_000).toISOString().slice(0,10);
  const previousId=comparativeYearRaw==null?null:id(comparativeYearRaw);
  const[previousYears]=previousId?await c.execute<RowDataPacket[]>('SELECT id FROM accounting_fiscal_years WHERE id=? AND end_date=?',[previousId,previousEnd]):[[]as RowDataPacket[]];
  if(previousId&&!previousYears[0])throw new HttpError(409,'L’exercice comparatif doit précéder immédiatement l’exercice courant');
  const previous=previousYears[0]?await mappedAccountLines(c,String(previousYears[0].id),type,mappings,cashAccountPrefixes,noteSections.length>0):null;
  const officialCash=cashFormulas.length?await calculateSyscohadaCashFlow(c,yearId,current.lines,current.cashSummary!,cashFormulas):null;
  const officialPrevious=cashFormulas.length&&previousYears[0]?await calculateSyscohadaCashFlow(c,String(previousYears[0].id),previous!.lines,previous!.cashSummary!,cashFormulas):null;
  const currentLines:Map<string,StatementLine>=officialCash?new Map(officialCash.lines.map(line=>[line.code,line])):current.lines;
  const previousLines:Map<string,StatementLine>|undefined=officialPrevious?new Map(officialPrevious.lines.map(line=>[line.code,line])):previous?.lines;
  const codes=new Set([...currentLines.keys(),...(previousLines?[...previousLines.keys()]:[])]);
  const missingNotes:string[]=[];
  if(normalNotes&&!noteDisclosures.get('2')?.pcgoConformityDeclared)missingNotes.push('2 : déclaration de conformité PCGO');
  const lines=noteSections.length?noteSections.map(section=>{const code=String(section.code),disclosure=noteDisclosures.get(code),sourceKind=String(section.source_kind),now=current.lines.get(code),before=previous?.lines.get(code),noteStatus=disclosure?.status??'MISSING',tableColumns=section.tableColumns?validateNoteTableColumns(section.tableColumns):null;
   if(sourceKind==='ACCOUNT_BALANCE'&&disclosure?.status==='NOT_APPLICABLE'&&Math.abs(now?.amount??0)>0.005)throw new HttpError(409,`Note ${code} : un montant comptable ne peut être déclaré non applicable`);
   const reconciledColumn=tableColumns?.find(column=>column.reconcileToSection);if(reconciledColumn){if(sourceKind!=='ACCOUNT_BALANCE')throw new HttpError(409,`Note ${code} : rapprochement sans source comptable`);if(disclosure?.status==='PROVIDED'&&Math.abs(disclosure.tableRows.reduce((sum,row)=>sum+Number(row[reconciledColumn.key]??0),0)-(now?.amount??0))>0.005)throw new HttpError(409,`Note ${code} : le tableau ne concorde pas avec le solde comptable`)}
   const comparativeColumn=tableColumns?.find(column=>column.reconcileToComparative);if(comparativeColumn){if(sourceKind!=='ACCOUNT_BALANCE')throw new HttpError(409,`Note ${code} : rapprochement comparatif sans source comptable`);if(previous&&disclosure?.status==='PROVIDED'&&Math.abs(disclosure.tableRows.reduce((sum,row)=>sum+Number(row[comparativeColumn.key]??0),0)-(before?.amount??0))>0.005)throw new HttpError(409,`Note ${code} : le tableau N-1 ne concorde pas avec le solde comptable`)}
   if(Boolean(section.is_required)&&noteStatus==='MISSING')missingNotes.push(code);
   return{code,label:String(section.label),order:Number(section.display_order),amount:sourceKind==='ACCOUNT_BALANCE'?now?.amount??0:null,comparativeAmount:previous?sourceKind==='ACCOUNT_BALANCE'?before?.amount??0:null:null,accounts:now?.accounts??[],sourceKind,noteStatus,required:Boolean(section.is_required),disclosure:disclosure?.text??'',sourceReference:disclosure?.sourceReference??'',referenceSource:section.reference_source??null,tableColumns,tableRows:disclosure?.tableRows??[],subtables:(subtablesBySection.get(String(section.id))??[]).map(table=>({...table,rows:disclosure?.subtableRows.get(table.code)??[]})),pcgoConformityDeclared:disclosure?.pcgoConformityDeclared??false,externalPersonnelInvoiceAmount:disclosure?.externalPersonnelInvoiceAmount??null,cashFlowCategory:null}
  }):[...codes].map(code=>{const now=currentLines.get(code),before=previousLines?.get(code),disclosure=noteDisclosures.get(code);return{code,label:now?.label??before!.label,order:now?.order??before!.order,amount:now?.amount??0,comparativeAmount:previous?before?.amount??0:null,accounts:now?.accounts??[],noteReference:now?.noteReference??before?.noteReference??null,cashFlowCategory:now?.cashFlowCategory??before?.cashFlowCategory??null,...(now?.side?{side:now.side,gross:now.gross,amortization:now.amortization,impairment:now.impairment,net:now.net}:{}),...(disclosure?{disclosure:disclosure.text,sourceReference:disclosure.sourceReference}:{})}}).sort((a,b)=>a.order-b.order||a.code.localeCompare(b.code));
  const cashFlowCategories=type==='CASH_FLOW'&&!officialCash&&mappings.every(mapping=>['OPERATING','INVESTING','FINANCING'].includes(String(mapping.cash_flow_category)))?Object.fromEntries(['OPERATING','INVESTING','FINANCING'].map(category=>[category,{amount:lines.filter(line=>line.cashFlowCategory===category).reduce((sum,line)=>sum+Number(line.amount??0),0),comparativeAmount:previous?lines.filter(line=>line.cashFlowCategory===category).reduce((sum,line)=>sum+Number(line.comparativeAmount??0),0):null}])):null;
  const result={templateCode:String(template.code),statementType:type,fiscalYearId:yearId,comparativeFiscalYearId:previousYears[0]?String(previousYears[0].id):null,periodStart:String(years[0].start_date).slice(0,10),periodEnd:String(years[0].end_date).slice(0,10),status:'PREPARATORY',lines,sourceAccountCount:current.sourceAccountCount,unmappedAccountCount:0,...(current.officialIncome?{incomePresentation:'SYSCOHADA'}:{}),...(current.officialBalance?{balancePresentation:'SYSCOHADA_NORMAL'}:{}),...(normalNotes?{notePresentation:'SYSCOHADA_R4',noteRecap:syscohadaNormalNoteCatalog.map(([code,label])=>({code,label,status:code==='2'&&!noteDisclosures.get('2')?.pcgoConformityDeclared?'MISSING':noteDisclosures.get(code)?.status??'MISSING'}))}:{}),...(officialCash?{cashPresentation:'SYSCOHADA_NORMAL',cashReconciled:officialCash.reconciled,comparativeCashReconciled:officialPrevious?.reconciled??null}:{}),...(cashFlowCategories?{cashFlowCategories}:{}),...(noteSections.length?{noteStatus:missingNotes.length?'INCOMPLETE':'READY_FOR_REVIEW',missingNotes}:{}),...(current.cashSummary?{cashAccountPrefixes:cashAccountPrefixes??null,cashSummary:current.cashSummary,comparativeCashSummary:previous?.cashSummary??null,cashRegularizations:cashAllocations}:{}),...(current.balanceTotals?{balanceTotals:current.balanceTotals}:{}),...(current.incomeSummary?{incomeSummary:current.incomeSummary,comparativeIncomeSummary:previous?.incomeSummary??null}:{}),generatedAt:new Date().toISOString()};
  const[inserted]=await c.execute<any>("INSERT INTO accounting_statement_runs(template_id,fiscal_year_id,agency_id,status,data,generated_by) VALUES(?,?,NULL,'PREPARATORY',?,?)",[templateId,yearId,JSON.stringify(result),r.user!.sub]);
  return{runId:String(inserted.insertId),...result};
 });
}

export async function statementRun(r:Request,runRaw:unknown){
 await assertCommonAccountingPermission(r,'accounting.statement.view');
 const rows=await query<RowDataPacket[]>('SELECT id,data FROM accounting_statement_runs WHERE id=?',[id(runRaw)]);
 if(!rows[0])throw new HttpError(404,'État préparatoire introuvable');
 const data=typeof rows[0].data==='string'?JSON.parse(rows[0].data):rows[0].data;
 return{runId:String(rows[0].id),...data};
}

export async function validateNotesRun(r:Request,runRaw:unknown){
 const runId=id(runRaw);
 return transactionWithDeadlockRetry(async c=>{
  await assertCommonAccountingPermission(r,'accounting.statement.manage',c);
  const[rows]=await c.execute<RowDataPacket[]>(`SELECT sr.id,sr.status,sr.data,sr.template_id,t.statement_type,t.validation_status,t.is_active FROM accounting_statement_runs sr JOIN accounting_statement_templates t ON t.id=sr.template_id WHERE sr.id=? FOR UPDATE`,[runId]);
  const row=rows[0];if(!row)throw new HttpError(404,'État introuvable');
  if(row.statement_type!=='NOTES'||row.status!=='PREPARATORY'||row.validation_status!=='VALIDATED'||!row.is_active)throw new HttpError(409,'Cette exécution de notes ne peut être validée');
  const data=typeof row.data==='string'?JSON.parse(row.data):row.data;
  const[sections]=await c.execute<RowDataPacket[]>('SELECT code,is_required FROM accounting_statement_note_sections WHERE template_id=? ORDER BY display_order,id',[row.template_id]);
  if(!sections.length||data.noteStatus!=='READY_FOR_REVIEW'||!Array.isArray(data.lines)||data.lines.length!==sections.length||data.missingNotes?.length)throw new HttpError(409,'Notes incomplètes ou modèle non contrôlé');
  const lines=new Map<string,any>(data.lines.map((line:any)=>[String(line.code),line]));
  for(const section of sections){const line=lines.get(String(section.code));if(!line||Boolean(section.is_required)!==Boolean(line.required)||Boolean(section.is_required)&&!['PROVIDED','NOT_APPLICABLE'].includes(line.noteStatus)||line.noteStatus!=='MISSING'&&(!String(line.disclosure??'').trim()||!String(line.sourceReference??'').trim()))throw new HttpError(409,'Notes obligatoires manquantes ou modèle modifié depuis la préparation');if(line.noteStatus==='PROVIDED'&&['27B','28','29','30','32','33'].includes(String(section.code))&&line.tableColumns){const columns=validateNoteTableColumns(line.tableColumns),tableRows=validateNoteTableRows(line.tableRows,columns);validateSyscohadaRequiredTotals(String(section.code),columns,tableRows)}if(line.noteStatus==='PROVIDED'&&String(section.code)==='34'&&Array.isArray(line.subtables)&&line.subtables.map((table:any)=>String(table.code)).join('|')==='INDICATEURS|RENTABILITE')validateSyscohadaFinancialProfitability(new Map(line.subtables.map((table:any)=>[String(table.code),validateNoteTableRows(table.rows,validateNoteTableColumns(table.columns))])))}
  data.status='VALIDATED';data.validatedAt=new Date().toISOString();data.validatedBy=r.user!.sub;
  await c.execute("UPDATE accounting_statement_runs SET status='VALIDATED',data=?,validated_by=?,validated_at=NOW() WHERE id=?",[JSON.stringify(data),r.user!.sub,runId]);
  return{runId,...data};
 });
}

export async function statementMappings(r:Request,templateRaw:unknown){
 await assertCommonAccountingPermission(r,'accounting.statement.view');
 const templateId=id(templateRaw),sections=await query<RowDataPacket[]>('SELECT s.id,s.code,s.label,s.source_kind sourceKind,s.is_required isRequired,s.reference_source referenceSource,s.display_order displayOrder,t.columns tableColumns FROM accounting_statement_note_sections s LEFT JOIN accounting_statement_note_tables t ON t.section_id=s.id WHERE s.template_id=? ORDER BY s.display_order,s.id',[templateId]);
 if(sections.length){const tables=await query<RowDataPacket[]>('SELECT st.section_id sectionId,st.code,st.label,st.display_order displayOrder,st.columns FROM accounting_statement_note_subtables st JOIN accounting_statement_note_sections s ON s.id=st.section_id WHERE s.template_id=? ORDER BY st.display_order,st.id',[templateId]);return sections.map(section=>({...section,subtables:tables.filter(table=>String(table.sectionId)===String(section.id)).map(({sectionId,...table})=>table)}))}
 return query<RowDataPacket[]>('SELECT line_code code,line_label label,display_order displayOrder FROM accounting_statement_mappings WHERE template_id=? ORDER BY display_order,id',[templateId]);
}
