package com.focusgrow.backend.schedule;
import com.focusgrow.backend.goal.*;
import com.focusgrow.backend.records.*;
import com.focusgrow.backend.common.*;
import com.focusgrow.backend.user.User.Grade;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
@Service @Transactional
public class ScheduleService {
 private final ScheduleRepository schedules;
 private final StudyRecordRepository records;
 private final GoalRepository goals;
 private final Clock clock;
 private final ScheduleCalculator calculator=new ScheduleCalculator();
 public ScheduleService(ScheduleRepository schedules,StudyRecordRepository records,GoalRepository goals,Clock clock){
  this.schedules=schedules;this.records=records;this.goals=goals;this.clock=clock;
 }
 public void generate(Goal goal){
  if (goal.getEndDate().isBefore(StudyDate.today(clock))) {
   throw new IllegalArgumentException("마감일이 지난 목표의 일정은 생성할 수 없습니다.");
  }
  ScheduleCalculator.Plan plan;
  try{plan=calculator.calculate(goal.getTotalAmount(),0,goal.getStartDate(),goal.getEndDate(),goal.getExcludedDates(),null);}
  catch(IllegalStateException error){throw new IllegalArgumentException(error.getMessage());}
  validateGradeLimits(goal,plan);
  savePlan(goal,plan);
 }
 // 완료 일정과 기록은 보존하고 미완료 일정만 교체한다.
 public void replan(Goal goal){
  var old=schedules.findByGoal_GoalIdOrderByDateAsc(goal.getGoalId());
  int done=old.stream().filter(Schedule::isCompleted).mapToInt(Schedule::getAmount).sum();
  if(done>goal.getTotalAmount())throw new IllegalArgumentException("총분량은 완료 분량보다 작을 수 없습니다.");
  Set<LocalDate> completedDates=new HashSet<>();
  old.stream().filter(Schedule::isCompleted).forEach(s->{
   if(s.getDate().isBefore(goal.getStartDate())||s.getDate().isAfter(goal.getEndDate()))
    throw new IllegalArgumentException("완료 일정을 제외하는 기간 변경은 할 수 없습니다.");
   completedDates.add(s.getDate());
  });
  if(!Collections.disjoint(completedDates,goal.getExcludedDates()))
   throw new ConflictException("완료한 일정의 날짜는 제외할 수 없습니다.");
  completedDates.addAll(goal.getExcludedDates());
  LocalDate today=StudyDate.today(clock);
  LocalDate start=goal.getStartDate().isAfter(today)?goal.getStartDate():today;
  ScheduleCalculator.Plan plan;
  if(done==goal.getTotalAmount())plan=new ScheduleCalculator.Plan(0,0,List.of());
  else {
   if(start.isAfter(goal.getEndDate()))throw new IllegalArgumentException("남은 분량을 배정할 날짜가 없습니다.");
   try{plan=calculator.calculate(goal.getTotalAmount(),done,start,goal.getEndDate(),completedDates,null);}
   catch(IllegalStateException e){throw new IllegalArgumentException(e.getMessage());}
  }
  validateGradeLimits(goal,plan);
  schedules.deleteAll(old.stream().filter(s->!s.isCompleted()).toList());
  schedules.flush(); // 동일 목표·날짜의 UNIQUE 충돌을 피한다.
  savePlan(goal,plan);
  goal.setProgressStatus(done==goal.getTotalAmount()?"COMPLETED":"IN_PROGRESS");
 }
 public void renamePending(Goal goal){
  schedules.findByGoal_GoalIdOrderByDateAsc(goal.getGoalId()).stream()
   .filter(s->!s.isCompleted()).forEach(s->s.rename(goal.getTitle()));
 }
 private void savePlan(Goal goal,ScheduleCalculator.Plan plan){
  schedules.saveAll(plan.schedules().stream().map(p->new Schedule(goal,p.date(),p.amount())).toList());
 }

 private void validateGradeLimits(Goal goal,ScheduleCalculator.Plan plan) {
  Grade grade=goal.getUser().getGrade();
  if(grade==null)throw new ForbiddenException("최초 설문을 완료해 주세요.");
  if(grade==Grade.ADULT||plan.schedules().isEmpty())return;
  if(grade==Grade.CHILD&&goal.getSubjectId()==null)
   throw new IllegalArgumentException("어린이 등급의 일정에는 과목 ID가 필요합니다.");

  var plannedDates=plan.schedules();
  var existingByDate=new HashMap<LocalDate,List<Schedule>>();
  for(Schedule schedule:schedules.findCountedSchedules(goal.getUser().getUserId(),
          plannedDates.getFirst().date(),plannedDates.getLast().date())){
   if(!schedule.isCompleted()&&goal.getGoalId().equals(schedule.getGoal().getGoalId()))continue;
   existingByDate.computeIfAbsent(schedule.getDate(),key->new ArrayList<>()).add(schedule);
  }
  int dailyLimit=grade==Grade.BABY?1:3;
  for(var planned:plannedDates){
   var existing=existingByDate.getOrDefault(planned.date(),List.of());
   if(existing.size()>=dailyLimit)
    throw new ConflictException(planned.date()+"의 하루 일정 한도("+dailyLimit+"개)를 초과합니다.");
   if(grade==Grade.CHILD&&existing.stream().anyMatch(schedule->goal.getSubjectId().equals(schedule.getGoal().getSubjectId())))
    throw new ConflictException(planned.date()+"에 같은 과목의 일정이 이미 있습니다.");
  }
 }
 @Transactional(readOnly=true)
 public List<Schedule> today(Long userId){return onDate(userId,StudyDate.today(clock));}
 @Transactional(readOnly=true)
 public List<Schedule> onDate(Long userId,LocalDate date){return schedules.findToday(userId,date);}
 @Transactional(readOnly=true)
 public List<Schedule> forGoal(Long userId, Long goalId) {
  if (goals.findByGoalIdAndUser_UserId(goalId, userId).isEmpty()) {
   throw new NotFoundException("목표를 찾을 수 없습니다.");
  }
  return schedules.findByGoal_GoalIdOrderByDateAsc(goalId);
 }

 public Schedule complete(Long userId,Long scheduleId){
  return complete(userId, scheduleId, null);
 }
 public Schedule complete(Long userId,Long scheduleId,Integer studyTime){
  if (studyTime != null && (studyTime < 0 || studyTime > 525600)) {
   throw new IllegalArgumentException("학습 시간은 0~525600 사이의 정수 분이어야 합니다.");
  }
  Long goalId=schedules.findGoalId(scheduleId).orElseThrow(()->new NotFoundException("일정을 찾을 수 없습니다."));
  // 수정·삭제·완료가 모두 목표부터 잠그므로 중복 완료와 재계산 경합을 막는다.
  Goal goal=goals.findOwnedForUpdate(goalId,userId).orElseThrow(()->new NotFoundException("일정을 찾을 수 없습니다."));
  Schedule schedule=schedules.findLockedById(scheduleId).orElseThrow(()->new NotFoundException("일정을 찾을 수 없습니다."));
  if(schedule.isCompleted())throw new ConflictException("이미 완료된 일정입니다.");
  if(!"IN_PROGRESS".equals(goal.getStatus()))throw new ConflictException("진행 중인 목표만 완료할 수 있습니다.");
  if(schedule.getDate().isAfter(StudyDate.today(clock)))throw new ConflictException("미래 일정은 완료할 수 없습니다.");
  LocalDateTime now=LocalDateTime.now(clock);
  schedule.complete(now);records.save(new StudyRecord(schedule,now,studyTime));schedules.flush();
  if(schedules.findByGoal_GoalIdOrderByDateAsc(goalId).stream().allMatch(Schedule::isCompleted))
   goal.setProgressStatus("COMPLETED");
  return schedule;
 }
 @Transactional(readOnly=true)
 public int completedAmount(Long goalId){
  return schedules.findByGoal_GoalIdOrderByDateAsc(goalId).stream().filter(Schedule::isCompleted).mapToInt(Schedule::getAmount).sum();
 }
 public void deleteForGoal(Long goalId){
  records.deleteAll(records.findBySchedule_Goal_GoalId(goalId));records.flush();
  schedules.deleteAll(schedules.findByGoal_GoalIdOrderByDateAsc(goalId));schedules.flush();
 }
}
