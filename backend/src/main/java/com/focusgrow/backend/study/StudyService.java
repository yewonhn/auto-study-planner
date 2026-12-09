package com.focusgrow.backend.study;

import com.focusgrow.backend.common.ForbiddenException;
import com.focusgrow.backend.common.NotFoundException;
import com.focusgrow.backend.common.ConflictException;
import com.focusgrow.backend.common.UnauthorizedException;
import com.focusgrow.backend.goal.GoalRepository;
import com.focusgrow.backend.schedule.Schedule;
import com.focusgrow.backend.schedule.ScheduleRepository;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import com.focusgrow.backend.common.StudyDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * 실시간 공부 현황. 타이머는 앱이 그대로 돌리고, 서버는 시작 시각과 생존 여부만 기억한다.
 * 모든 등급(아기 포함)이 공부를 시작할 수 있고 모든 등급의 목록을 볼 수 있다.
 * 최초 설문을 끝내지 않은 계정만 403이다.
 */
@Service
public class StudyService {

    static final int MAX_PLEDGE_LENGTH = 30;
    static final int DEFAULT_LIMIT = 50;
    static final int MAX_LIMIT = 100;

    private final StudyPresenceStore store;
    private final UserRepository users;
    private final ScheduleRepository schedules;
    private final GoalRepository goals;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    public StudyService(
            StudyPresenceStore store, UserRepository users, ScheduleRepository schedules,
            GoalRepository goals, ApplicationEventPublisher events, Clock clock
    ) {
        this.store = store;
        this.users = users;
        this.schedules = schedules;
        this.goals = goals;
        this.events = events;
        this.clock = clock;
    }

    public record Stopped(StudySession session, OffsetDateTime endedAt, long studySeconds) {}

    public record LivePage(OffsetDateTime serverTime, int totalCount, List<StudySession> items, String nextCursor) {}

    public StudyPresenceStore.Started start(Long userId, String pledge, Long scheduleId) {
        User user = requireGradedUser(userId);
        String text = pledge == null ? "" : pledge.strip();
        if (text.codePointCount(0, text.length()) > MAX_PLEDGE_LENGTH) {
            throw new IllegalArgumentException("한줄 각오는 " + MAX_PLEDGE_LENGTH + "자 이하여야 합니다.");
        }
        Schedule schedule = scheduleId == null ? null : requireStartableSchedule(userId, scheduleId);
        // 커서 비교가 정확하도록 밀리초까지만 쓴다.
        OffsetDateTime now = OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MILLIS);
        String nickname = user.getCharacterNickname() == null ? "익명" : user.getCharacterNickname();
        String sessionId = "s_" + UUID.randomUUID().toString().replace("-", "");
        return store.startIfAbsent(new StudySession(
                sessionId, userId, nickname, user.getGrade(), text, now, now,
                schedule == null ? null : schedule.getScheduleId(),
                schedule == null ? null : schedule.getTitle()));
    }

    public void heartbeat(Long userId) {
        requireGradedUser(userId);
        if (!store.touch(userId)) {
            throw new NotFoundException("진행 중인 공부가 없습니다.");
        }
    }

    public Stopped stop(Long userId) {
        requireGradedUser(userId);
        StudySession session = store.end(userId)
                .orElseThrow(() -> new NotFoundException("진행 중인 공부가 없습니다."));
        OffsetDateTime endedAt = OffsetDateTime.now(clock);
        long seconds = Math.max(0, Duration.between(session.startedAt(), endedAt).getSeconds());
        try {
            // 일정 기록·경험치 반영은 이 이벤트를 받는 쪽에서 한다.
            events.publishEvent(new StudyFinishedEvent(
                    userId, session.sessionId(), session.scheduleId(), session.startedAt(), endedAt, seconds));
        } catch (RuntimeException e) {
            // 기록에 실패하면 공부 상태를 되살려, 사용자가 다시 종료할 수 있게 한다.
            store.startIfAbsent(session.seenAt(endedAt));
            throw e;
        }
        return new Stopped(session, endedAt, seconds);
    }

    public LivePage live(Long userId, Integer limit, String cursor) {
        requireGradedUser(userId);
        int size = limit == null ? DEFAULT_LIMIT : limit;
        if (size < 1 || size > MAX_LIMIT) {
            throw new IllegalArgumentException("limit은 1~" + MAX_LIMIT + " 사이여야 합니다.");
        }

        List<StudySession> all = store.listActive();
        List<StudySession> rest = all;
        if (cursor != null && !cursor.isBlank()) {
            Cursor after = Cursor.decode(cursor);
            rest = all.stream().filter(after::isBefore).toList();
        }

        boolean hasMore = rest.size() > size;
        List<StudySession> items = hasMore ? rest.subList(0, size) : rest;
        String next = hasMore ? Cursor.encode(items.getLast()) : null;
        return new LivePage(OffsetDateTime.now(clock), all.size(), items, next);
    }

    /** 친구의 활성 세션만 반환한다. 친구 ID는 인증된 호출자를 기준으로 서버에서 조회한 값이다. */
    public LivePage liveFriends(Long userId, Set<Long> friendIds) {
        requireGradedUser(userId);
        List<StudySession> items = store.listActive().stream()
                .filter(s -> !userId.equals(s.userId()) && friendIds.contains(s.userId()))
                .toList();
        return new LivePage(OffsetDateTime.now(clock), items.size(), items, null);
    }

    /** 내 일정이고, 아직 끝나지 않았고, 오늘이거나 지난 일정이어야 시작할 수 있다. */
    private Schedule requireStartableSchedule(Long userId, Long scheduleId) {
        Long goalId = schedules.findGoalId(scheduleId)
                .orElseThrow(() -> new NotFoundException("일정을 찾을 수 없습니다."));
        goals.findByGoalIdAndUser_UserId(goalId, userId)
                .orElseThrow(() -> new NotFoundException("일정을 찾을 수 없습니다."));
        Schedule schedule = schedules.findById(scheduleId)
                .orElseThrow(() -> new NotFoundException("일정을 찾을 수 없습니다."));
        if (schedule.isCompleted()) {
            throw new ConflictException("이미 완료된 일정입니다.");
        }
        if (schedule.getDate().isAfter(StudyDate.today(clock))) {
            throw new ConflictException("미래 일정은 시작할 수 없습니다.");
        }
        return schedule;
    }

    private User requireGradedUser(Long userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
        if (user.getGrade() == null) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        return user;
    }

    /** 마지막으로 받은 줄의 (startedAt, sessionId). 이보다 뒤에 있는 줄부터 다음 페이지다. */
    private record Cursor(long startedAtMillis, String sessionId) {

        static String encode(StudySession last) {
            String raw = last.startedAt().toInstant().toEpochMilli() + "." + last.sessionId();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
        }

        static Cursor decode(String value) {
            try {
                String raw = new String(Base64.getUrlDecoder().decode(value), StandardCharsets.UTF_8);
                int dot = raw.indexOf('.');
                if (dot < 1 || dot == raw.length() - 1) {
                    throw new IllegalArgumentException();
                }
                return new Cursor(Long.parseLong(raw.substring(0, dot)), raw.substring(dot + 1));
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("cursor가 올바르지 않습니다.");
            }
        }

        boolean isBefore(StudySession session) {
            long millis = session.startedAt().toInstant().toEpochMilli();
            return millis > startedAtMillis
                    || (millis == startedAtMillis && session.sessionId().compareTo(sessionId) > 0);
        }
    }
}
