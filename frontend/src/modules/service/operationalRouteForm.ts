type Route={paymentMethodId:string;treasuryAccountId:string;custody:'SERVICE'|'CENTRAL';fundKind:string};
type Method={id:string;code:string};

export function routeSelection(paymentMethodId:string,routes:readonly Route[],methods:readonly Method[]){
 const configured=routes.find(item=>item.paymentMethodId===paymentMethodId);
 if(configured)return{paymentMethodId,treasuryAccountId:configured.treasuryAccountId,custody:configured.custody,fundKind:configured.fundKind};
 const method=methods.find(item=>item.id===paymentMethodId);
 const kind:Record<string,string>={CASH:'CASH',CHECK:'CHEQUE',CARD:'ELECTRONIC',MOBILE_MONEY:'ELECTRONIC',BANK_TRANSFER:'BANK',BANK_FINANCING:'BANK'};
 return{paymentMethodId,treasuryAccountId:'',custody:'SERVICE',fundKind:kind[method?.code??'']??'OTHER'};
}
