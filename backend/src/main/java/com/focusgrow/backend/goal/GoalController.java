package com.focusgrow.backend.goal;

import com.focusgrow.backend.goal.dto.GoalCreateRequest;
import com.focusgrow.backend.goal.dto.GoalDetailResponse;
import com.focusgrow.backend.goal.dto.GoalListResponse;
import com.focusgrow.backend.goal.dto.GoalResponse;
import com.focusgrow.backend.goal.dto.GoalUpdateRequest;
import com.focusgrow.backend.user.UserService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/goals")
public class GoalController {

    private final GoalService goalService;
    private final UserService users;

    public GoalController(GoalService goalService, UserService users) {
        this.goalService = goalService;
        this.users = users;
    }

    // 개발 전용 사용자 헤더. 실제 인증(JWT)은 별도 구현 대상이다.
    // TODO: JWT 적용 시 토큰에서 userId를 꺼내도록 교체

    @PostMapping
    public ResponseEntity<GoalResponse> createGoal(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @RequestBody GoalCreateRequest request
    ) {
        Goal goal = goalService.createGoal(
                users.requireAccessUserId(authorization),
                request.getTitle(),
                request.getDescription(),
                request.getStartDate(),
                request.getEndDate(),
                request.getTotalAmount(),
                request.getUnit(),
                request.getSubjectId(),
                request.getCategoryId()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(new GoalResponse(goal));
    }

    @GetMapping
    public ResponseEntity<List<GoalListResponse>> getGoals(
            @RequestHeader(value = "X-User-Id") Long userId
    ) {
        List<GoalListResponse> goals = goalService.getGoals(userId).stream()
                .map(g -> new GoalListResponse(g, goalService.completedAmount(g.getGoalId())))
                .toList();
        return ResponseEntity.ok(goals);
    }

    @GetMapping("/{goalId}")
    public ResponseEntity<GoalDetailResponse> getGoal(
            @RequestHeader(value = "X-User-Id") Long userId,
            @PathVariable Long goalId
    ) {
        return ResponseEntity.ok(new GoalDetailResponse(goalService.getGoal(userId, goalId), goalService.completedAmount(goalId)));
    }

    @PatchMapping("/{goalId}")
    public ResponseEntity<GoalDetailResponse> updateGoal(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @PathVariable Long goalId,
            @RequestBody GoalUpdateRequest request
    ) {
        Long userId = users.requireAccessUserId(authorization);
        return ResponseEntity.ok(new GoalDetailResponse(goalService.updateGoal(userId, goalId, request), goalService.completedAmount(goalId)));
    }

    @DeleteMapping("/{goalId}")
    public ResponseEntity<Map<String, String>> deleteGoal(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @PathVariable Long goalId
    ) {
        goalService.deleteGoal(users.requireAccessUserId(authorization), goalId);
        return ResponseEntity.ok(Map.of("message", "목표가 삭제되었습니다."));
    }

    @GetMapping("/categories/{categoryId}/today")
    public GoalService.CategoryProgress todayCategory(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @PathVariable String categoryId
    ) {
        return goalService.todayCategory(users.requireAccessUserId(authorization), categoryId);
    }
}
