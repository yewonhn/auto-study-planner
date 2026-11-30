package com.focusgrow.backend.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "USER")
@Getter
@NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(nullable = false, length = 255)
    private String password;

    @Column(nullable = false, length = 50)
    private String nickname;

    @Column(name = "diagnosis_score")
    private Integer diagnosisScore;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(length = 5)
    private Grade grade;

    @Column(name = "character_nickname", length = 50)
    private String characterNickname;

    @Column(name = "diagnosis_token_hash", length = 64, unique = true)
    private String diagnosisTokenHash;

    @Column(name = "access_token_hash", length = 64, unique = true)
    private String accessTokenHash;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public User(String email, String password, String nickname) {
        this.email = email;
        this.password = password;
        this.nickname = nickname;
    }

    public boolean isDiagnosisCompleted() {
        return grade != null;
    }

    void setDiagnosisTokenHash(String tokenHash) {
        this.diagnosisTokenHash = tokenHash;
    }

    void setAccessTokenHash(String tokenHash) {
        this.accessTokenHash = tokenHash;
    }

    void completeDiagnosis(int score, Grade grade, String characterNickname) {
        this.diagnosisScore = score;
        this.grade = grade;
        this.characterNickname = characterNickname;
        this.diagnosisTokenHash = null;
    }

    public enum Grade {
        BABY, CHILD, ADULT
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
