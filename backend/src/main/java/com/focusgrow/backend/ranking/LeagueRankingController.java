package com.focusgrow.backend.ranking;

import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/rankings")
public class LeagueRankingController {

    private final LeagueRankingService service;

    public LeagueRankingController(LeagueRankingService service) {
        this.service = service;
    }

    /** limit 기본 10, 최대 50. 응답 필드는 프론트 LeagueRanking.js가 읽는 이름과 같다. */
    @GetMapping("/league")
    public ResponseEntity<LeagueRankingService.Ranking> league(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestParam(required = false) Integer limit
    ) {
        return ResponseEntity.ok(service.league(userId, limit));
    }
}
