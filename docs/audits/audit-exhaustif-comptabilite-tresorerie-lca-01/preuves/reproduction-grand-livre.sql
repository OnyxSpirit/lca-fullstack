-- Preuve synthétique sans écriture : compte comptable partagé, deux agences.
WITH sample AS (
  SELECT 1 AS id, 1 AS account_id, 1 AS agency_id, 100 AS debit, 0 AS credit
  UNION ALL
  SELECT 2, 1, 2, 900, 0
)
SELECT outer_row.agency_id,
       outer_row.id,
       (SELECT SUM(inner_row.debit - inner_row.credit)
          FROM sample inner_row
         WHERE inner_row.account_id = outer_row.account_id
           AND inner_row.id <= outer_row.id) AS current_formula,
       (SELECT SUM(inner_row.debit - inner_row.credit)
          FROM sample inner_row
         WHERE inner_row.account_id = outer_row.account_id
           AND inner_row.agency_id = outer_row.agency_id
           AND inner_row.id <= outer_row.id) AS agency_formula
  FROM sample outer_row
 WHERE outer_row.agency_id = 2;
