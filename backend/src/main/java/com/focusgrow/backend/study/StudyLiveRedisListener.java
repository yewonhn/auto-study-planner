package com.focusgrow.backend.study;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;

import java.nio.charset.StandardCharsets;

/** Redis 채널에서 받은 알림을 이 서버에 접속한 모든 화면으로 넘긴다. */
public class StudyLiveRedisListener implements MessageListener {

    private static final Logger log = LoggerFactory.getLogger(StudyLiveRedisListener.class);
    private static final String EVENT_PREFIX = "{\"type\":\"";

    private final StudyLiveWebSocketHandler handler;

    public StudyLiveRedisListener(StudyLiveWebSocketHandler handler) {
        this.handler = handler;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        String body = new String(message.getBody(), StandardCharsets.UTF_8);
        // 우리가 보낸 알림 모양이 아니면 화면에 전달하지 않는다.
        if (!body.startsWith(EVENT_PREFIX)) {
            log.warn("알 수 없는 형식의 실시간 알림을 무시했습니다.");
            return;
        }
        handler.broadcast(body);
    }
}
