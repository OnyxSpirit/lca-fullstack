import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';

export const cashLeafCodes='FA FB FC FD FE FF FG FH FI FJ FK FL FM FN FO FP FQ'.split(' ');
export const cashLeafLabels:Record<string,string>={
 FA:'Capacité d’autofinancement globale (CAFG)',
 FB:'Variation de l’actif circulant HAO',FC:'Variation des stocks',FD:'Variation des créances',FE:'Variation du passif circulant',
 FF:'Acquisitions d’immobilisations incorporelles',FG:'Acquisitions d’immobilisations corporelles',FH:'Acquisitions d’immobilisations financières',
 FI:'Cessions d’immobilisations incorporelles et corporelles',FJ:'Cessions d’immobilisations financières',
 FK:'Augmentations de capital par apports nouveaux',FL:'Subventions d’investissement reçues',FM:'Prélèvements sur le capital',FN:'Dividendes versés',
 FO:'Emprunts',FP:'Autres dettes financières',FQ:'Remboursements des emprunts et autres dettes financières',
};
export type CashFormulaTerm={kind:'ACCOUNT_MOVEMENT'|'BALANCE_CHANGE'|'DIRECT_CASH_LINE';accountPrefix?:string;sourceCode?:string;sign:1|-1};
export type CashFormulaLine={line_code:string;note_reference:string|null;terms:CashFormulaTerm[]|string};
type DirectLine={amount:number};
type Summary={opening:number|null;movement:number;closing:number|null;unresolvedEntryIds:string[]};

export function validateCashFormulaLines(lines:CashFormulaLine[],directCodes:Set<string>){
 if(lines.length!==cashLeafCodes.length||new Set(lines.map(line=>line.line_code)).size!==cashLeafCodes.length||lines.some(line=>!cashLeafCodes.includes(line.line_code)))throw new HttpError(422,'Les dix-sept postes FA à FQ doivent être définis une fois chacun');
 for(const line of lines){let terms:CashFormulaTerm[];try{terms=typeof line.terms==='string'?JSON.parse(line.terms) as CashFormulaTerm[]:line.terms}catch{throw new HttpError(422,`Poste ${line.line_code} : règles de calcul invalides`)}
  if(!Array.isArray(terms)||!terms.length||terms.length>30)throw new HttpError(422,`Poste ${line.line_code} : règles de calcul manquantes`);
  for(const term of terms){if(!term||![1,-1].includes(term.sign)||!['ACCOUNT_MOVEMENT','BALANCE_CHANGE','DIRECT_CASH_LINE'].includes(term.kind))throw new HttpError(422,`Poste ${line.line_code} : règle invalide`);
   if(term.kind==='DIRECT_CASH_LINE'? !term.sourceCode||!directCodes.has(term.sourceCode)||term.accountPrefix!=null : !term.accountPrefix||!/^\d{1,20}$/.test(term.accountPrefix)||term.sourceCode!=null)throw new HttpError(422,`Poste ${line.line_code} : source invalide`);
  }
 }
}

export async function calculateSyscohadaCashFlow(c:PoolConnection,yearId:string,directLines:Map<string,DirectLine>,summary:Summary,formulas:CashFormulaLine[]){
 if(summary.opening==null||summary.closing==null)throw new HttpError(409,'Trésorerie d’ouverture vérifiée requise pour le tableau SYSCOHADA');
 const[accounts]=await c.execute<RowDataPacket[]>(`SELECT a.number,a.account_type,
  COALESCE(SUM(CASE WHEN e.source_type='CARRYFORWARD' OR j.journal_type='OPENING' OR e.source_type='YEAR_RESULT' THEN 0 ELSE l.credit-l.debit END),0) incomeMovement,
  COALESCE(SUM(CASE WHEN e.source_type='CARRYFORWARD' OR j.journal_type='OPENING' THEN 0 ELSE l.debit-l.credit END),0) balanceChange
  FROM accounting_entry_lines l JOIN accounting_entries e ON e.id=l.entry_id JOIN accounting_journals j ON j.id=e.journal_id JOIN accounting_accounts a ON a.id=l.account_id
  WHERE e.fiscal_year_id=? AND e.status IN('POSTED','REVERSED') GROUP BY a.id,a.number,a.account_type`,[yearId]);
 const amounts=new Map<string,number>(),noteRefs=new Map<string,string|null>();
 for(const formula of formulas){const terms=typeof formula.terms==='string'?JSON.parse(formula.terms) as CashFormulaTerm[]:formula.terms;let amount=0;
  for(const term of terms){const source=term.kind==='DIRECT_CASH_LINE'?Number(directLines.get(term.sourceCode!)?.amount??0):accounts.filter(account=>String(account.number).startsWith(term.accountPrefix!)&&String(account.account_type)===(term.kind==='ACCOUNT_MOVEMENT'?'MANAGEMENT':'BALANCE_SHEET')).reduce((sum,account)=>sum+Number(account[term.kind==='ACCOUNT_MOVEMENT'?'incomeMovement':'balanceChange']??0),0);
   amount+=term.sign*source;
  }
  amounts.set(formula.line_code,amount);noteRefs.set(formula.line_code,formula.note_reference??null);
 }
 const sum=(codes:string[])=>codes.reduce((total,code)=>total+(amounts.get(code)??0),0);
 const computed:Record<string,number>={ZA:summary.opening,ZB:sum(['FA','FB','FC','FD','FE']),ZC:sum(['FF','FG','FH','FI','FJ']),ZD:sum(['FK','FL','FM','FN']),ZE:sum(['FO','FP','FQ'])};
 computed.ZF=computed.ZD!+computed.ZE!;computed.ZG=computed.ZB!+computed.ZC!+computed.ZF;computed.ZH=computed.ZA!+computed.ZG;
 const amountsReconciled=Math.abs(computed.ZG-summary.movement)<=0.005&&Math.abs(computed.ZH-summary.closing)<=0.005;
 if(!amountsReconciled&&!summary.unresolvedEntryIds.length)throw new HttpError(409,'Le tableau SYSCOHADA ne concorde pas avec la trésorerie comptable');
 const reconciled=amountsReconciled&&summary.unresolvedEntryIds.length===0;
 const order=['ZA','FA','FB','FC','FD','FE','ZB','FF','FG','FH','FI','FJ','ZC','FK','FL','FM','FN','ZD','FO','FP','FQ','ZE','ZF','ZG','ZH'];
 const labels:Record<string,string>={ZA:'Trésorerie nette au 1er janvier',ZB:'Flux des activités opérationnelles',ZC:'Flux des activités d’investissement',ZD:'Flux de financement par les capitaux propres',ZE:'Flux de financement par les capitaux étrangers',ZF:'Flux des activités de financement',ZG:'Variation de la trésorerie nette',ZH:'Trésorerie nette au 31 décembre'};
 return{lines:order.map((code,index)=>({code,label:cashLeafLabels[code]??labels[code]!,order:index+1,amount:amounts.get(code)??computed[code]!,accounts:[],noteReference:noteRefs.get(code)??null})),reconciled};
}
