import {useState} from 'react';
import {useAccountingAccount,useAccountingAccounts,type AccountingAccount} from '../../api/accountingHooks';

type Props={
  value:string;
  onChange:(id:string,account?:AccountingAccount)=>void;
  placeholder:string;
  className:string;
  name?:string;
  id?:string;
  required?:boolean;
  disabled?:boolean;
  postableOnly?:boolean;
  classFilter?:string;
  selectedLabel?:string;
};

export function AccountingAccountSelect({value,onChange,placeholder,className,name,id,required,disabled,postableOnly=false,classFilter,selectedLabel}:Props){
  const[search,setSearch]=useState(''),[page,setPage]=useState(1);
  const filters:Record<string,string>={page:String(page),pageSize:'100',search,status:'active'};
  if(postableOnly)filters.postable='true';
  if(classFilter)filters.class=classFilter;
  const accounts=useAccountingAccounts(filters),selected=useAccountingAccount(value);
  const items=accounts.data?.items??[],visibleSelected=items.some(account=>account.id===value);
  const selectionLabel=selected.data?`${selected.data.number} — ${selected.data.label}${!selected.data.isActive?' (historique inactif)':''}${postableOnly&&!selected.data.isPostable?' (historique non imputable)':''}`:selectedLabel??`Compte existant n° ${value}`;
  return <div className="min-w-0">
    <input aria-label={`Rechercher ${placeholder.toLowerCase()}`} className={className} placeholder="Rechercher par numéro ou intitulé" value={search} onChange={event=>{setSearch(event.target.value);setPage(1)}} disabled={disabled}/>
    <select id={id} name={name} aria-label={placeholder} required={required} disabled={disabled} className={className} value={value} onChange={event=>onChange(event.target.value,items.find(account=>account.id===event.target.value))}>
      <option value="">{placeholder}</option>
      {value&&!visibleSelected&&<option value={value}>{selectionLabel}</option>}
      {items.map(account=><option key={account.id} value={account.id}>{account.number} — {account.label}</option>)}
    </select>
    {accounts.isError&&<p role="alert" className="text-xs text-red-700">Chargement des comptes impossible.</p>}
    {accounts.data&&accounts.data.total>100&&<div className="flex items-center justify-between text-xs"><span>{(page-1)*100+1}–{Math.min(page*100,accounts.data.total)} sur {accounts.data.total}</span><span><button type="button" disabled={page===1} onClick={()=>setPage(page-1)}>Précédents</button> · <button type="button" disabled={page*100>=accounts.data.total} onClick={()=>setPage(page+1)}>Suivants</button></span></div>}
  </div>;
}
