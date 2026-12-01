-- Préférences locales de la galerie. Les fichiers et les modèles restent partagés.
CREATE TABLE vehicle_reference_image_preferences (
    vehicle_id BIGINT UNSIGNED NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    preference ENUM('HIDDEN','PRIMARY') NOT NULL,
    updated_by BIGINT UNSIGNED NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (vehicle_id, file_path),
    CONSTRAINT fk_vrip_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT,
    CONSTRAINT fk_vrip_actor FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
