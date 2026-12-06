import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { HttpError } from '../../shared/http-error.js';

export type ProviderRequirement = { documentTypeId: string; required: boolean; stage: 'ACTIVATION' | 'PAYMENT' };
export const providerDocumentPredicate = "c.code IN('RH_PERSONNEL','JURIDIQUE_ADMINISTRATION') AND t.code NOT IN('CONTRAT_DE_TRAVAIL','PIECE_D_IDENTITE_EMPLOYE','BULLETIN_DE_PAIE') AND t.is_active=TRUE AND c.is_active=TRUE";

export function parseProviderRequirements(value: unknown): ProviderRequirement[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 100) throw new HttpError(400, 'Exigences documentaires invalides.');
  const seen = new Set<string>();
  return value.map(raw => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const documentTypeId = String(item.documentTypeId ?? '');
    const stage = String(item.stage ?? '');
    if (!/^[1-9]\d*$/.test(documentTypeId)) throw new HttpError(400, 'Type documentaire invalide.');
    if (stage !== 'ACTIVATION' && stage !== 'PAYMENT') throw new HttpError(400, 'Étape documentaire invalide.');
    const key = `${documentTypeId}:${stage}`;
    if (seen.has(key)) throw new HttpError(409, 'Exigence documentaire en doublon.');
    seen.add(key);
    return { documentTypeId, required: item.required !== false, stage };
  });
}

export async function compatibleProviderDocumentType(connection: PoolConnection, documentTypeId: string, existing = false) {
  const [rows] = await connection.execute<RowDataPacket[]>(`SELECT t.id,t.name FROM document_types t JOIN document_categories c ON c.id=t.category_id
    WHERE t.id=? ${existing ? '' : `AND ${providerDocumentPredicate}`}`,
    [documentTypeId]);
  if (!rows[0]) throw new HttpError(409, 'Type documentaire RH ou juridique actif et compatible introuvable.');
  return { id: String(rows[0].id), name: String(rows[0].name) };
}
