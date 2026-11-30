-- Run against the configured FocusGrow database.
CREATE TABLE IF NOT EXISTS study_session_record (
    session_id VARCHAR(40) NOT NULL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    schedule_id BIGINT NULL,
    study_date DATE NOT NULL,
    study_seconds BIGINT NOT NULL,
    INDEX idx_study_session_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
