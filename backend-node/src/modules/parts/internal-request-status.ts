import type {PoolConnection} from 'mysql2/promise';

/** Recalcule l'état de livraison sur le besoin encore actif, sans effacer le besoin accepté. */
export async function refreshInternalPartRequest(connection:PoolConnection,requestId:string){
  await connection.execute(`UPDATE sav_part_requests r SET status=CASE
    WHEN NOT EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_cancelled<i.quantity_requested) THEN 'CANCELLED'
    WHEN NOT EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_received+i.quantity_cancelled<i.quantity_requested) THEN 'RECEIVED'
    WHEN EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_received>0) THEN 'PARTIALLY_RECEIVED'
    WHEN NOT EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_delivered+i.quantity_cancelled<i.quantity_requested) THEN 'DELIVERED'
    WHEN EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_delivered>0) THEN 'PARTIALLY_DELIVERED'
    WHEN NOT EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_prepared+i.quantity_cancelled<i.quantity_requested) THEN 'PREPARED'
    WHEN EXISTS(SELECT 1 FROM sav_part_request_items i WHERE i.request_id=r.id AND i.quantity_prepared>0) THEN 'PARTIALLY_PREPARED'
    ELSE 'OPEN' END WHERE r.id=?`,[requestId]);
}
