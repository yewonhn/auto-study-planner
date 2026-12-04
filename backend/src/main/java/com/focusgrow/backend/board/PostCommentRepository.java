package com.focusgrow.backend.board;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface PostCommentRepository extends JpaRepository<PostComment, Long> {

    /** 오래된 댓글이 먼저 나온다. */
    @EntityGraph(attributePaths = "user")
    List<PostComment> findByPostPostIdAndHiddenFalseOrderByCommentIdAsc(Long postId);

    /** 목록 화면의 댓글 수. [postId, 개수] 쌍으로 돌려준다. */
    @Query("select c.post.postId, count(c) from PostComment c where c.post.postId in :ids and c.hidden = false group by c.post.postId")
    List<Object[]> countByPostIds(@Param("ids") Collection<Long> ids);

    @Modifying
    @Query("delete from PostComment c where c.post.postId = :postId")
    void deleteAllByPostId(@Param("postId") Long postId);
}
