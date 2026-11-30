package com.focusgrow.backend;

import com.focusgrow.backend.common.JwtService;
import com.focusgrow.backend.common.UnauthorizedException;
import com.focusgrow.backend.study.StudyLiveTicketInterceptor;
import org.junit.jupiter.api.Test;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** WebSocket 접속 티켓: 발급·검증·만료·변조, 접속 단계(핸드셰이크)에서의 허용/거절. */
class LiveTicketTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef";
    private static final Instant NOW = Instant.parse("2026-12-01T00:00:00Z");

    private static JwtService jwtAt(Instant now) {
        return new JwtService(SECRET, 60, Clock.fixed(now, ZoneId.of("Asia/Seoul")));
    }

    @Test
    void aFreshTicketNamesItsOwner() {
        JwtService jwt = jwtAt(NOW);
        assertEquals(42L, jwt.verifyLiveTicket(jwt.issueLiveTicket(42L)));
    }

    @Test
    void aTicketExpiresAfterAMinute() {
        String ticket = jwtAt(NOW).issueLiveTicket(42L);

        assertEquals(42L, jwtAt(NOW.plusSeconds(59)).verifyLiveTicket(ticket));
        assertThrows(UnauthorizedException.class, () -> jwtAt(NOW.plus(Duration.ofSeconds(60))).verifyLiveTicket(ticket));
    }

    @Test
    void aTamperedOrForeignTicketIsRejected() {
        JwtService jwt = jwtAt(NOW);
        String ticket = jwt.issueLiveTicket(42L);
        String[] parts = ticket.split("\\.");
        String forged = jwt.issueLiveTicket(43L).split("\\.")[0] + "." + parts[1];

        assertThrows(UnauthorizedException.class, () -> jwt.verifyLiveTicket(forged));
        assertThrows(UnauthorizedException.class, () -> jwt.verifyLiveTicket(parts[0]));
        assertThrows(UnauthorizedException.class, () -> jwt.verifyLiveTicket(""));
        assertThrows(UnauthorizedException.class, () -> jwt.verifyLiveTicket(null));
        assertThrows(UnauthorizedException.class, () -> jwt.verifyLiveTicket(ticket + "x"));
        JwtService otherServer = new JwtService("ffffffffffffffffffffffffffffffff", 60, Clock.fixed(NOW, ZoneId.of("Asia/Seoul")));
        assertThrows(UnauthorizedException.class, () -> otherServer.verifyLiveTicket(ticket));
    }

    @Test
    void accessTokensAndTicketsCannotStandInForEachOther() {
        JwtService jwt = jwtAt(NOW);
        assertThrows(UnauthorizedException.class, () -> jwt.verifyLiveTicket(jwt.issue(42L)));
        assertThrows(UnauthorizedException.class, () -> jwt.verify(jwt.issueLiveTicket(42L)));
    }

    @Test
    void handshakeAllowsOnlyAValidTicket() {
        JwtService jwt = jwtAt(NOW);
        StudyLiveTicketInterceptor interceptor = new StudyLiveTicketInterceptor(jwt);

        Map<String, Object> accepted = new HashMap<>();
        MockHttpServletResponse okResponse = new MockHttpServletResponse();
        assertTrue(interceptor.beforeHandshake(
                request("ticket=" + jwt.issueLiveTicket(42L)), new ServletServerHttpResponse(okResponse), null, accepted));
        assertEquals(42L, accepted.get("userId"));

        for (String query : new String[]{null, "ticket=", "ticket=garbage", "other=1"}) {
            MockHttpServletResponse response = new MockHttpServletResponse();
            Map<String, Object> attributes = new HashMap<>();
            assertFalse(interceptor.beforeHandshake(
                    request(query), new ServletServerHttpResponse(response), null, attributes));
            assertEquals(401, response.getStatus());
            assertTrue(attributes.isEmpty());
        }
    }

    private static ServletServerHttpRequest request(String query) {
        MockHttpServletRequest servletRequest = new MockHttpServletRequest("GET", "/ws/study-live");
        servletRequest.setQueryString(query);
        return new ServletServerHttpRequest(servletRequest);
    }
}
