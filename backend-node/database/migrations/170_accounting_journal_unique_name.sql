-- Un intitulé déjà dupliqué doit être arbitré avant de poser la contrainte.
-- Aucune ligne historique n'est renommée ni fusionnée par cette migration.
SELECT 'ACCOUNTING_JOURNAL_NAME_DUPLICATE' AS migration_conflict_type,
       COUNT(*) AS migration_conflict_groups
FROM (
  SELECT LOWER(TRIM(name)) AS normalized_name
  FROM accounting_journals
  GROUP BY LOWER(TRIM(name))
  HAVING COUNT(*) > 1
) duplicates;

SELECT 'ACCOUNTING_JOURNAL_NAME_INDEX_INCOMPATIBLE' AS migration_conflict_type,
       COUNT(*) AS migration_conflict_groups
FROM (
  SELECT index_name
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'accounting_journals'
    AND index_name = 'uq_accounting_journal_name'
  GROUP BY index_name
  HAVING COUNT(*) <> 1 OR MAX(non_unique) <> 0
    OR MAX(column_name) <> 'name' OR MAX(seq_in_index) <> 1
) incompatible;

ALTER TABLE accounting_journals
  ADD UNIQUE KEY uq_accounting_journal_name (name);
