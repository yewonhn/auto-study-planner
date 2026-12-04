package com.focusgrow.backend.user;

import com.focusgrow.backend.common.BannedWordFilter;
import com.focusgrow.backend.common.ConflictException;
import com.focusgrow.backend.common.JwtService;
import com.focusgrow.backend.common.NotFoundException;
import com.focusgrow.backend.common.UnauthorizedException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.regex.Pattern;

@Service
public class UserService {

    // 아이디: 영문+숫자 4~20자, 영문과 숫자를 각각 1개 이상 포함
    private static final Pattern LOGIN_ID_PATTERN =
            Pattern.compile("^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{4,20}$");
    // 비밀번호: 8~30자, 특수문자는 선택 (BCrypt는 72바이트까지만 쓰므로 상한을 둔다)
    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final int MAX_PASSWORD_LENGTH = 30;
    // 닉네임: 한글/영문/숫자/공백만, 2~20자 (이모지·특수문자·자음만 쓴 초성 금지)
    private static final Pattern NICKNAME_PATTERN = Pattern.compile("^[가-힣A-Za-z0-9 ]{2,20}$");
    private static final String LOGIN_FAIL_MESSAGE = "아이디 또는 비밀번호가 올바르지 않습니다.";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final BannedWordFilter bannedWordFilter;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                       BannedWordFilter bannedWordFilter) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.bannedWordFilter = bannedWordFilter;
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

        User saved;
        try {
            saved = userRepository.saveAndFlush(new User(loginId, passwordEncoder.encode(password)));
        } catch (DataIntegrityViolationException e) {
            // 동시에 같은 아이디로 가입한 경우
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }
        return new OnboardingAccess(saved, jwtService.issue(saved.getUserId()));
    }

    @Transactional(readOnly = true)
    public OnboardingAccess login(String loginId, String password) {
        if (isBlank(loginId) || isBlank(password)) {
            throw new UnauthorizedException(LOGIN_FAIL_MESSAGE);
        }
        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new UnauthorizedException(LOGIN_FAIL_MESSAGE));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new UnauthorizedException(LOGIN_FAIL_MESSAGE);
        }
        return new OnboardingAccess(user, jwtService.issue(user.getUserId()));
    }

    /**
     * 집중력 Test 제출. 가입 직후 최초 1회만 할 수 있다(이미 했으면 409).
     * 20문항(각 1~5점) 합계로 등급을 정한다. 20~46 BABY, 47~73 CHILD, 74~100 ADULT.
     */
    @Transactional
    public User submitDiagnosis(Long userId, List<BigDecimal> answers, String characterNickname) {
        User user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
        if (user.isDiagnosisCompleted()) {
            throw new ConflictException("이미 집중력 Test를 완료했습니다.");
        }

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
        String nickname = validateNickname(characterNickname);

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

    /** 닉네임 규칙 검사(한글/영문/숫자/공백 2~20자, 금칙어 금지). 통과하면 다듬은 닉네임을 돌려준다. */
    private String validateNickname(String characterNickname) {
        if (characterNickname == null || characterNickname.isBlank()) {
            throw new IllegalArgumentException("캐릭터 닉네임을 입력해 주세요.");
        }
        String nickname = characterNickname.strip();
        if (!NICKNAME_PATTERN.matcher(nickname).matches()) {
            throw new IllegalArgumentException("닉네임은 한글, 영문, 숫자, 공백만 사용해 2~20자로 입력해 주세요.");
        }
        if (bannedWordFilter.containsBanned(nickname)) {
            throw new IllegalArgumentException("사용할 수 없는 단어가 포함되어 있어요. 다른 닉네임을 입력해 주세요.");
        }
        return nickname;
    }

    /** 닉네임 변경. 최초 설문을 마친 사용자만 바꿀 수 있고, 가입 때와 같은 규칙을 적용한다. */
    @Transactional
    public User changeNickname(Long userId, String characterNickname) {
        User user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
        if (!user.isDiagnosisCompleted()) {
            throw new ConflictException("집중력 Test를 먼저 완료해 주세요.");
        }
        user.changeNickname(validateNickname(characterNickname));
        return user;
    }

    @Transactional(readOnly = true)
    public User getUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("사용자를 찾을 수 없습니다."));
    }

    public record OnboardingAccess(User user, String accessToken) {}

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
