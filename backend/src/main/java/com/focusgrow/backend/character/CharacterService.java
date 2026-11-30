package com.focusgrow.backend.character;

import com.focusgrow.backend.common.UnauthorizedException;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

/**
 * 캐릭터 조회와 경험치 반영. 경험치는 서버에서만 계산해 저장하므로
 * 새로고침해도 사라지지 않고 같은 공부가 두 번 반영되지 않는다.
 * 테스트 모드는 설정으로만 켠다: focusgrow.exp.seconds-per-100-exp=60 (기본 3600).
 */
@Service
public class CharacterService {

    private final CharacterRepository characters;
    private final UserRepository users;
    private final Clock clock;
    private final ExpRule rule;

    public CharacterService(
            CharacterRepository characters,
            UserRepository users,
            Clock clock,
            @Value("${focusgrow.exp.seconds-per-100-exp:3600}") long secondsPer100Exp
    ) {
        this.characters = characters;
        this.users = users;
        this.clock = clock;
        this.rule = new ExpRule(secondsPer100Exp);
    }

    /** 캐릭터가 아직 없으면 1레벨로 만든다. */
    @Transactional
    public UserCharacter get(Long userId) {
        return characters.findByUserId(userId).orElseGet(() -> create(userId));
    }

    /** 확정된 공부 시간만큼 경험치를 올린다. 같은 sessionId는 한 번만 반영한다. */
    @Transactional
    public UserCharacter grant(Long userId, String sessionId, long studySeconds) {
        UserCharacter character = characters.findForUpdate(userId).orElseGet(() -> create(userId));
        if (studySeconds <= 0 || sessionId.equals(character.getLastSessionId())) {
            return character;
        }
        ExpRule.Gain gain = rule.gain(character.getExpCarry(), studySeconds);
        character.addStudy(sessionId, studySeconds, gain.exp(), gain.carry());
        return character;
    }

    private UserCharacter create(Long userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
        String name = user.getCharacterNickname() == null ? "FocusGrow" : user.getCharacterNickname();
        return characters.save(new UserCharacter(userId, name, LocalDateTime.now(clock)));
    }
}
