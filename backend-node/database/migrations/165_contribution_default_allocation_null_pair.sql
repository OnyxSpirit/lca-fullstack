-- Une condition CHECK inconnue (NULL) est acceptée par MySQL.
-- La contrainte 164 contrôle les valeurs ; celle-ci rend la présence des deux champs solidaire.
ALTER TABLE employee_contribution_types
 ADD CONSTRAINT chk_contribution_default_allocation_null_pair CHECK (
  (default_allocation_mode IS NULL AND default_employee_share_percent IS NULL) OR
  (default_allocation_mode IS NOT NULL AND default_employee_share_percent IS NOT NULL)
 );
