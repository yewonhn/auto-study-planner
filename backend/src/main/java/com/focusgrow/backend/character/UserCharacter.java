package com.focusgrow.backend.character;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** 사용자 한 명당 캐릭터 한 마리. 공부 시간이 확정될 때마다 경험치가 쌓인다. */
@Entity
@Table(name = "`CHARACTER`") // CHARACTER는 MySQL 예약어라 백틱으로 감싼다.
@Getter
@NoArgsConstructor
public class UserCharacter {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "character_id")
    private Long characterId;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false)
    private int level;

    /** 지금까지 쌓은 전체 경험치(레벨이 올라도 줄지 않는다). */
    @Column(nullable = false)
    private int experience;

    /** 아직 1 EXP가 되지 못한 남는 몫. ExpRule 참고. */
    @Column(name = "exp_carry", nullable = false)
    private int expCarry;

    @Column(name = "total_study_seconds", nullable = false)
    private long totalStudySeconds;

    /** 마지막으로 경험치에 반영한 공부 세션. 같은 공부를 두 번 반영하지 않기 위해 둔다. */
    @Column(name = "last_session_id", length = 40)
    private String lastSessionId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    UserCharacter(Long userId, String name, LocalDateTime createdAt) {
        this.userId = userId;
        this.name = name;
        this.level = 1;
        this.createdAt = createdAt;
    }

    void addStudy(String sessionId, long studySeconds, int gainedExp, int newCarry) {
        this.totalStudySeconds += studySeconds;
        this.experience = (int) Math.min(Integer.MAX_VALUE, (long) experience + gainedExp);
        this.expCarry = newCarry;
        this.level = ExpRule.levelOf(experience);
        this.lastSessionId = sessionId;
    }
}
