import assert from 'node:assert/strict';
import test from 'node:test';
import {groupVehicleCommercialLines} from '../src/modules/sales/commercial-vehicle-groups.js';

test('regroupe les VIN de conditions identiques sans perdre les centimes',()=>{
 const rows=[
  {vehicle_id:1,commercial_model_id:8,vehicle_type:'new',vehicle_label:'Toyota Hilux',vin:'VIN-1',quantity:1,unit_price:'25000000.00',discount:'100.00',tax_rate:'18.00',line_total:'29499882.00'},
  {vehicle_id:2,commercial_model_id:8,vehicle_type:'new',vehicle_label:'Toyota Hilux',vin:'VIN-2',quantity:1,unit_price:'25000000.00',discount:'100.00',tax_rate:'18.00',line_total:'29499882.00'},
  {vehicle_id:3,commercial_model_id:8,vehicle_type:'new',vehicle_label:'Toyota Hilux',vin:'VIN-3',quantity:1,unit_price:'25000000.00',discount:'200.00',tax_rate:'18.00',line_total:'29499764.00'},
  {vehicle_id:4,commercial_model_id:8,vehicle_type:'used',vehicle_label:'Toyota Hilux',vin:'VIN-4',quantity:1,unit_price:'25000000.00',discount:'100.00',tax_rate:'18.00',line_total:'29499882.00'},
 ];
 const groups=groupVehicleCommercialLines(rows);
 assert.equal(groups.length,3);
 assert.deepEqual(groups[0],{description:'Toyota Hilux',quantity:2,unit_price:25000000,discount:200,tax_rate:18,line_total:58999764,vins:['VIN-1','VIN-2'],vehicleIds:['1','2']});
 assert.equal(groups.reduce((sum,group)=>sum+group.line_total,0),rows.reduce((sum,row)=>sum+Number(row.line_total),0));
 assert.deepEqual(groups.flatMap(group=>group.vins),rows.map(row=>row.vin));
});

test('regroupe une ligne émise malgré la ventilation d’un centime entre VIN',()=>{
 const rows=[
  {vehicle_id:1,commercial_model_id:8,vehicle_type:'new',vehicle_label:'Toyota Hilux',vin:'VIN-1',commercial_group_ref:'Q:31',commercial_unit_price:'84.75',unit_price:'84.75',discount:'0.00',tax_rate:'18.00',line_total:'100.00'},
  {vehicle_id:2,commercial_model_id:8,vehicle_type:'new',vehicle_label:'Toyota Hilux',vin:'VIN-2',commercial_group_ref:'Q:31',commercial_unit_price:'84.75',unit_price:'84.76',discount:'0.00',tax_rate:'18.00',line_total:'100.01'},
  {vehicle_id:3,commercial_model_id:8,vehicle_type:'new',vehicle_label:'Toyota Hilux',vin:'VIN-3',commercial_group_ref:'Q:32',commercial_unit_price:'84.75',unit_price:'84.75',discount:'0.00',tax_rate:'18.00',line_total:'100.00'},
 ];
 const groups=groupVehicleCommercialLines(rows);
 assert.equal(groups.length,2);
 assert.deepEqual(groups[0],{description:'Toyota Hilux',quantity:2,unit_price:84.75,discount:0,tax_rate:18,line_total:200.01,vins:['VIN-1','VIN-2'],vehicleIds:['1','2']});
 assert.equal(groups[1]?.quantity,1);
});
