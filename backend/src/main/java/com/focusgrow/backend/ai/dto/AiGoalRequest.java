package com.focusgrow.backend.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AiGoalRequest(
        @NotBlank
        @Size(max = 2000)
        String prompt,

        @NotBlank
        String grade
) {
}
