import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter,Route,Routes} from 'react-router-dom';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/sales/81',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','sale-payment-test');

test('détail vente : facture soldée et règlement réel paginé restent cohérents',async()=>{
  const {useAuthStore}=await import('../src/stores/authStore.js');
  const {SaleDetailPage}=await import('../src/modules/sales/SaleDetailPage.js');
  const testing=await import('@testing-library/react');
  useAuthStore.setState({currentUser:{id:'1',name:'Agent',email:'agent@test.invalid',role:'VENTE',roles:['VENTE'],primaryRole:'VENTE',roleCode:'VENTE',roleTitle:'VENTE',avatar:'',agencyId:'1',agencyName:'Agence',department:'',phone:'',status:'active',permissions:{'sales.view':'AGENCY','billing.invoice.view':'AGENCY','billing.payment.view':'AGENCY'}},currentAgency:{id:'1',name:'Agence',code:'AG1',city:'',address:'',phone:'',email:'',isMain:true,isActive:true},isAuthenticated:true});
  const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:60000},mutations:{retry:false}}});
  client.setQueryData(['sales','81'],{id:'81',saleNumber:'VEN-81',customerName:'Client Test',salesRepName:'Conseiller Test',status:'LIVRE',invoiceId:'91',totalSaleTTC:118000,depositPaidTTC:118000,remainingBalanceTTC:0,financiallyCleared:true,warranty:{decision:'NOT_APPLICABLE'},commercialGroups:[],vehicleItems:[],notes:''});
  client.setQueryData(['invoices','91','1'],{id:'91',invoiceNumber:'FAC-91',amountTTC:118000,paidAmountTTC:118000,remainingAmountTTC:0,payments:[],status:'PAYEE'});
  client.setQueryData(['invoices','91','payments',1,10],{items:[{id:'101',paymentNumber:'REG-101',paymentDate:'2026-12-18T10:00:00Z',paymentMethod:'Virement',reference:'REF-101',status:'confirmed',amount:118000}],total:1,totalPages:1,page:1,pageSize:10});
  testing.render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,{initialEntries:['/sales/81']},React.createElement(Routes,null,React.createElement(Route,{path:'/sales/:id',element:React.createElement(SaleDetailPage)})))));
  assert.ok(await testing.screen.findByText('Historique des règlements'));
  assert.ok(testing.screen.getByText('REG-101'));
  assert.ok(testing.screen.getByText('Soldée'));
  assert.ok(testing.screen.getByText('Solde restant'));
  testing.cleanup();client.clear();
});

after(()=>dom.window.close());
