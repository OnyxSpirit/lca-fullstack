import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

export interface VehicleCollectionImage extends RowDataPacket {
  id: string;
  file_path: string;
  thumbnail_path: string | null;
  mime_type: string | null;
  file_size: number | null;
  sort_order: number;
  source: 'vehicle' | 'order' | 'catalogue';
  is_primary: boolean;
  collection_rank: number;
  source_rank: number;
  source_id: string;
  created_at: string;
}

export function vehicleImageCollectionSql(vehicle: string, referencesOnly=false) {
  return `
    SELECT photos.id,photos.file_path,photos.thumbnail_path,photos.mime_type,photos.file_size,
           photos.sort_order,photos.source,photos.created_at,COALESCE(pref.preference='PRIMARY',FALSE) collection_rank,
           photos.preference source_rank,photos.source_id,
           CASE WHEN photos.source='vehicle' THEN photos.explicit_primary
                ELSE COALESCE(pref.preference='PRIMARY',FALSE) END is_primary
    FROM (
      SELECT CAST(vi.id AS CHAR) id,vi.file_path,vi.thumbnail_path,vi.mime_type,vi.file_size,vi.sort_order,
             'vehicle' source,vi.is_primary explicit_primary,IF(vi.is_primary,1,4) preference,vi.id source_id,vi.created_at
      FROM vehicle_images vi WHERE vi.vehicle_id=${vehicle}.id
      UNION ALL
      SELECT CONCAT('order-',vo.id),vo.illustration_path,NULL,vo.illustration_mime_type,vo.illustration_file_size,0,
             'order',FALSE,2,vo.id,vo.created_at
      FROM vehicle_orders vo WHERE vo.id=${vehicle}.vehicle_order_id AND vo.illustration_path IS NOT NULL
      UNION ALL
      SELECT CONCAT('catalogue-',ci.id),ci.file_path,ci.thumbnail_path,ci.mime_type,ci.file_size,ci.sort_order,
             'catalogue',FALSE,IF(ci.is_primary,3,5),ci.id,ci.created_at
      FROM commercial_model_images ci JOIN commercial_models cm ON cm.id=ci.commercial_model_id
      WHERE cm.version_id=COALESCE(${vehicle}.version_id,(SELECT vo.version_id FROM vehicle_orders vo WHERE vo.id=${vehicle}.vehicle_order_id))
        OR cm.id=(SELECT vo.commercial_model_id FROM vehicle_orders vo WHERE vo.id=${vehicle}.vehicle_order_id)
    ) photos
    LEFT JOIN vehicle_reference_image_preferences pref
      ON pref.vehicle_id=${vehicle}.id AND pref.file_path=photos.file_path AND photos.source<>'vehicle'
    WHERE (pref.preference IS NULL OR pref.preference<>'HIDDEN')
      ${referencesOnly?"AND photos.source<>'vehicle'":''}
    ORDER BY COALESCE(pref.preference='PRIMARY',FALSE) DESC,photos.preference,photos.sort_order,photos.source_id
  `;
}

export async function readVehicleImageCollection(executor: Pick<PoolConnection, 'execute'>, vehicleId: string) {
  const [rows]=await executor.execute<VehicleCollectionImage[]>(`
    SELECT gallery.* FROM vehicles v
    JOIN LATERAL (${vehicleImageCollectionSql('v')}) gallery ON TRUE
    WHERE v.id=? ORDER BY gallery.collection_rank DESC,gallery.source_rank,gallery.sort_order,gallery.source_id`,[vehicleId]);
  const ordered=new Map<string,VehicleCollectionImage>();
  for(const row of rows){
    if(!ordered.has(row.file_path))ordered.set(row.file_path,{...row,is_primary:ordered.size===0});
  }
  return [...ordered.values()];
}
