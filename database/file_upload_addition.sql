-- 자료함/인증 사진용 테이블 추가. 한 번만 실행한다(기존 데이터는 지워지지 않는다).
-- 테이블 이름은 소문자로 쓴다(Linux RDS는 대소문자를 구분한다).
-- USE 문은 일부러 두지 않았다. 적용할 DB를 먼저 선택한 뒤 실행한다.
-- 파일 내용은 DB가 아니라 서버 폴더 또는 S3에 저장되고, 여기에는 정보만 저장한다.

-- 사용자가 올린 파일 (MATERIAL=공부 자료, PROOF=목표 인증 사진)
CREATE TABLE IF NOT EXISTS `user_file` (
    file_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    kind VARCHAR(10) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    schedule_id BIGINT NULL,
    goal_id BIGINT NULL,
    created_at DATETIME NOT NULL,

    PRIMARY KEY (file_id),
    UNIQUE KEY uk_user_file_storage_key (storage_key),
    KEY idx_user_file_user_kind (user_id, kind),
    KEY idx_user_file_schedule (user_id, schedule_id),
    KEY idx_user_file_goal (user_id, goal_id),

    CONSTRAINT fk_user_file_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_user_file_kind
        CHECK (kind IN ('MATERIAL', 'PROOF'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
