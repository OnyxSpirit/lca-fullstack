-- Correction additive : l'étape 176 déclarée satisfaite par le runner n'a pas
-- élargi l'ENUM ni la contrainte dans les bases portant déjà le contrôle ancien.
ALTER TABLE accounting_scheme_lines
  MODIFY COLUMN account_source ENUM('FIXED','TREASURY','OPERATIONAL_TRANSIT') NOT NULL DEFAULT 'FIXED';

-- Conserver la contrainte historique pour la vérification du journal de 176,
-- puis lui retirer son effet au profit d'un contrôle nommé distinct. Les lignes
-- TREASURY historiques peuvent porter un account_id : 177 étape 2 avait échoué
-- en FAILED_SAFE en les excluant. Seul OPERATIONAL_TRANSIT impose un ID NULL.
ALTER TABLE accounting_scheme_lines
  ALTER CHECK chk_accounting_scheme_line_account NOT ENFORCED,
  ADD CONSTRAINT chk_accounting_scheme_line_account_v2 CHECK((account_source='FIXED' AND account_id IS NOT NULL) OR account_source='TREASURY' OR (account_source='OPERATIONAL_TRANSIT' AND account_id IS NULL));
