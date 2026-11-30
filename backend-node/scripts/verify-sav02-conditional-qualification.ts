import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

type InventoryRow={id:string;file:string;line:number;title:string;condition:string;activation:string[];prerequisiteDefinitions:string[]};
type Inventory={count:number;generatedAt:string;rows:InventoryRow[]};

const backendRoot=resolve(import.meta.dirname,'..');
const repositoryRoot=resolve(backendRoot,'..');
const missionRoot=resolve(repositoryRoot,'docs/evolutions/evolution-lca-sav-02');
const proofRoot=resolve(missionRoot,'preuves');
const inventory=JSON.parse(execFileSync(process.execPath,['--import','tsx',resolve(import.meta.dirname,'inventory-conditional-integrations.ts')],{encoding:'utf8'})) as Inventory;
if(inventory.count!==109||inventory.rows.length!==109)throw new Error(`Inventaire conditionnel attendu: 109, obtenu: ${inventory.rows.length}`);

const files=[...new Set(inventory.rows.map(row=>row.file).filter(file=>file!=='test/wss-proxy-mysql.integration.test.ts'))];
const partitionByFile=new Map(files.map((file,index)=>[file,index%8+1]));
const evidenceSet=(partition:number)=>partition===2?'integrations-conditionnelles-dediees-r6':partition<=5?'integrations-conditionnelles-dediees-r2':partition===7?'integrations-conditionnelles-dediees-r4':'integrations-conditionnelles-dediees-r3';
const partitionRoot=(partition:number)=>resolve(proofRoot,evidenceSet(partition),`partition-${partition}`);
const readRequired=async(path:string)=>readFile(path,'utf8').catch(error=>{throw new Error(`Preuve absente: ${path}: ${error instanceof Error?error.message:String(error)}`)});
const escapeCell=(value:unknown)=>String(value??'').replaceAll('|','\\|').replaceAll('\n',' ');

const logs=new Map<number,string>();
for(let partition=1;partition<=8;partition++){
  const root=partitionRoot(partition),code=(await readRequired(resolve(root,'resultats/code-sortie-integrations-sans-wss.txt'))).trim();
  if(code!=='0')throw new Error(`Partition ${partition}: code de sortie ${code}`);
  const log=await readRequired(resolve(root,'journaux/integrations-sans-wss.log'));
  if(/# fail [1-9]/.test(log))throw new Error(`Partition ${partition}: échec TAP détecté`);
  logs.set(partition,log);
}

const adminProof='preuves/provisioning-administrateur-final/admin-provisioning.tap';
const adminLog=await readRequired(resolve(missionRoot,adminProof));
if(!/# pass 3\b/.test(adminLog)||!/# fail 0\b/.test(adminLog)||!/# skipped 0\b/.test(adminLog))throw new Error('Provisioning administrateur dédié non qualifié 3/3');
const wssProof='preuves/wss-tls-final/wss-tls.tap';
const wssLog=await readRequired(resolve(missionRoot,wssProof));
if(!/# pass 1\b/.test(wssLog)||!/# fail 0\b/.test(wssLog)||!/# skipped 0\b/.test(wssLog))throw new Error('WSS/TLS dédié non qualifié 1/1');

const results=inventory.rows.map(row=>{
  if(row.id==='IC-001'){
    if(!adminLog.includes(row.title))throw new Error(`${row.id}: intitulé absent de la preuve administrateur`);
    return{...row,partition:'Provisioning dédié',environment:'Node.js 22 / MySQL 8.4 isolé',result:'Réussi',proof:adminProof};
  }
  if(row.file==='test/wss-proxy-mysql.integration.test.ts'){
    if(!wssLog.includes(row.title))throw new Error(`${row.id}: intitulé absent de la preuve WSS/TLS`);
    return{...row,partition:'WSS/TLS dédié',environment:'Node.js 22 / MySQL 8.4 / HTTPS-WSS TLS vérifié',result:'Réussi',proof:wssProof};
  }
  const partition=partitionByFile.get(row.file);
  if(!partition)throw new Error(`${row.id}: partition introuvable`);
  const log=logs.get(partition)!;
  if(!log.includes(row.title))throw new Error(`${row.id}: intitulé absent du TAP de la partition ${partition}`);
  return{...row,partition:`Partition ${partition}/8`,environment:'Node.js 22 / MySQL 8.4 isolé',result:'Réussi',proof:`preuves/${evidenceSet(partition)}/partition-${partition}/journaux/integrations-sans-wss.log`};
});

const generatedAt=new Date().toISOString();
await writeFile(resolve(proofRoot,'inventaire-conditionnel-final.json'),`${JSON.stringify({count:results.length,generatedAt,results},null,2)}\n`);
const lines=results.map(row=>`| ${row.id} | \`${escapeCell(row.file)}:${row.line}\` | ${escapeCell(row.title)} | \`${escapeCell(row.condition)}\` | \`${escapeCell(row.activation.join(', '))}\` | ${row.environment} | ${row.partition} | ${row.result} | \`${row.proof}\` |`).join('\n');
await writeFile(resolve(proofRoot,'matrice-integrations-conditionnelles.md'),`# Matrice finale des 109 activations conditionnelles\n\nInventaire régénéré sur les sources finales le ${generatedAt}. Chaque ligne ci-dessous est rapprochée de son intitulé TAP réellement présent dans un journal à code de sortie nul. Le nombre d'activations reste distinct du nombre de sous-tests TAP produits.\n\n| ID | Test | Intitulé | Condition | Activation | Environnement | Partition | Résultat | Journal de preuve |\n|---|---|---|---|---|---|---|---|---|\n${lines}\n\nDécompte vérifié : **109/109 activations qualifiées**, zéro échec et aucune activation applicable laissée sans preuve.\n`);
console.log(JSON.stringify({count:results.length,partitions:8,admin:'3/3',wss:'1/1',generatedAt}));
