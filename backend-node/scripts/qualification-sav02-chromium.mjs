import {mkdir,writeFile} from 'node:fs/promises';
import {generate} from 'otplib';

const baseUrl=process.env.SAV02_BROWSER_URL??'http://127.0.0.1:38082';
const apiBaseUrl=process.env.SAV02_API_URL??baseUrl;
const cdpUrl=process.env.SAV02_CDP_URL??'http://127.0.0.1:9225';
const proofRoot=process.env.SAV02_BROWSER_PROOF_ROOT;
if(!proofRoot)throw new Error('SAV02_BROWSER_PROOF_ROOT requis');
await mkdir(proofRoot,{recursive:true});

const version=await fetch(`${cdpUrl}/json/version`).then(response=>response.json());
const socket=new WebSocket(version.webSocketDebuggerUrl);let sequence=0;const pending=new Map();
socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id&&pending.has(message.id)){const{resolve,reject}=pending.get(message.id);pending.delete(message.id);message.error?reject(new Error(message.error.message)):resolve(message.result)}};
await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
const command=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
const reuse=process.env.SAV02_REUSE_SESSION==='1';
const copySessionUrl=process.env.SAV02_COPY_SESSION_URL;
const targets=reuse||copySessionUrl?await command('Target.getTargets'):null;
let copiedSession;
if(copySessionUrl){
 const source=targets?.targetInfos?.findLast?.(item=>item.type==='page'&&item.url.startsWith(copySessionUrl));if(!source)throw new Error('Session Chromium source introuvable');
 const{sessionId:sourceSessionId}=await command('Target.attachToTarget',{targetId:source.targetId,flatten:true});
 const sourceResult=await new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,sessionId:sourceSessionId,method:'Runtime.evaluate',params:{expression:`({access:localStorage.getItem('lca-access-token'),refresh:localStorage.getItem('lca-refresh-token'),user:localStorage.getItem('lca-auth-user')})`,returnByValue:true}}))});
 copiedSession=sourceResult.result.value;
}
const existing=targets?.targetInfos?.findLast?.(item=>item.type==='page'&&item.url.startsWith(baseUrl));
const targetId=existing?.targetId??(await command('Target.createTarget',{url:`${baseUrl}/login`})).targetId;
const{sessionId}=await command('Target.attachToTarget',{targetId,flatten:true});
const scoped=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,sessionId,method,params}))});
const wait=milliseconds=>new Promise(resolve=>setTimeout(resolve,milliseconds));
const evaluate=async(expression,awaitPromise=false)=>{const result=await scoped('Runtime.evaluate',{expression,returnByValue:true,awaitPromise});if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description??'Évaluation Chromium en échec');return result.result.value};
const snapshot=async name=>{const shot=await scoped('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await writeFile(`${proofRoot}/${name}.png`,Buffer.from(shot.data,'base64'))};
const setNative=async(selector,value)=>evaluate(`(()=>{const element=document.querySelector(${JSON.stringify(selector)});if(!element)throw new Error('Champ absent: '+${JSON.stringify(selector)});const prototype=element.tagName==='SELECT'?HTMLSelectElement.prototype:element.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(prototype,'value').set.call(element,${JSON.stringify(value)});element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
const clickText=async(label)=>evaluate(`(()=>{const element=[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null&&x.innerText.trim()===${JSON.stringify(label)});if(!element)throw new Error('Bouton absent: '+${JSON.stringify(label)});element.click();return true})()`);
const hasButton=label=>evaluate(`([...document.querySelectorAll('button')].some(x=>x.offsetParent!==null&&x.innerText.trim()===${JSON.stringify(label)}))`);
const waitForButton=async(label,attempts=30)=>{for(let index=0;index<attempts;index+=1){if(await hasButton(label))return;await wait(300)}throw new Error(`Bouton attendu absent après délai: ${label}`)};
const promptValue=async(value)=>{await wait(180);await setNative('input[data-autofocus]',String(value));await clickText('Confirmer');await wait(450)};
await scoped('Page.enable');await scoped('Runtime.enable');await scoped('Network.enable');await scoped('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
await wait(1200);
if(copiedSession){await evaluate(`(()=>{localStorage.setItem('lca-access-token',${JSON.stringify(copiedSession.access)});localStorage.setItem('lca-refresh-token',${JSON.stringify(copiedSession.refresh)});localStorage.setItem('lca-auth-user',${JSON.stringify(copiedSession.user)});return true})()`)}

const headers={'Content-Type':'application/json','User-Agent':'LCA-SAV02-Qualification-Chromium'};
const post=async(path,body)=>fetch(`${apiBaseUrl}/api${path}`,{method:'POST',headers,body:JSON.stringify(body)}).then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(`${path}: ${response.status} ${JSON.stringify(payload)}`);return payload});
let twoFactorMode='déjà configurée';
let authenticatedUser;
if(!reuse&&!copiedSession){
let authentication=await post('/auth/login',{email:process.env.SAV02_ADMIN_EMAIL,password:process.env.SAV02_ADMIN_PASSWORD});
if(authentication.status==='two_factor_setup_required'){
  twoFactorMode='configuration officielle';
  const setup=await post('/auth/2fa/challenge/setup',{challengeToken:authentication.challengeToken});
  const code=await generate({strategy:'totp',secret:setup.manualKey,algorithm:'sha1',digits:6,period:30});
  authentication=await post('/auth/2fa/challenge/confirm',{challengeToken:authentication.challengeToken,code,trustDevice:false});
}else if(authentication.status==='two_factor_required')throw new Error('Le secret TOTP existant n’est pas disponible dans ce profil jetable');
if(!authentication.accessToken||!authentication.refreshToken)throw new Error('Authentification officielle incomplète');
const profile=authentication.user,roles=profile.roles,primaryRole=profile.role.code||roles[0]||'',storedUser={id:profile.id,name:`${profile.firstName} ${profile.lastName}`,email:profile.email,role:primaryRole,roles,primaryRole,roleCode:profile.role.code,roleTitle:profile.role.code.replaceAll('_',' '),avatar:profile.avatar??'',agencyId:profile.agencyId,agencyName:profile.agencyName,department:'',phone:'',status:'active',isSystemSuperAdmin:Boolean(profile.role.isSystemSuperAdmin),permissions:Object.fromEntries(profile.permissions.map(({code,scope})=>[code,scope]))};
await evaluate(`(()=>{localStorage.setItem('lca-access-token',${JSON.stringify(authentication.accessToken)});localStorage.setItem('lca-refresh-token',${JSON.stringify(authentication.refreshToken)});localStorage.setItem('lca-auth-user',${JSON.stringify(JSON.stringify(storedUser))});return true})()`);
authenticatedUser={id:profile.id,email:profile.email,role:profile.role.code,agencyId:profile.agencyId};
}else{
 authenticatedUser=await evaluate(`(()=>{const user=JSON.parse(localStorage.getItem('lca-auth-user')||'{}');return{id:user.id,email:user.email,role:user.roleCode,agencyId:user.agencyId}})()`);
}
await scoped('Page.navigate',{url:process.env.SAV02_MODE?.startsWith('journey-e-')?`${baseUrl}/hr`:process.env.SAV02_MODE==='journey-fg-start-work'||process.env.SAV02_MODE?.includes('-or-')||process.env.SAV02_MODE==='journey-i-responsive'||process.env.SAV02_MODE==='journey-l-historical'?`${baseUrl}/service/repair-orders/${process.env.SAV02_ORDER_ID??'1'}`:process.env.SAV02_MODE?.startsWith('journey-fg-')||process.env.SAV02_MODE==='journey-g-return'?`${baseUrl}/parts/repair-orders/${process.env.SAV02_REQUEST_ID??'1'}`:`${baseUrl}/service`});await wait(2500);
if(process.env.SAV02_MODE==='form-inspect'){
 await evaluate(`(()=>{const button=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='Nouveau diagnostic');if(!button)throw new Error('Bouton Nouveau diagnostic absent');button.click();return true})()`);await wait(800);
}
if(process.env.SAV02_MODE==='journey-a-create'){
 await clickText('Nouveau diagnostic');await wait(500);
 await evaluate(`(()=>{const element=[...document.querySelectorAll('form select')][1];Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(element,'3');element.dispatchEvent(new Event('change',{bubbles:true}))})()`);await wait(600);
 await evaluate(`(()=>{const element=[...document.querySelectorAll('form select')][2];Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(element,'2');element.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await setNative('form input[type="number"]','12500');
 await setNative('form textarea','Contrôle complet parcours A — véhicule interne');
 await clickText('Ouvrir un nouveau diagnostic');await wait(2500);
 const apiState=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const diagnostics=await fetch('/api/service-diagnostics?page=1&pageSize=20',{headers}).then(r=>r.json());const orders=await fetch('/api/repair-orders?page=1&pageSize=20',{headers}).then(r=>r.json());const item=diagnostics.items.find(x=>x.complaint?.includes('parcours A'));return{diagnostic:item,repairOrdersTotal:orders.total}})()`,true);
 await snapshot('A-01-reception-d01-diagnostic-d02');
 await writeFile(`${proofRoot}/A-01-reception.json`,`${JSON.stringify(apiState,null,2)}\n`);
}
if(['journey-d-create','journey-j-create','journey-f-create'].includes(process.env.SAV02_MODE??'')){
 const isJ=process.env.SAV02_MODE==='journey-j-create',isF=process.env.SAV02_MODE==='journey-f-create',prefix=isJ?'J':isF?'F':'D',complaint=isJ?'Parcours J — acceptation concurrente':isF?'Parcours F/G — disponibilité partielle et retour':'Parcours D — refus du devis';
 await clickText('Nouveau diagnostic');await wait(450);await evaluate(`(()=>{const element=[...document.querySelectorAll('form select')][1];Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(element,'3');element.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await wait(650);await evaluate(`(()=>{const element=[...document.querySelectorAll('form select')][2];Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(element,'2');element.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await setNative('form input[type="number"]',isJ?'12800':isF?'12900':'12600');await setNative('form textarea',complaint);await clickText('Ouvrir un nouveau diagnostic');await wait(1500);await snapshot(`${prefix}-01-diagnostic-cree`);
}
if(process.env.SAV02_MODE==='journey-b-create'){
 await clickText('Nouveau diagnostic');await wait(450);await clickText('Véhicule extérieur');await wait(300);
 await setNative('input[placeholder="Prénom *"]','Cliente');await setNative('input[placeholder="Nom *"]','Extérieure');await setNative('input[placeholder="Téléphone *"]','060000002');await setNative('input[placeholder="E-mail (facultatif)"]','cliente-exterieure-sav02@qualification.invalid');await wait(900);
 await waitForButton('Utiliser ce client');await clickText('Utiliser ce client');await wait(350);
 await setNative('input[aria-label="Marque"]','LCA');await setNative('input[aria-label="Modèle"]','Extérieur');await setNative('input[aria-label="Version"]','Qualification');await setNative('input[aria-label="Immatriculation"]','BZV-SAV-02');await setNative('input[aria-label="VIN"]','VF1SAV02BRXW00002');await wait(900);
 await waitForButton('Réutiliser ce véhicule');await clickText('Réutiliser ce véhicule');await setNative('form input[type="number"]','12100');await setNative('form textarea','Parcours B — client et véhicule extérieurs existants');await snapshot('B-01-formulaire-reutilisation');await clickText('Ouvrir un nouveau diagnostic');await wait(1700);
 const resultB=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const diagnostics=await fetch('/api/service-diagnostics?page=1&pageSize=50',{headers}).then(r=>r.json());return{diagnostic:diagnostics.items.find(x=>x.complaint?.includes('Parcours B')),text:document.body.innerText.slice(0,4000)}})()`,true);await snapshot('B-02-diagnostic-cree');await writeFile(`${proofRoot}/B-01-B-02-exterieur-existant.json`,`${JSON.stringify(resultB,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-c-create'){
 await clickText('Nouveau diagnostic');await wait(450);await clickText('Véhicule extérieur');await wait(300);
 await setNative('input[placeholder="Prénom *"]','Nadia');await setNative('input[placeholder="Nom *"]','Qualification');await setNative('input[placeholder="Téléphone *"]','060000103');await wait(800);await clickText('Continuer avec un nouveau client');await wait(300);
 await setNative('input[aria-label="Marque"]','Renault');await setNative('input[aria-label="Modèle"]','Clio');await setNative('input[aria-label="Version"]','');await setNative('input[aria-label="Immatriculation"]','BZV-SAV-03');await setNative('input[aria-label="VIN"]','VF1SAV02BRXW00003');await setNative('form input[type="number"]','8300');await setNative('form textarea','Parcours C — nouveau client extérieur');await snapshot('C-01-formulaire-nouveau-client');await clickText('Ouvrir un nouveau diagnostic');await wait(1700);
 const resultC=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const diagnostics=await fetch('/api/service-diagnostics?page=1&pageSize=50',{headers}).then(r=>r.json());return{diagnostic:diagnostics.items.find(x=>x.complaint?.includes('Parcours C')),text:document.body.innerText.slice(0,4000)}})()`,true);await snapshot('C-02-diagnostic-cree');await writeFile(`${proofRoot}/C-01-C-02-exterieur-nouveau.json`,`${JSON.stringify(resultC,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-a-diagnostic'){
 await clickText('Ouvrir');await wait(700);
 const candidates=await evaluate(`([...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).length)`);if(candidates<2)throw new Error('Deux techniciens RH éligibles attendus');
 await evaluate(`(()=>{for(const element of [...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).slice(0,2)){if(!element.checked)element.click()}return true})()`);
 await clickText('Enregistrer l’équipe');await wait(700);await snapshot('A-02-equipe-diagnostic');
 await clickText('Ouvrir le diagnostic');await wait(700);await snapshot('A-03-diagnostic-ouvert-d03');
 await clickText('Finaliser le diagnostic');await promptValue('Contrôles mécaniques et électroniques terminés — aucun défaut bloquant');await wait(700);await snapshot('A-04-diagnostic-finalise-d04');
 await clickText('Ajouter une prestation');await promptValue('Entretien complet parcours A');await promptValue('2');await promptValue('25000');await promptValue('0');await wait(900);
 await clickText('Valider le chiffrage');await wait(700);await snapshot('A-05-chiffrage-valide-d05');
 await clickText('Émettre avec TVA');await wait(900);await snapshot('A-06-devis-emis');
 await evaluate(`(()=>{const button=[...document.querySelectorAll('button[aria-label="Fermer"]')].find(x=>x.offsetParent!==null);if(!button)throw new Error('Bouton Fermer de la fiche diagnostic absent');button.click();return true})()`);await wait(350);await clickText('Devis SAV');await wait(700);await clickText('Ouvrir');await wait(600);
 await clickText('Enregistrer l’acceptation du devis');await wait(1800);await snapshot('A-07-acceptation-or-cree');
 const workflow=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const diagnostics=await fetch('/api/service-diagnostics?page=1&pageSize=20',{headers}).then(r=>r.json());const diagnostic=diagnostics.items.find(x=>x.complaint?.includes('parcours A'));const order=diagnostic?.repair_order_id?await fetch('/api/repair-orders/'+diagnostic.repair_order_id,{headers}).then(r=>r.json()):null;return{diagnostic,order,url:location.href,text:document.body.innerText.slice(-4000)}})()`,true);
 await writeFile(`${proofRoot}/A-02-A-07-diagnostic-devis-or.json`,`${JSON.stringify(workflow,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-diagnostic-flow'){
 const prefix=process.env.SAV02_PREFIX??'X',search=process.env.SAV02_SEARCH??'',decision=process.env.SAV02_DECISION??'accept';
 await setNative('input[placeholder="Diagnostic, client, VIN ou immatriculation"]',search);await wait(700);await clickText('Ouvrir');await wait(550);
 if(await hasButton('Enregistrer l’équipe')){const candidates=await evaluate(`([...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).length)`);if(candidates<1)throw new Error('Technicien RH éligible attendu');await evaluate(`(()=>{const elements=[...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).slice(0,2);for(const element of elements){if(!element.checked)element.click()}return elements.length})()`);await clickText('Enregistrer l’équipe');await wait(450)}
 if(await hasButton('Ouvrir le diagnostic')){await clickText('Ouvrir le diagnostic');await waitForButton('Finaliser le diagnostic')}
 if(await hasButton('Finaliser le diagnostic')){await clickText('Finaliser le diagnostic');await promptValue(`Diagnostic finalisé parcours ${prefix}`);await waitForButton('Ajouter une prestation')}
 if(await hasButton('Ajouter une prestation')){if(process.env.SAV02_ITEM_TYPE==='part'){await clickText('Ajouter une pièce');await promptValue(process.env.SAV02_PART_ID??'1');await promptValue(`Pièce parcours ${prefix}`);await promptValue(process.env.SAV02_PART_QUANTITY??'4');await promptValue('12000');await promptValue('0')}else{await clickText('Ajouter une prestation');await promptValue(`Prestation parcours ${prefix}`);await promptValue('1');await promptValue('18000');await promptValue('0')}await wait(550);await clickText('Valider le chiffrage');await waitForButton('Émettre avec TVA')}
 await clickText('Émettre avec TVA');await wait(650);await snapshot(`${prefix}-03-devis-emis`);
 await evaluate(`(()=>{const button=[...document.querySelectorAll('button[aria-label="Fermer"]')].find(x=>x.offsetParent!==null);if(!button)throw new Error('Fermeture diagnostic absente');button.click();return true})()`);await clickText('Devis SAV');await wait(450);await setNative('input[placeholder="Devis, client, VIN ou immatriculation"]',search);await wait(650);await clickText('Ouvrir');await wait(450);
 if(decision==='refuse'){await clickText('Enregistrer le refus');await promptValue(`Refus volontaire parcours ${prefix}`)}else if(decision==='accept')await clickText('Enregistrer l’acceptation du devis');await wait(1200);await snapshot(`${prefix}-04-${decision==='refuse'?'devis-refuse':decision==='leave'?'devis-pret-concurrence':'or-cree'}`);
 const outcome=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const diagnostics=await fetch('/api/service-diagnostics?page=1&pageSize=100&search='+encodeURIComponent(${JSON.stringify(search)}),{headers}).then(r=>r.json());return{diagnostics:diagnostics.items,url:location.href,text:document.body.innerText.slice(0,5000)}})()`,true);await writeFile(`${proofRoot}/${prefix}-03-${prefix}-04-decision.json`,`${JSON.stringify(outcome,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-a-or-fail'){
 const visibleCheckboxes=()=>evaluate(`([...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).length)`);
 if(await visibleCheckboxes()<2)throw new Error('OR01 attend deux techniciens RH éligibles');
 await evaluate(`(()=>{for(const element of [...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).slice(0,2)){if(!element.checked)element.click()}return true})()`);
 await clickText('Enregistrer l’équipe');await wait(650);await snapshot('A-08-or01-equipe');
 await clickText('Lancer les travaux');await wait(850);await snapshot('A-09-or02-travaux');
 await evaluate(`(()=>{const button=[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null&&x.innerText.trim()==='Terminer la tâche');if(!button)throw new Error('Action Terminer la tâche absente');const input=button.parentElement.querySelector('input[type="number"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'2');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await wait(250);await clickText('Terminer la tâche');await wait(750);
 await clickText('Terminer les travaux');await wait(750);await snapshot('A-10-or03-rapprochement');
 await clickText('Valider le rapprochement');await wait(750);await snapshot('A-11-or04-controle');
 await clickText('Refuser');await promptValue('Reprise qualité volontaire — contrôle du second passage');await wait(900);await snapshot('A-12-or04-refus-retour');
 const cycle=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const order=await fetch('/api/repair-orders/1',{headers}).then(r=>r.json());return{order,url:location.href,text:document.body.innerText.slice(0,5000),buttons:[...document.querySelectorAll('button')].filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim()).filter(Boolean)}})()`,true);
 await writeFile(`${proofRoot}/A-08-A-12-or01-or04-refus.json`,`${JSON.stringify(cycle,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-a-or-complete'){
 if(await hasButton('Terminer les travaux')){await clickText('Terminer les travaux');await waitForButton('Valider le rapprochement')}await snapshot('A-13-or03-second-passage');
 await clickText('Valider le rapprochement');await wait(750);await snapshot('A-14-or04-second-controle');
 await waitForButton('Valider');await clickText('Valider');await waitForButton('Finaliser l’ordre');await snapshot('A-15-or05-recapitulatif-facture');
 await clickText('Finaliser l’ordre');await wait(900);await snapshot('A-16-or-finalise');
 const completed=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const order=await fetch('/api/repair-orders/1',{headers}).then(r=>r.json());return{order,url:location.href,text:document.body.innerText.slice(0,6000),buttons:[...document.querySelectorAll('button')].filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim()).filter(Boolean)}})()`,true);
 await writeFile(`${proofRoot}/A-13-A-16-or05-facture-final.json`,`${JSON.stringify(completed,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-or-straight'){
 const prefix=process.env.SAV02_PREFIX??'X',orderId=process.env.SAV02_ORDER_ID;if(!orderId)throw new Error('SAV02_ORDER_ID requis');
 const checkboxes=await evaluate(`([...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).length)`);if(checkboxes<1)throw new Error('Technicien OR01 attendu');await evaluate(`(()=>{for(const element of [...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).slice(0,2)){if(!element.checked)element.click()}return true})()`);await clickText('Enregistrer l’équipe');await wait(350);await clickText('Lancer les travaux');await waitForButton('Terminer la tâche');await snapshot(`${prefix}-05-or02`);
 await evaluate(`(()=>{const button=[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null&&x.innerText.trim()==='Terminer la tâche');const input=button?.parentElement.querySelector('input[type="number"]');if(!input)throw new Error('Saisie réelle absente');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'1');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await wait(200);await clickText('Terminer la tâche');await wait(500);await clickText('Terminer les travaux');await waitForButton('Valider le rapprochement');await snapshot(`${prefix}-06-or03`);await clickText('Valider le rapprochement');await waitForButton('Valider');await snapshot(`${prefix}-07-or04`);await clickText('Valider');await waitForButton('Finaliser l’ordre');await snapshot(`${prefix}-08-or05`);await clickText('Finaliser l’ordre');await wait(800);await snapshot(`${prefix}-09-finalise`);
 const final=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const order=await fetch('/api/repair-orders/${orderId}',{headers}).then(r=>r.json());return{order,url:location.href,text:document.body.innerText.slice(0,5000)}})()`,true);await writeFile(`${proofRoot}/${prefix}-05-${prefix}-09-or-complet.json`,`${JSON.stringify(final,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-fg-start-work'){
 const checkboxes=await evaluate(`([...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).length)`);if(checkboxes<1)throw new Error('Technicien OR01 attendu');await evaluate(`(()=>{const element=[...document.querySelectorAll('input[type="checkbox"]')].find(x=>x.offsetParent!==null);if(!element.checked)element.click();return true})()`);await clickText('Enregistrer l’équipe');await wait(350);await clickText('Lancer les travaux');await wait(750);await snapshot('F-00-travaux-realisables-demarres');
}
if(process.env.SAV02_MODE==='journey-i-responsive'){
 const before=await evaluate(`({url:location.href,text:document.body.innerText.slice(0,4500)})`);await snapshot('I-01-avant-actualisation-desktop-1440');await scoped('Page.reload',{ignoreCache:true});await wait(1800);const afterReload=await evaluate(`({url:location.href,text:document.body.innerText.slice(0,4500)})`);
 await scoped('Page.navigate',{url:'about:blank'});await wait(300);await scoped('Page.navigate',{url:`${baseUrl}/service/repair-orders/${process.env.SAV02_ORDER_ID??'1'}`});await wait(1800);const afterReopen=await evaluate(`({url:location.href,text:document.body.innerText.slice(0,4500)})`);
 await scoped('Emulation.setDeviceMetricsOverride',{width:1024,height:900,deviceScaleFactor:1,mobile:false});await snapshot('I-02-tablette-1024');await scoped('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await snapshot('I-03-mobile-390');await scoped('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await writeFile(`${proofRoot}/I-01-I-03-reprise-responsive.json`,`${JSON.stringify({before,afterReload,afterReopen,preserved:before.text===afterReload.text&&before.text===afterReopen.text},null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-l-historical'){
 const historical=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token},orderResponse=await fetch('/api/repair-orders/${process.env.SAV02_ORDER_ID}',{headers}),order=await orderResponse.json(),pdfResponse=await fetch('/api/repair-orders/${process.env.SAV02_ORDER_ID}/pdf',{headers}),pdf=await pdfResponse.arrayBuffer();return{orderStatus:orderResponse.status,order,pdfStatus:pdfResponse.status,pdfContentType:pdfResponse.headers.get('content-type'),pdfBytes:pdf.byteLength,pdfSignature:[...new Uint8Array(pdf.slice(0,5))],url:location.href,text:document.body.innerText.slice(0,6000)}})()`,true);if(historical.orderStatus!==200||historical.order.workflow_step!==null||historical.pdfStatus!==200||historical.pdfContentType!=='application/pdf'||historical.pdfBytes<1000||historical.pdfSignature.join(',')!=='37,80,68,70,45')throw new Error('Compatibilité du dossier historique ou de son PDF non démontrée');await snapshot('L-01-dossier-historique-workflow-null');await writeFile(`${proofRoot}/L-01-dossier-et-document-historiques.json`,`${JSON.stringify(historical,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-k-audit'){
 const audit=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const call=async path=>{const response=await fetch('/api'+path,{headers});let body;try{body=await response.json()}catch{body=null}return{status:response.status,body}};return{diagnostics:await call('/service-diagnostics?page=1&pageSize=100'),orders:await call('/repair-orders?page=1&pageSize=100'),diagnosticTechnicians:await call('/service-diagnostics/1/technician-employees'),orderTechnicians:await call('/repair-orders/1/technician-employees'),partRequest:await call('/parts-internal-requests/1'),invalidDirect:await call('/service-diagnostics/999999'),user:JSON.parse(localStorage.getItem('lca-auth-user')||'{}'),text:document.body.innerText.slice(0,5000)}})()`,true);await snapshot('K-01-session-agence-a');await writeFile(`${proofRoot}/K-01-cloisonnement-agence-a.json`,`${JSON.stringify(audit,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-quote-accept'){
 const prefix=process.env.SAV02_PREFIX??'J',search=process.env.SAV02_SEARCH??'';await clickText('Devis SAV');await wait(450);await setNative('input[placeholder="Devis, client, VIN ou immatriculation"]',search);await waitForButton('Ouvrir');await clickText('Ouvrir');await wait(450);const acceptAt=Number(process.env.SAV02_ACCEPT_AT??0);if(acceptAt>Date.now())await wait(acceptAt-Date.now());await clickText('Enregistrer l’acceptation du devis');await wait(1300);const state=await evaluate(`({url:location.href,text:document.body.innerText.slice(0,5000)})`);await snapshot(`${prefix}-acceptation-concurrente`);await writeFile(`${proofRoot}/${prefix}-acceptation-concurrente.json`,`${JSON.stringify({...state,acceptAt},null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-e-rh'){
 await clickText('Personnel');await wait(800);await clickText('Nouvel employé');await wait(350);for(const [name,value] of [['firstName','Elise'],['lastName','Technique'],['email','elise.technique@qualification.invalid'],['phone','060000105'],['employeeNumber','SAV02-TECH-UI'],['positionTitle','Technicien Atelier'],['hireDate','2026-11-29']])await setNative(`input[name="${name}"]`,value);await setNative('select[name="agencyId"]','1');await clickText('Enregistrer');await wait(1000);
 await setNative('input[placeholder="Rechercher une personne, société ou code"]','SAV02-TECH-UI');await wait(700);await clickText('Modifier salarié');await wait(450);await evaluate(`(()=>{const element=document.querySelector('input[name="isWorkshopTechnician"]');if(!element)throw new Error('Case technicien absente');if(!element.checked)element.click();return true})()`);await clickText('Enregistrer');await wait(850);await snapshot('E-01-employe-rh-technicien');
 await scoped('Page.navigate',{url:`${baseUrl}/service`});await wait(1400);await clickText('Nouveau diagnostic');await wait(400);await evaluate(`(()=>{const element=[...document.querySelectorAll('form select')][1];Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(element,'3');element.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await wait(600);await evaluate(`(()=>{const element=[...document.querySelectorAll('form select')][2];Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(element,'2');element.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await setNative('form input[type="number"]','12700');await setNative('form textarea','Parcours E — technicien créé depuis RH');await clickText('Ouvrir un nouveau diagnostic');await wait(1200);await clickText('Ouvrir');await wait(650);
 const visible=await evaluate(`({text:document.body.innerText,checkboxes:[...document.querySelectorAll('input[type="checkbox"]')].filter(x=>x.offsetParent!==null).map(x=>x.parentElement?.innerText)})`);if(!visible.checkboxes.some(x=>x?.includes('Elise Technique')))throw new Error('Technicien créé dans RH absent du sélecteur SAV');await snapshot('E-02-technicien-dynamique-sav');await writeFile(`${proofRoot}/E-01-E-02-technicien-rh-dynamique.json`,`${JSON.stringify(visible,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-fg-blocked'){
 await clickText('Préparer');await wait(350);await evaluate(`(()=>{const select=[...document.querySelectorAll('select')].find(x=>x.offsetParent!==null&&[...x.options].some(o=>o.text.includes('Magasin SAV02')));if(!select)throw new Error('Emplacement de stock absent');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,select.options[1].value);select.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await wait(200);await clickText('Confirmer');await wait(850);const blocked=await evaluate(`({text:document.body.innerText,buttons:[...document.querySelectorAll('button')].filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim())})`);await snapshot('F-01-stock-partiel-preparation-bloquee');await writeFile(`${proofRoot}/F-01-stock-partiel-bloque.json`,`${JSON.stringify(blocked,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-fg-complete'){
 if(await hasButton('Préparer')){await clickText('Préparer');await wait(350);await evaluate(`(()=>{const select=[...document.querySelectorAll('select')].find(x=>x.offsetParent!==null&&[...x.options].some(o=>o.text.includes('Magasin SAV02')));if(!select)throw new Error('Emplacement de stock absent');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,select.options[1].value);select.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);await clickText('Confirmer')}await waitForButton('Remettre les pièces préparées');await snapshot('F-02-reception-complementaire-preparation');await clickText('Remettre les pièces préparées');await waitForButton('Confirmer les quantités reçues');await clickText('Confirmer les quantités reçues');await waitForButton('Utiliser');await snapshot('F-03-livraison-recue');await setNative('input[aria-label="Quantité"]','3');await clickText('Utiliser');await wait(650);await setNative('input[aria-label="Quantité"]','1');await clickText('Retourner');await waitForButton('Réintégrer');await snapshot('G-01-retour-declare');await clickText('Réintégrer');await wait(850);const final=await evaluate(`({text:document.body.innerText,buttons:[...document.querySelectorAll('button')].filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim())})`);await snapshot('G-02-retour-reintegre');await writeFile(`${proofRoot}/F-02-G-02-logistique-pieces.json`,`${JSON.stringify(final,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-g-return'){
 await waitForButton('Retourner');await setNative('input[aria-label="Quantité"]','1');await clickText('Retourner');await waitForButton('Réintégrer');await snapshot('G-01-retour-declare');await clickText('Réintégrer');await wait(850);const final=await evaluate(`({text:document.body.innerText,buttons:[...document.querySelectorAll('button')].filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim())})`);await snapshot('G-02-retour-reintegre');await writeFile(`${proofRoot}/G-01-G-02-retour-reprise.json`,`${JSON.stringify(final,null,2)}\n`);
}
if(process.env.SAV02_MODE==='journey-fg-or-complete'){
 if(await hasButton('Terminer les travaux')){await clickText('Terminer les travaux');await waitForButton('Valider le rapprochement')}await snapshot('F-G-04-or03-rapprochement');await clickText('Valider le rapprochement');await waitForButton('Valider');await snapshot('F-G-05-or04-controle');await clickText('Valider');await waitForButton('Finaliser l’ordre');await snapshot('F-G-06-or05-facture');await clickText('Finaliser l’ordre');await wait(900);await snapshot('F-G-07-or-finalise');const final=await evaluate(`(async()=>{const token=localStorage.getItem('lca-access-token'),headers={Authorization:'Bearer '+token};const order=await fetch('/api/repair-orders/${process.env.SAV02_ORDER_ID??'8'}',{headers}).then(r=>r.json());return{order,url:location.href,text:document.body.innerText.slice(0,6000)}})()`,true);await writeFile(`${proofRoot}/F-G-04-F-G-07-or-complet.json`,`${JSON.stringify(final,null,2)}\n`);
}
const state=await evaluate(`({url:location.href,title:document.title,text:document.body.innerText,buttons:[...document.querySelectorAll('button')].filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim()).filter(Boolean),inputs:[...document.querySelectorAll('input,select,textarea')].filter(x=>x.offsetParent!==null).map(x=>({tag:x.tagName,type:x.type,placeholder:x.placeholder,aria:x.getAttribute('aria-label'),value:x.value}))})`);
if(!['journey-a-create','journey-b-create','journey-c-create','journey-d-create','journey-j-create','journey-f-create','journey-a-diagnostic','journey-diagnostic-flow','journey-quote-accept','journey-a-or-fail','journey-a-or-complete','journey-or-straight','journey-fg-start-work','journey-i-responsive','journey-l-historical','journey-k-audit','journey-e-rh','journey-fg-blocked','journey-fg-complete','journey-g-return','journey-fg-or-complete'].includes(process.env.SAV02_MODE??''))await snapshot(process.env.SAV02_MODE==='form-inspect'?'02-formulaire-diagnostic':'00-service-authentifie');
const result={browser:'Chromium réel via CDP',twoFactorMode,user:authenticatedUser,state};
await writeFile(`${proofRoot}/${process.env.SAV02_MODE==='form-inspect'?'02-formulaire-diagnostic':'00-inspection-service'}.json`,`${JSON.stringify(result,null,2)}\n`);
console.log(JSON.stringify({ok:true,twoFactorMode,url:state.url,buttons:state.buttons.length,inputs:state.inputs.length}));
socket.close();
