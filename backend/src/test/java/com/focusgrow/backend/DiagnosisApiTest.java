package com.focusgrow.backend;

import com.focusgrow.backend.common.JwtService;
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

import java.time.Clock;
import java.util.ArrayList;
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
class DiagnosisApiTest {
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
    void assignsGradesAtEveryBoundary() throws Exception {
        var grades = Map.of(20, "BABY", 46, "BABY", 47, "CHILD", 73, "CHILD", 74, "ADULT", 100, "ADULT");
        for (var boundary : grades.entrySet()) {
            String token = signUp(newLoginId()).get("accessToken").asText();
            http.perform(post(DIAGNOSIS).header("Authorization", "Bearer " + token)
                            .contentType(APPLICATION_JSON).content(diagnosis(answersFor(boundary.getKey()), "새싹")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.score").value(boundary.getKey().intValue()))
                    .andExpect(jsonPath("$.grade").value(boundary.getValue()));
        }
    }

    @Test
    void diagnosisIsAcceptedOnlyOnceAndLoginShowsTheSavedGrade() throws Exception {
        String loginId = newLoginId();
        signUp(loginId);
        String loginResponse = http.perform(post("/api/auth/login")
                        .contentType(APPLICATION_JSON).content(loginBody(loginId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.diagnosisRequired").value(true))
                .andExpect(jsonPath("$.user.grade").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        String bearer = "Bearer " + json.readTree(loginResponse).get("accessToken").asText();

        http.perform(post(DIAGNOSIS).header("Authorization", bearer)
                        .contentType(APPLICATION_JSON).content(diagnosis(answersFor(100), "  새싹  ")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(100))
                .andExpect(jsonPath("$.grade").value("ADULT"))
                .andExpect(jsonPath("$.characterNickname").value("새싹"));

        // 재진단은 없다: 두 번째 제출은 거절되고 저장된 결과는 그대로다.
        http.perform(post(DIAGNOSIS).header("Authorization", bearer)
                        .contentType(APPLICATION_JSON).content(diagnosis(answersFor(20), "씨앗")))
                .andExpect(status().isConflict());
        http.perform(get("/api/users/me").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.loginId").value(loginId))
                .andExpect(jsonPath("$.grade").value("ADULT"))
                .andExpect(jsonPath("$.characterNickname").value("새싹"))
                .andExpect(jsonPath("$.diagnosisScore").value(100))
                .andExpect(jsonPath("$.diagnosisRequired").value(false))
                .andExpect(jsonPath("$.password").doesNotExist());
        http.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content(loginBody(loginId)))
                .andExpect(jsonPath("$.diagnosisRequired").value(false))
                .andExpect(jsonPath("$.user.grade").value("ADULT"))
                .andExpect(jsonPath("$.user.loginId").value(loginId))
                .andExpect(jsonPath("$.user.characterNickname").value("새싹"));
    }

    @Test
    void protectedEndpointsRejectMissingOrInvalidTokens() throws Exception {
        String valid = signUp(newLoginId()).get("accessToken").asText();
        String tampered = valid.substring(0, valid.length() - 2) + (valid.endsWith("AA") ? "BB" : "AA");
        String foreign = new JwtService("ffffffffffffffffffffffffffffffff", 60, Clock.systemUTC()).issue(1L);
        for (String path : List.of("/api/users/me", "/api/goals", "/api/schedules/today", "/api/records",
                "/api/character", "/api/character/history")) {
            http.perform(get(path)).andExpect(status().isUnauthorized());
            // 예전 방식(X-User-Id)은 더 이상 인증으로 인정하지 않는다.
            http.perform(get(path).header("X-User-Id", "1")).andExpect(status().isUnauthorized());
            http.perform(get(path).header("Authorization", "Bearer garbage")).andExpect(status().isUnauthorized());
            http.perform(get(path).header("Authorization", "Bearer " + tampered)).andExpect(status().isUnauthorized());
            http.perform(get(path).header("Authorization", "Bearer " + foreign)).andExpect(status().isUnauthorized());
            http.perform(get(path).header("Authorization", "Basic " + valid)).andExpect(status().isUnauthorized());
        }
        http.perform(post(DIAGNOSIS).contentType(APPLICATION_JSON).content(diagnosis(answersFor(20), "새싹")))
                .andExpect(status().isUnauthorized());
        http.perform(get("/api/users/me").header("Authorization", "Bearer " + valid))
                .andExpect(status().isOk());
        http.perform(get("/api/character").header("Authorization", "Bearer " + valid))
                .andExpect(status().isOk());
    }

    @Test
    void signupAndLoginResponsesNeverExposePassword() throws Exception {
        String loginId = newLoginId();
        http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.loginId").value(loginId))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.password").doesNotExist());
        http.perform(post("/api/auth/login").contentType(APPLICATION_JSON).content(loginBody(loginId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.password").doesNotExist());
        http.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", "wrongPass99"))))
                .andExpect(status().isUnauthorized());
        http.perform(post("/api/auth/login").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", "nobody999", "password", PASSWORD))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidAnswersAndNicknameCanBeCorrectedBeforeSubmission() throws Exception {
        String token = signUp(newLoginId()).get("accessToken").asText();
        var fractionalAnswer = new ArrayList<Number>(answersFor(20));
        fractionalAnswer.set(0, 1.5);
        var outOfRangeAnswer = new ArrayList<>(answersFor(20));
        outOfRangeAnswer.set(0, 6);
        for (String invalid : List.of(
                diagnosis(List.of(1), "새싹"),
                diagnosis(fractionalAnswer, "새싹"),
                diagnosis(outOfRangeAnswer, "새싹"),
                diagnosis(answersFor(20), " "))) {
            http.perform(post(DIAGNOSIS).header("Authorization", "Bearer " + token)
                            .contentType(APPLICATION_JSON).content(invalid))
                    .andExpect(status().isBadRequest());
        }
        http.perform(post(DIAGNOSIS).header("Authorization", "Bearer " + token)
                        .contentType(APPLICATION_JSON).content(diagnosis(answersFor(20), "새싹")))
                .andExpect(status().isOk());
    }

    @Test
    void signupRejectsInvalidLoginId() throws Exception {
        for (String bad : List.of("abcd", "1234", "ab1", "abcdefghij1234567890x1",
                "한글아이디12", "user_name1", "ab 12cd", "a@b.com1")) {
            http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("loginId", bad, "password", PASSWORD))))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void signupRejectsInvalidPassword() throws Exception {
        for (String bad : List.of("short1!", "x".repeat(31))) {
            http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                            .content(json.writeValueAsString(Map.of("loginId", newLoginId(), "password", bad))))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void signupAcceptsPasswordWithoutSpecialCharacter() throws Exception {
        http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", newLoginId(), "password", "abcd1234"))))
                .andExpect(status().isCreated());
    }

    @Test
    void duplicateLoginIdIsRejected() throws Exception {
        String loginId = newLoginId();
        signUp(loginId);
        http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isBadRequest());
    }

    private JsonNode signUp(String loginId) throws Exception {
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.diagnosisRequired").value(true))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response);
    }

    @Test
    void planningUsesStoredGradeAndRejectsClaimedIdentity() throws Exception {
        JsonNode signup = signUp(newLoginId());
        String access = "Bearer " + signup.get("accessToken").asText();
        // 진단 전에는 등급이 없어 목표를 만들 수 없다.
        http.perform(postGoal(access, "english", null)).andExpect(status().isForbidden());
        http.perform(post(DIAGNOSIS).header("Authorization", access)
                        .contentType(APPLICATION_JSON).content(diagnosis(answersFor(20), "seed")))
                .andExpect(status().isOk());

        JsonNode adult = accountAtGrade(100);
        http.perform(postGoal(access, "english", "exam").header("X-User-Id", adult.get("userId").asText()))
                .andExpect(status().isForbidden());
        http.perform(postGoal(access, "english", null)).andExpect(status().isCreated());
        http.perform(postGoal(access, "math", null)).andExpect(status().isConflict());
    }

    @Test
    void childCountsCompletedRowsAndAllowsAtMostThreeDistinctSubjects() throws Exception {
        JsonNode child = accountAtGrade(47);
        String access = "Bearer " + child.get("accessToken").asText();
        http.perform(postGoal(access, null, null)).andExpect(status().isBadRequest());
        http.perform(postGoal(access, "english", null)).andExpect(status().isCreated());
        String today = http.perform(get("/api/schedules/today").header("Authorization", access))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long scheduleId = json.readTree(today).get("schedules").get(0).get("scheduleId").asLong();
        http.perform(patch("/api/schedules/" + scheduleId + "/complete").header("Authorization", access))
                .andExpect(status().isOk());
        http.perform(postGoal(access, " ENGLISH ", null)).andExpect(status().isConflict());
        http.perform(postGoal(access, "math", null)).andExpect(status().isCreated());
        http.perform(postGoal(access, "history", null)).andExpect(status().isCreated());
        http.perform(postGoal(access, "science", null)).andExpect(status().isConflict());
        http.perform(get("/api/goals/categories/exam/today").header("Authorization", access))
                .andExpect(status().isForbidden());
    }

    @Test
    void adultCategoryUsesOnlyTodaysSchedulesForTheSignedInAccount() throws Exception {
        JsonNode adult = accountAtGrade(74);
        String access = "Bearer " + adult.get("accessToken").asText();
        http.perform(postGoal(access, "english", "exam")).andExpect(status().isCreated());
        http.perform(postGoal(access, "math", "exam")).andExpect(status().isCreated());
        http.perform(get("/api/goals/categories/exam/today").header("Authorization", access))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalCount").value(2))
                .andExpect(jsonPath("$.completedCount").value(0)).andExpect(jsonPath("$.completed").value(false));
        String otherAccess = "Bearer " + accountAtGrade(100).get("accessToken").asText();
        http.perform(get("/api/goals/categories/exam/today").header("Authorization", otherAccess))
                .andExpect(status().isNotFound());
    }

    @Test
    void changingBabyGoalDatesRollsBackWhenRedistributionWouldExceedLimit() throws Exception {
        JsonNode baby = accountAtGrade(46);
        String access = "Bearer " + baby.get("accessToken").asText();
        String firstGoal = http.perform(postGoal(access, null, null))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long firstGoalId = json.readTree(firstGoal).get("goalId").asLong();
        http.perform(post("/api/goals").header("Authorization", access).contentType(APPLICATION_JSON)
                        .content("""
                                {"title":"Other goal","startDate":"2026-10-28","endDate":"2026-10-28",
                                 "totalAmount":1,"unit":"page"}
                                """))
                .andExpect(status().isCreated());
        http.perform(patch("/api/goals/" + firstGoalId).header("Authorization", access)
                        .contentType(APPLICATION_JSON).content("""
                                {"endDate":"2026-10-28","totalAmount":2}
                                """))
                .andExpect(status().isConflict());
        http.perform(get("/api/goals/" + firstGoalId).header("Authorization", access))
                .andExpect(status().isOk()).andExpect(jsonPath("$.endDate").value("2026-10-27"))
                .andExpect(jsonPath("$.totalAmount").value(1));
    }

    private JsonNode accountAtGrade(int score) throws Exception {
        JsonNode signup = signUp(newLoginId());
        http.perform(post(DIAGNOSIS).header("Authorization", "Bearer " + signup.get("accessToken").asText())
                        .contentType(APPLICATION_JSON).content(diagnosis(answersFor(score), "seed")))
                .andExpect(status().isOk());
        return signup;
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder postGoal(
            String authorization, String subjectId, String categoryId
    ) {
        var body = new java.util.HashMap<String, Object>();
        body.put("title", "Study");
        body.put("startDate", "2026-10-27");
        body.put("endDate", "2026-10-27");
        body.put("totalAmount", 1);
        body.put("unit", "page");
        body.put("subjectId", subjectId);
        body.put("categoryId", categoryId);
        return post("/api/goals").header("Authorization", authorization)
                .contentType(APPLICATION_JSON).content(json.writeValueAsString(body));
    }

    private String loginBody(String loginId) {
        return json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD));
    }

    private String diagnosis(List<? extends Number> answers, String nickname) {
        return json.writeValueAsString(Map.of("answers", answers, "characterNickname", nickname));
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

    // 영문 1자 + 숫자: 아이디 규칙(영문+숫자 4~20자)을 만족한다.
    private String newLoginId() {
        return "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
    }
}
