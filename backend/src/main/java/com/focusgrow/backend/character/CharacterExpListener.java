package com.focusgrow.backend.character;

import com.focusgrow.backend.study.StudyFinishedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** 공부 끝내기로 시간이 확정되면 캐릭터 경험치에 반영한다. */
@Component
public class CharacterExpListener {

    private final CharacterService service;

    public CharacterExpListener(CharacterService service) {
        this.service = service;
    }

    @EventListener
    public void onStudyFinished(StudyFinishedEvent event) {
        service.grant(event.userId(), event.sessionId(), event.studySeconds());
    }
}
