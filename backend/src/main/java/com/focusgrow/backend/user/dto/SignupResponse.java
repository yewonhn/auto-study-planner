package com.focusgrow.backend.user.dto;

import com.focusgrow.backend.user.User;
import lombok.Getter;

@Getter
public class SignupResponse {

    private final Long userId;
    private final String loginId;

    public SignupResponse(User user) {
        this.userId = user.getUserId();
        this.loginId = user.getLoginId();
    }
}
