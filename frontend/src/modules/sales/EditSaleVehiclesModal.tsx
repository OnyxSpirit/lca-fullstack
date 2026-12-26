import React,{useCallback,useEffect,useMemo,useState} from 'react';
import{useUpdateSaleItems,useVehiclesQuery}from'../../api/erpHooks';
import{Modal}from'../../components/ui/Modal';
import{Button}from'../../components/ui/Button';
import{useAuthStore}from'../../stores/authStore';
import{useUiStore}from'../../stores/uiStore';
import{MultiVehicleTerms,type VehicleTerms}from'./SaleWizardModal';
import type{Sale}from'../../types';

export const EditSaleVehiclesModal:React.FC<{sale:Sale;isOpen:boolean;onClose:()=>void}>=({sale,isOpen,onClose})=>{
 const auth=useAuthStore(),toast=useUiStore(state=>state.addToast),available=useVehiclesQuery({status:'available',excludeTestDriveReserved:true},isOpen),update=useUpdateSaleItems();
 const current=useMemo(()=>sale.vehicleItems??[],[sale.vehicleItems]),[selected,setSelected]=useState<string[]>([]),[discounts,setDiscounts]=useState<Record<string,string>>({}),[terms,setTerms]=useState<Record<string,VehicleTerms>>({});
 const canDiscount=auth.can('sales.discount.manage'),factor=sale.taxMode==='TAXABLE'&&sale.priceInputMode==='TTC'?1+sale.taxRate/100:1;
 useEffect(()=>{if(!isOpen)return;setSelected(current.map(item=>item.vehicleId));setDiscounts(Object.fromEntries(current.map(item=>[item.vehicleId,String(Math.round(item.discount*factor*100)/100)])));setTerms({})},[isOpen,current]);
 const candidates=(available.data??[]).filter(vehicle=>vehicle.agencyId===sale.agencyId&&vehicle.status==='DISPONIBLE'&&!current.some(item=>item.vehicleId===vehicle.id));
 const record=useCallback((value:VehicleTerms)=>setTerms(previous=>JSON.stringify(previous[value.vehicleId])===JSON.stringify(value)?previous:{...previous,[value.vehicleId]:value}),[]);
 const added=selected.filter(vehicleId=>!current.some(item=>item.vehicleId===vehicleId)),ready=selected.length>0&&selected.every(vehicleId=>current.some(item=>item.vehicleId===vehicleId)?Number.isFinite(Number(discounts[vehicleId]??0))&&Number(discounts[vehicleId]??0)>=0:terms[vehicleId]?.valid);
 const submit=async()=>{if(!ready||update.isPending)return;try{await update.mutateAsync({id:sale.id,items:selected.map(vehicleId=>current.some(item=>item.vehicleId===vehicleId)?{vehicleId,discount:Number(discounts[vehicleId]??0)}:{vehicleId,discount:terms[vehicleId]!.discount,warranty:terms[vehicleId]!.warranty})});toast({type:'success',title:'Véhicules actualisés',description:'Les réservations et montants de la vente ont été recalculés.'});onClose()}catch(error){toast({type:'error',title:'Modification impossible',description:error instanceof Error?error.message:'Erreur API'})}};
 return <Modal isOpen={isOpen} onClose={onClose} title="Ajuster les véhicules" description="Avant facturation uniquement. La pro forma émise reste archivée telle quelle." maxWidth="2xl"><div className="space-y-4 text-xs">
  <div><p className="mb-2 font-bold">Véhicules de la vente</p>{current.map(item=><div key={item.id} className="mb-2 flex flex-wrap items-center gap-3 rounded border p-2"><label className="flex flex-1 items-center gap-2"><input type="checkbox" checked={selected.includes(item.vehicleId)} onChange={event=>setSelected(previous=>event.target.checked?[...previous,item.vehicleId]:previous.filter(id=>id!==item.vehicleId))}/>{item.vehicleLabel} · VIN {item.vin || 'Non renseigné'}</label><label>Remise ({sale.priceInputMode})<input className="ml-2 w-28 rounded border p-1" type="number" min="0" step="0.01" disabled={!canDiscount||!selected.includes(item.vehicleId)} value={discounts[item.vehicleId]??'0'} onChange={event=>setDiscounts(previous=>({...previous,[item.vehicleId]:event.target.value}))}/></label></div>)}</div>
  <div><p className="mb-2 font-bold">Véhicules disponibles à ajouter</p><div className="max-h-40 overflow-y-auto">{candidates.map(vehicle=><label key={vehicle.id} className="mb-1 flex items-center gap-2 rounded border p-2"><input type="checkbox" checked={selected.includes(vehicle.id)} onChange={event=>setSelected(previous=>event.target.checked?[...previous,vehicle.id]:previous.filter(id=>id!==vehicle.id))}/>{vehicle.brand} {vehicle.model} {vehicle.version} · VIN {vehicle.vin || 'Non renseigné'}</label>)}</div>{!candidates.length&&<p className="text-slate-500">Aucun autre véhicule disponible dans cette agence.</p>}</div>
  {added.map(vehicleId=>{const vehicle=candidates.find(candidate=>candidate.id===vehicleId);return vehicle?<MultiVehicleTerms key={vehicle.id} vehicle={vehicle} taxFactor={factor} taxRate={sale.taxRate} taxMode={sale.taxMode} canDiscount={canDiscount} onChange={record}/>:null})}
  <div className="flex justify-end gap-2 border-t pt-3"><Button variant="outline" onClick={onClose}>Annuler</Button><Button disabled={!ready} loading={update.isPending} onClick={()=>void submit()}>Enregistrer les ajustements</Button></div>
 </div></Modal>;
};
