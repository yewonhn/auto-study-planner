package com.focusgrow.backend;

import com.focusgrow.backend.common.JwtService;
import com.focusgrow.backend.study.InMemoryStudyPresenceStore;
import com.focusgrow.backend.study.StudyLiveBroadcaster;
import com.focusgrow.backend.study.StudyLiveEvent;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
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
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 실시간 알림: 접속 티켓 발급 조건, 공부 시작/종료 때 알림이 나가는지. */
@ActiveProfiles("demo")
@SpringBootTest
@Import({PlanningIntegrationTest.FixedTime.class, StudyLiveApiTest.Recording.class})
class StudyLiveApiTest {
    private static final String BASE = "/api/study-sessions";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    /** 진짜 WebSocket 대신 나간 알림을 적어 두는 전송기. */
    @TestConfiguration
    static class Recording {
        @Bean
        @Primary
        RecordingBroadcaster recordingBroadcaster() {
            return new RecordingBroadcaster();
        }
    }

    static class RecordingBroadcaster implements StudyLiveBroadcaster {
        final List<StudyLiveEvent> events = new CopyOnWriteArrayList<>();
        volatile boolean failing;

        @Override
        public void publish(StudyLiveEvent event) {
            if (failing) {
                throw new IllegalStateException("전송 장애");
            }
            events.add(event);
        }
    }

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private InMemoryStudyPresenceStore store;
    @Autowired
    private RecordingBroadcaster broadcaster;
    @Autowired
    private JwtService jwt;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
        store.clear();
        broadcaster.events.clear();
        broadcaster.failing = false;
    }

    @AfterEach
    void cleanUp() {
        store.clear();
    }

    @Test
    void ticketNeedsALoginAndTheFirstDiagnosis() throws Exception {
        http.perform(post(BASE + "/live-ticket")).andExpect(status().isUnauthorized());

        String ungraded = "Bearer " + signUp().get("accessToken").asText();
        http.perform(post(BASE + "/live-ticket").header("Authorization", ungraded)).andExpect(status().isForbidden());
    }

    @Test
    void ticketBelongsToTheCaller() throws Exception {
        String bearer = accountAtGrade(47, "어린이");
        long userId = jwt.verify(bearer.substring("Bearer ".length()));

        String body = http.perform(post(BASE + "/live-ticket").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticket").isNotEmpty())
                .andExpect(jsonPath("$.expiresInSeconds").value(60))
                .andReturn().getResponse().getContentAsString();

        assertEquals(userId, jwt.verifyLiveTicket(json.readTree(body).get("ticket").asText()));
    }

    @Test
    void startAndStopAreAnnouncedOnceEach() throws Exception {
        String bearer = accountAtGrade(47, "어린이");

        String started = http.perform(post(BASE + "/start").header("Authorization", bearer))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String sessionId = json.readTree(started).get("sessionId").asText();

        // 이미 공부 중일 때 다시 시작해도(앱 재실행) 새 알림은 나가지 않는다.
        http.perform(post(BASE + "/start").header("Authorization", bearer)).andExpect(status().isOk());
        assertEquals(1, broadcaster.events.size());

        http.perform(post(BASE + "/stop").header("Authorization", bearer)).andExpect(status().isOk());

        assertEquals(List.of(StudyLiveEvent.Type.STARTED, StudyLiveEvent.Type.STOPPED),
                broadcaster.events.stream().map(StudyLiveEvent::type).toList());
        assertEquals(sessionId, broadcaster.events.get(0).sessionId());
        assertEquals(sessionId, broadcaster.events.get(1).sessionId());
    }

    @Test
    void aFailingBroadcastNeverBreaksStudying() throws Exception {
        String bearer = accountAtGrade(47, "어린이");
        broadcaster.failing = true;

        http.perform(post(BASE + "/start").header("Authorization", bearer)).andExpect(status().isCreated());
        http.perform(post(BASE + "/stop").header("Authorization", bearer)).andExpect(status().isOk());
    }

    @Test
    void stoppingWithoutASessionAnnouncesNothing() throws Exception {
        String bearer = accountAtGrade(47, "어린이");
        http.perform(post(BASE + "/stop").header("Authorization", bearer)).andExpect(status().isNotFound());
        assertEquals(0, broadcaster.events.size());
    }

    private JsonNode signUp() throws Exception {
        String loginId = "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response);
    }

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
