package com.focusgrow.backend.study;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Entity
@Table(name = "study_session_record")
@Getter
@NoArgsConstructor
public class FinishedStudySession {
    @Id
    @Column(length = 40)
    private String sessionId;
    @Column(nullable = false)
    private Long userId;
    private Long scheduleId;
    @Column(nullable = false)
    private LocalDate studyDate;
    @Column(nullable = false)
    private long studySeconds;

    FinishedStudySession(StudyFinishedEvent event) {
        sessionId = event.sessionId();
        userId = event.userId();
        scheduleId = event.scheduleId();
        studyDate = event.endedAt().toLocalDate();
        studySeconds = event.studySeconds();
    }
}
