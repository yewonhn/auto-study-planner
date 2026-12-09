package com.focusgrow.backend.ai.dto;

import java.util.List;

public record AiGoalResponse(
        String category,
        List<GoalItem> goals,
        String startDate,
        String endDate,
        List<String> excludedDates,
        List<String> missingFields,
        String clarificationQuestion,
        boolean complete
) {
    public record GoalItem(
            String subject,
            String name,
            Integer amount,
            String unit
    ) {
    }
}
