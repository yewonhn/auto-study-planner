package com.focusgrow.backend.study;

import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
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

/** 실시간 공부 현황 API. 모든 요청에 Authorization: Bearer JWT 가 필요하다. */
@RestController
@RequestMapping("/api/study-sessions")
public class StudySessionController {

    private final StudyService service;
    private final java.time.Clock clock;

    public StudySessionController(StudyService service, java.time.Clock clock) {
        this.service = service;
        this.clock = clock;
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
}
