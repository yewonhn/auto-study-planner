package com.focusgrow.backend;

import com.focusgrow.backend.friend.FriendshipRepository;
import com.focusgrow.backend.study.InMemoryStudyPresenceStore;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.Collections;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 친구: 아이디 검색, 요청, 수락, 거절/취소/끊기. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class FriendApiTest {
    private static final String FRIENDS = "/api/friends";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private FriendshipRepository friendshipRepository;
    @Autowired
    private InMemoryStudyPresenceStore presence;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    /** 다른 테스트가 users.deleteAll()을 할 때 친구 관계가 사용자를 붙잡고 있지 않도록 치운다. */
    @AfterEach
    void cleanUp() {
        friendshipRepository.deleteAll();
    }

    @Test
    void searchByExactLoginId() throws Exception {
        Account me = account("나나", 5);
        Account other = account("친구후보", 3);

        http.perform(get(FRIENDS + "/search?loginId=" + other.loginId()).header("Authorization", me.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.loginId").value(other.loginId()))
                .andExpect(jsonPath("$.characterNickname").value("친구후보"))
                .andExpect(jsonPath("$.relation").value("NONE"));

        http.perform(get(FRIENDS + "/search?loginId=nobody0000000").header("Authorization", me.bearer()))
                .andExpect(status().isNotFound());
        http.perform(get(FRIENDS + "/search?loginId=" + me.loginId()).header("Authorization", me.bearer()))
                .andExpect(status().isBadRequest());
        http.perform(get(FRIENDS + "/search?loginId=" + other.loginId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void requestAcceptAndListBothSides() throws Exception {
        Account a = account("요청자", 5);
        Account b = account("수신자", 3);

        long friendshipId = request(a, b.loginId()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING")).andReturn().id();

        // 중복 요청은 막힌다
        request(a, b.loginId()).andExpect(status().isConflict());

        getAs(a, FRIENDS + "/requests/sent").andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].loginId").value(b.loginId()));
        getAs(b, FRIENDS + "/requests/received").andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].characterNickname").value("요청자"));
        getAs(a, FRIENDS + "/search?loginId=" + b.loginId()).andExpect(jsonPath("$.relation").value("REQUEST_SENT"));
        getAs(b, FRIENDS + "/search?loginId=" + a.loginId()).andExpect(jsonPath("$.relation").value("REQUEST_RECEIVED"));
        // 아직 친구가 아니다
        getAs(a, FRIENDS).andExpect(jsonPath("$.items.length()").value(0));

        // 요청한 사람이 스스로 수락할 수는 없다
        postAccept(a, friendshipId).andExpect(status().isForbidden());
        // 제3자도 수락할 수 없다
        postAccept(account("제삼자", 5), friendshipId).andExpect(status().isForbidden());

        postAccept(b, friendshipId).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACCEPTED"));
        postAccept(b, friendshipId).andExpect(status().isConflict());

        getAs(a, FRIENDS).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].loginId").value(b.loginId()));
        getAs(b, FRIENDS).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].characterNickname").value("요청자"));
        getAs(b, FRIENDS + "/requests/received").andExpect(jsonPath("$.items.length()").value(0));
        getAs(a, FRIENDS + "/search?loginId=" + b.loginId()).andExpect(jsonPath("$.relation").value("FRIEND"));
        request(b, a.loginId()).andExpect(status().isConflict());
    }

    @Test
    void rejectCancelAndUnfriend() throws Exception {
        Account a = account("요청자", 5);
        Account b = account("수신자", 3);
        Account stranger = account("제삼자", 5);

        // 받은 요청 거절
        long first = request(a, b.loginId()).andExpect(status().isCreated()).andReturn().id();
        remove(stranger, first).andExpect(status().isForbidden());
        remove(b, first).andExpect(status().isNoContent());
        getAs(b, FRIENDS + "/requests/received").andExpect(jsonPath("$.items.length()").value(0));

        // 보낸 요청 취소
        long second = request(a, b.loginId()).andExpect(status().isCreated()).andReturn().id();
        remove(a, second).andExpect(status().isNoContent());
        remove(a, second).andExpect(status().isNotFound());

        // 친구 끊기(요청했던 쪽이든 받았던 쪽이든 가능)
        long third = request(a, b.loginId()).andExpect(status().isCreated()).andReturn().id();
        postAccept(b, third).andExpect(status().isOk());
        remove(b, third).andExpect(status().isNoContent());
        getAs(a, FRIENDS).andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void requestingSomeoneWhoAlreadyRequestedMeMakesUsFriends() throws Exception {
        Account a = account("먼저", 5);
        Account b = account("나중", 3);
        request(a, b.loginId()).andExpect(status().isCreated());
        request(b, a.loginId()).andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("ACCEPTED"));
        getAs(a, FRIENDS).andExpect(jsonPath("$.items.length()").value(1));
        getAs(b, FRIENDS).andExpect(jsonPath("$.items.length()").value(1));
    }

    @Test
    void requestNeedsAnExistingDiagnosedUser() throws Exception {
        Account me = account("나나", 5);
        request(me, "nobody0000000").andExpect(status().isNotFound());
        request(me, me.loginId()).andExpect(status().isBadRequest());
        request(me, " ").andExpect(status().isBadRequest());

        // 설문을 안 한 계정은 검색되지 않는다
        String loginId = newLoginId();
        http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(body(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated());
        request(me, loginId).andExpect(status().isNotFound());
    }

    @Test
    void liveFriendsOnlyIncludesAcceptedActiveFriendsEvenWithSameNickname() throws Exception {
        String live = "/api/study-sessions/live/friends";
        Account me = account("내친구목록", 5);
        Account friend = account("같은닉네임", 3);
        Account stranger = account("같은닉네임", 3);
        Account pending = account("요청대기", 3);
        try {
            http.perform(get(live)).andExpect(status().isUnauthorized());
            long id = request(me, friend.loginId()).andExpect(status().isCreated()).id();
            postAccept(friend, id).andExpect(status().isOk());
            request(me, pending.loginId()).andExpect(status().isCreated());
            String friendSession = null;
            for (Account who : new Account[]{friend, stranger, pending, me}) {
                String response = http.perform(post("/api/study-sessions/start")
                        .header("Authorization", who.bearer()))
                        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
                if (who.equals(friend)) friendSession = json.readTree(response).get("sessionId").asText();
            }
            getAs(me, live).andExpect(status().isOk())
                    .andExpect(jsonPath("$.items.length()").value(1))
                    .andExpect(jsonPath("$.items[0].sessionId").value(friendSession))
                    .andExpect(jsonPath("$.items[0].grade").exists())
                    .andExpect(jsonPath("$.items[0].loginId").doesNotExist())
                    .andExpect(jsonPath("$.items[0].userId").doesNotExist());
            remove(me, id).andExpect(status().isNoContent());
            getAs(me, live).andExpect(status().isOk())
                    .andExpect(jsonPath("$.items.length()").value(0));
        } finally {
            presence.clear();
        }
    }

    // ---------- helpers ----------

    private record Account(long userId, String loginId, String bearer) {}

    /** 응답에서 id를 꺼낼 수 있게 감싼 결과. */
    private final class Result {
        private final ResultActions actions;
        private Result(ResultActions actions) { this.actions = actions; }
        Result andExpect(org.springframework.test.web.servlet.ResultMatcher matcher) throws Exception {
            actions.andExpect(matcher);
            return this;
        }
        long id() throws Exception {
            String response = actions.andReturn().getResponse().getContentAsString();
            return json.readTree(response).get("friendshipId").asLong();
        }
        Result andReturn() { return this; }
    }

    private Result request(Account who, String loginId) throws Exception {
        return new Result(http.perform(post(FRIENDS + "/requests").header("Authorization", who.bearer())
                .contentType(APPLICATION_JSON).content(body(Map.of("loginId", loginId)))));
    }

    private ResultActions postAccept(Account who, long friendshipId) throws Exception {
        return http.perform(post(FRIENDS + "/requests/" + friendshipId + "/accept")
                .header("Authorization", who.bearer()));
    }

    private ResultActions remove(Account who, long friendshipId) throws Exception {
        return http.perform(delete(FRIENDS + "/" + friendshipId).header("Authorization", who.bearer()));
    }

    private ResultActions getAs(Account who, String path) throws Exception {
        return http.perform(get(path).header("Authorization", who.bearer()));
    }

    private String body(Object value) throws Exception {
        return json.writeValueAsString(value);
    }

    private String newLoginId() {
        return "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
    }

    private Account account(String characterNickname, int answer) throws Exception {
        String loginId = newLoginId();
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(body(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode signup = json.readTree(response);
        String bearer = "Bearer " + signup.get("accessToken").asText();
        http.perform(post("/api/users/me/diagnosis").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(body(Map.of("answers", Collections.nCopies(20, answer),
                                "characterNickname", characterNickname))))
                .andExpect(status().isOk());
        return new Account(signup.get("userId").asLong(), loginId, bearer);
    }
}
