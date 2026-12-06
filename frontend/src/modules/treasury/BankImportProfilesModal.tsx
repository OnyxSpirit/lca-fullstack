import {useState} from 'react';
import {useBankReconciliationActions} from '../../api/treasuryHooks';
import {Button} from '../../components/ui/Button';
import {Modal} from '../../components/ui/Modal';
import {accountingCodeLabel} from '../../lib/userFacingLabels';

type Profile={id:string;bankName:string;name:string;formatType:string;validationStatus:'DRAFT'|'VALIDATED'|'DISABLED';configuration?:Record<string,unknown>|string};
const empty={bankName:'',name:'',formatType:'CSV',delimiter:'SEMICOLON',dateOrder:'DMY'};
const formats=['CSV','XLSX','PDF_TEXT','PDF_OCR','IMAGE_OCR'];
const input='w-full rounded-lg border border-slate-300 p-2 text-sm';
export function BankImportProfilesModal({open,onClose,profiles,canManage}:{open:boolean;onClose:()=>void;profiles:Profile[];canManage:boolean}){
 const actions=useBankReconciliationActions(),[editing,setEditing]=useState<Profile|null>(null),[form,setForm]=useState(empty),[error,setError]=useState('');
 const reset=()=>{setEditing(null);setForm(empty);setError('')};
 const edit=(profile:Profile)=>{const config=typeof profile.configuration==='string'?JSON.parse(profile.configuration):profile.configuration??{};setEditing(profile);setForm({bankName:profile.bankName,name:profile.name,formatType:profile.formatType,delimiter:String(config.delimiter??'SEMICOLON'),dateOrder:String(config.dateOrder??'DMY')});setError('')};
 const save=async(event:React.FormEvent)=>{event.preventDefault();try{const previous=editing?(typeof editing.configuration==='string'?JSON.parse(editing.configuration):editing.configuration??{}):{};const configuration={...previous};delete configuration.deletedAt;delete configuration.deletedBy;if(form.formatType==='CSV')configuration.delimiter=form.delimiter;else delete configuration.delimiter;configuration.dateOrder=form.dateOrder;await actions.saveProfile.mutateAsync({id:editing?.id,body:{bankName:form.bankName,name:form.name,formatType:form.formatType,configuration}});reset()}catch(reason){setError(reason instanceof Error?reason.message:'Enregistrement impossible')}};
 const status=async(id:string,value:'DRAFT'|'VALIDATED'|'DISABLED')=>{try{await actions.profileStatus.mutateAsync({id,status:value});setError('')}catch(reason){setError(reason instanceof Error?reason.message:'Changement de statut impossible')}};
 const remove=async(id:string)=>{try{await actions.deleteProfile.mutateAsync(id);setError('')}catch(reason){setError(reason instanceof Error?reason.message:'Suppression impossible')}};
 return <Modal isOpen={open} onClose={()=>{reset();onClose()}} title="Profils d’import bancaire">
  {canManage&&<form className="grid gap-3" onSubmit={save}>
   <label className="text-xs font-semibold">Banque<input required className={input} value={form.bankName} onChange={event=>setForm({...form,bankName:event.target.value})}/></label>
   <label className="text-xs font-semibold">Nom du profil<input required className={input} value={form.name} onChange={event=>setForm({...form,name:event.target.value})}/></label>
   <label className="text-xs font-semibold">Format du fichier<select className={input} value={form.formatType} onChange={event=>setForm({...form,formatType:event.target.value})}>{formats.map(format=><option key={format} value={format}>{accountingCodeLabel(format)}</option>)}</select></label>
   <label className="text-xs font-semibold">Ordre des dates<select className={input} value={form.dateOrder} onChange={event=>setForm({...form,dateOrder:event.target.value})}><option value="DMY">Jour / mois / année</option><option value="MDY">Mois / jour / année</option></select></label>
   {form.formatType==='CSV'&&<label className="text-xs font-semibold">Séparateur<select className={input} value={form.delimiter} onChange={event=>setForm({...form,delimiter:event.target.value})}><option value="SEMICOLON">Point-virgule</option><option value="COMMA">Virgule</option></select></label>}
   <div className="flex justify-end gap-2">{editing&&<Button type="button" variant="outline" onClick={reset}>Annuler la modification</Button>}<Button type="submit" loading={actions.saveProfile.isPending}>{editing?'Enregistrer les modifications':'Créer en brouillon'}</Button></div>
  </form>}
  {error&&<p role="alert" className="mt-2 rounded bg-red-50 p-2 text-xs text-red-700">{error}</p>}
  <div className="mt-3 space-y-1">{profiles.map(profile=><div key={profile.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-xs"><span><b>{profile.bankName} · {profile.name}</b><br/>{accountingCodeLabel(profile.formatType)} · {accountingCodeLabel(profile.validationStatus)}</span>{canManage&&<div className="flex gap-1">{profile.validationStatus!=='DISABLED'&&<Button size="xs" variant="outline" onClick={()=>edit(profile)}>Modifier</Button>}{profile.validationStatus==='DRAFT'&&<Button size="xs" onClick={()=>void status(profile.id,'VALIDATED')}>Valider</Button>}{profile.validationStatus!=='DISABLED'&&<Button size="xs" variant="outline" onClick={()=>void status(profile.id,'DISABLED')}>Désactiver</Button>}{profile.validationStatus==='DISABLED'&&<><Button size="xs" variant="outline" onClick={()=>void status(profile.id,'DRAFT')}>Réactiver</Button><Button size="xs" variant="danger" onClick={()=>void remove(profile.id)}>Supprimer</Button></>}</div>}</div>)}</div>
 </Modal>;
}
