package com.focusgrow.backend.study;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/** 서버 한 대 안에서만 공유되는 저장소. 여러 대로 늘릴 때는 Redis 구현으로 교체한다. */
@Component
public class InMemoryStudyPresenceStore implements StudyPresenceStore {

    private static final Comparator<StudySession> ORDER = Comparator
            .comparing((StudySession s) -> s.startedAt().toInstant())
            .thenComparing(StudySession::sessionId);

    private final ConcurrentMap<Long, StudySession> sessions = new ConcurrentHashMap<>();
    private final Clock clock;
    private final Duration ttl;

    public InMemoryStudyPresenceStore(
            Clock clock,
            @Value("${focusgrow.study.session-ttl-seconds:90}") long ttlSeconds
    ) {
        this.clock = clock;
        this.ttl = Duration.ofSeconds(ttlSeconds);
    }

    @Override
    public Started startIfAbsent(StudySession candidate) {
        boolean[] created = {false};
        StudySession result = sessions.compute(candidate.userId(), (id, current) -> {
            if (current != null && isActive(current)) {
                return current;
            }
            created[0] = true;
            return candidate;
        });
        return new Started(result, created[0]);
    }

    @Override
    public boolean touch(Long userId) {
        boolean[] alive = {false};
        sessions.computeIfPresent(userId, (id, current) -> {
            if (!isActive(current)) {
                return null;
            }
            alive[0] = true;
            return current.seenAt(OffsetDateTime.now(clock));
        });
        return alive[0];
    }

    @Override
    public Optional<StudySession> end(Long userId) {
        StudySession removed = sessions.remove(userId);
        return removed != null && isActive(removed) ? Optional.of(removed) : Optional.empty();
    }

    @Override
    public List<StudySession> listActive() {
        sessions.values().removeIf(session -> !isActive(session));
        return sessions.values().stream().sorted(ORDER).toList();
    }

    /** 테스트에서 상태를 비울 때만 사용한다. */
    public void clear() {
        sessions.clear();
    }

    private boolean isActive(StudySession session) {
        return !OffsetDateTime.now(clock).isAfter(session.lastSeenAt().plus(ttl));
    }
}
