package com.focusgrow.backend.message;

import com.focusgrow.backend.common.BannedWordFilter;
import com.focusgrow.backend.common.ForbiddenException;
import com.focusgrow.backend.common.UnauthorizedException;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * 계급별 쪽지바 규칙(제안서 v1.4)
 *  - 아기:  열람·작성 모두 차단
 *  - 어린이: 같은 어린이 쪽지만 열람, 작성 가능
 *  - 성인:  어린이·성인 쪽지를 모두 열람, 작성 가능
 * 등급 판단은 토큰이 가리키는 계정의 저장된 등급으로만 한다.
 */
@Service
public class MessageService {

    static final int MAX_CONTENT_LENGTH = 200;
    static final int DEFAULT_LIMIT = 30;
    static final int MAX_LIMIT = 100;

    private final MessageRepository messages;
    private final UserRepository users;
    private final Clock clock;
    private final BannedWordFilter bannedWordFilter;

    public MessageService(MessageRepository messages, UserRepository users, Clock clock,
                          BannedWordFilter bannedWordFilter) {
        this.messages = messages;
        this.users = users;
        this.clock = clock;
        this.bannedWordFilter = bannedWordFilter;
    }

    /** 조회 결과. hasMore가 true이면 마지막 쪽지의 ID를 beforeId로 보내 다음 쪽지를 받는다. */
    public record Page(List<Message> messages, boolean hasMore) {}

    @Transactional(readOnly = true)
    public Page list(Long userId, Integer limit, Long beforeId) {
        User user = requireUser(userId);
        Set<User.Grade> readable = readableGrades(user);

        int size = limit == null ? DEFAULT_LIMIT : limit;
        if (size < 1 || size > MAX_LIMIT) {
            throw new IllegalArgumentException("limit은 1~" + MAX_LIMIT + " 사이여야 합니다.");
        }
        if (beforeId != null && beforeId < 1) {
            throw new IllegalArgumentException("beforeId는 1 이상이어야 합니다.");
        }

        // 한 건 더 읽어서 다음 쪽지가 있는지 판단한다.
        var paging = PageRequest.of(0, size + 1);
        List<Message> found = beforeId == null
                ? messages.findByAuthorGradeInOrderByMessageIdDesc(readable, paging)
                : messages.findByAuthorGradeInAndMessageIdLessThanOrderByMessageIdDesc(readable, beforeId, paging);

        boolean hasMore = found.size() > size;
        return new Page(hasMore ? found.subList(0, size) : found, hasMore);
    }

    @Transactional
    public Message write(Long userId, String content) {
        User user = requireUser(userId);
        requireCanWrite(user);

        String text = content == null ? "" : content.strip();
        if (text.isEmpty()) {
            throw new IllegalArgumentException("쪽지 내용을 입력해 주세요.");
        }
        if (text.codePointCount(0, text.length()) > MAX_CONTENT_LENGTH) {
            throw new IllegalArgumentException("쪽지는 " + MAX_CONTENT_LENGTH + "자 이하여야 합니다.");
        }
        if (bannedWordFilter.containsBannedText(text)) {
            throw new IllegalArgumentException("사용할 수 없는 단어가 포함되어 있어요. 다른 표현으로 바꿔 주세요.");
        }
        return messages.save(new Message(user, user.getGrade(), text, LocalDateTime.now(clock)));
    }

    private User requireUser(Long userId) {
        return users.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
    }

    private Set<User.Grade> readableGrades(User user) {
        User.Grade grade = user.getGrade();
        if (grade == null) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        return switch (grade) {
            case BABY -> throw new ForbiddenException("아기 단계에서는 쪽지를 볼 수 없습니다.");
            case CHILD -> Set.of(User.Grade.CHILD);
            case ADULT -> Set.of(User.Grade.CHILD, User.Grade.ADULT);
        };
    }

    private void requireCanWrite(User user) {
        User.Grade grade = user.getGrade();
        if (grade == null) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        if (grade == User.Grade.BABY) {
            throw new ForbiddenException("아기 단계에서는 쪽지를 쓸 수 없습니다.");
        }
    }
}
