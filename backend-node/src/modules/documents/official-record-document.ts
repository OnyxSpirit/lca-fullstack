import{createDocument,drawDocumentFooter,drawDocumentHeader,drawSection,documentText,drawOfficialMarksInZone,type OfficialMarks}from'./document-layout.js';
import {documentDate} from './vehicle-document-specs.js';
import{documentPresentationValue}from'../../shared/business-labels.js';

export type OfficialField={label:string;value:unknown;formatted?:boolean};
export type OfficialColumn={label:string;key:string;width:number;align?:'left'|'right';formatted?:boolean};
export type OfficialRecordInput={identity:any;title:string;reference:string;dateLabel?:string;fields?:OfficialField[];sections?:Array<{title:string;fields:OfficialField[]}>;financialSummary?:OfficialField[];columns?:OfficialColumn[];rows?:Array<Record<string,unknown>>;signatureLabels?:string[];marks?:OfficialMarks|null;notice?:string;longText?:{title:string;text:string;blocks?:string[]};wrapRows?:boolean};
const value=(raw:unknown)=>documentText(raw)||'—';

export async function renderOfficialRecord(input:OfficialRecordInput){
 return new Promise<Buffer>((resolve,reject)=>{const doc=createDocument(input.title),chunks:Buffer[]=[];doc.on('data',(chunk:Buffer)=>chunks.push(chunk));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const header=()=>{drawDocumentHeader(doc,input.identity,input.title,input.reference,input.dateLabel??`Édité le ${new Intl.DateTimeFormat('fr-CG',{dateStyle:'short',timeStyle:'short',timeZone:input.identity.timezone??'Africa/Brazzaville'}).format(new Date())}`);return 180};
  const newPage=()=>{doc.addPage();return header()};let y=header();
  const ensure=(height:number)=>{if(y+height>725)y=newPage()};
  const fields=(title:string,items:OfficialField[])=>{
   if(!items.length)return;ensure(50);y=drawSection(doc,title,y);
   for(const item of items){
    const content=value(item.formatted?item.value:/^(date|créé le|modifié le|clôturé le|émis le)/i.test(item.label)?documentDate(item.value):documentPresentationValue(item.label,item.value));
    const wrapped=Boolean(input.wrapRows);
    doc.font('Helvetica').fontSize(8);
    const height=wrapped?Math.max(27,Math.ceil(doc.heightOfString(content,{width:353})+14)):27;
    ensure(height+1);doc.rect(42,y,511,height).strokeColor('#e2e8f0').lineWidth(.4).stroke();
    doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(6.8).text(item.label.toUpperCase(),50,y+7,{width:135,height:wrapped?height-10:15,ellipsis:!wrapped});
    doc.fillColor('#111827').font('Helvetica').fontSize(8).text(content,190,y+7,{width:353,height:wrapped?height-10:15,ellipsis:!wrapped});
    y+=height;
   }y+=10
  };
  fields('INFORMATIONS',input.fields??[]);for(const section of input.sections??[])fields(section.title,section.fields);
  if(input.columns?.length){
   ensure(69);y=drawSection(doc,'DÉTAIL',y);
   const wrapped=Boolean(input.wrapRows),headerHeight=wrapped?33:24;
   const tableHeader=()=>{doc.rect(42,y,511,headerHeight).fill('#f1f5f9');let x=42;for(const column of input.columns!){doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.2).text(column.label,x+3,y+(wrapped?5:8),{width:column.width-6,...(wrapped?{height:headerHeight-8}:{}),align:column.align??'left',lineBreak:wrapped});x+=column.width}y+=headerHeight};
   tableHeader();
   for(const row of input.rows??[]){
    const cells=input.columns.map(column=>value(column.formatted?row[column.key]:documentPresentationValue(column.label,row[column.key])));
    doc.font('Helvetica').fontSize(6.3);
    const rowHeight=wrapped?Math.max(22,...cells.map((cell,index)=>Math.ceil(doc.heightOfString(cell,{width:input.columns![index]!.width-6,lineGap:1})+10))):22;
    if(y+rowHeight>725){y=newPage();y=drawSection(doc,'DÉTAIL — SUITE',y);tableHeader()}
    let x=42;
    input.columns.forEach((column,index)=>{doc.fillColor('#111827').font('Helvetica').fontSize(6.3).text(cells[index]!,x+3,y+(wrapped?5:6),{width:column.width-6,height:wrapped?rowHeight-8:13,align:column.align??'left',ellipsis:!wrapped,...(wrapped?{lineGap:1}:{})});x+=column.width});
    doc.moveTo(42,y+rowHeight-1).lineTo(553,y+rowHeight-1).strokeColor('#e2e8f0').lineWidth(.35).stroke();y+=rowHeight;
   }
   y+=10;
  }
  if(input.notice){ensure(42);doc.roundedRect(42,y,511,34,3).fill('#f8fafc');doc.fillColor('#475569').font('Helvetica').fontSize(7).text(value(input.notice),51,y+9,{width:493,height:18});y+=44}
  if(input.signatureLabels?.length){ensure(111);y=drawSection(doc,'VALIDATIONS',y);const width=511/input.signatureLabels.length;input.signatureLabels.forEach((label,index)=>{const x=42+index*width;doc.rect(x,y,width,78).strokeColor('#cbd5e1').stroke();doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(7).text(label,x+5,y+9,{width:width-10,align:'center'});doc.font('Helvetica').fontSize(6.5).text('Nom, date et signature',x+5,y+59,{width:width-10,align:'center'})});y+=88}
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
  if(input.financialSummary?.length){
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
  if(input.marks?.signatureBuffer||input.marks?.stampBuffer){
   ensure(180);
   y=drawSection(doc,'VALIDATION OFFICIELLE',y);
   drawOfficialMarksInZone(doc,input.marks,{x:303,y:y+6,width:250,height:145});
  }
  drawDocumentFooter(doc,input.identity);doc.end()})
}
