-- Apply once to an existing FocusGrow MySQL database before starting this backend.
USE focusgrow;

ALTER TABLE `USER`
    ADD COLUMN diagnosis_score INT NULL,
    ADD COLUMN grade VARCHAR(5) NULL,
    ADD COLUMN character_nickname VARCHAR(50) NULL,
    ADD COLUMN diagnosis_token_hash VARCHAR(64) NULL,
    ADD UNIQUE KEY uk_user_diagnosis_token_hash (diagnosis_token_hash);
