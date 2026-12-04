package com.focusgrow.backend;

import com.focusgrow.backend.goal.GoalRepository;
import com.focusgrow.backend.records.StudyRecordRepository;
import com.focusgrow.backend.schedule.ScheduleRepository;
import com.focusgrow.backend.study.InMemoryStudyPresenceStore;
import com.focusgrow.backend.study.StudyFinishedEvent;
import com.focusgrow.backend.study.FinishedStudySessionRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 실시간 공부 현황: 시작·생존 신호·종료·목록. 모든 등급이 서로의 목록을 본다. */
@ActiveProfiles("demo")
@SpringBootTest
@org.springframework.test.context.TestPropertySource(properties = "focusgrow.exp.seconds-per-100-exp=60")
@RecordApplicationEvents
@Import(PlanningIntegrationTest.FixedTime.class)
class StudySessionApiTest {
    private static final String BASE = "/api/study-sessions";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private InMemoryStudyPresenceStore store;
    @Autowired
    private ApplicationEvents events;
    @Autowired
    private StudyRecordRepository records;
    @Autowired
    private FinishedStudySessionRepository sessionRecords;
    @Autowired
    private ScheduleRepository schedules;
    @Autowired
    private GoalRepository goals;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
        store.clear();
    }

    // 저장소는 서버가 켜져 있는 동안 계속 살아 있으므로 다른 테스트에 남지 않게 비운다.
    @AfterEach
    void cleanUp() {
        store.clear();
        records.deleteAll();
        schedules.deleteAll();
        goals.deleteAll();
    }

    @Test
    void startReturnsTheSessionAndIsIdempotent() throws Exception {
        String child = accountAtGrade(47, "어린이");

        String first = http.perform(post(BASE + "/start").header("Authorization", child)
                        .contentType(APPLICATION_JSON).content(pledge("  오늘은 영단어 50개  ")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.pledge").value("오늘은 영단어 50개"))
                .andExpect(jsonPath("$.characterNickname").value("어린이"))
                .andExpect(jsonPath("$.grade").value("CHILD"))
                .andExpect(jsonPath("$.startedAt").exists())
                .andExpect(jsonPath("$.serverTime").exists())
                .andReturn().getResponse().getContentAsString();
        String sessionId = json.readTree(first).get("sessionId").asText();

        // 이미 공부 중이면 새로 만들지 않고 같은 세션을 돌려준다(앱을 다시 켰을 때 이어가기).
        http.perform(post(BASE + "/start").header("Authorization", child)
                        .contentType(APPLICATION_JSON).content(pledge("다른 각오")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionId").value(sessionId))
                .andExpect(jsonPath("$.pledge").value("오늘은 영단어 50개"));
    }

    @Test
    void startWorksWithoutABodyAndWithABlankPledge() throws Exception {
        String child = accountAtGrade(47, "어린이");
        http.perform(post(BASE + "/start").header("Authorization", child))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.pledge").value(""));
    }

    @Test
    void pledgeLongerThan30CharactersIsRejected() throws Exception {
        String child = accountAtGrade(47, "어린이");
        http.perform(post(BASE + "/start").header("Authorization", child)
                        .contentType(APPLICATION_JSON).content(pledge("가".repeat(31))))
                .andExpect(status().isBadRequest());
        http.perform(post(BASE + "/start").header("Authorization", child)
                        .contentType(APPLICATION_JSON).content(pledge("가".repeat(30))))
                .andExpect(status().isCreated());
    }

    @Test
    void heartbeatNeedsARunningSession() throws Exception {
        String child = accountAtGrade(47, "어린이");
        http.perform(post(BASE + "/heartbeat").header("Authorization", child))
                .andExpect(status().isNotFound());

        start(child, "시작");
        http.perform(post(BASE + "/heartbeat").header("Authorization", child))
                .andExpect(status().isNoContent());
    }

    @Test
    void stopReturnsStudySecondsAndRemovesTheSessionFromTheList() throws Exception {
        String child = accountAtGrade(47, "어린이");
        String sessionId = start(child, "시작");

        // 테스트 시계는 멈춰 있어서 공부 시간은 0초다.
        http.perform(post(BASE + "/stop").header("Authorization", child))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionId").value(sessionId))
                .andExpect(jsonPath("$.studySeconds").value(0))
                .andExpect(jsonPath("$.startedAt").exists())
                .andExpect(jsonPath("$.endedAt").exists());

        http.perform(get(BASE + "/live").header("Authorization", child))
                .andExpect(jsonPath("$.totalCount").value(0))
                .andExpect(jsonPath("$.items.length()").value(0));
        http.perform(post(BASE + "/stop").header("Authorization", child))
                .andExpect(status().isNotFound());
    }

    @Test
    void everyGradeSeesEveryGradesSessions() throws Exception {
        String baby = accountAtGrade(46, "아기");
        String child = accountAtGrade(47, "어린이");
        String adult = accountAtGrade(100, "성인");
        start(baby, "아기 각오");
        start(child, "어린이 각오");
        start(adult, "성인 각오");

        for (String viewer : List.of(baby, child, adult)) {
            String body = http.perform(get(BASE + "/live").header("Authorization", viewer))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.totalCount").value(3))
                    .andExpect(jsonPath("$.items.length()").value(3))
                    .andExpect(jsonPath("$.serverTime").exists())
                    .andExpect(jsonPath("$.nextCursor").doesNotExist())
                    .andReturn().getResponse().getContentAsString();

            Set<String> nicknames = new HashSet<>();
            int mine = 0;
            for (JsonNode item : json.readTree(body).get("items")) {
                nicknames.add(item.get("characterNickname").asText());
                if (item.get("mine").asBoolean()) {
                    mine++;
                }
                assertFalse(item.has("loginId"));
                assertFalse(item.has("userId"));
                assertFalse(item.has("password"));
                assertNotNull(item.get("startedAt"));
            }
            assertEquals(Set.of("아기", "어린이", "성인"), nicknames);
            assertEquals(1, mine);
        }
    }

    @Test
    void startWithAScheduleRemembersItAndStopReturnsItWithTheStudyTime() throws Exception {
        String adult = accountAtGrade(100, "성인");
        long goalId = createGoal(adult, "토익 공부");
        long scheduleId = todayScheduleId(adult);

        http.perform(post(BASE + "/start").header("Authorization", adult)
                        .contentType(APPLICATION_JSON).content(startBody("오늘 분량 끝내기", scheduleId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.scheduleId").value(scheduleId))
                .andExpect(jsonPath("$.scheduleTitle").value("토익 공부"));

        // 다른 사람에게 보이는 목록에는 어떤 일정을 하는지 나가지 않는다.
        http.perform(get(BASE + "/live").header("Authorization", adult))
                .andExpect(jsonPath("$.items[0].scheduleId").doesNotExist())
                .andExpect(jsonPath("$.items[0].scheduleTitle").doesNotExist());

        http.perform(post(BASE + "/stop").header("Authorization", adult))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scheduleId").value(scheduleId))
                .andExpect(jsonPath("$.scheduleTitle").value("토익 공부"))
                .andExpect(jsonPath("$.studySeconds").value(0));

        // 일정 기록·경험치를 처리하는 쪽이 받는 이벤트가 정확히 한 번 나간다.
        List<StudyFinishedEvent> finished = events.stream(StudyFinishedEvent.class).toList();
        assertEquals(1, finished.size());
        assertEquals(scheduleId, finished.getFirst().scheduleId());
        assertEquals(0L, finished.getFirst().studySeconds());
        assertEquals(scheduleId, sessionRecords.findById(finished.getFirst().sessionId()).orElseThrow().getScheduleId());
        assertTrue(goalId > 0);
    }

    @Test
    void finishedSecondsAccumulateAndLegacyCompletionDoesNotCountThemAgain() throws Exception {
        String adult = accountAtGrade(100, "성인");
        createGoal(adult, "토익 공부");
        long scheduleId = todayScheduleId(adult);
        start(adult, "자유 공부");
        http.perform(post(BASE + "/stop").header("Authorization", adult)).andExpect(status().isOk());
        long userId = events.stream(StudyFinishedEvent.class).findFirst().orElseThrow().userId();
        var end = java.time.OffsetDateTime.now();
        var first = new StudyFinishedEvent(userId, "s_" + UUID.randomUUID(), scheduleId, end.minusSeconds(30), end, 30);
        var second = new StudyFinishedEvent(userId, "s_" + UUID.randomUUID(), scheduleId, end.minusSeconds(30), end, 30);
        context.publishEvent(first);
        context.publishEvent(first);
        http.perform(get("/api/character").header("Authorization", adult))
                .andExpect(jsonPath("$.experience").value(50));
        http.perform(patch("/api/schedules/" + scheduleId + "/complete").header("Authorization", adult)
                        .contentType(APPLICATION_JSON).content("{\"studyTime\":1}"))
                .andExpect(status().isOk());
        context.publishEvent(second);
        http.perform(get("/api/records").header("Authorization", adult))
                .andExpect(jsonPath("$.totalStudyTime").value(1));
        http.perform(get("/api/character").header("Authorization", adult))
                .andExpect(jsonPath("$.experience").value(100))
                .andExpect(jsonPath("$.level").value(2));
    }

    @Test
    void freeStudyHasNoScheduleInTheStopResponseOrTheEvent() throws Exception {
        String child = accountAtGrade(47, "어린이");
        start(child, "자유 공부");

        http.perform(post(BASE + "/stop").header("Authorization", child))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scheduleId").doesNotExist());

        List<StudyFinishedEvent> finished = events.stream(StudyFinishedEvent.class).toList();
        assertEquals(1, finished.size());
        assertNull(finished.getFirst().scheduleId());
    }

    @Test
    void anotherUsersOrUnknownScheduleIsNotFound() throws Exception {
        String owner = accountAtGrade(100, "주인");
        String other = accountAtGrade(100, "다른사람");
        createGoal(owner, "토익 공부");
        long scheduleId = todayScheduleId(owner);

        http.perform(post(BASE + "/start").header("Authorization", other)
                        .contentType(APPLICATION_JSON).content(startBody("각오", scheduleId)))
                .andExpect(status().isNotFound());
        http.perform(post(BASE + "/start").header("Authorization", other)
                        .contentType(APPLICATION_JSON).content(startBody("각오", 999_999_999L)))
                .andExpect(status().isNotFound());
        http.perform(get(BASE + "/live").header("Authorization", other))
                .andExpect(jsonPath("$.totalCount").value(0));
    }

    @Test
    void completedOrFutureScheduleCannotBeStarted() throws Exception {
        String adult = accountAtGrade(100, "성인");
        long goalId = createGoal(adult, "토익 공부");
        long today = todayScheduleId(adult);
        String scheduleJson = http.perform(get("/api/schedules/goal/" + goalId).header("Authorization", adult))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long future = json.readTree(scheduleJson).get(2).get("scheduleId").asLong();

        http.perform(post(BASE + "/start").header("Authorization", adult)
                        .contentType(APPLICATION_JSON).content(startBody("각오", future)))
                .andExpect(status().isConflict());

        http.perform(patch("/api/schedules/" + today + "/complete").header("Authorization", adult))
                .andExpect(status().isOk());
        http.perform(post(BASE + "/start").header("Authorization", adult)
                        .contentType(APPLICATION_JSON).content(startBody("각오", today)))
                .andExpect(status().isConflict());
    }

    @Test
    void listIsPagedWithACursor() throws Exception {
        String a = accountAtGrade(47, "가나");
        String b = accountAtGrade(60, "나다");
        String c = accountAtGrade(100, "다라");
        Set<String> started = new HashSet<>(List.of(start(a, "1"), start(b, "2"), start(c, "3")));

        String firstBody = http.perform(get(BASE + "/live?limit=2").header("Authorization", a))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.totalCount").value(3))
                .andReturn().getResponse().getContentAsString();
        JsonNode first = json.readTree(firstBody);
        String cursor = first.get("nextCursor").asText();
        assertFalse(cursor.isBlank());

        String secondBody = http.perform(get(BASE + "/live?limit=2&cursor=" + cursor).header("Authorization", a))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.nextCursor").doesNotExist())
                .andReturn().getResponse().getContentAsString();

        Set<String> seen = new HashSet<>();
        first.get("items").forEach(item -> seen.add(item.get("sessionId").asText()));
        json.readTree(secondBody).get("items").forEach(item -> seen.add(item.get("sessionId").asText()));
        assertEquals(started, seen);
    }

    @Test
    void invalidLimitOrCursorIsRejected() throws Exception {
        String child = accountAtGrade(47, "어린이");
        // "abc"를 base64로 바꾼 값은 구분점(.)이 없어서 커서로 읽을 수 없다.
        for (String query : List.of("?limit=0", "?limit=101", "?limit=abc", "?cursor=@@@", "?cursor=YWJj")) {
            http.perform(get(BASE + "/live" + query).header("Authorization", child))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void missingTokenIsUnauthorized() throws Exception {
        http.perform(post(BASE + "/start")).andExpect(status().isUnauthorized());
        http.perform(post(BASE + "/heartbeat")).andExpect(status().isUnauthorized());
        http.perform(post(BASE + "/stop")).andExpect(status().isUnauthorized());
        http.perform(get(BASE + "/live")).andExpect(status().isUnauthorized());
        http.perform(get(BASE + "/live").header("X-User-Id", "1")).andExpect(status().isUnauthorized());
    }

    @Test
    void accountWithoutTheDiagnosisIsForbidden() throws Exception {
        String bearer = "Bearer " + signUp().get("accessToken").asText();
        http.perform(post(BASE + "/start").header("Authorization", bearer)).andExpect(status().isForbidden());
        http.perform(post(BASE + "/heartbeat").header("Authorization", bearer)).andExpect(status().isForbidden());
        http.perform(post(BASE + "/stop").header("Authorization", bearer)).andExpect(status().isForbidden());
        http.perform(get(BASE + "/live").header("Authorization", bearer)).andExpect(status().isForbidden());
    }

    private String start(String bearer, String pledge) throws Exception {
        String body = http.perform(post(BASE + "/start").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON).content(pledge(pledge)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String sessionId = json.readTree(body).get("sessionId").asText();
        assertTrue(sessionId.startsWith("s_"));
        return sessionId;
    }

    private String startBody(String pledge, long scheduleId) {
        return json.writeValueAsString(Map.of("pledge", pledge, "scheduleId", scheduleId));
    }

    /** 테스트 시계가 2026-10-27 12:00(서울)이므로 오늘 일정이 하나 생기는 목표를 만든다. */
    private long createGoal(String bearer, String title) throws Exception {
        String body = http.perform(post("/api/goals").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "title", title, "startDate", "2026-10-27", "endDate", "2026-10-29",
                                "totalAmount", 10, "unit", "page"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("goalId").asLong();
    }

    private long todayScheduleId(String bearer) throws Exception {
        String body = http.perform(get("/api/schedules/today").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("schedules").get(0).get("scheduleId").asLong();
    }

    private String pledge(String text) {
        return json.writeValueAsString(Map.of("pledge", text));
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
