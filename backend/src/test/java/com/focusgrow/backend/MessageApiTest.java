package com.focusgrow.backend;

import com.focusgrow.backend.message.MessageRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 계급별 쪽지바: 아기 차단, 어린이 동급, 성인 전체 열람. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class MessageApiTest {
    private static final String MESSAGES = "/api/messages";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private MessageRepository messageRepository;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
        messageRepository.deleteAll();
    }

    // 다른 테스트 클래스가 사용자 전체를 지울 때 쪽지가 남아 있으면 안 되므로 항상 비운다.
    @AfterEach
    void cleanUp() {
        messageRepository.deleteAll();
    }

    @Test
    void babyCannotReadOrWrite() throws Exception {
        String baby = accountAtGrade(46, "아기");
        http.perform(get(MESSAGES).header("Authorization", baby)).andExpect(status().isForbidden());
        http.perform(post(MESSAGES).header("Authorization", baby)
                        .contentType(APPLICATION_JSON).content(body("안녕")))
                .andExpect(status().isForbidden());
    }

    @Test
    void accountWithoutDiagnosisIsForbidden() throws Exception {
        String bearer = "Bearer " + signUp().get("accessToken").asText();
        http.perform(get(MESSAGES).header("Authorization", bearer)).andExpect(status().isForbidden());
        http.perform(post(MESSAGES).header("Authorization", bearer)
                        .contentType(APPLICATION_JSON).content(body("안녕")))
                .andExpect(status().isForbidden());
    }

    @Test
    void missingOrInvalidTokenIsUnauthorized() throws Exception {
        http.perform(get(MESSAGES)).andExpect(status().isUnauthorized());
        http.perform(post(MESSAGES).contentType(APPLICATION_JSON).content(body("안녕")))
                .andExpect(status().isUnauthorized());
        http.perform(get(MESSAGES).header("Authorization", "Bearer garbage")).andExpect(status().isUnauthorized());
        http.perform(get(MESSAGES).header("X-User-Id", "1")).andExpect(status().isUnauthorized());
    }

    @Test
    void childSeesOnlyChildMessages() throws Exception {
        String childA = accountAtGrade(47, "어린이A");
        String childB = accountAtGrade(60, "어린이B");
        String adult = accountAtGrade(100, "성인");

        write(childA, "오늘 분량 다 채웠어요!");
        write(adult, "토익 3개월 챌린지 함께 완주해요!");

        // 어린이 B에게는 어린이 쪽지만 보이고, 성인 쪽지는 보이지 않는다.
        http.perform(get(MESSAGES).header("Authorization", childB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(1))
                .andExpect(jsonPath("$.messages[0].content").value("오늘 분량 다 채웠어요!"))
                .andExpect(jsonPath("$.messages[0].authorGrade").value("CHILD"))
                .andExpect(jsonPath("$.messages[0].authorNickname").value("어린이A"))
                .andExpect(jsonPath("$.messages[0].mine").value(false))
                .andExpect(jsonPath("$.hasMore").value(false));
        // 작성자 본인에게는 mine=true
        http.perform(get(MESSAGES).header("Authorization", childA))
                .andExpect(jsonPath("$.messages[0].mine").value(true));
    }

    @Test
    void adultSeesChildAndAdultMessagesNewestFirst() throws Exception {
        String child = accountAtGrade(47, "어린이");
        String adult = accountAtGrade(100, "성인");

        write(child, "어린이 쪽지");
        write(adult, "성인 쪽지");

        http.perform(get(MESSAGES).header("Authorization", adult))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(2))
                .andExpect(jsonPath("$.messages[0].content").value("성인 쪽지"))
                .andExpect(jsonPath("$.messages[0].authorGrade").value("ADULT"))
                .andExpect(jsonPath("$.messages[1].content").value("어린이 쪽지"))
                .andExpect(jsonPath("$.messages[1].authorGrade").value("CHILD"));
    }

    @Test
    void contentIsTrimmedAndValidated() throws Exception {
        String child = accountAtGrade(47, "어린이");

        http.perform(post(MESSAGES).header("Authorization", child)
                        .contentType(APPLICATION_JSON).content(body("   응원해요 🌱  ")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.content").value("응원해요 🌱"))
                .andExpect(jsonPath("$.authorGrade").value("CHILD"))
                .andExpect(jsonPath("$.mine").value(true));

        for (String bad : List.of("", "   ")) {
            http.perform(post(MESSAGES).header("Authorization", child)
                            .contentType(APPLICATION_JSON).content(body(bad)))
                    .andExpect(status().isBadRequest());
        }
        http.perform(post(MESSAGES).header("Authorization", child)
                        .contentType(APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        http.perform(post(MESSAGES).header("Authorization", child)
                        .contentType(APPLICATION_JSON).content(body("가".repeat(201))))
                .andExpect(status().isBadRequest());
        http.perform(post(MESSAGES).header("Authorization", child)
                        .contentType(APPLICATION_JSON).content(body("가".repeat(200))))
                .andExpect(status().isCreated());
    }

    @Test
    void listIsPagedWithBeforeId() throws Exception {
        String child = accountAtGrade(47, "어린이");
        for (int i = 1; i <= 5; i++) {
            write(child, "쪽지" + i);
        }

        String first = http.perform(get(MESSAGES + "?limit=2").header("Authorization", child))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(2))
                .andExpect(jsonPath("$.messages[0].content").value("쪽지5"))
                .andExpect(jsonPath("$.messages[1].content").value("쪽지4"))
                .andExpect(jsonPath("$.hasMore").value(true))
                .andReturn().getResponse().getContentAsString();
        long next = json.readTree(first).get("nextBeforeId").asLong();

        http.perform(get(MESSAGES + "?limit=10&beforeId=" + next).header("Authorization", child))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(3))
                .andExpect(jsonPath("$.messages[0].content").value("쪽지3"))
                .andExpect(jsonPath("$.messages[2].content").value("쪽지1"))
                .andExpect(jsonPath("$.hasMore").value(false))
                .andExpect(jsonPath("$.nextBeforeId").doesNotExist());

        for (String badQuery : List.of("?limit=0", "?limit=101", "?beforeId=0", "?limit=abc", "?beforeId=abc")) {
            http.perform(get(MESSAGES + badQuery).header("Authorization", child))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void responsesDoNotExposeLoginIdOrPassword() throws Exception {
        String child = accountAtGrade(47, "어린이");
        write(child, "안녕하세요");
        http.perform(get(MESSAGES).header("Authorization", child))
                .andExpect(jsonPath("$.messages[0].loginId").doesNotExist())
                .andExpect(jsonPath("$.messages[0].password").doesNotExist())
                .andExpect(jsonPath("$.messages[0].userId").doesNotExist());
    }

    private void write(String bearer, String content) throws Exception {
        http.perform(post(MESSAGES).header("Authorization", bearer)
                        .contentType(APPLICATION_JSON).content(body(content)))
                .andExpect(status().isCreated());
    }

    private String body(String content) {
        return json.writeValueAsString(Map.of("content", content));
    }

    private JsonNode signUp() throws Exception {
        String loginId = "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response);
    }

    /** 가입 후 집중력 Test를 해당 점수로 제출하고 Bearer 헤더 값을 돌려준다. */
    private String accountAtGrade(int score, String characterNickname) throws Exception {
        String bearer = "Bearer " + signUp().get("accessToken").asText();
        http.perform(post("/api/users/me/diagnosis").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "answers", answersFor(score), "characterNickname", characterNickname))))
                .andExpect(status().isOk());
        return bearer;
    }

    private List<Integer> answersFor(int score) {
        var answers = new ArrayList<>(Collections.nCopies(20, 1));
        int extra = score - 20;
        for (int i = 0; extra > 0; i++) {
            int increment = Math.min(4, extra);
            answers.set(i, 1 + increment);
            extra -= increment;
        }
        return answers;
    }
}
