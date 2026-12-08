import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/treasury/accounting'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
after(()=>dom.window.close());

test('désactivation et réactivation : notifications selon la réponse réelle',{concurrency:false},async()=>{
 const {renderHook,act,cleanup}=await import('@testing-library/react');
 const {useAccountingIntegrationActions}=await import('../src/api/accountingIntegrationHooks');
 const {useUiStore}=await import('../src/stores/uiStore');
 const oldFetch=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;return calls===3?new Response(JSON.stringify({message:'Conflit métier'}),{status:409,headers:{'Content-Type':'application/json'}}):new Response('{}',{status:200,headers:{'Content-Type':'application/json'}})};
 const client=new QueryClient({defaultOptions:{mutations:{retry:false},queries:{retry:false}}});
 try{
  useUiStore.setState({toasts:[]});
  const wrapper=({children}:{children:React.ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook=renderHook(()=>useAccountingIntegrationActions(),{wrapper});
  await act(async()=>{await hook.result.current.toggleScheme.mutateAsync({id:'1',active:false})});
  assert.equal(useUiStore.getState().toasts.at(-1)?.title,'Schéma comptable désactivé');
  await act(async()=>{await hook.result.current.toggleScheme.mutateAsync({id:'1',active:true})});
  assert.equal(useUiStore.getState().toasts.at(-1)?.title,'Schéma comptable réactivé');
  await act(async()=>{await assert.rejects(()=>hook.result.current.toggleScheme.mutateAsync({id:'1',active:false}),/Conflit métier/)});
  assert.equal(useUiStore.getState().toasts.at(-1)?.type,'error');
  assert.equal(useUiStore.getState().toasts.at(-1)?.description,'Conflit métier');
  assert.equal(calls,3);
  cleanup();
 }finally{globalThis.fetch=oldFetch;client.clear()}
});
