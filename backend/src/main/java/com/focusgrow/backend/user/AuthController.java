package com.focusgrow.backend.user;

import com.focusgrow.backend.user.dto.LoginRequest;
import com.focusgrow.backend.user.dto.LoginResponse;
import com.focusgrow.backend.user.dto.SignupRequest;
import com.focusgrow.backend.user.dto.SignupResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;

    public AuthController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/signup")
    public ResponseEntity<SignupResponse> signup(@RequestBody SignupRequest request) {
        var access = userService.signup(
                request.getLoginId(),
                request.getPassword()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new SignupResponse(access.user(), access.accessToken(), access.diagnosisToken()));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody LoginRequest request) {
        var access = userService.login(request.getLoginId(), request.getPassword());
        return ResponseEntity.ok(new LoginResponse(access.accessToken(), access.user(), access.diagnosisToken()));
    }
}
