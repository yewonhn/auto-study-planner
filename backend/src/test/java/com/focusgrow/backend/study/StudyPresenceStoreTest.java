package com.focusgrow.backend.study;

import com.focusgrow.backend.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** 생존 신호(TTL 90초)와 정렬 규칙. 시계를 직접 움직여 시간이 흐른 상황을 만든다. */
class StudyPresenceStoreTest {

    private MutableClock clock;
    private InMemoryStudyPresenceStore store;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-11-30T05:00:00Z"));
        store = new InMemoryStudyPresenceStore(clock, 90);
    }

    @Test
    void secondStartReturnsTheRunningSession() {
        var first = store.startIfAbsent(session("s_a", 1L));
        var second = store.startIfAbsent(session("s_b", 1L));

        assertTrue(first.created());
        assertFalse(second.created());
        assertEquals("s_a", second.session().sessionId());
        assertEquals(1, store.listActive().size());
    }

    @Test
    void sessionStaysUntilTtlAndThenDisappears() {
        store.startIfAbsent(session("s_a", 1L));

        clock.advance(Duration.ofSeconds(90));
        assertEquals(1, store.listActive().size());

        clock.advance(Duration.ofSeconds(1));
        assertTrue(store.listActive().isEmpty());
    }

    @Test
    void heartbeatExtendsTheSession() {
        store.startIfAbsent(session("s_a", 1L));

        clock.advance(Duration.ofSeconds(60));
        assertTrue(store.touch(1L));
        clock.advance(Duration.ofSeconds(60));
        assertEquals(1, store.listActive().size());

        clock.advance(Duration.ofSeconds(31));
        assertTrue(store.listActive().isEmpty());
    }

    @Test
    void heartbeatFailsWithoutAnActiveSession() {
        assertFalse(store.touch(1L));

        store.startIfAbsent(session("s_a", 1L));
        clock.advance(Duration.ofSeconds(91));
        assertFalse(store.touch(1L));
    }

    @Test
    void endReturnsTheSessionOnlyOnce() {
        store.startIfAbsent(session("s_a", 1L));

        assertEquals("s_a", store.end(1L).orElseThrow().sessionId());
        assertTrue(store.end(1L).isEmpty());
        assertTrue(store.listActive().isEmpty());
    }

    @Test
    void endAfterExpiryFindsNothing() {
        store.startIfAbsent(session("s_a", 1L));
        clock.advance(Duration.ofSeconds(91));

        assertTrue(store.end(1L).isEmpty());
    }

    @Test
    void startAfterExpiryCreatesANewSession() {
        var first = store.startIfAbsent(session("s_a", 1L));
        clock.advance(Duration.ofSeconds(91));
        var again = store.startIfAbsent(session("s_b", 1L));

        assertTrue(again.created());
        assertNotEquals(first.session().sessionId(), again.session().sessionId());
    }

    @Test
    void listIsOrderedByStartTimeThenSessionId() {
        store.startIfAbsent(session("s_b", 2L));
        store.startIfAbsent(session("s_a", 3L));
        clock.advance(Duration.ofSeconds(5));
        store.startIfAbsent(session("s_c", 1L));

        List<String> ids = store.listActive().stream().map(StudySession::sessionId).toList();
        assertEquals(List.of("s_a", "s_b", "s_c"), ids);
    }

    private StudySession session(String id, Long userId) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        return new StudySession(id, userId, "닉네임" + userId, User.Grade.CHILD, "각오", now, now, null, null);
    }

    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant start) {
            this.now = start;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("Asia/Seoul");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
