package com.focusgrow.backend.ranking;

import com.focusgrow.backend.character.CharacterRepository;
import com.focusgrow.backend.character.UserCharacter;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 모든 등급을 합친 누적 공부 시간 순위. 공부 시간은 캐릭터의 total_study_seconds를 쓴다. */
@Service
public class LeagueRankingService {

    static final int DEFAULT_LIMIT = 10;
    static final int MAX_LIMIT = 50;

    private final CharacterRepository characters;
    private final UserRepository users;

    public LeagueRankingService(CharacterRepository characters, UserRepository users) {
        this.characters = characters;
        this.users = users;
    }

    public record Item(int rank, String characterNickname, String grade, int level,
                       long totalStudySeconds, boolean mine) {}

    /** myRank는 내 누적 공부 시간이 0이면 null이다. */
    public record Ranking(long totalCount, Integer myRank, long myTotalStudySeconds, List<Item> items) {}

    @Transactional(readOnly = true)
    public Ranking league(Long userId, Integer requestedLimit) {
        int limit = requestedLimit == null ? DEFAULT_LIMIT : Math.max(1, Math.min(requestedLimit, MAX_LIMIT));

        List<UserCharacter> top = characters.findRanking(PageRequest.of(0, limit));
        Map<Long, User> owners = new HashMap<>();
        users.findAllById(top.stream().map(UserCharacter::getUserId).toList())
                .forEach(user -> owners.put(user.getUserId(), user));

        List<Item> items = new ArrayList<>();
        for (int i = 0; i < top.size(); i++) {
            UserCharacter c = top.get(i);
            User owner = owners.get(c.getUserId());
            String nickname = owner == null || owner.getCharacterNickname() == null
                    ? c.getName() : owner.getCharacterNickname();
            String grade = owner == null || owner.getGrade() == null ? null : owner.getGrade().name();
            items.add(new Item(i + 1, nickname, grade, c.getLevel(), c.getTotalStudySeconds(),
                    c.getUserId().equals(userId)));
        }

        long mySeconds = characters.findByUserId(userId).map(UserCharacter::getTotalStudySeconds).orElse(0L);
        Integer myRank = mySeconds > 0 ? (int) (characters.countAhead(mySeconds, userId) + 1) : null;
        return new Ranking(characters.countRanked(), myRank, mySeconds, items);
    }
}
