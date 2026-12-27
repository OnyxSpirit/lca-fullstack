import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {HttpError} from '../../shared/http-error.js';

export async function assertNoInternalLcaImmobilization(connection:PoolConnection,vehicleId:string){
  const[rows]=await connection.execute<RowDataPacket[]>(
    "SELECT id FROM service_diagnostics WHERE vehicle_id=? AND intervention_owner='LCA' AND returned_to_stock_at IS NULL LIMIT 1",
    [vehicleId],
  );
  if(rows[0])throw new HttpError(409,'Véhicule en atelier : vente et livraison indisponibles avant restitution effective au stock');
}

export async function lockEligibleInternalLcaVehicle(connection:PoolConnection,vehicleId:string,agencyId:string){
  const[vehicles]=await connection.execute<RowDataPacket[]>(
    'SELECT id,agency_id,commercial_origin,status,vin,mileage,stock_number FROM vehicles WHERE id=? FOR UPDATE',
    [vehicleId],
  );
  const vehicle=vehicles[0];
  if(!vehicle||String(vehicle.agency_id)!==agencyId||vehicle.commercial_origin!=='CONCESSION'||
     !['received','preparation','available','demo','reserved'].includes(String(vehicle.status)))
    throw new HttpError(409,'Ce véhicule ne relève pas du stock de concession de cette agence');
  const[owners]=await connection.execute<RowDataPacket[]>(
    "SELECT id FROM customer_vehicles WHERE vehicle_id=? AND is_current=TRUE AND relation_type='OWNER' LIMIT 1",
    [vehicleId],
  );
  if(owners[0])throw new HttpError(409,'Ce véhicule appartient déjà à un client');
  await assertNoInternalLcaImmobilization(connection,vehicleId);
  return vehicle;
}
