package com.focusgrow.backend.user;

import com.focusgrow.backend.common.NotFoundException;
import com.focusgrow.backend.common.UnauthorizedException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.regex.Pattern;

@Service
public class UserService {

    // 영문+숫자 4~20자, 영문과 숫자를 각각 1개 이상 포함
    private static final Pattern LOGIN_ID_PATTERN =
            Pattern.compile("^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{4,20}$");

    // 비밀번호: 8~30자. 영문·숫자·특수문자 모두 사용할 수 있고 특수문자는 필수가 아니다.
    // (BCrypt는 72바이트까지만 쓰므로 상한을 둔다)
    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final int MAX_PASSWORD_LENGTH = 30;
    private static final int MAX_NICKNAME_LENGTH = 20;

    private static final String LOGIN_FAIL_MESSAGE = "아이디 또는 비밀번호가 올바르지 않습니다.";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public User signup(String loginId, String password) {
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

        try {
            return userRepository.saveAndFlush(new User(loginId, passwordEncoder.encode(password)));
        } catch (DataIntegrityViolationException e) {
            // 동시에 같은 아이디로 가입한 경우
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }
    }

    @Transactional(readOnly = true)
    public User login(String loginId, String password) {
        if (isBlank(loginId) || isBlank(password)) {
            throw new UnauthorizedException(LOGIN_FAIL_MESSAGE);
        }

        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new UnauthorizedException(LOGIN_FAIL_MESSAGE));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new UnauthorizedException(LOGIN_FAIL_MESSAGE);
        }
        return user;
    }

    /**
     * 집중력 Test: 5문항 점수를 합산해 등급을 정하고 캐릭터 닉네임과 함께 저장한다.
     * 등급 계산은 서버에서만 한다.
     */
    @Transactional
    public User diagnose(Long userId, String nickname, List<Integer> answers) {
        User user = getUser(userId);

        String trimmedNickname = nickname == null ? "" : nickname.trim();
        if (trimmedNickname.isEmpty()) {
            throw new IllegalArgumentException("캐릭터 닉네임을 입력해 주세요.");
        }
        if (trimmedNickname.length() > MAX_NICKNAME_LENGTH) {
            throw new IllegalArgumentException("닉네임은 " + MAX_NICKNAME_LENGTH + "자 이하여야 합니다.");
        }

        if (answers == null || answers.size() != Grade.QUESTION_COUNT) {
            throw new IllegalArgumentException("설문 답변은 " + Grade.QUESTION_COUNT + "개여야 합니다.");
        }

        int score = 0;
        for (Integer answer : answers) {
            if (answer == null || answer < Grade.MIN_ANSWER || answer > Grade.MAX_ANSWER) {
                throw new IllegalArgumentException(
                        "각 답변은 " + Grade.MIN_ANSWER + "~" + Grade.MAX_ANSWER + "점이어야 합니다.");
            }
            score += answer;
        }

        user.completeDiagnosis(trimmedNickname, score, Grade.fromScore(score));
        return user;
    }

    @Transactional(readOnly = true)
    public User getUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("사용자를 찾을 수 없습니다."));
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
