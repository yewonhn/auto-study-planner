package com.focusgrow.backend.user.dto;

import com.focusgrow.backend.user.User;
import lombok.Getter;

@Getter
public class LoginResponse {

    private final String accessToken;
    private final UserInfo user;
    private final boolean diagnosisRequired;

    public LoginResponse(String accessToken, User user) {
        this.accessToken = accessToken;
        this.user = new UserInfo(user);
        this.diagnosisRequired = !user.isDiagnosisCompleted();
    }

    @Getter
    public static class UserInfo {
        private final Long userId;
        private final String loginId;
        private final User.Grade grade;
        private final String characterNickname;

        public UserInfo(User user) {
            this.userId = user.getUserId();
            this.loginId = user.getLoginId();
            this.grade = user.getGrade();
            this.characterNickname = user.getCharacterNickname();
        }
    }
}
