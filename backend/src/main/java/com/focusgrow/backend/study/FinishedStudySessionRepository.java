package com.focusgrow.backend.study;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FinishedStudySessionRepository extends JpaRepository<FinishedStudySession, String> {
    List<FinishedStudySession> findByUserId(Long userId);

}
