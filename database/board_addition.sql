-- 기존 DB에 게시판 테이블만 추가한다(기존 데이터는 지워지지 않는다). 한 번만 실행한다.
-- 테이블 이름은 소문자로 쓴다(Linux RDS는 대소문자를 구분한다).
-- USE 문은 일부러 두지 않았다. 적용할 DB를 먼저 선택한 뒤 실행한다.

-- 게시글 (계급별 게시판)
CREATE TABLE IF NOT EXISTS `post` (
    post_id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    board_grade VARCHAR(5) NOT NULL,
    category VARCHAR(10) NOT NULL,
    title VARCHAR(50) NOT NULL,
    content VARCHAR(1000) NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NULL,

    PRIMARY KEY (post_id),
    KEY idx_post_board (board_grade, category, post_id),
    KEY idx_post_user_id (user_id),

    CONSTRAINT fk_post_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_post_board_grade
        CHECK (board_grade IN ('CHILD', 'ADULT')),

    CONSTRAINT chk_post_category
        CHECK (category IN ('FREE', 'SUCCESS', 'FAILURE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 댓글
CREATE TABLE IF NOT EXISTS `post_comment` (
    comment_id BIGINT NOT NULL AUTO_INCREMENT,
    post_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    content VARCHAR(300) NOT NULL,
    created_at DATETIME NOT NULL,

    PRIMARY KEY (comment_id),
    KEY idx_post_comment_post (post_id, comment_id),
    KEY idx_post_comment_user_id (user_id),

    CONSTRAINT fk_post_comment_post
        FOREIGN KEY (post_id)
        REFERENCES `post` (post_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_post_comment_user
        FOREIGN KEY (user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
