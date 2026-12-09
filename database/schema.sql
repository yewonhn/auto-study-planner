cat > database/schema.sql <<'SQL'
-- FocusGrow Database Schema
-- Target DBMS: MySQL 8.x
-- Reference: Current Java JPA Entities
-- Database: focusgrow

CREATE DATABASE IF NOT EXISTS focusgrow
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;

USE focusgrow;


-- 1. 사용자
CREATE TABLE IF NOT EXISTS `user` (
    user_id BIGINT NOT NULL AUTO_INCREMENT,
    login_id VARCHAR(20) NOT NULL,
    password VARCHAR(255) NOT NULL,
    diagnosis_score INT NULL,
    grade VARCHAR(5) NULL,
    character_nickname VARCHAR(50) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id),
    UNIQUE KEY uk_user_login_id (login_id),

    CONSTRAINT chk_user_diagnosis_score
        CHECK (diagnosis_score IS NULL OR diagnosis_score BETWEEN 20 AND 100),

    CONSTRAINT chk_user_grade
        CHECK (grade IS NULL OR grade IN ('BABY', 'CHILD', 'ADULT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 2. 목표
CREATE TABLE IF NOT EXISTS `goal` (
    goal_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_amount INT NOT NULL,
    unit VARCHAR(30) NOT NULL,
    subject_id VARCHAR(64) NULL,
    category_id VARCHAR(64) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (goal_id),
    KEY idx_goal_user_id (user_id),

    CONSTRAINT fk_goal_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_goal_total_amount
        CHECK (total_amount > 0),

    CONSTRAINT chk_goal_date
        CHECK (end_date >= start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 3. 일일 일정
CREATE TABLE IF NOT EXISTS `schedule` (
    schedule_id BIGINT NOT NULL AUTO_INCREMENT,
    goal_id BIGINT NOT NULL,
    date DATE NOT NULL,
    title VARCHAR(255) NOT NULL,
    amount INT NOT NULL,
    start_time TIME NULL,
    end_time TIME NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at DATETIME NULL,

    PRIMARY KEY (schedule_id),
    UNIQUE KEY uk_schedule_goal_date (goal_id, date),
    KEY idx_schedule_goal_id (goal_id),
    KEY idx_schedule_date (date),

    CONSTRAINT fk_schedule_goal
        FOREIGN KEY (goal_id)
        REFERENCES `goal` (goal_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_schedule_amount
        CHECK (amount >= 0),

    CONSTRAINT chk_schedule_time
        CHECK (
            start_time IS NULL
            OR end_time IS NULL
            OR end_time >= start_time
        )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 4. 학습 기록
CREATE TABLE IF NOT EXISTS `record` (
    record_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    schedule_id BIGINT NOT NULL,
    completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    study_time INT NULL,

    PRIMARY KEY (record_id),
    KEY idx_record_user_id (user_id),
    UNIQUE KEY uk_record_schedule_id (schedule_id),

    CONSTRAINT fk_record_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_record_schedule
        FOREIGN KEY (schedule_id)
        REFERENCES `schedule` (schedule_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_record_study_time
        CHECK (study_time IS NULL OR study_time >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 5. 캐릭터
CREATE TABLE IF NOT EXISTS `character` (
    character_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    name VARCHAR(50) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    experience INT NOT NULL DEFAULT 0,
    exp_carry INT NOT NULL DEFAULT 0,
    total_study_seconds BIGINT NOT NULL DEFAULT 0,
    last_session_id VARCHAR(40) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (character_id),
    UNIQUE KEY uk_character_user_id (user_id),

    CONSTRAINT fk_character_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_character_level
        CHECK (level >= 1),

    CONSTRAINT chk_character_experience
        CHECK (experience >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 6. 쪽지
CREATE TABLE IF NOT EXISTS `message` (
    message_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    author_grade VARCHAR(5) NOT NULL,
    content VARCHAR(200) NOT NULL,
    created_at DATETIME NOT NULL,

    PRIMARY KEY (message_id),
    KEY idx_message_grade_id (author_grade, message_id),
    KEY idx_message_user_id (user_id),

    CONSTRAINT fk_message_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_message_grade
        CHECK (author_grade IN ('CHILD', 'ADULT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 7. 목표별 제외 날짜
CREATE TABLE IF NOT EXISTS `goal_excluded_date` (
    goal_id BIGINT NOT NULL,
    excluded_date DATE NOT NULL,

    PRIMARY KEY (goal_id, excluded_date),

    CONSTRAINT fk_goal_excluded_date_goal
        FOREIGN KEY (goal_id)
        REFERENCES `goal` (goal_id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 8. 학습 세션 기록
CREATE TABLE IF NOT EXISTS `study_session_record` (
    session_id VARCHAR(40) NOT NULL,
    user_id BIGINT NOT NULL,
    schedule_id BIGINT NULL,
    study_date DATE NOT NULL,
    study_seconds BIGINT NOT NULL,

    PRIMARY KEY (session_id),
    KEY idx_study_session_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 9. 게시판 (글, 댓글, 신고)
-- 게시글 (계급별 게시판)
CREATE TABLE IF NOT EXISTS `post` (
    post_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    board_grade VARCHAR(5) NOT NULL,
    category VARCHAR(10) NOT NULL,
    title VARCHAR(50) NOT NULL,
    content VARCHAR(1000) NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NULL,
    hidden BOOLEAN NOT NULL DEFAULT FALSE,

    PRIMARY KEY (post_id),
    KEY idx_post_board (board_grade, category, post_id),
    KEY idx_post_user_id (user_id),

    CONSTRAINT fk_post_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_post_board_grade
        CHECK (board_grade IN ('CHILD', 'ADULT')),

    CONSTRAINT chk_post_category
        CHECK (category IN ('FREE', 'SUCCESS', 'FAILURE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 댓글
CREATE TABLE IF NOT EXISTS `post_comment` (
    comment_id BIGINT NOT NULL AUTO_INCREMENT,
    post_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    content VARCHAR(300) NOT NULL,
    created_at DATETIME NOT NULL,
    hidden BOOLEAN NOT NULL DEFAULT FALSE,

    PRIMARY KEY (comment_id),
    KEY idx_post_comment_post (post_id, comment_id),
    KEY idx_post_comment_user_id (user_id),

    CONSTRAINT fk_post_comment_post
        FOREIGN KEY (post_id)
        REFERENCES `post` (post_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_post_comment_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 신고 내역 (같은 사람은 같은 글/댓글을 한 번만 신고할 수 있다)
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


-- 10. 친구
-- 친구 관계 (두 사용자 사이에 한 건. 수락 전 PENDING, 수락 후 ACCEPTED)
CREATE TABLE IF NOT EXISTS `friendship` (
    friendship_id BIGINT NOT NULL AUTO_INCREMENT,
    requester_user_id BIGINT NOT NULL,
    addressee_user_id BIGINT NOT NULL,
    status VARCHAR(10) NOT NULL,
    created_at DATETIME NOT NULL,
    accepted_at DATETIME NULL,

    PRIMARY KEY (friendship_id),
    UNIQUE KEY uk_friendship_pair (requester_user_id, addressee_user_id),
    KEY idx_friendship_addressee (addressee_user_id, status),

    CONSTRAINT fk_friendship_requester
        FOREIGN KEY (requester_user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_friendship_addressee
        FOREIGN KEY (addressee_user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_friendship_status
        CHECK (status IN ('PENDING', 'ACCEPTED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ====================================
-- 11. 사용자 파일 (자료함 / 인증 사진). 파일 내용은 서버 폴더 또는 S3에 있다.
-- ====================================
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


-- 테이블 목록 확인
SHOW TABLES;
SQL
