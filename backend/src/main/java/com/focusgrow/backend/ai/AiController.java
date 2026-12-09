package com.focusgrow.backend.ai;

import com.focusgrow.backend.ai.dto.AiGoalRequest;
import com.focusgrow.backend.ai.dto.AiGoalResponse;
import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final AiService aiService;

    public AiController(AiService aiService) {
        this.aiService = aiService;
    }

    @PostMapping("/goals/analyze")
    public AiGoalResponse analyzeGoal(
            @Parameter(hidden = true)
            @AuthUserId Long userId,

            @Valid @RequestBody AiGoalRequest request
    ) {
        return aiService.analyze(request);
    }
}
