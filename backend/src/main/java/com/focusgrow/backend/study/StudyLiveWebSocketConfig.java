package com.focusgrow.backend.study;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

/**
 * 실시간 공부 현황용 WebSocket 주소 등록.
 * 접속 주소: ws(s)://서버/ws/study-live?ticket=POST /api/study-sessions/live-ticket 로 받은 값
 * 출처(Origin)는 열어 두고 티켓으로 막는다. 개발 중에는 화면(다른 포트)에서도 붙어야 하기 때문이다.
 */
@Configuration
@EnableWebSocket
@EnableScheduling
public class StudyLiveWebSocketConfig implements WebSocketConfigurer {

    static final String PATH = "/ws/study-live";

    private final StudyLiveWebSocketHandler handler;
    private final StudyLiveTicketInterceptor interceptor;

    public StudyLiveWebSocketConfig(StudyLiveWebSocketHandler handler, StudyLiveTicketInterceptor interceptor) {
        this.handler = handler;
        this.interceptor = interceptor;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, PATH)
                .addInterceptors(interceptor)
                .setAllowedOriginPatterns("*");
    }
}
