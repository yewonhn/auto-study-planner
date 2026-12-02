package com.focusgrow.backend;

import com.focusgrow.backend.board.PostCommentRepository;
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

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 계급별 게시판: 접근 규칙, 글/댓글 쓰기·고치기·지우기. */
@ActiveProfiles("demo")
@SpringBootTest
@Import(PlanningIntegrationTest.FixedTime.class)
class BoardApiTest {
    private static final String POSTS = "/api/posts";
    private static final String PASSWORD = "TestOnly1234!";
    private final JsonMapper json = new JsonMapper();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private PostRepository postRepository;
    @Autowired
    private PostCommentRepository commentRepository;
    private MockMvc http;

    @BeforeEach
    void setUp() {
        http = MockMvcBuilders.webAppContextSetup(context).build();
    }

    /** 다른 테스트가 users.deleteAll()을 할 때 글이 사용자를 붙잡고 있지 않도록 치운다. */
    @AfterEach
    void cleanUp() {
        commentRepository.deleteAll();
        postRepository.deleteAll();
    }

    @Test
    void writeThenReadListAndDetailWithComments() throws Exception {
        Account me = account("글쓴이", 5);           // 전부 5점 = 성인
        long postId = write(me, "ADULT", "FREE", "첫 글", "내용입니다");

        http.perform(post(POSTS + "/" + postId + "/comments").header("Authorization", me.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("content", "첫 댓글"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.authorNickname").value("글쓴이"))
                .andExpect(jsonPath("$.mine").value(true));

        http.perform(get(POSTS + "?boardGrade=ADULT&category=FREE").header("Authorization", me.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posts[0].postId").value(postId))
                .andExpect(jsonPath("$.posts[0].title").value("첫 글"))
                .andExpect(jsonPath("$.posts[0].commentCount").value(1))
                .andExpect(jsonPath("$.posts[0].mine").value(true));

        http.perform(get(POSTS + "/" + postId).header("Authorization", me.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.post.content").value("내용입니다"))
                .andExpect(jsonPath("$.comments.length()").value(1))
                .andExpect(jsonPath("$.comments[0].content").value("첫 댓글"));
    }

    @Test
    void onlyTheAuthorCanEditOrDelete() throws Exception {
        Account author = account("작성자", 5);
        Account other = account("다른사람", 5);
        long postId = write(author, "ADULT", "SUCCESS", "원래 제목", "원래 내용");

        http.perform(patch(POSTS + "/" + postId).header("Authorization", other.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("title", "남이 고침", "content", "x"))))
                .andExpect(status().isForbidden());
        http.perform(delete(POSTS + "/" + postId).header("Authorization", other.bearer()))
                .andExpect(status().isForbidden());

        http.perform(patch(POSTS + "/" + postId).header("Authorization", author.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("title", "고친 제목", "content", "고친 내용"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("고친 제목"));

        http.perform(delete(POSTS + "/" + postId).header("Authorization", author.bearer()))
                .andExpect(status().isNoContent());
        http.perform(get(POSTS + "/" + postId).header("Authorization", author.bearer()))
                .andExpect(status().isNotFound());
    }

    @Test
    void commentCanBeDeletedOnlyByItsAuthor() throws Exception {
        Account author = account("글주인", 5);
        Account other = account("댓글러", 5);
        long postId = write(author, "ADULT", "FREE", "댓글 시험", "내용");

        String response = http.perform(post(POSTS + "/" + postId + "/comments")
                        .header("Authorization", other.bearer())
                        .contentType(APPLICATION_JSON).content(body(Map.of("content", "남긴 댓글"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long commentId = json.readTree(response).get("commentId").asLong();

        http.perform(delete(POSTS + "/" + postId + "/comments/" + commentId)
                        .header("Authorization", author.bearer()))
                .andExpect(status().isForbidden());
        http.perform(delete(POSTS + "/" + postId + "/comments/" + commentId)
                        .header("Authorization", other.bearer()))
                .andExpect(status().isNoContent());
    }

    @Test
    void emptyOrTooLongInputIsRejected() throws Exception {
        Account me = account("검사", 5);
        http.perform(post(POSTS).header("Authorization", me.bearer()).contentType(APPLICATION_JSON)
                        .content(body(Map.of("boardGrade", "ADULT", "category", "FREE",
                                "title", "  ", "content", "내용"))))
                .andExpect(status().isBadRequest());
        http.perform(post(POSTS).header("Authorization", me.bearer()).contentType(APPLICATION_JSON)
                        .content(body(Map.of("boardGrade", "ADULT", "category", "FREE",
                                "title", "가".repeat(51), "content", "내용"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void missingTokenIsUnauthorized() throws Exception {
        http.perform(get(POSTS + "?boardGrade=CHILD")).andExpect(status().isUnauthorized());
    }

    /** 20문항 합계: 20점(전부 1) = 아기, 60점(전부 3) = 어린이, 100점(전부 5) = 성인. */
    @Test
    void boardAccessFollowsGrade() throws Exception {
        Account baby = account("아기", 1);
        Account child = account("어린이", 3);
        Account adult = account("성인", 5);

        http.perform(get(POSTS + "?boardGrade=CHILD").header("Authorization", baby.bearer()))
                .andExpect(status().isForbidden());

        http.perform(get(POSTS + "?boardGrade=CHILD").header("Authorization", child.bearer()))
                .andExpect(status().isOk());
        http.perform(get(POSTS + "?boardGrade=ADULT").header("Authorization", child.bearer()))
                .andExpect(status().isForbidden());
        http.perform(post(POSTS).header("Authorization", child.bearer()).contentType(APPLICATION_JSON)
                        .content(body(Map.of("boardGrade", "ADULT", "category", "FREE",
                                "title", "몰래", "content", "내용"))))
                .andExpect(status().isForbidden());

        http.perform(get(POSTS + "?boardGrade=CHILD").header("Authorization", adult.bearer()))
                .andExpect(status().isOk());
        http.perform(get(POSTS + "?boardGrade=ADULT").header("Authorization", adult.bearer()))
                .andExpect(status().isOk());
    }

    @Test
    void nobodyUsesABabyBoard() throws Exception {
        Account me = account("아기게시판", 5);
        http.perform(get(POSTS + "?boardGrade=BABY").header("Authorization", me.bearer()))
                .andExpect(status().isBadRequest());
    }

    private long write(Account account, String boardGrade, String category, String title, String content)
            throws Exception {
        String response = http.perform(post(POSTS).header("Authorization", account.bearer())
                        .contentType(APPLICATION_JSON)
                        .content(body(Map.of("boardGrade", boardGrade, "category", category,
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
