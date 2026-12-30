import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/parts',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
after(()=>dom.window.close());

test('STAB-LCA-06 : le journal ouvre uniquement les dossiers Magasin autorisés',async()=>{
 const {useAuthStore}=await import('../src/stores/authStore.js');
 const {PartJournalPanel}=await import('../src/modules/parts/PartJournalPanel.js');
 const {render,screen,fireEvent,cleanup}=await import('@testing-library/react');
 useAuthStore.setState({currentUser:{id:'1',name:'Magasin',email:'magasin@test.invalid',role:'MAGASIN',roles:['MAGASIN'],primaryRole:'MAGASIN',roleCode:'MAGASIN',roleTitle:'Magasin',avatar:'',agencyId:'1',agencyName:'Agence',department:'',phone:'',status:'active',permissions:{'parts.journal.view':'AGENCY','parts.sale.view':'AGENCY','parts.quotation.view':'AGENCY','parts.direct_purchase.view':'AGENCY','supplier.invoice.view':'AGENCY','parts.sav_pricing.view':'AGENCY'}},currentAgency:{id:'1',name:'Agence',code:'AG1',city:'',address:'',phone:'',email:'',isMain:true,isActive:true},isAuthenticated:true});
 const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:Infinity}}});
 const entry=(entity_type:string,entity_id:string,dossier_label:string)=>({occurred_at:'2026-12-30 09:00:00',event_type:'QUOTE_CREATED',event_label:'Opération Magasin',reference:entity_id,description:'Dossier fictif',quantity:null,amount:null,operator_name:'Magasin',agency_name:'Agence',status:null,status_label:'',dossier_label,entity_type,entity_id,source_id:entity_id});
 client.setQueryData(['parts','journal','1',1,10,'','','',''],{items:[entry('quotation','11','Devis Magasin 11'),entry('sale','12','Vente directe 12'),entry('invoice','13','Facture Magasin 13'),entry('supplier_invoice','14','Facture fournisseur 14'),entry('purchase','15','Achat direct 15'),entry('sav_pricing','16','Chiffrage SAV 16'),entry('purchase_order','17','Commande fournisseur 17')],total:7,page:1,pageSize:10,totalPages:1});
 const opened:Array<[string,string]>=[];
 render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,null,React.createElement(PartJournalPanel,{agencyId:'1',onOpenRecord:(type,id)=>opened.push([type,id])}))));
 fireEvent.click(screen.getByRole('button',{name:'Devis Magasin 11'}));
 fireEvent.click(screen.getByRole('button',{name:'Vente directe 12'}));
 fireEvent.click(screen.getByRole('button',{name:'Facture Magasin 13'}));
 fireEvent.click(screen.getByRole('button',{name:'Facture fournisseur 14'}));
 fireEvent.click(screen.getByRole('button',{name:'Achat direct 15'}));
 fireEvent.click(screen.getByRole('button',{name:'Chiffrage SAV 16'}));
 assert.deepEqual(opened,[['quotation','11'],['sale','12'],['invoice','13'],['supplier_invoice','14'],['purchase','15'],['sav_pricing','16']]);
 assert.equal(screen.queryByRole('button',{name:'Commande fournisseur 17'}),null);
 cleanup();client.clear();
});
