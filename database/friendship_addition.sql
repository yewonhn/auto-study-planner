-- 친구 기능용 테이블 추가. 한 번만 실행한다(기존 데이터는 지워지지 않는다).
-- 테이블 이름은 소문자로 쓴다(Linux RDS는 대소문자를 구분한다).
-- USE 문은 일부러 두지 않았다. 적용할 DB를 먼저 선택한 뒤 실행한다.

-- 친구 관계 (두 사용자 사이에 한 건. 수락 전 PENDING, 수락 후 ACCEPTED)
CREATE TABLE IF NOT EXISTS `friendship` (
    friendship_id BIGINT NOT NULL AUTO_INCREMENT,
    requester_user_id BIGINT NOT NULL,
    addressee_user_id BIGINT NOT NULL,
    status VARCHAR(10) NOT NULL,
    created_at DATETIME NOT NULL,
    accepted_at DATETIME NULL,

    PRIMARY KEY (friendship_id),
    UNIQUE KEY uk_friendship_pair (requester_user_id, addressee_user_id),
    KEY idx_friendship_addressee (addressee_user_id, status),

    CONSTRAINT fk_friendship_requester
        FOREIGN KEY (requester_user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_friendship_addressee
        FOREIGN KEY (addressee_user_id)
        REFERENCES `user` (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT chk_friendship_status
        CHECK (status IN ('PENDING', 'ACCEPTED')),

    CONSTRAINT chk_friendship_not_self
        CHECK (requester_user_id <> addressee_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
