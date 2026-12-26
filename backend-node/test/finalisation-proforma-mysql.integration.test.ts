import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import supertest from 'supertest';
import {PNG} from 'pngjs';
import {createApp} from '../src/app.js';
import {pool,query} from '../src/config/database.js';
import {renderInvoiceDocument,renderVehicleDocumentData} from '../src/modules/documents/commercial-document.js';
import {createMysqlActor,ensureMysqlHttpAdministrator} from './helpers/mysql-auth-session-fixture.js';

const enabled=process.env.FINALISATION_PROFORMA_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());
const extractText=process.env.FINALISATION_PDF_TEXT_TEST!=='0';
function extracted(pdf:Buffer){
 assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 if(!extractText)return null;
 const directory=mkdtempSync(path.join(tmpdir(),'lca-fin01-pdf-'));
 try{const file=path.join(directory,'document.pdf');writeFileSync(file,pdf);const result=spawnSync('pdftotext',[file,'-'],{timeout:10000});assert.equal(result.status,0,result.stderr?.toString()??result.error?.message);return result.stdout.toString('utf8')}
 finally{rmSync(directory,{recursive:true,force:true})}
}

test(`FIN-01/02 MySQL 8.4 : destinataires directs, archives et ${extractText?'texte PDF sans VIN':'structure PDF'}`,{skip:!enabled,timeout:120000},async()=>{
 assert.match(String(process.env.DB_NAME),/test|isolated|isolee|integrations|fin01/i,'Base isolée de qualification requise');
 const actor=await ensureMysqlHttpAdministrator(['proformas.create','proformas.view','proformas.update','proformas.issue','proformas.export','vehicles.view','vehicles.images.manage','customers.create','sales.create','sales.view','ged.view','crm.prospect.view']);
 const api=supertest(createApp()),auth=(test:supertest.Test)=>test.set('Authorization',`Bearer ${actor.accessToken}`);
 const customersBefore=Number((await query<RowDataPacket[]>('SELECT COUNT(*) total FROM customers WHERE agency_id=?',[actor.agencyId]))[0]?.total);
 const add=async(sql:string,values:unknown[])=>String((await pool.execute<ResultSetHeader>(sql,values))[0].insertId);
 const suffix=randomUUID().replaceAll('-','').slice(0,9),phoneDigits=(BigInt(`0x${suffix}`)%10000000n).toString().padStart(7,'0');
 const brand=await add('INSERT INTO brands(name,code) VALUES(?,?)',[`Marque ${suffix}`,`BF${suffix}`]);
 const model=await add('INSERT INTO models(brand_id,name,code) VALUES(?,?,?)',[brand,`Modèle ${suffix}`,`MF${suffix}`]);
 const version=await add('INSERT INTO versions(model_id,name,code) VALUES(?,?,?)',[model,`Version ${suffix}`,`VF${suffix}`]);
 const catalog=await add('INSERT INTO commercial_models(version_id,catalog_price) VALUES(?,?)',[version,12000000]);
 const alternateVersion=await add('INSERT INTO versions(model_id,name,code) VALUES(?,?,?)',[model,`Autre version ${suffix}`,`VA${suffix}`]);
 const alternateCatalog=await add('INSERT INTO commercial_models(version_id,catalog_price) VALUES(?,?)',[alternateVersion,12000000]);
 await pool.execute('UPDATE commercial_models SET is_commercially_available=FALSE WHERE id=?',[catalog]);
 const crmActor=await createMysqlActor({label:'CRM besoins',agencyId:actor.agencyId,permissions:[{code:'crm.prospect.create',scope:'AGENCY'},{code:'crm.prospect.view',scope:'AGENCY'}]});
 const crmAuth=(request:supertest.Test)=>request.set('Authorization',`Bearer ${crmActor.accessToken}`);
 const leadModels=await crmAuth(api.get('/api/crm/vehicle-need-models'));
 assert.equal(leadModels.status,200,leadModels.text);
 assert.ok(leadModels.body.some((entry:{id:string})=>entry.id===catalog),'Un modèle sans disponibilité commerciale reste sélectionnable pour un besoin CRM');
 assert.ok(leadModels.body.some((entry:{id:string})=>entry.id===alternateCatalog));
 const lead=await crmAuth(api.post('/api/leads')).send({title:`Besoin ${suffix}`,firstName:'Aline',lastName:'Essai',phone:`+242 06${phoneDigits}`,vehicleNeeds:[{commercialModelId:catalog,quantity:2},{commercialModelId:alternateCatalog,quantity:1}]});
 assert.equal(lead.status,201,lead.text);
 assert.deepEqual(lead.body.vehicleNeeds,[{commercialModelId:catalog,quantity:2},{commercialModelId:alternateCatalog,quantity:1}]);
 await pool.execute('UPDATE commercial_models SET is_commercially_available=TRUE WHERE id=?',[catalog]);
 const vin=`WVWZZZ1KZ6W${suffix.slice(0,6).toUpperCase()}`;
 const vehicle=await add("INSERT INTO vehicles(version_id,agency_id,vin,status,is_commercial_stock,sale_price,stock_number) VALUES(?,?,?,'available',TRUE,?,?)",[version,actor.agencyId,vin,12000000,`STK-${suffix}`]);
 const image=new PNG({width:96,height:64});for(let pixel=0;pixel<image.data.length;pixel+=4){image.data[pixel]=55;image.data[pixel+1]=122;image.data[pixel+2]=180;image.data[pixel+3]=255}
 const imageBytes=PNG.sync.write(image),uploaded=await auth(api.post(`/api/vehicles/${vehicle}/images`)).send({images:[{name:'photographie-qualification.png',dataUrl:`data:image/png;base64,${imageBytes.toString('base64')}`}]});assert.equal(uploaded.status,201,uploaded.text);
 const [photoBefore]=await query<RowDataPacket[]>('SELECT id,file_path FROM vehicle_images WHERE vehicle_id=?',[vehicle]);assert.ok(photoBefore);
 const individual={customerType:'individual',firstName:'Aline',lastName:'Essai',phone:`+242 06${phoneDigits}`,email:`aline-${suffix}@example.invalid`,address:'Brazzaville'};
 const created=await auth(api.post('/api/proformas')).send({directRecipient:individual,items:[{vehicleId:vehicle,quantity:1,unitPrice:12000000,discount:0},{commercialModelId:catalog,quantity:2,unitPrice:12000000,discount:0}],validUntil:'2027-12-31',clientRequestId:randomUUID()});
 assert.equal(created.status,201,created.text);const id=String(created.body.id);
 assert.equal(created.body.customer_id,null);assert.equal(created.body.customer_name,'Aline Essai');
 assert.equal(Number((await query<RowDataPacket[]>('SELECT COUNT(*) total FROM customers WHERE agency_id=?',[actor.agencyId]))[0]?.total),customersBefore);
 const updatedPhone=`+242 07${phoneDigits}`;
 const updated=await auth(api.patch(`/api/proformas/${id}`)).send({directRecipient:{...individual,phone:updatedPhone}});
 assert.equal(updated.status,200,updated.text);assert.equal(updated.body.customer_phone,updatedPhone);
 const draft=await auth(api.get(`/api/proformas/${id}/pdf`));assert.equal(draft.status,200,draft.text);
 const draftText=extracted(draft.body as Buffer);if(draftText){assert.match(draftText,/Aline Essai/);assert.ok(draftText.includes(updatedPhone));assert.doesNotMatch(draftText,new RegExp(vin))}
 const issued=await auth(api.post(`/api/proformas/${id}/issue`)).send({});assert.equal(issued.status,200,issued.text);
 const official=await auth(api.get(`/api/proformas/${id}/pdf`));assert.equal(official.status,200,official.text);
 const officialText=extracted(official.body as Buffer);if(officialText){assert.match(officialText,/Aline Essai/);assert.match(officialText,/FICHE VÉHICULE 1/);assert.doesNotMatch(officialText,new RegExp(vin))}
 const pdfInfo=spawnSync('pdfinfo',['-'],{input:official.body as Buffer,timeout:10000});assert.equal(pdfInfo.status,0,pdfInfo.stderr.toString());assert.doesNotMatch(pdfInfo.stdout.toString(),new RegExp(vin));assert.doesNotMatch(String(official.headers['content-disposition']??''),new RegExp(vin));
  const [photoSnapshot]=await query<RowDataPacket[]>('SELECT selected_images_snapshot FROM proforma_items WHERE proforma_id=? AND vehicle_id=?',[id,vehicle]);assert.ok(JSON.stringify(photoSnapshot.selected_images_snapshot).includes(String(photoBefore.file_path)));
  const pdfImages=spawnSync('pdfimages',['-list','-'],{input:official.body as Buffer,timeout:10000});assert.equal(pdfImages.status,0,pdfImages.stderr.toString());assert.match(pdfImages.stdout.toString(),/\n\s*\d+\s+\d+\s+image\s/);
 const [archive]=await query<RowDataPacket[]>('SELECT entity_type,entity_id FROM documents WHERE source_key=?',[`proforma:${id}:issued:v1`]);assert.equal(archive?.entity_type,'proforma');assert.equal(String(archive?.entity_id),id);
 const customer=await auth(api.post('/api/customers')).send({customerType:'individual',firstName:individual.firstName,lastName:individual.lastName,phone:individual.phone,email:individual.email,address:individual.address});
 assert.equal(customer.status,201,customer.text);const customerId=String(customer.body.id);
 const duplicates=await auth(api.post('/api/customers')).send({customerType:'individual',firstName:individual.firstName,lastName:individual.lastName,phone:individual.phone,email:individual.email});assert.equal(duplicates.status,409,duplicates.text);
 const existingCustomerProforma=await auth(api.post('/api/proformas')).send({customerId,items:[{commercialModelId:catalog,quantity:1,unitPrice:12000000,discount:0}],validUntil:'2027-12-31',clientRequestId:randomUUID()});assert.equal(existingCustomerProforma.status,201,existingCustomerProforma.text);assert.equal(String(existingCustomerProforma.body.customer_id),customerId);
 const existingCustomerIssue=await auth(api.post(`/api/proformas/${existingCustomerProforma.body.id}/issue`)).send({});assert.equal(existingCustomerIssue.status,200,existingCustomerIssue.text);
 const existingCustomerPdf=await auth(api.get(`/api/proformas/${existingCustomerProforma.body.id}/pdf`));assert.equal(existingCustomerPdf.status,200,existingCustomerPdf.text);if(extractText)assert.match(extracted(existingCustomerPdf.body as Buffer)??'',/Aline Essai/);
 const second=await add("INSERT INTO vehicles(version_id,agency_id,vin,status,is_commercial_stock,sale_price,stock_number) VALUES(?,?,?,'available',TRUE,?,?)",[version,actor.agencyId,`WVWZZZ1KZ6X${suffix.slice(0,6).toUpperCase()}`,12000000,`STK-B-${suffix}`]);
 const third=await add("INSERT INTO vehicles(version_id,agency_id,vin,status,is_commercial_stock,sale_price,stock_number) VALUES(?,?,?,'available',TRUE,?,?)",[version,actor.agencyId,`WVWZZZ1KZ6Y${suffix.slice(0,6).toUpperCase()}`,12000000,`STK-C-${suffix}`]);
 const sale=await auth(api.post('/api/sales')).send({customerId,sourceProformaId:id,agencyId:actor.agencyId,idempotencyKey:randomUUID(),depositAmount:0,taxMode:'TAXABLE',priceInputMode:'HT',items:[vehicle,second,third].map(vehicleId=>({vehicleId,discount:0,warranty:{decision:'NOT_APPLICABLE'}}))});
 assert.equal(sale.status,201,sale.text);const saleId=String(sale.body.id);
 const links=await query<RowDataPacket[]>('SELECT si.vehicle_id,si.source_proforma_item_id,s.source_proforma_id,s.customer_id FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.sale_id=? ORDER BY si.id',[saleId]);
 assert.equal(links.length,3);assert.ok(links.every(line=>String(line.source_proforma_id)===id&&String(line.customer_id)===customerId&&line.source_proforma_item_id));
 const [photoAfter]=await query<RowDataPacket[]>('SELECT id,file_path FROM vehicle_images WHERE vehicle_id=?',[vehicle]);assert.deepEqual(photoAfter,photoBefore,'La photographie reste liée au véhicule après pro forma et vente');
 const invoice=await add("INSERT INTO invoices(invoice_number,customer_id,agency_id,sale_id,invoice_type,status,issue_date,subtotal,total,balance_due) VALUES(?,?,?,?,'vehicle','draft',CURDATE(),36000000,36000000,36000000)",[ `FAC-FIN-${suffix}`,customerId,actor.agencyId,saleId]);
 for(const row of links)await pool.execute('INSERT INTO invoice_items(invoice_id,vehicle_id,description,quantity,unit_price,line_total) VALUES(?,?,?,1,12000000,12000000)',[invoice,row.vehicle_id,'Véhicule de qualification']);
 const invoiceText=extracted(await renderInvoiceDocument(invoice));if(invoiceText)assert.match(invoiceText,new RegExp(vin));
 const unversioned=await add("INSERT INTO vehicles(agency_id,vin,status,is_commercial_stock,sale_price,stock_number,identity_brand,identity_model) VALUES(?,?,'available',TRUE,?,?,?,?)",[actor.agencyId,`WVWZZZ1KZ6Z${suffix.slice(0,6).toUpperCase()}`,12000000,`STK-D-${suffix}`,`Marque ${suffix}`,`Modèle ${suffix}`]);
 await pool.execute('INSERT INTO invoice_items(invoice_id,vehicle_id,description,quantity,unit_price,line_total) VALUES(?,?,?,1,12000000,12000000)',[invoice,unversioned,'']);
 const unversionedInvoiceText=extracted(await renderInvoiceDocument(invoice));if(unversionedInvoiceText)assert.match(unversionedInvoiceText,new RegExp(`Marque ${suffix} Modèle ${suffix}`));
 const cardText=extracted(await renderVehicleDocumentData({stockNumber:`STK-${suffix}`,vin,brand:`Marque ${suffix}`,model:`Modèle ${suffix}`,notes:`VIN : ${vin}`,vehicleType:'new',salePrice:12000000,images:[]},{legalName:'LCA Qualification',logoCandidates:[]},null));if(cardText)assert.doesNotMatch(cardText,new RegExp(vin));
 const company=await auth(api.post('/api/proformas')).send({directRecipient:{customerType:'company',companyName:'Société Essai',contactName:'Mme Contact',phone:`+242 08${phoneDigits}`,taxIdentifier:`NIU-${suffix}`},items:[{commercialModelId:catalog,quantity:2,unitPrice:12000000,discount:0}],validUntil:'2027-12-31',clientRequestId:randomUUID()});
 assert.equal(company.status,201,company.text);assert.equal(company.body.customer_name,'Société Essai');
 const companyPdf=await auth(api.get(`/api/proformas/${company.body.id}/pdf`));assert.equal(companyPdf.status,200,companyPdf.text);const companyText=extracted(companyPdf.body as Buffer);if(companyText){assert.match(companyText,/Société Essai/);assert.match(companyText,/Mme Contact/);assert.match(companyText,new RegExp(`NIU-${suffix}`))}
 const companyIssued=await auth(api.post(`/api/proformas/${company.body.id}/issue`)).send({});assert.equal(companyIssued.status,200,companyIssued.text);
 const prospectProforma=await auth(api.post('/api/proformas')).send({opportunityId:lead.body.opportunityId,items:[{commercialModelId:catalog,quantity:1,unitPrice:12000000,discount:0}],validUntil:'2027-12-31',clientRequestId:randomUUID()});assert.equal(prospectProforma.status,201,prospectProforma.text);assert.ok(prospectProforma.body.customer_id);
 const prospectIssued=await auth(api.post(`/api/proformas/${prospectProforma.body.id}/issue`)).send({});assert.equal(prospectIssued.status,200,prospectIssued.text);
 const prospectPdf=await auth(api.get(`/api/proformas/${prospectProforma.body.id}/pdf`));assert.equal(prospectPdf.status,200,prospectPdf.text);if(extractText)assert.match(extracted(prospectPdf.body as Buffer)??'',/Aline Essai/);
});
