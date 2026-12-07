import{createDocument,drawDocumentFooter,drawDocumentHeader,drawSection,documentText}from'../documents/document-layout.js';
import{formatDocumentAmount}from'../documents/document-money.js';
type Cell=string|number|null|undefined;
type Column={label:string;width:number;align?:'left'|'right'};
const money=(value:Cell)=>formatDocumentAmount(value,'XAF');
const dateLabel=(value:unknown)=>String(value??'').slice(0,10).split('-').reverse().join('/');
export async function renderAccountingTable(input:{identity:any;title:string;reference:string;period:{from:string;to:string};columns:Column[];rows:Cell[][];totals?:Cell[]}){
 return new Promise<Buffer>((resolve,reject)=>{const doc=createDocument(input.title),chunks:Buffer[]=[];doc.on('data',(chunk:Buffer)=>chunks.push(chunk));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const header=()=>{drawDocumentHeader(doc,input.identity,input.title,input.reference,`Période du ${dateLabel(input.period.from)} au ${dateLabel(input.period.to)}`);let y=drawSection(doc,'DONNÉES COMPTABLES',180);doc.fillColor('#f1f5f9').rect(42,y,511,24).fill();let x=42;for(const column of input.columns){doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.5).text(column.label,x+3,y+8,{width:column.width-6,align:column.align??'left',lineBreak:false});x+=column.width}return y+24};
  let y=header();const draw=(row:Cell[],bold=false)=>{const values=row.map((raw,index)=>raw==null||raw===''?'—':input.columns[index]!.align==='right'?money(raw):documentText(raw)||'—');doc.font(bold?'Helvetica-Bold':'Helvetica').fontSize(6.4);const height=Math.max(22,...values.map((value,index)=>Math.ceil(doc.heightOfString(value,{width:input.columns[index]!.width-6})+12)));if(y+height>730){doc.addPage();y=header()}let x=42;values.forEach((value,index)=>{const column=input.columns[index]!;doc.fillColor('#111827').text(value,x+3,y+6,{width:column.width-6,align:column.align??'left'});x+=column.width});doc.moveTo(42,y+height-1).lineTo(553,y+height-1).strokeColor('#e2e8f0').lineWidth(.35).stroke();y+=height};
  input.rows.forEach(row=>draw(row));if(input.totals){y+=3;draw(input.totals,true)}drawDocumentFooter(doc,input.identity);doc.end()})
}
export const ledgerColumns:Column[]=[{label:'Date',width:44},{label:'Pièce',width:58},{label:'Journal',width:38},{label:'Compte',width:66},{label:'Libellé',width:119},{label:'Débit',width:62,align:'right'},{label:'Crédit',width:62,align:'right'},{label:'Solde',width:62,align:'right'}];
export const balanceColumns:Column[]=[{label:'Compte',width:72},{label:'Intitulé',width:169},{label:'Ouverture',width:68,align:'right'},{label:'Débit période',width:68,align:'right'},{label:'Crédit période',width:68,align:'right'},{label:'Solde',width:66,align:'right'}];

export const auxiliaryColumns:Column[]=[{label:'Tiers',width:89},{label:'Compte',width:78},{label:'Ouverture',width:86,align:'right'},{label:'Débit',width:86,align:'right'},{label:'Crédit',width:86,align:'right'},{label:'Solde',width:86,align:'right'}];
export const journalSummaryColumns:Column[]=[{label:'Journal',width:100},{label:'Pièces',width:45},{label:'Première date',width:57},{label:'Dernière date',width:57},{label:'Débit',width:87,align:'right'},{label:'Crédit',width:87,align:'right'},{label:'Séquence',width:78}];
