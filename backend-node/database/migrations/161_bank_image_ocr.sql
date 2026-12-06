-- Les relevés images utilisent le même circuit OCR et conservent leurs octets originaux.
ALTER TABLE bank_statements MODIFY COLUMN source_format ENUM('CSV','XLSX','PDF_TEXT','PDF_OCR','IMAGE_OCR') NOT NULL DEFAULT 'CSV';
ALTER TABLE bank_import_profiles MODIFY COLUMN format_type ENUM('CSV','XLSX','PDF_TEXT','PDF_OCR','IMAGE_OCR') NOT NULL;
ALTER TABLE bank_extraction_runs MODIFY COLUMN source_format ENUM('CSV','XLSX','PDF_TEXT','PDF_OCR','IMAGE_OCR') NOT NULL;
