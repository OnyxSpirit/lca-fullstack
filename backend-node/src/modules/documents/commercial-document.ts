import {invoiceDocumentLines} from './invoice-document-lines.js';
import {groupVehicleCommercialLines} from '../sales/commercial-vehicle-groups.js';
import PDFDocument from 'pdfkit';
import type{PoolConnection,RowDataPacket}from'mysql2/promise';
import{query}from'../../config/database.js';
import{HttpError}from'../../shared/http-error.js';
import{getBusinessIdentity}from'../settings/setting-resolver.js';
import{formatDocumentAmount}from'./document-money.js';
import{createDocument,documentStyle,drawCompanyIdentity,drawDocumentFooter,drawDocumentHeader,drawOfficialMarksInZone,drawSection}from'./document-layout.js';
import{readDocumentFile}from'./document-storage.js';
import{prepareVehicleDocumentImage}from'./vehicle-document-image.js';
import type{ResolvedDocumentMarks}from'../document-marks/document-mark-policy.service.js';
import{loadWarrantyDocumentContext,warrantyContextForDocument,type WarrantyDocumentContext}from'./warranty-document-context.js';
import{renderWarrantyDocumentSections,type WarrantyRenderPolicy}from'./warranty-document-renderer.js';
import{documentPercent,vehicleDocumentStatusLabel}from'../../shared/business-labels.js';

import {documentDate,documentNumber,vehicleDocumentSpecs} from './vehicle-document-specs.js';

type Kind='DEVIS'|'FACTURE'|'FACTURE PRO FORMA'|'BON DE COMMANDE';
const safe=(value:unknown)=>String(value??'').replace(/[\u0000-\u001f\u00a0\u202f]/g,' ').trim();
const deliveryDate=(value:unknown)=>{if(value instanceof Date)return new Intl.DateTimeFormat('fr-CG',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Brazzaville'}).format(value);const raw=safe(value),match=/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(raw);return match?`${match[3]}/${match[2]}/${match[1]}${match[4]?` ${match[4]}:${match[5]}`:''}`:raw};
const money=formatDocumentAmount;
const groupedVehicleDocumentLines=(rows:RowDataPacket[],showVin=true)=>groupVehicleCommercialLines(rows).map(group=>({description:showVin?`${group.description} · VIN : ${group.vins.join(', ')}`:group.description,quantity:group.quantity,unit_price:group.unit_price,discount:group.discount,tax_rate:group.tax_rate,line_total:group.line_total} as RowDataPacket));

export const documentLogoCandidates=(snapshotLogo:unknown,configuredLogo:unknown)=>[snapshotLogo,configuredLogo].filter(value=>typeof value==='string'&&value.length>0) as string[];
const parsedSnapshot=(value:unknown)=>{if(!value)return null;try{const saved=typeof value==='string'?JSON.parse(value):value;return saved&&typeof saved==='object'?saved as Record<string,unknown>:null}catch{return null}};
async function identityFor(agencyId:string,savedValue?:unknown){const live=await getBusinessIdentity(agencyId),saved=parsedSnapshot(savedValue);return{...live,...(saved??{}),logoCandidates:documentLogoCandidates(saved?.logoBase64,live.logoBase64)}}
export async function documentIdentityForAgency(agencyId:string){return identityFor(agencyId)}
export async function defaultDocumentIdentity(){return{legalName:'La Congolaise de l’Automobile',tradeName:'LCA',logoCandidates:[]}}
const drawIdentityHeader=drawCompanyIdentity;
const parsedJson=(value:unknown,fallback:any)=>{if(value==null||value==='')return fallback;try{return typeof value==='string'?JSON.parse(value):value}catch{return fallback}};
const proformaVehicleKey=(item:RowDataPacket)=>item.vehicle_id?`vehicle:${item.vehicle_id}`:item.commercial_model_id?`model:${item.commercial_model_id}`:`line:${item.id}`;
const redactVin=(value:unknown,vins:string[]):unknown=>{
 if(typeof value==='string'){let result=value;for(const vin of vins)result=result.replaceAll(vin,'');return result.replace(/\bVIN\s*[:：-]?\s*(?=\s|$)/gi,'').trim()}
 if(Array.isArray(value))return value.filter(item=>!(item&&typeof item==='object'&&'label' in item&&/\bVIN\b/i.test(String(item.label)))).map(item=>redactVin(item,vins));
 if(value&&typeof value==='object'&&!(value instanceof Date)&&!Buffer.isBuffer(value))return Object.fromEntries(Object.entries(value).filter(([key])=>key.toLowerCase()!=='vin').map(([key,item])=>[key,redactVin(item,vins)]));
 return value;
};

async function prepareProformaAppendices(items:RowDataPacket[]){
 const uniqueItems=new Map<string,RowDataPacket>();
 for(const item of items){
  const key=proformaVehicleKey(item);
  if(!uniqueItems.has(key))uniqueItems.set(key,item);
 }
 const representative=uniqueItems.size>1;
 const appendices=[];
 for(const item of uniqueItems.values()){
  const photos:Array<{buffer:Buffer;illustration:boolean;primary:boolean}>=[];
  const specs=parsedJson(item.technical_specs_snapshot,null);
  const references:unknown=parsedJson(item.selected_images_snapshot,[]);
  if(Array.isArray(references)){
   for(const reference of new Set(references)){
    if(typeof reference!=='string'||!/^\/uploads\/vehicles\/[0-9a-f-]{36}\.(?:jpe?g|png|webp)$/i.test(reference))continue;
    try{
     photos.push({buffer:await prepareVehicleDocumentImage(await readDocumentFile(reference),1200,720),
      primary:reference===(specs?._primaryImagePath??(item.vehicle_id?references[0]:null)),
      illustration:Boolean(item.commercial_model_id)||Array.isArray(specs?._referenceImagePaths)&&specs._referenceImagePaths.includes(reference)});
     if(representative)break;
    }catch(error){
     console.warn('[PDF pro forma] photographie illisible',{reference,code:(error as {code?:string}).code});
    }
   }
  }
  appendices.push({description:item.description,specs,photos});
 }
 return{representative,appendices};
}

type GalleryImage = {buffer?:Buffer|null; caption:string; error?:string};

function drawVehicleGallery(doc:PDFKit.PDFDocument,title:string,photos:GalleryImage[],y:number,newPage:()=>number){
 const left=42,width=documentStyle.page.contentWidth,bottom=724;
 const headingHeight=31,captionHeight=14,photoGap=8,maxHeight=365;
 const start=(heading:string)=>{y=drawSection(doc,heading,y)+8};
 if(!photos.length){
  if(y+headingHeight+22>bottom)y=newPage();
  start(title);
  doc.fillColor(documentStyle.colors.muted).font('Helvetica').fontSize(8).text('Aucune photographie disponible.',left,y);
  return;
 }
 const imageDocument=doc as PDFKit.PDFDocument&{openImage(buffer:Buffer):{width:number;height:number;orientation?:number}};
 for(const [index,photo] of photos.entries()){
  let displayWidth=width,displayHeight=36,buffer=photo.buffer;
  if(buffer){
   try{
    const image=imageDocument.openImage(buffer);
    const rotated=(image.orientation??1)>4;
    const sourceWidth=rotated?image.height:image.width,sourceHeight=rotated?image.width:image.height;
    const scale=Math.min(width/sourceWidth,maxHeight/sourceHeight);
    displayWidth=sourceWidth*scale;
    displayHeight=sourceHeight*scale;
   }catch{buffer=null}
  }
  const available=bottom-y-(index===0?headingHeight:0)-captionHeight;
  let pageBreak=false;
  if(displayHeight>available){
   if(buffer&&available>=displayHeight*.82){
    displayWidth*=available/displayHeight;
    displayHeight=available;
   }else{
    pageBreak=true;
    y=newPage();
    start(index===0?title:`${title} — SUITE`);
   }
  }
  if(index===0&&!pageBreak)start(title);
  doc.fillColor(documentStyle.colors.muted).font('Helvetica-Bold').fontSize(7).text(photo.caption,left,y,{width,align:'center'});
  const imageY=y+captionHeight;
  if(buffer){
   doc.image(buffer,left+(width-displayWidth)/2,imageY,{width:displayWidth,height:displayHeight});
  }else{
   doc.roundedRect(left,imageY,width,displayHeight,3).fillAndStroke('#fff7ed','#fdba74');
   doc.fillColor('#9a3412').font('Helvetica').fontSize(8).text(safe(photo.error)||'Photographie indisponible.',left+8,imageY+11,{width:width-16,align:'center'});
  }
  y=imageY+displayHeight+photoGap;
 }
}

function drawProformaAppendices(doc:PDFKit.PDFDocument,prepared:Awaited<ReturnType<typeof prepareProformaAppendices>>,identity:any){
 const newPage=()=>{doc.addPage();drawIdentityHeader(doc,identity);return 135};
 for(const [index,{description,specs,photos}] of prepared.appendices.entries()){
  let y=newPage();
  doc.fillColor(documentStyle.colors.primary).font('Helvetica-Bold').fontSize(16).text(`FICHE VÉHICULE ${index+1}`,42,y);
  doc.fillColor(documentStyle.colors.text).font('Helvetica').fontSize(11).text(safe(description),42,y+28,{width:511});
  y=doc.y+14;
  const entries=vehicleDocumentSpecs(specs);
  if(entries.length)y=drawSection(doc,'CARACTÉRISTIQUES TECHNIQUES',y)+8;
  for(const [label,value] of entries){
   doc.font('Helvetica-Bold').fontSize(8);
   const labelHeight=doc.heightOfString(label,{width:195});
   doc.font('Helvetica');
   const height=Math.max(labelHeight,doc.heightOfString(value,{width:278}))+8;
   if(y+height>710)y=drawSection(doc,'CARACTÉRISTIQUES TECHNIQUES — SUITE',newPage())+8;
   doc.fillColor(documentStyle.colors.muted).font('Helvetica-Bold').text(label,52,y,{width:195});
   doc.fillColor(documentStyle.colors.text).font('Helvetica').text(value,265,y,{width:278});
   y+=height;
  }
  const title=prepared.representative?'PHOTOGRAPHIE REPRÉSENTATIVE':'PHOTOGRAPHIES DU VÉHICULE';
  drawVehicleGallery(doc,title,photos.map((photo,index)=>({
   buffer:photo.buffer,
   caption:(photo.illustration?'ILLUSTRATION DU MODÈLE':`PHOTOGRAPHIE ${index+1}`)+(photo.primary?' — PRINCIPALE':''),
  })),y+6,newPage);
 }
}
async function render(kind:Kind,header:RowDataPacket,items:RowDataPacket[],warranty:WarrantyDocumentContext|null=null,policy:WarrantyRenderPolicy='CONTRACT_COMPACT',marks:any=null,appendixSourceItems:RowDataPacket[]|null=null){
 const identity=await identityFor(String(header.agency_id),header.document_identity_snapshot);
 return renderCommercialDocument(kind,header,items,identity,warranty,policy,marks,appendixSourceItems);
}
export async function renderCommercialDocument(kind:Kind,header:RowDataPacket,items:RowDataPacket[],identity:any,warranty:WarrantyDocumentContext|null=null,warrantyPolicy:WarrantyRenderPolicy='CONTRACT_COMPACT',marks:any=null,appendixSourceItems:RowDataPacket[]|null=null){
 const proformaAppendices=kind==='FACTURE PRO FORMA'?await prepareProformaAppendices(appendixSourceItems??items):null;
 const currency=String(header.currency_code??identity.currencyCode??'XAF'),chunks:Buffer[]=[],directProforma=kind==='FACTURE PRO FORMA'&&Boolean(header.direct_recipient_snapshot),compactPartsInvoice=kind==='FACTURE'&&header.invoice_type==='parts',tableStart=directProforma?323:compactPartsInvoice?278:295;
 return new Promise<Buffer>((resolve,reject)=>{const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true,info:{Title:`${kind} ${header.number}`}});doc.on('data',(x:Buffer)=>chunks.push(x));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
const headerBlock=()=>{drawIdentityHeader(doc,identity);doc.moveTo(42,110).lineTo(553,110).strokeColor('#8f1722').lineWidth(1.2).stroke();doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(kind==='BON DE COMMANDE'?17:22).text(kind,42,126,{width:280});if(kind==='FACTURE'&&header.delivery_service_delivery_id)doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(8).text('Facture complémentaire de livraison',167,137,{width:155});doc.fillColor('#111827').fontSize(12).text(safe(header.number),42,153);doc.font('Helvetica').fontSize(8).text(`${kind==='DEVIS'?'Date':kind==='FACTURE PRO FORMA'&&header.status==='draft'?'Préparation':'Émission'} : ${documentDate(header.document_date)}${header.due_date?`   ·   Échéance : ${documentDate(header.due_date)}`:''}`,330,135,{width:223,align:'right'});doc.roundedRect(42,180,511,directProforma?128:compactPartsInvoice?88:100,4).fillAndStroke('#f8fafc','#cbd5e1');doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(8).text('CLIENT',55,192).fillColor('#111827').fontSize(11).text(safe(header.customer_name),55,207,{width:235,height:28}).font('Helvetica').fontSize(8).text([header.customer_code,header.customer_contact_name&&`Interlocuteur : ${header.customer_contact_name}`,header.customer_phone,header.customer_email,header.customer_address,header.customer_tax_identifier&&`NIU : ${header.customer_tax_identifier}`].filter(Boolean).map(safe).join('\n'),55,238,{width:235,height:directProforma?62:34});doc.fillColor('#64748b').font('Helvetica-Bold').text('RÉFÉRENCES',330,192).fillColor('#111827').font('Helvetica').text([header.related_number&&`${header.service_reception_group_id?'Réception groupée':header.repair_order_id?'Ordre de réparation':header.part_sale_id?'Vente directe':'Vente / devis'} : ${header.related_number}`,header.salesperson_name&&`Commercial : ${header.salesperson_name}`,header.valid_until&&`Valable jusqu’au : ${documentDate(header.valid_until)}`].filter(Boolean).join('\n'),330,207,{width:205});};
 const tableHeader=(y:number)=>{doc.rect(42,y,511,24).fill('#8f1722');doc.fillColor('#fff').font('Helvetica-Bold').fontSize(7);[['Désignation',48,195],['Qté',246,32],['PU HT',281,75],['Remise',359,65],['TVA',427,42],['Total TTC',472,76]].forEach(([t,x,w])=>doc.text(String(t),Number(x),y+8,{width:Number(w),align:Number(x)>280?'right':'left'}));return y+24};
headerBlock();let y=tableHeader(tableStart);for(const item of items){if(item.vehicleSubtotalAmount!=null){if(y+28>690){doc.addPage();headerBlock();y=tableHeader(tableStart)}doc.rect(42,y,511,28).fillAndStroke('#f8fafc','#cbd5e1');doc.fillColor('#111827').font('Helvetica-Bold').fontSize(8).text(safe(item.description),48,y+9,{width:370}).text(money(item.vehicleSubtotalAmount,currency),427,y+9,{width:120,align:'right'});y+=28;continue}const description=safe(item.description),height=Math.max(compactPartsInvoice?24:28,doc.heightOfString(description,{width:192})+10);if(y+height>690){doc.addPage();headerBlock();y=tableHeader(tableStart)}doc.rect(42,y,511,height).strokeColor('#e2e8f0').stroke();doc.fillColor('#111827').font('Helvetica').fontSize(7.5).text(description,48,y+7,{width:232,height:height-10});doc.text(documentNumber(Number(item.quantity)),246,y+7,{width:32,align:'right'}).text(money(item.unit_price,currency),281,y+7,{width:75,align:'right'}).text(money(item.discount,currency),359,y+7,{width:65,align:'right'}).text(header.tax_mode==='TAX_EXEMPT'?'—':documentPercent(item.tax_rate),427,y+7,{width:42,align:'right'}).font('Helvetica-Bold').text(money(item.line_total,currency),472,y+7,{width:76,align:'right'});y+=height}if(warranty){y+=12;y=renderWarrantyDocumentSections(doc,warranty,warrantyPolicy,y,(currentY,needed)=>{if(currentY+needed>710){doc.addPage();headerBlock();return tableStart}return currentY})}
 if(compactPartsInvoice?y+287>720:y>390){doc.addPage();headerBlock();y=tableStart}doc.roundedRect(330,y+18,223,118,4).fillAndStroke('#f8fafc','#cbd5e1');const rates=new Set(items.filter(item=>item.vehicleSubtotalAmount==null).map(item=>Number(item.tax_rate)));
 const taxLabel=warrantyPolicy==='WORKSHOP_INVOICE'
   ?rates.size===1?`TVA ${documentPercent([...rates][0])}`:'TVA'
   :`TVA ${documentPercent(header.tax_rate_snapshot)}`;
 const rows=header.tax_mode==='TAX_EXEMPT'?[['Sous-total',header.subtotal],['Remise',header.discount_total],['TVA','Sans TVA'],['TOTAL',header.total]]:[['Sous-total HT',header.subtotal],['Remise',header.discount_total],[taxLabel,header.tax_total],['TOTAL TTC',header.total]];rows.forEach(([label,value],i)=>{doc.fillColor(i===rows.length-1?'#8f1722':'#334155').font(i===rows.length-1?'Helvetica-Bold':'Helvetica').fontSize(i===rows.length-1?11:8).text(String(label),342,y+31+i*22,{width:95}).text(value==='Sans TVA'?value:money(value,currency),435,y+31+i*22,{width:105,align:'right'})});doc.fillColor('#111827').font('Helvetica').fontSize(8).text(header.notes?safe(header.notes):'',42,y+25,{width:260,height:75});doc.font('Helvetica-Bold').text('Signature client',42,y+(compactPartsInvoice?140:154),{width:180,align:'center'}).text('Pour l’entreprise · Signature / Cachet',350,y+(compactPartsInvoice?140:154),{width:203,align:'center'});doc.moveTo(42,y+(compactPartsInvoice?287:310)).lineTo(222,y+(compactPartsInvoice?287:310)).moveTo(350,y+(compactPartsInvoice?287:310)).lineTo(553,y+(compactPartsInvoice?287:310)).strokeColor('#94a3b8').stroke();
 drawOfficialMarksInZone(doc,marks,{x:350,y:y+(compactPartsInvoice?147:169),width:203,height:140});if(proformaAppendices)drawProformaAppendices(doc,proformaAppendices,identity);drawDocumentFooter(doc,identity);doc.end()})
}

const repairStatusLabel:Record<string,string>={planned:'Planifié',received:'Réceptionné',diagnosis:'Diagnostic',waiting_approval:'Attente validation client',in_progress:'En cours',quality_control:'Contrôle qualité',ready:'Prêt',invoiced:'Facturé',delivered:'Livré',closed:'Clôturé',cancelled:'Annulé'};
export async function renderRepairOrderDocument(order:any,identityOverride?:any,marks?:ResolvedDocumentMarks|null){
 const identity=identityOverride??await identityFor(String(order.agency_id)),estimateMode=order.status==='waiting_approval',summary=estimateMode?order.estimateSummary:order.financialSummary,currency=String(summary?.currencyCode??identity.currencyCode??'XAF'),chunks:Buffer[]=[];
 return new Promise<Buffer>((resolve,reject)=>{const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true,info:{Title:`ORDRE DE RÉPARATION ${safe(order.order_number)}`}});doc.on('data',(chunk:Buffer)=>chunks.push(chunk));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const pageHeader=()=>{drawIdentityHeader(doc,identity);doc.moveTo(42,110).lineTo(553,110).strokeColor('#8f1722').lineWidth(1.2).stroke();doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(18).text('ORDRE DE RÉPARATION',42,126,{width:320}).fillColor('#111827').fontSize(11).text(safe(order.order_number),42,151);doc.font('Helvetica').fontSize(8).text(`Date : ${deliveryDate(order.created_at)||'—'}\nStatut : ${repairStatusLabel[order.status]??safe(order.status)}`,330,132,{width:223,align:'right'});};
  const newPage=()=>{doc.addPage();pageHeader();return 180};
  const band=(title:string,y:number,contentHeight=11)=>{if(y+23+contentHeight>720)y=newPage();doc.rect(42,y,511,23).fill('#8f1722');doc.fillColor('#fff').font('Helvetica-Bold').fontSize(8).text(title,52,y+8,{width:490});return y+23};
  const block=(title:string,text:unknown,y:number)=>{const value=safe(text)||'—';if(value==='—'){if(y+22>720)y=newPage();doc.rect(42,y,511,22).strokeColor('#e2e8f0').stroke();doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(7).text(title,52,y+7,{width:190});doc.fillColor('#111827').font('Helvetica').fontSize(8).text('—',245,y+6,{width:295});return y+26}doc.font('Helvetica').fontSize(8.5);const height=Math.max(34,doc.heightOfString(value,{width:491})+14);if(y+23+height>720)y=newPage();y=band(title,y,Math.min(height,60));doc.rect(42,y,511,height).strokeColor('#e2e8f0').stroke();doc.fillColor('#111827').text(value,52,y+7,{width:491});return y+height+10};
  const lines=(title:string,items:any[],y:number)=>{if(!items.length){if(y+22>720)y=newPage();doc.rect(42,y,511,22).strokeColor('#e2e8f0').stroke();doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(7).text(title,52,y+7,{width:290});doc.fillColor('#111827').font('Helvetica').fontSize(8).text('Aucune ligne facturable',340,y+6,{width:200,align:'right'});return y+26}const rows=items;const labelOf=(item:any)=>`${item.part_reference?`${safe(item.part_reference)} · `:''}${safe(item.description)}`;doc.font('Helvetica').fontSize(7.5);const firstHeight=Math.max(28,doc.heightOfString(labelOf(rows[0]),{width:208})+12);y=band(title,y,firstHeight);for(const item of rows){const label=labelOf(item);doc.font('Helvetica').fontSize(7.5);const height=Math.max(28,doc.heightOfString(label,{width:208})+12);if(y+height>720){y=newPage();y=band(`${title} (SUITE)`,y,height)}doc.rect(42,y,511,height).strokeColor('#e2e8f0').stroke();doc.fillColor('#111827').text(label,48,y+7,{width:208}).text(safe(item.quantity),260,y+7,{width:35,align:'right'}).text(money(item.unit_price,currency),300,y+7,{width:80,align:'right'}).text(money(item.discount,currency),385,y+7,{width:70,align:'right'}).text(documentPercent(item.tax_rate),460,y+7,{width:38,align:'right'}).font('Helvetica-Bold').text(money(Number(item.line_total)*(1+Number(item.tax_rate)/100),currency),502,y+7,{width:47,align:'right'});y+=height}return y+10};
  pageHeader();let y=180;doc.roundedRect(42,y,511,92,4).fillAndStroke('#f8fafc','#cbd5e1');doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(7).text('CLIENT',54,y+12).text('VÉHICULE',310,y+12);doc.fillColor('#111827').fontSize(10).text(safe(order.customer_name)||'—',54,y+27,{width:230}).text(safe(order.vehicle_label)||'—',310,y+27,{width:230});doc.font('Helvetica').fontSize(8).text([order.customer_phone,order.agency_name&&`Agence : ${order.agency_name}`].filter(Boolean).map(safe).join('\n'),54,y+49,{width:230}).text([`VIN : ${safe(order.vin)||'—'}`,`Immatriculation : ${safe(order.registration_number)||'—'}`,`Kilométrage : ${safe(order.mileage_in)||'—'}`].join('\n'),310,y+49,{width:230});y+=106;
  const warranty=warrantyContextForDocument(order.warrantyDocumentContext??null,'repair_order');if(warranty)y=renderWarrantyDocumentSections(doc,warranty,'REPAIR_ORDER',y,(currentY,needed)=>currentY+needed>710?newPage():currentY);
  y=block('MOTIF / SYMPTÔMES',order.complaint,y);if(order.inspection)y=block('RÉCEPTION DU VÉHICULE',[order.received_at&&`Date et heure : ${deliveryDate(order.received_at)}`,`Véhicule : ${safe(order.vehicle_label)||'—'}`,`Immatriculation : ${safe(order.registration_number)||'—'}`,order.vin&&`VIN : ${safe(order.vin)}`,`Kilométrage d’entrée : ${safe(order.mileage_in)||'—'}`,`Niveau de carburant : ${safe(order.inspection.fuel_level)||'—'}`,`État intérieur / propreté : ${safe(order.inspection.cleanliness)||'—'}`,order.inspection.bodywork_damage&&`État extérieur / dommages : ${safe(order.inspection.bodywork_damage)}`,order.inspection.items_in_vehicle&&`Accessoires et objets présents : ${safe(order.inspection.items_in_vehicle)}`,order.inspection.observations&&`Observations de réception : ${safe(order.inspection.observations)}`].filter(Boolean).join('\n'),y);
  if(!order.officialSummary||(order.diagnostics??[]).length)y=block('DIAGNOSTIC',(order.diagnostics??[]).map((item:any)=>`${safe(item.diagnosis)}${item.recommendations?` — ${safe(item.recommendations)}`:''}`).join('\n'),y);if(!order.officialSummary||(order.interventions??[]).length)y=block('INTERVENTIONS RÉALISÉES',(order.interventions??[]).filter((item:any)=>item.status!=='cancelled').map((item:any)=>`${safe(item.description)} — ${item.status==='completed'?'Terminée':safe(item.status)}`).join('\n'),y);
  if(order.officialSummary){
    const team=(order.workflowTechnicians??[]).map((member:any)=>safe(member.name)).filter(Boolean).join(', ');
    if(team)y=block('ÉQUIPE TECHNIQUE',team,y);
    if((order.interventions??[]).length)y=block('DURÉES PRÉVUES ET RÉELLES',(order.interventions??[]).filter((task:any)=>task.status!=='cancelled').map((task:any)=>`${safe(task.description)} — prévue ${documentNumber(Number(task.planned_hours??0))} h ; réelle ${documentNumber(Number(task.actual_hours??0))} h`).join('\n')||'Aucune tâche',y);
    if((order.partReconciliation??[]).length)y=block('RAPPROCHEMENT DES PIÈCES',(order.partReconciliation??[]).map((part:any)=>`${safe(part.reference)} — ${safe(part.name)} : prévue ${documentNumber(Number(part.quantity_requested))}, livrée ${documentNumber(Number(part.quantity_delivered))}, consommée ${documentNumber(Number(part.quantity_consumed))}, retournée ${documentNumber(Number(part.quantity_returned))}, annulée ${documentNumber(Number(part.quantity_cancelled))}`).join('\n')||'Aucune pièce',y);
    const cancellations=(order.workflowHistory??[]).filter((entry:any)=>entry.action_code==='PART_NEED_CANCELLED').map((entry:any)=>{try{const note=JSON.parse(String(entry.note??'{}'));return `Annulation de ${documentNumber(Number(note.quantity))} pièce(s) : ${safe(note.reason)}`}catch{return''}}).filter(Boolean);
    if(order.preparation_notes||order.work_notes||order.reconciliation_notes||cancellations.length)y=block('OBSERVATIONS ET JUSTIFICATIONS',[order.preparation_notes&&`Préparation : ${safe(order.preparation_notes)}`,order.work_notes&&`Travaux : ${safe(order.work_notes)}`,order.reconciliation_notes&&`Rapprochement : ${safe(order.reconciliation_notes)}`,...cancellations].filter(Boolean).join('\n')||'Aucune observation',y);
    const control=order.qualityControls?.find((entry:any)=>entry.result==='passed')??order.qualityControls?.[0];
    if(control)y=block('CONTRÔLE QUALITÉ',[`Travaux prévus réalisés : ${control.planned_work_completed?'Oui':'Non'}`,`Défaut corrigé : ${control.defect_corrected?'Oui':'Non'}`,`Essai routier : ${control.road_test_performed?'Oui':'Non'}`,`Absence de fuite : ${control.no_leaks?'Oui':'Non'}`,`Niveaux contrôlés : ${control.levels_checked?'Oui':'Non'}`,`Propreté contrôlée : ${control.cleanliness_checked?'Oui':'Non'}`,control.observations&&`Observations : ${safe(control.observations)}`].filter(Boolean).join('\n'),y);
  }
  const documentItems=estimateMode?(order.estimateItems??[]):(order.items??[]).filter((item:any)=>item.status==='active');if(!order.officialSummary||documentItems.some((item:any)=>item.item_type==='part'))y=lines(estimateMode?'PIÈCES PROPOSÉES':'PIÈCES FACTURABLES',documentItems.filter((item:any)=>item.item_type==='part'),y);if(!order.officialSummary||documentItems.some((item:any)=>item.item_type==='labor'))y=lines(estimateMode?'MAIN-D’ŒUVRE HORAIRE PROPOSÉE':'MAIN-D’ŒUVRE HORAIRE FACTURABLE',documentItems.filter((item:any)=>item.item_type==='labor'),y);if(documentItems.some((item:any)=>item.item_type==='labor_flat'))y=lines(estimateMode?'MAIN-D’ŒUVRE FORFAITAIRE SUPPLÉMENTAIRE':'MAIN-D’ŒUVRE FORFAITAIRE FACTURABLE',documentItems.filter((item:any)=>item.item_type==='labor_flat'),y);
  if(y+154>720)y=newPage();const totals=summary??{},taxExempt=String(order.tax_mode??'TAXABLE')==='TAX_EXEMPT',totalRows=taxExempt?[['Sous-total',totals.subtotal],['Remises',totals.discount],['TVA','Sans TVA'],['TOTAL',totals.total]]:[['Sous-total HT',totals.subtotal],['Remises',totals.discount],['TVA',totals.tax],['TOTAL TTC',totals.total]];doc.roundedRect(310,y,243,126,4).fillAndStroke('#f8fafc','#cbd5e1');totalRows.forEach(([label,value],index)=>{doc.fillColor(index===3?'#8f1722':'#334155').font(index===3?'Helvetica-Bold':'Helvetica').fontSize(index===3?11:8).text(String(label),323,y+16+index*25,{width:95}).text(value==='Sans TVA'?String(value):money(value,currency),420,y+16+index*25,{width:120,align:'right'})});if(taxExempt&&order.tax_justification)doc.fillColor('#334155').font('Helvetica').fontSize(7).text(`Fondement fiscal : ${safe(order.tax_justification)}`,42,y+8,{width:240});
  const invoice=order.invoice;if(invoice)doc.fillColor('#111827').font('Helvetica').fontSize(8).text(`Facture : ${safe(invoice.invoice_number)}\nTotal facture : ${money(invoice.total,currency)}\nEncaissé : ${money(invoice.amount_paid,currency)}\nSolde : ${money(invoice.balance_due,currency)}`,42,y+8,{width:240});const qc=order.qualityControls?.find((entry:any)=>entry.result==='passed')??order.qualityControls?.[0];if(qc)doc.text(`Contrôle qualité : ${qc.result==='passed'?'Validé':'Refusé'}${qc.observations?`\n${safe(qc.observations)}`:''}`,42,y+74,{width:240});
  if(estimateMode){if(y+215>720)y=newPage();y=band('ACCEPTATION DU DEVIS',y+145)+12;doc.font('Helvetica-Bold').fontSize(8).fillColor('#111827').text('Signature du client',42,y,{width:200,align:'center'}).text('Responsable / agent · Signature et cachet',330,y,{width:223,align:'center'});doc.moveTo(42,y+145).lineTo(242,y+145).moveTo(330,y+145).lineTo(553,y+145).strokeColor('#94a3b8').stroke();}
  if(marks?.signatureBuffer||marks?.stampBuffer){
    if(!estimateMode&&y+150<=720){
      doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(7).text('VALIDATION OFFICIELLE',42,y+5,{width:250});
      drawOfficialMarksInZone(doc,marks,{x:42,y:y+20,width:250,height:125});
    }else{
      const markY=Math.max(y+(estimateMode?145:126),doc.y)+12;
      y=band('VALIDATION OFFICIELLE',markY+190>720?newPage():markY);
      drawOfficialMarksInZone(doc,marks,{x:303,y:y+6,width:250,height:145});
    }
  }
  drawDocumentFooter(doc,identity);doc.end();
 });
}
export async function renderQuotationDocument(id:string,marks:any=null){const[header]=await query<RowDataPacket[]>(`SELECT q.*,q.quotation_number number,q.created_at document_date,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,c.customer_code,c.phone customer_phone,c.email customer_email,c.address customer_address,CONCAT_WS(' ',u.first_name,u.last_name) salesperson_name,NULL related_number FROM quotations q JOIN customers c ON c.id=q.customer_id LEFT JOIN opportunities o ON o.id=q.opportunity_id LEFT JOIN users u ON u.id=o.assigned_user_id WHERE q.id=?`,[id]);if(!header)throw new HttpError(404,'Devis introuvable');const[items,raw]=await Promise.all([query<RowDataPacket[]>('SELECT * FROM quotation_items WHERE quotation_id=? ORDER BY id',[id]),loadWarrantyDocumentContext({quotationId:id})]);return render('DEVIS',header,items,warrantyContextForDocument(raw,'quotation'),'CONTRACT_COMPACT',marks)}
export async function renderProformaDocument(id:string,marks:ResolvedDocumentMarks|null=null){const[header]=await query<RowDataPacket[]>(`SELECT p.*,COALESCE(p.proforma_number,CONCAT('BROUILLON-',p.id)) number,p.created_at document_date,CASE WHEN p.customer_snapshot IS NOT NULL THEN COALESCE(NULLIF(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.company_name')),'null'),''),NULLIF(TRIM(CONCAT_WS(' ',NULLIF(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.first_name')),'null'),''),NULLIF(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.last_name')),'null'),''))),'') ) ELSE COALESCE(NULLIF(c.company_name,''),NULLIF(TRIM(CONCAT_WS(' ',c.first_name,c.last_name)),'')) END customer_name,COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.customer_code')),'null'),c.customer_code) customer_code,COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.customer_type')),'null'),c.customer_type) customer_type,COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.phone')),'null'),c.phone) customer_phone,COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.email')),'null'),c.email) customer_email,COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.customer_snapshot,'$.address')),'null'),c.address) customer_address,CONCAT_WS(' ',u.first_name,u.last_name) salesperson_name,q.quotation_number related_number FROM proformas p LEFT JOIN customers c ON c.id=p.customer_id LEFT JOIN users u ON u.id=p.responsible_user_id LEFT JOIN quotations q ON q.id=p.source_quotation_id WHERE p.id=?`,[id]);if(!header)throw new HttpError(404,'Pro forma introuvable');if(header.direct_recipient_snapshot){const direct=parsedJson(header.direct_recipient_snapshot,null);if(direct){header.customer_name=String(direct.company_name??[direct.first_name,direct.last_name].filter(Boolean).join(' '));header.customer_phone=direct.phone??null;header.customer_email=direct.email??null;header.customer_address=direct.address??null;header.customer_contact_name=direct.contact_name??null;header.customer_tax_identifier=direct.tax_identifier??null;header.customer_type=direct.customer_type;}}if(!String(header.customer_name??'').trim())throw new HttpError(409,'Identité client absente du snapshot de la pro forma');const items=await query<RowDataPacket[]>(`SELECT pi.*,v.version_id,v.vehicle_type,v.vin,CONCAT_WS(' ',COALESCE(NULLIF(b.name,''),NULLIF(v.identity_brand,'')),COALESCE(NULLIF(m.name,''),NULLIF(v.identity_model,'')),COALESCE(NULLIF(ve.name,''),NULLIF(v.identity_version,''))) vehicle_label FROM proforma_items pi LEFT JOIN vehicles v ON v.id=pi.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE pi.proforma_id=? ORDER BY pi.id`,[id]);const vins=items.map(item=>String(item.vin??'')).filter(Boolean);const clean=items.map(item=>({...item,description:redactVin(item.description,vins),technical_specs_snapshot:JSON.stringify(redactVin(parsedJson(item.technical_specs_snapshot,{}),vins))} as RowDataPacket));const display=header.source_sale_id&&clean.every(item=>item.vehicle_id!=null)?groupedVehicleDocumentLines(clean,false):clean;return render('FACTURE PRO FORMA',redactVin(header,vins) as RowDataPacket,display,null,'CONTRACT_COMPACT',marks,clean)}
export async function renderInvoiceDocument(id:string,marks:any=null){
  const[header]=await query<RowDataPacket[]>(`SELECT i.*,i.invoice_number number,i.issue_date document_date,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name),i.third_party_customer_name) customer_name,c.customer_code,COALESCE(c.phone,i.third_party_customer_phone) customer_phone,c.email customer_email,COALESCE(c.address,i.third_party_customer_address) customer_address,CONCAT_WS(' ',u.first_name,u.last_name) salesperson_name,CONCAT_WS(' / ',s.sale_number,q.quotation_number,ro.order_number,ps.sale_number) related_number,ps.id part_sale_id,(SELECT ds.delivery_id FROM delivery_services ds WHERE ds.invoice_id=i.id) delivery_service_delivery_id FROM invoices i LEFT JOIN customers c ON c.id=i.customer_id LEFT JOIN sales s ON s.id=i.sale_id LEFT JOIN quotations q ON q.id=s.quotation_id LEFT JOIN users u ON u.id=s.salesperson_id LEFT JOIN repair_orders ro ON ro.id=i.repair_order_id AND ro.agency_id=i.agency_id LEFT JOIN part_sales ps ON ps.invoice_id=i.id AND ps.agency_id=i.agency_id WHERE i.id=?`,[id]);
  if(!header)throw new HttpError(404,'Facture introuvable');
  const[items,raw]=await Promise.all([query<RowDataPacket[]>(`SELECT ii.*,(SELECT si.commercial_group_ref FROM sale_items si WHERE si.sale_id=? AND si.vehicle_id=ii.vehicle_id ORDER BY si.id LIMIT 1) commercial_group_ref,(SELECT si.commercial_unit_price FROM sale_items si WHERE si.sale_id=? AND si.vehicle_id=ii.vehicle_id ORDER BY si.id LIMIT 1) commercial_unit_price,v.version_id,v.vehicle_type,v.vin,CONCAT_WS(' ',COALESCE(NULLIF(b.name,''),NULLIF(v.identity_brand,'')),COALESCE(NULLIF(m.name,''),NULLIF(v.identity_model,'')),COALESCE(NULLIF(ve.name,''),NULLIF(v.identity_version,''))) vehicle_label FROM invoice_items ii LEFT JOIN vehicles v ON v.id=ii.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE ii.invoice_id=? ORDER BY ii.id`,[header.sale_id??null,header.sale_id??null,id]),loadWarrantyDocumentContext({invoiceId:id,asOf:header.issue_date?new Date(header.issue_date):undefined})]);
  let lines=header.sale_id&&header.invoice_type==='vehicle'&&items.every(item=>item.vehicle_id!=null)?groupedVehicleDocumentLines(items):invoiceDocumentLines(items);
  if(header.service_reception_group_id){
    const orders=await query<RowDataPacket[]>(`SELECT d.id diagnostic_id,ro.id repair_order_id,ro.order_number,v.vin,v.registration_number FROM service_diagnostics d JOIN repair_orders ro ON ro.id=d.repair_order_id JOIN vehicles v ON v.id=ro.vehicle_id WHERE d.reception_group_id=? ORDER BY d.reception_position`,[header.service_reception_group_id]);
    const links=await query<RowDataPacket[]>('SELECT ii.id item_id,roi.repair_order_id FROM invoice_items ii JOIN repair_order_items roi ON roi.id=ii.repair_order_item_id WHERE ii.invoice_id=?',[id]);
    const orderByItem=new Map(links.map(link=>[String(link.item_id),String(link.repair_order_id)]));
    const orderByDiagnostic=new Map(orders.map(order=>[String(order.diagnostic_id),String(order.repair_order_id)]));
    const grouped:RowDataPacket[]=[];
    for(const order of orders){
      const matched=items.filter(item=>orderByItem.get(String(item.id))===String(order.repair_order_id)||item.source_type==='DIAGNOSTIC_DEDUCTION'&&orderByDiagnostic.get(String(item.source_id))===String(order.repair_order_id));
      grouped.push(...invoiceDocumentLines(matched));
      const subtotal=Math.round(matched.reduce((sum,item)=>sum+Number(item.line_total)-Number(item.source_type==='DIAGNOSTIC_DEDUCTION'?item.discount:0)+Number(item.tax_amount??0),0)*100)/100;
      grouped.push({description:`Sous-total véhicule · ${order.order_number} · ${order.registration_number??'—'} · VIN ${order.vin}`,vehicleSubtotalAmount:subtotal} as RowDataPacket);
    }
    lines=grouped;
    header.related_number=String(header.service_reception_group_id);
  }
  const workshop=header.invoice_type==='workshop'||header.repair_order_id!=null;
  return render('FACTURE',header,lines,warrantyContextForDocument(!workshop&&header.sale_id&&items.filter(item=>item.vehicle_id!=null).length>1?null:raw,workshop?'workshop_invoice':'vehicle_invoice'),workshop?'WORKSHOP_INVOICE':header.sale_id?'CONTRACT_ACTIVE':'CONTRACT_COMPACT',marks);
}
export async function renderSaleOrderDocument(id:string,marks:any=null){const[header]=await query<RowDataPacket[]>(`SELECT s.*,s.sale_number number,s.created_at document_date,q.quotation_number related_number,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,c.customer_code,c.phone customer_phone,c.email customer_email,c.address customer_address,CONCAT_WS(' ',u.first_name,u.last_name) salesperson_name FROM sales s JOIN customers c ON c.id=s.customer_id LEFT JOIN quotations q ON q.id=s.quotation_id LEFT JOIN users u ON u.id=s.salesperson_id WHERE s.id=?`,[id]);if(!header)throw new HttpError(404,'Vente introuvable');const[items,raw]=await Promise.all([query<RowDataPacket[]>(`SELECT si.*,v.version_id,v.vehicle_type,v.vin,CONCAT_WS(' ',COALESCE(NULLIF(b.name,''),NULLIF(v.identity_brand,'')),COALESCE(NULLIF(m.name,''),NULLIF(v.identity_model,'')),COALESCE(NULLIF(ve.name,''),NULLIF(v.identity_version,''))) vehicle_label FROM sale_items si LEFT JOIN vehicles v ON v.id=si.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id WHERE si.sale_id=? ORDER BY si.id`,[id]),loadWarrantyDocumentContext({saleId:id,asOf:header.created_at?new Date(header.created_at):undefined})]);return render('BON DE COMMANDE',header,items.every(item=>item.vehicle_id!=null)?groupedVehicleDocumentLines(items):items,warrantyContextForDocument(items.length>1?null:raw,'sale'),'CONTRACT_COMPACT',marks)}

export async function renderPaymentReceiptData(payment:any,identityOverride?:any,marks:any=null){
 const identity=identityOverride??await identityFor(String(payment.agency_id)),currency=String(payment.currency_code??identity.currencyCode??'XAF'),chunks:Buffer[]=[];
 return new Promise<Buffer>((resolve,reject)=>{const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true,info:{Title:`REÇU DE PAIEMENT ${safe(payment.payment_number)}`}});doc.on('data',(x:Buffer)=>chunks.push(x));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
 drawIdentityHeader(doc,identity);
 doc.moveTo(42,110).lineTo(553,110).strokeColor('#8f1722').lineWidth(1.2).stroke();
 doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(20).text('REÇU DE PAIEMENT',42,126,{width:350});
 doc.fillColor('#111827').fontSize(11).text(safe(payment.payment_number),42,154);
 doc.font('Helvetica').fontSize(8).text(`Date d’encaissement : ${deliveryDate(payment.payment_date)||'—'}`,320,138,{width:233,align:'right'});
 doc.roundedRect(42,185,511,103,4).fillAndStroke('#f8fafc','#cbd5e1');
 doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(8).text('CLIENT',55,198).text('FACTURE',330,198);
 doc.fillColor('#111827').fontSize(11).text(safe(payment.customer_name)||'—',55,216,{width:245}).text(safe(payment.invoice_number)||'—',330,216,{width:205});
 doc.rect(42,313,511,27).fill('#8f1722');doc.fillColor('#fff').font('Helvetica-Bold').fontSize(8).text('MONTANT ENCAISSÉ',52,322);
 doc.roundedRect(42,340,511,78,4).fillAndStroke('#f8fafc','#cbd5e1');
 doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(23).text(money(payment.amount,currency),52,359,{width:491,align:'right'});
 doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(8).text('MODE DE PAIEMENT',52,451).text('RÉFÉRENCE DE TRANSACTION',315,451);
 doc.fillColor('#111827').font('Helvetica').fontSize(10).text(safe(payment.payment_method)||'—',52,467,{width:230}).text(safe(payment.reference)||'—',315,467,{width:230});
 doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(8).text('ENCAISSÉ PAR',52,516);
 doc.fillColor('#111827').font('Helvetica').fontSize(10).text(safe(payment.received_by_name)||'—',52,532,{width:300});
 doc.fillColor('#111827').font('Helvetica-Bold').fontSize(8).text('SIGNATURE ET CACHET DE L’ENTREPRISE',315,516,{width:220,align:'center'});
 doc.moveTo(315,684).lineTo(535,684).strokeColor('#94a3b8').stroke();
 drawOfficialMarksInZone(doc,marks,{x:315,y:538,width:220,height:145});drawDocumentFooter(doc,identity);doc.end()})
}

export async function renderDeliveryDocumentData(delivery:any,identityOverride?:any){
 const identity=identityOverride??await identityFor(String(delivery.agency_id)),chunks:Buffer[]=[];
 return new Promise<Buffer>((resolve,reject)=>{
  const doc=new PDFDocument({size:'A4',margin:42,bufferPages:true,info:{Title:`PROCÈS-VERBAL DE LIVRAISON ${safe(delivery.delivery_number)}`}});
  doc.on('data',(x:Buffer)=>chunks.push(x));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const pageHeader=()=>{drawIdentityHeader(doc,identity);doc.moveTo(42,110).lineTo(553,110).strokeColor('#8f1722').lineWidth(1.2).stroke();doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(17).text('PROCÈS-VERBAL DE LIVRAISON',42,126,{width:350}).fillColor('#111827').fontSize(11).text(safe(delivery.delivery_number),42,151);doc.font('Helvetica').fontSize(8).text(`Date de remise : ${deliveryDate(delivery.delivered_at||delivery.scheduled_at)||'—'}`,330,137,{width:223,align:'right'});};
  const nextPage=()=>{doc.addPage();pageHeader();return 180};
  const band=(title:string,y:number)=>{doc.roundedRect(42,y,511,23,3).fill('#8f1722');doc.fillColor('#fff').font('Helvetica-Bold').fontSize(8).text(title,52,y+8,{width:490});return y+23};
  const detailField=(label:string,value:unknown,x:number,y:number,width=225)=>{doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(7).text(label.toUpperCase(),x,y,{width});doc.fillColor('#111827').font('Helvetica').fontSize(9).text(safe(value)||'—',x,y+13,{width,height:27});};
  const card=(y:number,height:number)=>{doc.roundedRect(42,y,511,height,4).fillAndStroke('#f8fafc','#cbd5e1')};
  const list=(title:string,entries:{name:string;status:string}[],start:number)=>{let y=start;if(y+54>710)y=nextPage();y=band(title,y);const empty=entries.length===0,rows=empty?[{name:'Aucun élément enregistré',status:'—'}]:entries;for(const entry of rows){doc.font('Helvetica').fontSize(8.5);const h=Math.max(empty?20:27,doc.heightOfString(entry.name,{width:395})+(empty?5:12));if(y+h>710){y=nextPage();y=band(`${title} (SUITE)`,y)}doc.rect(42,y,511,h).strokeColor('#e2e8f0').stroke();doc.fillColor('#111827').font('Helvetica').fontSize(8.5).text(entry.name,52,y+(empty?4:7),{width:395});doc.fillColor(entry.status==='OK'?'#334155':'#8f1722').font('Helvetica-Bold').fontSize(8).text(entry.status,457,y+(empty?4:7),{width:84,align:'right'});y+=h}return y};
  const observations=[delivery.quality_notes&&`Contrôle qualité / réserves : ${safe(delivery.quality_notes)}`,delivery.customer_notes&&`Observations client : ${safe(delivery.customer_notes)}`,...(delivery.checklist??[]).filter((item:any)=>item.notes).map((item:any)=>`${safe(item.item_name)} : ${safe(item.notes)}`)].filter(Boolean) as string[];
  pageHeader();let y=180;
  card(y,95);doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(8).text('CLIENT ET LIVRAISON',52,y+10);detailField('Client',delivery.customer_name,52,y+30);detailField('Lieu de livraison',delivery.delivery_location,315,y+30);detailField('Responsable livraison',delivery.delivery_specialist_name,52,y+64);detailField('Date prévue',deliveryDate(delivery.scheduled_at),315,y+64);y+=99;
  card(y,95);doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(8).text('VÉHICULE REMIS',52,y+10);detailField('Véhicule',delivery.vehicle_label,52,y+30);detailField('VIN / châssis',delivery.vin,315,y+30);detailField('Immatriculation',delivery.registration_number,52,y+64);detailField('Kilométrage',delivery.mileage_at_delivery,315,y+64);y+=99;
  if(delivery.financialAuthorization){if(y+90>710)y=nextPage();card(y,78);doc.fillColor('#8f1722').font('Helvetica-Bold').fontSize(8).text('AUTORISATION FINANCIÈRE DE LIVRAISON',52,y+12);detailField('Solde restant lors de la remise',money(delivery.financialAuthorization.current_balance_due,String(delivery.financialAuthorization.currency_code)),52,y+31);detailField('Référence / échéance',`DEL-FIN-${String(delivery.financialAuthorization.id).padStart(6,'0')} · ${delivery.financialAuthorization.balance_due_date?deliveryDate(delivery.financialAuthorization.balance_due_date):'sans échéance'}`,315,y+31);y+=92;}
  if(delivery.services?.length)y=list('SERVICES ADDITIONNELS (DÉTAIL NON COMPTABLE)',delivery.services.map((service:any)=>({name:`${safe(service.name_snapshot)} — ${documentNumber(Number(service.quantity))} × ${money(service.unit_price_snapshot,String(service.currency_code))}`,status:'FACTURÉ'})),y);
  const warranty=warrantyContextForDocument(delivery.warrantyDocumentContext??null,'delivery');if(warranty)y=renderWarrantyDocumentSections(doc,warranty,'CONTRACT_ACTIVE',y,(currentY,needed)=>currentY+needed>710?nextPage():currentY);
  y=list('CONTRÔLE DE LIVRAISON',(delivery.checklist??[]).map((item:any)=>({name:safe(item.item_name),status:item.is_completed?'OK':'NON'})),y);
  y=list('DOCUMENTS ET ÉLÉMENTS REMIS',(delivery.documents??[]).map((item:any)=>({name:`${safe(item.document_name)}${item.is_required?' (obligatoire)':''}`,status:item.received?'OK':'NON'})),y+12);
  if(observations.length){if(y+65>710)y=nextPage();y=band('OBSERVATIONS ET RÉSERVES',y+12)+10;for(const [observationIndex,observation] of observations.entries()){const words=observation.split(/\s+/),parts:string[]=[];let part='';for(const word of words){if((part+' '+word).length>145&&part){parts.push(part);part=''}part+=(part?' ':'')+word}if(part)parts.push(part);if(parts.length>1&&(parts[parts.length-1]?.length??0)<45){const tail=parts.pop()!;parts[parts.length-1]=(parts[parts.length-1]??'')+' '+tail}for(const [pieceIndex,piece] of parts.entries()){if(observationIndex===observations.length-1&&parts.length-pieceIndex<=4&&y>555){y=nextPage();y=band('OBSERVATIONS ET RÉSERVES (SUITE)',y)+10}doc.font('Helvetica').fontSize(8.5);const h=Math.max(16,doc.heightOfString(piece,{width:490})+4);if(y+h>710){y=nextPage();y=band('OBSERVATIONS ET RÉSERVES (SUITE)',y)+10}doc.fillColor('#111827').font('Helvetica').fontSize(8.5).text(piece,52,y,{width:490});y+=h}y+=7}}
  if(y+230>739)y=nextPage();y=band('REMISE DU VÉHICULE / ACCEPTATION',y+12)+12;
  card(y,183);const signature=delivery.signatures?.[0];
  doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9).text('LE CLIENT',52,y+12,{width:220}).text('POUR LA CONCESSION',315,y+12,{width:220});
  doc.font('Helvetica').fontSize(8).text(`Nom : ${safe(signature?.signer_name)||'—'}`,52,y+31,{width:220}).text(`Responsable : ${safe(delivery.delivery_specialist_name)||'—'}`,315,y+31,{width:220});
  doc.fillColor('#64748b').font('Helvetica').fontSize(7).text('Signature manuscrite du client / réceptionnaire',52,y+56,{width:190,align:'center'});
  doc.moveTo(52,y+106).lineTo(242,y+106).strokeColor('#94a3b8').stroke();
  doc.moveTo(315,y+182).lineTo(535,y+182).strokeColor('#94a3b8').stroke();
  drawOfficialMarksInZone(doc,{signatureBuffer:delivery.userSignatureBuffer,stampBuffer:delivery.serviceStampBuffer,signatureIdentity:delivery.user_signature_identity,signatureFunction:delivery.user_signature_function,stampIdentity:delivery.service_stamp_identity},{x:315,y:y+43,width:220,height:138});
  doc.fillColor('#64748b').font('Helvetica').fontSize(7).text(`Date : ${deliveryDate(signature?.signed_at)||'—'}`,52,y+113,{width:220});
  drawDocumentFooter(doc,identity);doc.end()
 })
}

export async function renderDeliveryDocument(id:string,connection?:Pick<PoolConnection,'execute'>){const run=async(sql:string,params:any[]=[])=>connection?(await connection.execute<RowDataPacket[]>(sql,params))[0]:query<RowDataPacket[]>(sql,params),[delivery]=await run(`SELECT d.*,COALESCE(c.company_name,CONCAT_WS(' ',c.first_name,c.last_name)) customer_name,v.vin,v.registration_number,CONCAT_WS(' ',COALESCE(b.name,v.identity_brand),COALESCE(m.name,v.identity_model),COALESCE(ve.name,v.identity_version)) vehicle_label,CONCAT_WS(' ',u.first_name,u.last_name) delivery_specialist_name FROM deliveries d JOIN customers c ON c.id=d.customer_id JOIN vehicles v ON v.id=d.vehicle_id LEFT JOIN versions ve ON ve.id=v.version_id LEFT JOIN models m ON m.id=ve.model_id LEFT JOIN brands b ON b.id=m.brand_id LEFT JOIN users u ON u.id=d.delivery_specialist_id WHERE d.id=?`,[id]);if(!delivery)throw new HttpError(404,'Livraison introuvable');const[checklist,documents,signatures,warrantyDocumentContext,financialAuthorizations,services]=await Promise.all([run(`SELECT CONCAT(ci.name_snapshot,' — ',ii.name_snapshot) item_name,ii.is_completed,ii.notes FROM delivery_checklist_category_instances ci JOIN delivery_checklist_item_instances ii ON ii.category_instance_id=ci.id WHERE ci.delivery_id=? ORDER BY ci.sort_order_snapshot,ci.id,ii.sort_order_snapshot,ii.id`,[id]),run('SELECT document_name,is_required,received FROM delivery_documents WHERE delivery_id=? ORDER BY id',[id]),run(`SELECT ds.signer_name,ds.signature_data,ds.document_hash,ds.signed_at,us.file_url user_signature_url,us.file_hash user_signature_hash,CONCAT_WS(' ',su.first_name,su.last_name) user_signature_identity,COALESCE(NULLIF(su.job_title,''),NULLIF(ep.position_title,'')) user_signature_function,ssv.file_url service_stamp_url,ssv.file_hash service_stamp_hash,st.name service_stamp_identity FROM delivery_signatures ds LEFT JOIN user_signature_versions us ON us.id=ds.user_signature_version_id LEFT JOIN users su ON su.id=us.user_id LEFT JOIN employee_profiles ep ON ep.user_id=su.id LEFT JOIN service_stamp_versions ssv ON ssv.id=ds.service_stamp_version_id LEFT JOIN service_stamps st ON st.id=ssv.stamp_id WHERE ds.delivery_id=? ORDER BY ds.signed_at DESC LIMIT 1`,[id]),loadWarrantyDocumentContext({vehicleId:String(delivery.vehicle_id),saleId:String(delivery.sale_id),currentMileage:delivery.mileage_at_delivery==null?null:Number(delivery.mileage_at_delivery),asOf:delivery.delivered_at?new Date(delivery.delivered_at):undefined},connection),run("SELECT fa.*,CAST(JSON_UNQUOTE(JSON_EXTRACT(al.new_values,'$.currentBalanceDue')) AS DECIMAL(15,2)) current_balance_due FROM delivery_financial_authorizations fa JOIN audit_logs al ON al.entity_type='delivery_financial_authorization' AND al.entity_id=fa.id AND al.action='delivery.financial_authorization.used' WHERE fa.used_delivery_id=? AND fa.status='USED' ORDER BY al.id DESC LIMIT 1",[id]),run('SELECT name_snapshot,quantity,unit_price_snapshot,currency_code FROM delivery_services WHERE delivery_id=? ORDER BY id',[id])]);const mark=signatures[0],userSignatureBuffer=mark?.user_signature_url?await readDocumentFile(String(mark.user_signature_url),mark.user_signature_hash):null,serviceStampBuffer=mark?.service_stamp_url?await readDocumentFile(String(mark.service_stamp_url),mark.service_stamp_hash):null;return renderDeliveryDocumentData({...delivery,...mark,checklist,documents,signatures,warrantyDocumentContext,financialAuthorization:financialAuthorizations[0]??null,services,userSignatureBuffer,serviceStampBuffer})}

export async function renderVehicleDocumentData(vehicle:any,identityOverride?:any,warrantyOverride?:WarrantyDocumentContext|null){
 vehicle=redactVin(vehicle,vehicle.vin?[String(vehicle.vin)]:[]) as typeof vehicle;
 const identity=identityOverride??await identityFor(String(vehicle.agencyId??vehicle.agency_id)),warranty=warrantyContextForDocument(warrantyOverride===undefined&&vehicle.id?await loadWarrantyDocumentContext({vehicleId:String(vehicle.id),currentMileage:Number(vehicle.mileage??0)}):warrantyOverride??null,'vehicle'),chunks:Buffer[]=[];
 return new Promise<Buffer>((resolve,reject)=>{const doc=createDocument(`FICHE VÉHICULE ${safe(vehicle.stockNumber)}`);doc.on('data',(x:Buffer)=>chunks.push(x));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const date=`Éditée le : ${new Intl.DateTimeFormat('fr-CG',{dateStyle:'short',timeZone:'Africa/Brazzaville'}).format(new Date())}`,header=()=>drawDocumentHeader(doc,identity,'FICHE VÉHICULE',safe(vehicle.stockNumber),date),newPage=()=>{doc.addPage();header();return 180};header();
  let y=180;const ensure=(height:number)=>{if(y+height>680)y=newPage()};
  const section=(title:string)=>{ensure(52);y=drawSection(doc,title,y)};
  const row=(label:string,value:unknown)=>{const shown=value==null||value===''?'Non renseigné':safe(value);doc.font('Helvetica-Bold').fontSize(6.8);const labelHeight=doc.heightOfString(label.toUpperCase(),{width:132});doc.font('Helvetica').fontSize(8.2);const valueHeight=doc.heightOfString(shown,{width:351}),height=Math.max(23,labelHeight+13,valueHeight+13);ensure(height);doc.rect(42,y,511,height).strokeColor(documentStyle.colors.line).stroke();doc.fillColor(documentStyle.colors.muted).font('Helvetica-Bold').fontSize(6.8).text(label.toUpperCase(),52,y+7,{width:132,height:height-12});doc.fillColor(documentStyle.colors.text).font('Helvetica').fontSize(8.2).text(shown,190,y+7,{width:351,height:height-12});y+=height};
  doc.roundedRect(42,y,511,102,4).fillAndStroke(documentStyle.colors.surface,documentStyle.colors.border);doc.fillColor(documentStyle.colors.primary).font('Helvetica-Bold').fontSize(8).text('IDENTIFICATION',52,y+12);doc.fillColor(documentStyle.colors.text).fontSize(12).text([ [vehicle.brand,vehicle.model].map(safe).filter(Boolean).join(' '),safe(vehicle.version)].filter(Boolean).join(' — '),52,y+30,{width:489});doc.font('Helvetica').fontSize(8.5).text(`Immatriculation : ${safe(vehicle.registrationNumber)||'Non immatriculé'}\nStock : ${safe(vehicle.stockNumber)||'—'} · Catégorie : ${String(vehicle.vehicleType)==='new'?'Véhicule neuf':String(vehicle.vehicleType)==='used'?'Véhicule d’occasion':safe(vehicle.vehicleType)||'Non renseignée'}`,52,y+51,{width:489});y+=116;
  const standard=vehicleDocumentSpecs({
   year:vehicle.year,bodyType:vehicle.bodyType,color:vehicle.color,interiorColor:vehicle.interiorColor,
   engine:vehicle.engine,fuelType:vehicle.fuelType,transmission:vehicle.transmission,fiscalPower:vehicle.fiscalPower,
   realPower:vehicle.realPower,co2Emissions:vehicle.co2Emissions,mileage:vehicle.mileage,
   firstRegistrationDate:vehicle.firstRegistrationDate,
  });
  if(standard.length){section('INFORMATIONS DU VÉHICULE');for(const item of standard)row(...item)}
  section('STOCK ET INFORMATIONS COMMERCIALES');for(const item of [['Statut',vehicleDocumentStatusLabel(vehicle.status)],['Agence',vehicle.agencyName],['Emplacement',vehicle.locationName],['Type d’emplacement',String(vehicle.locationType??'').toUpperCase()==='SHOWROOM'?'Showroom':vehicle.locationType],['Date d’entrée',documentDate(vehicle.entryDate)],['Prix de vente',money(vehicle.salePrice??0,vehicle.currencyCode??'XAF')],['Fournisseur',vehicle.supplierName],['Observations',vehicle.notes]] as Array<[string,unknown]>)row(...item);
  const standardLabels=new Set(standard.map(([label])=>label));
  const technical=vehicleDocumentSpecs(vehicle.technicalValues).filter(([label])=>!standardLabels.has(label));
  if(technical.length){section('CARACTÉRISTIQUES TECHNIQUES ENREGISTRÉES');for(const item of technical)row(...item)}
  if(Array.isArray(vehicle.features)&&vehicle.features.length){section('ÉQUIPEMENTS ET OPTIONS');row('Équipements enregistrés',vehicle.features.join(' • '))}
  if(warranty){y+=12;y=renderWarrantyDocumentSections(doc,warranty,'VEHICLE_CURRENT',y,(currentY,needed)=>{if(currentY+needed>710)return newPage();return currentY})}
  const images:Array<{buffer?:Buffer;error?:string;isIllustration?:boolean;isPrimary?:boolean}>=Array.isArray(vehicle.images)?vehicle.images:[];
  drawVehicleGallery(doc,'PHOTOGRAPHIES',images.map((image,index)=>({
   buffer:image.buffer,error:image.error,
   caption:image.isIllustration?'ILLUSTRATION DU MODÈLE':`PHOTOGRAPHIE ${index+1}${image.isPrimary?' — PRINCIPALE':''}`,
  })),y,newPage);
  drawDocumentFooter(doc,identity);doc.end();
 })
}

export async function renderDeliveryPlanningDocumentData(rows:any[],date:string,identityOverride:any){
 const identity=identityOverride,chunks:Buffer[]=[];
 return new Promise<Buffer>((resolve,reject)=>{const doc=createDocument(`PLANNING DES LIVRAISONS ${date}`);doc.on('data',(x:Buffer)=>chunks.push(x));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const pageHeader=()=>{drawDocumentHeader(doc,identity,'PLANNING DES LIVRAISONS',date,`Date du planning : ${deliveryDate(date)}`)};
  const tableHeader=(y:number)=>{doc.rect(42,y,511,24).fill(documentStyle.colors.primary);doc.fillColor('#fff').font('Helvetica-Bold').fontSize(7);[['Heure',48,42],['Référence',94,82],['Client',180,120],['Véhicule',304,145],['Statut',453,92]].forEach(([label,x,width])=>doc.text(String(label),Number(x),y+8,{width:Number(width)}));return y+24};
  pageHeader();let y=tableHeader(180);for(const row of rows){const vehicle=safe(row.vehicle_label),client=safe(row.customer_name),location=safe(row.delivery_location)||'Concession',status=safe(row.status),height=Math.max(34,doc.heightOfString(`${vehicle}\n${location}`,{width:141})+12);if(y+height>700){doc.addPage();pageHeader();y=tableHeader(180)}doc.rect(42,y,511,height).strokeColor(documentStyle.colors.line).stroke();doc.fillColor(documentStyle.colors.text).font('Helvetica').fontSize(7.5).text(String(row.scheduled_at??'').slice(11,16),48,y+8,{width:42}).font('Helvetica-Bold').text(safe(row.delivery_number),94,y+8,{width:82}).font('Helvetica').text(client,180,y+8,{width:120}).text(`${vehicle}\n${location}`,304,y+8,{width:145}).text(status,453,y+8,{width:92});y+=height}if(!rows.length)doc.fillColor(documentStyle.colors.muted).font('Helvetica').fontSize(9).text('Aucune livraison planifiée.',52,y+12);
  drawDocumentFooter(doc,identity);doc.end();
 })
}
