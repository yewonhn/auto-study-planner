package com.focusgrow.backend.user;

import com.focusgrow.backend.common.UnauthorizedException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.focusgrow.backend.common.NotFoundException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class UserService {

    // 아이디: 영문+숫자 4~20자, 영문과 숫자를 각각 1개 이상 포함
    private static final Pattern LOGIN_ID_PATTERN =
            Pattern.compile("^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{4,20}$");
    // 비밀번호: 8~30자, 특수문자는 선택 (BCrypt는 72바이트까지만 쓰므로 상한을 둔다)
    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final int MAX_PASSWORD_LENGTH = 30;
    private static final String LOGIN_FAIL_MESSAGE = "아이디 또는 비밀번호가 올바르지 않습니다.";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public OnboardingAccess signup(String loginId, String password) {
        if (isBlank(loginId) || isBlank(password)) {
            throw new IllegalArgumentException("아이디와 비밀번호는 필수입니다.");
        }
        if (!LOGIN_ID_PATTERN.matcher(loginId).matches()) {
            throw new IllegalArgumentException("아이디는 영문과 숫자를 모두 포함한 4~20자여야 합니다.");
        }
        if (password.length() < MIN_PASSWORD_LENGTH || password.length() > MAX_PASSWORD_LENGTH) {
            throw new IllegalArgumentException(
                    "비밀번호는 " + MIN_PASSWORD_LENGTH + "~" + MAX_PASSWORD_LENGTH + "자여야 합니다.");
        }
        if (userRepository.existsByLoginId(loginId)) {
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }

        User user = new User(loginId, passwordEncoder.encode(password));
        String token = issueDiagnosisToken(user);
        String accessToken = issueAccessToken(user);
        try {
            return new OnboardingAccess(userRepository.saveAndFlush(user), accessToken, token);
        } catch (DataIntegrityViolationException e) {
            // 동시에 같은 아이디로 가입한 경우
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }
    }

    @Transactional
    public OnboardingAccess login(String loginId, String password) {
        if (isBlank(loginId) || isBlank(password)) {
            throw new UnauthorizedException(LOGIN_FAIL_MESSAGE);
        }
        User user = userRepository.findByLoginIdForUpdate(loginId)
                .orElseThrow(() -> new UnauthorizedException(LOGIN_FAIL_MESSAGE));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new UnauthorizedException(LOGIN_FAIL_MESSAGE);
        }
        String token = user.isDiagnosisCompleted() ? null : issueDiagnosisToken(user);
        return new OnboardingAccess(user, issueAccessToken(user), token);
    }

    @Transactional
    public User submitDiagnosis(String token, List<BigDecimal> answers, String characterNickname) {
        if (token == null || token.length() != 36) {
            throw new UnauthorizedException("유효한 설문 제출 토큰이 필요합니다.");
        }
        String tokenHash = hashToken(token);
        User user = userRepository.findByDiagnosisTokenHash(tokenHash)
                .filter(account -> tokenHash.equals(account.getDiagnosisTokenHash()) && !account.isDiagnosisCompleted())
                .orElseThrow(() -> new UnauthorizedException("유효한 설문 제출 토큰이 필요합니다."));

        if (answers == null || answers.size() != 20) {
            throw new IllegalArgumentException("설문 응답은 20개여야 합니다.");
        }
        int score = 0;
        for (BigDecimal answer : answers) {
            if (answer == null || answer.compareTo(BigDecimal.ONE) < 0
                    || answer.compareTo(BigDecimal.valueOf(5)) > 0 || answer.stripTrailingZeros().scale() > 0) {
                throw new IllegalArgumentException("각 응답은 1~5 사이의 정수여야 합니다.");
            }
            score += answer.intValueExact();
        }
        if (characterNickname == null || characterNickname.isBlank()) {
            throw new IllegalArgumentException("캐릭터 닉네임을 입력해 주세요.");
        }
        String nickname = characterNickname.strip();
        if (nickname.codePointCount(0, nickname.length()) > 50) {
            throw new IllegalArgumentException("캐릭터 닉네임은 50자 이하여야 합니다.");
        }

        User.Grade grade;
        if (score <= 46) {
            grade = User.Grade.BABY;
        } else if (score <= 73) {
            grade = User.Grade.CHILD;
        } else {
            grade = User.Grade.ADULT;
        }
        user.completeDiagnosis(score, grade, nickname);
        return user;
    }

    private String issueDiagnosisToken(User user) {
        String token = UUID.randomUUID().toString();
        user.setDiagnosisTokenHash(hashToken(token));
        return token;
    }

    private String issueAccessToken(User user) {
        String token = UUID.randomUUID().toString();
        user.setAccessTokenHash(hashToken(token));
        return token;
    }

    static String bearerToken(String authorization) {
        return authorization != null && authorization.regionMatches(true, 0, "Bearer ", 0, 7)
                ? authorization.substring(7).strip() : null;
    }

    @Transactional(readOnly = true)
    public Long requireAccessUserId(String authorization) {
        String token = bearerToken(authorization);
        if (token == null || token.length() != 36) {
            throw new UnauthorizedException("로그인 토큰이 필요합니다.");
        }
        return userRepository.findByAccessTokenHash(hashToken(token))
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."))
                .getUserId();
    }

    private String hashToken(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException("SHA-256 is unavailable", error);
        }
    }

    public record OnboardingAccess(User user, String accessToken, String diagnosisToken) {}

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    @Transactional(readOnly = true)
    public User getUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("사용자를 찾을 수 없습니다."));
    }
}
