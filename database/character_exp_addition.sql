-- 캐릭터 경험치 서버 저장용 컬럼 추가 (기존 DB에 데이터를 유지한 채 적용)
-- 새로 만드는 DB는 schema.sql 을 쓰면 되고, 이 파일은 이미 만든 DB에 한 번만 실행한다.
USE focusgrow;

ALTER TABLE `CHARACTER`
    ADD COLUMN exp_carry INT NOT NULL DEFAULT 0,
    ADD COLUMN total_study_seconds BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN last_session_id VARCHAR(40) NULL;
