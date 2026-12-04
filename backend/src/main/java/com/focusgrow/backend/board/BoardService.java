package com.focusgrow.backend.board;

import com.focusgrow.backend.common.BannedWordFilter;
import com.focusgrow.backend.common.ConflictException;
import com.focusgrow.backend.common.ForbiddenException;
import com.focusgrow.backend.common.NotFoundException;
import com.focusgrow.backend.common.UnauthorizedException;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 계급별 게시판 규칙(프론트 Board.js와 같다)
 *  - 아기:  열람·작성 모두 차단
 *  - 어린이: 어린이 게시판만 열람·작성
 *  - 성인:  어린이·성인 게시판을 열람·작성
 * 글과 댓글은 쓴 사람만 고치거나 지울 수 있다.
 * 신고가 3번 쌓인 글/댓글은 자동으로 숨겨진다(목록·상세에서 보이지 않는다).
 */
@Service
public class BoardService {

    static final int MAX_TITLE_LENGTH = 50;
    static final int MAX_CONTENT_LENGTH = 1000;
    static final int MAX_COMMENT_LENGTH = 300;
    static final int DEFAULT_LIMIT = 20;
    static final int MAX_LIMIT = 100;
    static final int REPORT_HIDE_THRESHOLD = 3;

    private final PostRepository posts;
    private final PostCommentRepository comments;
    private final PostReportRepository reports;
    private final UserRepository users;
    private final Clock clock;
    private final BannedWordFilter bannedWordFilter;

    public BoardService(PostRepository posts, PostCommentRepository comments, PostReportRepository reports,
                        UserRepository users, Clock clock, BannedWordFilter bannedWordFilter) {
        this.posts = posts;
        this.comments = comments;
        this.reports = reports;
        this.users = users;
        this.clock = clock;
        this.bannedWordFilter = bannedWordFilter;
    }

    public record PostPage(List<Post> posts, Map<Long, Long> commentCounts, boolean hasMore) {}

    public record PostDetail(Post post, List<PostComment> comments) {}

    @Transactional(readOnly = true)
    public PostPage list(Long userId, User.Grade boardGrade, PostCategory category,
                         Integer limit, Long beforeId) {
        User user = requireUser(userId);
        // boardGrade를 생략하면 내 등급이 볼 수 있는 게시판의 글을 합쳐서 준다(어린이=어린이, 성인=어린이+성인).
        Set<User.Grade> grades;
        if (boardGrade == null) {
            grades = readableGrades(user);
        } else {
            requireBoardAccess(user, boardGrade);
            grades = Set.of(boardGrade);
        }

        int size = limit == null ? DEFAULT_LIMIT : limit;
        if (size < 1 || size > MAX_LIMIT) {
            throw new IllegalArgumentException("limit은 1~" + MAX_LIMIT + " 사이여야 합니다.");
        }
        if (beforeId != null && beforeId < 1) {
            throw new IllegalArgumentException("beforeId는 1 이상이어야 합니다.");
        }

        // 한 건 더 읽어서 다음 글이 있는지 판단한다.
        var paging = PageRequest.of(0, size + 1);
        List<Post> found;
        if (category == null) {
            found = beforeId == null
                    ? posts.findByBoardGradeInAndHiddenFalseOrderByPostIdDesc(grades, paging)
                    : posts.findByBoardGradeInAndHiddenFalseAndPostIdLessThanOrderByPostIdDesc(grades, beforeId, paging);
        } else {
            found = beforeId == null
                    ? posts.findByBoardGradeInAndCategoryAndHiddenFalseOrderByPostIdDesc(grades, category, paging)
                    : posts.findByBoardGradeInAndCategoryAndHiddenFalseAndPostIdLessThanOrderByPostIdDesc(
                            grades, category, beforeId, paging);
        }
        boolean hasMore = found.size() > size;
        List<Post> page = hasMore ? found.subList(0, size) : found;

        Map<Long, Long> counts = new HashMap<>();
        if (!page.isEmpty()) {
            for (Object[] row : comments.countByPostIds(page.stream().map(Post::getPostId).toList())) {
                counts.put((Long) row[0], (Long) row[1]);
            }
        }
        return new PostPage(page, counts, hasMore);
    }

    @Transactional
    public Post write(Long userId, User.Grade boardGrade, PostCategory category,
                      String title, String content) {
        User user = requireUser(userId);
        // boardGrade를 생략하면 내 등급의 게시판에 쓴다(어린이→CHILD, 성인→ADULT).
        if (boardGrade == null) {
            boardGrade = ownBoardGrade(user);
        }
        requireBoardAccess(user, boardGrade);
        if (category == null) {
            throw new IllegalArgumentException("카테고리를 선택해 주세요.");
        }
        return posts.save(new Post(user, boardGrade, category,
                cleanTitle(title), cleanContent(content), LocalDateTime.now(clock)));
    }

    @Transactional(readOnly = true)
    public PostDetail detail(Long userId, Long postId) {
        User user = requireUser(userId);
        Post post = requireVisiblePost(postId);
        requireBoardAccess(user, post.getBoardGrade());
        return new PostDetail(post, comments.findByPostPostIdAndHiddenFalseOrderByCommentIdAsc(postId));
    }

    @Transactional
    public Post edit(Long userId, Long postId, String title, String content) {
        User user = requireUser(userId);
        Post post = requireVisiblePost(postId);
        requireBoardAccess(user, post.getBoardGrade());
        requireAuthor(post.getUser(), userId, "본인이 쓴 글만 고칠 수 있습니다.");
        post.edit(cleanTitle(title), cleanContent(content), LocalDateTime.now(clock));
        return post;
    }

    @Transactional
    public void delete(Long userId, Long postId) {
        User user = requireUser(userId);
        Post post = requirePost(postId);
        requireBoardAccess(user, post.getBoardGrade());
        requireAuthor(post.getUser(), userId, "본인이 쓴 글만 지울 수 있습니다.");
        reports.deleteByCommentsOfPost(PostReport.TargetType.COMMENT, postId);
        reports.deleteByTarget(PostReport.TargetType.POST, postId);
        comments.deleteAllByPostId(postId);
        posts.delete(post);
    }

    @Transactional
    public PostComment addComment(Long userId, Long postId, String content) {
        User user = requireUser(userId);
        Post post = requireVisiblePost(postId);
        requireBoardAccess(user, post.getBoardGrade());
        return comments.save(new PostComment(post, user, cleanComment(content), LocalDateTime.now(clock)));
    }

    @Transactional
    public void deleteComment(Long userId, Long postId, Long commentId) {
        User user = requireUser(userId);
        Post post = requirePost(postId);
        requireBoardAccess(user, post.getBoardGrade());
        PostComment comment = comments.findById(commentId)
                .filter(found -> found.getPost().getPostId().equals(postId))
                .orElseThrow(() -> new NotFoundException("댓글을 찾을 수 없습니다."));
        requireAuthor(comment.getUser(), userId, "본인이 쓴 댓글만 지울 수 있습니다.");
        reports.deleteByTarget(PostReport.TargetType.COMMENT, commentId);
        comments.delete(comment);
    }

    /** 신고 결과. hidden이 true면 이번 신고로 숨김 기준(3회)에 도달해 글이 숨겨졌다는 뜻이다. */
    public record ReportResult(boolean hidden) {}

    @Transactional
    public ReportResult reportPost(Long userId, Long postId, PostReport.Reason reason) {
        User user = requireUser(userId);
        Post post = requireVisiblePost(postId);
        requireBoardAccess(user, post.getBoardGrade());
        requireNotOwn(post.getUser(), userId, "본인 글은 신고할 수 없습니다.");
        saveReport(user, PostReport.TargetType.POST, postId, reason, "이미 신고한 글입니다.");
        if (reports.countByTargetTypeAndTargetId(PostReport.TargetType.POST, postId) >= REPORT_HIDE_THRESHOLD) {
            post.hide();
        }
        return new ReportResult(post.isHidden());
    }

    @Transactional
    public ReportResult reportComment(Long userId, Long postId, Long commentId, PostReport.Reason reason) {
        User user = requireUser(userId);
        Post post = requireVisiblePost(postId);
        requireBoardAccess(user, post.getBoardGrade());
        PostComment comment = comments.findById(commentId)
                .filter(found -> found.getPost().getPostId().equals(postId) && !found.isHidden())
                .orElseThrow(() -> new NotFoundException("댓글을 찾을 수 없습니다."));
        requireNotOwn(comment.getUser(), userId, "본인 댓글은 신고할 수 없습니다.");
        saveReport(user, PostReport.TargetType.COMMENT, commentId, reason, "이미 신고한 댓글입니다.");
        if (reports.countByTargetTypeAndTargetId(PostReport.TargetType.COMMENT, commentId) >= REPORT_HIDE_THRESHOLD) {
            comment.hide();
        }
        return new ReportResult(comment.isHidden());
    }

    private void saveReport(User reporter, PostReport.TargetType type, Long targetId,
                            PostReport.Reason reason, String duplicateMessage) {
        if (reason == null) {
            throw new IllegalArgumentException("신고 사유를 선택해 주세요.");
        }
        if (reports.existsByReporterUserIdAndTargetTypeAndTargetId(reporter.getUserId(), type, targetId)) {
            throw new ConflictException(duplicateMessage);
        }
        reports.save(new PostReport(reporter, type, targetId, reason, LocalDateTime.now(clock)));
    }

    private void requireNotOwn(User author, Long userId, String message) {
        if (author.getUserId().equals(userId)) {
            throw new ForbiddenException(message);
        }
    }

    private User requireUser(Long userId) {
        return users.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
    }

    private Post requirePost(Long postId) {
        return posts.findWithUserByPostId(postId)
                .orElseThrow(() -> new NotFoundException("게시글을 찾을 수 없습니다."));
    }

    /** 신고가 쌓여 숨겨진 글은 없는 글처럼 404로 응답한다. */
    private Post requireVisiblePost(Long postId) {
        Post post = requirePost(postId);
        if (post.isHidden()) {
            throw new NotFoundException("게시글을 찾을 수 없습니다.");
        }
        return post;
    }

    private void requireAuthor(User author, Long userId, String message) {
        if (!author.getUserId().equals(userId)) {
            throw new ForbiddenException(message);
        }
    }

    private void requireBoardAccess(User user, User.Grade boardGrade) {
        if (boardGrade == null) {
            throw new IllegalArgumentException("게시판 등급(boardGrade)을 지정해 주세요.");
        }
        if (boardGrade == User.Grade.BABY) {
            throw new IllegalArgumentException("게시판은 CHILD 또는 ADULT만 있습니다.");
        }
        User.Grade grade = user.getGrade();
        if (grade == null) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        boolean allowed = switch (grade) {
            case BABY -> false;
            case CHILD -> boardGrade == User.Grade.CHILD;
            case ADULT -> true;
        };
        if (!allowed) {
            throw new ForbiddenException(grade == User.Grade.BABY
                    ? "아기 단계에서는 게시판을 이용할 수 없습니다."
                    : "이 게시판은 이용할 수 없는 등급입니다.");
        }
    }

    /** 내 등급이 볼 수 있는 게시판 등급들. */
    private Set<User.Grade> readableGrades(User user) {
        User.Grade grade = user.getGrade();
        if (grade == null) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        return switch (grade) {
            case BABY -> throw new ForbiddenException("아기 단계에서는 게시판을 이용할 수 없습니다.");
            case CHILD -> Set.of(User.Grade.CHILD);
            case ADULT -> Set.of(User.Grade.CHILD, User.Grade.ADULT);
        };
    }

    private User.Grade ownBoardGrade(User user) {
        User.Grade grade = user.getGrade();
        if (grade == null) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        if (grade == User.Grade.BABY) {
            throw new ForbiddenException("아기 단계에서는 게시판을 이용할 수 없습니다.");
        }
        return grade;
    }

    private String cleanTitle(String title) {
        return clean(title, MAX_TITLE_LENGTH, "제목");
    }

    private String cleanContent(String content) {
        return clean(content, MAX_CONTENT_LENGTH, "내용");
    }

    private String cleanComment(String content) {
        return clean(content, MAX_COMMENT_LENGTH, "댓글");
    }

    private String clean(String value, int max, String label) {
        String text = value == null ? "" : value.strip();
        if (text.isEmpty()) {
            throw new IllegalArgumentException(label + "을(를) 입력해 주세요.");
        }
        if (text.codePointCount(0, text.length()) > max) {
            throw new IllegalArgumentException(label + "은(는) " + max + "자 이하여야 합니다.");
        }
        if (bannedWordFilter.containsBannedText(text)) {
            throw new IllegalArgumentException("사용할 수 없는 단어가 포함되어 있어요. 다른 표현으로 바꿔 주세요.");
        }
        return text;
    }
}
