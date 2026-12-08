import test from 'node:test';
import assert from 'node:assert/strict';
import {planLinearDepreciation} from '../src/modules/accounting/accounting-depreciation.service.js';

const input={inServiceDate:'2026-12-01',acquisitionValue:'600000.00',depreciableBase:'600000.00',residualValue:'0.00',usefulLifeMonths:36,frequency:'MONTHLY' as const,startConvention:'CURRENT_FULL_PERIOD' as const};
test('échéancier linéaire explicite : 36 échéances, arrondis exacts et VNC',()=>{
 const rows=planLinearDepreciation(input);
 assert.equal(rows.length,36);assert.equal(rows[0]?.dueDate,'2026-12-31');
 assert.equal(rows[0]?.plannedCumulative,'16666.67');assert.equal(rows[1]?.plannedCumulative,'33333.33');assert.equal(rows[2]?.plannedCumulative,'50000.00');
 assert.equal(rows[5]?.plannedCumulative,'100000.00');assert.equal(rows[11]?.plannedCumulative,'200000.00');assert.equal(rows[23]?.plannedCumulative,'400000.00');assert.equal(rows[35]?.plannedCumulative,'600000.00');assert.equal(rows[35]?.plannedNetBookValue,'0.00');
 assert.equal(rows.reduce((sum,row)=>sum+Math.round(Number(row.plannedAmount)*100),0),60000000);
 assert.deepEqual(rows.map(row=>row.dueDate).slice(0,3),['2026-12-31','2027-01-31','2027-02-28']);
});
test('la convention suivante et les périodicités ne sont pas implicites',()=>{
 const quarterly=planLinearDepreciation({...input,frequency:'QUARTERLY',startConvention:'NEXT_FULL_PERIOD'});
 assert.equal(quarterly.length,12);assert.equal(quarterly[0]?.periodStart,'2027-01-01');assert.equal(quarterly[0]?.dueDate,'2027-03-31');
 const yearly=planLinearDepreciation({...input,frequency:'YEARLY',depreciableBase:'500000.00',residualValue:'100000.00'});
 assert.equal(yearly.length,3);assert.equal(yearly.at(-1)?.plannedNetBookValue,'100000.00');
 assert.throws(()=>planLinearDepreciation({...input,frequency:'QUARTERLY',usefulLifeMonths:35}),/incompatible/);
 assert.throws(()=>planLinearDepreciation({...input,inServiceDate:'2026-02-30'}),/invalide/);
 assert.throws(()=>planLinearDepreciation({...input,depreciableBase:'600001.00'}),/incohérente/);
});
