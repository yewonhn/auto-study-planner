package com.focusgrow.backend.board;

import com.focusgrow.backend.user.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PostRepository extends JpaRepository<Post, Long> {

    // 작성자(닉네임·등급)를 한 번에 가져와 글마다 추가 조회가 생기지 않게 한다. 새 글이 먼저 나온다.
    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeOrderByPostIdDesc(User.Grade boardGrade, Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeAndPostIdLessThanOrderByPostIdDesc(
            User.Grade boardGrade, Long postId, Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeAndCategoryOrderByPostIdDesc(
            User.Grade boardGrade, PostCategory category, Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<Post> findByBoardGradeAndCategoryAndPostIdLessThanOrderByPostIdDesc(
            User.Grade boardGrade, PostCategory category, Long postId, Pageable pageable);
}
