package com.focusgrow.backend.friend;

import com.focusgrow.backend.common.ConflictException;
import com.focusgrow.backend.common.ForbiddenException;
import com.focusgrow.backend.common.NotFoundException;
import com.focusgrow.backend.common.UnauthorizedException;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 친구 기능. 친구는 "아이디(loginId)로 검색 → 요청 → 상대가 수락"으로 맺는다.
 * 닉네임은 중복될 수 있어서 검색은 아이디 정확 일치로만 한다.
 * 친구끼리만 서로의 공부 일정을 볼 수 있다(같이하자 기능에서 areFriends로 확인한다).
 */
@Service
public class FriendService {

    private final FriendshipRepository friendships;
    private final UserRepository users;
    private final Clock clock;

    public FriendService(FriendshipRepository friendships, UserRepository users, Clock clock) {
        this.friendships = friendships;
        this.users = users;
        this.clock = clock;
    }

    /** 검색 결과. relation: NONE(아무 사이 아님), FRIEND, REQUEST_SENT(내가 요청함), REQUEST_RECEIVED(상대가 요청함). */
    public record SearchResult(String loginId, String characterNickname, User.Grade grade,
                               String relation, Long friendshipId) {}

    /** 친구/요청 한 건. 상대방 정보만 담는다. */
    public record FriendView(Long friendshipId, String loginId, String characterNickname,
                             User.Grade grade, LocalDateTime createdAt) {}

    public record RequestResult(Long friendshipId, Friendship.Status status) {}

    @Transactional(readOnly = true)
    public SearchResult search(Long userId, String loginId) {
        requireDiagnosed(requireUser(userId));
        User target = requireTarget(userId, loginId);
        Optional<Friendship> relation = findBetween(userId, target.getUserId());
        String label = "NONE";
        Long friendshipId = null;
        if (relation.isPresent()) {
            Friendship f = relation.get();
            friendshipId = f.getFriendshipId();
            if (f.getStatus() == Friendship.Status.ACCEPTED) {
                label = "FRIEND";
            } else {
                label = f.getRequester().getUserId().equals(userId) ? "REQUEST_SENT" : "REQUEST_RECEIVED";
            }
        }
        return new SearchResult(target.getLoginId(), target.getCharacterNickname(), target.getGrade(),
                label, friendshipId);
    }

    @Transactional
    public RequestResult sendRequest(Long userId, String loginId) {
        User me = requireDiagnosed(requireUser(userId));
        User target = requireTarget(userId, loginId);

        Optional<Friendship> existing = findBetween(userId, target.getUserId());
        if (existing.isPresent()) {
            Friendship f = existing.get();
            if (f.getStatus() == Friendship.Status.ACCEPTED) {
                throw new ConflictException("이미 친구예요.");
            }
            if (f.getRequester().getUserId().equals(userId)) {
                throw new ConflictException("이미 친구 요청을 보냈어요.");
            }
            // 상대가 먼저 나에게 요청을 보낸 상태에서 내가 요청하면 바로 친구가 된다.
            f.accept(LocalDateTime.now(clock));
            return new RequestResult(f.getFriendshipId(), f.getStatus());
        }
        Friendship saved = friendships.save(new Friendship(me, target, LocalDateTime.now(clock)));
        return new RequestResult(saved.getFriendshipId(), saved.getStatus());
    }

    @Transactional
    public RequestResult accept(Long userId, Long friendshipId) {
        requireUser(userId);
        Friendship f = requireFriendship(friendshipId);
        if (!f.getAddressee().getUserId().equals(userId)) {
            throw new ForbiddenException("내가 받은 요청만 수락할 수 있어요.");
        }
        if (f.getStatus() == Friendship.Status.ACCEPTED) {
            throw new ConflictException("이미 수락한 요청이에요.");
        }
        f.accept(LocalDateTime.now(clock));
        return new RequestResult(f.getFriendshipId(), f.getStatus());
    }

    /** 친구 끊기, 받은 요청 거절, 보낸 요청 취소를 모두 이것으로 처리한다(관련된 두 사람 중 누구든 가능). */
    @Transactional
    public void remove(Long userId, Long friendshipId) {
        requireUser(userId);
        Friendship f = requireFriendship(friendshipId);
        if (!f.involves(userId)) {
            throw new ForbiddenException("내 친구 관계만 지울 수 있어요.");
        }
        friendships.delete(f);
    }

    @Transactional(readOnly = true)
    public List<FriendView> friends(Long userId) {
        requireUser(userId);
        return friendships.findFriends(userId).stream()
                .map(f -> view(f, f.otherOf(userId), f.getAcceptedAt() == null ? f.getCreatedAt() : f.getAcceptedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<FriendView> received(Long userId) {
        requireUser(userId);
        return friendships.findReceived(userId, Friendship.Status.PENDING).stream()
                .map(f -> view(f, f.getRequester(), f.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<FriendView> sent(Long userId) {
        requireUser(userId);
        return friendships.findSent(userId, Friendship.Status.PENDING).stream()
                .map(f -> view(f, f.getAddressee(), f.getCreatedAt()))
                .toList();
    }

    /** 친구 관계(friendshipId)에서 내 상대방의 userId. 수락된 친구 사이일 때만 허용한다. */
    @Transactional(readOnly = true)
    public Long friendUserIdOf(Long userId, Long friendshipId) {
        requireUser(userId);
        Friendship f = requireFriendship(friendshipId);
        if (!f.involves(userId) || f.getStatus() != Friendship.Status.ACCEPTED) {
            throw new ForbiddenException("친구끼리만 볼 수 있어요.");
        }
        return f.otherOf(userId).getUserId();
    }

    /** 두 사람이 서로 친구인지(같이하자 등 다른 기능에서 사용). */
    @Transactional(readOnly = true)
    public boolean areFriends(Long a, Long b) {
        return friendships.areFriends(a, b);
    }

    private FriendView view(Friendship f, User other, LocalDateTime time) {
        return new FriendView(f.getFriendshipId(), other.getLoginId(), other.getCharacterNickname(),
                other.getGrade(), time);
    }

    private Optional<Friendship> findBetween(Long a, Long b) {
        Optional<Friendship> forward = friendships.findByRequesterUserIdAndAddresseeUserId(a, b);
        return forward.isPresent() ? forward : friendships.findByRequesterUserIdAndAddresseeUserId(b, a);
    }

    private User requireTarget(Long userId, String loginId) {
        if (loginId == null || loginId.isBlank()) {
            throw new IllegalArgumentException("친구의 아이디를 입력해 주세요.");
        }
        User target = users.findByLoginId(loginId.strip())
                .filter(User::isDiagnosisCompleted)
                .orElseThrow(() -> new NotFoundException("해당 아이디의 사용자를 찾을 수 없어요."));
        if (target.getUserId().equals(userId)) {
            throw new IllegalArgumentException("나 자신은 친구로 추가할 수 없어요.");
        }
        return target;
    }

    private Friendship requireFriendship(Long friendshipId) {
        return friendships.findWithUsersByFriendshipId(friendshipId)
                .orElseThrow(() -> new NotFoundException("친구 요청을 찾을 수 없어요."));
    }

    private User requireUser(Long userId) {
        return users.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
    }

    private User requireDiagnosed(User user) {
        if (!user.isDiagnosisCompleted()) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        return user;
    }
}
