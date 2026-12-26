import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import type {ResultSetHeader,RowDataPacket} from 'mysql2/promise';
import {pool,query} from '../src/config/database.js';
import {renderProformaDocument} from '../src/modules/documents/commercial-document.js';

const enabled=process.env.URGENT_PROFORMA_DATES_MYSQL_TEST==='1';
if(enabled)after(()=>pool.end());

test('LCA-08 — un vrai PDF distingue préparation du brouillon et émission officielle',{skip:!enabled},async()=>{
 assert.match(process.env.DB_NAME??'',/isolated|test|multi_api_|^lca_lab_integrations$/i);
 const [reference]=await query<RowDataPacket[]>("SELECT customer_id,agency_id FROM proformas WHERE status='issued' ORDER BY id DESC LIMIT 1");
 assert.ok(reference,'Une pro forma fictive émise est requise dans la base isolée');
 const [created]=await pool.execute<ResultSetHeader>('INSERT INTO proformas(customer_id,agency_id,client_request_id,status,subtotal,total) VALUES(?,?,?,\'draft\',1000,1000)',[reference.customer_id,reference.agency_id,randomUUID()]);
 const id=String(created.insertId);
 await pool.execute('INSERT INTO proforma_items(proforma_id,description,quantity,unit_price,line_total) VALUES(?,\'Véhicule fictif de qualification\',1,1000,1000)',[id]);
 const pdf=await renderProformaDocument(id);
 assert.equal(pdf.subarray(0,4).toString(),'%PDF');
 const converted=spawnSync('pdftotext',['-layout','-','-'],{input:pdf});
 assert.equal(converted.status,0,String(converted.stderr));
 const content=String(converted.stdout);
 assert.match(content,/Préparation\s*:/);
 assert.doesNotMatch(content,/Émission\s*:/);
 assert.match(content,/FACTURE PRO FORMA/);
});
