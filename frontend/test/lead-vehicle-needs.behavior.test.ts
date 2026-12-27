import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/crm',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','test-token');
const catalog=[{id:'8',versionId:'80',brand:'Toyota',model:'Hilux',version:'Premium',vehicle_type:'new',catalogPrice:25_000_000,images:[]},{id:'9',versionId:'90',brand:'Toyota',model:'Fortuner',version:'Premium',vehicle_type:'new',catalogPrice:30_000_000,images:[]}];
let saved:Record<string,unknown>|null=null;
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
 const url=String(input),method=init?.method??'GET';let body:unknown=[];
 if(url.includes('/crm/vehicle-need-models')||url.includes('/commercial-models'))body=catalog;
 if(url.includes('/vehicles'))body={items:[],total:0,page:1,pageSize:50};
 if(url.includes('/quotations/config'))body={defaultVatRate:18,currencyCode:'XAF',defaultTaxMode:'TAXABLE',defaultPriceInputMode:'HT'};
 if(url.includes('/leads/duplicates'))body=[];
 if(url.endsWith('/leads')&&method==='POST'){saved=JSON.parse(String(init?.body));body={id:'10'};}
 return new Response(JSON.stringify(body),{status:method==='POST'?201:200,headers:{'Content-Type':'application/json'}});
}) as typeof fetch;
after(()=>dom.window.close());

test('prospection : saisit deux modèles et quantités distinctes sans les transformer en budget',async()=>{
 const{render,screen,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const{NewLeadModal}=await import('../src/modules/crm/NewLeadModal.js');
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 render(React.createElement(QueryClientProvider,{client},React.createElement(NewLeadModal,{isOpen:true,onClose:()=>undefined})));
 fireEvent.change(screen.getByLabelText('Prénom *'),{target:{value:'Client'}});
 fireEvent.change(screen.getByLabelText('Nom *'),{target:{value:'Fictif'}});
 fireEvent.change(screen.getByLabelText('Email (ou téléphone)'),{target:{value:'client@qualification.invalid'}});
 fireEvent.click(screen.getByRole('button',{name:'Ajouter un modèle'}));
 fireEvent.click(screen.getByRole('button',{name:'Ajouter un modèle'}));
 await waitFor(()=>assert.equal(screen.getAllByRole('option',{name:/Toyota Hilux Premium/}).length,2));
 fireEvent.change(screen.getByLabelText('Modèle recherché 1'),{target:{value:'8'}});
 fireEvent.change(screen.getByLabelText('Quantité recherchée 1'),{target:{value:'4'}});
 fireEvent.change(screen.getByLabelText('Modèle recherché 2'),{target:{value:'9'}});
 fireEvent.change(screen.getByLabelText('Quantité recherchée 2'),{target:{value:'2'}});
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer le prospect'}));
 await waitFor(()=>assert.ok(saved));
 assert.deepEqual(saved!.vehicleNeeds,[{commercialModelId:'8',quantity:4},{commercialModelId:'9',quantity:2}]);
 assert.equal(saved!.expectedValue,undefined);
 cleanup();client.clear();
});

test('devis : reprend les deux quantités enregistrées sur le prospect',async()=>{
 const{render,screen,waitFor,cleanup}=await import('@testing-library/react');
 const{QuotationModal}=await import('../src/modules/crm/QuotationModal.js');
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 const lead={id:'10',opportunityId:'11',firstName:'Client',lastName:'Fictif',vehicleNeeds:[{commercialModelId:'8',quantity:4},{commercialModelId:'9',quantity:2}]};
 render(React.createElement(QueryClientProvider,{client},React.createElement(QuotationModal,{lead:lead as any,onClose:()=>undefined,onCreated:()=>undefined})));
 await waitFor(()=>assert.equal(screen.getAllByLabelText('Quantité').length,2));
 assert.deepEqual((screen.getAllByLabelText('Quantité') as HTMLInputElement[]).map(input=>input.value),['4','2']);
 assert.deepEqual((screen.getAllByLabelText(/Véhicule [12]/) as HTMLSelectElement[]).map(input=>input.value),['model:8','model:9']);
 cleanup();client.clear();
});
