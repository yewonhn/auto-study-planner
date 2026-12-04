package com.focusgrow.backend.schedule;
import com.focusgrow.backend.common.AuthUserId;
import com.focusgrow.backend.common.StudyDate;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.web.bind.annotation.*;
import java.time.*;
import java.util.List;
@RestController @RequestMapping("/api/schedules")
public class ScheduleController {
 private final ScheduleService service;
 private final Clock clock;
 public ScheduleController(ScheduleService service,Clock clock){this.service=service;this.clock=clock;}
 @GetMapping("/today")
 public TodayResponse today(@Parameter(hidden = true) @AuthUserId Long userId){
  LocalDate date=StudyDate.today(clock);
  return new TodayResponse(date,service.onDate(userId,date).stream().map(Item::new).toList());
 }
 @GetMapping("/goal/{goalId}")
 public List<GoalScheduleItem> forGoal(@Parameter(hidden = true) @AuthUserId Long userId, @PathVariable Long goalId) {
  return service.forGoal(userId, goalId).stream().map(GoalScheduleItem::new).toList();
 }

 public record GoalScheduleItem(Long scheduleId, LocalDate date, String title, Integer amount, boolean completed) {
  GoalScheduleItem(Schedule schedule) {
   this(schedule.getScheduleId(), schedule.getDate(), schedule.getTitle(), schedule.getAmount(), schedule.isCompleted());
  }
 }

 @PatchMapping("/{scheduleId}/complete")
 public CompleteResponse complete(@Parameter(hidden = true) @AuthUserId Long userId,@PathVariable Long scheduleId,
   @RequestBody(required=false) CompleteRequest request){
  var s=service.complete(userId,scheduleId,request == null ? null : request.minutes());
  return new CompleteResponse(s.getScheduleId(),s.isCompleted(),s.getCompletedAt());
 }
 public record CompleteRequest(java.math.BigDecimal studyTime) {
  Integer minutes() {
   if (studyTime == null) return null;
   try { return studyTime.intValueExact(); }
   catch (ArithmeticException error) {
    throw new IllegalArgumentException("학습 시간은 정수 분이어야 합니다.");
   }
  }
 }
 public record Item(Long scheduleId,Long goalId,String title,Integer amount,LocalTime startTime,LocalTime endTime,boolean completed,String subjectId,String categoryId,String unit){
  Item(Schedule s){this(s.getScheduleId(),s.getGoal().getGoalId(),s.getTitle(),s.getAmount(),s.getStartTime(),s.getEndTime(),s.isCompleted(),s.getGoal().getSubjectId(),s.getGoal().getCategoryId(),s.getGoal().getUnit());}
 }
 public record TodayResponse(LocalDate date,List<Item> schedules){}
 public record CompleteResponse(Long scheduleId,boolean completed,LocalDateTime completedAt){}
}
