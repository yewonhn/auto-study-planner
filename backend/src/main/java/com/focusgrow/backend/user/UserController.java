package com.focusgrow.backend.user;

import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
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

    @GetMapping("/me")
    public ResponseEntity<UserMeResponse> me(@Parameter(hidden = true) @AuthUserId Long userId) {
        User user = userService.getUser(userId);
        return ResponseEntity.ok(new UserMeResponse(
                user.getUserId(), user.getLoginId(), user.getCharacterNickname(), user.getGrade(),
                user.getDiagnosisScore(), !user.isDiagnosisCompleted(), user.getCreatedAt()
        ));
    }

    /** 닉네임 변경. 규칙(한글/영문/숫자/공백 2~20자, 금칙어 금지)은 가입 때와 같다. */
    @PatchMapping("/me/nickname")
    public ResponseEntity<NicknameResponse> changeNickname(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestBody NicknameRequest request
    ) {
        User user = userService.changeNickname(userId, request.characterNickname());
        return ResponseEntity.ok(new NicknameResponse(user.getCharacterNickname()));
    }

    public record NicknameRequest(String characterNickname) {}

    public record NicknameResponse(String characterNickname) {}

    public record UserMeResponse(
            Long userId,
            String loginId,
            String characterNickname,
            User.Grade grade,
            Integer diagnosisScore,
            boolean diagnosisRequired,
            LocalDateTime createdAt
    ) {}
}
