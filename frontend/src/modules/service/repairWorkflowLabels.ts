import {formatDateTime} from '../../lib/utils';

const steps:Record<string,string>={OR01:'Préparation de l’ordre de réparation',OR02:'Réalisation des travaux',OR03:'Rapprochement des pièces et travaux',OR04:'Contrôle qualité',OR05:'Récapitulatif final',COMPLETED:'Terminé'};
const actions:Record<string,string>={ORDER_CREATED:'Ordre de réparation créé',TEAM_UPDATED:'Équipe mise à jour',WORK_PREPARED:'Travaux préparés',TASK_COMPLETED:'Tâche terminée',WORK_COMPLETED:'Travaux terminés',RECONCILIATION_COMPLETED:'Rapprochement des pièces terminé',QUALITY_PASSED:'Contrôle qualité validé',QUALITY_FAILED:'Contrôle qualité refusé',ORDER_FINALIZED:'Ordre de réparation finalisé'};
const detailKeys:Record<string,string>={before:'Équipe précédente',after:'Nouvelle équipe',interventionId:'Intervention',actualHours:'Heures réalisées',subtotal:'Sous-total',commercialDiscount:'Remise commerciale',deduction:'Déduction',tax:'TVA',total:'Total',taxMode:'Régime fiscal',officialArchive:'Document archivé'};
const readableValue=(item:unknown):string=>Array.isArray(item)?item.map(readableValue).join(', ')||'Aucun':item===true?'Oui':item===false?'Non':item&&typeof item==='object'?Object.entries(item).map(([key,value])=>`${detailKeys[key]??key} : ${readableValue(value)}`).join(' · '):String(item??'—');
export const repairWorkflowStepLabel=(value:string)=>steps[value]??value;
export const repairWorkflowActionLabel=(value:string)=>actions[value]??value.replaceAll('_',' ').toLocaleLowerCase('fr-FR');
export const repairWorkflowNote=(value:string|null)=>{
  if(!value?.trim())return null;
  try{
    const parsed:unknown=JSON.parse(value);
    if(parsed&&typeof parsed==='object')return readableValue(parsed);
  }catch{return value}
  return value;
};
export const repairWorkflowDate=(value:string)=>formatDateTime(value);
