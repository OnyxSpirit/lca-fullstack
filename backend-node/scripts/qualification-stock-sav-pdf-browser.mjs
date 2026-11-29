import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const port=process.env.LCA_E2E_CDP_PORT,proofDir=process.env.LCA_E2E_PROOF_DIR,orderId=process.env.LCA_E2E_ORDER_ID;
if(!port||!proofDir||!orderId)throw new Error('LCA_E2E_CDP_PORT, LCA_E2E_PROOF_DIR et LCA_E2E_ORDER_ID requis');
const list=()=>fetch(`http://127.0.0.1:${port}/json/list`).then(response=>response.json());
const target=(await list()).find(item=>item.url.includes('/vehicles'));if(!target)throw new Error('Onglet véhicules absent');
const socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true})});
let sequence=0;const pending=new Map();socket.addEventListener('message',event=>{const message=JSON.parse(String(event.data));if(!message.id)return;const waiter=pending.get(message.id);if(!waiter)return;pending.delete(message.id);message.error?waiter.reject(new Error(message.error.message)):waiter.resolve(message.result)});
const command=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
const evaluate=async expression=>(await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result.value;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 await command('Page.enable');await command('Page.reload',{ignoreCache:true});for(let i=0;i<100;i++){if(await evaluate(`document.body?.innerText.includes('Inventaire PDF')`))break;await sleep(200)}
 await evaluate(`(()=>{window.__qualificationPdfOpens=0;window.__qualificationDownloads=0;const originalOpen=window.open.bind(window);window.open=(...args)=>{window.__qualificationPdfOpens++;return originalOpen(...args)};const originalClick=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)window.__qualificationDownloads++;return originalClick.call(this)};return true})()`);
 const before=(await list()).filter(item=>item.type==='page').length,rect=await evaluate(`(()=>{window.__qualificationPdfOpens=0;window.__qualificationDownloads=0;const button=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Inventaire PDF'));if(!button)return null;const r=button.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);assert.ok(rect);
 await command('Input.dispatchMouseEvent',{type:'mousePressed',x:rect.x,y:rect.y,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseReleased',x:rect.x,y:rect.y,button:'left',clickCount:1});await sleep(4000);
 const metrics=await evaluate(`({opens:window.__qualificationPdfOpens,downloads:window.__qualificationDownloads})`),after=(await list()).filter(item=>item.type==='page').length;assert.equal(metrics.opens,1);assert.equal(metrics.downloads,0);assert.ok(after>=before+1);
 const pdf=await evaluate(`(async()=>{const r=await fetch('/api/vehicles/inventory/pdf?view=all&vehicleOrderId=${encodeURIComponent(orderId)}',{headers:{Authorization:'Bearer '+localStorage.getItem('lca-access-token')}});const b=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode(...b.subarray(i,i+0x8000));return{status:r.status,type:r.headers.get('content-type'),base64:btoa(s),size:b.length}})()`);assert.equal(pdf.status,200);assert.match(pdf.type,/application\/pdf/);assert.ok(pdf.size>1000);await writeFile(`${proofDir}/inventaire-commande-${orderId}.pdf`,Buffer.from(pdf.base64,'base64'));
 const result={result:'PASS',orderId,windowOpenCalls:metrics.opens,automaticDownloads:metrics.downloads,pageTargetsBefore:before,pageTargetsAfter:after,httpStatus:pdf.status,contentType:pdf.type,pdfBytes:pdf.size};await writeFile(`${proofDir}/qualification-pdf-browser.json`,`${JSON.stringify(result,null,2)}\n`);console.log(JSON.stringify(result));
}finally{socket.close()}
