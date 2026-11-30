-- EVOLUTION-LCA-SAV-MAGASIN-03 : déduction commerciale visible avant acceptation.
-- Les devis historiques restent à zéro ; seules les nouvelles émissions la figent.

ALTER TABLE service_diagnostics
  ADD COLUMN quoted_diagnostic_deduction_ht DECIMAL(18,2) NOT NULL DEFAULT 0 AFTER diagnostic_fee_deductible,
  ADD CONSTRAINT chk_service_diagnostic_quoted_deduction CHECK (
    quoted_diagnostic_deduction_ht >= 0
    AND quoted_diagnostic_deduction_ht <= subtotal
  );
