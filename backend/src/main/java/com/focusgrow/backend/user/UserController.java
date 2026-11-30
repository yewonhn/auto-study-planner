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
