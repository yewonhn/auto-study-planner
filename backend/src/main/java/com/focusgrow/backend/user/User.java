package com.focusgrow.backend.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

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

    // 로그인 아이디 (영문+숫자 4~20자, 중복 불가)
    @Column(nullable = false, unique = true, length = 20)
    private String loginId;

    @Column(nullable = false, length = 255)
    private String password;

    // 캐릭터 닉네임: 가입 때는 비어 있고, 집중력 Test에서 입력받는다.
    @Column(length = 50)
    private String nickname;

    // 추후 비밀번호 찾기·이메일 인증용. 지금은 입력받지 않는다. (비어 있을 수 있음, 중복 불가)
    @Column(unique = true, length = 255)
    private String email;

    // 집중력 Test 결과. 테스트 전에는 비어 있다.
    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Grade grade;

    private Integer diagnosisScore;

    private LocalDateTime diagnosedAt;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public User(String loginId, String password) {
        this.loginId = loginId;
        this.password = password;
    }

    /** 집중력 Test 결과를 저장한다. */
    public void completeDiagnosis(String nickname, int score, Grade grade) {
        this.nickname = nickname;
        this.diagnosisScore = score;
        this.grade = grade;
        this.diagnosedAt = LocalDateTime.now();
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
