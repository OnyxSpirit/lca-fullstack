import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/crm',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','test-token');

globalThis.fetch=(async(input:RequestInfo|URL)=>{
 const url=String(input);let body:unknown=[];
 if(url.includes('/customers'))body=[];
 if(url.includes('/vehicles'))body={items:[
  {id:'20',stockNumber:'VIN-20',vin:'VF1MULTI000000020',agencyId:'1',status:'available',salePrice:11000000,catalogPrice:12000000,brand:'Toyota',model:'Hilux',version:'Premium',versionId:'80',vehicleType:'new'},
  {id:'21',stockNumber:'VIN-21',vin:'VF1MULTI000000021',agencyId:'1',status:'available',salePrice:11000000,catalogPrice:12000000,brand:'Toyota',model:'Hilux',version:'Premium',versionId:'80',vehicleType:'new'},
 ],total:2,page:1,pageSize:50};
 if(url.includes('/commercial-models'))body=[{id:'8',versionId:'80',brand:'Toyota',model:'Hilux',version:'Premium',vehicle_type:'new',catalogPrice:11000000}];
 if(url.includes('/leads/10/sale-vehicles'))body={vehicleIds:[],vehicleNeeds:[{commercialModelId:'8',quantity:2}]};
 if(url.includes('/quotations'))body=[];
 return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}});
}) as typeof fetch;
after(()=>dom.window.close());

test('prospect sans client : le wizard conserve son identité et présélectionne deux VIN',async()=>{
 const{render,screen,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const{useAuthStore}=await import('../src/stores/authStore.js');
 const{SaleWizardModal}=await import('../src/modules/sales/SaleWizardModal.js');
 useAuthStore.setState({currentUser:{id:'100',name:'Commercial fictif',email:'test@qualification.invalid',role:'SALES_AGENT',roles:['SALES_AGENT'],primaryRole:'SALES_AGENT',roleTitle:'Commercial',avatar:'',agencyId:'1',agencyName:'Agence fictive',department:'Ventes',phone:'',status:'active',permissions:{'customers.create':'AGENCY','sales.create':'AGENCY','vehicles.view':'AGENCY'}},currentAgency:{id:'1',name:'Agence fictive',code:'AG1',city:'',address:'',phone:'',email:'',isMain:true,isActive:true},isAuthenticated:true});
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,null,React.createElement(SaleWizardModal,{isOpen:true,onClose:()=>undefined,initialLeadId:'10',initialOpportunityId:'30',initialLeadName:'Client Fictif'}))));
 assert.ok(await screen.findByText(/Le client « Client Fictif » sera créé/));
 const next=screen.getByRole('button',{name:'Suivant'});
 assert.equal((next as HTMLButtonElement).disabled,false);
 fireEvent.click(next);
 await waitFor(()=>assert.ok(screen.getByText(/2 véhicule\(s\) sélectionné\(s\)/)));
 cleanup();client.clear();
});
