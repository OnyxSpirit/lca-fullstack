import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {FrenchNativeDateField} from '../../components/common/FrenchNativeDateField';
import {Card} from '../../components/ui/Card';
import {Button} from '../../components/ui/Button';
import {apiRequest} from '../../services/apiClient';
import {useAuthStore} from '../../stores/authStore';
import {AccountingAccountSelect} from './AccountingAccountSelect';
import {formatDate} from '../../lib/utils';

type CashOption={id:string;domain:'SAV'|'PARTS';code:string;name:string};
type TransitMapping={id:string;domain:'SAV'|'PARTS';effectiveFrom:string;effectiveTo:string|null;isActive:boolean;accountingNumber:string;accountingLabel:string};
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Brazzaville'});
const input='mt-1 block min-h-10 w-full rounded-lg border px-3 py-2';

export function OperationalAccountingMappings(){
 const can=useAuthStore(s=>s.can),agencyId=useAuthStore(s=>s.currentAgency?.id),qc=useQueryClient();
 const options=useQuery({queryKey:['accounting','operational-mapping-options',agencyId],queryFn:()=>apiRequest<CashOption[]>('/accounting/mappings/operational-options'),enabled:can('accounting.mapping.view')});
 const transit=useQuery({queryKey:['accounting','transit-mappings',agencyId],queryFn:()=>apiRequest<TransitMapping[]>('/accounting/mappings/transit'),enabled:can('accounting.mapping.view')});
 const[cash,setCash]=useState({treasuryAccountId:'',accountingAccountId:'',effectiveFrom:today()});
 const[fund,setFund]=useState({domain:'SAV',accountingAccountId:'',effectiveFrom:today(),effectiveTo:''});
 const[closureDate,setClosureDate]=useState(today());
 const saveCash=useMutation({mutationFn:()=>apiRequest('/accounting/mappings',{method:'POST',body:JSON.stringify(cash)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['accounting']});setCash({...cash,treasuryAccountId:'',accountingAccountId:''})}});
 const saveFund=useMutation({mutationFn:()=>apiRequest('/accounting/mappings/transit',{method:'POST',body:JSON.stringify(fund)}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['accounting']});setFund({...fund,accountingAccountId:''})}});
 const closeFund=useMutation({mutationFn:(id:string)=>apiRequest(`/accounting/mappings/transit/${id}/close`,{method:'PATCH',body:JSON.stringify({effectiveTo:closureDate})}),onSuccess:()=>{void qc.invalidateQueries({queryKey:['accounting']})}});
 return <Card><h3 className="mb-2 font-semibold">Liaisons des caisses opérationnelles et des fonds en transit</h3>
  <p className="mb-3 text-xs text-slate-600">Ces liaisons comptables sont propres à l’agence et au service. Les caisses restent indépendantes des destinations de trésorerie centrale.</p>
  {can('accounting.mapping.manage')&&<div className="grid gap-4 lg:grid-cols-2">
   <form className="grid gap-2" onSubmit={event=>{event.preventDefault();saveCash.mutate()}}><b className="text-sm">Caisse du service</b><label className="text-xs">Caisse SAV ou Magasin<select required className={input} value={cash.treasuryAccountId} onChange={event=>setCash({...cash,treasuryAccountId:event.target.value})}><option value="">Choisir une caisse</option>{options.data?.map(item=><option key={item.id} value={item.id}>{item.domain==='SAV'?'SAV':'Magasin'} — {item.name}</option>)}</select></label><label className="text-xs">Compte comptable<AccountingAccountSelect required postableOnly classFilter="5" placeholder="Choisir un compte comptable" className={input} value={cash.accountingAccountId} onChange={accountingAccountId=>setCash({...cash,accountingAccountId})}/></label><label className="text-xs">Prise d’effet<FrenchNativeDateField required className={input} value={cash.effectiveFrom} onChange={event=>setCash({...cash,effectiveFrom:event.target.value})}/></label><Button type="submit" loading={saveCash.isPending}>Lier la caisse</Button>{saveCash.isError&&<p role="alert" className="text-xs text-red-700">{String(saveCash.error)}</p>}</form>
   <form className="grid gap-2" onSubmit={event=>{event.preventDefault();saveFund.mutate()}}><b className="text-sm">Fonds en transit</b><label className="text-xs">Service<select className={input} value={fund.domain} onChange={event=>setFund({...fund,domain:event.target.value})}><option value="SAV">SAV</option><option value="PARTS">Magasin</option></select></label><label className="text-xs">Compte comptable de transit<AccountingAccountSelect required postableOnly classFilter="5" placeholder="Choisir un compte de transit" className={input} value={fund.accountingAccountId} onChange={accountingAccountId=>setFund({...fund,accountingAccountId})}/></label><label className="text-xs">Prise d’effet<FrenchNativeDateField required className={input} value={fund.effectiveFrom} onChange={event=>setFund({...fund,effectiveFrom:event.target.value})}/></label><label className="text-xs">Fin facultative<FrenchNativeDateField className={input} value={fund.effectiveTo} onChange={event=>setFund({...fund,effectiveTo:event.target.value})}/></label><Button type="submit" loading={saveFund.isPending}>Lier le transit</Button>{saveFund.isError&&<p role="alert" className="text-xs text-red-700">{String(saveFund.error)}</p>}</form>
  </div>}
  {can('accounting.mapping.manage')&&transit.data?.some(item=>!item.effectiveTo)&&<label className="mt-3 block text-xs">Fin d’effet prospective d’une liaison<FrenchNativeDateField className={input} value={closureDate} onChange={event=>setClosureDate(event.target.value)}/></label>}
  <div className="mt-3 space-y-1 text-xs">{transit.data?.map(item=><p key={item.id}>{item.domain==='SAV'?'SAV':'Magasin'} — {item.accountingNumber} · {item.accountingLabel} · depuis le {formatDate(item.effectiveFrom)}{item.effectiveTo?` au ${formatDate(item.effectiveTo)}`:''} · {item.isActive?'Active':'Inactive'} {can('accounting.mapping.manage')&&!item.effectiveTo&&<Button size="xs" variant="outline" onClick={()=>closeFund.mutate(item.id)}>Clore à la date ci-dessus</Button>}</p>)}{transit.isSuccess&&!transit.data?.length&&<p>Aucune liaison de transit enregistrée pour cette agence.</p>}{transit.isError&&<p role="alert">Liaisons de transit indisponibles.</p>}{closeFund.isError&&<p role="alert">{String(closeFund.error)}</p>}</div>
 </Card>;
}
