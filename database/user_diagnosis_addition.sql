-- [사용 중지] JWT 인증으로 바뀌면서 token_hash 열은 더 이상 쓰지 않는다. 새 DB는 database/schema.sql 전체를 실행한다.
-- 이 파일은 옛 구조의 기록용이며 새로 실행할 필요가 없다.
-- Apply once to an existing FocusGrow MySQL database before starting this backend.
USE focusgrow;

ALTER TABLE `USER`
    ADD COLUMN diagnosis_score INT NULL,
    ADD COLUMN grade VARCHAR(5) NULL,
    ADD COLUMN character_nickname VARCHAR(50) NULL,
    ADD COLUMN diagnosis_token_hash VARCHAR(64) NULL,
    ADD UNIQUE KEY uk_user_diagnosis_token_hash (diagnosis_token_hash);
