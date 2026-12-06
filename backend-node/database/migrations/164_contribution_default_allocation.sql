-- Les cotisations antérieures n'ont pas de répartition de référentiel certaine.
-- contribution_side reste intact pour la lecture des affectations historiques.
ALTER TABLE employee_contribution_types
 ADD COLUMN default_allocation_mode ENUM('EMPLOYEE','EMPLOYER','SHARED') NULL AFTER contribution_side,
 ADD COLUMN default_employee_share_percent DECIMAL(5,2) NULL AFTER default_allocation_mode,
 ADD CONSTRAINT chk_contribution_default_allocation CHECK (
  (default_allocation_mode IS NULL AND default_employee_share_percent IS NULL) OR
  (default_allocation_mode='EMPLOYEE' AND default_employee_share_percent=100) OR
  (default_allocation_mode='EMPLOYER' AND default_employee_share_percent=0) OR
  (default_allocation_mode='SHARED' AND default_employee_share_percent>0 AND default_employee_share_percent<100)
 );

-- NULL distingue les affectations antérieures, sans leur attribuer une origine fictive.
ALTER TABLE employee_contribution_assignments
 ADD COLUMN allocation_origin ENUM('DEFAULT','CUSTOM') NULL AFTER employee_share_percent;
