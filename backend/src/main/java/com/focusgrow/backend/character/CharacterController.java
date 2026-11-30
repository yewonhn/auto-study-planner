package com.focusgrow.backend.character;

import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/character")
public class CharacterController {

    private final CharacterService service;

    public CharacterController(CharacterService service) {
        this.service = service;
    }

    /** experience는 지금까지 쌓은 전체 경험치, nextLevelExperience는 다음 레벨이 되는 전체 경험치다. */
    @GetMapping
    public ResponseEntity<CharacterResponse> getCharacter(
            @Parameter(hidden = true) @AuthUserId Long userId
    ) {
        UserCharacter character = service.get(userId);
        return ResponseEntity.ok(new CharacterResponse(
                character.getCharacterId(), character.getName(), character.getLevel(),
                character.getExperience(), ExpRule.nextLevelExperience(character.getLevel()),
                character.getTotalStudySeconds()));
    }

    // TODO: 성장 기록 저장 구현 후 실제 조회로 교체 (현재 임시 응답)
    @GetMapping("/history")
    public ResponseEntity<HistoryResponse> getHistory(
            @Parameter(hidden = true) @AuthUserId Long userId
    ) {
        return ResponseEntity.ok(new HistoryResponse(List.of(
                new HistoryItem("2026-10-01", 10, "일정 완료")
        )));
    }

    public record CharacterResponse(
            Long characterId, String name, Integer level, Integer experience,
            Integer nextLevelExperience, Long totalStudySeconds) {}

    public record HistoryItem(String date, Integer experience, String reason) {}

    public record HistoryResponse(List<HistoryItem> history) {}
}