package com.focusgrow.backend.study;

import com.focusgrow.backend.common.JwtService;
import com.focusgrow.backend.common.UnauthorizedException;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Map;

/** 접속 주소의 ?ticket= 값이 올바르고 만료되지 않았을 때만 WebSocket 연결을 허락한다. */
@Component
public class StudyLiveTicketInterceptor implements HandshakeInterceptor {

    static final String USER_ID_ATTRIBUTE = "userId";

    private final JwtService jwt;

    public StudyLiveTicketInterceptor(JwtService jwt) {
        this.jwt = jwt;
    }

    @Override
    public boolean beforeHandshake(
            ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler,
            Map<String, Object> attributes
    ) {
        String ticket = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams().getFirst("ticket");
        try {
            attributes.put(USER_ID_ATTRIBUTE, jwt.verifyLiveTicket(ticket));
            return true;
        } catch (UnauthorizedException e) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }
    }

    @Override
    public void afterHandshake(
            ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler, Exception exception
    ) {
        // 연결이 만들어진 뒤에 할 일은 없다.
    }
}
