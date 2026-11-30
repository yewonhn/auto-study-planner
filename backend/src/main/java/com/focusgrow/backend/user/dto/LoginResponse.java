package com.focusgrow.backend.user.dto;

import com.focusgrow.backend.user.Grade;
import com.focusgrow.backend.user.User;
import lombok.Getter;

@Getter
public class LoginResponse {

    private final String accessToken;
    private final UserInfo user;

    public LoginResponse(String accessToken, User user) {
        this.accessToken = accessToken;
        this.user = new UserInfo(user);
    }

    @Getter
    public static class UserInfo {
        private final Long userId;
        private final String loginId;
        private final String nickname; // 집중력 Test 전에는 null
        private final Grade grade;     // 집중력 Test 전에는 null

        public UserInfo(User user) {
            this.userId = user.getUserId();
            this.loginId = user.getLoginId();
            this.nickname = user.getNickname();
            this.grade = user.getGrade();
        }
    }
}
