package com.focusgrow.backend.friend;

import com.focusgrow.backend.common.AuthUserId;
import com.focusgrow.backend.goal.dto.GoalResponse;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 같이하자 API. friendshipId는 /api/friends 목록에서 받은 친구 관계 ID다. */
@RestController
@RequestMapping("/api/friends/{friendshipId}/goals")
public class FriendGoalController {

    private final FriendGoalService service;

    public FriendGoalController(FriendGoalService service) {
        this.service = service;
    }

    /** 친구의 진행 중인 목표 목록(친구끼리만 볼 수 있다). */
    @GetMapping
    public FriendGoalListResponse list(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long friendshipId
    ) {
        return new FriendGoalListResponse(service.list(userId, friendshipId));
    }

    /** 같이하자: 친구의 목표를 내 목표로 가져온다. 응답은 새로 만들어진 내 목표다. */
    @PostMapping("/{goalId}/join")
    @ResponseStatus(HttpStatus.CREATED)
    public GoalResponse join(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long friendshipId,
            @PathVariable Long goalId,
            @RequestBody(required = false) JoinRequest request
    ) {
        Integer days = request == null ? null : request.days();
        return new GoalResponse(service.join(userId, friendshipId, goalId, days));
    }

    /** days를 비우면 친구의 마감일 그대로, 주면 시작일부터 days일로 정한다. */
    public record JoinRequest(Integer days) {}

    public record FriendGoalListResponse(List<FriendGoalService.FriendGoal> items) {}
}
