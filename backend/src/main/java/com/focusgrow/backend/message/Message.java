package com.focusgrow.backend.message;

import com.focusgrow.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/** 계급별 쪽지바의 쪽지 한 건. 작성 당시 작성자의 등급을 함께 저장해 열람 범위를 정한다. */
@Entity
@Table(name = "MESSAGE")
@Getter
@NoArgsConstructor
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "message_id")
    private Long messageId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "author_grade", nullable = false, length = 5)
    private User.Grade authorGrade;

    @Column(nullable = false, length = 200)
    private String content;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public Message(User user, User.Grade authorGrade, String content, LocalDateTime createdAt) {
        this.user = user;
        this.authorGrade = authorGrade;
        this.content = content;
        this.createdAt = createdAt;
    }
}
