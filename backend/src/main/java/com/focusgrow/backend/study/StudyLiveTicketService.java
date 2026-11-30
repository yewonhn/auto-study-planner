package com.focusgrow.backend.study;

import com.focusgrow.backend.common.ForbiddenException;
import com.focusgrow.backend.common.JwtService;
import com.focusgrow.backend.common.UnauthorizedException;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.stereotype.Service;

/** 실시간 목록과 같은 조건(로그인 + 최초 설문 완료)을 통과한 사용자에게만 접속 티켓을 준다. */
@Service
public class StudyLiveTicketService {

    private final JwtService jwt;
    private final UserRepository users;

    public StudyLiveTicketService(JwtService jwt, UserRepository users) {
        this.jwt = jwt;
        this.users = users;
    }

    public String issue(Long userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("유효한 로그인 토큰이 필요합니다."));
        if (user.getGrade() == null) {
            throw new ForbiddenException("최초 설문을 완료해 주세요.");
        }
        return jwt.issueLiveTicket(userId);
    }
}
