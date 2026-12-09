package com.focusgrow.backend.file;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserFileRepository extends JpaRepository<UserFile, Long> {

    @Query("select f from UserFile f where f.user.userId = :userId and f.kind = :kind order by f.createdAt desc, f.fileId desc")
    List<UserFile> findMine(@Param("userId") Long userId, @Param("kind") UserFile.Kind kind);

    @Query("select f from UserFile f where f.fileId = :fileId and f.user.userId = :userId")
    Optional<UserFile> findOwned(@Param("fileId") Long fileId, @Param("userId") Long userId);

    @Query("select count(f) from UserFile f where f.user.userId = :userId")
    long countByUser(@Param("userId") Long userId);

    @Query("select coalesce(sum(f.sizeBytes), 0) from UserFile f where f.user.userId = :userId")
    long totalSizeByUser(@Param("userId") Long userId);

    @Query("select count(f) from UserFile f where f.user.userId = :userId and f.scheduleId = :scheduleId")
    long countByUserAndSchedule(@Param("userId") Long userId, @Param("scheduleId") Long scheduleId);
}
