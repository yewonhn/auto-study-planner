package com.focusgrow.backend.character;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** 현지 명세: 일반 모드 60분 = 100 EXP, 테스트 모드 1분 = 100 EXP, 100 EXP마다 레벨업. */
class ExpRuleTest {

    private final ExpRule normal = new ExpRule(3600);
    private final ExpRule testMode = new ExpRule(60);

    @Test
    void sixtyMinutesGiveOneHundredExpInNormalMode() {
        assertEquals(new ExpRule.Gain(100, 0), normal.gain(0, 3600));
    }

    @Test
    void oneExpTakes36SecondsAndTheRestIsCarried() {
        assertEquals(new ExpRule.Gain(1, 0), normal.gain(0, 36));
        assertEquals(new ExpRule.Gain(0, 3500), normal.gain(0, 35));
    }

    @Test
    void carriedRemainderIsNotLost() {
        // 30초 + 30초 = 60초 = 1 EXP(36초) + 남는 24초
        ExpRule.Gain first = normal.gain(0, 30);
        assertEquals(0, first.exp());
        ExpRule.Gain second = normal.gain(first.carry(), 30);
        assertEquals(1, second.exp());
        assertEquals(2400, second.carry());
    }

    @Test
    void oneMinuteGivesOneHundredExpInTestMode() {
        assertEquals(new ExpRule.Gain(100, 0), testMode.gain(0, 60));
        assertEquals(new ExpRule.Gain(1, 40), testMode.gain(0, 1));
    }

    @Test
    void levelRisesEveryHundredExpStartingAtLevelOne() {
        assertEquals(1, ExpRule.levelOf(0));
        assertEquals(1, ExpRule.levelOf(99));
        assertEquals(2, ExpRule.levelOf(100));
        assertEquals(3, ExpRule.levelOf(200));
        assertEquals(200, ExpRule.nextLevelExperience(2));
    }

    @Test
    void ruleNeedsAPositiveRate() {
        assertThrows(IllegalArgumentException.class, () -> new ExpRule(0));
    }
}
