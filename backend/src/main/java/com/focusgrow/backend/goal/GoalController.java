package com.focusgrow.backend.goal;

import com.focusgrow.backend.goal.dto.GoalCreateRequest;
import com.focusgrow.backend.goal.dto.GoalDetailResponse;
import com.focusgrow.backend.goal.dto.GoalListResponse;
import com.focusgrow.backend.goal.dto.GoalResponse;
import com.focusgrow.backend.goal.dto.GoalUpdateRequest;
import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/goals")
public class GoalController {

    private final GoalService goalService;

    public GoalController(GoalService goalService) {
        this.goalService = goalService;
    }

    // 로그인한 사용자 ID는 Authorization: Bearer JWT 에서 @AuthUserId 로 받는다.

    @PostMapping
    public ResponseEntity<GoalResponse> createGoal(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestBody GoalCreateRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(create(userId, request));
    }

    @PostMapping("/category-plans")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public List<GoalResponse> createCategoryPlans(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestBody List<GoalCreateRequest> plans
    ) {
        if (plans.isEmpty() || plans.stream().anyMatch(plan -> plan == null || plan.getCategoryId() == null)) {
            throw new IllegalArgumentException("카테고리와 학습 목표를 입력해 주세요.");
        }
        return plans.stream().map(plan -> create(userId, plan)).toList();
    }

    private GoalResponse create(Long userId, GoalCreateRequest request) {
        Goal goal = goalService.createGoal(
                userId,
                request.getTitle(),
                request.getDescription(),
                request.getStartDate(),
                request.getEndDate(),
                request.getTotalAmount(),
                request.getUnit(),
                request.getSubjectId(),
                request.getCategoryId(),
                request.getExcludedDates()
        );
        return new GoalResponse(goal);
    }

    @GetMapping
    public ResponseEntity<List<GoalListResponse>> getGoals(
            @Parameter(hidden = true) @AuthUserId Long userId
    ) {
        List<GoalListResponse> goals = goalService.getGoals(userId).stream()
                .map(g -> new GoalListResponse(g, goalService.completedAmount(g.getGoalId())))
                .toList();
        return ResponseEntity.ok(goals);
    }

    @GetMapping("/{goalId}")
    public ResponseEntity<GoalDetailResponse> getGoal(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long goalId
    ) {
        return ResponseEntity.ok(new GoalDetailResponse(goalService.getGoal(userId, goalId), goalService.completedAmount(goalId)));
    }

    @PatchMapping("/{goalId}")
    public ResponseEntity<GoalDetailResponse> updateGoal(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long goalId,
            @RequestBody GoalUpdateRequest request
    ) {
        return ResponseEntity.ok(new GoalDetailResponse(goalService.updateGoal(userId, goalId, request), goalService.completedAmount(goalId)));
    }

    @DeleteMapping("/{goalId}")
    public ResponseEntity<Map<String, String>> deleteGoal(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long goalId
    ) {
        goalService.deleteGoal(userId, goalId);
        return ResponseEntity.ok(Map.of("message", "목표가 삭제되었습니다."));
    }

    @PatchMapping("/{goalId}/category-period")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateCategoryPeriod(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long goalId,
            @RequestBody CategoryPeriodRequest request
    ) {
        goalService.updateCategoryPeriod(userId, goalId, request.startDate(), request.endDate(), request.excludedDates());
    }

    public record CategoryPeriodRequest(LocalDate startDate, LocalDate endDate, Set<LocalDate> excludedDates) {}

    @DeleteMapping("/{goalId}/category-plan")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategoryPlan(@Parameter(hidden = true) @AuthUserId Long userId, @PathVariable Long goalId) {
        goalService.deleteCategoryPlan(userId, goalId);
    }

    @GetMapping("/categories/{categoryId}/today")
    public GoalService.CategoryProgress todayCategory(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable String categoryId
    ) {
        return goalService.todayCategory(userId, categoryId);
    }
}
