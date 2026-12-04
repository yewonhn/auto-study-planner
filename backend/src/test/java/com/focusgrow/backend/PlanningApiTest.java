package com.focusgrow.backend;
import com.focusgrow.backend.goal.*;
import com.focusgrow.backend.user.*;
import com.focusgrow.backend.schedule.*;
import com.focusgrow.backend.records.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.http.MediaType;
import java.util.UUID;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@org.springframework.test.context.ActiveProfiles("demo")
@SpringBootTest @Import(PlanningIntegrationTest.FixedTime.class)
class PlanningApiTest {
 @Autowired WebApplicationContext context;
 @Autowired StudyRecordRepository records;
 @Autowired ScheduleRepository schedules;
 @Autowired GoalRepository goals;
 @Autowired UserRepository users;
 MockMvc http;
 String access;
 @BeforeEach void setup() throws Exception {
  records.deleteAll();schedules.deleteAll();goals.deleteAll();users.deleteAll();
  http=MockMvcBuilders.webAppContextSetup(context).build();
  var result=http.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
   .content("{\"loginId\":\"u"+Math.abs(UUID.randomUUID().getMostSignificantBits()%1_000_000_000_000L)+"\",\"password\":\"TestOnly1234!\"}"))
   .andExpect(status().isCreated()).andReturn();
  var signup=new tools.jackson.databind.json.JsonMapper().readTree(result.getResponse().getContentAsString());
  access="Bearer "+signup.get("accessToken").asText();
  http.perform(post("/api/users/me/diagnosis").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON)
   .content("{\"answers\":[5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5],\"characterNickname\":\"test character\"}"))
   .andExpect(status().isOk());
 }
 long create() throws Exception {
  var result=http.perform(post("/api/goals").header("Authorization",access).contentType(MediaType.APPLICATION_JSON)
   .content("{\"title\":\"read\",\"startDate\":\"2026-10-27\",\"endDate\":\"2026-10-29\",\"totalAmount\":10,\"unit\":\"page\"}"))
   .andExpect(status().isCreated()).andExpect(jsonPath("$.dailyAmount").value(4)).andReturn();
  return new tools.jackson.databind.json.JsonMapper().readTree(result.getResponse().getContentAsString()).get("goalId").asLong();
 }
 @Test void createReadCompleteReplanDeleteFlow() throws Exception {
  long id=create();
  http.perform(get("/api/schedules/goal/"+id).header("Authorization",access))
   .andExpect(status().isOk())
   .andExpect(jsonPath("$[0].date").value("2026-10-27")).andExpect(jsonPath("$[2].date").value("2026-10-29"))
   .andExpect(jsonPath("$[0].amount").value(3)).andExpect(jsonPath("$[1].amount").value(3)).andExpect(jsonPath("$[2].amount").value(4));
  var today=http.perform(get("/api/schedules/today").header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.schedules[0].amount").value(3))
   .andExpect(jsonPath("$.schedules[0].completed").value(false)).andReturn();
  long sid=new tools.jackson.databind.json.JsonMapper().readTree(today.getResponse().getContentAsString()).get("schedules").get(0).get("scheduleId").asLong();
  http.perform(patch("/api/schedules/"+sid+"/complete").header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.completed").value(true)).andExpect(jsonPath("$.completedAt").exists());
  http.perform(patch("/api/schedules/"+sid+"/complete").header("Authorization",access)).andExpect(status().isConflict());
  http.perform(get("/api/goals/"+id).header("Authorization",access)).andExpect(status().isOk())
   .andExpect(jsonPath("$.progress").value(30)).andExpect(jsonPath("$.completedAmount").value(3));
  http.perform(get("/api/goals").header("Authorization",access)).andExpect(jsonPath("$[0].progress").value(30));
  http.perform(get("/api/records").header("Authorization",access)).andExpect(status().isOk())
   .andExpect(jsonPath("$.records[0].completedCount").value(1)).andExpect(jsonPath("$.records[0].totalCount").value(1));
  http.perform(patch("/api/goals/"+id).header("Authorization",access).contentType(MediaType.APPLICATION_JSON)
   .content("{\"endDate\":\"2026-10-31\"}")).andExpect(status().isOk()).andExpect(jsonPath("$.completedAmount").value(3));
  http.perform(post("/api/schedules/preview/"+id).header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.plan.remainingAmount").value(7))
   .andExpect(jsonPath("$.plan.availableDayCount").value(4));
  http.perform(post("/api/schedules/replan/"+id).header("Authorization",access)).andExpect(status().isOk());
  http.perform(get("/api/records/monthly?year=2026&month=10").header("Authorization",access)).andExpect(status().isOk()).andExpect(jsonPath("$.records[0].completionRate").value(100));
  http.perform(delete("/api/goals/"+id).header("Authorization",access)).andExpect(status().isOk());
  http.perform(get("/api/schedules/today").header("Authorization",access)).andExpect(jsonPath("$.schedules").isEmpty());
  http.perform(get("/api/records").header("Authorization",access)).andExpect(jsonPath("$.records").isEmpty());
  Assertions.assertEquals(0,records.count());Assertions.assertEquals(0,schedules.count());
 }
 @Test void missingTokenIsUnauthorized() throws Exception {
  http.perform(get("/api/schedules/today")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
 }
 @Test void categoryPlanSavesTogetherAndRollsBackWhenAnItemIsInvalid() throws Exception {
  String item = """
   {"title":"Read","description":"English","categoryId":"english",
    "startDate":"2026-10-27","endDate":"2026-10-29","totalAmount":10,"unit":"page"}
   """;
  http.perform(post("/api/goals/category-plans").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON).content("["+item+","+item.replace(":10",":0")+"]"))
   .andExpect(status().isBadRequest());
  http.perform(get("/api/goals").header("Authorization",access))
   .andExpect(jsonPath("$").isEmpty());
  http.perform(post("/api/goals/category-plans").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON).content("["+item+","+item.replace("Read","Review")+"]"))
   .andExpect(status().isCreated()).andExpect(jsonPath("$.length()").value(2));
  http.perform(get("/api/goals/categories/english/today").header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.totalCount").value(2));
 }
 @Test void selectedCalendarExclusionsAreSavedAndUsedForReplanning() throws Exception {
  var json=new tools.jackson.databind.json.JsonMapper();
  var created=http.perform(post("/api/goals").header("Authorization",access).contentType(MediaType.APPLICATION_JSON)
   .content("""
    {"title":"English","startDate":"2026-10-31","endDate":"2026-11-29","totalAmount":100,"unit":"lessons",
     "excludedDates":["2026-11-18","2026-11-19","2026-11-20"]}
    """))
   .andExpect(status().isCreated()).andExpect(jsonPath("$.excludedDates.length()").value(3))
   .andExpect(jsonPath("$.dailyAmount").value(4)).andReturn();
  long id=json.readTree(created.getResponse().getContentAsString()).get("goalId").asLong();
  http.perform(get("/api/goals/"+id).header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.excludedDates[0]").value("2026-11-18"));
  http.perform(post("/api/schedules/preview/"+id).header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.plan.availableDayCount").value(27));
  http.perform(post("/api/schedules/replan/"+id).header("Authorization",access)).andExpect(status().isOk());
  var schedulesResponse=http.perform(get("/api/schedules/goal/"+id).header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(27)).andReturn();
  var scheduled=json.readTree(schedulesResponse.getResponse().getContentAsString());
  var excluded=java.util.Set.of("2026-11-18","2026-11-19","2026-11-20");
  int total=0;
  for(int index=0;index<scheduled.size();index++){
   var day=scheduled.get(index);
   Assertions.assertFalse(excluded.contains(day.get("date").asText()));
   int amount=day.get("amount").asInt();
   Assertions.assertEquals(index<8?3:4,amount);
   total+=amount;
  }
  Assertions.assertEquals(100,total);
  http.perform(patch("/api/goals/"+id).header("Authorization",access).contentType(MediaType.APPLICATION_JSON)
   .content("{\"excludedDates\":[]}")).andExpect(status().isOk()).andExpect(jsonPath("$.excludedDates").isEmpty());
  http.perform(get("/api/schedules/goal/"+id).header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(30));
 }

 @Test void excludingACompletedDayDoesNotRemoveItsRecord() throws Exception {
  long id=create();
  long scheduleId=schedules.findByGoal_GoalIdOrderByDateAsc(id).getFirst().getScheduleId();
  http.perform(patch("/api/schedules/"+scheduleId+"/complete").header("Authorization",access))
   .andExpect(status().isOk());
  http.perform(patch("/api/goals/"+id).header("Authorization",access).contentType(MediaType.APPLICATION_JSON)
   .content("{\"excludedDates\":[\"2026-10-27\"]}")).andExpect(status().isConflict());
  http.perform(get("/api/goals/"+id).header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.excludedDates").isEmpty());
  Assertions.assertEquals(1,records.count());
 }
 @Test void userIdHeaderAloneIsNotAuthentication() throws Exception {
  http.perform(get("/api/schedules/today").header("X-User-Id","1")).andExpect(status().isUnauthorized());
 }
 @Test void anotherUserIsNotFound() throws Exception {
  long id=create();
  var other=http.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
   .content("{\"loginId\":\"o"+Math.abs(UUID.randomUUID().getMostSignificantBits()%1_000_000_000_000L)+"\",\"password\":\"TestOnly1234!\"}"))
   .andExpect(status().isCreated()).andReturn();
  String otherAccess="Bearer "+new tools.jackson.databind.json.JsonMapper().readTree(other.getResponse().getContentAsString()).get("accessToken").asText();
  http.perform(get("/api/goals/"+id).header("Authorization",otherAccess)).andExpect(status().isNotFound());
  http.perform(get("/api/schedules/goal/"+id).header("Authorization",otherAccess)).andExpect(status().isNotFound());
  http.perform(delete("/api/goals/"+id).header("Authorization",otherAccess)).andExpect(status().isNotFound());
  http.perform(get("/api/goals/"+id).header("Authorization",access)).andExpect(status().isOk());
 }
 @Test void invalidMonthIsBadRequest() throws Exception {
  http.perform(get("/api/records/monthly?year=2026&month=13").header("Authorization",access)).andExpect(status().isBadRequest());
 }
 @Test void missingMonthIsBadRequest() throws Exception {
  http.perform(get("/api/records/monthly?year=2026").header("Authorization",access)).andExpect(status().isBadRequest());
 }
 @Test void expiredGoalDoesNotPersist() throws Exception {
  http.perform(post("/api/goals").header("Authorization",access).contentType(MediaType.APPLICATION_JSON)
   .content("""
    {"title":"expired","startDate":"2026-10-23","endDate":"2026-10-26","totalAmount":10,"unit":"page"}
    """)).andExpect(status().isBadRequest());
  Assertions.assertEquals(0, goals.count());
  Assertions.assertEquals(0, schedules.count());
 }

 @Test void liveServerCanPreflightGoalChanges() throws Exception {
  http.perform(options("/api/goals/1")
    .header("Origin", "http://127.0.0.1:5500")
    .header("Access-Control-Request-Method", "PATCH")
    .header("Access-Control-Request-Headers", "content-type,authorization"))
   .andExpect(status().isOk())
   .andExpect(header().string("Access-Control-Allow-Origin", "http://127.0.0.1:5500"));
  http.perform(options("/api/goals/1")
    .header("Origin", "https://external.example")
    .header("Access-Control-Request-Method", "PATCH"))
   .andExpect(status().isForbidden());
 }

 @Test void invalidGoalDoesNotPersist() throws Exception {
  http.perform(post("/api/goals").header("Authorization",access).contentType(MediaType.APPLICATION_JSON).content("{}"))
   .andExpect(status().isBadRequest());
  Assertions.assertEquals(0,goals.count());Assertions.assertEquals(0,schedules.count());
 }
 @Test void measuredMinutesPersistOnceAndNullHistoryStaysUnknown() throws Exception {
  long legacy = create();
  long oldSchedule = schedules.findByGoal_GoalIdOrderByDateAsc(legacy).getFirst().getScheduleId();
  http.perform(patch("/api/schedules/"+oldSchedule+"/complete").header("Authorization",access))
   .andExpect(status().isOk());
  long goal = create();
  long schedule = schedules.findByGoal_GoalIdOrderByDateAsc(goal).getFirst().getScheduleId();
  http.perform(patch("/api/schedules/"+schedule+"/complete").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON).content("{\"studyTime\":7}"))
   .andExpect(status().isOk());
  http.perform(patch("/api/schedules/"+schedule+"/complete").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON).content("{\"studyTime\":99}"))
   .andExpect(status().isConflict());
  http.perform(get("/api/records").header("Authorization",access))
   .andExpect(jsonPath("$.totalStudyTime").value(7))
   .andExpect(jsonPath("$.records[0].studyTime").value(7));
  Assertions.assertEquals(2, records.count());
  Assertions.assertNull(records.findAll().stream().filter(r->r.getSchedule().getScheduleId().equals(oldSchedule)).findFirst().orElseThrow().getStudyTime());
  Assertions.assertEquals(7, records.findAll().stream().filter(r->r.getSchedule().getScheduleId().equals(schedule)).findFirst().orElseThrow().getStudyTime());
 }

 @Test void rejectsInvalidMinutesWithoutCompleting() throws Exception {
  long goal=create();
  long schedule=schedules.findByGoal_GoalIdOrderByDateAsc(goal).getFirst().getScheduleId();
  for (String value : java.util.List.of("-1", "1.5", "525601", "999999999999999999999")) {
   http.perform(patch("/api/schedules/"+schedule+"/complete").header("Authorization",access)
    .contentType(MediaType.APPLICATION_JSON).content("{\"studyTime\":"+value+"}"))
    .andExpect(status().isBadRequest());
  }
  Assertions.assertEquals(0, records.count());
  Assertions.assertFalse(schedules.findById(schedule).orElseThrow().isCompleted());
 }

 @Test void recordsIncludeActualCompletionDateWithoutScheduledRows() throws Exception {
  var created=http.perform(post("/api/goals").header("Authorization",access).contentType(MediaType.APPLICATION_JSON)
   .content("{\"title\":\"overdue\",\"startDate\":\"2026-10-26\",\"endDate\":\"2026-10-28\",\"totalAmount\":2,\"unit\":\"page\",\"excludedDates\":[\"2026-10-27\"]}"))
   .andExpect(status().isCreated()).andReturn();
  long goal=new tools.jackson.databind.json.JsonMapper().readTree(created.getResponse().getContentAsString()).get("goalId").asLong();
  long schedule=schedules.findByGoal_GoalIdOrderByDateAsc(goal).getFirst().getScheduleId();
  http.perform(patch("/api/schedules/"+schedule+"/complete").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON).content("{\"studyTime\":3}"))
   .andExpect(status().isOk());
  http.perform(get("/api/records").header("Authorization",access))
   .andExpect(jsonPath("$.records[1].date").value("2026-10-27"))
   .andExpect(jsonPath("$.records[1].studyTime").value(3));
 }

}
