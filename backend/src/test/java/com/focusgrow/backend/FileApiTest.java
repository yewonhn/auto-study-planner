package com.focusgrow.backend;

import com.focusgrow.backend.file.UserFileRepository;
import com.focusgrow.backend.goal.GoalRepository;
import com.focusgrow.backend.records.StudyRecordRepository;
import com.focusgrow.backend.schedule.ScheduleRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.Arrays;
import java.util.Collections;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import org.springframework.http.HttpMethod;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 자료함/인증 사진 업로드. 파일은 테스트용 임시 폴더(local 저장소)에 저장된다. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class FileApiTest {
    private static final String PASSWORD = "TestOnly1234!";
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4};
    private static final byte[] PDF = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n".getBytes();
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private UserFileRepository files;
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
        files.deleteAll();
        records.deleteAll();
        schedules.deleteAll();
        goals.deleteAll();
    }

    @Test
    void uploadListOpenAndDeleteMyMaterial() throws Exception {
        String me = account();

        String body = upload(me, "MATERIAL", "교재.pdf", PDF, null).andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("MATERIAL"))
                .andExpect(jsonPath("$.contentType").value("application/pdf"))
                .andExpect(jsonPath("$.originalName").value("교재.pdf"))
                .andReturn().getResponse().getContentAsString();
        long id = json.readTree(body).get("fileId").asLong();

        http.perform(get("/api/files").param("kind", "MATERIAL").header("Authorization", me))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].fileId").value(id));
        // 인증 사진 목록에는 나오지 않는다
        http.perform(get("/api/files").param("kind", "PROOF").header("Authorization", me))
                .andExpect(jsonPath("$.items.length()").value(0));

        byte[] opened = http.perform(get("/api/files/" + id + "/content").header("Authorization", me))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/pdf"))
                .andReturn().getResponse().getContentAsByteArray();
        assertArrayEquals(PDF, opened);

        http.perform(delete("/api/files/" + id).header("Authorization", me)).andExpect(status().isNoContent());
        http.perform(get("/api/files/" + id + "/content").header("Authorization", me)).andExpect(status().isNotFound());
    }

    @Test
    void checksTheRealFileTypeNotTheNameOrDeclaredType() throws Exception {
        String me = account();
        // 이름은 png, 내용은 글자: 거절
        upload(me, "MATERIAL", "fake.png", "hello".getBytes(), null).andExpect(status().isBadRequest());
        // 인증 사진은 이미지만
        upload(me, "PROOF", "a.pdf", PDF, null).andExpect(status().isBadRequest());
        upload(me, "PROOF", "a.png", PNG, null).andExpect(status().isCreated())
                .andExpect(jsonPath("$.contentType").value("image/png"));
        // 종류가 이상하면 거절
        upload(me, "OTHER", "a.png", PNG, null).andExpect(status().isBadRequest());
        // 빈 파일, 10MB 초과
        upload(me, "MATERIAL", "e.pdf", new byte[0], null).andExpect(status().isBadRequest());
        byte[] big = Arrays.copyOf(PDF, 10 * 1024 * 1024 + 1);
        upload(me, "MATERIAL", "big.pdf", big, null).andExpect(status().isBadRequest());
    }

    @Test
    void onlyTheOwnerCanSeeOrDelete() throws Exception {
        String owner = account();
        String other = account();
        long id = json.readTree(upload(owner, "MATERIAL", "a.pdf", PDF, null).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("fileId").asLong();

        http.perform(get("/api/files/" + id + "/content").header("Authorization", other)).andExpect(status().isNotFound());
        http.perform(delete("/api/files/" + id).header("Authorization", other)).andExpect(status().isNotFound());
        http.perform(get("/api/files").param("kind", "MATERIAL").header("Authorization", other))
                .andExpect(jsonPath("$.items.length()").value(0));
        // 로그인 없이는 접근 불가
        http.perform(get("/api/files").param("kind", "MATERIAL")).andExpect(status().isUnauthorized());
        // 주인은 그대로 볼 수 있다
        http.perform(get("/api/files/" + id + "/content").header("Authorization", owner)).andExpect(status().isOk());
    }

    @Test
    void proofCanBeAttachedToMyOwnScheduleOnly() throws Exception {
        String me = account();
        String other = account();
        long mySchedule = scheduleOf(me);
        long othersSchedule = scheduleOf(other);

        upload(me, "PROOF", "p.png", PNG, othersSchedule).andExpect(status().isNotFound());
        upload(me, "MATERIAL", "p.pdf", PDF, mySchedule).andExpect(status().isBadRequest());
        for (int i = 0; i < 3; i++) {
            upload(me, "PROOF", "p" + i + ".png", PNG, mySchedule).andExpect(status().isCreated())
                    .andExpect(jsonPath("$.scheduleId").value(mySchedule));
        }
        // 일정 하나에 3장까지
        upload(me, "PROOF", "p4.png", PNG, mySchedule).andExpect(status().isBadRequest());
    }

    @Test
    void materialCanBeLinkedToMyGoalOnly() throws Exception {
        String me = account();
        String other = account();
        long myGoal = goalOf(me);
        long othersGoal = goalOf(other);

        upload(me, "MATERIAL", "m.pdf", PDF, null, myGoal).andExpect(status().isCreated())
                .andExpect(jsonPath("$.goalId").value(myGoal));
        upload(me, "MATERIAL", "x.pdf", PDF, null, othersGoal).andExpect(status().isNotFound());
        upload(me, "PROOF", "p.png", PNG, null, myGoal).andExpect(status().isBadRequest());

        http.perform(get("/api/files").param("kind", "MATERIAL").param("goalId", String.valueOf(myGoal))
                        .header("Authorization", me))
                .andExpect(jsonPath("$.items.length()").value(1));
        http.perform(get("/api/files").param("kind", "MATERIAL").param("goalId", String.valueOf(othersGoal))
                        .header("Authorization", me))
                .andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void editedPdfReplacesTheOldContent() throws Exception {
        String me = account();
        String other = account();
        long goal = goalOf(me);
        long id = json.readTree(upload(me, "MATERIAL", "교재.pdf", PDF, null, goal).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("fileId").asLong();
        byte[] edited = "%PDF-1.7\n% edited with notes\n1 0 obj\n<<>>\nendobj\n".getBytes();

        http.perform(replace(id, me, "교재.pdf", edited)).andExpect(status().isOk())
                .andExpect(jsonPath("$.fileId").value(id))
                .andExpect(jsonPath("$.originalName").value("교재.pdf"))
                .andExpect(jsonPath("$.goalId").value(goal))
                .andExpect(jsonPath("$.sizeBytes").value(edited.length));
        // 열어 보면 수정한 내용이고, 기존 내용은 더 이상 없다
        assertArrayEquals(edited, http.perform(get("/api/files/" + id + "/content").header("Authorization", me))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray());
        http.perform(get("/api/files").param("kind", "MATERIAL").header("Authorization", me))
                .andExpect(jsonPath("$.items.length()").value(1));

        // PDF가 아니거나 남의 파일이면 바꿀 수 없다
        http.perform(replace(id, me, "x.pdf", "hello".getBytes())).andExpect(status().isBadRequest());
        http.perform(replace(id, other, "x.pdf", edited)).andExpect(status().isNotFound());
        long image = json.readTree(upload(me, "MATERIAL", "p.png", PNG, null).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("fileId").asLong();
        http.perform(replace(image, me, "x.pdf", edited)).andExpect(status().isBadRequest());
    }

    // ---------- 도우미 ----------

    private org.springframework.test.web.servlet.ResultActions upload(
            String bearer, String kind, String name, byte[] data, Long scheduleId, Long goalId) throws Exception {
        var request = multipart("/api/files")
                .file(new MockMultipartFile("file", name, "application/octet-stream", data))
                .param("kind", kind)
                .header("Authorization", bearer);
        if (scheduleId != null) request.param("scheduleId", String.valueOf(scheduleId));
        if (goalId != null) request.param("goalId", String.valueOf(goalId));
        return http.perform(request);
    }

    private org.springframework.test.web.servlet.RequestBuilder replace(
            long id, String bearer, String name, byte[] data) {
        return multipart(HttpMethod.PUT, "/api/files/" + id + "/content")
                        .file(new MockMultipartFile("file", name, "application/pdf", data))
                        .header("Authorization", bearer);
    }

    private org.springframework.test.web.servlet.ResultActions upload(
            String bearer, String kind, String name, byte[] data, Long scheduleId) throws Exception {
        return upload(bearer, kind, name, data, scheduleId, null);
    }

    private long goalOf(String bearer) throws Exception {
        String body = http.perform(post("/api/goals").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("title", "국어", "startDate", "2026-10-27",
                                "endDate", "2026-10-29", "totalAmount", 10, "unit", "page"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("goalId").asLong();
    }

    /** 목표를 하나 만들고 그 첫 일정의 ID를 돌려준다. */
    private long scheduleOf(String bearer) throws Exception {
        String body = http.perform(post("/api/goals").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("title", "국어", "startDate", "2026-10-27",
                                "endDate", "2026-10-29", "totalAmount", 10, "unit", "page"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long goalId = json.readTree(body).get("goalId").asLong();
        return schedules.findByGoal_GoalIdOrderByDateAsc(goalId).get(0).getScheduleId();
    }

    private String account() throws Exception {
        String loginId = "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
        String response = http.perform(post("/api/auth/signup").contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("loginId", loginId, "password", PASSWORD))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode signup = json.readTree(response);
        String bearer = "Bearer " + signup.get("accessToken").asText();
        http.perform(post("/api/users/me/diagnosis").header("Authorization", bearer)
                        .contentType(APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("answers", Collections.nCopies(20, 5),
                                "characterNickname", "파일테스트")))
                ).andExpect(status().isOk());
        return bearer;
    }
}
