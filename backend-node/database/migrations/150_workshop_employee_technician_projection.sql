-- Le technicien Atelier existant devient une projection de l'employé RH lorsque disponible.
-- Les lignes historiques et toutes leurs FK restent intactes.
ALTER TABLE technicians MODIFY COLUMN user_id BIGINT UNSIGNED NULL;

ALTER TABLE technicians
  ADD COLUMN employee_profile_id BIGINT UNSIGNED NULL AFTER user_id,
  ADD UNIQUE KEY uk_technician_employee_agency (employee_profile_id,agency_id),
  ADD CONSTRAINT fk_technician_employee_profile FOREIGN KEY (employee_profile_id) REFERENCES employee_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE;

UPDATE technicians t JOIN employee_profiles ep ON ep.user_id=t.user_id
SET t.employee_profile_id=ep.id
WHERE t.employee_profile_id IS NULL;
