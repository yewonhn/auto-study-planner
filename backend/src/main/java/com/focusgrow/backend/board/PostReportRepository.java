package com.focusgrow.backend.board;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PostReportRepository extends JpaRepository<PostReport, Long> {

    boolean existsByReporterUserIdAndTargetTypeAndTargetId(
            Long reporterUserId, PostReport.TargetType targetType, Long targetId);

    long countByTargetTypeAndTargetId(PostReport.TargetType targetType, Long targetId);

    /** 글 또는 댓글 한 건에 달린 신고를 모두 지운다. */
    @Modifying
    @Query("delete from PostReport r where r.targetType = :type and r.targetId = :targetId")
    void deleteByTarget(@Param("type") PostReport.TargetType type, @Param("targetId") Long targetId);

    /** 글이 지워질 때 그 글에 달린 댓글들의 신고를 모두 지운다(댓글을 지우기 전에 호출한다). */
    @Modifying
    @Query("delete from PostReport r where r.targetType = :type"
            + " and r.targetId in (select c.commentId from PostComment c where c.post.postId = :postId)")
    void deleteByCommentsOfPost(@Param("type") PostReport.TargetType type, @Param("postId") Long postId);
}
