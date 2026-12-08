import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';

const dom=new JSDOM('<!doctype html><html lang="fr"><body></body></html>',{url:'http://localhost/treasury/accounting'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
after(()=>dom.window.close());

test('formulaire d’exercice : erreur conserve la saisie, succès réinitialise et notifie',{concurrency:false},async()=>{
 const {render,screen,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const {Fiscal}=await import('../src/modules/treasury/AccountingPage');
 const {useAuthStore}=await import('../src/stores/authStore');
 const {useUiStore}=await import('../src/stores/uiStore');
 const oldFetch=globalThis.fetch;let posts=0;
 globalThis.fetch=async(input,init)=>{
  if(String(input).includes('/accounting/fiscal-years')&&init?.method==='POST'){
   posts++;
   return posts===1?new Response(JSON.stringify({message:'Exercice en conflit'}),{status:409,headers:{'Content-Type':'application/json'}}):new Response(JSON.stringify({id:'1'}),{status:201,headers:{'Content-Type':'application/json'}});
  }
  return new Response('[]',{status:200,headers:{'Content-Type':'application/json'}});
 };
 useAuthStore.setState({currentUser:{id:'1',agencyId:'1',permissions:{'accounting.fiscal.manage':'AGENCY'}} as any});
 useUiStore.setState({toasts:[]});
 const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
 try{
  render(<QueryClientProvider client={client}><Fiscal/></QueryClientProvider>);
  const code=screen.getByLabelText('Code de l’exercice') as HTMLInputElement;
  const name=screen.getByLabelText('Intitulé de l’exercice') as HTMLInputElement;
  const start=screen.getByLabelText('Date de début') as HTMLInputElement;
  const end=screen.getByLabelText('Date de fin') as HTMLInputElement;
  fireEvent.change(code,{target:{value:'EX2027'}});fireEvent.change(name,{target:{value:'Exercice 2027'}});
  fireEvent.change(start,{target:{value:'2027-01-01'}});fireEvent.change(end,{target:{value:'2027-12-31'}});
  fireEvent.submit(code.closest('form')!);
  await waitFor(()=>assert.equal(posts,1));
  await waitFor(()=>assert.equal(useUiStore.getState().toasts.at(-1)?.description,'Exercice en conflit'));
  assert.equal(code.value,'EX2027');assert.equal(name.value,'Exercice 2027');assert.equal(start.value,'2027-01-01');assert.equal(end.value,'2027-12-31');
  fireEvent.submit(code.closest('form')!);
  await waitFor(()=>assert.equal(useUiStore.getState().toasts.at(-1)?.title,'Exercice comptable créé'));
  assert.equal(posts,2);assert.equal(code.value,'');assert.equal(name.value,'');assert.equal(start.value,'');assert.equal(end.value,'');
  cleanup();
 }finally{globalThis.fetch=oldFetch;client.clear()}
});
