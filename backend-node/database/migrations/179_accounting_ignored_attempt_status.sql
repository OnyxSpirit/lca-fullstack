-- La neutralisation d'un événement contrepassé doit conserver une tentative
-- explicite sans imposer une écriture comptable ou un état d'échec artificiel.
ALTER TABLE accounting_integration_attempts
  MODIFY COLUMN status ENUM('POSTED','FAILED','REGULARIZE','DUPLICATE','IGNORED') NOT NULL;
