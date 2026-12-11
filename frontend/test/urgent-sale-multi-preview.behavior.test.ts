import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import type {Vehicle} from '../src/types/index.js';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/sales',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','test-token');
globalThis.fetch=(async(input:RequestInfo|URL)=>{
 const url=String(input),id=url.match(/vehicles\/(\d+)/)?.[1],price=id==='3'?11500000:15000000;
 const body=url.includes('pricing-guard')?{salePrice:price,maxDiscount:0}:{applicable:false,explicitlyNotApplicable:true};
 return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}});
}) as typeof fetch;
after(()=>dom.window.close());

test('LCA-03 aperçu TTC de trois VIN à 18,9 % avant confirmation',async()=>{
 const {render,waitFor,cleanup}=await import('@testing-library/react');
 const {MultiVehicleTerms}=await import('../src/modules/sales/SaleWizardModal.js');
 const terms=new Map<string,number>(),client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 const vehicles=[1,2,3].map(index=>({id:String(index),vin:`VIN-${index}`,brand:'Marque',model:'Modèle',version:'Version',currencyCode:'XAF',sellingPriceHT:index===3?11500000:15000000} as Vehicle));
 render(React.createElement(QueryClientProvider,{client},React.createElement(React.Fragment,null,...vehicles.map(vehicle=>React.createElement(MultiVehicleTerms,{key:vehicle.id,vehicle,taxFactor:1,taxRate:18.9,taxMode:'TAXABLE',canDiscount:false,onChange:term=>{terms.set(term.vehicleId,term.total)}})))));
 await waitFor(()=>assert.equal([...terms.values()].reduce((sum,value)=>sum+value,0),49343500));
 assert.deepEqual([...terms.values()],[17835000,17835000,13673500]);
 cleanup();client.clear();
});
