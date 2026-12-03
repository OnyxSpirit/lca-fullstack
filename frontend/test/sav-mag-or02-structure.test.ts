import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const source=readFileSync(new URL('../src/modules/service/RepairOrderDetailPage.tsx',import.meta.url),'utf8');

test('OR02 séquentiel : une seule action globale après la remise et avant l’historique',()=>{
  const sequential=source.slice(source.indexOf('const SequentialRepairOrder='),source.indexOf('export const RepairOrderDetailPage'));
  assert.equal((sequential.match(/>Terminer les travaux<\/Button>/g)??[]).length,1);
  const discount=sequential.indexOf('<RepairCommercialDiscountForm');
  const complete=sequential.indexOf('>Terminer les travaux</Button>');
  const history=sequential.indexOf('<CardTitle>Historique du parcours</CardTitle>');
  assert.ok(discount>=0&&discount<complete&&complete<history);
});
