package com.focusgrow.backend.study;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** 이 서버에 붙어 있는 화면에게만 보낸다. 서버가 한 대일 때와 로컬 개발·테스트용. */
@Component
@ConditionalOnProperty(name = "focusgrow.live.broadcast", havingValue = "local", matchIfMissing = true)
public class LocalStudyLiveBroadcaster implements StudyLiveBroadcaster {

    private final StudyLiveWebSocketHandler handler;

    public LocalStudyLiveBroadcaster(StudyLiveWebSocketHandler handler) {
        this.handler = handler;
    }

    @Override
    public void publish(StudyLiveEvent event) {
        handler.broadcast(event.toJson());
    }
}
