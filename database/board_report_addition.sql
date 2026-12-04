-- 게시판 신고 기능용 DB 변경. 한 번만 실행한다(기존 데이터는 지워지지 않는다).
-- 테이블 이름은 소문자로 쓴다(Linux RDS는 대소문자를 구분한다).
-- USE 문은 일부러 두지 않았다. 적용할 DB를 먼저 선택한 뒤 실행한다.
-- board_addition.sql(post, post_comment)이 먼저 적용되어 있어야 한다.
-- schema.sql로 DB를 새로 만든 경우에는 이미 포함되어 있으므로 실행하지 않는다(컬럼 중복 오류).

-- 1) 신고가 3번 쌓이면 숨기기 위한 컬럼
ALTER TABLE `post` ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE `post_comment` ADD COLUMN hidden BOOLEAN NOT NULL DEFAULT FALSE;

-- 2) 신고 내역 (같은 사람은 같은 글/댓글을 한 번만 신고할 수 있다)
CREATE TABLE IF NOT EXISTS `post_report` (
    report_id BIGINT NOT NULL AUTO_INCREMENT,
    reporter_user_id BIGINT NOT NULL,
    target_type VARCHAR(10) NOT NULL,
    target_id BIGINT NOT NULL,
    reason VARCHAR(10) NOT NULL,
    created_at DATETIME NOT NULL,

    PRIMARY KEY (report_id),
    UNIQUE KEY uk_post_report_once (reporter_user_id, target_type, target_id),
    KEY idx_post_report_target (target_type, target_id),

    CONSTRAINT fk_post_report_user
        FOREIGN KEY (reporter_user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_post_report_target_type
        CHECK (target_type IN ('POST', 'COMMENT')),

    CONSTRAINT chk_post_report_reason
        CHECK (reason IN ('ABUSE', 'SEXUAL', 'SPAM', 'OTHER'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
