package com.focusgrow.backend.study;

import com.focusgrow.backend.user.User;

import java.time.OffsetDateTime;

/**
 * 지금 공부 중인 사람 한 명의 상태.
 * 실시간 목록이라 DB가 아니라 StudyPresenceStore(지금은 메모리, 나중에 Redis)에만 둔다.
 */
public record StudySession(
        String sessionId,
        Long userId,
        String characterNickname,
        User.Grade grade,
        String pledge,
        OffsetDateTime startedAt,
        OffsetDateTime lastSeenAt
) {
    StudySession seenAt(OffsetDateTime time) {
        return new StudySession(sessionId, userId, characterNickname, grade, pledge, startedAt, time);
    }
}
