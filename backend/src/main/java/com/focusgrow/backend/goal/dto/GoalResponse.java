package com.focusgrow.backend.goal.dto;

import com.focusgrow.backend.goal.Goal;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;
import java.time.temporal.ChronoUnit;

@Getter
public class GoalResponse {

    private final Long goalId;
    private final String title;
    private final LocalDate startDate;
    private final LocalDate endDate;
    private final Integer totalAmount;
    private final String unit;
    private final Integer dailyAmount;
    private final String status;
    private final String subjectId;
    private final String categoryId;
    private final List<LocalDate> excludedDates;

    public GoalResponse(Goal goal) {
        this.goalId = goal.getGoalId();
        this.title = goal.getTitle();
        this.startDate = goal.getStartDate();
        this.endDate = goal.getEndDate();
        this.totalAmount = goal.getTotalAmount();
        this.unit = goal.getUnit();
        this.dailyAmount = calculateDailyAmount(goal);
        this.status = goal.getStatus();
        this.subjectId = goal.getSubjectId();
        this.categoryId = goal.getCategoryId();
        this.excludedDates = goal.getExcludedDates().stream().sorted().toList();
    }

    // 시작일~종료일(양 끝 포함) 일수로 나눠 올림
    private static int calculateDailyAmount(Goal goal) {
        long days = ChronoUnit.DAYS.between(goal.getStartDate(), goal.getEndDate()) + 1 - goal.getExcludedDates().size();
        if (days <= 0) {
            return goal.getTotalAmount();
        }
        return (int) Math.ceil((double) goal.getTotalAmount() / days);
    }
}
