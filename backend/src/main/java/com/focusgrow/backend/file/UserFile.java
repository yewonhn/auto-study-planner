package com.focusgrow.backend.file;

import com.focusgrow.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

/** 사용자가 올린 파일 한 건의 정보. 파일 내용은 FileStorage(로컬/S3)에 있고 여기에는 storageKey만 둔다. */
@Entity
@Table(name = "user_file")
@Getter
@NoArgsConstructor
public class UserFile {

    /** MATERIAL = 공부할 때 볼 자료, PROOF = 목표 인증 사진. */
    public enum Kind { MATERIAL, PROOF }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "file_id")
    private Long fileId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 10)
    private Kind kind;

    @Column(nullable = false, length = 255)
    private String originalName;

    @Column(nullable = false, length = 100)
    private String contentType;

    @Column(nullable = false)
    private long sizeBytes;

    @Column(nullable = false, length = 255, unique = true)
    private String storageKey;

    /** 인증 사진이 붙은 일정(선택). 외래키는 두지 않는다(일정이 지워져도 사진은 남는다). */
    private Long scheduleId;

    /** 자료를 연결한 학습 목표(선택). 외래키는 두지 않는다(목표가 지워져도 자료는 남는다). */
    private Long goalId;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public UserFile(User user, Kind kind, String originalName, String contentType, long sizeBytes,
                    String storageKey, Long scheduleId, Long goalId, LocalDateTime createdAt) {
        this.user = user;
        this.kind = kind;
        this.originalName = originalName;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
        this.storageKey = storageKey;
        this.scheduleId = scheduleId;
        this.goalId = goalId;
        this.createdAt = createdAt;
    }

    /** 필기를 합쳐 다시 저장할 때: 내용(크기, 보관 키)을 새것으로 바꾼다. */
    public void replaceContent(String storageKey, long sizeBytes) {
        this.storageKey = storageKey;
        this.sizeBytes = sizeBytes;
    }
}
