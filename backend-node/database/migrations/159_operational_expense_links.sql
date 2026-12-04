-- Association facultative d'une dépense à une opération existante de l'agence.
ALTER TABLE operational_expenses
  ADD COLUMN related_operation_type ENUM('QUOTE','REPAIR_ORDER','PURCHASE_ORDER','SUPPLIER_INVOICE') NULL,
  ADD COLUMN related_operation_id BIGINT UNSIGNED NULL,
  ADD KEY idx_operational_expense_related (agency_id,related_operation_type,related_operation_id),
  ADD CONSTRAINT chk_operational_expense_related CHECK (
    (related_operation_type IS NULL AND related_operation_id IS NULL)
    OR (related_operation_type IS NOT NULL AND related_operation_id IS NOT NULL)
  );
