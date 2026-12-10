import type {NextFunction,Request,Response} from 'express';
import {HttpError} from '../../shared/http-error.js';
import {assertAgencyPermission} from '../rbac/agency-authorization.js';

/** Les schémas, liaisons et relances concernent une agence entière. */
export const requireCollectiveAccountingPermission=(permission:string)=>async(request:Request,_response:Response,next:NextFunction)=>{
 try{
  const scope=await assertAgencyPermission(request,permission);
  if(scope!=='AGENCY'&&!request.agencyRbac?.isSuperAdmin)throw new HttpError(403,'Le scope AGENCY est requis pour cette ressource comptable collective');
  next();
 }catch(error){next(error)}
};
