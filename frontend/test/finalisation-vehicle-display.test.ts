import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter,Route,Routes} from 'react-router-dom';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/vehicles/71',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','vehicle-display-test');

test('fiche véhicule : VIN absent et millésime absent restent lisibles',async()=>{
  const {useAuthStore}=await import('../src/stores/authStore.js');
  const {VehicleDetailPage}=await import('../src/modules/vehicles/VehicleDetailPage.js');
  const testing=await import('@testing-library/react');
  useAuthStore.setState({currentUser:{id:'1',name:'Agent',email:'agent@test.invalid',role:'SAV',roles:['SAV'],primaryRole:'SAV',roleCode:'SAV',roleTitle:'SAV',avatar:'',agencyId:'1',agencyName:'Agence',department:'',phone:'',status:'active',permissions:{'vehicles.view':'AGENCY'}},currentAgency:{id:'1',name:'Agence',code:'AG1',city:'',address:'',phone:'',email:'',isMain:true,isActive:true},isAuthenticated:true});
  const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:60000},mutations:{retry:false}}});
  client.setQueryData(['vehicles','71','360'],{vehicle:{id:'71',brand:'Marque',model:'Modèle',version:'',vin:null,year:0,status:'VENDU',registrationNumber:'',stockNumber:'ST-71',features:[],photos:[],agencyId:'1',agencyName:'Agence',currencyCode:'XAF',mileage:0,firstRegistrationDate:null},images:[],features:[],technicalProfile:null,effectiveTechnical:null,statusHistory:[],movements:[],priceHistory:[],documents:[],reservations:[],sales:[],deliveries:[],repairOrders:[]});
  testing.render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,{initialEntries:['/vehicles/71']},React.createElement(Routes,null,React.createElement(Route,{path:'/vehicles/:id',element:React.createElement(VehicleDetailPage)})))));
  assert.ok(await testing.screen.findByText('Numéro de Châssis (VIN)'));
  assert.ok(testing.screen.getAllByText('Non renseigné').length>=1);
  assert.ok(testing.screen.getByText('Année Modèle'));
  assert.ok(testing.screen.getByText('Non renseignée'));
  testing.cleanup();client.clear();
});

after(()=>dom.window.close());
