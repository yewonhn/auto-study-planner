package com.focusgrow.backend.friend;

import com.focusgrow.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/** 친구 관계 한 건. 요청이 수락되기 전에는 PENDING, 수락되면 ACCEPTED. 두 사용자 사이에는 한 건만 존재한다. */
@Entity
@Table(name = "friendship", uniqueConstraints = @UniqueConstraint(
        name = "uk_friendship_pair", columnNames = {"requester_user_id", "addressee_user_id"}))
@Getter
@NoArgsConstructor
public class Friendship {

    public enum Status { PENDING, ACCEPTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "friendship_id")
    private Long friendshipId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "requester_user_id", nullable = false)
    private User requester;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "addressee_user_id", nullable = false)
    private User addressee;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 10)
    private Status status;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    /** 수락 전에는 null. */
    private LocalDateTime acceptedAt;

    public Friendship(User requester, User addressee, LocalDateTime createdAt) {
        this.requester = requester;
        this.addressee = addressee;
        this.status = Status.PENDING;
        this.createdAt = createdAt;
    }

    void accept(LocalDateTime now) {
        this.status = Status.ACCEPTED;
        this.acceptedAt = now;
    }

    /** 이 관계에서 userId의 상대방. */
    public User otherOf(Long userId) {
        return requester.getUserId().equals(userId) ? addressee : requester;
    }

    public boolean involves(Long userId) {
        return requester.getUserId().equals(userId) || addressee.getUserId().equals(userId);
    }
}
