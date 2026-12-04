package com.focusgrow.backend.board;

import com.focusgrow.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/** 계급별 게시판의 글 한 건. boardGrade는 글이 올라간 게시판(CHILD 또는 ADULT)이다. */
@Entity
@Table(name = "post")
@Getter
@NoArgsConstructor
public class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "post_id")
    private Long postId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "board_grade", nullable = false, length = 5)
    private User.Grade boardGrade;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 10)
    private PostCategory category;

    @Column(nullable = false, length = 50)
    private String title;

    @Column(nullable = false, length = 1000)
    private String content;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    /** 한 번도 고치지 않았으면 null. */
    private LocalDateTime updatedAt;

    /** 신고가 쌓여 숨겨진 글이면 true. 목록과 상세에서 보이지 않는다. */
    @Column(nullable = false)
    private boolean hidden;

    public Post(User user, User.Grade boardGrade, PostCategory category,
                String title, String content, LocalDateTime createdAt) {
        this.user = user;
        this.boardGrade = boardGrade;
        this.category = category;
        this.title = title;
        this.content = content;
        this.createdAt = createdAt;
    }

    void hide() {
        this.hidden = true;
    }

    void edit(String title, String content, LocalDateTime now) {
        this.title = title;
        this.content = content;
        this.updatedAt = now;
    }
}
