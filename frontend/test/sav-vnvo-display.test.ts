import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {financialStatusLabel} from '../src/lib/userFacingLabels';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/vehicles/71',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','sav-vnvo-display-test');

test('statuts financiers converti et sans objet en français',()=>{
  assert.equal(financialStatusLabel('converted'),'Converti en vente');
  assert.equal(financialStatusLabel('NOT_APPLICABLE'),'Sans objet');
});

test('fiche disponible : commande dans la traçabilité, valeurs absentes explicites et prix inchangé masqué',async()=>{
  const {useAuthStore}=await import('../src/stores/authStore.js');
  const {VehicleDetailPage}=await import('../src/modules/vehicles/VehicleDetailPage.js');
  const testing=await import('@testing-library/react');
  useAuthStore.setState({currentUser:{id:'1',name:'Agent',email:'agent@test.invalid',role:'SAV',roles:['SAV'],primaryRole:'SAV',roleCode:'SAV',roleTitle:'SAV',avatar:'',agencyId:'1',agencyName:'Agence',department:'',phone:'',status:'active',permissions:{'vehicles.view':'AGENCY','vehicles.financials.view':'AGENCY'}},currentAgency:{id:'1',name:'Agence',code:'AG1',city:'',address:'',phone:'',email:'',isMain:true,isActive:true},isAuthenticated:true});
  const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:60000},mutations:{retry:false}}});
  client.setQueryData(['vehicles','71','360'],{vehicle:{id:'71',brand:'Marque',model:'Modèle',version:'',vin:'VF1AAAAAA12345678',year:2025,status:'DISPONIBLE',registrationNumber:'',stockNumber:'ST-71',vehicleOrderId:'11',features:[],photos:[],agencyId:'1',agencyName:'Agence',currencyCode:'XAF',mileage:0,firstRegistrationDate:null,realPower:0,fiscalPower:0,co2Emissions:0},technicalMissing:{realPower:true,fiscalPower:true,co2Emissions:true},images:[],features:[],technicalProfile:null,effectiveTechnical:{values:{}},statusHistory:[],movements:[],priceHistory:[{id:'1',old_sale_price:100,new_sale_price:100,old_minimum_price:80,new_minimum_price:80}],documents:[],reservations:[],sales:[],deliveries:[],repairOrders:[]});
  testing.render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,{initialEntries:['/vehicles/71']},React.createElement(Routes,null,React.createElement(Route,{path:'/vehicles/:id',element:React.createElement(VehicleDetailPage)})))));
  assert.ok(await testing.screen.findByText('Numéro de Châssis (VIN)'));
  assert.equal(testing.screen.queryByText(/Commande d’origine :/),null);
  assert.equal(testing.screen.queryByText('Historique des prix'),null);
  assert.ok(testing.screen.getByText(/Valeurs effectives de ce véhicule/));
  testing.fireEvent.click(testing.screen.getByText('Cycle de Vie & Traçabilité'));
  assert.ok(testing.screen.getByText(/Commande d’origine :/));
  testing.cleanup();client.clear();
});

after(()=>dom.window.close());
