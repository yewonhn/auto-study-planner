package com.focusgrow.backend.user.dto;

import com.focusgrow.backend.user.User;
import lombok.Getter;

@Getter
public class SignupResponse {

    private final Long userId;
    private final String loginId;
    private final String accessToken;
    private final boolean diagnosisRequired;
    private final String diagnosisToken;

    public SignupResponse(User user, String accessToken, String diagnosisToken) {
        this.userId = user.getUserId();
        this.loginId = user.getLoginId();
        this.accessToken = accessToken;
        this.diagnosisRequired = !user.isDiagnosisCompleted();
        this.diagnosisToken = diagnosisToken;
    }
}
