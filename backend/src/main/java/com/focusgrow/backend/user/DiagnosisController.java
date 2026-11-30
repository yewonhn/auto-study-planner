package com.focusgrow.backend.user;

import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/users/me/diagnosis")
public class DiagnosisController {

    private final UserService userService;

    public DiagnosisController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping
    public DiagnosisResponse submit(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
            @RequestBody DiagnosisRequest request
    ) {
        User user = userService.submitDiagnosis(
                UserService.bearerToken(authorization), request.answers(), request.characterNickname());
        return new DiagnosisResponse(user.getDiagnosisScore(), user.getGrade(), user.getCharacterNickname());
    }

    public record DiagnosisRequest(List<BigDecimal> answers, String characterNickname) {}

    public record DiagnosisResponse(int score, User.Grade grade, String characterNickname) {}
}
