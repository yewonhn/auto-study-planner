package com.focusgrow.backend;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class NicknameRuleApiTest {
    private static final String DIAGNOSIS = "/api/users/me/diagnosis";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void rejectsBadNicknamesButKeepsTheChanceToRetry() throws Exception {
        String token = signUpAndGetToken();
        // 욕설, 숫자·공백으로 숨긴 욕설, 운영자 사칭, 특수문자/이모지, 너무 짧음/긺, 초성만
        for (String bad : List.of("시발", "시 1 발", "관리자", "fuck you", "별★별", "토끼😀", "가",
                "가".repeat(21), "ㅅㅂㅅㅂ")) {
            http.perform(post(DIAGNOSIS).header("Authorization", "Bearer " + token)
                            .contentType(APPLICATION_JSON).content(diagnosis(bad)))
                    .andExpect(status().isBadRequest());
        }
        // 거절된 뒤에도 같은 계정이 정상 닉네임으로 다시 제출할 수 있다
        http.perform(post(DIAGNOSIS).header("Authorization", "Bearer " + token)
                        .contentType(APPLICATION_JSON).content(diagnosis("열공 토끼7")))
                .andExpect(status().isOk());
    }

    private String signUpAndGetToken() throws Exception {
        String loginId = "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("accessToken").asText();
    }

    private String diagnosis(String nickname) {
        return json.writeValueAsString(Map.of("answers", Collections.nCopies(20, 3), "characterNickname", nickname));
    }

    @Test
    void nicknameCanBeChangedWithTheSameRules() throws Exception {
        String token = signUpAndGetToken();
        // 설문 전에는 바꿀 수 없다
        http.perform(patch("/api/users/me/nickname").header("Authorization", "Bearer " + token)
                        .contentType(APPLICATION_JSON).content(json.writeValueAsString(Map.of("characterNickname", "새이름"))))
                .andExpect(status().isConflict());

        http.perform(post(DIAGNOSIS).header("Authorization", "Bearer " + token)
                        .contentType(APPLICATION_JSON).content(diagnosis("처음이름")))
                .andExpect(status().isOk());

        for (String bad : List.of("시발", "관리자", "별★별", "가", " ")) {
            http.perform(patch("/api/users/me/nickname").header("Authorization", "Bearer " + token)
                            .contentType(APPLICATION_JSON).content(json.writeValueAsString(Map.of("characterNickname", bad))))
                    .andExpect(status().isBadRequest());
        }
        http.perform(get("/api/users/me").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.characterNickname").value("처음이름"));

        http.perform(patch("/api/users/me/nickname").header("Authorization", "Bearer " + token)
                        .contentType(APPLICATION_JSON).content(json.writeValueAsString(Map.of("characterNickname", "  새 이름 "))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.characterNickname").value("새 이름"));
        http.perform(get("/api/users/me").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.characterNickname").value("새 이름"));
    }
}
