import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const page=readFileSync(new URL('../src/modules/treasury/AccountingPage.tsx',import.meta.url),'utf8');
const displayed=page.split('    tabs = [')[1]?.split('    ].filter((x) => available.includes(x.id))')[0]??'';
const ids=[...displayed.matchAll(/id: "([^"]+)"/g)].map(match=>match[1]);
test('CPT-NAV-01 : douze onglets dans l’ordre demandé, sans doublon',()=>{assert.deepEqual(ids,['plan','fiscal','journals','mappings','schemes','integrations','entries','analysis','complements','controls','statements','stock-acquisitions']);assert.equal(new Set(ids).size,12)});
test('CPT-NAV-02 : accent LCA local à la comptabilité',()=>{assert.match(page,/<Tabs tabs=\{tabs\} activeTab=\{activeTab\} onChange=\{setTab\} accent="lca"\s*\/>/)});
test('CPT-NAV-03 : permissions, sélection initiale et contenus conservent leurs associations',()=>{const permissions=['chart','fiscal','journal','mapping','scheme','integration','entry','ledger','control','statement'];for(const permission of permissions)assert.match(page,new RegExp(`can\\("accounting\\.${permission}\\.view"\\)`));assert.match(page,/can\("hr\.stock\.acquisition\.view"\)/);assert.match(page,/useState\(available\[0\] \?\? "plan"\)/);assert.match(page,/const activeTab = available\.includes\(tab\) \? tab : available\[0\] \?\? "plan"/);for(const id of ids.filter(value=>value!=="stock-acquisitions"))assert.match(page,new RegExp(`activeTab === "${id}"`));assert.match(page,/<InternalStockValuation accountingOnly onPrepareEntry=/);assert.match(page,/\.filter\(\(x\) => available\.includes\(x\.id\)\)/)});
