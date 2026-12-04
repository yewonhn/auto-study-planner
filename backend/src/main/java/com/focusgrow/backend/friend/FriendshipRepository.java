package com.focusgrow.backend.friend;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FriendshipRepository extends JpaRepository<Friendship, Long> {

    @EntityGraph(attributePaths = {"requester", "addressee"})
    Optional<Friendship> findWithUsersByFriendshipId(Long friendshipId);

    Optional<Friendship> findByRequesterUserIdAndAddresseeUserId(Long requesterId, Long addresseeId);

    /** 나와 관련된(보냈거나 받은) 관계 중 status가 같은 것들. 최근 것이 먼저 나온다. */
    @Query("select f from Friendship f join fetch f.requester join fetch f.addressee "
            + "where f.status = :status "
            + "and (f.requester.userId = :userId or f.addressee.userId = :userId) "
            + "order by f.friendshipId desc")
    List<Friendship> findByUserAndStatus(@Param("userId") Long userId, @Param("status") Friendship.Status status);

    /** 내가 받은 요청들. */
    @Query("select f from Friendship f join fetch f.requester join fetch f.addressee "
            + "where f.status = :status and f.addressee.userId = :userId order by f.friendshipId desc")
    List<Friendship> findReceived(@Param("userId") Long userId, @Param("status") Friendship.Status status);

    /** 내가 보낸 요청들. */
    @Query("select f from Friendship f join fetch f.requester join fetch f.addressee "
            + "where f.status = :status and f.requester.userId = :userId order by f.friendshipId desc")
    List<Friendship> findSent(@Param("userId") Long userId, @Param("status") Friendship.Status status);

    /** 두 사람이 서로 친구(수락됨)인지. 방향은 상관없다. */
    @Query("select count(f) > 0 from Friendship f "
            + "where f.status = :status "
            + "and ((f.requester.userId = :a and f.addressee.userId = :b) "
            + "or (f.requester.userId = :b and f.addressee.userId = :a))")
    boolean existsBetween(@Param("a") Long a, @Param("b") Long b, @Param("status") Friendship.Status status);

    default List<Friendship> findFriends(Long userId) {
        return findByUserAndStatus(userId, Friendship.Status.ACCEPTED);
    }

    default boolean areFriends(Long a, Long b) {
        return existsBetween(a, b, Friendship.Status.ACCEPTED);
    }
}
