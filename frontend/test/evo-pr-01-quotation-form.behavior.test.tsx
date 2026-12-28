import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/parts'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
dom.window.requestAnimationFrame=callback=>setTimeout(callback,0);
after(()=>dom.window.close());

test('EVO-PR-01 T01–T03, T08, T13–T20 : destinataire, sélection et calculs du brouillon',async()=>{
 const {render,screen,fireEvent,waitFor,cleanup,act}=await import('@testing-library/react');
 const {useAuthStore}=await import('../src/stores/authStore');
 const {PartQuotationsPanel}=await import('../src/modules/parts/PartQuotationsPanel');
 useAuthStore.setState({currentUser:{id:'1',agencyId:'1',permissions:{'parts.quotation.view':'AGENCY','parts.quotation.create':'AGENCY'}}} as any);
 localStorage.setItem('lca-access-token','test');
 const originalFetch=globalThis.fetch;
 const requests:string[]=[];
 const parts=[{id:'1',reference:'PR-A',name:'Pièce A',sellingPriceHT:65000,availableStock:3},{id:'2',reference:'PR-B',name:'Pièce B',sellingPriceHT:85000,availableStock:0},{id:'3',reference:'PR-C',name:'Pièce C',sellingPriceHT:10000,availableStock:1}];
 globalThis.fetch=async (input,init)=>{
  const url=new URL(String(input),'http://localhost');
  requests.push((init?.method??'GET')+' '+url.pathname);
  const previewPayload=url.pathname.endsWith('/preview')?JSON.parse(String(init?.body)) as {items:Array<{quantity:number;unitPrice:number;discount?:number}>}:null;
  const gross=previewPayload?.items.reduce((sum,line)=>sum+line.quantity*line.unitPrice,0)??0;
  const discounts=previewPayload?.items.reduce((sum,line)=>sum+(line.discount??0),0)??0;
  const net=gross-discounts;
  const body=url.pathname.endsWith('/catalog-parts')?parts.filter(part=>!url.searchParams.get('search')||part.reference.includes(url.searchParams.get('search')!)):
   url.pathname.endsWith('/customers')?[{id:'9',first_name:'Client',last_name:'Connu'}]:
   url.pathname.endsWith('/pricing')?{vatRate:18,currencyCode:'XAF'}:
   url.pathname.endsWith('/preview')?{grossHt:gross,discountTotal:discounts,netHt:net,taxTotal:net*.18,total:net*1.18}:{items:[],total:0,page:1,pageSize:10,totalPages:1};
  return new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});
 };
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 try{
  render(<QueryClientProvider client={client}><PartQuotationsPanel agencyId="1"/></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button',{name:'Nouveau devis'}));
  assert.equal((screen.getByRole('radio',{name:'Client'}) as HTMLInputElement).checked,true);
  fireEvent.click(screen.getByRole('radio',{name:'Tiers'}));
  assert.ok(screen.getByRole('textbox',{name:'Nom'}));
  assert.ok(screen.getByRole('textbox',{name:'Prénom (facultatif)'}));
  await waitFor(()=>assert.ok(screen.getByRole('checkbox',{name:/PR-A/})));
  fireEvent.click(screen.getByRole('checkbox',{name:/PR-A/}));
  fireEvent.change(screen.getByRole('textbox',{name:'Rechercher une pièce'}),{target:{value:'PR-B'}});
  await waitFor(()=>assert.ok(screen.getByRole('checkbox',{name:/PR-B/})));
  fireEvent.click(screen.getByRole('checkbox',{name:/PR-B/}));
  assert.match(screen.getByText(/Pièces sélectionnées : 2/).textContent??'',/2/);
  fireEvent.click(screen.getByRole('button',{name:'Ajouter sans réserver'}));
  assert.equal(requests.filter(path=>path==='POST /api/part-quotations').length,0);
  assert.ok(screen.getByRole('cell',{name:'PR-A'}));
  assert.ok(screen.getByRole('cell',{name:'PR-B'}));
  assert.equal((screen.getByRole('checkbox',{name:/PR-B/}) as HTMLInputElement).disabled,true);
  const quotedPrice=screen.getByRole('spinbutton',{name:'Prix unitaire HT PR-A'}) as HTMLInputElement;
  assert.equal(quotedPrice.value,'65000');
  assert.equal(quotedPrice.disabled,true);
  await waitFor(()=>assert.ok(screen.getByText(/177.?000/)));
  fireEvent.change(screen.getByRole('spinbutton',{name:'Quantité PR-A'}),{target:{value:'3'}});
  await waitFor(()=>assert.ok(screen.getByText(/330.?400/)));
  const lineDiscount=screen.getByRole('group',{name:'Remise PR-A'}).querySelector('input[type="number"]');assert.ok(lineDiscount);
  fireEvent.change(lineDiscount,{target:{value:'10000'}});
  await waitFor(()=>assert.ok(screen.getByText(/318.?600/)));
  fireEvent.click(screen.getByRole('radio',{name:'Client'}));
  assert.ok(screen.getByRole('combobox',{name:'Client'}));
  assert.equal((screen.getByRole('spinbutton',{name:'Quantité PR-A'}) as HTMLInputElement).value,'3');
  assert.equal(screen.getAllByRole('row').filter(row=>row.textContent?.includes('PR-A')).length,1);
  fireEvent.click(screen.getAllByRole('button',{name:'Retirer'})[1]!);
  await waitFor(()=>assert.ok(screen.getByText(/218.?300/)));
  assert.equal(screen.queryByRole('cell',{name:'PR-B'}),null);
  fireEvent.change(screen.getByRole('textbox',{name:'Rechercher une pièce'}),{target:{value:'PR-C'}});
  await waitFor(()=>assert.ok(screen.getByRole('checkbox',{name:/PR-C/})));
  fireEvent.click(screen.getByRole('checkbox',{name:/PR-C/}));fireEvent.click(screen.getByRole('button',{name:'Ajouter sans réserver'}));
  assert.ok(screen.getByRole('cell',{name:'PR-A'}));assert.ok(screen.getByRole('cell',{name:'PR-C'}));
  await waitFor(()=>assert.ok(screen.getByText(/230.?100/)));
  act(()=>useAuthStore.setState({currentUser:{id:'1',agencyId:'1',permissions:{'parts.quotation.view':'AGENCY','parts.quotation.create':'AGENCY','parts.quotation.price_override':'AGENCY'}}} as any));
  await waitFor(()=>assert.equal((screen.getByRole('spinbutton',{name:'Prix unitaire HT PR-A'}) as HTMLInputElement).disabled,false));
  fireEvent.change(screen.getByRole('spinbutton',{name:'Prix unitaire HT PR-A'}),{target:{value:'70000'}});
  await waitFor(()=>assert.ok(screen.getByText(/247.?800/)));
 }finally{cleanup();client.clear();globalThis.fetch=originalFetch;localStorage.removeItem('lca-access-token')}
});
