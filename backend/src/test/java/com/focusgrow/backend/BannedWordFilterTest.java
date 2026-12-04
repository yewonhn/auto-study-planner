package com.focusgrow.backend;

import com.focusgrow.backend.common.BannedWordFilter;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BannedWordFilterTest {
    private final BannedWordFilter filter = new BannedWordFilter();

    @Test
    void blocksBannedWordsEvenWhenDisguised() {
        assertTrue(filter.containsBanned("시발"));
        assertTrue(filter.containsBanned("시 1 발"));
        assertTrue(filter.containsBanned("너는병신"));
        assertTrue(filter.containsBanned("FuCk"));
        assertTrue(filter.containsBanned("관리자님"));
        assertTrue(filter.containsBanned("Admin01"));
    }

    @Test
    void allowsNormalNicknames() {
        assertFalse(filter.containsBanned("새싹"));
        assertFalse(filter.containsBanned("별빛토끼"));
        assertFalse(filter.containsBanned("test character"));
        assertFalse(filter.containsBanned("열공맨 7"));
        assertFalse(filter.containsBanned(null));
        assertFalse(filter.containsBanned("1234"));
    }

    @Test
    void textFilterBlocksStrongProfanityButNotNormalSentences() {
        assertTrue(filter.containsBannedText("시발"));
        assertTrue(filter.containsBannedText("너 진짜 시1발 아니냐"));
        assertTrue(filter.containsBannedText("이 개새끼야"));
        assertTrue(filter.containsBannedText("ㅅㅂ"));
        assertTrue(filter.containsBannedText("오늘도 ㅂㅅ같이 공부함"));
        assertTrue(filter.containsBannedText("FUCK"));

        assertFalse(filter.containsBannedText("나는 보지 않았다"));
        assertFalse(filter.containsBannedText("고양이 새끼가 귀여워"));
        assertFalse(filter.containsBannedText("불이 꺼져서 공부를 못 했다"));
        assertFalse(filter.containsBannedText("관리자님 감사합니다"));
        assertFalse(filter.containsBannedText("오늘은 3시간 공부했어요! 다들 화이팅"));
        assertFalse(filter.containsBannedText(null));
    }
}
