package com.focusgrow.backend.friend;

import com.focusgrow.backend.common.AuthUserId;
import com.focusgrow.backend.user.User;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 친구 API. 모든 요청에 Authorization: Bearer JWT 가 필요하다. */
@RestController
@RequestMapping("/api/friends")
public class FriendController {

    private final FriendService service;

    public FriendController(FriendService service) {
        this.service = service;
    }

    /** 내 친구 목록. */
    @GetMapping
    public FriendListResponse friends(@Parameter(hidden = true) @AuthUserId Long userId) {
        return new FriendListResponse(service.friends(userId));
    }

    /** 아이디(정확 일치)로 사용자 검색. */
    @GetMapping("/search")
    public FriendService.SearchResult search(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestParam String loginId
    ) {
        return service.search(userId, loginId);
    }

    @GetMapping("/requests/received")
    public FriendListResponse received(@Parameter(hidden = true) @AuthUserId Long userId) {
        return new FriendListResponse(service.received(userId));
    }

    @GetMapping("/requests/sent")
    public FriendListResponse sent(@Parameter(hidden = true) @AuthUserId Long userId) {
        return new FriendListResponse(service.sent(userId));
    }

    /** 친구 요청 보내기. 상대가 이미 나에게 요청한 상태면 바로 친구(ACCEPTED)가 된다. */
    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    public FriendService.RequestResult request(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @RequestBody FriendRequest request
    ) {
        return service.sendRequest(userId, request.loginId());
    }

    /** 받은 요청 수락. */
    @PostMapping("/requests/{friendshipId}/accept")
    public FriendService.RequestResult accept(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long friendshipId
    ) {
        return service.accept(userId, friendshipId);
    }

    /** 친구 끊기 / 받은 요청 거절 / 보낸 요청 취소. */
    @DeleteMapping("/{friendshipId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(
            @Parameter(hidden = true) @AuthUserId Long userId,
            @PathVariable Long friendshipId
    ) {
        service.remove(userId, friendshipId);
    }

    public record FriendRequest(String loginId) {}

    public record FriendListResponse(List<FriendService.FriendView> items) {}
}
