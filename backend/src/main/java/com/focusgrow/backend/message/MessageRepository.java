package com.focusgrow.backend.message;

import com.focusgrow.backend.user.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface MessageRepository extends JpaRepository<Message, Long> {

    // 작성자(닉네임)를 한 번에 가져와 쪽지마다 추가 조회가 생기지 않게 한다. 새 쪽지가 먼저 나온다.
    @EntityGraph(attributePaths = "user")
    List<Message> findByAuthorGradeInOrderByMessageIdDesc(Collection<User.Grade> grades, Pageable pageable);

    @EntityGraph(attributePaths = "user")
    List<Message> findByAuthorGradeInAndMessageIdLessThanOrderByMessageIdDesc(
            Collection<User.Grade> grades, Long messageId, Pageable pageable);
}
