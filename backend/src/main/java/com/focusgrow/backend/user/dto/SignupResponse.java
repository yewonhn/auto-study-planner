package com.focusgrow.backend.user.dto;

import com.focusgrow.backend.user.User;
import lombok.Getter;

@Getter
public class SignupResponse {

    private final Long userId;
    private final String email;
    private final String nickname;
    private final String accessToken;
    private final boolean diagnosisRequired;
    private final String diagnosisToken;

    public SignupResponse(User user, String accessToken, String diagnosisToken) {
        this.userId = user.getUserId();
        this.email = user.getEmail();
        this.nickname = user.getNickname();
        this.accessToken = accessToken;
        this.diagnosisRequired = !user.isDiagnosisCompleted();
        this.diagnosisToken = diagnosisToken;
    }
}
