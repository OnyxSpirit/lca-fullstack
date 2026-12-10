/** Presentation grouping only. Physical sale/invoice lines remain the financial
 * source of truth, including their VIN, tax and credit-allocation references. */
export type VehicleCommercialRow={
  [column:string]:unknown;
  vehicle_id?:unknown;commercial_model_id?:unknown;version_id?:unknown;vehicle_type?:unknown;
  vehicle_label?:unknown;vin?:unknown;description?:unknown;quantity?:unknown;
  unit_price?:unknown;commercial_unit_price?:unknown;commercial_group_ref?:unknown;discount?:unknown;tax_rate?:unknown;line_total?:unknown;
};
export type VehicleCommercialGroup={
  description:string;quantity:number;unit_price:number;discount:number;tax_rate:number;
  line_total:number;vins:string[];vehicleIds:string[];
};
const cents=(value:unknown)=>Math.round(Number(value??0)*100);
const amount=(value:number)=>value/100;
export function groupVehicleCommercialLines<T extends VehicleCommercialRow>(rows:readonly T[]):VehicleCommercialGroup[]{
  const groups=new Map<string,VehicleCommercialGroup>();
  for(const row of rows){
    if(row.vehicle_id==null)continue;
    const label=String(row.vehicle_label??row.description??'Véhicule').trim();
    const model=String(row.commercial_model_id??row.version_id??label);
    const nature=String(row.vehicle_type??'');
    const issuedGroup=row.commercial_group_ref==null?null:String(row.commercial_group_ref);
    const key=JSON.stringify([model,nature,label,issuedGroup??cents(row.unit_price),issuedGroup??cents(row.discount),Number(row.tax_rate??0)]);
    let group=groups.get(key);
    if(!group){group={description:label,quantity:0,unit_price:amount(cents(row.commercial_unit_price??row.unit_price)),discount:0,tax_rate:Number(row.tax_rate??0),line_total:0,vins:[],vehicleIds:[]};groups.set(key,group)}
    group.quantity+=Number(row.quantity??1);
    group.discount=amount(cents(group.discount)+cents(row.discount));
    group.line_total=amount(cents(group.line_total)+cents(row.line_total));
    group.vehicleIds.push(String(row.vehicle_id));
    if(row.vin)group.vins.push(String(row.vin));
  }
  return [...groups.values()];
}
