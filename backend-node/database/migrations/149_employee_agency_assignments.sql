-- Rattachements opérationnels RH, distincts des agences des comptes ERP.
CREATE TABLE employee_agency_assignments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_profile_id BIGINT UNSIGNED NOT NULL,
  agency_id BIGINT UNSIGNED NOT NULL,
  assignment_status ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_employee_agency_assignment (employee_profile_id,agency_id),
  KEY idx_employee_agency_eligibility (agency_id,assignment_status,employee_profile_id),
  CONSTRAINT fk_employee_assignment_profile FOREIGN KEY (employee_profile_id) REFERENCES employee_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_employee_assignment_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_employee_assignment_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_employee_assignment_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

INSERT INTO employee_agency_assignments(employee_profile_id,agency_id,assignment_status,created_by,updated_by)
SELECT ep.id,ep.agency_id,'ACTIVE',ep.created_by,ep.updated_by FROM employee_profiles ep WHERE ep.agency_id IS NOT NULL
ON DUPLICATE KEY UPDATE employee_agency_assignments.id=employee_agency_assignments.id;
