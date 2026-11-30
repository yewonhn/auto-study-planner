-- 기존 DB에 쪽지 테이블만 추가한다(기존 데이터는 지워지지 않는다). 한 번만 실행한다.
USE focusgrow;

-- 쪽지 (계급별 하단 쪽지바)
CREATE TABLE IF NOT EXISTS MESSAGE (
    message_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    author_grade VARCHAR(5) NOT NULL,
    content VARCHAR(200) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (message_id),
    KEY idx_message_grade_id (author_grade, message_id),
    KEY idx_message_user_id (user_id),

    CONSTRAINT fk_message_user
        FOREIGN KEY (user_id)
        REFERENCES USER (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_message_grade
        CHECK (author_grade IN ('CHILD', 'ADULT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
