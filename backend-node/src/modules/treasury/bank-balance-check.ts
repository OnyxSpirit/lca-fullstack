export type BalanceLine={operationDate:string;signedAmount:string|number;balanceAfter:string|number|null};
export type BalanceAnomaly={lineNumber:number;expected:string;observed:string};

const minor=(value:string|number)=>{const text=String(value);if(!/^-?\d+(?:\.\d{1,2})?$/.test(text))throw new Error('Montant bancaire normalisé invalide');const negative=text.startsWith('-'),[whole,fraction='']=text.replace('-','').split('.');const amount=BigInt(whole!)*100n+BigInt(fraction.padEnd(2,'0'));return negative?-amount:amount};
const money=(value:bigint)=>`${value<0n?'-':''}${(value<0n?-value:value)/100n}.${String((value<0n?-value:value)%100n).padStart(2,'0')}`;

export function checkBankBalances(lines:BalanceLine[],openingBalance:string|number|null=null):BalanceAnomaly[]{
 if(lines.length<1)return[];
 const dates=lines.map(line=>line.operationDate),ascending=dates.every((date,index)=>index===0||date>=dates[index-1]!),descending=dates.every((date,index)=>index===0||date<=dates[index-1]!);
 if(!ascending&&!descending||ascending&&descending&&lines.length>1)return[];
 const anomalies:BalanceAnomaly[]=[];
 const compare=(lineNumber:number,previous:string|number|null,current:BalanceLine)=>{if(previous==null||current.balanceAfter==null)return;const expected=minor(previous)+minor(current.signedAmount),actual=minor(current.balanceAfter);if(expected!==actual)anomalies.push({lineNumber,expected:money(expected),observed:money(actual)})};
 if(ascending){if(openingBalance!=null)compare(1,openingBalance,lines[0]!);for(let index=1;index<lines.length;index++)if(dates[index]!==dates[index-1])compare(index+1,lines[index-1]!.balanceAfter,lines[index]!)}
 else for(let index=lines.length-2;index>=0;index--)if(dates[index]!==dates[index+1])compare(index+1,lines[index+1]!.balanceAfter,lines[index]!);
 return anomalies.sort((a,b)=>a.lineNumber-b.lineNumber);
}
