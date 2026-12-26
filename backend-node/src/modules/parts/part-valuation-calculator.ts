export type PartValuationMethod='CUMP'|'FIFO';
export type ValuationInput={id:string;partId:string;agencyId:string;locationId:string|null;quantity:number;stockBefore:number|null;unitCost:number|null;movementType:string;correlationKey:string|null;reversesMovementId?:string|null};
export type ValuationAllocation={quantity:number;unitCost:number|null};
export type ValuationResult={movementId:string;quantity:number;unitCost:number|null;totalCost:number|null;unknownQuantity:number;allocations:ValuationAllocation[]};
type Layer=ValuationAllocation&{sequence:number};
const money=(value:number)=>Math.round((value+Number.EPSILON)*100)/100;
const unit=(value:number)=>Math.round((value+Number.EPSILON)*1_000_000)/1_000_000;
const stockKey=(movement:ValuationInput)=>`${movement.partId}:${movement.agencyId}:${movement.locationId??'0'}`;

/** Valeur les mouvements nouveaux à partir de leurs coûts figés ; un coût historique absent reste inconnu. */
export function calculatePartValuation(movements:ValuationInput[],method:PartValuationMethod):{rows:ValuationResult[];stockValue:number|null;knownValue:number;unknownQuantity:number}{
 const layers=new Map<string,Layer[]>(),outflows=new Map<string,ValuationAllocation[]>(),transfers=new Map<string,ValuationAllocation[]>(),returnedQuantity=new Map<string,number>();
 const rows:ValuationResult[]=[];let sequence=0;
 for(const movement of movements){
  const key=stockKey(movement),stock=layers.get(key)??[];layers.set(key,stock);
  if(!stock.length&&Number(movement.stockBefore??0)>0)stock.push({quantity:Number(movement.stockBefore),unitCost:null,sequence:sequence++});
  const quantity=Math.abs(movement.quantity);
  if(!Number.isFinite(quantity)||quantity===0){rows.push({movementId:movement.id,quantity:movement.quantity,unitCost:0,totalCost:0,unknownQuantity:0,allocations:[]});continue;}
  let allocations:ValuationAllocation[]=[];
  if(movement.quantity>0){
   const transferSource=movement.movementType==='transfer_in'&&movement.correlationKey?transfers.get(movement.correlationKey):undefined;
   const returnSource=movement.reversesMovementId?outflows.get(movement.reversesMovementId):undefined;
   if(transferSource&&Math.abs(transferSource.reduce((sum,part)=>sum+part.quantity,0)-quantity)<.000001)allocations=transferSource.map(part=>({...part}));
   else if(returnSource&&movement.reversesMovementId){
    let skip=returnedQuantity.get(movement.reversesMovementId)??0,remaining=quantity;
    for(const part of returnSource){const available=Math.max(0,part.quantity-skip);skip=Math.max(0,skip-part.quantity);if(!available)continue;const taken=Math.min(available,remaining);allocations.push({quantity:taken,unitCost:part.unitCost});remaining-=taken;if(remaining<=1e-7)break;}
    if(remaining>1e-7)throw new Error(`STOCK_VALUATION_RETURN_EXCEEDS_SOURCE: mouvement ${movement.id}`);
    returnedQuantity.set(movement.reversesMovementId,(returnedQuantity.get(movement.reversesMovementId)??0)+quantity);
   }else allocations=[{quantity,unitCost:movement.unitCost}];
   for(const part of allocations)stock.push({...part,sequence:sequence++});
   if(method==='CUMP'&&stock.some(part=>part.unitCost==null)){
    for(const part of stock)part.unitCost=null;
   }else if(method==='CUMP'){
    const totalQuantity=stock.reduce((sum,part)=>sum+part.quantity,0);
    const average=unit(stock.reduce((sum,part)=>sum+part.quantity*Number(part.unitCost),0)/totalQuantity);
    for(const part of stock)part.unitCost=average;
   }
  }else{
   let remaining=quantity;
   if(method==='CUMP'){
    const available=stock.reduce((sum,part)=>sum+part.quantity,0);
    if(available+1e-7<remaining)throw new Error(`STOCK_VALUATION_QUANTITY_MISMATCH: mouvement ${movement.id}`);
    const unknown=stock.some(part=>part.quantity>0&&part.unitCost==null);
    const average=unknown?null:available?unit(stock.reduce((sum,part)=>sum+part.quantity*Number(part.unitCost),0)/available):null;
    allocations=[{quantity,unitCost:average}];
    let take=remaining;
    for(const part of stock){const used=Math.min(part.quantity,take);part.quantity-=used;take-=used;if(take<=1e-7)break;}
    remaining=take;
   }else{
    for(const part of stock.sort((a,b)=>a.sequence-b.sequence)){if(remaining<=1e-7)break;const used=Math.min(part.quantity,remaining);if(used>0){allocations.push({quantity:used,unitCost:part.unitCost});part.quantity-=used;remaining-=used;}}
   }
   if(remaining>1e-7)throw new Error(`STOCK_VALUATION_QUANTITY_MISMATCH: mouvement ${movement.id}`);
   outflows.set(movement.id,allocations.map(part=>({...part})));
   if(movement.movementType==='transfer_out'&&movement.correlationKey)transfers.set(movement.correlationKey,allocations.map(part=>({...part})));
  }
  layers.set(key,stock.filter(part=>part.quantity>1e-7));
  const unknownQuantity=allocations.reduce((sum,part)=>sum+(part.unitCost==null?part.quantity:0),0);
  const totalCost=unknownQuantity>0?null:money(allocations.reduce((sum,part)=>sum+part.quantity*Number(part.unitCost),0));
  rows.push({movementId:movement.id,quantity:movement.quantity,unitCost:totalCost==null?null:unit(totalCost/quantity),totalCost,unknownQuantity,allocations});
 }
 const all=[...layers.values()].flat();const unknownQuantity=all.reduce((sum,part)=>sum+(part.unitCost==null?part.quantity:0),0);
 const knownValue=money(all.reduce((sum,part)=>sum+(part.unitCost==null?0:part.quantity*part.unitCost),0));
 return{rows,stockValue:unknownQuantity>0?null:knownValue,knownValue,unknownQuantity};
}
