import React from 'react';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from '../../services/apiClient';

type LeadModel={id:string;brand:string;model:string;version:string;vehicle_type:'new'|'used'};
const useLeadModels=(enabled=true)=>useQuery({queryKey:['crm','vehicle-need-models'],queryFn:()=>apiRequest<LeadModel[]>('/crm/vehicle-need-models'),enabled});

export type LeadVehicleNeed={commercialModelId:string;quantity:number};
export const LeadVehicleNeedsFields:React.FC<{needs:LeadVehicleNeed[];onChange:(needs:LeadVehicleNeed[])=>void}>=({needs,onChange})=>{
 const catalog=useLeadModels();
 const models=catalog.data??[];
 return <div className="space-y-2 rounded border border-slate-200 p-3 text-xs sm:col-span-2"><p className="font-semibold">Modèles et quantités recherchés</p>
  {needs.map((need,index)=><div key={index} className="flex items-center gap-2"><select aria-label={`Modèle recherché ${index+1}`} className="min-w-0 flex-1 rounded border p-2" value={need.commercialModelId} onChange={event=>onChange(needs.map((row,i)=>i===index?{...row,commercialModelId:event.target.value}:row))}><option value="">Choisir un modèle</option>{models.map(model=><option key={model.id} value={model.id}>{model.brand} {model.model} {model.version} · {model.vehicle_type==='used'?'Occasion':'Neuf'}</option>)}</select><input aria-label={`Quantité recherchée ${index+1}`} className="w-20 rounded border p-2" type="number" min="1" max="100" step="1" value={need.quantity} onChange={event=>onChange(needs.map((row,i)=>i===index?{...row,quantity:Number(event.target.value)}:row))}/><button type="button" className="text-red-700" onClick={()=>onChange(needs.filter((_,i)=>i!==index))}>Retirer</button></div>)}
  <button type="button" className="font-semibold text-[#8f1722]" disabled={needs.length>=20} onClick={()=>onChange([...needs,{commercialModelId:'',quantity:1}])}>Ajouter un modèle</button>
  {catalog.isError&&<p role="alert" className="text-red-700">Catalogue des modèles indisponible.</p>}
 </div>;
};

export const LeadVehicleNeedsSummary:React.FC<{needs:LeadVehicleNeed[]}>=({needs})=>{
 const catalog=useLeadModels(needs.length>0);
 if(!needs.length)return null;
 return <div className="mt-2 space-y-1 text-xs"><b>Quantités recherchées</b>{needs.map(need=>{const model=catalog.data?.find(row=>row.id===need.commercialModelId);return <p key={need.commercialModelId}>{model?`${model.brand} ${model.model} ${model.version}`:`Modèle ${need.commercialModelId}`} × {need.quantity}</p>})}</div>;
};
