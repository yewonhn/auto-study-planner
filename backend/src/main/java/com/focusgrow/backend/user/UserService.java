package com.focusgrow.backend.user;

import com.focusgrow.backend.common.UnauthorizedException;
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

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public OnboardingAccess signup(String email, String password, String nickname) {
        if (isBlank(email) || isBlank(password) || isBlank(nickname)) {
            throw new IllegalArgumentException("이메일, 비밀번호, 닉네임은 필수입니다.");
        }
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("이미 사용 중인 이메일입니다.");
        }

        User user = new User(email, passwordEncoder.encode(password), nickname);
        String token = issueDiagnosisToken(user);
        String accessToken = issueAccessToken(user);
        return new OnboardingAccess(userRepository.save(user), accessToken, token);
    }

    @Transactional
    public OnboardingAccess login(String email, String password) {
        User user = userRepository.findByEmailForUpdate(email)
                .orElseThrow(() -> new UnauthorizedException("이메일 또는 비밀번호가 올바르지 않습니다."));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new UnauthorizedException("이메일 또는 비밀번호가 올바르지 않습니다.");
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
