import assert from'node:assert/strict';
import{readFileSync}from'node:fs';
import{runInNewContext}from'node:vm';
import test from'node:test';
import ts from'typescript';

const source=readFileSync(new URL('../src/services/businessPdf.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;

test('STAB-LCA-05 : le PDF individuel ouvre l’onglet dès le clic et charge le fichier après l’API',async()=>{
 let resolveDownload!:(blob:object)=>void,opened=0,replaced='';
 const download=new Promise<object>(resolve=>{resolveDownload=resolve});
 const module={exports:{} as Record<string,(...args:any[])=>Promise<void>>};
 const preview={opener:{} as unknown,location:{replace:(url:string)=>{replaced=url}},addEventListener:()=>{},close:()=>{}};
 runInNewContext(compiled,{module,exports:module.exports,require:()=>({apiDownload:()=>download}),window:{open:()=>{opened++;return preview}},URL:{createObjectURL:()=> 'blob:document',revokeObjectURL:()=>{}},document:{createElement:()=>({})},setTimeout:()=>0});
 const operation=module.exports.openOfficialPdf!('/parts/movements/7/pdf','mouvement-pieces-7.pdf');
 assert.equal(opened,1,'l’onglet doit être ouvert avant la réponse réseau');assert.equal(replaced,'');
 resolveDownload({});await operation;assert.equal(replaced,'blob:document');assert.equal(preview.opener,null);
});

test('STAB-LCA-05 : le navigateur bloquant la fenêtre reçoit un téléchargement PDF',async()=>{
 let clicked=false,fileName='';const module={exports:{} as Record<string,(...args:any[])=>Promise<void>>};
 runInNewContext(compiled,{module,exports:module.exports,require:()=>({apiDownload:async()=>({})}),window:{open:()=>null},URL:{createObjectURL:()=> 'blob:document',revokeObjectURL:()=>{}},document:{createElement:()=>({set href(_:string){},set download(value:string){fileName=value},click:()=>{clicked=true}})},setTimeout:()=>0});
 await module.exports.openOfficialPdf!('/parts/movements/7/pdf','mouvement-pieces-7.pdf');assert.equal(clicked,true);assert.equal(fileName,'mouvement-pieces-7.pdf');
});
