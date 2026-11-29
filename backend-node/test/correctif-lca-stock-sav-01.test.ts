import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const vehicles=read('../src/modules/vehicles/vehicle.routes.ts');
const workshopVehicles=read('../src/modules/workshop/workshop-vehicle.routes.ts');
const workshop=read('../src/modules/workshop/workshop.routes.ts');
const documents=read('../src/modules/documents/official-document.routes.ts');

test('STOCK-SAV-API-01 image individuelle prioritaire sur illustration commune',()=>{
  assert.match(vehicles,/COALESCE\(\(SELECT vi\.file_path[\s\S]*vo\.illustration_path\) primary_image/);
  assert.match(vehicles,/primary_image_source/);
});

test('STOCK-SAV-API-02 options et PDF couvrent commandes et filtres',()=>{
  assert.match(vehicles,/COALESCE\(b\.id,vo\.brand_id\)/);
  assert.match(vehicles,/COALESCE\(m\.id,vo\.model_id\)/);
  for(const value of ['vehicleOrderId','presence','locationType','assignment','search'])assert.match(documents,new RegExp(value));
});

test('STOCK-SAV-API-03 créations SAV strictes sans altérer les historiques',()=>{
  assert.match(workshopVehicles,/relationTypes=\['OWNER','DRIVER','RESPONSIBLE'\]/);
  assert.match(workshopVehicles,/Le VIN est obligatoire pour un véhicule extérieur/);
  assert.match(workshopVehicles,/immatriculation est obligatoire pour un véhicule extérieur/);
  assert.match(workshop,/fiche véhicule doit contenir un VIN valide/);
  assert.doesNotMatch(workshopVehicles,/UPDATE customer_vehicles SET relation_type/);
});
