package com.focusgrow.backend.character;

import com.focusgrow.backend.study.StudyFinishedEvent;
import com.focusgrow.backend.study.FinishedStudySessionListener;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** 공부 끝내기로 시간이 확정되면 캐릭터 경험치에 반영한다. */
@Component
public class CharacterExpListener {

    private final CharacterService service;
    private final FinishedStudySessionListener records;

    public CharacterExpListener(CharacterService service, FinishedStudySessionListener records) {
        this.service = service;
        this.records = records;
    }

    @EventListener
    @Transactional
    public void onStudyFinished(StudyFinishedEvent event) {
        if (records.record(event)) {
            service.grant(event.userId(), event.sessionId(), event.studySeconds());
        }
    }
}
