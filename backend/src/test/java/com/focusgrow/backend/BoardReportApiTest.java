package com.focusgrow.backend;

import com.focusgrow.backend.board.PostCommentRepository;
import com.focusgrow.backend.board.PostReportRepository;
import com.focusgrow.backend.board.PostRepository;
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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 게시판 신고: 3번 쌓이면 숨김, 본인 글 신고 금지, 중복 신고 금지. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class BoardReportApiTest {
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
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    /** 다른 테스트가 users.deleteAll()을 할 때 신고/글이 사용자를 붙잡고 있지 않도록 치운다. */
    @AfterEach
    void cleanUp() {
        reportRepository.deleteAll();
        commentRepository.deleteAll();
        postRepository.deleteAll();
    }

    @Test
    void postIsHiddenAfterThreeReports() throws Exception {
        Account author = account("작성자", 5);
        Account r1 = account("열공이", 5);
        Account r2 = account("열공이", 5);
        Account r3 = account("열공이", 5);
        long postId = write(author, "나쁜 글", "내용");

        reportPost(r1, postId, "ABUSE").andExpect(status().isOk())
                .andExpect(jsonPath("$.reported").value(true)).andExpect(jsonPath("$.hidden").value(false));
        reportPost(r2, postId, "SPAM").andExpect(status().isOk()).andExpect(jsonPath("$.hidden").value(false));

        // 2번까지는 아직 보인다
        http.perform(get(POSTS + "?boardGrade=ADULT").header("Authorization", r1.bearer()))
                .andExpect(jsonPath("$.posts.length()").value(1));

        reportPost(r3, postId, "OTHER").andExpect(status().isOk()).andExpect(jsonPath("$.hidden").value(true));

        // 3번째 신고부터는 목록과 상세에서 사라진다
        http.perform(get(POSTS + "?boardGrade=ADULT").header("Authorization", r1.bearer()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.posts.length()").value(0));
        http.perform(get(POSTS + "/" + postId).header("Authorization", r1.bearer()))
                .andExpect(status().isNotFound());
        // 숨겨진 글에는 댓글도 달 수 없다
        http.perform(post(POSTS + "/" + postId + "/comments").header("Authorization", r1.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("content", "댓글"))))
                .andExpect(status().isNotFound());
    }

    @Test
    void cannotReportOwnPostOrReportTwiceOrWithoutReason() throws Exception {
        Account author = account("작성자", 5);
        Account other = account("열공이", 5);
        long postId = write(author, "글", "내용");

        reportPost(author, postId, "ABUSE").andExpect(status().isForbidden());
        reportPost(other, postId, "ABUSE").andExpect(status().isOk());
        reportPost(other, postId, "SPAM").andExpect(status().isConflict());
        http.perform(post(POSTS + "/" + postId + "/report").header("Authorization", other.bearer())
                        .contentType(APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        reportPost(other, 999_999L, "ABUSE").andExpect(status().isNotFound());
    }

    @Test
    void babyCannotReport() throws Exception {
        Account author = account("작성자", 5);
        Account baby = account("아기", 1);           // 전부 1점 = 아기
        long postId = write(author, "글", "내용");
        reportPost(baby, postId, "ABUSE").andExpect(status().isForbidden());
    }

    @Test
    void commentIsHiddenAfterThreeReports() throws Exception {
        Account author = account("작성자", 5);
        Account commenter = account("댓글러", 5);
        Account r1 = account("열공이", 5);
        Account r2 = account("열공이", 5);
        Account r3 = account("열공이", 5);
        long postId = write(author, "글", "내용");
        long commentId = comment(commenter, postId, "나쁜 댓글");

        reportComment(commenter, postId, commentId).andExpect(status().isForbidden());
        reportComment(r1, postId, commentId).andExpect(status().isOk()).andExpect(jsonPath("$.hidden").value(false));
        reportComment(r1, postId, commentId).andExpect(status().isConflict());
        reportComment(r2, postId, commentId).andExpect(status().isOk());
        http.perform(get(POSTS + "/" + postId).header("Authorization", r1.bearer()))
                .andExpect(jsonPath("$.comments.length()").value(1));

        reportComment(r3, postId, commentId).andExpect(status().isOk()).andExpect(jsonPath("$.hidden").value(true));

        http.perform(get(POSTS + "/" + postId).header("Authorization", r1.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.comments.length()").value(0));
        http.perform(get(POSTS + "?boardGrade=ADULT").header("Authorization", r1.bearer()))
                .andExpect(jsonPath("$.posts[0].commentCount").value(0));
        reportComment(account("열공이", 5), postId, 999_999L).andExpect(status().isNotFound());
    }

    @Test
    void deletingAReportedPostRemovesItsReports() throws Exception {
        Account author = account("작성자", 5);
        Account reporter = account("열공이", 5);
        long postId = write(author, "글", "내용");
        long commentId = comment(author, postId, "댓글");
        reportPost(reporter, postId, "ABUSE").andExpect(status().isOk());
        reportComment(reporter, postId, commentId).andExpect(status().isOk());
        assertEquals(2, reportRepository.count());

        http.perform(delete(POSTS + "/" + postId).header("Authorization", author.bearer()))
                .andExpect(status().isNoContent());
        assertEquals(0, reportRepository.count());
    }

    private org.springframework.test.web.servlet.ResultActions reportPost(Account who, long postId, String reason)
            throws Exception {
        return http.perform(post(POSTS + "/" + postId + "/report").header("Authorization", who.bearer())
                .contentType(APPLICATION_JSON).content(body(Map.of("reason", reason))));
    }

    private org.springframework.test.web.servlet.ResultActions reportComment(Account who, long postId, long commentId)
            throws Exception {
        return http.perform(post(POSTS + "/" + postId + "/comments/" + commentId + "/report")
                .header("Authorization", who.bearer())
                .contentType(APPLICATION_JSON).content(body(Map.of("reason", "ABUSE"))));
    }

    private long write(Account account, String title, String content) throws Exception {
        String response = http.perform(post(POSTS).header("Authorization", account.bearer())
                        .contentType(APPLICATION_JSON)
                        .content(body(Map.of("boardGrade", "ADULT", "category", "FREE",
                                "title", title, "content", content))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("postId").asLong();
    }

    private long comment(Account account, long postId, String content) throws Exception {
        String response = http.perform(post(POSTS + "/" + postId + "/comments")
                        .header("Authorization", account.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("content", content))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("commentId").asLong();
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
