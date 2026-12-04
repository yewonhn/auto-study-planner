package com.focusgrow.backend.board;

import com.focusgrow.backend.user.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PostRepository extends JpaRepository<Post, Long> {

    /** 글 한 건과 작성자를 함께 읽는다(트랜잭션 밖에서 닉네임을 읽어도 오류가 나지 않게). */
    @EntityGraph(attributePaths = "user")
    Optional<Post> findWithUserByPostId(Long postId);

    // 작성자(닉네임·등급)를 한 번에 가져와 글마다 추가 조회가 생기지 않게 한다. 새 글이 먼저 나온다.
    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeInAndHiddenFalseOrderByPostIdDesc(Collection<User.Grade> boardGrades, Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeInAndHiddenFalseAndPostIdLessThanOrderByPostIdDesc(
            Collection<User.Grade> boardGrades, Long postId, Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeInAndCategoryAndHiddenFalseOrderByPostIdDesc(
            Collection<User.Grade> boardGrades, PostCategory category, Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeInAndCategoryAndHiddenFalseAndPostIdLessThanOrderByPostIdDesc(
            Collection<User.Grade> boardGrades, PostCategory category, Long postId, Pageable pageable);
}
