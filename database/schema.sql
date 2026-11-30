-- FocusGrow Database Schema
-- Target DBMS: MySQL 8.x
-- Reference: docs/DB_API_SPEC.md
-- 참고: 서버는 ddl-auto=update 로 테이블을 자동 생성한다. 이 파일은 수동 초기화·참고용이며,
--       서버 엔티티(User 등)와 맞춰서 관리한다. CHARACTER 는 MySQL 예약어라 백틱으로 감싼다.

CREATE DATABASE IF NOT EXISTS focusgrow
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE focusgrow;

-- 기존 테이블과의 의존성을 고려하여 삭제 순서 지정
DROP TABLE IF EXISTS RECORD;
DROP TABLE IF EXISTS SCHEDULE;
DROP TABLE IF EXISTS `CHARACTER`;
DROP TABLE IF EXISTS GOAL;
DROP TABLE IF EXISTS USER;

-- 사용자
CREATE TABLE USER (
    user_id BIGINT NOT NULL AUTO_INCREMENT,
    login_id VARCHAR(20) NOT NULL,            -- 로그인 아이디 (영문+숫자 4~20자, 중복 불가)
    password VARCHAR(255) NOT NULL,           -- BCrypt 해시
    nickname VARCHAR(50) NULL,                -- 캐릭터 닉네임 (집중력 Test에서 입력)
    email VARCHAR(255) NULL,                  -- 추후 비밀번호 찾기·이메일 인증용 (현재 미사용)
    grade VARCHAR(10) NULL,                   -- BABY / CHILD / ADULT (Test 전에는 NULL)
    diagnosis_score INT NULL,                 -- 집중력 Test 합계 5~25
    diagnosed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id),
    UNIQUE KEY uk_user_login_id (login_id),
    UNIQUE KEY uk_user_email (email),

    CONSTRAINT chk_user_grade
        CHECK (grade IS NULL OR grade IN ('BABY', 'CHILD', 'ADULT')),

    CONSTRAINT chk_user_diagnosis_score
        CHECK (diagnosis_score IS NULL OR diagnosis_score BETWEEN 5 AND 25)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 목표
CREATE TABLE GOAL (
    goal_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_amount INT NOT NULL,
    unit VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (goal_id),
    KEY idx_goal_user_id (user_id),

    CONSTRAINT fk_goal_user
        FOREIGN KEY (user_id)
        REFERENCES USER (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_goal_total_amount
        CHECK (total_amount > 0),

    CONSTRAINT chk_goal_date
        CHECK (end_date >= start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 일일 일정
CREATE TABLE SCHEDULE (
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
        REFERENCES GOAL (goal_id)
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
CREATE TABLE RECORD (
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
        REFERENCES USER (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_record_schedule
        FOREIGN KEY (schedule_id)
        REFERENCES SCHEDULE (schedule_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_record_study_time
        CHECK (study_time IS NULL OR study_time >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 캐릭터
CREATE TABLE `CHARACTER` (
    character_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    level INT NOT NULL DEFAULT 1,
    experience INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (character_id),
    UNIQUE KEY uk_character_user_id (user_id),

    CONSTRAINT fk_character_user
        FOREIGN KEY (user_id)
        REFERENCES USER (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_character_level
        CHECK (level >= 1),

    CONSTRAINT chk_character_experience
        CHECK (experience >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 초기 확인용
-- SELECT * FROM USER;
-- SELECT * FROM GOAL;
-- SELECT * FROM SCHEDULE;
-- SELECT * FROM RECORD;
-- SELECT * FROM `CHARACTER`;
