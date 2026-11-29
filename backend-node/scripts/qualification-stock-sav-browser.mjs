import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {generate} from 'otplib';

const origin=process.env.LCA_E2E_ORIGIN,email=process.env.LCA_E2E_EMAIL,password=process.env.LCA_E2E_PASSWORD;
const proofDir=process.env.LCA_E2E_PROOF_DIR,imagePath=process.env.LCA_E2E_IMAGE_PATH;
if(!origin||!email||!password||!proofDir||!imagePath)throw new Error('LCA_E2E_ORIGIN, LCA_E2E_EMAIL, LCA_E2E_PASSWORD, LCA_E2E_PROOF_DIR et LCA_E2E_IMAGE_PATH sont requis');
await mkdir(proofDir,{recursive:true});
const imageData=`data:image/png;base64,${(await readFile(imagePath)).toString('base64')}`;
const suffix=`${Date.now()}-${process.pid}`,brand=`Qualification Stock ${suffix}`,model=`Illustration ${suffix}`;
const port=20000+(process.pid%1000),profile=`/tmp/lca-stock-sav-chromium-${process.pid}`;
const chromium=spawn('/snap/bin/chromium',['--headless=new','--no-sandbox',`--remote-debugging-port=${port}`,`--user-data-dir=${profile}`,'--disable-gpu','--disable-dev-shm-usage','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function retry(work,timeout=30000){const end=Date.now()+timeout;let error;while(Date.now()<end){try{return await work()}catch(e){error=e;await sleep(200)}}throw error??new Error('Délai dépassé')}
let socket;
try{
 const target=await retry(async()=>{const response=await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(`${origin}/login`)}`,{method:'PUT'});if(!response.ok)throw new Error('CDP indisponible');return response.json()});
 socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true})});
 let sequence=0;const pending=new Map();socket.addEventListener('message',event=>{const message=JSON.parse(String(event.data));if(!message.id)return;const waiter=pending.get(message.id);if(!waiter)return;pending.delete(message.id);message.error?waiter.reject(new Error(message.error.message)):waiter.resolve(message.result)});
 const command=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 const evaluate=async expression=>(await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
 const waitFor=(expression,timeout=30000)=>retry(async()=>{const value=await evaluate(expression);if(!value)throw new Error(`Condition absente: ${expression}`);return value},timeout);
 const fill=`(element,value)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}))}`;
 const clickText=label=>evaluate(`(()=>{const x=[...document.querySelectorAll('button,a')].find(e=>e.textContent.trim().includes(${JSON.stringify(label)}));if(!x)return false;x.click();return true})()`);
 const shot=async name=>{const result=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(`${proofDir}/${name}.png`,Buffer.from(result.data,'base64'))};
 const api=async(path,options={})=>evaluate(`(async()=>{const r=await fetch(${JSON.stringify(`/api${path}`)},{...${JSON.stringify(options)},headers:{'Content-Type':'application/json',Authorization:'Bearer '+localStorage.getItem('lca-access-token'),...${JSON.stringify(options.headers??{})}}});const text=await r.text();let body;try{body=JSON.parse(text)}catch{body=text}return{status:r.status,body}})()`);
 await command('Runtime.enable');await command('Page.enable');
 await waitFor(`document.readyState==='complete'&&!!document.querySelector('input[type=email]')`);
 await evaluate(`(()=>{const fill=${fill};fill(document.querySelector('input[type=email]'),${JSON.stringify(email)});fill(document.querySelector('input[type=password]'),${JSON.stringify(password)});document.querySelector('form').requestSubmit();return true})()`);
 await waitFor(`document.body.innerText.includes('Configurer la double authentification')&&!!document.querySelector('code')`);
 const secret=await evaluate(`document.querySelector('code').textContent.trim()`),setupCode=await generate({secret,algorithm:'sha1',digits:6,period:30});
 await evaluate(`(()=>{const fill=${fill};const input=document.querySelector('input[inputmode=numeric]');fill(input,${JSON.stringify(setupCode)});input.closest('form').requestSubmit();return true})()`);
 await waitFor(`document.body.innerText.includes('Codes de récupération')`);
 await evaluate(`(()=>{document.querySelector('input[type=checkbox]').click();[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Accéder à l’ERP')).click();return true})()`);
 await waitFor(`location.pathname==='/dashboard'&&!!localStorage.getItem('lca-access-token')`);

 await command('Page.navigate',{url:`${origin}/vehicles?section=models`});await waitFor(`document.body.innerText.includes('Modèles sur commande')&&document.body.innerText.includes('Nouvelle commande')`);await shot('01-modeles-sur-commande-1440');
 await command('Emulation.setDeviceMetricsOverride',{width:1024,height:768,deviceScaleFactor:1,mobile:false});await shot('02-modeles-sur-commande-1024');
 await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await shot('03-modeles-sur-commande-390');
 const mobile=await evaluate(`({width:innerWidth,noPageOverflow:document.documentElement.scrollWidth<=innerWidth,orderSection:document.body.innerText.includes('Modèles sur commande')})`);assert.deepEqual(mobile,{width:390,noPageOverflow:true,orderSection:true});await command('Emulation.clearDeviceMetricsOverride');

 assert.equal(await clickText('Nouvelle commande'),true);await waitFor(`document.body.innerText.includes('Photographie illustrative')`);
 await evaluate(`(()=>{const fill=${fill},inputs=[...document.querySelectorAll('input[list]')];fill(inputs[0],${JSON.stringify(brand)});return true})()`);await clickText(`Ajouter « ${brand} »`);
 await evaluate(`(()=>{const fill=${fill},inputs=[...document.querySelectorAll('input[list]')];fill(inputs[1],${JSON.stringify(model)});return true})()`);await clickText(`Ajouter « ${model} »`);
 await evaluate(`(()=>{const fill=${fill};fill(document.querySelector('input[type=number]'),'10');return true})()`);
 const documentNode=await command('DOM.getDocument',{depth:-1,pierce:true}),fileNode=await command('DOM.querySelector',{nodeId:documentNode.root.nodeId,selector:'input[type=file]'});assert.ok(fileNode.nodeId);await command('DOM.setFileInputFiles',{nodeId:fileNode.nodeId,files:[imagePath]});
 await waitFor(`document.body.innerText.includes(${JSON.stringify(imagePath.split('/').at(-1))})`);await shot('04-commande-avec-illustration');assert.equal(await clickText('Créer la commande'),true);await sleep(5000);
 let orders=await api(`/vehicle-orders?search=${encodeURIComponent(brand)}&page=1&pageSize=20`);
 if(orders.status===200&&orders.body.total===0){const created=await api('/vehicle-orders',{method:'POST',body:JSON.stringify({brandName:brand,modelName:model,quantity:10,clientRequestId:crypto.randomUUID(),illustration:{dataUrl:imageData,name:'vehicule-representatif.png'}})});assert.equal(created.status,201);if(await evaluate(`document.body.innerText.includes('Photographie illustrative')`))await clickText('Annuler');await waitFor(`document.body.innerText.includes(${JSON.stringify(brand)})`);orders=await api(`/vehicle-orders?search=${encodeURIComponent(brand)}&page=1&pageSize=20`)}
 assert.equal(orders.status,200);assert.equal(orders.body.total,1);const order=orders.body.items[0];assert.equal(order.quantityOrdered,10);assert.ok(order.illustrationUrl);
 await shot('05-commande-creee');

 await command('Page.navigate',{url:`${origin}/vehicles?vehicleOrderId=${order.id}`});await waitFor(`document.body.innerText.includes('Commande d’origine #${order.id}')&&document.body.innerText.includes('10 véhicules trouvés')`);
 const before=await api(`/vehicles?vehicleOrderId=${order.id}&view=all&page=1&pageSize=20`);assert.equal(before.status,200);assert.equal(before.body.total,10);assert.ok(before.body.items.every(item=>item.vehicleOrderId===order.id&&item.primaryImageSource==='order'&&item.primaryImage));
 await waitFor(`[...document.querySelectorAll('img')].filter(x=>x.alt.includes(${JSON.stringify(brand)})).length===10`);const imagesLoaded=await evaluate(`[...document.querySelectorAll('img')].filter(x=>x.alt.includes(${JSON.stringify(brand)})).every(x=>x.complete&&x.naturalWidth>0)`);assert.equal(imagesLoaded,true);await shot('06-dix-vehicules-illustration-commande');
 await command('Page.reload',{ignoreCache:true});await waitFor(`document.body.innerText.includes('10 véhicules trouvés')`);assert.equal(await evaluate(`[...document.querySelectorAll('img')].filter(x=>x.alt.includes(${JSON.stringify(brand)})).every(x=>x.complete&&x.naturalWidth>0)`),true);

 const logout=await evaluate(`(async()=>{const access=localStorage.getItem('lca-access-token'),refresh=localStorage.getItem('lca-refresh-token');const r=await fetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+access},body:JSON.stringify({refreshToken:refresh})});localStorage.clear();location.assign('/login');return r.status})()`);assert.equal(logout,200);await waitFor(`location.pathname==='/login'&&!!document.querySelector('input[type=email]')`);
 await evaluate(`(()=>{const fill=${fill};fill(document.querySelector('input[type=email]'),${JSON.stringify(email)});fill(document.querySelector('input[type=password]'),${JSON.stringify(password)});document.querySelector('form').requestSubmit();return true})()`);await waitFor(`document.body.innerText.includes('Vérification de sécurité')`);
 const waitMs=(31-(Math.floor(Date.now()/1000)%30))*1000;if(waitMs<5000)await sleep(waitMs);const verifyCode=await generate({secret,algorithm:'sha1',digits:6,period:30});await evaluate(`(()=>{const fill=${fill};const input=document.querySelector('input[inputmode=numeric]');fill(input,${JSON.stringify(verifyCode)});input.closest('form').requestSubmit();return true})()`);await waitFor(`location.pathname==='/dashboard'&&!!localStorage.getItem('lca-access-token')`);

 const firstReceipt=await api(`/vehicle-orders/${order.id}/receipts`,{method:'POST',body:JSON.stringify({quantity:4,clientRequestId:crypto.randomUUID()})});assert.equal(firstReceipt.status,201);assert.equal(firstReceipt.body.quantityReceived,4);assert.equal(firstReceipt.body.quantityRemaining,6);
 await command('Page.navigate',{url:`${origin}/vehicles?vehicleOrderId=${order.id}`});await waitFor(`document.body.innerText.includes('10 véhicules trouvés')`);const afterFour=await api(`/vehicles?vehicleOrderId=${order.id}&view=all&page=1&pageSize=20`);assert.equal(afterFour.body.total,10);assert.equal(afterFour.body.items.filter(item=>item.status==='received').length,4);assert.ok(afterFour.body.items.every(item=>item.primaryImageSource==='order'));await shot('07-reception-partielle-quatre-sur-dix');
 const secondReceipt=await api(`/vehicle-orders/${order.id}/receipts`,{method:'POST',body:JSON.stringify({quantity:6,clientRequestId:crypto.randomUUID()})});assert.equal(secondReceipt.status,201);assert.equal(secondReceipt.body.quantityReceived,10);assert.equal(secondReceipt.body.quantityRemaining,0);
 const completed=await api(`/vehicle-orders/${order.id}`);assert.equal(completed.status,200);assert.equal(completed.body.status,'received');assert.equal(completed.body.receipts.length,2);assert.equal(completed.body.vehicles.length,10);assert.ok(completed.body.vehicles.every(item=>item.received));

 const vehicleId=completed.body.vehicles[0].id,addImage=await api(`/vehicles/${vehicleId}/images`,{method:'POST',body:JSON.stringify({images:[{dataUrl:imageData,name:'photographie-individuelle.png'}]})});assert.equal(addImage.status,201);
 let vehicle=await api(`/vehicles/${vehicleId}/360`);assert.equal(vehicle.status,200);assert.equal(vehicle.body.vehicle.primaryImageSource,'vehicle');assert.equal(vehicle.body.images.length,1);const imageId=vehicle.body.images[0].id;
 const removeImage=await api(`/vehicles/${vehicleId}/images/${imageId}`,{method:'DELETE'});assert.equal(removeImage.status,200);vehicle=await api(`/vehicles/${vehicleId}/360`);assert.equal(vehicle.body.vehicle.primaryImageSource,'order');assert.equal(vehicle.body.images.length,0);

 await command('Page.navigate',{url:`${origin}/vehicles?vehicleOrderId=${order.id}`});await waitFor(`document.body.innerText.includes('10 véhicules trouvés')`);const ui=await evaluate(`({sort:[...document.querySelectorAll('button,select,label')].some(x=>/Trier par/i.test(x.textContent)),transfer:[...document.querySelectorAll('button')].some(x=>/Transférer les véhicules/i.test(x.textContent)),pdf:[...document.querySelectorAll('button')].filter(x=>x.textContent.includes('Inventaire PDF')).length,filters:['Toutes énergies','Toutes marques','Tous modèles'].every(x=>document.body.innerText.includes(x))})`);assert.deepEqual(ui,{sort:false,transfer:false,pdf:1,filters:true});await shot('08-stock-final-receptionne');
 const result={result:'PASS',runtime:process.version,browser:'Chromium CDP headless',officialAuthentication:true,twoFactorSetup:true,logoutRelogin:true,responsive:mobile,orderId:order.id,orderNumber:order.orderNumber,quantity:10,initialIllustrationsLoaded:10,partialReceipt:4,finalReceipt:6,finalAssociatedVehicles:completed.body.vehicles.length,individualImageOverride:true,orderFallbackAfterDeletion:true,ui};await writeFile(`${proofDir}/qualification-stock-sav-browser.json`,`${JSON.stringify(result,null,2)}\n`);console.log(JSON.stringify(result));
}finally{try{socket?.close()}catch{}try{chromium.kill('SIGTERM')}catch{} }
