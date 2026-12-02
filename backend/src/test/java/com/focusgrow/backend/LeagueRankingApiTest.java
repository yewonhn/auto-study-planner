package com.focusgrow.backend;

import com.focusgrow.backend.study.StudyFinishedEvent;
import org.hamcrest.Matchers;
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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 통합 리그 순위: 누적 공부 시간이 많은 순. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class LeagueRankingApiTest {
    private static final String LEAGUE = "/api/rankings/league";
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
    void whoStudiedLongerIsRankedHigher() throws Exception {
        Account longer = accountWithCharacter("오래공부");
        Account shorter = accountWithCharacter("조금공부");
        finish(longer, 50_000_000L);
        finish(shorter, 40_000_000L);

        JsonNode longerView = league(longer, "");
        JsonNode shorterView = league(shorter, "");

        assertEquals(50_000_000L, longerView.get("myTotalStudySeconds").asLong());
        assertEquals(longerView.get("myRank").asInt() + 1, shorterView.get("myRank").asInt());
        assertTrue(longerView.get("totalCount").asLong() >= 2);

        JsonNode mine = null;
        for (JsonNode item : longerView.get("items")) {
            if (item.get("mine").asBoolean()) {
                mine = item;
            }
        }
        assertTrue(mine != null, "내 줄이 목록에 있어야 한다");
        assertEquals("오래공부", mine.get("characterNickname").asText());
        assertEquals(longerView.get("myRank").asInt(), mine.get("rank").asInt());
        assertTrue(mine.get("grade").asText().length() > 0, "등급이 있어야 한다");
    }

    @Test
    void limitCutsTheList() throws Exception {
        Account account = accountWithCharacter("한줄");
        finish(account, 30_000_000L);
        http.perform(get(LEAGUE + "?limit=1").header("Authorization", account.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1));
    }

    @Test
    void noStudyMeansNoRankButStillOk() throws Exception {
        Account account = accountWithCharacter("처음");
        http.perform(get(LEAGUE).header("Authorization", account.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.myRank").value(Matchers.nullValue()))
                .andExpect(jsonPath("$.myTotalStudySeconds").value(0));
    }

    @Test
    void missingTokenIsUnauthorized() throws Exception {
        http.perform(get(LEAGUE)).andExpect(status().isUnauthorized());
    }

    private JsonNode league(Account account, String query) throws Exception {
        String body = http.perform(get(LEAGUE + query).header("Authorization", account.bearer()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body);
    }

    private void finish(Account account, long seconds) {
        OffsetDateTime now = OffsetDateTime.now();
        publisher.publishEvent(new StudyFinishedEvent(
                account.userId(), "s_rank_" + account.userId(), null, now.minusSeconds(seconds), now, seconds));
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
