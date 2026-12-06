export type BankColumn = 'operationDate'|'valueDate'|'reference'|'description'|'debit'|'credit'|'balanceAfter'|'signedAmount'|'direction'|'currency';

const aliases:Record<BankColumn,string[]>={
 operationDate:['date','date opération','date d opération','date de transaction','date comptable','date de mouvement','date de comptabilisation','transaction date','booking date','posting date','operation date'],
 valueDate:['date de valeur','date valeur','valeur','value date','val date','effective date'],
 reference:['référence','réf','référence opération','n de transaction','n de pièce','n de chèque','reference','ref','ref no','transaction id','transaction reference','cheque no','document no'],
 description:['libellé','description','désignation','nature de l opération','détails','motif','intitulé','details','narration','particulars','transaction details','remarks'],
 debit:['débit','montant débité','sortie','retrait','debit','dr','withdrawal','debit amount','money out'],
 credit:['crédit','montant crédité','entrée','versement','credit','cr','deposit','credit amount','money in'],
 balanceAfter:['solde','solde courant','solde après opération','solde progressif','balance','running balance','account balance'],
 signedAmount:['montant','montant de l opération','montant transaction','amount','transaction amount'],
 direction:['sens','débit crédit','d c','nature du mouvement','direction','debit credit','dr cr','transaction type'],
 currency:['devise','monnaie','code devise','currency','currency code','ccy']
};

export function normalizeBankHeader(value:string){return value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’‘'`]/g,' ').replace(/\b(?:n[°º]|no\.)\b/g,'n').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')}

const lookup=new Map<string,BankColumn>();
for(const [field,names] of Object.entries(aliases) as [BankColumn,string[]][])for(const name of names){const key=normalizeBankHeader(name);if(lookup.has(key)&&lookup.get(key)!==field)throw new Error(`Intitulé bancaire ambigu : ${name}`);lookup.set(key,field)}
function oneEdit(a:string,b:string){if(Math.abs(a.length-b.length)>1)return false;let left=0,right=0,edits=0;while(left<a.length&&right<b.length){if(a[left]===b[right]){left++;right++;continue}if(++edits>1)return false;if(a.length>b.length)left++;else if(b.length>a.length)right++;else{left++;right++}}return edits+a.length-left+b.length-right<=1}
function safeOcrMatch(key:string){if(key.length<5)return undefined;const found=new Set<BankColumn>();for(const [alias,field] of lookup){if(['debit','credit','direction','operationDate','valueDate','signedAmount'].includes(field))continue;if(oneEdit(key,alias))found.add(field)}return found.size===1?[...found][0]:undefined}

export function detectBankColumns(headers:string[],profile:Partial<Record<BankColumn,string>>={},ignoredHeaders:string[]=[]){
 const result:Partial<Record<BankColumn,string>>={...profile},unrecognized:string[]=[],ambiguous:string[]=[];
 for(const header of headers){if(ignoredHeaders.includes(header)||Object.values(profile).includes(header))continue;const key=normalizeBankHeader(header),field=lookup.get(key)??safeOcrMatch(key);if(!field){unrecognized.push(header);continue}if(result[field]&&result[field]!==header){ambiguous.push(header);continue}result[field]=header}
 return{mapping:result,unrecognized,ambiguous};
}
