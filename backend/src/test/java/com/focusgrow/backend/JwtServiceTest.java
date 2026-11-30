package com.focusgrow.backend;

import com.focusgrow.backend.common.JwtService;
import com.focusgrow.backend.common.UnauthorizedException;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** 스프링 없이 JWT 발급·검증만 확인한다. */
class JwtServiceTest {
    private static final String SECRET = "0123456789abcdef0123456789abcdef";
    private static final Clock NOW = Clock.fixed(Instant.parse("2026-11-30T04:00:00Z"), ZoneId.of("Asia/Seoul"));

    private final JwtService jwt = new JwtService(SECRET, 60, NOW);

    private static String b64(String text) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(text.getBytes(StandardCharsets.UTF_8));
    }

    private void assertRejected(JwtService service, String token) {
        assertThrows(UnauthorizedException.class, () -> service.verify(token));
    }

    @Test
    void issuedTokenReturnsTheSameUserId() {
        assertEquals(42L, jwt.verify(jwt.issue(42L)));
        assertEquals(123456789012345L, jwt.verify(jwt.issue(123456789012345L)));
    }

    @Test
    void tamperedSignatureOrPayloadIsRejected() {
        String[] parts = jwt.issue(42L).split("\\.");
        assertRejected(jwt, parts[0] + "." + parts[1] + "." + parts[2].substring(0, parts[2].length() - 2) + "AA");
        String otherUser = b64("{\"sub\":\"1\",\"iat\":1,\"exp\":99999999999}");
        assertRejected(jwt, parts[0] + "." + otherUser + "." + parts[2]);
    }

    @Test
    void algNoneAndForeignKeysAreRejected() {
        String token = jwt.issue(42L);
        String[] parts = token.split("\\.");
        String none = b64("{\"alg\":\"none\",\"typ\":\"JWT\"}");
        assertRejected(jwt, none + "." + parts[1] + ".");
        assertRejected(jwt, none + "." + parts[1] + "." + parts[2]);
        assertRejected(new JwtService("ffffffffffffffffffffffffffffffff", 60, NOW), token);
    }

    @Test
    void expiresExactlyAfterTheConfiguredTime() {
        String token = jwt.issue(42L);
        assertEquals(42L, new JwtService(SECRET, 60, Clock.offset(NOW, Duration.ofMinutes(59))).verify(token));
        assertRejected(new JwtService(SECRET, 60, Clock.offset(NOW, Duration.ofMinutes(60))), token);
        assertRejected(new JwtService(SECRET, 60, Clock.offset(NOW, Duration.ofMinutes(61))), token);
    }

    @Test
    void malformedTokensAreRejected() {
        String valid = jwt.issue(42L);
        String[] parts = valid.split("\\.");
        for (String garbage : List.of("", "  ", "abc", "a.b", "a.b.c", "a.b.c.d", "...",
                parts[0] + "." + parts[1] + ".", parts[0] + "." + parts[1] + ".!!!")) {
            assertRejected(jwt, garbage);
        }
        assertRejected(jwt, null);
    }

    @Test
    void bearerHeaderParsing() {
        assertEquals("tok", JwtService.bearerToken("Bearer tok"));
        assertEquals("tok", JwtService.bearerToken("bearer  tok "));
        assertNull(JwtService.bearerToken("Basic xx"));
        assertNull(JwtService.bearerToken(null));
    }

    @Test
    void weakOrInvalidConfigurationIsRefused() {
        assertThrows(IllegalStateException.class, () -> new JwtService("short", 60, NOW));
        assertThrows(IllegalStateException.class, () -> new JwtService(SECRET, 0, NOW));
    }

    @Test
    void blankSecretFallsBackToARandomKeyPerInstance() {
        JwtService first = new JwtService("", 60, NOW);
        JwtService second = new JwtService("", 60, NOW);
        assertEquals(7L, first.verify(first.issue(7L)));
        assertRejected(second, first.issue(7L));
    }
}
