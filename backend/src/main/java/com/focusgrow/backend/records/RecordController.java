package com.focusgrow.backend.records;
import com.focusgrow.backend.goal.GoalRepository;
import com.focusgrow.backend.schedule.*;
import com.focusgrow.backend.study.FinishedStudySession;
import com.focusgrow.backend.study.FinishedStudySessionRepository;
import com.focusgrow.backend.common.AuthUserId;
import io.swagger.v3.oas.annotations.Parameter;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
@RestController @RequestMapping("/api/records") @Transactional(readOnly=true)
public class RecordController {
 private final ScheduleRepository schedules;
 private final StudyRecordRepository records;
 private final GoalRepository goals;
 private final FinishedStudySessionRepository sessions;
 public RecordController(ScheduleRepository schedules,StudyRecordRepository records,GoalRepository goals,
                         FinishedStudySessionRepository sessions){
  this.schedules=schedules;this.records=records;this.goals=goals;this.sessions=sessions;
 }
 @GetMapping public RecordSummaryResponse getRecords(@Parameter(hidden = true) @AuthUserId Long userId){
  var all=schedules.findForUser(userId);var mine=goals.findByUser_UserIdOrderByCreatedAtDesc(userId);
  var done=records.findByUser_UserId(userId);
  var finished=sessions.findByUserId(userId).stream().filter(s->s.getScheduleId()!=null).toList();
  var measuredSchedules=finished.stream().map(FinishedStudySession::getScheduleId).collect(Collectors.toSet());
  Map<LocalDate,List<Schedule>> scheduledDays=all.stream().collect(Collectors.groupingBy(Schedule::getDate));
  Map<LocalDate,Long> studiedDays=new TreeMap<>();
  for (StudyRecord record : done) {
   if (!measuredSchedules.contains(record.getSchedule().getScheduleId())) {
    studiedDays.merge(record.getCompletedAt().toLocalDate(), record.getStudyTime()==null?0L:60L*record.getStudyTime(), Long::sum);
   }
  }
  for (FinishedStudySession session : finished) {
   studiedDays.merge(session.getStudyDate(), session.getStudySeconds(), Long::sum);
  }
  int time=Math.toIntExact(studiedDays.values().stream().mapToLong(Long::longValue).sum()/60);
  Set<LocalDate> dates=new TreeSet<>(scheduledDays.keySet());
  dates.addAll(studiedDays.keySet());
  List<DailyRecord> daily=dates.stream().map(date->{
   List<Schedule> day=scheduledDays.getOrDefault(date,List.of());
   return new DailyRecord(date.toString(),(int)day.stream().filter(Schedule::isCompleted).count(),day.size(),
           Math.toIntExact(studiedDays.getOrDefault(date,0L)/60));
  }).toList();
  return new RecordSummaryResponse(mine.size(),(int)mine.stream().filter(g->"COMPLETED".equals(g.getStatus())).count(),time,rate(all),daily);
 }
 @GetMapping("/monthly") public MonthlyRecordResponse getMonthly(@Parameter(hidden = true) @AuthUserId Long userId,@RequestParam int year,@RequestParam int month){
  if(year<1||year>9999||month<1||month>12)throw new IllegalArgumentException("연도와 월 범위를 확인해 주세요.");
  YearMonth ym=YearMonth.of(year,month);
  var items=schedules.findForUser(userId).stream().filter(s->YearMonth.from(s.getDate()).equals(ym))
   .collect(Collectors.groupingBy(Schedule::getDate,TreeMap::new,Collectors.toList())).entrySet().stream()
   .map(e->new MonthlyItem(e.getKey().toString(),rate(e.getValue()))).toList();
  return new MonthlyRecordResponse(year,month,items);
 }
 private int rate(List<Schedule> list){return list.isEmpty()?0:(int)(list.stream().filter(Schedule::isCompleted).count()*100/list.size());}
 public record DailyRecord(String date,Integer completedCount,Integer totalCount,Integer studyTime){}
 public record RecordSummaryResponse(Integer totalGoals,Integer completedGoals,Integer totalStudyTime,Integer completionRate,List<DailyRecord> records){}
 public record MonthlyItem(String date,Integer completionRate){}
 public record MonthlyRecordResponse(Integer year,Integer month,List<MonthlyItem> records){}
}
