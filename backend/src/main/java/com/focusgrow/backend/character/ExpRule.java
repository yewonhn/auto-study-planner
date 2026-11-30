package com.focusgrow.backend.character;

/**
 * 경험치 규칙(현지 명세 EXP-01).
 *  - 일반 모드: 누적 60분 = 100 EXP (분당 약 1.67 EXP), 테스트 모드: 1분 = 100 EXP
 *  - 레벨은 1에서 시작해 100 EXP마다 1씩 오른다. (EXP 0~99 = Lv.1, 100~199 = Lv.2 ...)
 *
 * secondsPer100Exp 가 100 EXP를 얻는 데 걸리는 초다(일반 3600, 테스트 60).
 * 소수점 경험치가 쌓이다 사라지지 않도록 남는 몫(carry)을 함께 계산한다.
 */
record ExpRule(long secondsPer100Exp) {

    static final int EXP_PER_LEVEL = 100;

    ExpRule {
        if (secondsPer100Exp < 1) {
            throw new IllegalArgumentException("secondsPer100Exp는 1 이상이어야 합니다.");
        }
    }

    /** exp: 이번에 새로 얻는 경험치, carry: 아직 1 EXP가 안 된 남는 몫(0 이상 secondsPer100Exp 미만). */
    record Gain(int exp, int carry) {}

    Gain gain(int previousCarry, long studySeconds) {
        long units = previousCarry + studySeconds * 100;
        long exp = units / secondsPer100Exp;
        return new Gain((int) Math.min(exp, Integer.MAX_VALUE), (int) (units % secondsPer100Exp));
    }

    static int levelOf(int experience) {
        return experience / EXP_PER_LEVEL + 1;
    }

    static int nextLevelExperience(int level) {
        return level * EXP_PER_LEVEL;
    }
}
