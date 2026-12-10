import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/deliveries',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','test-token');
const posted:Array<{url:string;body:Record<string,unknown>}>=[];
const rows=[
 {id:'301',delivery_number:'LIV-301',sale_id:'10',sale_number:'VEN-10',vehicle_id:'20',vin:'VIN20',mileage:100,vehicle_label:'SUV'},
 {id:'302',delivery_number:'LIV-302',sale_id:'10',sale_number:'VEN-10',vehicle_id:'21',vin:'VIN21',mileage:200,vehicle_label:'SUV'},
];
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
 const url=String(input),method=init?.method??'GET';
 if(url.endsWith('/deliveries/group-ready'))return new Response(JSON.stringify(rows),{status:200,headers:{'Content-Type':'application/json'}});
 if(method==='POST'&&url.includes('/deliveries/')&&url.endsWith('/sign')){
  posted.push({url,body:JSON.parse(String(init?.body))});
  if(url.endsWith('/302/sign'))return new Response(JSON.stringify({message:'Documents obligatoires manquants'}),{status:409,headers:{'Content-Type':'application/json'}});
  return new Response(JSON.stringify({status:'delivered'}),{status:200,headers:{'Content-Type':'application/json'}});
 }
 return new Response('[]',{status:200,headers:{'Content-Type':'application/json'}});
}) as typeof fetch;
after(()=>dom.window.close());

test('finalisation groupée : données propres à chaque VIN et résultat partiel explicite',async()=>{
 const{render,screen,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const{GroupDeliveryFinalizationModal}=await import('../src/modules/deliveries/GroupDeliveryFinalizationModal.js');
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 render(React.createElement(QueryClientProvider,{client},React.createElement(GroupDeliveryFinalizationModal,{isOpen:true,onClose:()=>undefined})));
 await screen.findByText('2 livraison(s) prêtes');
 fireEvent.click(screen.getByRole('button',{name:'Sélectionner toutes les prêtes'}));
 const names=screen.getAllByLabelText('Réceptionnaire') as HTMLInputElement[];
 const mileages=screen.getAllByLabelText(/Kilométrage à la remise/) as HTMLInputElement[];
 const approvals=screen.getAllByLabelText(/Je confirme les contrôles/) as HTMLInputElement[];
 fireEvent.change(names[0]!,{target:{value:'Réceptionnaire A'}});
 fireEvent.change(names[1]!,{target:{value:'Réceptionnaire B'}});
 fireEvent.change(mileages[0]!,{target:{value:'101'}});
 fireEvent.change(mileages[1]!,{target:{value:'202'}});
 approvals.forEach(input=>fireEvent.click(input));
 fireEvent.click(screen.getByRole('button',{name:'Livrer tous les véhicules prêts'}));
 await waitFor(()=>assert.equal(posted.length,2));
 assert.deepEqual(posted.map(entry=>({url:entry.url.slice(-8),signer:entry.body.signerName,mileage:entry.body.mileageAtDelivery})),[
  {url:'301/sign',signer:'Réceptionnaire A',mileage:101},
  {url:'302/sign',signer:'Réceptionnaire B',mileage:202},
 ]);
 await screen.findByText(/LIV-302 · VIN VIN21 : Documents obligatoires manquants/);
 assert.ok(screen.getByText(/LIV-301 · VIN VIN20 : Livraison finalisée/));
 cleanup();client.clear();
});
