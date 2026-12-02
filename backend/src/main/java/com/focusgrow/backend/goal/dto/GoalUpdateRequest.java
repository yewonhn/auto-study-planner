package com.focusgrow.backend.goal.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.Set;

@Getter
@NoArgsConstructor
public class GoalUpdateRequest {

    private String title;
    private String description;
    private LocalDate startDate;
    private LocalDate endDate;
    private Integer totalAmount;
    private String unit;
    private String status;
    private String subjectId;
    private String categoryId;
    private Set<LocalDate> excludedDates;

    public GoalUpdateRequest(LocalDate startDate, LocalDate endDate, Set<LocalDate> excludedDates) {
        this.startDate = startDate;
        this.endDate = endDate;
        this.excludedDates = excludedDates;
    }
}
