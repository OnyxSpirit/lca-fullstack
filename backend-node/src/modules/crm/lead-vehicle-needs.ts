import {HttpError} from '../../shared/http-error.js';

export type LeadVehicleNeed={commercialModelId:string;quantity:number};
export function validateLeadVehicleNeeds(raw:unknown):LeadVehicleNeed[]{
 if(raw==null)return [];
 if(!Array.isArray(raw)||raw.length>20)throw new HttpError(400,'Besoins automobiles invalides');
 const seen=new Set<string>();
 return raw.map(value=>{
  if(!value||typeof value!=='object')throw new HttpError(400,'Besoins automobiles invalides');
  const row=value as Record<string,unknown>,commercialModelId=String(row.commercialModelId??''),quantity=Number(row.quantity);
  if(!/^[1-9]\d*$/.test(commercialModelId)||!Number.isInteger(quantity)||quantity<1||quantity>100||seen.has(commercialModelId))throw new HttpError(400,'Modèle ou quantité automobile invalide');
  seen.add(commercialModelId);return{commercialModelId,quantity};
 });
}
export function readLeadVehicleNeeds(raw:unknown):LeadVehicleNeed[]{
 if(raw==null)return [];
 try{return validateLeadVehicleNeeds(typeof raw==='string'?JSON.parse(raw):raw)}catch{return []}
}
