-- La ligne annulée demeure historique ; seule une rémunération non annulée occupe la période.
ALTER TABLE hr_remunerations
 ADD COLUMN cancelled_by BIGINT UNSIGNED NULL AFTER rejected_at,
 ADD COLUMN cancelled_at DATETIME NULL AFTER cancelled_by,
 ADD COLUMN cancellation_reason VARCHAR(1000) NULL AFTER cancelled_at,
 ADD COLUMN active_period_start DATE GENERATED ALWAYS AS (CASE WHEN validation_status='CANCELLED' THEN NULL ELSE period_start END) STORED,
 ADD UNIQUE KEY uq_hr_remuneration_active_period(employee_profile_id,active_period_start,kind),
 DROP INDEX uq_hr_remuneration_period,
 ADD CONSTRAINT fk_hr_remuneration_canceller FOREIGN KEY(cancelled_by) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE hr_remuneration_history
 MODIFY COLUMN action ENUM('PREPARED','ADJUSTED','SUBMITTED','VALIDATED','REJECTED','ENGAGED','PAYMENT_REQUESTED','CANCELLED') NOT NULL;

-- Les instantanés sont conservés ; la marque de consommation seule est libérée.
ALTER TABLE hr_remuneration_bonuses
 ADD COLUMN consumption_active BOOLEAN NOT NULL DEFAULT TRUE,
 ADD COLUMN active_bonus_id BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN consumption_active THEN employee_bonus_id ELSE NULL END) STORED,
 ADD KEY idx_hr_remuneration_bonus_reference(employee_bonus_id),
 ADD UNIQUE KEY uq_hr_remuneration_active_bonus(active_bonus_id),
 DROP INDEX uq_hr_remuneration_bonus;

ALTER TABLE hr_remuneration_leave_deductions
 ADD COLUMN consumption_active BOOLEAN NOT NULL DEFAULT TRUE,
 ADD COLUMN active_leave_id BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN consumption_active THEN employee_leave_id ELSE NULL END) STORED,
 ADD KEY idx_hr_remuneration_leave_reference(employee_leave_id),
 ADD UNIQUE KEY uq_hr_remuneration_active_leave(active_leave_id),
 DROP INDEX uk_remuneration_leave;

UPDATE hr_remuneration_bonuses rb
 JOIN hr_remunerations rm ON rm.id=rb.remuneration_id
 SET rb.consumption_active=FALSE WHERE rm.validation_status='CANCELLED';

UPDATE hr_remuneration_leave_deductions ld
 JOIN hr_remunerations rm ON rm.id=ld.remuneration_id
 SET ld.consumption_active=FALSE WHERE rm.validation_status='CANCELLED';
