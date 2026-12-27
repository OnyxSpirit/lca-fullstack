import{HttpError}from'../../shared/http-error.js';

export type NoteTableColumn={key:string;label:string;type:'TEXT'|'AMOUNT'|'NUMBER'|'PERCENT';required?:boolean;reconcileToSection?:boolean;reconcileToComparative?:boolean};
export type NoteTableRow=Record<string,string|number|null>;
export type NoteSubtable={code:string;label:string;displayOrder:number;columns:NoteTableColumn[]};

export function validateNoteSubtables(raw:unknown):NoteSubtable[]{
 if(!Array.isArray(raw)||raw.length<2||raw.length>8)throw new HttpError(422,'Grilles de note invalides');
 const tables=raw.map(item=>({code:String(item?.code??'').trim(),label:String(item?.label??'').trim(),displayOrder:Number(item?.displayOrder),columns:validateNoteTableColumns(item?.columns)}));
 if(tables.some(table=>!/^[A-Za-z0-9_-]{1,40}$/.test(table.code)||!table.label||table.label.length>160||!Number.isInteger(table.displayOrder)||table.displayOrder<0||table.displayOrder>10000)||new Set(tables.map(table=>table.code)).size!==tables.length||new Set(tables.map(table=>table.displayOrder)).size!==tables.length)throw new HttpError(422,'Grilles de note invalides');
 return tables.sort((a,b)=>a.displayOrder-b.displayOrder);
}

// Fiche récapitulative R4 du système normal SYSCOHADA révisé, guide OHADA p. 355.
// Ce catalogue décrit la structure ; aucune donnée d'entité n'y est renseignée.
export const syscohadaNormalNoteCatalog:[string,string][]=[
 ['1','Dettes garanties par des sûretés réelles'],['2','Informations obligatoires'],
 ['3A','Immobilisations brutes'],['3B','Biens pris en location acquisition'],['3C','Amortissements des immobilisations'],['3D','Plus-values et moins-values de cession'],['3E','Réévaluations effectuées'],['3F','Étalement des charges immobilisées'],
 ['4','Immobilisations financières'],['5','Actif et dettes circulants hors activités ordinaires'],['6','Stocks et en-cours'],['7','Clients'],['8','Autres créances'],['9','Titres de placement'],['10','Valeurs à encaisser'],['11','Disponibilités'],['12','Écarts de conversion et transferts de charges'],['13','Capital : valeur nominale des actions ou parts'],['14','Primes et réserves'],
 ['15A','Subventions et provisions réglementées'],['15B','Autres fonds propres'],['16A','Dettes financières et ressources assimilées'],['16B','Engagements de retraite et avantages assimilés'],['16B-bis','Engagements de retraite et avantages assimilés (complément)'],['16C','Actifs et passifs éventuels'],
 ['17','Fournisseurs d’exploitation'],['18','Dettes fiscales et sociales'],['19','Autres dettes et provisions pour risques à court terme'],['20','Banques, crédits d’escompte et de trésorerie'],['21','Chiffre d’affaires et autres produits'],['22','Achats'],['23','Transports'],['24','Services extérieurs'],['25','Impôts et taxes'],['26','Autres charges'],['27A','Charges de personnel'],['27B','Effectifs, masse salariale et personnel extérieur'],['28','Provisions et dépréciations inscrites au bilan'],['29','Charges et revenus financiers'],['30','Autres charges et produits hors activités ordinaires'],['31','Répartition du résultat et autres éléments caractéristiques des cinq derniers exercices'],['32','Production de l’exercice'],['33','Achats destinés à la production'],['34','Principaux indicateurs financiers'],['35','Informations sociales, environnementales et sociétales'],['36','Tables des codes'],
];

// Guide d'application du SYSCOHADA révisé, note 3A, p. 361.
// Il s'agit de la grille réglementaire, sans valeur ni correspondance propre à LCA.
const maturityColumns:NoteTableColumn[]=[
 {key:'rubrique',label:'Libellés',type:'TEXT'},
 {key:'anneeN',label:'Année N',type:'AMOUNT'},
 {key:'anneeN1',label:'Année N-1',type:'AMOUNT'},
 {key:'variation',label:'Variation en %',type:'PERCENT'},
 {key:'unAn',label:'Créances à un an au plus',type:'AMOUNT'},
 {key:'deuxAns',label:'Créances à plus d’un an et à deux ans au plus',type:'AMOUNT'},
 {key:'plusDeuxAns',label:'Créances à plus de deux ans',type:'AMOUNT'},
];
const comparativeColumns:NoteTableColumn[]=[
 {key:'rubrique',label:'Libellés',type:'TEXT'},
 {key:'anneeN',label:'Année N',type:'AMOUNT'},
 {key:'anneeN1',label:'Année N-1',type:'AMOUNT'},
 {key:'variation',label:'Variation en %',type:'PERCENT'},
];
const debtMaturityColumns:NoteTableColumn[]=[
 {key:'rubrique',label:'Libellés',type:'TEXT'},
 {key:'anneeN',label:'Année N',type:'AMOUNT'},
 {key:'anneeN1',label:'Année N-1',type:'AMOUNT'},
 {key:'variation',label:'Variation en %',type:'PERCENT'},
 {key:'unAn',label:'Dettes à un an au plus',type:'AMOUNT'},
 {key:'deuxAns',label:'Dettes à plus d’un an et à deux ans au plus',type:'AMOUNT'},
 {key:'plusDeuxAns',label:'Dettes à plus de deux ans',type:'AMOUNT'},
];
const debtMaturityWithAbsoluteColumns:NoteTableColumn[]=[
 ...debtMaturityColumns.slice(0,3),
 {key:'variationAbsolue',label:'Variation en valeur absolue',type:'AMOUNT'},
 ...debtMaturityColumns.slice(3),
];
export const syscohadaNormalNoteTablePresets:Readonly<Record<string,NoteTableColumn[]>>={
 '1':[
  {key:'rubrique',label:'Libellés',type:'TEXT'},
  {key:'note',label:'Note',type:'TEXT',required:false},
  {key:'montantBrut',label:'Montant brut',type:'AMOUNT'},
  {key:'hypotheques',label:'Hypothèques',type:'TEXT',required:false},
  {key:'nantissements',label:'Nantissements',type:'TEXT',required:false},
  {key:'gagesAutres',label:'Gages et autres sûretés',type:'TEXT',required:false},
 ],
 '3A':[
  {key:'rubrique',label:'Rubriques',type:'TEXT'},
  {key:'brutOuverture',label:'Montant brut à l’ouverture de l’exercice',type:'AMOUNT'},
  {key:'acquisitions',label:'Acquisitions, apports et créations',type:'AMOUNT'},
  {key:'virementsAugmentation',label:'Virements de poste à poste (augmentations)',type:'AMOUNT'},
  {key:'reevaluation',label:'Réévaluation de l’exercice',type:'AMOUNT'},
  {key:'cessions',label:'Cessions, scissions et hors service',type:'AMOUNT'},
  {key:'virementsDiminution',label:'Virements de poste à poste (diminutions)',type:'AMOUNT'},
  {key:'brutCloture',label:'Montant brut à la clôture de l’exercice',type:'AMOUNT'},
 ],
 '3B':[
  {key:'rubrique',label:'Libellés',type:'TEXT'},
  {key:'natureContrat',label:'Nature du contrat (I : immobilier ; M : mobilier ; A : autre)',type:'TEXT',required:false},
  {key:'brutOuverture',label:'Montant brut à l’ouverture de l’exercice',type:'AMOUNT'},
  {key:'acquisitions',label:'Acquisitions, apports et créations',type:'AMOUNT'},
  {key:'virementsAugmentation',label:'Virements de poste à poste (augmentations)',type:'AMOUNT'},
  {key:'reevaluation',label:'Réévaluation de l’exercice',type:'AMOUNT'},
  {key:'cessions',label:'Cessions, scissions et hors service',type:'AMOUNT'},
  {key:'virementsDiminution',label:'Virements de poste à poste (diminutions)',type:'AMOUNT'},
  {key:'brutCloture',label:'Montant brut à la clôture de l’exercice',type:'AMOUNT'},
 ],
 '3C':[
  {key:'rubrique',label:'Rubriques',type:'TEXT'},
  {key:'amortissementOuverture',label:'Amortissements cumulés à l’ouverture',type:'AMOUNT'},
  {key:'dotations',label:'Dotations de l’exercice',type:'AMOUNT'},
  {key:'sorties',label:'Amortissements des éléments sortis de l’actif',type:'AMOUNT'},
  {key:'amortissementCloture',label:'Amortissements cumulés à la clôture',type:'AMOUNT'},
 ],
 '3D':[
  {key:'rubrique',label:'Rubriques',type:'TEXT'},
  {key:'montantBrut',label:'Montant brut',type:'AMOUNT'},
  {key:'amortissements',label:'Amortissements pratiqués',type:'AMOUNT'},
  {key:'valeurNette',label:'Valeur comptable nette',type:'AMOUNT'},
  {key:'prixCession',label:'Prix de cession',type:'AMOUNT'},
  {key:'plusMoinsValue',label:'Plus-value ou moins-value',type:'AMOUNT'},
 ],
 '3E':[
  {key:'rubrique',label:'Éléments réévalués par poste du bilan',type:'TEXT'},
  {key:'coutHistorique',label:'Montant des coûts historiques',type:'AMOUNT'},
  {key:'ecartReevaluation',label:'Écarts et provisions spéciales de réévaluation',type:'AMOUNT'},
 ],
 '4':maturityColumns,
 '6':[
  {key:'rubrique',label:'Libellés',type:'TEXT'},
  {key:'anneeN',label:'Année N',type:'AMOUNT'},
  {key:'anneeN1',label:'Année N-1',type:'AMOUNT'},
  {key:'variationAbsolue',label:'Variation de stock en valeur absolue',type:'AMOUNT'},
  {key:'variation',label:'Variation en %',type:'PERCENT'},
 ],
 '7':maturityColumns,
 '8':maturityColumns,
 '9':comparativeColumns,
 '10':comparativeColumns,
 '11':comparativeColumns,
 '13':[
  {key:'nom',label:'Nom et prénom',type:'TEXT'},
  {key:'nationalite',label:'Nationalité',type:'TEXT',required:false},
  {key:'nature',label:'Nature des actions ou parts',type:'TEXT',required:false},
  {key:'nombre',label:'Nombre',type:'NUMBER'},
  {key:'montantTotal',label:'Montant total',type:'AMOUNT'},
  {key:'cessions',label:'Cessions ou remboursements de l’exercice',type:'AMOUNT'},
 ],
 '14':[
  {key:'rubrique',label:'Libellés',type:'TEXT'},
  {key:'anneeN',label:'Année N',type:'AMOUNT'},
  {key:'anneeN1',label:'Année N-1',type:'AMOUNT'},
  {key:'variationAbsolue',label:'Variation en valeur absolue',type:'AMOUNT'},
 ],
 '15A':[
  {key:'rubrique',label:'Libellés',type:'TEXT'},
  {key:'note',label:'Note',type:'TEXT',required:false},
  {key:'anneeN',label:'Année N',type:'AMOUNT'},
  {key:'anneeN1',label:'Année N-1',type:'AMOUNT'},
  {key:'variationAbsolue',label:'Variation en valeur absolue',type:'AMOUNT'},
  {key:'variation',label:'Variation en %',type:'PERCENT'},
  {key:'regimeFiscal',label:'Régime fiscal',type:'TEXT',required:false},
  {key:'echeances',label:'Échéances',type:'TEXT',required:false},
 ],
 '15B':[
  {key:'rubrique',label:'Libellés',type:'TEXT'},
  {key:'note',label:'Note',type:'TEXT',required:false},
  {key:'anneeN',label:'Année N',type:'AMOUNT'},
  {key:'anneeN1',label:'Année N-1',type:'AMOUNT'},
  {key:'variationAbsolue',label:'Variation en valeur absolue',type:'AMOUNT'},
  {key:'variation',label:'Variation en %',type:'PERCENT'},
  {key:'echeances',label:'Échéances',type:'TEXT',required:false},
 ],
 '16A':debtMaturityWithAbsoluteColumns,
 '16C':comparativeColumns,
 '17':debtMaturityColumns,
 '18':debtMaturityWithAbsoluteColumns,
 '19':debtMaturityWithAbsoluteColumns,
 '20':comparativeColumns,
 '21':comparativeColumns,
 '22':comparativeColumns,
 '23':comparativeColumns,
 '24':comparativeColumns,
 '25':comparativeColumns,
 '26':comparativeColumns,
 '27A':comparativeColumns,
 '27B':[
  {key:'code',label:'Code',type:'TEXT'},
  {key:'qualification',label:'Qualification',type:'TEXT'},
  {key:'effectifNationauxM',label:'Effectif nationaux hommes',type:'NUMBER'},
  {key:'effectifNationauxF',label:'Effectif nationaux femmes',type:'NUMBER'},
  {key:'effectifOhadaM',label:'Effectif autres États OHADA hommes',type:'NUMBER'},
  {key:'effectifOhadaF',label:'Effectif autres États OHADA femmes',type:'NUMBER'},
  {key:'effectifHorsM',label:'Effectif hors OHADA hommes',type:'NUMBER'},
  {key:'effectifHorsF',label:'Effectif hors OHADA femmes',type:'NUMBER'},
  {key:'effectifTotal',label:'Effectif total',type:'NUMBER'},
  {key:'salaireNationauxM',label:'Masse salariale nationaux hommes',type:'AMOUNT'},
  {key:'salaireNationauxF',label:'Masse salariale nationaux femmes',type:'AMOUNT'},
  {key:'salaireOhadaM',label:'Masse salariale autres États OHADA hommes',type:'AMOUNT'},
  {key:'salaireOhadaF',label:'Masse salariale autres États OHADA femmes',type:'AMOUNT'},
  {key:'salaireHorsM',label:'Masse salariale hors OHADA hommes',type:'AMOUNT'},
  {key:'salaireHorsF',label:'Masse salariale hors OHADA femmes',type:'AMOUNT'},
  {key:'salaireTotal',label:'Masse salariale totale',type:'AMOUNT'},
 ],
 '28':[
  {key:'rubrique',label:'Nature',type:'TEXT'},
  {key:'ouverture',label:'Provisions à l’ouverture de l’exercice',type:'AMOUNT'},
  {key:'dotationExploitation',label:'Dotations d’exploitation',type:'AMOUNT'},
  {key:'dotationFinanciere',label:'Dotations financières',type:'AMOUNT'},
  {key:'dotationHao',label:'Dotations hors activités ordinaires',type:'AMOUNT'},
  {key:'repriseExploitation',label:'Reprises d’exploitation',type:'AMOUNT'},
  {key:'repriseFinanciere',label:'Reprises financières',type:'AMOUNT'},
  {key:'repriseHao',label:'Reprises hors activités ordinaires',type:'AMOUNT'},
  {key:'cloture',label:'Provisions à la clôture de l’exercice',type:'AMOUNT'},
 ],
 '29':comparativeColumns,
 '30':comparativeColumns,
 '32':[
  {key:'produit',label:'Désignation du produit',type:'TEXT'},
  {key:'unite',label:'Unité de quantité choisie',type:'TEXT',required:false},
  {key:'paysQuantite',label:'Production vendue dans le pays — quantité',type:'NUMBER'},
  {key:'paysValeur',label:'Production vendue dans le pays — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'ohadaQuantite',label:'Production vendue dans les autres pays OHADA — quantité',type:'NUMBER'},
  {key:'ohadaValeur',label:'Production vendue dans les autres pays OHADA — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'horsOhadaQuantite',label:'Production vendue hors OHADA — quantité',type:'NUMBER'},
  {key:'horsOhadaValeur',label:'Production vendue hors OHADA — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'immobiliseeQuantite',label:'Production immobilisée — quantité',type:'NUMBER'},
  {key:'immobiliseeValeur',label:'Production immobilisée — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'stockOuvertureQuantite',label:'Stock à l’ouverture — quantité',type:'NUMBER'},
  {key:'stockOuvertureValeur',label:'Stock à l’ouverture — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'stockClotureQuantite',label:'Stock à la clôture — quantité',type:'NUMBER'},
  {key:'stockClotureValeur',label:'Stock à la clôture — valeur (milliers de FCFA)',type:'NUMBER'},
 ],
 '33':[
  {key:'matiere',label:'Désignation des matières et produits',type:'TEXT'},
  {key:'unite',label:'Unité de quantité choisie',type:'TEXT',required:false},
  {key:'etatQuantite',label:'Produits de l’État — quantité',type:'NUMBER'},
  {key:'etatValeur',label:'Produits de l’État — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'importeEtatQuantite',label:'Produits importés achetés dans l’État — quantité',type:'NUMBER'},
  {key:'importeEtatValeur',label:'Produits importés achetés dans l’État — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'importeHorsQuantite',label:'Produits importés achetés hors de l’État — quantité',type:'NUMBER'},
  {key:'importeHorsValeur',label:'Produits importés achetés hors de l’État — valeur (milliers de FCFA)',type:'NUMBER'},
  {key:'variationStocks',label:'Variation des stocks (milliers de FCFA)',type:'NUMBER'},
 ],
};

// Note 5, guide OHADA p. 366 : deux grilles séparées sous un même numéro de note.
const note5Columns=comparativeColumns;
const fiveYears=(type:'AMOUNT'|'NUMBER'):NoteTableColumn[]=>[
 {key:'rubrique',label:'Nature des indications',type:'TEXT'},
 {key:'anneeN',label:'Exercice N',type},
 {key:'anneeN1',label:'Exercice N-1',type},
 {key:'anneeN2',label:'Exercice N-2',type},
 {key:'anneeN3',label:'Exercice N-3',type},
 {key:'anneeN4',label:'Exercice N-4',type},
];
export const syscohadaNormalNoteSubtablePresets:Readonly<Record<string,NoteSubtable[]>>={
 // Note 1, modèle du système normal : sûretés réelles et engagements financiers distincts.
 '1':[
  {code:'SURETES',label:'Dettes garanties par des sûretés réelles',displayOrder:1,columns:syscohadaNormalNoteTablePresets['1']!},
  {code:'ENGAGEMENTS',label:'Engagements financiers donnés et reçus',displayOrder:2,columns:[
   {key:'rubrique',label:'Libellés',type:'TEXT'},
   {key:'donnes',label:'Engagements donnés',type:'AMOUNT'},
   {key:'recus',label:'Engagements reçus',type:'AMOUNT'},
  ]},
 ],
 // DSF du système normal, notes 16B et 16B bis, pp. 36 et 38 du PDF.
 '16B':[
  {code:'HYPOTHESES',label:'Hypothèses actuarielles',displayOrder:1,columns:[
   {key:'rubrique',label:'Libellés',type:'TEXT'},
   {key:'anneeN',label:'Exercice N',type:'PERCENT'},
   {key:'anneeN1',label:'Exercice N-1',type:'PERCENT'},
  ]},
  {code:'ENGAGEMENT',label:'Variation de l’engagement de retraite',displayOrder:2,columns:[
   {key:'rubrique',label:'Libellés',type:'TEXT'},
   {key:'anneeN',label:'Exercice N',type:'AMOUNT'},
   {key:'anneeN1',label:'Exercice N-1',type:'AMOUNT'},
  ]},
  {code:'SENSIBILITE',label:'Analyse de sensibilité des hypothèses actuarielles',displayOrder:3,columns:[
   {key:'rubrique',label:'Libellés',type:'TEXT'},
   {key:'hausseN',label:'Exercice N — augmentation',type:'NUMBER'},
   {key:'baisseN',label:'Exercice N — diminution',type:'NUMBER'},
   {key:'hausseN1',label:'Exercice N-1 — augmentation',type:'NUMBER'},
   {key:'baisseN1',label:'Exercice N-1 — diminution',type:'NUMBER'},
  ]},
 ],
 '16B-bis':[
  {code:'REGIMES',label:'Actif ou passif net comptabilisé au titre des régimes financés',displayOrder:1,columns:[
   {key:'rubrique',label:'Libellés',type:'TEXT'},
   {key:'anneeN',label:'Exercice N',type:'AMOUNT'},
   {key:'anneeN1',label:'Exercice N-1',type:'AMOUNT'},
  ]},
  {code:'ACTIFS',label:'Valeur actuelle des actifs du régime',displayOrder:2,columns:[
   {key:'rubrique',label:'Libellés',type:'TEXT'},
   {key:'rendementN',label:'Exercice N — rendement attendu',type:'NUMBER'},
   {key:'justeValeurN',label:'Exercice N — juste valeur des actifs',type:'AMOUNT'},
   {key:'rendementN1',label:'Exercice N-1 — rendement attendu',type:'NUMBER'},
   {key:'justeValeurN1',label:'Exercice N-1 — juste valeur des actifs',type:'AMOUNT'},
  ]},
 ],
 '5':[
  {code:'ACTIF_HAO',label:'Actif circulant hors activités ordinaires',displayOrder:1,columns:note5Columns},
  {code:'DETTES_HAO',label:'Dettes circulantes hors activités ordinaires',displayOrder:2,columns:note5Columns},
 ],
 '12':[
  {code:'CONVERSION',label:'Écarts de conversion',displayOrder:1,columns:[
   {key:'rubrique',label:'Libellés',type:'TEXT'},
   {key:'devise',label:'Devise',type:'TEXT'},
   {key:'montantDevise',label:'Montant en devises',type:'NUMBER'},
   {key:'coursAcquisition',label:'Cours à l’acquisition',type:'NUMBER'},
   {key:'coursCloture',label:'Cours au 31/12/N',type:'NUMBER'},
   {key:'variationAbsolue',label:'Variation en valeur absolue (FCFA)',type:'AMOUNT'},
  ]},
  {code:'TRANSFERTS',label:'Transferts de charges',displayOrder:2,columns:comparativeColumns},
 ],
 '13':[
  {code:'CAPITAL',label:'Valeur nominale et capital',displayOrder:1,columns:[
   {key:'rubrique',label:'Libellé',type:'TEXT'},
   {key:'montant',label:'Montant en FCFA',type:'AMOUNT'},
  ]},
  {code:'DETENTEURS',label:'Détenteurs des actions ou parts',displayOrder:2,columns:syscohadaNormalNoteTablePresets['13']!},
 ],
 '31':[
  {code:'CAPITAL',label:'Structure du capital à la clôture — montants',displayOrder:1,columns:fiveYears('AMOUNT')},
  {code:'ACTIONS',label:'Structure du capital à la clôture — nombres d’actions',displayOrder:2,columns:fiveYears('NUMBER')},
  {code:'RESULTATS',label:'Opérations et résultats de l’exercice',displayOrder:3,columns:fiveYears('AMOUNT')},
  {code:'DISTRIBUTIONS',label:'Résultats et dividendes distribués',displayOrder:4,columns:fiveYears('AMOUNT')},
  {code:'EFFECTIFS',label:'Personnel et politique salariale — effectifs moyens',displayOrder:5,columns:fiveYears('NUMBER')},
  {code:'SALAIRES',label:'Personnel et politique salariale — montants',displayOrder:6,columns:fiveYears('AMOUNT')},
 ],
 '34':[
  {code:'INDICATEURS',label:'Activité, autofinancement, structure financière et trésorerie (milliers de FCFA)',displayOrder:1,columns:[
   {key:'rubrique',label:'Indicateur',type:'TEXT'},
   {key:'anneeN',label:'Année N (milliers de FCFA)',type:'NUMBER'},
   {key:'anneeN1',label:'Année N-1 (milliers de FCFA)',type:'NUMBER'},
   {key:'variation',label:'Variation en %',type:'PERCENT'},
  ]},
  {code:'RENTABILITE',label:'Analyse de la rentabilité',displayOrder:2,columns:[
   {key:'rubrique',label:'Indicateur',type:'TEXT'},
   {key:'anneeN',label:'Année N en %',type:'PERCENT'},
   {key:'anneeN1',label:'Année N-1 en %',type:'PERCENT'},
   {key:'variationPoints',label:'Variation en points',type:'NUMBER'},
  ]},
 ],
};

export function validateSyscohadaCapitalNote(tables:Map<string,NoteTableRow[]>):void{
 const capital=tables.get('CAPITAL'),holders=tables.get('DETENTEURS');if(!capital||!holders)return;
 const labels=['Valeur nominale','Capital non appelé','Capital présenté'];
 if(capital.length!==labels.length||capital.some((row,index)=>row.rubrique!==labels[index]||typeof row.montant!=='number'||row.montant<0))throw new HttpError(422,'Note 13 : valeur nominale et capital incomplets');
 const nominal=Number(capital[0]!.montant),uncalled=Number(capital[1]!.montant),reported=Number(capital[2]!.montant);
 if(nominal<=0)throw new HttpError(422,'Note 13 : valeur nominale positive requise');
 let subscribed=0,uncalledRow=false;
 for(const row of holders){
  const count=row.nombre,amount=row.montantTotal;
  if(count==null){if(uncalledRow||row.nom!=='Apporteurs, capital non appelé'||Math.abs(Number(amount??0)-uncalled)>0.005)throw new HttpError(422,'Note 13 : capital non appelé incohérent');uncalledRow=true;continue}
  if(typeof count!=='number'||!Number.isInteger(count)||count<0||typeof amount!=='number'||Math.abs(amount-count*nominal)>0.005)throw new HttpError(422,'Note 13 : nombre de parts et valeur nominale incohérents');
  subscribed+=amount;
 }
 if(subscribed<=0||uncalled>0&&!uncalledRow||Math.abs(subscribed-uncalled-reported)>0.005)throw new HttpError(422,'Note 13 : capital présenté non concordant');
}

export function validateNoteTableColumns(raw:unknown):NoteTableColumn[]{
 if(!Array.isArray(raw)||raw.length<2||raw.length>16)throw new HttpError(422,'Colonnes du tableau de note invalides');
 const columns:NoteTableColumn[]=raw.map(item=>({key:String(item?.key??'').trim(),label:String(item?.label??'').trim(),type:item?.type,...(item?.required===false?{required:false}:{}),...(item?.reconcileToSection===true?{reconcileToSection:true}:{}),...(item?.reconcileToComparative===true?{reconcileToComparative:true}:{})}));
 if(columns.some(column=>!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(column.key)||!column.label||column.label.length>120||!['TEXT','AMOUNT','NUMBER','PERCENT'].includes(column.type))||new Set(columns.map(column=>column.key)).size!==columns.length)throw new HttpError(422,'Colonnes du tableau de note invalides');
 if(!columns.some(column=>column.type==='TEXT'))throw new HttpError(422,'Le tableau de note exige une colonne de libellé');
 if(columns.filter(column=>column.reconcileToSection).length>1||columns.filter(column=>column.reconcileToComparative).length>1||columns.some(column=>(column.reconcileToSection||column.reconcileToComparative)&&column.type!=='AMOUNT'||column.reconcileToSection&&column.reconcileToComparative))throw new HttpError(422,'Le rapprochement de note exige une colonne de montant distincte par exercice');
 return columns;
}

export function validateNoteTableRows(raw:unknown,columns:NoteTableColumn[]):NoteTableRow[]{
 if(!Array.isArray(raw)||raw.length<1||raw.length>200)throw new HttpError(422,'Lignes du tableau de note invalides');
 const rows=raw.map(item=>{if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).length!==columns.length)throw new HttpError(422,'Ligne du tableau de note invalide');const row:NoteTableRow={};for(const column of columns){if(!Object.hasOwn(item,column.key))throw new HttpError(422,'Valeur de tableau de note manquante');const value=item[column.key];if(column.type==='TEXT'){if(typeof value!=='string'||column.required!==false&&!value.trim()||value.length>500)throw new HttpError(422,'Libellé de tableau de note invalide');row[column.key]=value.trim()}else if(value==null||value===''){row[column.key]=null}else if(typeof value==='number'&&Number.isFinite(value)){row[column.key]=value}else throw new HttpError(422,'Montant de tableau de note invalide')}return row});
 const numeric=columns.filter(column=>column.type!=='TEXT');
 if(numeric.length&&!rows.some(row=>numeric.some(column=>row[column.key]!=null)))throw new HttpError(422,'Tableau de note chiffrée sans valeur renseignée');
 return rows;
}

export function validateSyscohadaNoteTable(code:string,columns:NoteTableColumn[],rows:NoteTableRow[]):void{
 if(!['3A','3B','3C','3D','4','6','7','8','9','10','11','14','15A','15B','16A','16C','17','18','19','20','21','22','23','24','25','26','27A','27B','28','29','30','32','33'].includes(code)||columns.map(column=>column.key).join('|')!==syscohadaNormalNoteTablePresets[code]?.map(column=>column.key).join('|'))return;
 for(const row of rows){
  const value=(key:string)=>Number(row[key]??0);
  if(code==='3B'&&row.natureContrat&&!['I','M','A'].includes(String(row.natureContrat)))throw new HttpError(422,`Note 3B : nature du contrat invalide pour ${String(row.rubrique)}`);
  if(code==='27B'){
   const counts=['effectifNationauxM','effectifNationauxF','effectifOhadaM','effectifOhadaF','effectifHorsM','effectifHorsF'];
   const wages=['salaireNationauxM','salaireNationauxF','salaireOhadaM','salaireOhadaF','salaireHorsM','salaireHorsF'];
   if([...counts,'effectifTotal'].some(key=>row[key]!=null&&(!Number.isInteger(value(key))||value(key)<0))||Math.abs(value('effectifTotal')-counts.reduce((sum,key)=>sum+value(key),0))>0.005||wages.some(key=>row[key]!=null&&value(key)<0)||row.salaireTotal!=null&&Math.abs(value('salaireTotal')-wages.reduce((sum,key)=>sum+value(key),0))>0.005)throw new HttpError(422,`Note 27B : effectifs ou masse salariale incohérents pour ${String(row.qualification)}`);
   continue;
  }
  if(code==='32'||code==='33')continue;
  if(code==='28'){
   if(Math.abs(value('cloture')-(value('ouverture')+value('dotationExploitation')+value('dotationFinanciere')+value('dotationHao')-value('repriseExploitation')-value('repriseFinanciere')-value('repriseHao')))>0.005)throw new HttpError(422,`Note 28 : la clôture ne concorde pas avec les mouvements de ${String(row.rubrique)}`);
   continue;
  }
  if(['4','6','7','8','9','10','11','14','15A','15B','16A','16C','17','18','19','20','21','22','23','24','25','26','27A','29','30'].includes(code)){
   const prior=value('anneeN1');
   if(['6','15A','15B','16A','18','19'].includes(code)&&row.variationAbsolue!=null&&row.anneeN!=null&&row.anneeN1!=null&&Math.abs(value('variationAbsolue')-(value('anneeN')-prior))>0.005)throw new HttpError(422,`Note ${code} : la variation absolue ne concorde pas avec les exercices de ${String(row.rubrique)}`);
   if(row.variation!=null&&row.anneeN!=null&&row.anneeN1!=null&&prior!==0&&(!['21','22','23','24','25','26','27A','29','30'].includes(code)||value('anneeN')>=0&&prior>=0)&&Math.abs(value('variation')-100*(value('anneeN')-prior)/Math.abs(prior))>0.51)throw new HttpError(422,`Note ${code} : la variation ne concorde pas avec les exercices de ${String(row.rubrique)}`);
   if(!['4','16A','17','18','19'].includes(code))continue;
   const maturities=['unAn','deuxAns','plusDeuxAns'];
   if(maturities.some(key=>row[key]!=null)&&Math.abs(value('anneeN')-maturities.reduce((sum,key)=>sum+value(key),0))>0.005)throw new HttpError(422,`Note ${code} : les échéances ne concordent pas avec le montant de ${String(row.rubrique)}`);
   continue;
  }
  const checks=code==='3A'||code==='3B'?[['brutCloture',value('brutOuverture')+value('acquisitions')+value('virementsAugmentation')+value('reevaluation')-value('cessions')-value('virementsDiminution')]]:code==='3C'?[['amortissementCloture',value('amortissementOuverture')+value('dotations')-value('sorties')]]:[['valeurNette',value('montantBrut')-value('amortissements')],['plusMoinsValue',value('prixCession')-value('valeurNette')]];
  if(checks.some(([key,expected])=>Math.abs(value(String(key))-Number(expected))>0.005))throw new HttpError(422,`Note ${code} : les montants calculés ne concordent pas avec les mouvements de ${String(row.rubrique)}`);
 }
 if(code==='27B'){
  const totalRows=rows.filter(row=>String(row.code).trim().toUpperCase()==='YE');
  if(totalRows.length){
   const categories=['YA','YB','YC','YD'];
   const details=categories.map(category=>rows.filter(row=>String(row.code).trim().toUpperCase()===category));
   if(totalRows.length!==1||details.some(group=>group.length!==1))throw new HttpError(422,'Note 27B : catégories et total (1) incomplets ou dupliqués');
   for(const column of columns.filter(column=>column.type!=='TEXT')){
    const key=column.key,total=totalRows[0]![key];
    const expected=details.reduce((sum,group)=>sum+Number(group[0]![key]??0),0);
    if(total==null||Math.abs(Number(total)-expected)>0.005)throw new HttpError(422,`Note 27B : total (1) incohérent pour ${column.label}`);
   }
  }
  const countKeys=['effectifNationauxM','effectifNationauxF','effectifOhadaM','effectifOhadaF','effectifHorsM','effectifHorsF','effectifTotal'];
  const byCode=(rowCode:string)=>rows.filter(row=>String(row.code).trim().toUpperCase()===rowCode);
  for(const [totalCode,categories] of [['YL',['YH','YI','YJ','YK']],['YO',['YE','YL']]] as const){
   const total=byCode(totalCode);if(!total.length)continue;
   const details=categories.map(category=>byCode(category));
   if(total.length!==1||details.some(group=>group.length!==1))throw new HttpError(422,`Note 27B : catégories et total ${totalCode} incomplets ou dupliqués`);
   for(const key of countKeys){const actual=total[0]![key],expected=details.reduce((sum,group)=>sum+Number(group[0]![key]??0),0);if(actual==null||Math.abs(Number(actual)-expected)>0.005)throw new HttpError(422,`Note 27B : total ${totalCode} incohérent pour ${key}`)}
  }
 }
 if(code==='28'){
  const label=(row:NoteTableRow)=>String(row.rubrique).trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(rows.filter(row=>label(row)==='TOTAL').length>1||rows.filter(row=>label(row).startsWith('TOTAL : CHARGES POUR DEPRECIATIONS')).length>1||rows.filter(row=>label(row).startsWith('TOTAL PROVISIONS ET DEPRECIATIONS')).length>1)throw new HttpError(422,'Note 28 : sous-totaux ou total général dupliqués');
  const positions=[rows.findIndex(row=>label(row)==='TOTAL'),rows.findIndex(row=>label(row).startsWith('TOTAL : CHARGES POUR DEPRECIATIONS')),rows.findIndex(row=>label(row).startsWith('TOTAL PROVISIONS ET DEPRECIATIONS'))] as const;
  if(positions[0]>=0||positions[1]>=0||positions[2]>=0){
   if(positions[0]<1||positions[1]>=0&&positions[1]<=positions[0]||positions[2]>=0&&(positions[1]<0||positions[2]<=positions[1]||positions[2]!==rows.length-1))throw new HttpError(422,'Note 28 : sous-totaux et total général incomplets ou mal ordonnés');
   for(const [index,position] of positions.entries()){
    if(position<0)continue;
    const details=index===2?[rows[positions[0]!]!,rows[positions[1]!]!]:rows.slice(index===0?0:positions[0]!+1,position);
    if(!details.length)throw new HttpError(422,'Note 28 : groupe de total sans détail');
    for(const column of columns.filter(column=>column.type!=='TEXT')){
     const key=column.key,actual=rows[position]![key],expected=details.reduce((sum,row)=>sum+Number(row[key]??0),0);
     if(actual==null||Math.abs(Number(actual)-expected)>0.005)throw new HttpError(422,`Note 28 : total incohérent pour ${column.label}`);
    }
   }
  }
 }
 if(code==='29'||code==='30'){
  const normalize=(row:NoteTableRow)=>String(row.rubrique).trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
  const labels=code==='29'?['SOUS TOTAL : FRAIS FINANCIERS','SOUS TOTAL : REVENUS FINANCIERS']:['SOUS TOTAL : AUTRES PRODUITS HAO'];
  const subtotals=rows.map((row,index)=>normalize(row).startsWith('SOUS TOTAL')?index:-1).filter(index=>index>=0);
  if(subtotals.length){
   if(subtotals.length>labels.length||subtotals.some((index,position)=>normalize(rows[index]!)!==labels[position]))throw new HttpError(422,`Note ${code} : sous-totaux dupliqués ou mal ordonnés`);
   let start=0;
   for(const index of subtotals){
    if(index===start)throw new HttpError(422,`Note ${code} : sous-total sans détail`);
    for(const key of ['anneeN','anneeN1']){
     const details=rows.slice(start,index),actual=rows[index]![key],expected=details.reduce((sum,row)=>sum+Number(row[key]??0),0);
     if(details.some(row=>row[key]!=null)?actual==null||Math.abs(Number(actual)-expected)>0.005:actual!=null&&Math.abs(Number(actual))>0.005)throw new HttpError(422,`Note ${code} : sous-total incohérent pour ${key}`);
    }
    start=index+1;
   }
  }
 }
 if(code==='32'||code==='33'){
  const labelKey=code==='32'?'produit':'matiere';
  const totalRows=rows.filter(row=>String(row[labelKey]).trim().toUpperCase()==='TOTAL');
  if(totalRows.length){
   if(totalRows.length!==1||rows[rows.length-1]!==totalRows[0])throw new HttpError(422,`Note ${code} : ligne TOTAL dupliquée ou mal placée`);
   for(const column of columns.filter(column=>column.type!=='TEXT')){
    const expected=rows.slice(0,-1).reduce((sum,row)=>sum+Number(row[column.key]??0),0);
    const actual=totalRows[0]![column.key];
    if(actual==null||Math.abs(Number(actual)-expected)>0.005)throw new HttpError(422,`Note ${code} : TOTAL incohérent pour ${column.label}`);
   }
  }
 }
}

export function validateSyscohadaRequiredTotals(code:string,columns:NoteTableColumn[],rows:NoteTableRow[]):void{
 if(!['27B','28','29','30','32','33'].includes(code)||columns.map(column=>column.key).join('|')!==syscohadaNormalNoteTablePresets[code]?.map(column=>column.key).join('|'))return;
 const normalize=(value:unknown)=>String(value??'').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
 const labels=code==='27B'?['YE','YL','YO']:code==='28'?['TOTAL','TOTAL : CHARGES POUR DEPRECIATIONS','TOTAL PROVISIONS ET DEPRECIATIONS']:code==='29'?['SOUS TOTAL : FRAIS FINANCIERS','SOUS TOTAL : REVENUS FINANCIERS']:code==='30'?['SOUS TOTAL : AUTRES PRODUITS HAO']:['TOTAL'];
 const key=code==='27B'?'code':code==='32'?'produit':code==='33'?'matiere':'rubrique';
 const matches=(row:NoteTableRow,label:string)=>{const value=normalize(row[key]);return code==='28'&&label!=='TOTAL'?value.startsWith(label):value===label};
 const positions=labels.map(label=>rows.findIndex(row=>matches(row,label)));
 if(positions.some((position,index)=>position<1||index>0&&position<=positions[index-1]!)||positions[positions.length-1]!==rows.length-1||labels.some(label=>rows.filter(row=>matches(row,label)).length!==1))throw new HttpError(409,`Note ${code} : totaux requis avant validation`);
 validateSyscohadaNoteTable(code,columns,rows);
}

export function validateSyscohadaFinancialProfitability(tables:Map<string,NoteTableRow[]>):void{
 const indicators=tables.get('INDICATEURS')??[],profitability=tables.get('RENTABILITE')??[];
 const normalize=(value:unknown)=>String(value??'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’]/g,"'");
 const financial=profitability.filter(row=>normalize(row.rubrique).includes('RENTABILITE FINANCIERE'));
 if(!financial.length)return;
 const result=indicators.filter(row=>normalize(row.rubrique).trim()==='RESULTAT NET');
 const equity=indicators.filter(row=>normalize(row.rubrique).includes('CAPITAUX PROPRES ET RESSOURCES ASSIMILEES'));
 if(financial.length!==1||result.length!==1||equity.length!==1)throw new HttpError(409,'Note 34 : sources de rentabilité financière manquantes ou dupliquées');
 for(const key of ['anneeN','anneeN1']){
  const actual=financial[0]![key],net=result[0]![key],capital=equity[0]![key];
  if(actual==null||net==null||capital==null||Number(capital)===0||Math.abs(Number(actual)-100*Number(net)/Number(capital))>0.51)throw new HttpError(409,`Note 34 : rentabilité financière incohérente pour ${key}`);
 }
}

export function validateSyscohadaNoteSubtable(noteCode:string,tableCode:string,columns:NoteTableColumn[],rows:NoteTableRow[]):void{
 if(noteCode==='34'&&tableCode==='INDICATEURS'&&columns.map(column=>column.key).join('|')===syscohadaNormalNoteSubtablePresets['34']?.[0]?.columns.map(column=>column.key).join('|')){
  const normalized=(value:string)=>value.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’]/g,"'");
  const find=(label:string)=>rows.filter(row=>normalized(String(row.rubrique)).includes(normalized(label)));
  for(const row of rows)if(row.variation!=null){
   if(row.anneeN==null||row.anneeN1==null||Number(row.anneeN1)===0||Math.abs(Number(row.variation)-100*(Number(row.anneeN)-Number(row.anneeN1))/Number(row.anneeN1))>0.51)throw new HttpError(422,`Note 34 : variation en pourcentage incohérente pour ${String(row.rubrique)}`);
  }
  for(const [target,first,second,sign] of [
   ['RESSOURCES STABLES','CAPITAUX PROPRES ET RESSOURCES ASSIMILEES','DETTES FINANCIERES',1],
   ['FONDS DE ROULEMENT (1)','RESSOURCES STABLES','ACTIF IMMOBILISE',-1],
   ['BESOIN DE FINANCEMENT D’EXPLOITATION (2)','ACTIF CIRCULANT D’EXPLOITATION','PASSIF CIRCULANT D’EXPLOITATION',1],
   ['BESOIN DE FINANCEMENT HAO (3)','ACTIF CIRCULANT HAO','PASSIF CIRCULANT HAO',1],
   ['BESOIN DE FINANCEMENT GLOBAL (4)','BESOIN DE FINANCEMENT D’EXPLOITATION (2)','BESOIN DE FINANCEMENT HAO (3)',1],
   ['TRESORERIE NETTE (5)','FONDS DE ROULEMENT (1)','BESOIN DE FINANCEMENT GLOBAL (4)',-1],
  ] as const){
   const result=find(target);if(!result.length)continue;
   const left=find(first),right=find(second);
   if(result.length!==1||left.length!==1||right.length!==1)throw new HttpError(422,`Note 34 : lignes de calcul incomplètes pour ${target}`);
   for(const key of ['anneeN','anneeN1']){
    const values=[result[0]![key],left[0]![key],right[0]![key]];
    if(values.some(value=>value==null)||Math.abs(Number(values[0])-Number(values[1])-sign*Number(values[2]))>1.005)throw new HttpError(422,`Note 34 : ${target} incohérent pour ${key}`);
   }
  }
  const checkSignedSum=(target:string,parts:string[])=>{
   const result=find(target);if(!result.length)return;
   const sources=parts.map(part=>find(part));
   if(result.length!==1||sources.some(source=>source.length!==1))throw new HttpError(422,`Note 34 : lignes de calcul incomplètes pour ${target}`);
   for(const key of ['anneeN','anneeN1']){
    const values=[result[0]![key],...sources.map(source=>source[0]![key])];
    if(values.some(value=>value==null)||Math.abs(Number(values[0])-values.slice(1).reduce<number>((sum,value)=>sum+Number(value),0))>1.005)throw new HttpError(422,`Note 34 : ${target} incohérent pour ${key}`);
   }
  };
  checkSignedSum('VARIATION DE LA TRESORERIE NETTE DE LA PERIODE',['FLUX DE TRESORERIE DES ACTIVITES OPERATIONNELLES','FLUX DE TRESORERIE DES ACTIVITES D’INVESTISSEMENT','FLUX DE TRESORERIE DES ACTIVITES DE FINANCEMENT']);
  checkSignedSum('RESULTAT DES ACTIVITES ORDINAIRES',['RESULTAT D’EXPLOITATION','RESULTAT FINANCIER']);
  const cafSources=['CAPACITE D’AUTOFINANCEMENT D’EXPLOITATION','REVENUS FINANCIERS','PRODUITS HAO','FRAIS FINANCIERS','IMPOTS SUR LES RESULTATS'];
  if(cafSources.every(source=>find(source).length))checkSignedSum('CAPACITE D’AUTOFINANCEMENT GLOBALE',cafSources);
  checkSignedSum('= AUTOFINANCEMENT',['CAPACITE D’AUTOFINANCEMENT GLOBALE (C.A.F.G.)','DISTRIBUTIONS DE DIVIDENDES OPEREES DURANT L’EXERCICE']);
  const cashChange=find('VARIATION DE LA TRESORERIE NETTE DE LA PERIODE');
  const cashBalance=find('TRESORERIE NETTE (5)');
  if(cashChange.length&&cashBalance.length){
   if(cashChange.length!==1||cashBalance.length!==1||cashChange[0]!.anneeN==null||cashBalance[0]!.anneeN==null||cashBalance[0]!.anneeN1==null||Math.abs(Number(cashChange[0]!.anneeN)-(Number(cashBalance[0]!.anneeN)-Number(cashBalance[0]!.anneeN1)))>1.005)throw new HttpError(422,'Note 34 : variation et soldes de trésorerie nette incohérents');
  }
  const cashControl=find('CONTROLE : TRESORERIE NETTE');
  if(cashControl.length){
   if(cashControl.length!==1||cashBalance.length!==1)throw new HttpError(422,'Note 34 : contrôle et solde de trésorerie nette incomplets');
   for(const key of ['anneeN','anneeN1'])if(cashControl[0]![key]==null||cashBalance[0]![key]==null||Math.abs(Number(cashControl[0]![key])-Number(cashBalance[0]![key]))>1.005)throw new HttpError(422,`Note 34 : contrôle de trésorerie nette incohérent pour ${key}`);
   const cashAsset=rows.filter(row=>normalized(String(row.rubrique)).trim()==='TRESORERIE - ACTIF');
   const cashLiability=rows.filter(row=>normalized(String(row.rubrique)).trim()==='TRESORERIE - PASSIF');
   if(cashAsset.length||cashLiability.length){
    if(cashAsset.length!==1||cashLiability.length!==1)throw new HttpError(422,'Note 34 : trésorerie actif ou passif manquante pour le contrôle');
    for(const key of ['anneeN','anneeN1']){
     const values=[cashControl[0]![key],cashAsset[0]![key],cashLiability[0]![key]];
     if(values.some(value=>value==null)||Math.abs(Number(values[0])-(Number(values[1])-Number(values[2])))>1.005)throw new HttpError(422,`Note 34 : contrôle actif-passif de trésorerie incohérent pour ${key}`);
    }
   }
  }
  const netDebt=rows.filter(row=>normalized(String(row.rubrique)).trim()==='= ENDETTEMENT FINANCIER NET');
  if(netDebt.length){
   const gross=find('ENDETTEMENT FINANCIER BRUT');
   const cashAsset=rows.filter(row=>normalized(String(row.rubrique)).trim()==='-TRESORERIE - ACTIF');
   if(netDebt.length!==1||gross.length!==1||cashAsset.length!==1)throw new HttpError(422,'Note 34 : lignes d’endettement financier net incomplètes');
   for(const key of ['anneeN','anneeN1']){
    const values=[netDebt[0]![key],gross[0]![key],cashAsset[0]![key]];
    if(values.some(value=>value==null)||Math.abs(Number(values[0])-Number(values[1])-Number(values[2]))>1.005)throw new HttpError(422,`Note 34 : endettement financier net incohérent pour ${key}`);
   }
  }
  return;
 }
 if(noteCode==='1'&&tableCode==='SURETES'&&columns.map(column=>column.key).join('|')===syscohadaNormalNoteSubtablePresets['1']?.[0]?.columns.map(column=>column.key).join('|')){
  const labels=['SOUS TOTAL (1)','SOUS TOTAL (2)','SOUS TOTAL (3)','TOTAL (1) + (2) + (3)'];
  const positions=labels.map(label=>rows.findIndex(row=>String(row.rubrique).trim().toUpperCase().replace(/\s+/g,' ')===label));
  if(positions.some((position,index)=>position<0||index>0&&position<=positions[index-1]!)||positions[3]!==rows.length-1||labels.some(label=>rows.filter(row=>String(row.rubrique).trim().toUpperCase().replace(/\s+/g,' ')===label).length!==1))throw new HttpError(422,'Note 1 : sous-totaux et total des sûretés incomplets ou mal ordonnés');
  const amounts=['montantBrut'];
  for(let index=0;index<3;index++)for(const key of amounts){const start=index?positions[index-1]!+1:0,end=positions[index]!;const expected=rows.slice(start,end).reduce((sum,row)=>sum+Number(row[key]??0),0);if(rows[end]![key]==null||Math.abs(Number(rows[end]![key])-expected)>0.005)throw new HttpError(422,`Note 1 : ${labels[index]} incohérent`)}
  for(const key of amounts)if(rows[positions[3]!]![key]==null||Math.abs(Number(rows[positions[3]!]![key])-positions.slice(0,3).reduce((sum,position)=>sum+Number(rows[position]![key]??0),0))>0.005)throw new HttpError(422,'Note 1 : total général des sûretés incohérent');
  return;
 }
 if(noteCode==='1'&&tableCode==='ENGAGEMENTS'&&columns.map(column=>column.key).join('|')===syscohadaNormalNoteSubtablePresets['1']?.[1]?.columns.map(column=>column.key).join('|')){
  const total=rows.filter(row=>/^TOTAL(?:\s*\(|$)/i.test(String(row.rubrique).trim()));
  if(total.length!==1)throw new HttpError(422,'Note 1 : total des engagements financiers requis');
  for(const key of ['donnes','recus'])if(total[0]![key]==null||Math.abs(Number(total[0]![key])-rows.filter(row=>row!==total[0]).reduce((sum,row)=>sum+Number(row[key]??0),0))>0.005)throw new HttpError(422,`Note 1 : total des engagements ${key==='donnes'?'donnés':'reçus'} incohérent`);
  return;
 }
 if(noteCode==='34'&&tableCode==='RENTABILITE'&&columns.map(column=>column.key).join('|')===syscohadaNormalNoteSubtablePresets['34']?.[1]?.columns.map(column=>column.key).join('|')){
  for(const row of rows)if(row.anneeN!=null&&row.anneeN1!=null&&row.variationPoints!=null&&Math.abs(Number(row.variationPoints)-(Number(row.anneeN)-Number(row.anneeN1)))>0.005)throw new HttpError(422,`Note 34 : la variation en points ne concorde pas pour ${String(row.rubrique)}`);
  return;
 }
 if(noteCode!=='5'||!['ACTIF_HAO','DETTES_HAO'].includes(tableCode)||columns.map(column=>column.key).join('|')!==note5Columns.map(column=>column.key).join('|'))return;
 for(const row of rows){
  if(row.variation==null||row.anneeN1==null||Number(row.anneeN1)===0)continue;
  const current=Number(row.anneeN??0),prior=Number(row.anneeN1),expected=100*(current-prior)/Math.abs(prior);
  if(Math.abs(Number(row.variation)-expected)>0.51)throw new HttpError(422,`Note 5, ${tableCode} : la variation ne concorde pas avec les exercices de ${String(row.rubrique)}`);
 }
}
