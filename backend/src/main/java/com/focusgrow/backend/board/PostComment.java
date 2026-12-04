package com.focusgrow.backend.board;

import com.focusgrow.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "post_comment")
@Getter
@NoArgsConstructor
public class PostComment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "comment_id")
    private Long commentId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "post_id", nullable = false)
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 300)
    private String content;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    /** 신고가 쌓여 숨겨진 댓글이면 true. */
    @Column(nullable = false)
    private boolean hidden;

    public PostComment(Post post, User user, String content, LocalDateTime createdAt) {
        this.post = post;
        this.user = user;
        this.content = content;
        this.createdAt = createdAt;
    }

    void hide() {
        this.hidden = true;
    }
}
