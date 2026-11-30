-- Apply once after user_diagnosis_addition.sql on an existing MySQL database.
USE focusgrow;

ALTER TABLE `USER`
    ADD COLUMN access_token_hash VARCHAR(64) NULL,
    ADD UNIQUE KEY uk_user_access_token_hash (access_token_hash);

ALTER TABLE `GOAL`
    ADD COLUMN subject_id VARCHAR(64) NULL,
    ADD COLUMN category_id VARCHAR(64) NULL;
