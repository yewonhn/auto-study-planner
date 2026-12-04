package com.focusgrow.backend;

import com.focusgrow.backend.board.PostCommentRepository;
import com.focusgrow.backend.board.PostReportRepository;
import com.focusgrow.backend.board.PostRepository;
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

import java.util.Collections;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 글/댓글/쪽지 금칙어 차단, 그리고 boardGrade 생략 시 등급별로 합쳐 보기. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class BoardFilterApiTest {
    private static final String POSTS = "/api/posts";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private PostRepository postRepository;
    @Autowired
    private PostCommentRepository commentRepository;
    @Autowired
    private PostReportRepository reportRepository;
    @Autowired
    private MessageRepository messageRepository;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    /** 다른 테스트가 users.deleteAll()을 할 때 데이터가 사용자를 붙잡고 있지 않도록 치운다. */
    @AfterEach
    void cleanUp() {
        reportRepository.deleteAll();
        commentRepository.deleteAll();
        postRepository.deleteAll();
        messageRepository.deleteAll();
    }

    @Test
    void profanityInPostCommentAndMessageIsRejected() throws Exception {
        Account adult = account("열공이", 5);

        for (String bad : new String[]{"시발", "시1발", "ㅅㅂ", "이 개새끼야"}) {
            http.perform(post(POSTS).header("Authorization", adult.bearer()).contentType(APPLICATION_JSON)
                            .content(body(Map.of("boardGrade", "ADULT", "category", "FREE",
                                    "title", bad, "content", "내용"))))
                    .andExpect(status().isBadRequest());
            http.perform(post(POSTS).header("Authorization", adult.bearer()).contentType(APPLICATION_JSON)
                            .content(body(Map.of("boardGrade", "ADULT", "category", "FREE",
                                    "title", "제목", "content", bad))))
                    .andExpect(status().isBadRequest());
        }

        // 평범한 문장은 통과한다("보지 않았다"는 욕설이 아니다)
        long postId = write(adult, "ADULT", "나는 보지 않았다", "고양이 새끼가 귀여워");
        http.perform(post(POSTS + "/" + postId + "/comments").header("Authorization", adult.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("content", "ㅂㅅ"))))
                .andExpect(status().isBadRequest());
        http.perform(post(POSTS + "/" + postId + "/comments").header("Authorization", adult.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("content", "좋은 글이네요"))))
                .andExpect(status().isCreated());

        http.perform(post("/api/messages").header("Authorization", adult.bearer()).contentType(APPLICATION_JSON)
                        .content(body(Map.of("content", "너 진짜 병신"))))
                .andExpect(status().isBadRequest());
        http.perform(post("/api/messages").header("Authorization", adult.bearer()).contentType(APPLICATION_JSON)
                        .content(body(Map.of("content", "다들 화이팅"))))
                .andExpect(status().isCreated());
    }

    @Test
    void listWithoutBoardGradeMergesWhatMyGradeCanSee() throws Exception {
        Account child = account("어린이", 3);   // 60점 = 어린이
        Account adult = account("성인", 5);

        long childPost = write(child, "CHILD", "어린이 글", "내용");
        long adultPost = write(adult, "ADULT", "성인 글", "내용");

        // 성인: 어린이 + 성인 글이 합쳐져 최신순으로 나온다
        http.perform(get(POSTS).header("Authorization", adult.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.length()").value(2))
                .andExpect(jsonPath("$.posts[0].postId").value(adultPost))
                .andExpect(jsonPath("$.posts[1].postId").value(childPost));

        // 어린이: 어린이 글만 나온다
        http.perform(get(POSTS).header("Authorization", child.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts.length()").value(1))
                .andExpect(jsonPath("$.posts[0].postId").value(childPost));

        // 아기: 게시판 자체를 쓸 수 없다
        Account baby = account("아기", 1);
        http.perform(get(POSTS).header("Authorization", baby.bearer()))
                .andExpect(status().isForbidden());
    }

    @Test
    void writeWithoutBoardGradeGoesToMyOwnBoard() throws Exception {
        Account child = account("어린이", 3);
        Account adult = account("성인", 5);

        http.perform(post(POSTS).header("Authorization", child.bearer()).contentType(APPLICATION_JSON)
                        .content(body(Map.of("category", "FREE", "title", "제목", "content", "내용"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.boardGrade").value("CHILD"));
        http.perform(post(POSTS).header("Authorization", adult.bearer()).contentType(APPLICATION_JSON)
                        .content(body(Map.of("category", "FREE", "title", "제목", "content", "내용"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.boardGrade").value("ADULT"));
    }

    private long write(Account account, String boardGrade, String title, String content) throws Exception {
        String response = http.perform(post(POSTS).header("Authorization", account.bearer())
                        .contentType(APPLICATION_JSON)
                        .content(body(Map.of("boardGrade", boardGrade, "category", "FREE",
                                "title", title, "content", content))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("postId").asLong();
    }

    private String body(Object value) throws Exception {
        return json.writeValueAsString(value);
    }

    private record Account(long userId, String bearer) {}

    private Account account(String characterNickname, int answer) throws Exception {
        String loginId = "u" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000_000L);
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
        return new Account(signup.get("userId").asLong(), bearer);
    }
}
