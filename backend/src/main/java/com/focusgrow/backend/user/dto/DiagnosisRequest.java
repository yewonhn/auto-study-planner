package com.focusgrow.backend.user.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
public class DiagnosisRequest {

    // 캐릭터 닉네임
    private String nickname;

    // 5문항 점수 (각 1~5)
    private List<Integer> answers;
}
