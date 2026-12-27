import assert from 'node:assert/strict';
import {after,before,beforeEach,test} from 'node:test';
import request from 'supertest';
import type {PoolConnection} from 'mysql2/promise';
import {createApp} from '../src/app.js';
import {env} from '../src/config/env.js';
import {pool} from '../src/config/database.js';
import {markCrmTestDriveStarted,requireCrmAppointmentForTestDrive} from '../src/modules/showroom/showroom-test-drive.js';
import {issueTestAccessToken} from './helpers/auth-session-fixture.js';
import {readFileSync} from 'node:fs';

function appointmentConnection(stage:string,hasAppointment:boolean){
  const writes:string[]=[];
  const connection={execute:async(sql:string)=>{if(sql.includes('SELECT o.id,o.stage'))return[[{id:'20',stage,has_valid_appointment:hasAppointment?1:0}],[]];writes.push(sql);return[{affectedRows:1},[]]}} as unknown as PoolConnection;
  return{connection,writes};
}

test('A1 qualified sans rendez-vous refuse l’essai et ne change pas le stage',async()=>{const{connection,writes}=appointmentConnection('qualified',false);await assert.rejects(()=>requireCrmAppointmentForTestDrive(connection,'10'),(error:any)=>error.status===409);assert.equal(writes.length,0)});
test('A2 appointment avec rendez-vous valide autorise sans déplacer le pipeline',async()=>{const{connection,writes}=appointmentConnection('appointment',true);const opportunityId=await requireCrmAppointmentForTestDrive(connection,'10');await markCrmTestDriveStarted(connection,opportunityId);assert.equal(opportunityId,'20');assert.equal(writes.length,0)});
test('A3 contacted avec rendez-vous valide autorise l’essai sans déplacer le pipeline',async()=>{const{connection,writes}=appointmentConnection('contacted',true);assert.equal(await requireCrmAppointmentForTestDrive(connection,'10'),'20');assert.equal(writes.length,0)});
test('A4 un essai Showroom sans opportunité CRM conserve le comportement historique',async()=>{let calls=0;const connection={execute:async()=>{calls++;return[[],[]]}} as unknown as PoolConnection;assert.equal(await requireCrmAppointmentForTestDrive(connection,null),null);await markCrmTestDriveStarted(connection,null);assert.equal(calls,0)});

const originalExecute=pool.execute.bind(pool),originalGetConnection=pool.getConnection.bind(pool);
let quote={id:'50',quotation_number:'DEV-50',opportunity_id:'20',customer_id:'30',agency_id:'1',created_by:'200',created_by_name:'Manager Un',commercial_owner_id:'100',commercial_owner_name:'Agent A',status:'draft',valid_until:null,subtotal:10000000,discount_total:0,tax_total:0,total:10000000,notes:null,created_at:'2026-09-08',vehicle_id:'40',vehicle_label:'LCA One',stock_number:'ST-40',description:'Véhicule',quantity:1,unit_price:10000000,discount:0,tax_rate:0,line_total:10000000,sale_price:10000000};
let capturedSalespersonId:string|null=null,quotationAudited=false;
const token=(role:string,id:string,agencyId:string|null)=>{const scope=role==='SALES_AGENT'?'OWN':'AGENCY';return issueTestAccessToken({userId:id,roles:[role],agencyId,mockRbac:true,permissions:['quotations.view','quotations.update','quotations.validate','quotations.convert','quotations.discount.manage','sales.view','sales.create','sales.update','sales.assign'].map(code=>({code,scope}))})};

before(()=>{
  (pool as any).execute=async(sql:string,params:unknown[]=[])=>{
    if(sql.includes('FROM agencies a JOIN concessions c'))return[[{agency_id:'1',agency_name:'Agence',concession_id:'1',trade_name:'LCA',legal_name:'LCA',currency_code:'XAF',timezone:'Africa/Brazzaville'}],[]];
    if(sql.includes('SELECT setting_value FROM settings'))return[[],[]];
    if(sql.includes('FROM quotations q')&&sql.includes('WHERE q.id=?')){const ownerAllowed=!sql.includes('COALESCE(o.assigned_user_id,q.created_by)=?')||params.map(String).includes(quote.commercial_owner_id),agencyAllowed=!sql.includes('q.agency_id=?')||params.map(String).includes(quote.agency_id);return String(params[0])===quote.id&&ownerAllowed&&agencyAllowed?[[quote],[]]:[[],[]]}
    if(sql.includes('FROM quotations WHERE id=?'))return[[{...quote,customer_id:'30',document_identity_snapshot:JSON.stringify({tradeName:'LCA'})}],[]];
    if(sql.includes('FROM quotations q'))return[sql.includes('COALESCE(o.assigned_user_id,q.created_by)=?')&&!params.map(String).includes(quote.commercial_owner_id)?[]:[quote],[]];
    if(sql.includes('FROM sales s')){const row={id:'70',sale_number:'V-70',agency_id:'1',customer_id:'30',salesperson_id:'100'};if(sql.includes('s.salesperson_id=?')&&!params.map(String).includes('100'))return[[],[]];return[[row],[]]}
    return[[],[]];
  };
  (pool as any).getConnection=async()=>({beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},execute:async(sql:string,params:unknown[]=[])=>{
    if(sql.includes('FROM agencies a JOIN concessions c'))return[[{agency_id:'1',agency_name:'Agence',concession_id:'1',trade_name:'LCA',legal_name:'LCA',currency_code:'XAF',timezone:'Africa/Brazzaville'}],[]];
    if(sql.includes('SELECT setting_value FROM settings'))return[[],[]];
    if(sql.includes('SELECT q.*')&&sql.includes('FOR UPDATE')){const ownerAllowed=!sql.includes('COALESCE(o.assigned_user_id,q.created_by)=?')||params.map(String).includes(quote.commercial_owner_id),agencyAllowed=!sql.includes('q.agency_id=?')||params.map(String).includes(quote.agency_id);return ownerAllowed&&agencyAllowed?[[{...quote,lead_id:'10',assigned_user_id:'100'}],[]]:[[],[]]}
    if(sql.includes('SELECT id FROM agencies'))return[[{id:'1'}],[]];
    if(sql.includes('FROM customers WHERE'))return[[{id:'30',agency_id:'1'}],[]];
    if(sql.includes('FROM vehicles WHERE'))return[[{id:'40',agency_id:'1',status:'available',vin:'VIN40',stock_number:'ST-40',catalog_price:10000000,sale_price:10000000}],[]];
    if(sql.includes('FROM opportunities WHERE'))return[[{id:'20',lead_id:'10',customer_id:'30',assigned_user_id:'100',stage:'offer'}],[]];
    if(sql.includes('FROM quotations q JOIN quotation_items'))return[[quote],[]];
    if(sql.includes('FROM users u JOIN user_roles'))return[[{id:'100'}],[]];
    if(sql.includes('SELECT id FROM sales')||sql.includes('FROM reservations WHERE'))return[[],[]];
    if(sql.includes('UPDATE quotations SET status=')){quote={...quote,status:String(params[0]),document_identity_snapshot:params[1]};return[{affectedRows:1},[]]}
    if(sql.includes('INSERT INTO audit_logs')){quotationAudited=true;return[{affectedRows:1},[]]}
    if(sql.includes('INSERT INTO sales(')){capturedSalespersonId=String(params[5]);return[{insertId:70,affectedRows:1},[]]}
    return[{affectedRows:1},[]];
  }});
});
after(()=>{(pool as any).execute=originalExecute;(pool as any).getConnection=originalGetConnection});
beforeEach(()=>{quote={...quote,agency_id:'1',created_by:'200',created_by_name:'Manager Un',commercial_owner_id:'100',commercial_owner_name:'Agent A',assigned_user_id:'100',status:'draft',document_identity_snapshot:null};capturedSalespersonId=null;quotationAudited=false});

test('B1/B2 le propriétaire lit un devis historique sans pouvoir le modifier',async()=>{const auth=`Bearer ${token('SALES_AGENT','100','1')}`;const read=await request(createApp()).get('/api/quotations/50').set('Authorization',auth);assert.equal(read.status,200);assert.equal(read.body.salespersonId,'100');assert.equal(read.body.createdById,'200');const update=await request(createApp()).patch('/api/quotations/50').set('Authorization',auth).send({notes:'Suivi propriétaire'});assert.equal(update.status,410);assert.equal(quote.status,'draft')});
test('B3 un autre commercial de la même agence est masqué en lecture et la modification est désactivée',async()=>{const auth=`Bearer ${token('SALES_AGENT','101','1')}`;assert.equal((await request(createApp()).get('/api/quotations/50').set('Authorization',auth)).status,404);assert.equal((await request(createApp()).patch('/api/quotations/50').set('Authorization',auth).send({discount:1})).status,410);assert.equal(quote.status,'draft')});
test('B3 la liste SALES_AGENT suit opportunity.assigned_user_id',async()=>{const own=await request(createApp()).get('/api/quotations').set('Authorization',`Bearer ${token('SALES_AGENT','100','1')}`),other=await request(createApp()).get('/api/quotations').set('Authorization',`Bearer ${token('SALES_AGENT','101','1')}`);assert.equal(own.body.length,1);assert.equal(other.body.length,0)});
test('B4 le manager de la même agence lit le devis historique sans pouvoir le modifier',async()=>{const auth=`Bearer ${token('SALES_MANAGER','200','1')}`;assert.equal((await request(createApp()).get('/api/quotations/50').set('Authorization',auth)).status,200);assert.equal((await request(createApp()).patch('/api/quotations/50').set('Authorization',auth).send({notes:'Validé'})).status,410);assert.equal(quote.status,'draft')});
test('B4 un manager d’une autre agence ne découvre pas le devis et la modification est désactivée',async()=>{const auth=`Bearer ${token('SALES_MANAGER','201','2')}`;assert.equal((await request(createApp()).get('/api/quotations/50').set('Authorization',auth)).status,404);assert.equal((await request(createApp()).patch('/api/quotations/50').set('Authorization',auth).send({notes:'Non'})).status,410);assert.equal(quote.status,'draft')});
test('B5 une transformation conserve le propriétaire et exige l’archive officielle',()=>{const service=readFileSync(new URL('../src/modules/sales/sale.service.ts',import.meta.url),'utf8');assert.match(service,/requiredHistoricalBusinessPdf\(`quotation:\$\{input\.quotationId\}:issued:v2`,\s*`quotation:\$\{input\.quotationId\}:issued:`\)/);assert.match(service,/requestedSalesperson=String\(opportunity\.assigned_user_id\)/)});
test('le manager ne peut plus émettre un devis automobile historique',async()=>{const response=await request(createApp()).post('/api/quotations/50/validate').set('Authorization',`Bearer ${token('SALES_MANAGER','200','1')}`);assert.equal(response.status,410);assert.equal(quote.status,'draft');assert.equal(quotationAudited,false)});
test('le commercial propriétaire ne peut plus émettre son devis automobile historique',async()=>{const response=await request(createApp()).post('/api/quotations/50/validate').set('Authorization',`Bearer ${token('SALES_AGENT','100','1')}`);assert.equal(response.status,410);assert.equal(quote.status,'draft');assert.equal(quotationAudited,false)});
test('un autre commercial ne peut pas émettre le devis automobile historique',async()=>{const response=await request(createApp()).post('/api/quotations/50/validate').set('Authorization',`Bearer ${token('SALES_AGENT','101','1')}`);assert.equal(response.status,410);assert.equal(quote.status,'draft');assert.equal(quotationAudited,false)});
test('la reprise d’archive respecte le scope du validateur',async()=>{quote={...quote,status:'sent',document_identity_snapshot:JSON.stringify({tradeName:'LCA'})};const owner=await request(createApp()).post('/api/quotations/50/archive').set('Authorization',`Bearer ${token('SALES_AGENT','100','1')}`);assert.equal(owner.status,200);assert.equal(owner.body.quotationNumber,'DEV-50');assert.equal(owner.body.status,'sent');const other=await request(createApp()).post('/api/quotations/50/archive').set('Authorization',`Bearer ${token('SALES_AGENT','101','1')}`);assert.equal(other.status,404)});
test('le propriétaire peut produire le PDF réel de son devis',async()=>{const response=await request(createApp()).get('/api/quotations/50/pdf').set('Authorization',`Bearer ${token('SALES_AGENT','100','1')}`).buffer(true);assert.equal(response.status,200);assert.match(response.headers['content-type'],/application\/pdf/);assert.equal(response.body.subarray(0,5).toString(),'%PDF-')});
test('le commercial ne voit que ses ventes, le manager voit celles de son agence',async()=>{const own=await request(createApp()).get('/api/sales').set('Authorization',`Bearer ${token('SALES_AGENT','100','1')}`),other=await request(createApp()).get('/api/sales').set('Authorization',`Bearer ${token('SALES_AGENT','101','1')}`),manager=await request(createApp()).get('/api/sales').set('Authorization',`Bearer ${token('SALES_MANAGER','200','1')}`);assert.equal(own.body.length,1);assert.equal(other.body.length,0);assert.equal(manager.body.length,1)});
test('la réaffectation post-vente est refusée dès qu’une vente est engagée',async()=>{const response=await request(createApp()).patch('/api/sales/70').set('Authorization',`Bearer ${token('SALES_MANAGER','200','1')}`).send({salespersonId:'101'});assert.equal(response.status,409);assert.equal(response.body.message,'Une vente engagée ne permet plus de modifier ses données commerciales')});
