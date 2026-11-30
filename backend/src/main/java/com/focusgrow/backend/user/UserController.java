package com.focusgrow.backend.user;

import com.focusgrow.backend.user.dto.DiagnosisRequest;
import com.focusgrow.backend.user.dto.DiagnosisResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    // 임시: JWT 적용 전까지 X-User-Id 헤더로 사용자 구분 (없으면 1)
    // TODO: JWT 적용 시 토큰에서 userId를 꺼내도록 교체
    @GetMapping("/me")
    public ResponseEntity<UserMeResponse> me(
            @RequestHeader(value = "X-User-Id", defaultValue = "1") Long userId
    ) {
        User user = userService.getUser(userId);
        return ResponseEntity.ok(new UserMeResponse(
                user.getUserId(),
                user.getLoginId(),
                user.getNickname(),
                user.getGrade(),
                user.getDiagnosisScore(),
                user.getCreatedAt()
        ));
    }

    // 집중력 Test 제출. 다른 사용자의 결과를 덮어쓰지 않도록 헤더를 필수로 받는다.
    // TODO: JWT 적용 시 토큰에서 userId를 꺼내도록 교체
    @PostMapping("/me/diagnosis")
    public ResponseEntity<DiagnosisResponse> diagnose(
            @RequestHeader("X-User-Id") Long userId,
            @RequestBody DiagnosisRequest request
    ) {
        User user = userService.diagnose(userId, request.getNickname(), request.getAnswers());
        return ResponseEntity.ok(new DiagnosisResponse(user));
    }

    public record UserMeResponse(
            Long userId,
            String loginId,
            String nickname,
            Grade grade,
            Integer diagnosisScore,
            LocalDateTime createdAt
    ) {}
}
