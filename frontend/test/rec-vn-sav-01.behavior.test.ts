import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter,Route,Routes} from 'react-router-dom';

const dom=new JSDOM('<!doctype html><html lang="fr"><body></body></html>',{url:'http://localhost/',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,MouseEvent:dom.window.MouseEvent,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
Object.defineProperty(dom.window.crypto,'randomUUID',{value:randomUUID,configurable:true});
localStorage.setItem('lca-access-token','rec-vn-sav-01-test');

const candidate=(id:string,kind:'VN'|'VO')=>({id,vin:`LCA${id}`.padEnd(17,'7'),stockNumber:`${kind}-${id}`,mileage:123,agencyId:'1',status:'available',brand:'Marque',model:'Modèle',version:kind});
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});

test('REC-VN-SAV-01 : contexte VN/VO, chargement différé, annulation et ouverture suivante',async()=>{
 const {render,screen,waitFor,act,fireEvent,cleanup}=await import('@testing-library/react');
 const {QuickActionModal}=await import('../src/components/layout/QuickActionModal.js');
 const {useAuthStore}=await import('../src/stores/authStore.js');
 const {useUiStore}=await import('../src/stores/uiStore.js');
 useAuthStore.setState({currentUser:{id:'9',name:'Conseiller',email:'sav@test.invalid',role:'SAV',roles:['SAV'],primaryRole:'SAV',roleCode:'SAV',roleTitle:'SAV',avatar:'',agencyId:'1',agencyName:'Agence',department:'',phone:'',status:'active',permissions:{}},currentAgency:{id:'1',name:'Agence',code:'AG1',city:'',address:'',phone:'',email:'',isMain:true,isActive:true},isAuthenticated:true,can:()=>true} as any);
 let resolveSelected:(response:Response)=>void=()=>{};
 const calls:string[]=[],submitted:Record<string,unknown>[]=[];
 globalThis.fetch=async(input:RequestInfo|URL,init?:RequestInit)=>{const url=String(input);calls.push(`${init?.method??'GET'} ${url}`);if(init?.method==='POST'){submitted.push(JSON.parse(String(init.body)) as Record<string,unknown>);return json({id:'diagnostic-72'},201)}if(url.includes('/advisor-candidates'))return json([{id:'9',name:'Conseiller SAV'}]);if(url.includes('/customer-candidates'))return json([]);if(url.includes('/concession-vehicles')){const id=new URL(url,'http://localhost').searchParams.get('vehicleId');if(id==='71')return new Promise<Response>(resolve=>{resolveSelected=resolve});if(id==='72')return json([candidate('72','VO')]);if(id==='73')return json([]);if(id==='74')return json({message:'Chargement impossible'},500);return json([candidate('99','VN')])}return json([])};
 const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:0},mutations:{retry:false}}});
 render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,null,React.createElement(QuickActionModal))));
 const open=(id?:string)=>act(()=>useUiStore.getState().setActiveQuickActionModal('or',id?{vehicleId:id}:undefined));
 const close=()=>act(()=>useUiStore.getState().setActiveQuickActionModal(null));
 const owner=()=>screen.getByRole('combobox',{name:'Propriétaire du véhicule'}) as HTMLSelectElement;
 const vehicle=()=>screen.getByRole('combobox',{name:'Véhicule LCA *'}) as HTMLSelectElement;
 open('71');assert.equal(owner().value,'LCA');assert.equal(vehicle().value,'');
 await waitFor(()=>assert.ok(calls.some(call=>call.includes('vehicleId=71'))));
 assert.equal(vehicle().value,'','La liste générale ne doit pas sélectionner un autre VIN pendant le chargement ciblé');
 await act(async()=>resolveSelected(json([candidate('71','VN')])));
 await waitFor(()=>assert.equal(vehicle().value,'71'));
 assert.equal((screen.getByRole('spinbutton',{name:'Kilométrage actuel *'}) as HTMLInputElement).value,'123');
 assert.equal(calls.filter(call=>call.startsWith('POST')).length,0,'Le clic VN ne crée aucun diagnostic');
 fireEvent.click(screen.getByRole('button',{name:'Annuler'}));assert.equal(useUiStore.getState().activeQuickActionModal,null);assert.equal(calls.filter(call=>call.startsWith('POST')).length,0);
 open('72');assert.equal(owner().value,'LCA');await waitFor(()=>assert.equal(vehicle().value,'72'));
 assert.equal(calls.filter(call=>call.startsWith('POST')).length,0,'Le clic VO ne crée aucun OR ni diagnostic');
 fireEvent.change(screen.getByRole('textbox',{name:/Motif de visite/}),{target:{value:'Contrôle du VO'}});
 await waitFor(()=>assert.equal((screen.getByRole('button',{name:'Ouvrir un nouveau diagnostic'}) as HTMLButtonElement).disabled,false));
 fireEvent.click(screen.getByRole('button',{name:'Ouvrir un nouveau diagnostic'}));
 await waitFor(()=>assert.equal(submitted.length,1));assert.equal(submitted[0]?.vehicleId,'72');assert.equal(submitted[0]?.interventionOwner,'LCA');assert.equal(calls.filter(call=>call.startsWith('POST')).length,1);
 assert.ok(calls.some(call=>call.startsWith('POST')&&call.includes('/service-diagnostics')));assert.equal(calls.some(call=>call.startsWith('POST')&&call.includes('/repair-orders')),false);
 await waitFor(()=>assert.equal(useUiStore.getState().activeQuickActionModal,null));
 open();assert.equal(owner().value,'CUSTOMER');assert.equal(screen.queryByRole('combobox',{name:'Véhicule LCA *'}),null);
 close();open('0');assert.equal(owner().value,'LCA');assert.match(screen.getByRole('alert').textContent??'',/Identifiant du véhicule transmis invalide/);assert.equal(vehicle().value,'');
 close();open('73');await waitFor(()=>assert.match(screen.getByRole('alert').textContent??'',/introuvable ou inaccessible/));assert.equal(vehicle().value,'');
 close();open('74');await waitFor(()=>assert.match(screen.getByRole('alert').textContent??'',/Impossible de charger le véhicule transmis/));assert.equal(vehicle().value,'');
 assert.equal(calls.filter(call=>call.startsWith('POST')).length,1);
 close();cleanup();client.clear();
});

test('REC-VN-SAV-01 : le bouton Stock VN/VO transmet l’identifiant exact au modal global',async()=>{
 const {render,screen,fireEvent,cleanup}=await import('@testing-library/react');
 const {VehicleDetailPage}=await import('../src/modules/vehicles/VehicleDetailPage.js');
 const {useUiStore}=await import('../src/stores/uiStore.js');
 const {useAuthStore}=await import('../src/stores/authStore.js');
 useAuthStore.setState({can:(permission:string)=>['vehicles.view','service.order.create'].includes(permission)} as any);
 for(const [id,kind] of [['81','VN'],['82','VO']] as const){
  const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:60000}}});
  client.setQueryData(['vehicles',id,'360'],{vehicle:{id,brand:'Marque',model:'Modèle',version:kind,vin:`LCA${id}`.padEnd(17,'7'),year:2025,status:'DISPONIBLE',registrationNumber:'',stockNumber:`${kind}-${id}`,vehicleOrderId:null,features:[],photos:[],agencyId:'1',agencyName:'Agence',currencyCode:'XAF',mileage:123,firstRegistrationDate:null,realPower:0,fiscalPower:0,co2Emissions:0},technicalMissing:{realPower:true,fiscalPower:true,co2Emissions:true},images:[],features:[],technicalProfile:null,effectiveTechnical:{values:{}},statusHistory:[],movements:[],priceHistory:[],documents:[],reservations:[],sales:[],deliveries:[],repairOrders:[],internalWorkshopActive:false});
  render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,{initialEntries:[`/vehicles/${id}`]},React.createElement(Routes,null,React.createElement(Route,{path:'/vehicles/:id',element:React.createElement(VehicleDetailPage)})))));
  fireEvent.click(await screen.findByRole('button',{name:"Envoyer à l'atelier"}));
  assert.equal(useUiStore.getState().activeQuickActionModal,'or');assert.equal(useUiStore.getState().quickActionContext?.vehicleId,id);
  cleanup();client.clear();useUiStore.getState().setActiveQuickActionModal(null);
 }
});

after(()=>{dom.window.close();localStorage.removeItem('lca-access-token')});
