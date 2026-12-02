package com.focusgrow.backend.goal;
import com.focusgrow.backend.goal.dto.GoalUpdateRequest;
import com.focusgrow.backend.user.*;
import com.focusgrow.backend.schedule.*;
import com.focusgrow.backend.common.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
@Service
public class GoalService {
 private final GoalRepository goals;
 private final UserRepository users;
 private final ScheduleService schedules;
 public GoalService(GoalRepository goals,UserRepository users,ScheduleService schedules){this.goals=goals;this.users=users;this.schedules=schedules;}
 private void validate(String title,LocalDate start,LocalDate end,Integer amount,String unit){
  if(title==null||title.isBlank()||title.length()>255)throw new IllegalArgumentException("목표명은 1~255자여야 합니다.");
  if(unit==null||unit.isBlank()||unit.length()>30)throw new IllegalArgumentException("단위는 1~30자여야 합니다.");
  if(start==null||end==null||start.isAfter(end)||ChronoUnit.DAYS.between(start,end)>=3650)
   throw new IllegalArgumentException("목표 기간은 시작일~종료일 포함 1~3650일이어야 합니다.");
  if(amount==null||amount<=0)throw new IllegalArgumentException("총분량은 양수여야 합니다.");
 }
 @Transactional
 public Goal createGoal(Long userId,String title,String description,LocalDate startDate,LocalDate endDate,Integer totalAmount,String unit){
  return createGoal(userId,title,description,startDate,endDate,totalAmount,unit,null,null,null);
 }
 @Transactional
 public Goal createGoal(Long userId,String title,String description,LocalDate startDate,LocalDate endDate,
                        Integer totalAmount,String unit,String subjectId,String categoryId,Set<LocalDate> excludedDates){
  validate(title,startDate,endDate,totalAmount,unit);
  User user=lockPlanningUser(userId);
  Goal goal=new Goal(user,title.trim(),description,startDate,endDate,totalAmount,unit.trim(),"IN_PROGRESS");
  assignGrouping(goal, subjectId, categoryId);
  if(excludedDates!=null) {
   validateExcludedDates(excludedDates,startDate,endDate);
   goal.replaceExcludedDates(excludedDates);
  }
  goals.save(goal);
  schedules.generate(goal);return goal;
 }
 @Transactional(readOnly=true)
 public List<Goal> getGoals(Long userId){return goals.findByUser_UserIdOrderByCreatedAtDesc(userId);}
 @Transactional(readOnly=true)
 public Goal getGoal(Long userId,Long goalId){return goals.findByGoalIdAndUser_UserId(goalId,userId).orElseThrow(()->new NotFoundException("목표를 찾을 수 없습니다."));}
 private Goal lock(Long userId,Long goalId){return goals.findOwnedForUpdate(goalId,userId).orElseThrow(()->new NotFoundException("목표를 찾을 수 없습니다."));}
 @Transactional
 public void updateCategoryPeriod(Long userId,Long goalId,LocalDate start,LocalDate end,Set<LocalDate> excludedDates){
  if(start==null||end==null)
   throw new IllegalArgumentException("시작일과 종료일을 확인해 주세요.");
  var request=new GoalUpdateRequest(start,end,excludedDates);
  for(Long id:categoryPlanIds(userId,goalId)) updateGoal(userId,id,request);
 }
 @Transactional
 public void deleteCategoryPlan(Long userId,Long goalId){
  for(Long id:categoryPlanIds(userId,goalId)) deleteGoal(userId,id);
 }
 private List<Long> categoryPlanIds(Long userId,Long goalId){
  if(lockPlanningUser(userId).getGrade()!=User.Grade.ADULT)
   throw new ForbiddenException("카테고리 계획은 성인 등급에서만 관리할 수 있습니다.");
  Goal anchor=lock(userId,goalId);
  String category=anchor.getCategoryId();
  if(category==null) throw new IllegalArgumentException("카테고리를 확인해 주세요.");
  return goals.findByUser_UserIdOrderByCreatedAtDesc(userId).stream()
   .filter(goal->category.equals(goal.getCategoryId())
       && anchor.getStartDate().equals(goal.getStartDate())
       && anchor.getEndDate().equals(goal.getEndDate())
       && anchor.getExcludedDates().equals(goal.getExcludedDates()))
   .map(Goal::getGoalId).sorted().toList();
 }
 @Transactional
 public Goal updateGoal(Long userId,Long goalId,GoalUpdateRequest req){
  lockPlanningUser(userId);
  Goal g=lock(userId,goalId);
  String title=req.getTitle()==null?g.getTitle():req.getTitle().trim();
  String unit=req.getUnit()==null?g.getUnit():req.getUnit().trim();
  LocalDate start=req.getStartDate()==null?g.getStartDate():req.getStartDate();
  LocalDate end=req.getEndDate()==null?g.getEndDate():req.getEndDate();
  Integer total=req.getTotalAmount()==null?g.getTotalAmount():req.getTotalAmount();
  validate(title,start,end,total,unit);
  if(req.getStatus()!=null&&!Set.of("IN_PROGRESS","CANCELLED").contains(req.getStatus()))
   throw new IllegalArgumentException("완료 상태는 일정 완료 결과로만 변경됩니다.");
  if(!unit.equals(g.getUnit())&&schedules.completedAmount(goalId)>0)
   throw new IllegalArgumentException("완료 기록이 있는 목표의 단위는 변경할 수 없습니다.");
  boolean replan=!start.equals(g.getStartDate())||!end.equals(g.getEndDate())||!total.equals(g.getTotalAmount())
    ||("IN_PROGRESS".equals(req.getStatus())&&!"IN_PROGRESS".equals(g.getStatus()));
  Set<LocalDate> exclusions=req.getExcludedDates();
  if(exclusions==null){
   exclusions=new HashSet<>(g.getExcludedDates());
   exclusions.removeIf(date->date.isBefore(start)||date.isAfter(end));
  }else validateExcludedDates(exclusions,start,end);
  if(!exclusions.equals(g.getExcludedDates())){
   g.replaceExcludedDates(exclusions);
   replan=true;
  }
  if(req.getSubjectId()!=null){
   String subjectId=normalizeGroupingId(req.getSubjectId());
   if(!Objects.equals(subjectId,g.getSubjectId())){
    if(schedules.completedAmount(goalId)>0)throw new ConflictException("완료 기록이 있는 목표의 과목은 변경할 수 없습니다.");
    replan=true;
   }
  }
  assignGrouping(g,req.getSubjectId(),req.getCategoryId());
  g.update(title,req.getDescription(),start,end,total,unit,req.getStatus());
  if(replan){
   if("CANCELLED".equals(g.getStatus()))throw new IllegalArgumentException("취소 목표는 재개한 뒤 기간을 변경해 주세요.");
   schedules.replan(g);
  }else schedules.renamePending(g);
  return g;
 }
 @Transactional public void replan(Long userId,Long goalId){
  lockPlanningUser(userId);
  Goal g=lock(userId,goalId);
  if(!"IN_PROGRESS".equals(g.getStatus()))throw new ConflictException("진행 중인 목표만 재계산할 수 있습니다.");
  schedules.replan(g);
 }
 @Transactional public void deleteGoal(Long userId,Long goalId){Goal g=lock(userId,goalId);schedules.deleteForGoal(goalId);goals.delete(g);}
 public int completedAmount(Long goalId){return schedules.completedAmount(goalId);}

 @Transactional(readOnly=true)
 public CategoryProgress todayCategory(Long userId,String categoryId) {
  User user=users.findById(userId).orElseThrow(()->new NotFoundException("사용자를 찾을 수 없습니다."));
  if(user.getGrade()!=User.Grade.ADULT)throw new ForbiddenException("카테고리는 성인 등급에서만 조회할 수 있습니다.");
  String id=normalizeGroupingId(categoryId);
  var items=schedules.today(userId).stream()
          .filter(schedule->id.equals(schedule.getGoal().getCategoryId())).toList();
  if(items.isEmpty())throw new NotFoundException("오늘 이 카테고리에 배정된 할 일이 없습니다.");
  int completed=(int)items.stream().filter(Schedule::isCompleted).count();
  return new CategoryProgress(id,items.size(),completed,completed==items.size());
 }

 public record CategoryProgress(String categoryId,int totalCount,int completedCount,boolean completed) {}

 private User lockPlanningUser(Long userId) {
  User user=users.findByIdForUpdate(userId).orElseThrow(()->new NotFoundException("사용자를 찾을 수 없습니다."));
  if(!user.isDiagnosisCompleted())throw new ForbiddenException("최초 설문을 완료해 주세요.");
  return user;
 }

 private void assignGrouping(Goal goal,String subjectId,String categoryId) {
  String subject=subjectId==null?goal.getSubjectId():normalizeGroupingId(subjectId);
  String category=categoryId==null?goal.getCategoryId():normalizeGroupingId(categoryId);
  if(categoryId!=null&&goal.getUser().getGrade()!=User.Grade.ADULT)
   throw new ForbiddenException("카테고리는 성인 등급에서만 설정할 수 있습니다.");
  goal.assignGrouping(subject,category);
 }

 private String normalizeGroupingId(String value) {
  String id=value.strip().toLowerCase(Locale.ROOT);
  if(!id.matches("[a-z0-9_-]{1,64}"))
   throw new IllegalArgumentException("과목·카테고리 ID는 1~64자의 영문, 숫자, 하이픈 또는 밑줄이어야 합니다.");
  return id;
 }

 private void validateExcludedDates(Set<LocalDate> dates,LocalDate start,LocalDate end){
  if(dates.stream().anyMatch(date->date==null||date.isBefore(start)||date.isAfter(end)))
   throw new IllegalArgumentException("제외 날짜는 공부 기간 안에서만 선택할 수 있습니다.");
 }
}
