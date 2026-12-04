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
}
