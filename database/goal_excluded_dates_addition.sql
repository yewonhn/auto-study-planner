-- Preserve existing goals and schedules when adding the planner calendar.
USE focusgrow;

CREATE TABLE IF NOT EXISTS GOAL_EXCLUDED_DATE (
    goal_id BIGINT NOT NULL,
    excluded_date DATE NOT NULL,
    PRIMARY KEY (goal_id, excluded_date),
    CONSTRAINT fk_goal_excluded_date_goal FOREIGN KEY (goal_id) REFERENCES GOAL(goal_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
