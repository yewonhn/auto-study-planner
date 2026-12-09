package com.focusgrow.backend.study;

import com.focusgrow.backend.common.AuthUserId;
import com.focusgrow.backend.friend.FriendshipRepository;
import io.swagger.v3.oas.annotations.Parameter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** 실시간 공부 현황 API. 모든 요청에 Authorization: Bearer JWT 가 필요하다. */
@RestController
@RequestMapping("/api/study-sessions")
public class StudySessionController {

    private static final Logger log = LoggerFactory.getLogger(StudySessionController.class);

    private final StudyService service;
    private final java.time.Clock clock;
    private final StudyLiveBroadcaster broadcaster;
    private final StudyLiveTicketService tickets;
    private final FriendshipRepository friendships;

    public StudySessionController(
            StudyService service, java.time.Clock clock,
            StudyLiveBroadcaster broadcaster, StudyLiveTicketService tickets,
            FriendshipRepository friendships
    ) {
        this.service = service;
        this.clock = clock;
        this.broadcaster = broadcaster;
        this.tickets = tickets;
        this.friendships = friendships;
    }

    @PostMapping("/start")
    public ResponseEntity<StartResponse> start(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestBody(required = false) StartRequest request
    ) {
        var started = service.start(userId,
                request == null ? null : request.pledge(),
                request == null ? null : request.scheduleId());
        StudySession session = started.session();
        if (started.created()) {
            announce(StudyLiveEvent.Type.STARTED, session.sessionId());
        }
        StartResponse body = new StartResponse(
                session.sessionId(), session.characterNickname(), session.grade().name(),
                session.pledge(), session.startedAt(), OffsetDateTime.now(clock),
                session.scheduleId(), session.scheduleTitle());
        return ResponseEntity.status(started.created() ? HttpStatus.CREATED : HttpStatus.OK).body(body);
    }

    @PostMapping("/heartbeat")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void heartbeat(@Parameter(hidden = true) @AuthUserId Long userId) {
        service.heartbeat(userId);
    }

    @PostMapping("/stop")
    public StopResponse stop(@Parameter(hidden = true) @AuthUserId Long userId) {
        StudyService.Stopped stopped = service.stop(userId);
        announce(StudyLiveEvent.Type.STOPPED, stopped.session().sessionId());
        return new StopResponse(
                stopped.session().sessionId(), stopped.session().startedAt(),
                stopped.endedAt(), stopped.studySeconds(),
                stopped.session().scheduleId(), stopped.session().scheduleTitle());
    }

    @GetMapping("/live")
    public LiveResponse live(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) String cursor
    ) {
        StudyService.LivePage page = service.live(userId, limit, cursor);
        List<LiveItem> items = page.items().stream()
                .map(s -> new LiveItem(s.sessionId(), s.characterNickname(), s.pledge(), s.startedAt(),
                        s.userId().equals(userId)))
                .toList();
        return new LiveResponse(page.serverTime(), page.totalCount(), items, page.nextCursor());
    }

    /** 내 수락된 친구 중 현재 공부 중인 사람 전체. TOP 10과 별도이며 개인정보를 추가로 노출하지 않는다. */
    @GetMapping("/live/friends")
    public FriendLiveResponse liveFriends(@Parameter(hidden = true) @AuthUserId Long userId) {
        Set<Long> friendIds = friendships.findFriends(userId).stream()
                .map(f -> f.otherOf(userId).getUserId())
                .collect(Collectors.toSet());
        StudyService.LivePage page = service.liveFriends(userId, friendIds);
        List<FriendLiveItem> items = page.items().stream()
                .map(s -> new FriendLiveItem(s.sessionId(), s.characterNickname(), s.pledge(), s.startedAt(),
                        false, s.grade() == null ? null : s.grade().name()))
                .toList();
        return new FriendLiveResponse(page.serverTime(), page.totalCount(), items, page.nextCursor());
    }

    /** WebSocket 접속용 티켓(60초 유효). 접속 주소 뒤에 ?ticket=값 으로 붙인다. */
    @PostMapping("/live-ticket")
    public LiveTicketResponse liveTicket(@Parameter(hidden = true) @AuthUserId Long userId) {
        return new LiveTicketResponse(tickets.issue(userId), 60);
    }

    /** 알림 전송이 실패해도(예: Redis 장애) 공부 시작/종료 자체는 성공해야 한다. 화면은 주기적으로도 조회한다. */
    private void announce(StudyLiveEvent.Type type, String sessionId) {
        try {
            broadcaster.publish(new StudyLiveEvent(type, sessionId, clock.millis()));
        } catch (RuntimeException e) {
            log.warn("실시간 알림 전송에 실패했습니다: {}", e.toString());
        }
    }

    public record LiveTicketResponse(String ticket, int expiresInSeconds) {}

    public record StartRequest(String pledge, Long scheduleId) {}

    public record StartResponse(
            String sessionId, String characterNickname, String grade,
            String pledge, OffsetDateTime startedAt, OffsetDateTime serverTime,
            Long scheduleId, String scheduleTitle) {}

    /** 일정을 골라 시작했다면 scheduleId/scheduleTitle이 함께 온다(자유 공부면 null). */
    public record StopResponse(
            String sessionId, OffsetDateTime startedAt, OffsetDateTime endedAt, long studySeconds,
            Long scheduleId, String scheduleTitle) {}

    /** 로그인 아이디와 사용자 번호는 내보내지 않는다. 내 줄은 mine 으로 구분한다. */
    public record LiveItem(String sessionId, String characterNickname, String pledge, OffsetDateTime startedAt, boolean mine) {}

    public record LiveResponse(OffsetDateTime serverTime, int totalCount, List<LiveItem> items, String nextCursor) {}

    /** 친구 목록용: LiveItem과 같은 필드에 계급(grade: BABY/CHILD/ADULT)만 더했다. */
    public record FriendLiveItem(String sessionId, String characterNickname, String pledge,
                                 OffsetDateTime startedAt, boolean mine, String grade) {}

    public record FriendLiveResponse(OffsetDateTime serverTime, int totalCount, List<FriendLiveItem> items, String nextCursor) {}
}
