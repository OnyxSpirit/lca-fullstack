import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {documentAccessPredicate} from '../src/modules/documents/document-access.js';
import {MAX_DOCUMENT_SIZE,resolveDocumentPath,validateDocumentFile} from '../src/modules/documents/document-storage.js';

const source=(path:string)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const request=(permissions:Record<string,string>,isSuperAdmin=false)=>({
  user:{sub:'7',agencyId:'11'},
  rbac:{isSuperAdmin,permissions:new Map(Object.entries(permissions))},
}) as any;

test('GED-01 les routes utilisent les trois permissions dynamiques',()=>{const routes=source('src/modules/documents/document.routes.ts');for(const code of ['ged.view','ged.upload','ged.archive'])assert.match(routes,new RegExp(`requirePermission\\('${code}'\\)`));assert.doesNotMatch(routes,/authorizeRoles|DIRECTOR|PARTS_MANAGER|ACCOUNTANT/)});
test('GED-02 la liste intersecte scope GED et scope métier',()=>{const result=documentAccessPredicate(request({'ged.view':'AGENCY','customers.view':'AGENCY'}),'ged.view');assert.match(result.clause,/d\.entity_type=\?/);assert.equal((result.clause.match(/d\.agency_id=\?/g)??[]).length,3);assert.deepEqual(result.params,['customer','11','11','7','11'])});
test('GED-03 OWN est uploaded_by et reste intersecté avec le scope métier',()=>{const result=documentAccessPredicate(request({'ged.view':'OWN','customers.view':'AGENCY'}),'ged.view');assert.equal((result.clause.match(/d\.uploaded_by=\?/g)??[]).length,3);assert.match(result.clause,/d\.agency_id=\?/);assert.deepEqual(result.params,['customer','7','11','7','7'])});
test('GED-04 OWN métier sans ownership fiable est refusé',()=>{const result=documentAccessPredicate(request({'ged.view':'AGENCY','customers.view':'OWN'}),'ged.view');assert.match(result.clause,/1=0/)});
test('GED-05/06 les anciens scopes ne créent aucun bypass',()=>{for(const scope of['CONCESSION','GLOBAL'])assert.match(documentAccessPredicate(request({'ged.view':scope as 'AGENCY','customers.view':'AGENCY'}),'ged.view').clause,/1=0/)});
test('GED-07 un faux SUPER_ADMIN ne reçoit aucun droit',()=>{const result=documentAccessPredicate(request({}),'ged.view');assert.doesNotMatch(result.clause,/1=1|d\.agency_id=\?|d\.concession_id=/);assert.match(result.clause,/1=0/);assert.deepEqual(result.params,['7'])});
test('GED-07a les justificatifs opérationnels sont listés seulement pour le service autorisé',()=>{
 const sav=request({'ged.view':'AGENCY','service.transit.view':'AGENCY'});sav.agencyRbac={permissions:new Map([['service.transit.view','AGENCY']])};
 const parts=request({'ged.view':'AGENCY','parts.transit.view':'AGENCY'});parts.agencyRbac={permissions:new Map([['parts.transit.view','AGENCY']])};
 const savClause=documentAccessPredicate(sav,'ged.view').clause,partsClause=documentAccessPredicate(parts,'ged.view').clause;
 assert.match(savClause,/oe\.domain='SAV'/);assert.doesNotMatch(savClause,/oe\.domain='PARTS'/);
 assert.match(partsClause,/oe\.domain='PARTS'/);assert.doesNotMatch(partsClause,/oe\.domain='SAV'/);
});
test('GED-07b un justificatif opérationnel non encore lié reste réservé à son auteur',()=>{
 const owner=request({'ged.view':'AGENCY'}),predicate=documentAccessPredicate(owner,'ged.view');
 assert.match(predicate.clause,/COALESCE\(d\.source_key,''\) NOT LIKE 'op-expense-staged:%' OR d\.uploaded_by=\?/);
 assert.equal(predicate.params.at(-2),'7');
});
test('GED-08 chaque accès direct recharge le document et vérifie sa ressource métier',()=>{
 const access=source('src/modules/documents/document-access.ts');
 assert.match(access,/FROM documents d LEFT JOIN users u ON u\.id=d\.uploaded_by WHERE d\.id=\?/);
 assert.match(access,/WHERE d\.id=\? AND \$\{access\}/);
 assert.match(access,/await resolveDocumentEntity\(r,entityType\(doc\.entity_type\),String\(doc\.entity_id\),p,owner\)/);
 assert.match(access,/getMutableAccessibleDocument[\s\S]*await getAccessibleDocument\(r,value,p,archived\)/);
});
test('GED-09 upload dérive auteur et ressource côté serveur',()=>{const routes=source('src/modules/documents/document.routes.ts');assert.match(routes,/INSERT INTO documents\(uploaded_by/);assert.match(routes,/\[r\.user!\.sub,title,categoryId/);assert.match(routes,/resolveMutableDocumentEntity\(r,entityType\(r\.body\.entityType\),id\(r\.body\.entityId\),'ged\.upload'\)/);assert.doesNotMatch(routes,/r\.body\.(agencyId|uploadedBy|fileUrl|archivedBy)/)});
test('GED-10 archive et version utilisent leur propre scope',()=>{const routes=source('src/modules/documents/document.routes.ts');assert.match(routes,/getMutableAccessibleDocument\(r,documentId,'ged\.archive',true\)/);assert.match(routes,/getMutableAccessibleDocument\(r,parentId,'ged\.upload',true\)/)});
test('GED-11 les formats exécutables et incohérents sont refusés',()=>{assert.throws(()=>validateDocumentFile({originalName:'virus.exe',mimeType:'application/octet-stream',buffer:Buffer.from('MZ')}));assert.throws(()=>validateDocumentFile({originalName:'facture.pdf',mimeType:'application/pdf',buffer:Buffer.from('MZ executable')}))});
test('GED-12 zéro octet et dépassement de taille sont refusés',()=>{assert.throws(()=>validateDocumentFile({originalName:'x.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(0)}));assert.throws(()=>validateDocumentFile({originalName:'x.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(MAX_DOCUMENT_SIZE+1)}))});
test('GED-13 traversal est bloqué dans les clés GED et legacy',()=>{assert.throws(()=>resolveDocumentPath('ged:../../etc/passwd'));assert.throws(()=>resolveDocumentPath('/uploads/../../etc/passwd'))});
test('GED-14 stockage génère des noms UUID sans nom original',()=>{const storage=source('src/modules/documents/document-storage.ts');assert.match(storage,/randomUUID\(\)/);assert.match(storage,/flag:'wx'/);assert.doesNotMatch(storage,/path\.join\(storageRoot[^\n]*originalName/)});
test('GED-15 un échec INSERT nettoie le fichier écrit',()=>{const routes=source('src/modules/documents/document.routes.ts');assert.equal((routes.match(/unlink\(stored\.absolute\)\.catch/g)??[]).length>=2,true)});
test('GED-16 la GED et les documents Livraison privés ne sont pas montés en statique',()=>{const app=source('src/app.ts');assert.doesNotMatch(app,/app\.use\('\/uploads',express\.static/);assert.match(app,/\['avatars','vehicles'\]/);assert.doesNotMatch(app,/\['avatars','vehicles','deliveries'\]|GED_STORAGE_DIR.*express\.static/)});
test('GED-17 download contrôle avant lecture vérifiée et force attachment',()=>{const routes=source('src/modules/documents/document.routes.ts'),start=routes.indexOf("get('/documents/:id/download'");const section=routes.slice(start,start+900);assert.ok(section.indexOf('getAccessibleDocument')<section.indexOf('readDocumentFile'));assert.match(section,/readDocumentFile\(doc\.file_url,doc\.file_hash\)/);assert.match(section,/contentHeaders\(res,'attachment'/);assert.match(routes,/filename\*=UTF-8''\$\{encodeURIComponent/)});
test('GED-18 archivage conserve le fichier et trace le serveur',()=>{const routes=source('src/modules/documents/document.routes.ts'),start=routes.indexOf("delete('/documents/:id'"),end=routes.indexOf("post('/documents/:id/restore'",start);assert.match(routes,/is_archived=TRUE,archived_at=NOW\(\),archived_by=\?/);assert.doesNotMatch(routes.slice(start,end),/unlink\(/)});
test('GED-19 stockage Docker et sauvegarde sont persistants',()=>{const compose=source('../docker-compose.yml'),backup=source('../scripts/backup.sh'),restore=source('../scripts/restore.sh');assert.match(compose,/ged_data:\/app\/ged-storage/);assert.match(backup,/lca_ged_data/);assert.match(restore,/ged\.tar\.gz/)});
test('GED-20 filtres, pagination et SQL sont bornés',()=>{const routes=source('src/modules/documents/document.routes.ts');assert.match(routes,/Math\.min\(100/);assert.match(routes,/d\.document_type_id=\?/);assert.match(routes,/LIMIT \? OFFSET \?/);assert.doesNotMatch(routes,/ORDER BY \$\{/) });
