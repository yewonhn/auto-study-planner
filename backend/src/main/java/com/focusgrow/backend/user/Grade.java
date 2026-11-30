package com.focusgrow.backend.user;

/**
 * 집중력 Test 결과 등급.
 * 5문항(문항당 1~5점) 합계 5~25점으로 정한다.
 *  - 7점 미만  : BABY  (아기)
 *  - 15점 미만 : CHILD (어린이)
 *  - 25점 이하 : ADULT (성인)
 */
public enum Grade {
    BABY,
    CHILD,
    ADULT;

    public static final int QUESTION_COUNT = 5;
    public static final int MIN_ANSWER = 1;
    public static final int MAX_ANSWER = 5;

    public static final int MIN_SCORE = QUESTION_COUNT * MIN_ANSWER; // 5
    public static final int MAX_SCORE = QUESTION_COUNT * MAX_ANSWER; // 25

    public static Grade fromScore(int score) {
        if (score < MIN_SCORE || score > MAX_SCORE) {
            throw new IllegalArgumentException("점수는 " + MIN_SCORE + "~" + MAX_SCORE + "점이어야 합니다.");
        }
        if (score < 7) {
            return BABY;
        }
        if (score < 15) {
            return CHILD;
        }
        return ADULT;
    }
}
