CREATE TABLE hr_reference_sequences (
  reference_type VARCHAR(20) NOT NULL,
  last_number BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (reference_type)
) ENGINE=InnoDB;
