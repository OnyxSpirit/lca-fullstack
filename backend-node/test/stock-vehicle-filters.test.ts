import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import type {Request} from 'express';
import {vehicleScope} from '../src/modules/vehicles/vehicle.routes.js';

const source=readFileSync(new URL('../src/modules/vehicles/vehicle.routes.ts',import.meta.url),'utf8');
const sales=readFileSync(new URL('../src/modules/sales/sale.service.ts',import.meta.url),'utf8');
const request=(scope:'AGENCY'|'CONCESSION'|'GLOBAL',agencyId='10')=>({user:{sub:'1',agencyId,roles:['DYNAMIC_STOCK'],sid:'session-1'},query:{},rbac:{roleId:'1',roleCode:'DYNAMIC_STOCK',isSuperAdmin:false,permissions:new Map([['vehicles.view',scope]])},agencyRbac:{userId:'1',sessionId:'session-1',activeAgencyId:agencyId,contextVersion:1,isSuperAdmin:false,permissions:new Map([['vehicles.view',scope]]),assignments:[]}}) as unknown as Request;

test('STOCK-FILTER-01 conserve recherche, vue, statut, type, énergie, emplacement et stock dormant',()=>{
  for(const token of ['request.query.search','request.query.view','request.query.status','request.query.fuel','request.query.locationType','request.query.assignment','request.query.dormant'])assert.match(source,new RegExp(token.replaceAll('.','\\.')));
  assert.match(source,/\['status','v\.status',DB_STATUSES\],\['type','v\.vehicle_type',ACTIVE_TYPES\]/);
  assert.match(source,/v\.vehicle_location_id IS NULL/);
  assert.match(source,/v\.vehicle_location_id=\?/);
});
test('STOCK-FILTER-02/03/04/05 marque et modèle sont des filtres SQL paramétrés et combinables',()=>{
  assert.match(source,/\[\['brandId','COALESCE\(b\.id,vo\.brand_id\)','marque'\],\['modelId','COALESCE\(m\.id,vo\.model_id\)','modèle'\]\]/);
  assert.match(source,/clauses\.push\(`\$\{column\}=\?`\);params\.push\(value\)/);
  assert.match(source,/COUNT\(\*\) total[\s\S]*clauses\.join\(' AND '\)/);
  assert.doesNotMatch(source,/b\.id=\$\{value\}|m\.id=\$\{value\}/);
});
test('STOCK-FILTER-08/09/10 les filtres restent exclusivement dans le scope AGENCY',()=>{
  assert.deepEqual(vehicleScope(request('AGENCY'),'vehicles.view'),{sql:'v.agency_id=?',params:['10']});
  assert.throws(()=>vehicleScope(request('CONCESSION'),'vehicles.view'),(error:any)=>error.status===403);
  assert.throws(()=>vehicleScope(request('GLOBAL'),'vehicles.view'),(error:any)=>error.status===403);
  assert.match(source,/filter-options[\s\S]*vehicleScope\(request,'vehicles\.view'\)/);
});
test('STOCK-KPI-01/02/04/06 seul available est compté par MySQL dans le scope courant',()=>{
  assert.match(source,/SUM\(v\.status='available'\) available/);
  assert.match(source,/availableForSale=Number\(row\?\.available/);
  assert.match(source,/FROM vehicles v WHERE \$\{commercialStockPredicate\(\)\} AND v\.archived_at IS NULL AND v\.status NOT IN\('sold','delivered'\) AND \$\{scoped\.sql\}/);
  assert.match(source,/SUM\(NOT \$\{received\}\) ordered/);assert.match(source,/SUM\(\$\{received\}\) physical/);
  assert.match(source,/const availableForSale=Number\(row\?\.available\?\?0\)/);
});
test('STOCK-KPI-03 la vente réserve puis vend le véhicule au moment métier existant',()=>{
  assert.match(sales,/vehicle\.status!=='available'/);
  assert.match(sales,/UPDATE vehicles SET status='reserved'/);
  assert.match(sales,/for\(const vehicle of saleVehicles\)\{const nextVehicleStatus=status==='confirmed'\?'sold'/);
});
