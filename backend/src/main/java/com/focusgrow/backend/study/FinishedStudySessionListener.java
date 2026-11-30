package com.focusgrow.backend.study;

import com.focusgrow.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FinishedStudySessionListener {
    private final FinishedStudySessionRepository sessions;
    private final UserRepository users;

    public FinishedStudySessionListener(FinishedStudySessionRepository sessions, UserRepository users) {
        this.sessions = sessions;
        this.users = users;
    }

    @Transactional
    public boolean record(StudyFinishedEvent event) {
        users.findByIdForUpdate(event.userId()).orElseThrow();
        if (sessions.existsById(event.sessionId())) return false;
        sessions.save(new FinishedStudySession(event));
        return true;
    }
}
