
-- FocusGrow Database Schema
-- Target DBMS: MySQL 8.x
-- Reference: docs/DB_API_SPEC.md
-- 참고: CHARACTER 는 MySQL 예약어라 백틱으로 감싼다.

-- AWS RDS 데이터베이스
CREATE DATABASE IF NOT EXISTS focusgrow_rds
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE focusgrow_rds;


-- 사용자
CREATE TABLE IF NOT EXISTS `user` (
    user_id BIGINT NOT NULL AUTO_INCREMENT,
    login_id VARCHAR(20) NOT NULL,
    password VARCHAR(255) NOT NULL,
    diagnosis_score INT NULL,
    grade VARCHAR(5) NULL,
    character_nickname VARCHAR(50) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id),
    UNIQUE KEY uk_user_login_id (login_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 목표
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


-- 일일 일정
CREATE TABLE IF NOT EXISTS `schedule` (
    schedule_id BIGINT NOT NULL AUTO_INCREMENT,
    goal_id BIGINT NOT NULL,
    date DATE NOT NULL,
    title VARCHAR(255) NOT NULL,
    amount INT NULL,
    start_time TIME NULL,
    end_time TIME NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at DATETIME NULL,

    PRIMARY KEY (schedule_id),
    KEY idx_schedule_goal_id (goal_id),
    KEY idx_schedule_date (date),
    UNIQUE KEY uk_schedule_goal_date (goal_id, date),

    CONSTRAINT fk_schedule_goal
        FOREIGN KEY (goal_id)
        REFERENCES `goal` (goal_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_schedule_amount
        CHECK (amount IS NULL OR amount >= 0),

    CONSTRAINT chk_schedule_time
        CHECK (
            start_time IS NULL
            OR end_time IS NULL
            OR end_time >= start_time
        )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 학습 기록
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


-- 캐릭터
CREATE TABLE IF NOT EXISTS `character` (
    character_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    name VARCHAR(50) NOT NULL DEFAULT 'FocusGrow',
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


-- 초기 확인용
-- SELECT * FROM `user`;
-- SELECT * FROM `goal`;
-- SELECT * FROM `schedule`;
-- SELECT * FROM `record`;
-- SELECT * FROM `character`;


-- 쪽지 (계급별 하단 쪽지바)
CREATE TABLE IF NOT EXISTS `message` (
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
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_message_grade
        CHECK (author_grade IN ('CHILD', 'ADULT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 목표별 제외 날짜
CREATE TABLE IF NOT EXISTS `goal_excluded_date` (
    goal_id BIGINT NOT NULL,
    excluded_date DATE NOT NULL,
    PRIMARY KEY (goal_id, excluded_date),
    CONSTRAINT fk_goal_excluded_date_goal FOREIGN KEY (goal_id) REFERENCES `goal` (goal_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
