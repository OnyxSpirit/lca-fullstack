import assert from 'node:assert/strict';
import {after,afterEach,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/service/diagnostics/51',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:dom.window.localStorage,configurable:true});
localStorage.setItem('lca-access-token','diagnostic-test-token');
const original={id:'51',diagnostic_number:'DIA-51',customer_name:'Client Atelier',vehicle_label:'Véhicule test',status:'IN_PROGRESS',active_step:'D03',complaint:'Bruit déclaré',reception_observations:'Rayure observée',pricing_mode:'PAID',diagnostic_fee_ht:50000,diagnostic_fee_total:59450,technicians:[{id:'3',name:'Technicien Atelier'}],workflow_version:2,controls_performed:'',anomalies_found:'',diagnostic_results:'',diagnosis_summary:'',recommendations:'',cause_status:'UNDETERMINED',structuredRecommendations:[],items:[]};
let diagnostic={...original},saved:Record<string,unknown>|null=null;
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const path=String(input),method=init?.method??'GET';
  if(path.endsWith('/service-diagnostics/51')&&method==='PATCH'){
    saved=JSON.parse(String(init?.body));diagnostic={...diagnostic,controls_performed:String(saved.controlsPerformed),diagnostic_results:String(saved.diagnosticResults),diagnosis_summary:String(saved.diagnosisSummary),workflow_version:diagnostic.workflow_version+1};return json({id:'51',status:'IN_PROGRESS',activeStep:'D03'});
  }
  if(path.endsWith('/service-diagnostics/51'))return json(diagnostic);
  if(path.endsWith('/service-diagnostics/51/technician-employees'))return json([]);
  if(path.endsWith('/service-diagnostics/51/labor-rates'))return json({rates:[]});
  if(path.includes('/quotation-parts'))return json([]);
  return json({});
}) as typeof fetch;

async function renderDiagnostic(){
  const testing=await import('@testing-library/react');
  const {useAuthStore}=await import('../src/stores/authStore.js');
  const {DiagnosticsPanel}=await import('../src/modules/service/DiagnosticsPanel.js');
  useAuthStore.setState({currentUser:{id:'10',name:'Conseiller Atelier',email:'conseiller@test.local',role:'SAV',roles:['SAV'],primaryRole:'SAV',roleCode:'SAV',roleTitle:'SAV',avatar:'',agencyId:'1',agencyName:'Agence',department:'',phone:'',status:'active',permissions:{'service.diagnostic.view':'AGENCY','service.diagnostic.prepare':'AGENCY'}},currentAgency:{id:'1',name:'Agence',code:'AG1',city:'',address:'',phone:'',email:'',isMain:true,isActive:true},isAuthenticated:true});
  const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0},mutations:{retry:false}}});
  testing.render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,null,React.createElement(DiagnosticsPanel,{selectedId:'51'}))));
  return{...testing,client};
}

test('page dédiée : les résumés D01/D02 restent visibles et le brouillon D03 est sauvegardé sans transition',async()=>{
  diagnostic={...original};saved=null;
  const{screen,fireEvent,waitFor,cleanup,client}=await renderDiagnostic();
  assert.ok(await screen.findByText(/D01 — Réception du véhicule/));
  assert.ok(screen.getByText(/Bruit déclaré/));
  assert.ok(screen.getByText(/Rayure observée/));
  assert.ok(screen.getByText(/Technicien Atelier/));
  const controls=screen.getByLabelText('Contrôles effectués *');
  assert.equal((screen.getByRole('button',{name:'Enregistrer le brouillon'}) as HTMLButtonElement).disabled,true);
  assert.equal(screen.queryByText('Préconisations structurées'),null);
  fireEvent.change(controls,{target:{value:'Lecture défauts'}});
  fireEvent.change(screen.getByLabelText('Constats techniques *'),{target:{value:'Défaut confirmé'}});
  fireEvent.change(screen.getByLabelText('Conclusion du diagnostic *'),{target:{value:'Réparation nécessaire'}});
  await client.invalidateQueries({queryKey:['service-diagnostic','51']});
  assert.equal((controls as HTMLTextAreaElement).value,'Lecture défauts','un rafraîchissement ne doit pas écraser la saisie locale');
  assert.equal((screen.getByRole('button',{name:'Enregistrer le brouillon'}) as HTMLButtonElement).disabled,false);
  fireEvent.click(screen.getByRole('button',{name:'Enregistrer le brouillon'}));
  await waitFor(()=>assert.equal(saved?.workflowVersion,2));
  assert.ok(await screen.findByText('Préconisations structurées'));
  assert.equal(screen.queryByLabelText('Quantité estimée'),null);
  fireEvent.change(screen.getByLabelText('Nature'),{target:{value:'LABOR'}});
  assert.ok(screen.getByLabelText('Estimation horaire (h)'));
  fireEvent.change(screen.getByLabelText('Nature'),{target:{value:'PART'}});
  assert.equal((screen.getByLabelText('Quantité estimée') as HTMLInputElement).step,'1');
  assert.equal(saved?.controlsPerformed,'Lecture défauts');
  assert.equal(diagnostic.active_step,'D03');
  cleanup();client.clear();
});

test('bilan : les préconisations structurées sont visibles même sans texte libre',async()=>{
  diagnostic={...original,active_step:'D04',diagnosis_summary:'Réparation nécessaire',structuredRecommendations:[{id:'7',kind:'PART',description:'Remplacer la courroie',quantity:1}]};
  const{screen,cleanup,client}=await renderDiagnostic();
  assert.ok(await screen.findByText('Préconisations : 1 préconisation(s) structurée(s)'));
  assert.ok(screen.getByText('Pièce : Remplacer la courroie · 1'));
  cleanup();client.clear();
});

afterEach(async()=>{const{useUiStore}=await import('../src/stores/uiStore.js');useUiStore.setState({toasts:[]})});
after(()=>dom.window.close());
