package com.focusgrow.backend.character;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CharacterRepository extends JpaRepository<UserCharacter, Long> {

    Optional<UserCharacter> findByUserId(Long userId);

    /** 같은 사용자의 경험치가 동시에 두 번 계산되어 덮어써지지 않도록 행을 잠근다. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from UserCharacter c where c.userId = :userId")
    Optional<UserCharacter> findForUpdate(@Param("userId") Long userId);
}
