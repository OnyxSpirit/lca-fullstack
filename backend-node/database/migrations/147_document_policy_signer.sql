-- Signataire désigné pour une politique documentaire de l’agence.
ALTER TABLE document_mark_policies
  ADD COLUMN designated_signer_user_id BIGINT UNSIGNED NULL,
  ADD CONSTRAINT fk_document_policy_designated_signer
    FOREIGN KEY (designated_signer_user_id) REFERENCES users(id) ON DELETE RESTRICT;
