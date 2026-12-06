-- La description des contrats antérieurs est inconnue : aucun remplissage rétroactif.
ALTER TABLE employee_contracts
 ADD COLUMN type_description_snapshot VARCHAR(500) NULL AFTER type_name_snapshot;
