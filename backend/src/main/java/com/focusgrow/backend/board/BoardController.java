package com.focusgrow.backend.board;

import com.focusgrow.backend.common.AuthUserId;
import com.focusgrow.backend.user.User;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

/** 계급별 게시판 API. 모든 요청에 Authorization: Bearer JWT 가 필요하다. */
@RestController
@RequestMapping("/api/posts")
public class BoardController {

    private final BoardService service;

    public BoardController(BoardService service) {
        this.service = service;
    }

    @GetMapping
    public PostListResponse list(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestParam(required = false) User.Grade boardGrade,
            @RequestParam(required = false) PostCategory category,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long beforeId
    ) {
        BoardService.PostPage page = service.list(userId, boardGrade, category, limit, beforeId);
        List<PostResponse> items = page.posts().stream()
                .map(post -> PostResponse.of(post, page.commentCounts().getOrDefault(post.getPostId(), 0L), userId))
                .toList();
        Long nextBeforeId = page.hasMore() ? items.getLast().postId() : null;
        return new PostListResponse(items, page.hasMore(), nextBeforeId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PostResponse write(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestBody PostWriteRequest request
    ) {
        Post post = service.write(userId, request.boardGrade(), request.category(),
                request.title(), request.content());
        return PostResponse.of(post, 0, userId);
    }

    @GetMapping("/{postId}")
    public PostDetailResponse detail(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long postId
    ) {
        BoardService.PostDetail detail = service.detail(userId, postId);
        List<CommentResponse> comments = detail.comments().stream()
                .map(comment -> CommentResponse.of(comment, userId))
                .toList();
        return new PostDetailResponse(PostResponse.of(detail.post(), comments.size(), userId), comments);
    }

    @PatchMapping("/{postId}")
    public PostResponse edit(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long postId,
            @RequestBody PostEditRequest request
    ) {
        Post post = service.edit(userId, postId, request.title(), request.content());
        return PostResponse.of(post, 0, userId);
    }

    @DeleteMapping("/{postId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long postId
    ) {
        service.delete(userId, postId);
    }

    @PostMapping("/{postId}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public CommentResponse addComment(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long postId,
            @RequestBody CommentWriteRequest request
    ) {
        return CommentResponse.of(service.addComment(userId, postId, request.content()), userId);
    }

    @DeleteMapping("/{postId}/comments/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteComment(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long postId,
            @PathVariable Long commentId
    ) {
        service.deleteComment(userId, postId, commentId);
    }

    /** 글 신고. reason: ABUSE(욕설·비방), SEXUAL(선정적), SPAM(도배·광고), OTHER. 3번 쌓이면 hidden=true. */
    @PostMapping("/{postId}/report")
    public ReportResponse reportPost(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long postId,
            @RequestBody ReportRequest request
    ) {
        return ReportResponse.of(service.reportPost(userId, postId, request.reason()));
    }

    @PostMapping("/{postId}/comments/{commentId}/report")
    public ReportResponse reportComment(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long postId,
            @PathVariable Long commentId,
            @RequestBody ReportRequest request
    ) {
        return ReportResponse.of(service.reportComment(userId, postId, commentId, request.reason()));
    }

    public record ReportRequest(PostReport.Reason reason) {}

    public record ReportResponse(boolean reported, boolean hidden) {
        static ReportResponse of(BoardService.ReportResult result) {
            return new ReportResponse(true, result.hidden());
        }
    }

    public record PostWriteRequest(User.Grade boardGrade, PostCategory category, String title, String content) {}

    public record PostEditRequest(String title, String content) {}

    public record CommentWriteRequest(String content) {}

    /** 작성자의 아이디(loginId)는 내보내지 않고 캐릭터 닉네임과 등급만 보여 준다. */
    public record PostResponse(
            Long postId, User.Grade boardGrade, PostCategory category, String title, String content,
            String authorNickname, User.Grade authorGrade, long commentCount,
            LocalDateTime createdAt, LocalDateTime updatedAt, boolean mine
    ) {
        static PostResponse of(Post post, long commentCount, Long viewerId) {
            User author = post.getUser();
            String nickname = author.getCharacterNickname() == null ? "익명" : author.getCharacterNickname();
            return new PostResponse(
                    post.getPostId(), post.getBoardGrade(), post.getCategory(), post.getTitle(), post.getContent(),
                    nickname, author.getGrade(), commentCount,
                    post.getCreatedAt(), post.getUpdatedAt(), author.getUserId().equals(viewerId));
        }
    }

    public record CommentResponse(
            Long commentId, String authorNickname, User.Grade authorGrade,
            String content, LocalDateTime createdAt, boolean mine
    ) {
        static CommentResponse of(PostComment comment, Long viewerId) {
            User author = comment.getUser();
            String nickname = author.getCharacterNickname() == null ? "익명" : author.getCharacterNickname();
            return new CommentResponse(comment.getCommentId(), nickname, author.getGrade(),
                    comment.getContent(), comment.getCreatedAt(), author.getUserId().equals(viewerId));
        }
    }

    public record PostListResponse(List<PostResponse> posts, boolean hasMore, Long nextBeforeId) {}

    public record PostDetailResponse(PostResponse post, List<CommentResponse> comments) {}
}
