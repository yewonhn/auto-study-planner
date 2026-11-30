package com.focusgrow.backend.user.dto;

import com.focusgrow.backend.user.Grade;
import com.focusgrow.backend.user.User;
import lombok.Getter;

@Getter
public class DiagnosisResponse {

    private final Long userId;
    private final String nickname;
    private final int score;
    private final Grade grade;

    public DiagnosisResponse(User user) {
        this.userId = user.getUserId();
        this.nickname = user.getNickname();
        this.score = user.getDiagnosisScore();
        this.grade = user.getGrade();
    }
}
