package com.focusgrow.backend.study;

import java.util.List;
import java.util.Optional;

/**
 * "지금 공부 중" 목록의 저장소.
 * 지금은 서버 메모리(InMemoryStudyPresenceStore)로 동작하고, 서버를 여러 대로 늘릴 때는
 * 같은 인터페이스를 ElastiCache(Redis)로 구현해 바꿔 끼운다. 서비스 코드는 바뀌지 않는다.
 * 세션은 생존 신호(touch)가 TTL(기본 90초) 동안 없으면 목록에서 사라진다.
 */
public interface StudyPresenceStore {

    /** created=false 이면 이미 공부 중이어서 기존 세션을 그대로 돌려준 것이다. */
    record Started(StudySession session, boolean created) {}

    Started startIfAbsent(StudySession candidate);

    /** 생존 신호. 진행 중인 세션이 없으면(만료 포함) false. */
    boolean touch(Long userId);

    /** 세션을 지우고 돌려준다. 진행 중인 세션이 없으면 비어 있다. */
    Optional<StudySession> end(Long userId);

    /** 진행 중인 세션 전체. startedAt 오름차순(오래 공부한 사람이 먼저), 같으면 sessionId 순. */
    List<StudySession> listActive();
}
