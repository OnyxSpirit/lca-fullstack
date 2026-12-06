import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import React from 'react';
import {JSDOM} from 'jsdom';

const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost/treasury',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,HTMLElement:dom.window.HTMLElement,HTMLInputElement:dom.window.HTMLInputElement,Event:dom.window.Event,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});after(()=>dom.window.close());

test('RB-07 aperçu : pagination 10/20/50/100, corrections conservées et validation sans sauvegarde préalable obligatoire',async()=>{
 const{render,fireEvent,screen,waitFor,cleanup}=await import('@testing-library/react'),{BankStatementPreview}=await import('../src/modules/treasury/BankStatementPreview.js');
 const lines=Array.from({length:12},(_,index)=>({id:String(index+1),operationDate:'2026-10-01',reference:`REF${index+1}`,description:`Opération ${index+1}`,signedAmount:'10.00',balanceAfter:null}));let saved:any=null,validated=0,cancelled=0;
 const initial={id:'1',account:{name:'Banque fictive',currencyCode:'XAF'},period:{from:'2026-10-01',to:'2026-10-31'},openingBalance:null,closingBalance:null,totalCredits:120,totalDebits:0,lineCount:12,lines,sourceFormat:'PDF_OCR'};
 render(React.createElement(BankStatementPreview,{initial,onSave:async body=>{saved=body;return{lineCount:12,totalCredits:120,totalDebits:0}},onValidate:async()=>{validated++},onCancel:async()=>{cancelled++},saving:false,validating:false,canValidate:true}));
 assert.match(screen.getByText(/PDF numérisé/).textContent??'',/PDF numérisé/);
 assert.match(screen.getByText(/1–10 sur 12/).textContent??'',/1–10 sur 12/);
 fireEvent.change(screen.getByLabelText('Libellé ligne 1'),{target:{value:'Libellé corrigé'}});
 assert.equal((screen.getByRole('button',{name:'Valider définitivement l’import'}) as HTMLButtonElement).disabled,false);
 fireEvent.click(screen.getByRole('button',{name:'Page suivante'}));assert.ok(screen.getByLabelText('Libellé ligne 11'));
 fireEvent.click(screen.getByRole('button',{name:'Page précédente'}));assert.equal((screen.getByLabelText('Libellé ligne 1') as HTMLInputElement).value,'Libellé corrigé');
 const size=screen.getByLabelText('Taille de page') as HTMLSelectElement;assert.deepEqual([...size.options].map(option=>Number(option.value)),[10,20,50,100]);
 for(const value of ['20','50','100']){fireEvent.change(size,{target:{value}});assert.ok(screen.getByLabelText('Libellé ligne 12'))}
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer les corrections'}));await waitFor(()=>assert.equal(saved.lines[0].description,'Libellé corrigé'));
 await waitFor(()=>assert.equal((screen.getByRole('button',{name:'Valider définitivement l’import'}) as HTMLButtonElement).disabled,false));
 fireEvent.click(screen.getByRole('button',{name:'Valider définitivement l’import'}));await waitFor(()=>assert.equal(validated,1));assert.equal(cancelled,0);cleanup();
});

test('OCR partiel : une ligne incertaine exige une correction ou une exclusion explicite',async()=>{
 const{render,fireEvent,screen,waitFor,cleanup}=await import('@testing-library/react'),{BankStatementPreview}=await import('../src/modules/treasury/BankStatementPreview.js');
 let saved:any=null,validated=0;
 const initial={id:'2',account:{name:'Banque fictive',currencyCode:'XAF'},period:{from:'2026-10-01',to:'2026-10-31'},openingBalance:null,closingBalance:null,totalCredits:100,totalDebits:0,lineCount:1,lines:[{id:'1',operationDate:'2026-10-01',description:'Versement',signedAmount:'100.00'}],ocrCandidates:[{raw:'02/10/2026 REF7 Débit illisible',date:'02/10/2026',reason:'Montant absent'}],extractionMetadata:{pageCount:2,candidateCount:2,recognizedCount:1,uninterpretedCount:1},sourceFormat:'PDF_OCR'};
 render(React.createElement(BankStatementPreview,{initial,onSave:async body=>{saved=body;return{lineCount:1}},onValidate:async()=>{validated++},onCancel:async()=>{},saving:false,validating:false,canValidate:true}));
 assert.equal((screen.getByRole('button',{name:'Valider définitivement l’import'}) as HTMLButtonElement).disabled,true);
 assert.match(screen.getByText(/Débit illisible/).textContent??'',/REF7/);
 fireEvent.click(screen.getByRole('button',{name:'Exclure'}));
 fireEvent.click(screen.getByRole('button',{name:'Enregistrer les corrections'}));
 await waitFor(()=>assert.equal(saved.reviewDecisions[0].action,'EXCLUDED'));
 await waitFor(()=>assert.equal((screen.getByRole('button',{name:'Valider définitivement l’import'}) as HTMLButtonElement).disabled,false));
 fireEvent.click(screen.getByRole('button',{name:'Valider définitivement l’import'}));await waitFor(()=>assert.equal(validated,1));cleanup();
});

test('correction de correspondance dans la prévisualisation avant validation',async()=>{
 const{render,fireEvent,screen,waitFor,cleanup}=await import('@testing-library/react'),{BankStatementPreview}=await import('../src/modules/treasury/BankStatementPreview.js');
 let remapped:Record<string,string>|null=null;
 const initial={id:'mapping',account:{name:'Banque fictive',currencyCode:'XAF'},period:{from:'2026-10-01',to:'2026-10-31'},totalCredits:10,totalDebits:0,lineCount:1,lines:[{operationDate:'2026-10-01',description:'Versement',signedAmount:'10.00'}],mapping:{operationDate:'Date',description:'Narration',signedAmount:'Amount'},sourceHeaders:['Date','Narration','Amount','Running Balance'],sourceFormat:'CSV'};
 render(React.createElement(BankStatementPreview,{initial,onSave:async()=>({lineCount:1}),onValidate:async()=>{},onCancel:async()=>{},onRemap:async mapping=>{remapped=mapping},saving:false,validating:false,canValidate:true}));
 fireEvent.change(screen.getByLabelText('Correspondance Running Balance'),{target:{value:'balanceAfter'}});
 assert.equal((screen.getByRole('button',{name:'Valider définitivement l’import'}) as HTMLButtonElement).disabled,true);
 fireEvent.click(screen.getByRole('button',{name:'Appliquer les correspondances'}));
 await waitFor(()=>assert.equal(remapped?.balanceAfter,'Running Balance'));
 cleanup();
});
