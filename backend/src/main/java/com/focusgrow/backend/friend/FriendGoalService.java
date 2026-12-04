package com.focusgrow.backend.friend;

import com.focusgrow.backend.common.ConflictException;
import com.focusgrow.backend.common.StudyDate;
import com.focusgrow.backend.goal.Goal;
import com.focusgrow.backend.goal.GoalService;
import com.focusgrow.backend.user.User;
import com.focusgrow.backend.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 같이하자: 친구의 진행 중인 목표를 내 목표로 가져온다.
 *  - 친구끼리만 볼 수 있고 가져올 수 있다.
 *  - 가져온 목표는 내 것이다. 이후 친구가 바꿔도 내 일정은 바뀌지 않는다.
 *  - 기본은 마감일 그대로, 시작일은 오늘(이미 지났으면). 분량은 친구가 아직 안 한 만큼만 가져온다.
 *  - 일수(days)를 주면 시작일부터 그 일수만큼으로 마감일을 다시 정한다(분량은 그대로).
 */
@Service
public class FriendGoalService {

    private static final int MAX_DAYS = 365;

    private final FriendService friends;
    private final GoalService goals;
    private final UserRepository users;
    private final Clock clock;

    public FriendGoalService(FriendService friends, GoalService goals, UserRepository users, Clock clock) {
        this.friends = friends;
        this.goals = goals;
        this.users = users;
        this.clock = clock;
    }

    /** 친구의 목표 한 건(보기용). */
    public record FriendGoal(Long goalId, String title, String description, LocalDate startDate, LocalDate endDate,
                             int totalAmount, int completedAmount, int progress, String unit,
                             String subjectId, String categoryId,
                             int totalDays, int remainingDays) {}

    @Transactional(readOnly = true)
    public List<FriendGoal> list(Long userId, Long friendshipId) {
        Long friendId = friends.friendUserIdOf(userId, friendshipId);
        LocalDate today = StudyDate.today(clock);
        return goals.getGoals(friendId).stream()
                .filter(g -> isJoinable(g, today))
                .map(g -> {
                    int done = goals.completedAmount(g.getGoalId());
                    return new FriendGoal(g.getGoalId(), g.getTitle(), g.getDescription(), g.getStartDate(),
                            g.getEndDate(), g.getTotalAmount(), done,
                            (int) ((long) done * 100 / g.getTotalAmount()), g.getUnit(),
                            g.getSubjectId(), g.getCategoryId(),
                            days(g.getStartDate(), g.getEndDate()),
                            days(g.getStartDate().isAfter(today) ? g.getStartDate() : today, g.getEndDate()));
                })
                .toList();
    }

    @Transactional
    public Goal join(Long userId, Long friendshipId, Long goalId, Integer days) {
        Long friendId = friends.friendUserIdOf(userId, friendshipId);
        Goal source = goals.getGoal(friendId, goalId); // 친구의 목표가 아니면 404
        LocalDate today = StudyDate.today(clock);
        if (!isJoinable(source, today)) {
            throw new ConflictException("이미 끝났거나 진행 중이 아닌 목표는 같이할 수 없어요.");
        }
        int remaining = source.getTotalAmount() - goals.completedAmount(goalId);
        if (remaining <= 0) {
            throw new ConflictException("친구가 이미 끝낸 목표예요.");
        }

        LocalDate start = source.getStartDate().isAfter(today) ? source.getStartDate() : today;
        LocalDate end = source.getEndDate();
        Set<LocalDate> excluded = new HashSet<>();
        if (days == null) {
            for (LocalDate date : source.getExcludedDates()) {
                if (!date.isBefore(start) && !date.isAfter(end)) {
                    excluded.add(date);
                }
            }
        } else {
            // 일수를 직접 정하면 내 일정이므로 친구의 제외 날짜는 가져오지 않는다. 분량은 그대로다.
            if (days < 1 || days > MAX_DAYS) {
                throw new IllegalArgumentException("일수는 1~" + MAX_DAYS + "일 사이로 정해 주세요.");
            }
            end = start.plusDays(days - 1L);
        }

        // 카테고리는 성인 등급만 쓸 수 있어서, 성인이 아니면 카테고리 없이 가져온다.
        User me = users.findById(userId).orElseThrow();
        String categoryId = me.getGrade() == User.Grade.ADULT ? source.getCategoryId() : null;

        return goals.createGoal(userId, source.getTitle(), source.getDescription(), start, end, remaining,
                source.getUnit(), source.getSubjectId(), categoryId, excluded);
    }

    private static int days(LocalDate from, LocalDate to) {
        return (int) ChronoUnit.DAYS.between(from, to) + 1;
    }

    private boolean isJoinable(Goal goal, LocalDate today) {
        return "IN_PROGRESS".equals(goal.getStatus()) && !goal.getEndDate().isBefore(today);
    }
}
