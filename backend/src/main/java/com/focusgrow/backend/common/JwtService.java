package com.focusgrow.backend.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * HS256 JWT 발급·검증. 외부 라이브러리 없이 JDK의 HMAC-SHA256만 사용한다.
 *
 * 토큰 형식: base64url(헤더).base64url(페이로드).base64url(서명)
 * 페이로드는 {"sub":"사용자ID","iat":발급초,"exp":만료초} 하나뿐이다.
 * 헤더가 우리가 발급한 값과 정확히 같을 때만 받아들이므로 alg=none 같은 변조는 통하지 않는다.
 *
 * 설정
 *  - focusgrow.jwt.secret            : 서명 키(32바이트 이상). 환경변수 FOCUSGROW_JWT_SECRET 로도 지정한다.
 *                                       비어 있으면 서버를 켤 때마다 임시 키를 만든다(재시작하면 로그인 풀림).
 *                                       서버를 여러 대 두는 배포(Auto Scaling)에서는 반드시 같은 값을 지정해야 한다.
 *  - focusgrow.jwt.access-ttl-minutes: 유효 시간(분). 기본 1440(24시간).
 */
@Component
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private static final int MIN_SECRET_BYTES = 32;
    private static final String HEADER_JSON = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
    private static final String HEADER_B64 = encode(HEADER_JSON.getBytes(StandardCharsets.UTF_8));
    private static final Pattern PAYLOAD =
            Pattern.compile("^\\{\"sub\":\"(\\d{1,18})\",\"iat\":(\\d{1,12}),\"exp\":(\\d{1,12})\\}$");

    static final long LIVE_TICKET_TTL_SECONDS = 60;
    private static final Pattern LIVE_TICKET_PAYLOAD = Pattern.compile("^live:(\\d{1,18}):(\\d{1,12})$");

    private final byte[] key;
    private final long ttlSeconds;
    private final Clock clock;

    public JwtService(
            @Value("${focusgrow.jwt.secret:}") String secret,
            @Value("${focusgrow.jwt.access-ttl-minutes:1440}") long ttlMinutes,
            Clock clock
    ) {
        if (ttlMinutes <= 0) {
            throw new IllegalStateException("focusgrow.jwt.access-ttl-minutes 는 1 이상이어야 합니다.");
        }
        if (secret == null || secret.isBlank()) {
            byte[] random = new byte[MIN_SECRET_BYTES];
            new SecureRandom().nextBytes(random);
            this.key = random;
            log.warn("focusgrow.jwt.secret 이 비어 있어 임시 키를 만들었습니다. 서버를 재시작하면 모든 로그인이 풀립니다. "
                    + "운영 환경에서는 환경변수 FOCUSGROW_JWT_SECRET 을 설정하세요.");
        } else {
            byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
            if (bytes.length < MIN_SECRET_BYTES) {
                throw new IllegalStateException(
                        "focusgrow.jwt.secret 은 " + MIN_SECRET_BYTES + "바이트(영문 기준 32자) 이상이어야 합니다.");
            }
            this.key = bytes;
        }
        this.ttlSeconds = ttlMinutes * 60;
        this.clock = clock;
    }

    /** 로그인·가입 직후 사용자에게 줄 액세스 토큰을 만든다. */
    public String issue(long userId) {
        long issuedAt = clock.instant().getEpochSecond();
        String payload = "{\"sub\":\"" + userId + "\",\"iat\":" + issuedAt + ",\"exp\":" + (issuedAt + ttlSeconds) + "}";
        String signingInput = HEADER_B64 + "." + encode(payload.getBytes(StandardCharsets.UTF_8));
        return signingInput + "." + encode(sign(signingInput));
    }

    /** 토큰을 검증하고 사용자 ID를 돌려준다. 문제가 있으면 UnauthorizedException(401). */
    public Long verify(String token) {
        if (token == null || token.isBlank()) {
            throw invalid();
        }
        String[] parts = token.split("\\.", -1);
        if (parts.length != 3 || !HEADER_B64.equals(parts[0])) {
            throw invalid();
        }

        byte[] given;
        try {
            given = Base64.getUrlDecoder().decode(parts[2]);
        } catch (IllegalArgumentException e) {
            throw invalid();
        }
        byte[] expected = sign(parts[0] + "." + parts[1]);
        if (!MessageDigest.isEqual(expected, given)) {
            throw invalid();
        }

        String payload;
        try {
            payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw invalid();
        }
        Matcher matcher = PAYLOAD.matcher(payload);
        if (!matcher.matches()) {
            throw invalid();
        }
        long expiresAt = Long.parseLong(matcher.group(3));
        if (clock.instant().getEpochSecond() >= expiresAt) {
            throw new UnauthorizedException("로그인이 만료되었습니다. 다시 로그인해 주세요.");
        }
        return Long.valueOf(matcher.group(1));
    }

    /**
     * 실시간 공부 현황 WebSocket 접속용 짧은 티켓(60초).
     * 브라우저 WebSocket은 Authorization 헤더를 못 보내므로, 로그인한 사용자가 먼저 이 티켓을 받아 주소에 붙인다.
     * 서버에 저장하지 않고 서명으로만 검증하므로 서버가 여러 대여도 어느 서버에서든 통한다.
     * 서명 대상이 "live."로 시작해서 액세스 토큰과는 서로 바꿔 쓸 수 없다.
     */
    public String issueLiveTicket(long userId) {
        long expiresAt = clock.instant().getEpochSecond() + LIVE_TICKET_TTL_SECONDS;
        String body = encode(("live:" + userId + ":" + expiresAt).getBytes(StandardCharsets.UTF_8));
        return body + "." + encode(sign("live." + body));
    }

    /** 티켓을 검증하고 사용자 ID를 돌려준다. 문제가 있으면 UnauthorizedException(401). */
    public Long verifyLiveTicket(String ticket) {
        if (ticket == null || ticket.isBlank()) {
            throw invalid();
        }
        String[] parts = ticket.split("\\.", -1);
        if (parts.length != 2) {
            throw invalid();
        }
        byte[] given;
        String payload;
        try {
            given = Base64.getUrlDecoder().decode(parts[1]);
            payload = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw invalid();
        }
        if (!MessageDigest.isEqual(sign("live." + parts[0]), given)) {
            throw invalid();
        }
        Matcher matcher = LIVE_TICKET_PAYLOAD.matcher(payload);
        if (!matcher.matches()) {
            throw invalid();
        }
        if (clock.instant().getEpochSecond() >= Long.parseLong(matcher.group(2))) {
            throw new UnauthorizedException("접속 티켓이 만료되었습니다. 다시 요청해 주세요.");
        }
        return Long.valueOf(matcher.group(1));
    }

    /** "Bearer xxx" 헤더 값에서 토큰만 꺼낸다. 형식이 맞지 않으면 null. */
    public static String bearerToken(String authorization) {
        return authorization != null && authorization.regionMatches(true, 0, "Bearer ", 0, 7)
                ? authorization.substring(7).strip() : null;
    }

    private byte[] sign(String signingInput) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(signingInput.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 을 사용할 수 없습니다.", e);
        }
    }

    private static String encode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static UnauthorizedException invalid() {
        return new UnauthorizedException("유효한 로그인 토큰이 필요합니다.");
    }
}
