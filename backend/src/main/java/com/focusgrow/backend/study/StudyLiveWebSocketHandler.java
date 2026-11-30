package com.focusgrow.backend.study;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PingMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * /ws/study-live 로 접속한 화면들을 기억해 두었다가 알림을 한꺼번에 보낸다.
 * 화면에서 오는 메시지는 쓰지 않는다(서버 → 화면 한 방향).
 */
@Component
public class StudyLiveWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(StudyLiveWebSocketHandler.class);

    /** 한 화면에 보내는 데 5초 넘게 걸리거나 대기 데이터가 64KB를 넘으면 그 화면만 끊는다. */
    private static final int SEND_TIME_LIMIT_MS = 5_000;
    private static final int BUFFER_SIZE_LIMIT = 64 * 1024;

    private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        sessions.put(session.getId(),
                new ConcurrentWebSocketSessionDecorator(session, SEND_TIME_LIMIT_MS, BUFFER_SIZE_LIMIT));
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessions.remove(session.getId());
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        drop(session.getId());
    }

    /** 접속 중인 모든 화면에 보낸다. 한 화면이 실패해도 나머지에는 계속 보낸다. */
    public void broadcast(String json) {
        TextMessage message = new TextMessage(json);
        for (Map.Entry<String, WebSocketSession> entry : sessions.entrySet()) {
            try {
                entry.getValue().sendMessage(message);
            } catch (IOException | RuntimeException e) {
                log.debug("실시간 알림 전송 실패, 연결을 정리합니다: {}", e.toString());
                drop(entry.getKey());
            }
        }
    }

    public int connectionCount() {
        return sessions.size();
    }

    /** 로드밸런서(ALB)는 60초 동안 오가는 데이터가 없으면 연결을 끊으므로 30초마다 ping을 보낸다. */
    @Scheduled(fixedDelay = 30_000)
    public void sendPings() {
        for (Map.Entry<String, WebSocketSession> entry : sessions.entrySet()) {
            try {
                entry.getValue().sendMessage(new PingMessage());
            } catch (IOException | RuntimeException e) {
                drop(entry.getKey());
            }
        }
    }

    private void drop(String sessionId) {
        WebSocketSession removed = sessions.remove(sessionId);
        if (removed != null) {
            try {
                removed.close(CloseStatus.SESSION_NOT_RELIABLE);
            } catch (IOException | RuntimeException ignored) {
                // 이미 끊긴 연결이면 할 일이 없다.
            }
        }
    }
}
