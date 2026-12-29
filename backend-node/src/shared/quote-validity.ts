export const QUOTE_VALIDITY_DAYS=30;
export const EXPIRED_QUOTE_MESSAGE='Ce devis a expiré. Une nouvelle révision doit être émise avant son acceptation.';

function instant(value:unknown):Date|null{
  if(!value)return null;
  if(value instanceof Date)return Number.isNaN(value.getTime())?null:value;
  const text=String(value).trim();
  const parsed=new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(text)?`${text.replace(' ','T')}Z`:text);
  return Number.isNaN(parsed.getTime())?null:parsed;
}
function localDate(value:Date,timeZone:string):string{
  return new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
}
export function quoteValidity(issuedAt:unknown,{timeZone='Africa/Brazzaville',now=new Date()}:{timeZone?:string;now?:Date}={}){
  const issued=instant(issuedAt);
  if(!issued)return{issuedDate:null,validUntilDate:null,validityDays:QUOTE_VALIDITY_DAYS,isExpired:false};
  const issuedDate=localDate(issued,timeZone),end=new Date(`${issuedDate}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate()+QUOTE_VALIDITY_DAYS);
  const validUntilDate=end.toISOString().slice(0,10);
  return{issuedDate,validUntilDate,validityDays:QUOTE_VALIDITY_DAYS,isExpired:localDate(now,timeZone)>validUntilDate};
}
export function quoteValidityFields(issuedAt:unknown,timeZone='Africa/Brazzaville'){
  const validity=quoteValidity(issuedAt,{timeZone});
  if(!validity.issuedDate||!validity.validUntilDate)return[];
  const display=(date:string)=>new Intl.DateTimeFormat('fr-CG',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}).format(new Date(`${date}T00:00:00Z`));
  return[{label:'Date d’émission',value:display(validity.issuedDate),formatted:true},{label:'Validité',value:`${QUOTE_VALIDITY_DAYS} jours calendaires`,formatted:true},{label:'Valable jusqu’au',value:`${display(validity.validUntilDate)} inclus`,formatted:true}];
}
