import{createDocument,drawDocumentFooter,drawDocumentHeader,drawSection,documentText,drawOfficialMarksInZone,type OfficialMarks}from'./document-layout.js';
import {documentDate} from './vehicle-document-specs.js';
import{documentPresentationValue}from'../../shared/business-labels.js';

export type OfficialField={label:string;value:unknown;formatted?:boolean};
export type OfficialColumn={label:string;key:string;width:number;align?:'left'|'right';formatted?:boolean};
export type OfficialRecordInput={identity:any;title:string;reference:string;dateLabel?:string;fields?:OfficialField[];sections?:Array<{title:string;fields:OfficialField[]}>;preTable?:{title:string;columns:OfficialColumn[];rows:Array<Record<string,unknown>>};tableTitle?:string;financialSummary?:OfficialField[];financialSummaryStyle?:'invoice';columns?:OfficialColumn[];rows?:Array<Record<string,unknown>>;signatureLabels?:string[];marks?:OfficialMarks|null;notice?:string;postMarksNote?:string;longText?:{title:string;text:string;blocks?:string[]};wrapRows?:boolean};
const value=(raw:unknown)=>documentText(raw)||'—';

export async function renderOfficialRecord(input:OfficialRecordInput){
 return new Promise<Buffer>((resolve,reject)=>{const doc=createDocument(input.title),chunks:Buffer[]=[];doc.on('data',(chunk:Buffer)=>chunks.push(chunk));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const compact=/^(RAPPORT DE DIAGNOSTIC|DEVIS SAV(?: GLOBAL)?|DEVIS MAGASIN|DEVIS DE DIAGNOSTIC|BON DE COMMANDE PIÈCES|VENTE DIRECTE DE PIÈCES|ACHAT DIRECT DE PIÈCES|INVENTAIRE DES PIÈCES|HISTORIQUE DES MOUVEMENTS DE PIÈCE)$/i.test(input.title);
  const header=()=>{drawDocumentHeader(doc,input.identity,input.title,input.reference,input.dateLabel??`Édité le ${new Intl.DateTimeFormat('fr-CG',{dateStyle:'short',timeStyle:'short',timeZone:input.identity.timezone??'Africa/Brazzaville'}).format(new Date())}`);return 180};
  const newPage=()=>{doc.addPage();return header()};let y=header();
  const ensure=(height:number)=>{if(y+height>725)y=newPage()};
  const fields=(title:string,items:OfficialField[])=>{
   if(!items.length)return;ensure(50);y=drawSection(doc,title,y);
   for(let index=0;index<items.length;index++){
    const item=items[index]!;
    const content=value(item.formatted?item.value:/^(date|créé le|modifié le|clôturé le|émis le)/i.test(item.label)?documentDate(item.value):documentPresentationValue(item.label,item.value));
    const next=items[index+1];
    const nextContent=next?value(next.formatted?next.value:/^(date|créé le|modifié le|clôturé le|émis le)/i.test(next.label)?documentDate(next.value):documentPresentationValue(next.label,next.value)):'';
    if(compact&&next&&item.label.length<=18&&next.label.length<=18&&content.length<=28&&nextContent.length<=28){
     ensure(23);for(const [column,entry,shown] of [[0,item,content],[1,next,nextContent]] as const){const x=42+column*255.5;doc.rect(x,y,255.5,22).strokeColor('#e2e8f0').lineWidth(.4).stroke();doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(6.5).text(entry.label.toUpperCase(),x+7,y+7,{width:77,height:12,ellipsis:true});doc.fillColor('#111827').font('Helvetica').fontSize(7.5).text(shown,x+88,y+6,{width:158,height:13,ellipsis:true})}y+=22;index++;continue;
    }
    const wrapped=Boolean(input.wrapRows);
    doc.font('Helvetica').fontSize(8);
    const height=wrapped||compact?Math.max(compact?22:27,Math.ceil(doc.heightOfString(content,{width:353})+12)):27;
    ensure(height+1);doc.rect(42,y,511,height).strokeColor('#e2e8f0').lineWidth(.4).stroke();
    doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(6.8).text(item.label.toUpperCase(),50,y+7,{width:135,height:wrapped||compact?height-10:15,ellipsis:!wrapped&&!compact});
    doc.fillColor('#111827').font('Helvetica').fontSize(8).text(content,190,y+7,{width:353,height:wrapped||compact?height-10:15,ellipsis:!wrapped&&!compact});
    y+=height;
   }y+=compact?5:10
  };
  fields('INFORMATIONS',input.fields??[]);for(const section of input.sections??[])fields(section.title,section.fields);
  if(input.preTable){const table=input.preTable;ensure(65);y=drawSection(doc,table.title,y);const drawHeader=()=>{doc.rect(42,y,511,24).fill('#f1f5f9');let x=42;for(const column of table.columns){doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.2).text(column.label,x+3,y+7,{width:column.width-6,height:16,align:column.align??'left'});x+=column.width}y+=24};drawHeader();for(const row of table.rows){if(y+22>725){y=newPage();y=drawSection(doc,`${table.title} — SUITE`,y);drawHeader()}let x=42;for(const column of table.columns){const shown=value(column.formatted?row[column.key]:documentPresentationValue(column.label,row[column.key]));doc.fillColor('#111827').font('Helvetica').fontSize(6.3).text(shown,x+3,y+5,{width:column.width-6,height:14,align:column.align??'left',ellipsis:true});x+=column.width}doc.moveTo(42,y+21).lineTo(553,y+21).strokeColor('#e2e8f0').lineWidth(.35).stroke();y+=22}y+=10}
  if(input.columns?.length){
   ensure(69);y=drawSection(doc,input.tableTitle??'DÉTAIL',y);
   const wrapped=Boolean(input.wrapRows),headerHeight=wrapped?33:24;
   const tableHeader=()=>{doc.rect(42,y,511,headerHeight).fill('#f1f5f9');let x=42;for(const column of input.columns!){doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.2).text(column.label,x+3,y+(wrapped?5:8),{width:column.width-6,...(wrapped?{height:headerHeight-8}:{}),align:column.align??'left',lineBreak:wrapped});x+=column.width}y+=headerHeight};
   tableHeader();
   const preparedRows=(input.rows??[]).map(row=>{
    const cells=input.columns!.map(column=>value(column.formatted?row[column.key]:documentPresentationValue(column.label,row[column.key])));
    doc.font('Helvetica').fontSize(6.3);
    const rowHeight=wrapped?Math.max(22,...cells.map((cell,index)=>Math.ceil(doc.heightOfString(cell,{width:input.columns![index]!.width-6,lineGap:1})+10))):22;
    return{cells,rowHeight};
   });
   for(const [rowIndex,{cells,rowHeight}] of preparedRows.entries()){
    if(input.title==='HISTORIQUE DES MOUVEMENTS DE PIÈCE'&&(input.marks?.signatureBuffer||input.marks?.stampBuffer)&&preparedRows.length>6&&rowIndex===preparedRows.length-6){
      const tailHeight=preparedRows.slice(rowIndex).reduce((sum,item)=>sum+item.rowHeight,0);
      if(y+tailHeight+44+152>725){y=newPage();y=drawSection(doc,`${input.tableTitle??'DÉTAIL'} — SUITE`,y);tableHeader()}
    }
    if(y+rowHeight>725){y=newPage();y=drawSection(doc,`${input.tableTitle??'DÉTAIL'} — SUITE`,y);tableHeader()}
    let x=42;
    input.columns.forEach((column,index)=>{doc.fillColor('#111827').font('Helvetica').fontSize(6.3).text(cells[index]!,x+3,y+(wrapped?5:6),{width:column.width-6,height:wrapped?rowHeight-8:13,align:column.align??'left',ellipsis:!wrapped,...(wrapped?{lineGap:1}:{})});x+=column.width});
    doc.moveTo(42,y+rowHeight-1).lineTo(553,y+rowHeight-1).strokeColor('#e2e8f0').lineWidth(.35).stroke();y+=rowHeight;
   }
   y+=10;
  }
  if(input.notice){ensure(42);doc.roundedRect(42,y,511,34,3).fill('#f8fafc');doc.fillColor('#475569').font('Helvetica').fontSize(7).text(value(input.notice),51,y+9,{width:493,height:18});y+=44}
  if(input.signatureLabels?.length){const boxHeight=compact?62:78;ensure(boxHeight+33);y=drawSection(doc,'VALIDATIONS',y);const width=511/input.signatureLabels.length;input.signatureLabels.forEach((label,index)=>{const x=42+index*width;doc.rect(x,y,width,boxHeight).strokeColor('#cbd5e1').stroke();doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(7).text(label,x+5,y+9,{width:width-10,align:'center'});doc.font('Helvetica').fontSize(6.5).text('Nom, date et signature',x+5,y+boxHeight-19,{width:width-10,align:'center'})});y+=boxHeight+10}
  if(input.longText){
   ensure(55);
   y=drawSection(doc,input.longText.title,y)+10;
   const top=doc.page.margins.top,bottom=doc.page.margins.bottom;
   const reserveFooter=()=>{doc.page.margins.bottom=doc.page.height-725;};
   const decorateContinuation=()=>{reserveFooter();doc.y=drawSection(doc,`${input.longText!.title} — SUITE`,header())+10;doc.x=42;doc.fillColor('#111827').font('Helvetica').fontSize(8);};
   reserveFooter();
   doc.on('pageAdded',decorateContinuation);
   doc.fillColor('#111827').font('Helvetica').fontSize(8);
   if(input.longText.blocks?.length){
    doc.y=y;
    for(const block of input.longText.blocks){
     const firstLines=block.split('\n').slice(0,2).join('\n');
     const minimum=doc.heightOfString(firstLines,{width:511,lineGap:3})+8;
     if(doc.y+minimum>725)doc.addPage();
     doc.fillColor('#111827').font('Helvetica').fontSize(8).text(block,42,doc.y,{width:511,lineGap:3});
     doc.moveDown(.6);
    }
   }else doc.text(input.longText.text,42,y,{width:511,lineGap:3});
   doc.off('pageAdded',decorateContinuation);
   const nextSectionY=doc.y+14;
   const pages=doc.bufferedPageRange();
   for(let index=0;index<pages.count;index++){doc.switchToPage(index);doc.page.margins.top=top;doc.page.margins.bottom=bottom;}
   y=nextSectionY;
  }
  let marksDrawn=false;
  if(input.financialSummary?.length){
   if(input.financialSummaryStyle==='invoice'){
    const rowHeight=22,boxHeight=16+input.financialSummary.length*rowHeight;
    const marksPresent=Boolean(input.marks?.signatureBuffer||input.marks?.stampBuffer);
    const adjacentMarks=compact&&marksPresent&&y+boxHeight+42+96>725;
    ensure(boxHeight+42+(input.postMarksNote?27:0));y=drawSection(doc,'RÉCAPITULATIF FINANCIER',y)+8;
    doc.roundedRect(330,y,223,boxHeight,4).fillAndStroke('#f8fafc','#cbd5e1');
    input.financialSummary.forEach((item,index)=>{const total=index===input.financialSummary!.length-1,top=y+9+index*rowHeight;
      doc.fillColor(total?'#8f1722':'#334155').font(total?'Helvetica-Bold':'Helvetica').fontSize(total?9:7.2).text(item.label,340,top,{width:99,height:rowHeight-3});
      doc.fillColor(total?'#8f1722':'#111827').font('Helvetica-Bold').fontSize(total?9:7.8).text(value(item.value),441,top,{width:102,height:rowHeight-3,align:'right'});
    });
    if(adjacentMarks){
      drawOfficialMarksInZone(doc,input.marks,{x:43,y:y+6,width:245,height:Math.max(84,boxHeight-9)});
      marksDrawn=true;
    }
    y+=boxHeight+10;
   }else{
   ensure(36);y=drawSection(doc,'RÉCAPITULATIF FINANCIER',y);
   for(const [index,item] of input.financialSummary.entries()){
    const last=index===input.financialSummary.length-1,height=last?27:20;
    ensure(height);if(last)doc.roundedRect(42,y,511,height,3).fill('#f1f5f9');
    doc.fillColor('#334155').font(last?'Helvetica-Bold':'Helvetica').fontSize(last?9:8).text(item.label,50,y+6,{width:270});
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(last?10:8).text(value(item.value),327,y+6,{width:217,align:'right'});
    y+=height;
   }
   y+=7;
   }
  }
  if(!marksDrawn&&(input.marks?.signatureBuffer||input.marks?.stampBuffer)){
   const compactMarks=compact&&input.financialSummaryStyle==='invoice';
   const markHeight=compactMarks?84:145;
   ensure(markHeight+6+(input.postMarksNote?27:0));
   drawOfficialMarksInZone(doc,input.marks,{x:303,y,width:250,height:markHeight});
   y+=markHeight+6;
  }
  if(input.postMarksNote){ensure(27);const prefix=input.postMarksNote.startsWith('NB:')?'NB:':'';doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(8).text(prefix,42,y+4,{lineBreak:false});const offset=prefix?doc.widthOfString(prefix)+4:0;doc.font('Helvetica').text(input.postMarksNote.slice(prefix.length).trimStart(),42+offset,y+4,{width:511-offset,height:20});y+=27}
  drawDocumentFooter(doc,input.identity);doc.end()})
}
