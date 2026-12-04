package com.focusgrow.backend.board;

import com.focusgrow.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/** 글 또는 댓글에 대한 신고 한 건. 같은 사람은 같은 대상을 한 번만 신고할 수 있다. */
@Entity
@Table(name = "post_report", uniqueConstraints = @UniqueConstraint(
        name = "uk_post_report_once", columnNames = {"reporter_user_id", "target_type", "target_id"}))
@Getter
@NoArgsConstructor
public class PostReport {

    public enum TargetType { POST, COMMENT }

    public enum Reason { ABUSE, SEXUAL, SPAM, OTHER }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "report_id")
    private Long reportId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reporter_user_id", nullable = false)
    private User reporter;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "target_type", nullable = false, length = 10)
    private TargetType targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 10)
    private Reason reason;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public PostReport(User reporter, TargetType targetType, Long targetId, Reason reason, LocalDateTime createdAt) {
        this.reporter = reporter;
        this.targetType = targetType;
        this.targetId = targetId;
        this.reason = reason;
        this.createdAt = createdAt;
    }
}
