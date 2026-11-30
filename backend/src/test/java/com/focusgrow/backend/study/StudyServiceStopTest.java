package com.focusgrow.backend.study;

import com.focusgrow.backend.goal.GoalRepository;
import com.focusgrow.backend.schedule.ScheduleRepository;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

import java.lang.reflect.Proxy;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** 공부 기록·경험치 반영(이벤트 받는 쪽)이 실패해도 공부 상태가 사라지지 않는다. */
class StudyServiceStopTest {

    @Test
    void failedRecordingKeepsTheSessionSoTheUserCanStopAgain() {
        Clock clock = Clock.fixed(Instant.parse("2026-11-30T05:00:00Z"), ZoneId.of("Asia/Seoul"));
        var store = new InMemoryStudyPresenceStore(clock, 90);

        User user = new User("study1", "hash");
        ReflectionTestUtils.setField(user, "grade", User.Grade.CHILD);
        ReflectionTestUtils.setField(user, "characterNickname", "닉네임");
        UserRepository users = proxy(UserRepository.class, "findById", Optional.of(user));

        List<Object> published = new ArrayList<>();
        boolean[] failing = {true};
        ApplicationEventPublisher events = event -> {
            if (failing[0]) {
                throw new IllegalStateException("기록 실패");
            }
            published.add(event);
        };

        var service = new StudyService(
                store, users, proxy(ScheduleRepository.class, "", null),
                proxy(GoalRepository.class, "", null), events, clock);
        service.start(1L, "각오", null);

        assertThrows(IllegalStateException.class, () -> service.stop(1L));
        assertEquals(1, store.listActive().size());
        assertTrue(published.isEmpty());

        failing[0] = false;
        var stopped = service.stop(1L);

        assertEquals(0, stopped.studySeconds());
        assertTrue(store.listActive().isEmpty());
        assertEquals(1, published.size());
        assertEquals(StudyFinishedEvent.class, published.getFirst().getClass());
    }

    /** 지정한 메서드 이름에만 값을 돌려주는 가짜 저장소(Mockito 없이). */
    @SuppressWarnings("unchecked")
    private static <T> T proxy(Class<T> type, String method, Object result) {
        return (T) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type},
                (proxy, called, args) -> called.getName().equals(method) ? result : null);
    }
}
