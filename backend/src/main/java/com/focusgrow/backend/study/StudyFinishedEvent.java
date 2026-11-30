package com.focusgrow.backend.study;

import java.time.OffsetDateTime;

/**
 * "공부 끝내기"로 공부 시간이 확정되면 서버가 한 번 발행하는 이벤트.
 * 일정에 공부 시간을 기록하거나 경험치를 올리는 쪽은 이 이벤트를 받아서 처리한다.
 *
 *   @EventListener
 *   public void onStudyFinished(StudyFinishedEvent event) { ... }
 *
 * scheduleId는 일정을 골라 시작한 경우에만 값이 있고, 자유 공부면 null이다(그때는 일정 기록을 건너뛴다).
 * 받는 쪽에서 예외가 나면 종료가 취소되고 공부 상태가 되살아나므로 사용자가 다시 종료할 수 있다.
 * 같은 공부가 두 번 발행되지는 않는다.
 */
public record StudyFinishedEvent(
        Long userId,
        String sessionId,
        Long scheduleId,
        OffsetDateTime startedAt,
        OffsetDateTime endedAt,
        long studySeconds
) {}
