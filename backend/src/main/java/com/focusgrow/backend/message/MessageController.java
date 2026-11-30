package com.focusgrow.backend.message;

import com.focusgrow.backend.common.AuthUserId;
import com.focusgrow.backend.user.User;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

/** 계급별 하단 쪽지바 API. 모든 요청에 Authorization: Bearer JWT 가 필요하다. */
@RestController
@RequestMapping("/api/messages")
public class MessageController {

    private final MessageService service;

    public MessageController(MessageService service) {
        this.service = service;
    }

    @GetMapping
    public MessageListResponse list(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long beforeId
    ) {
        MessageService.Page page = service.list(userId, limit, beforeId);
        List<MessageResponse> items = page.messages().stream()
                .map(message -> MessageResponse.of(message, userId))
                .toList();
        Long nextBeforeId = page.hasMore() ? items.getLast().messageId() : null;
        return new MessageListResponse(items, page.hasMore(), nextBeforeId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse write(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestBody MessageWriteRequest request
    ) {
        return MessageResponse.of(service.write(userId, request.content()), userId);
    }

    public record MessageWriteRequest(String content) {}

    /** 작성자의 아이디(loginId)는 내보내지 않고 캐릭터 닉네임만 보여 준다. */
    public record MessageResponse(
            Long messageId,
            User.Grade authorGrade,
            String authorNickname,
            String content,
            LocalDateTime createdAt,
            boolean mine
    ) {
        static MessageResponse of(Message message, Long viewerId) {
            User author = message.getUser();
            String nickname = author.getCharacterNickname() == null ? "익명" : author.getCharacterNickname();
            return new MessageResponse(
                    message.getMessageId(), message.getAuthorGrade(), nickname,
                    message.getContent(), message.getCreatedAt(),
                    author.getUserId().equals(viewerId));
        }
    }

    public record MessageListResponse(List<MessageResponse> messages, boolean hasMore, Long nextBeforeId) {}
}
