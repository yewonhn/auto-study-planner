package com.focusgrow.backend;

import com.focusgrow.backend.study.StudyFinishedEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 공부가 끝나면(StudyFinishedEvent) 서버가 캐릭터 경험치와 레벨을 올린다. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class CharacterApiTest {
    private static final String CHARACTER = "/api/character";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private ApplicationEventPublisher publisher;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void newAccountStartsAtLevelOneWithItsCharacterName() throws Exception {
        Account account = accountWithCharacter("별빛토끼");
        http.perform(get(CHARACTER).header("Authorization", account.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("별빛토끼"))
                .andExpect(jsonPath("$.level").value(1))
                .andExpect(jsonPath("$.experience").value(0))
                .andExpect(jsonPath("$.nextLevelExperience").value(100))
                .andExpect(jsonPath("$.totalStudySeconds").value(0));
    }

    @Test
    void anHourOfStudyGivesOneHundredExpAndLevelTwo() throws Exception {
        Account account = accountWithCharacter("어린이");
        finish(account, "s_1", 3600);

        http.perform(get(CHARACTER).header("Authorization", account.bearer()))
                .andExpect(jsonPath("$.experience").value(100))
                .andExpect(jsonPath("$.level").value(2))
                .andExpect(jsonPath("$.nextLevelExperience").value(200))
                .andExpect(jsonPath("$.totalStudySeconds").value(3600));
    }

    @Test
    void theSameSessionIsCountedOnlyOnce() throws Exception {
        Account account = accountWithCharacter("어린이");
        finish(account, "s_1", 3600);
        finish(account, "s_1", 3600);
        http.perform(get(CHARACTER).header("Authorization", account.bearer()))
                .andExpect(jsonPath("$.experience").value(100));

        finish(account, "s_2", 3600);
        http.perform(get(CHARACTER).header("Authorization", account.bearer()))
                .andExpect(jsonPath("$.experience").value(200))
                .andExpect(jsonPath("$.level").value(3));
    }

    @Test
    void shortSessionsAreAddedUpInsteadOfBeingRoundedAway() throws Exception {
        Account account = accountWithCharacter("어린이");
        finish(account, "s_1", 30);
        http.perform(get(CHARACTER).header("Authorization", account.bearer()))
                .andExpect(jsonPath("$.experience").value(0));

        finish(account, "s_2", 30);
        http.perform(get(CHARACTER).header("Authorization", account.bearer()))
                .andExpect(jsonPath("$.experience").value(1))
                .andExpect(jsonPath("$.totalStudySeconds").value(60));
    }

    @Test
    void zeroSecondStudyGivesNothing() throws Exception {
        Account account = accountWithCharacter("어린이");
        finish(account, "s_1", 0);
        http.perform(get(CHARACTER).header("Authorization", account.bearer()))
                .andExpect(jsonPath("$.experience").value(0))
                .andExpect(jsonPath("$.totalStudySeconds").value(0));
    }

    @Test
    void eachUserHasAnIndependentCharacter() throws Exception {
        Account first = accountWithCharacter("첫째");
        Account second = accountWithCharacter("둘째");
        finish(first, "s_1", 7200);

        http.perform(get(CHARACTER).header("Authorization", first.bearer()))
                .andExpect(jsonPath("$.experience").value(200));
        http.perform(get(CHARACTER).header("Authorization", second.bearer()))
                .andExpect(jsonPath("$.experience").value(0))
                .andExpect(jsonPath("$.name").value("둘째"));
    }

    @Test
    void missingTokenIsUnauthorized() throws Exception {
        http.perform(get(CHARACTER)).andExpect(status().isUnauthorized());
    }

    private void finish(Account account, String sessionId, long seconds) {
        OffsetDateTime now = OffsetDateTime.now();
        publisher.publishEvent(new StudyFinishedEvent(
                account.userId(), sessionId + "_" + account.userId(), null, now.minusSeconds(seconds), now, seconds));
    }

    private record Account(long userId, String bearer) {}

    private Account accountWithCharacter(String characterNickname) throws Exception {
        String loginId = "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode signup = json.readTree(response);
        String bearer = "Bearer " + signup.get("accessToken").asText();
        http.perform(post("/api/users/me/diagnosis").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of(
                                "answers", java.util.Collections.nCopies(20, 3),
                                "characterNickname", characterNickname))))
                .andExpect(status().isOk());
        return new Account(signup.get("userId").asLong(), bearer);
    }
}
