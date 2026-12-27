import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/treasury/accounting'});
dom.window.requestAnimationFrame=(callback)=>setTimeout(()=>callback(Date.now()),0) as unknown as number;
dom.window.cancelAnimationFrame=(id)=>clearTimeout(id);
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
after(()=>dom.window.close());

test('note 27B : le formulaire transmet la facturation externe séparément des salaires',{concurrency:false},async()=>{
 const {render,screen,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const {AccountingStatementsPanel}=await import('../src/modules/treasury/AccountingAdvancedPanels');
 const {useAuthStore}=await import('../src/stores/authStore');
 const previousFetch=globalThis.fetch;
 let submitted:any=null;
 globalThis.fetch=async(input,init)=>{
  const path=String(input);
  const value=path.includes('/accounting/fiscal-years')?[{id:'FY1',code:'FY1',startDate:'2026-01-01',endDate:'2026-12-31'}]:path.endsWith('/accounting/advanced/statements/templates')?[{id:'1',code:'N27B',name:'Notes fictives',statement_type:'NOTES',validation_status:'VALIDATED',mappingCount:1}]:path.endsWith('/accounting/advanced/statements/templates/1/mappings')?[{code:'27B',label:'Personnel extérieur',sourceKind:'MANUAL',isRequired:1}]:path.includes('/accounting/advanced/exchange/profiles')?[]:path.endsWith('/accounting/advanced/statements/templates/1/prepare')?(submitted=JSON.parse(String(init?.body)),{runId:'R1',templateCode:'N27B',statementType:'NOTES',fiscalYearId:'FY1',lines:[{code:'27B',noteStatus:'PROVIDED',disclosure:'Personnel extérieur fictif',sourceReference:'PIECE-27B',externalPersonnelInvoiceAmount:2500}]}):[];
  return new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});
 };
 useAuthStore.setState({currentUser:{id:'1',agencyId:'1',permissions:{'accounting.statement.view':'AGENCY'}} as any});
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 try{
  render(<QueryClientProvider client={client}><AccountingStatementsPanel/></QueryClientProvider>);
  await waitFor(()=>assert.ok(screen.getAllByRole('option',{name:'FY1'}).length));
  fireEvent.change(screen.getByLabelText('Exercice'),{target:{value:'FY1'}});
  fireEvent.click(screen.getByRole('button',{name:'Générer l’état préparatoire'}));
  const amount=await screen.findByLabelText('Facturation à l’entité du personnel extérieur');
  fireEvent.change(await screen.findByLabelText('Commentaire Personnel extérieur'),{target:{value:'Personnel extérieur fictif'}});
  fireEvent.change(screen.getByLabelText('Référence source Personnel extérieur'),{target:{value:'PIECE-27B'}});
  fireEvent.change(amount,{target:{value:'2500'}});
  fireEvent.click(screen.getByRole('button',{name:'Générer les notes préparatoires'}));
  await waitFor(()=>assert.ok(submitted));
  assert.equal(submitted.noteDisclosures[0].externalPersonnelInvoiceAmount,2500);
  assert.equal(submitted.noteDisclosures[0].tableRows,undefined);
  await waitFor(()=>assert.equal(screen.queryByLabelText('Facturation à l’entité du personnel extérieur'),null));
  fireEvent.click(screen.getByRole('button',{name:'Générer l’état préparatoire'}));
  assert.equal((await screen.findByLabelText('Facturation à l’entité du personnel extérieur') as HTMLInputElement).value,'2500');
  cleanup();
 }finally{globalThis.fetch=previousFetch;client.clear()}
});
