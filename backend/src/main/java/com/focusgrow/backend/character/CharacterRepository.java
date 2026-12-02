package com.focusgrow.backend.character;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

public interface CharacterRepository extends JpaRepository<UserCharacter, Long> {

    Optional<UserCharacter> findByUserId(Long userId);

    /** 같은 사용자의 경험치가 동시에 두 번 계산되어 덮어써지지 않도록 행을 잠근다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from UserCharacter c where c.userId = :userId")
    Optional<UserCharacter> findForUpdate(@Param("userId") Long userId);

    /** 리그 순위: 공부 시간이 많은 순, 같으면 먼저 가입한 사용자가 위. 공부 기록이 없는 캐릭터는 제외한다. */
    @Query("select c from UserCharacter c where c.totalStudySeconds > 0 "
            + "order by c.totalStudySeconds desc, c.userId asc")
    List<UserCharacter> findRanking(Pageable pageable);

    @Query("select count(c) from UserCharacter c where c.totalStudySeconds > 0")
    long countRanked();

    /** 나보다 위에 있는 사람 수. 순위 = 이 값 + 1 (동점이면 userId가 작은 쪽이 위). */
    @Query("select count(c) from UserCharacter c where c.totalStudySeconds > :seconds "
            + "or (c.totalStudySeconds = :seconds and c.userId < :userId)")
    long countAhead(@Param("seconds") long seconds, @Param("userId") Long userId);
}
