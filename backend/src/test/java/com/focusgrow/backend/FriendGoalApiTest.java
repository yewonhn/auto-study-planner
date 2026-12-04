package com.focusgrow.backend;

import com.focusgrow.backend.friend.FriendshipRepository;
import com.focusgrow.backend.goal.GoalRepository;
import com.focusgrow.backend.records.StudyRecordRepository;
import com.focusgrow.backend.schedule.ScheduleRepository;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 같이하자: 친구의 목표 보기, 내 목표로 가져오기. (테스트 시계는 2026-10-27 12:00 서울) */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class FriendGoalApiTest {
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private FriendshipRepository friendshipRepository;
    @Autowired
    private StudyRecordRepository records;
    @Autowired
    private ScheduleRepository schedules;
    @Autowired
    private GoalRepository goals;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    /** 다른 테스트가 users.deleteAll()을 할 때 데이터가 사용자를 붙잡고 있지 않도록 치운다. */
    @AfterEach
    void cleanUp() {
        friendshipRepository.deleteAll();
        records.deleteAll();
        schedules.deleteAll();
        goals.deleteAll();
    }

    @Test
    void friendCanSeeAndJoinMyGoal() throws Exception {
        Account a = account("목표주인", 5);   // 성인
        Account b = account("같이할래", 5);
        long friendship = befriend(a, b);

        long goalId = createGoal(a, "수학 문제집", "2026-10-27", "2026-10-29", 10);

        // 친구가 내 목표를 볼 수 있다
        http.perform(get("/api/friends/" + friendship + "/goals").header("Authorization", b.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].goalId").value(goalId))
                .andExpect(jsonPath("$.items[0].title").value("수학 문제집"))
                .andExpect(jsonPath("$.items[0].totalAmount").value(10))
                .andExpect(jsonPath("$.items[0].totalDays").value(3))
                .andExpect(jsonPath("$.items[0].remainingDays").value(3));

        // 같이하자 → 친구에게 내 목표가 생기고, 일정도 만들어진다
        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", b.bearer()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("수학 문제집"))
                .andExpect(jsonPath("$.totalAmount").value(10))
                .andExpect(jsonPath("$.startDate").value("2026-10-27"))
                .andExpect(jsonPath("$.endDate").value("2026-10-29"))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        http.perform(get("/api/goals").header("Authorization", b.bearer()))
                .andExpect(jsonPath("$.length()").value(1));
        http.perform(get("/api/schedules/today").header("Authorization", b.bearer()))
                .andExpect(jsonPath("$.schedules.length()").value(1));

        // 내 목표는 그대로 하나뿐이다(가져가도 원본은 바뀌지 않는다)
        http.perform(get("/api/goals").header("Authorization", a.bearer()))
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void joinedGoalStartsTodayAndTakesOnlyTheRemainingAmount() throws Exception {
        Account a = account("목표주인", 5);
        Account b = account("같이할래", 5);
        long friendship = befriend(a, b);

        // 시작일이 이미 지난 목표: 가져오는 쪽은 오늘부터 시작한다
        long goalId = createGoal(a, "영어 단어", "2026-10-20", "2026-10-30", 10);

        // 친구가 이미 한 분량(오늘 일정 완료)은 빼고 가져온다
        JsonNode todaySchedules = json.readTree(http.perform(get("/api/schedules/today")
                        .header("Authorization", a.bearer()))
                .andReturn().getResponse().getContentAsString()).get("schedules");
        long scheduleId = todaySchedules.get(0).get("scheduleId").asLong();
        int doneAmount = todaySchedules.get(0).get("amount").asInt();
        http.perform(patch("/api/schedules/" + scheduleId + "/complete").header("Authorization", a.bearer())
                        .contentType(APPLICATION_JSON).content("{\"studyTime\":1}"))
                .andExpect(status().isOk());

        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", b.bearer()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.startDate").value("2026-10-27"))
                .andExpect(jsonPath("$.endDate").value("2026-10-30"))
                .andExpect(jsonPath("$.totalAmount").value(10 - doneAmount));
    }

    @Test
    void joinerCanChooseTheNumberOfDaysButNotTheAmount() throws Exception {
        Account a = account("목표주인", 5);
        Account b = account("같이할래", 5);
        long friendship = befriend(a, b);
        long goalId = createGoal(a, "국어 독해", "2026-10-27", "2026-10-29", 10);

        // 3일짜리 목표를 5일로 늘려서 가져온다: 분량은 그대로, 마감일만 달라진다
        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", b.bearer())
                        .contentType(APPLICATION_JSON).content("{\"days\":5}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.startDate").value("2026-10-27"))
                .andExpect(jsonPath("$.endDate").value("2026-10-31"))
                .andExpect(jsonPath("$.totalAmount").value(10));

        // 말도 안 되는 일수는 거절한다
        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", b.bearer())
                        .contentType(APPLICATION_JSON).content("{\"days\":0}"))
                .andExpect(status().isBadRequest());
        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", b.bearer())
                        .contentType(APPLICATION_JSON).content("{\"days\":9999}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void onlyAcceptedFriendsCanSeeOrJoin() throws Exception {
        Account a = account("목표주인", 5);
        Account b = account("친구후보", 5);
        Account stranger = account("남남", 5);
        long goalId = createGoal(a, "수학 문제집", "2026-10-27", "2026-10-29", 10);

        // 아직 요청만 보낸 사이: 볼 수 없다
        long friendship = request(a, b);
        http.perform(get("/api/friends/" + friendship + "/goals").header("Authorization", b.bearer()))
                .andExpect(status().isForbidden());
        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", b.bearer()))
                .andExpect(status().isForbidden());

        http.perform(post("/api/friends/requests/" + friendship + "/accept").header("Authorization", b.bearer()))
                .andExpect(status().isOk());

        // 제3자는 남의 친구 관계로 볼 수도, 가져올 수도 없다
        http.perform(get("/api/friends/" + friendship + "/goals").header("Authorization", stranger.bearer()))
                .andExpect(status().isForbidden());
        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", stranger.bearer()))
                .andExpect(status().isForbidden());

        // 친구가 아닌 쪽의 목표(내 목표를 친구 목표로 지정)는 가져올 수 없다
        long myGoal = createGoal(b, "내 목표", "2026-10-27", "2026-10-29", 10);
        http.perform(post("/api/friends/" + friendship + "/goals/" + myGoal + "/join")
                        .header("Authorization", b.bearer()))
                .andExpect(status().isNotFound());
        http.perform(post("/api/friends/" + friendship + "/goals/999999/join").header("Authorization", b.bearer()))
                .andExpect(status().isNotFound());

        // 친구를 끊으면 더 이상 볼 수 없다
        http.perform(delete("/api/friends/" + friendship).header("Authorization", a.bearer()))
                .andExpect(status().isNoContent());
        http.perform(get("/api/friends/" + friendship + "/goals").header("Authorization", b.bearer()))
                .andExpect(status().isNotFound());
    }

    @Test
    void endedGoalsAreNotListedOrJoinable() throws Exception {
        Account a = account("목표주인", 5);
        Account b = account("같이할래", 5);
        long friendship = befriend(a, b);
        long goalId = createGoal(a, "수학 문제집", "2026-10-27", "2026-10-29", 10);

        // 친구가 목표를 취소하면 목록에서 사라지고 가져올 수도 없다
        http.perform(patch("/api/goals/" + goalId).header("Authorization", a.bearer())
                        .contentType(APPLICATION_JSON).content(json.writeValueAsString(Map.of("status", "CANCELLED"))))
                .andExpect(status().isOk());
        http.perform(get("/api/friends/" + friendship + "/goals").header("Authorization", b.bearer()))
                .andExpect(jsonPath("$.items.length()").value(0));
        http.perform(post("/api/friends/" + friendship + "/goals/" + goalId + "/join")
                        .header("Authorization", b.bearer()))
                .andExpect(status().isConflict());
    }

    // ---------- helpers ----------

    private record Account(long userId, String loginId, String bearer) {}

    private long createGoal(Account who, String title, String start, String end, int amount) throws Exception {
        String body = http.perform(post("/api/goals").header("Authorization", who.bearer())
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("title", title, "startDate", start, "endDate", end,
                                "totalAmount", amount, "unit", "page"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("goalId").asLong();
    }

    /** a가 b에게 요청해 수락까지 마친다. 친구 관계 ID를 돌려준다. */
    private long befriend(Account a, Account b) throws Exception {
        long id = request(a, b);
        http.perform(post("/api/friends/requests/" + id + "/accept").header("Authorization", b.bearer()))
                .andExpect(status().isOk());
        return id;
    }

    private long request(Account from, Account to) throws Exception {
        ResultActions result = http.perform(post("/api/friends/requests").header("Authorization", from.bearer())
                .contentType(APPLICATION_JSON).content(json.writeValueAsString(Map.of("loginId", to.loginId()))));
        String response = result.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("friendshipId").asLong();
    }

    private Account account(String characterNickname, int answer) throws Exception {
        String loginId = "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode signup = json.readTree(response);
        String bearer = "Bearer " + signup.get("accessToken").asText();
        http.perform(post("/api/users/me/diagnosis").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("answers", Collections.nCopies(20, answer),
                                "characterNickname", characterNickname))))
                .andExpect(status().isOk());
        return new Account(signup.get("userId").asLong(), loginId, bearer);
    }
}
