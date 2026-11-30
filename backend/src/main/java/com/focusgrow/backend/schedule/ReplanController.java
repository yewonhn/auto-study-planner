package com.focusgrow.backend.schedule;
import com.focusgrow.backend.goal.GoalService;
import com.focusgrow.backend.user.UserService;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
/** 원본 14개 API 밖의 명시적 재계산 확장. GET 조회는 데이터를 변경하지 않는다. */
@RestController
public class ReplanController {
 private final GoalService goals;
 private final UserService users;
 public ReplanController(GoalService goals,UserService users){this.goals=goals;this.users=users;}
 @PostMapping("/api/schedules/replan/{goalId}")
 public Map<String,String> replan(@RequestHeader(value=HttpHeaders.AUTHORIZATION,required=false) String authorization,@PathVariable Long goalId){
  Long userId=users.requireAccessUserId(authorization);
  goals.replan(userId,goalId);return Map.of("message","미완료 일정을 재계산했습니다.");
 }
}
