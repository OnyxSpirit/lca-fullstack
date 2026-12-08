import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React,{useState} from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/treasury/accounting'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
after(()=>dom.window.close());

test('le sélecteur cherche dans plus de 1 000 comptes, pagine et conserve une valeur historique hors page',async()=>{
  const {render,screen,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
  const {AccountingAccountSelect}=await import('../src/modules/treasury/AccountingAccountSelect');
  const all=Array.from({length:1050},(_,index)=>({id:String(index+1),number:String(400000+index),label:index===1049?'Compte cible éloigné':`Compte fictif ${index}`,accountClass:4,isPostable:index!==500,isActive:index!==501,isReference:false,parentId:'1'}));
  const oldFetch=globalThis.fetch;
  const requested:string[]=[];
  globalThis.fetch=async input=>{
    const url=new URL(String(input),'http://localhost');
    requested.push(url.pathname+url.search);
    const detail=url.pathname.match(/\/accounting\/accounts\/(\d+)$/);
    if(detail)return new Response(JSON.stringify(all.find(account=>account.id===detail[1])??null),{headers:{'Content-Type':'application/json'}});
    const search=(url.searchParams.get('search')??'').toLocaleLowerCase();
    const eligible=all.filter(account=>account.isActive&&(!url.searchParams.has('postable')||account.isPostable)&&(!url.searchParams.has('class')||String(account.accountClass)===url.searchParams.get('class'))&&(account.number.includes(search)||account.label.toLocaleLowerCase().includes(search)));
    const page=Number(url.searchParams.get('page')??1),size=Number(url.searchParams.get('pageSize')??10);
    return new Response(JSON.stringify({items:eligible.slice((page-1)*size,page*size),total:eligible.length}),{headers:{'Content-Type':'application/json'}});
  };
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  function Form(){const[value,setValue]=useState('');return <AccountingAccountSelect value={value} onChange={setValue} placeholder="Compte imputable" className="compte" postableOnly/>}
  try{
    render(<QueryClientProvider client={client}><Form/></QueryClientProvider>);
    const selector=screen.getByRole('combobox',{name:'Compte imputable'}) as HTMLSelectElement;
    await waitFor(()=>assert.equal(selector.options.length,101));
    assert.equal(screen.queryByRole('option',{name:/Compte cible éloigné/}),null);
    fireEvent.click(screen.getByRole('button',{name:'Suivants'}));
    await waitFor(()=>assert.ok(requested.some(path=>path.includes('page=2'))));
    fireEvent.change(screen.getByRole('textbox',{name:'Rechercher compte imputable'}),{target:{value:'Compte cible éloigné'}});
    await waitFor(()=>assert.equal(selector.options.length,2));
    fireEvent.change(selector,{target:{value:'1050'}});
    assert.equal(selector.value,'1050');
    fireEvent.change(screen.getByRole('textbox',{name:'Rechercher compte imputable'}),{target:{value:'400123'}});
    await waitFor(()=>assert.ok(screen.getByRole('option',{name:/400123/})));
    assert.equal(selector.value,'1050');
    assert.ok(screen.getByRole('option',{name:/Compte cible éloigné/}));
    fireEvent.change(screen.getByRole('textbox',{name:'Rechercher compte imputable'}),{target:{value:'400500'}});
    await waitFor(()=>assert.equal(selector.options.length,2));
    assert.equal(selector.value,'1050');
    assert.ok(requested.some(path=>path.includes('postable=true')));
  }finally{cleanup();client.clear();globalThis.fetch=oldFetch}
});
