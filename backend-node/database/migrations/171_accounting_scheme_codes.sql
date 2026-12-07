-- Les schémas historiques n'avaient pas de code propre : NULL préserve leur identité.
-- Tout nouveau schéma reçoit un code explicite et unique via le service.
ALTER TABLE accounting_schemes
  ADD COLUMN code VARCHAR(60) NULL AFTER id,
  ADD UNIQUE KEY uq_accounting_scheme_code (code);
