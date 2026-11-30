package com.focusgrow.backend.user.dto;

import com.focusgrow.backend.user.User;
import lombok.Getter;

@Getter
public class LoginResponse {

    private final String accessToken;
    private final UserInfo user;
    private final boolean diagnosisRequired;
    private final String diagnosisToken;

    public LoginResponse(String accessToken, User user, String diagnosisToken) {
        this.accessToken = accessToken;
        this.user = new UserInfo(user);
        this.diagnosisRequired = !user.isDiagnosisCompleted();
        this.diagnosisToken = diagnosisToken;
    }

    @Getter
    public static class UserInfo {
        private final Long userId;
        private final String nickname;
        private final User.Grade grade;
        private final String characterNickname;

        public UserInfo(User user) {
            this.userId = user.getUserId();
            this.nickname = user.getNickname();
            this.grade = user.getGrade();
            this.characterNickname = user.getCharacterNickname();
        }
    }
}
