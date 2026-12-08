import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {selectCurrentFiscalYear} from '../src/modules/treasury/accountingFiscalSelection';

test('exercice courant : bornes inclusives et absence de correspondance',()=>{
 const years=[{id:'2025',startDate:'2025-01-01',endDate:'2025-12-31'},{id:'2026',startDate:'2026-01-01',endDate:'2026-12-31'}];
 assert.equal(selectCurrentFiscalYear(years,'2026-01-01')?.id,'2026');
 assert.equal(selectCurrentFiscalYear(years,'2026-12-31')?.id,'2026');
 assert.equal(selectCurrentFiscalYear(years,'2027-01-01'),undefined);
});

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/treasury/accounting'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
after(()=>dom.window.close());

test('tableau des périodes : exercice courant, filtre d’état et pagination 10/20',{concurrency:false},async()=>{
 const {render,screen,within,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const {AccountingControlsPanel}=await import('../src/modules/treasury/AccountingAdvancedPanels');
 const {useAuthStore}=await import('../src/stores/authStore');
 const previousFetch=globalThis.fetch;
 const years=[{id:'2025',code:'FY2025',startDate:'2025-01-01',endDate:'2025-12-31',periodId:'P2025',periodName:'Décembre 2025',periodStart:'2025-12-01',periodEnd:'2025-12-31',periodStatus:'CLOSED'},...Array.from({length:12},(_,index)=>({id:'2026',code:'FY2026',startDate:'2026-01-01',endDate:'2026-12-31',periodId:`P${index+1}`,periodName:`Mois ${index+1}`,periodStart:`2026-${String(index+1).padStart(2,'0')}-01`,periodEnd:`2026-${String(index+1).padStart(2,'0')}-28`,periodStatus:index<2?'CLOSED':'OPEN'}))];
 globalThis.fetch=async(input)=>{const path=String(input);const value=path.includes('/accounting/fiscal-years')?years:[];return new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}})};
 useAuthStore.setState({currentUser:{id:'1',agencyId:'1',permissions:{'accounting.closure.manage':'AGENCY','accounting.control.view':'AGENCY'}} as any});
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 try{
  render(<QueryClientProvider client={client}><AccountingControlsPanel/></QueryClientProvider>);
  fireEvent.click(screen.getByRole('tab',{name:'Clôtures de périodes'}));
  const panel=screen.getByRole('tabpanel',{name:'Clôtures de périodes'}),ui=within(panel);
  await waitFor(()=>assert.equal((ui.getByLabelText('Exercice') as HTMLSelectElement).value,'2026'));
  assert.equal(ui.getAllByRole('row').length,11);
  assert.equal(ui.queryByText('Décembre 2025'),null);
  fireEvent.click(ui.getByRole('button',{name:'Page suivante'}));
  assert.equal(ui.getAllByRole('row').length,3);
  fireEvent.change(ui.getByLabelText('État'),{target:{value:'CLOSED'}});
  assert.equal(ui.getAllByRole('row').length,3);
  assert.ok(ui.getByText('Mois 1'));
  fireEvent.change(ui.getByLabelText('Exercice'),{target:{value:'2025'}});
  assert.equal(ui.getAllByRole('row').length,2);
  assert.ok(ui.getByText('Décembre 2025'));
  fireEvent.change(ui.getByLabelText('Exercice'),{target:{value:'2026'}});
  fireEvent.change(ui.getByLabelText('État'),{target:{value:''}});
  fireEvent.change(ui.getByRole('combobox',{name:'Taille de page'}),{target:{value:'20'}});
  assert.equal(ui.getAllByRole('row').length,13);
  cleanup();
 }finally{globalThis.fetch=previousFetch;client.clear()}
});
