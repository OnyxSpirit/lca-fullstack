-- L'engagement social distinct évite de décaisser les cotisations sur la
-- dépense budgétaire du salaire net. Aucun dossier historique n'est repris.
CREATE TABLE hr_social_obligations(
  remuneration_id BIGINT UNSIGNED PRIMARY KEY,
  budget_expense_id BIGINT UNSIGNED NOT NULL,
  amount_snapshot DECIMAL(18,2) NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hr_social_obligation_expense(budget_expense_id),
  CONSTRAINT chk_hr_social_obligation_amount CHECK(amount_snapshot>0),
  CONSTRAINT fk_hr_social_obligation_remuneration FOREIGN KEY(remuneration_id) REFERENCES hr_remunerations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_hr_social_obligation_expense FOREIGN KEY(budget_expense_id) REFERENCES budget_expenses(id) ON DELETE RESTRICT,
  CONSTRAINT fk_hr_social_obligation_creator FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
);

ALTER TABLE accounting_scheme_lines
  MODIFY COLUMN amount_component ENUM('TOTAL','SUBTOTAL','TAX','AMOUNT','VEHICLE_HT','PART_HT','ACCESSORY_HT','LABOR_HT','DIAGNOSTIC_HT','DELIVERY_HT','OTHER_HT','VEHICLE_NEW_HT','VEHICLE_USED_HT','GROSS','EMPLOYER_CONTRIBUTION','NET_PAYABLE','SOCIAL_PAYABLE','LEAVE_DEDUCTION') NOT NULL;
