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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * 성인 카테고리 안에 목표 여러 개를 등록했을 때의 저장·조회·삭제 동작을 확인한다.
 * 시험 기준일은 2026-10-27(한국 시간 정오)로 고정되어 있다.
 */
@org.springframework.test.context.ActiveProfiles("demo")
@SpringBootTest @Import(PlanningIntegrationTest.FixedTime.class)
class CategoryMultiGoalApiTest {
 @Autowired WebApplicationContext context;
 @Autowired StudyRecordRepository records;
 @Autowired ScheduleRepository schedules;
 @Autowired GoalRepository goals;
 @Autowired UserRepository users;
 MockMvc http;
 String access;
 final tools.jackson.databind.json.JsonMapper json=new tools.jackson.databind.json.JsonMapper();

 @BeforeEach void setup() throws Exception {
  records.deleteAll();schedules.deleteAll();goals.deleteAll();users.deleteAll();
  http=MockMvcBuilders.webAppContextSetup(context).build();
  var result=http.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
   .content("{\"loginId\":\"u"+Math.abs(UUID.randomUUID().getMostSignificantBits()%1_000_000_000_000L)+"\",\"password\":\"TestOnly1234!\"}"))
   .andExpect(status().isCreated()).andReturn();
  access="Bearer "+json.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
  // 20문항을 모두 5점으로 답하면 성인 등급이 된다.
  http.perform(post("/api/users/me/diagnosis").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON)
   .content("{\"answers\":[5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5,5],\"characterNickname\":\"test character\"}"))
   .andExpect(status().isOk());
 }

 String plan(String title,String start,String end,int amount) {
  return "{\"title\":\""+title+"\",\"categoryId\":\"english\",\"startDate\":\""+start+"\",\"endDate\":\""+end
   +"\",\"totalAmount\":"+amount+",\"unit\":\"page\"}";
 }

 /** category-plans로 한 번에 만들고 응답의 goalId를 요청 순서대로 돌려준다. */
 List<Long> createPlans(String... items) throws Exception {
  var result=http.perform(post("/api/goals/category-plans").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON).content("["+String.join(",",items)+"]"))
   .andExpect(status().isCreated()).andReturn();
  var body=json.readTree(result.getResponse().getContentAsString());
  List<Long> ids=new ArrayList<>();
  for(int i=0;i<body.size();i++)ids.add(body.get(i).get("goalId").asLong());
  return ids;
 }

 @Test void categoryPlansReturnGoalsInRequestOrderWithLinkFields() throws Exception {
  var result=http.perform(post("/api/goals/category-plans").header("Authorization",access)
   .contentType(MediaType.APPLICATION_JSON)
   .content("["+plan("Read","2026-10-27","2026-10-29",10)+","+plan("Review","2026-10-27","2026-10-29",20)
     +","+plan("Vocab","2026-10-27","2026-10-29",30)+"]"))
   .andExpect(status().isCreated())
   .andExpect(jsonPath("$.length()").value(3))
   .andExpect(jsonPath("$[0].title").value("Read")).andExpect(jsonPath("$[0].totalAmount").value(10))
   .andExpect(jsonPath("$[1].title").value("Review")).andExpect(jsonPath("$[1].totalAmount").value(20))
   .andExpect(jsonPath("$[2].title").value("Vocab")).andExpect(jsonPath("$[2].totalAmount").value(30))
   .andExpect(jsonPath("$[0].goalId").exists()).andExpect(jsonPath("$[1].goalId").exists())
   .andExpect(jsonPath("$[2].goalId").exists())
   .andExpect(jsonPath("$[0].unit").value("page")).andExpect(jsonPath("$[2].unit").value("page"))
   .andReturn();
  var body=json.readTree(result.getResponse().getContentAsString());
  Assertions.assertNotEquals(body.get(0).get("goalId").asLong(),body.get(1).get("goalId").asLong());
  Assertions.assertNotEquals(body.get(1).get("goalId").asLong(),body.get(2).get("goalId").asLong());
 }

 @Test void severalGoalsInOneCategoryAreSavedAndEveryScheduleIsReturned() throws Exception {
  var ids=createPlans(plan("Read","2026-10-27","2026-10-29",10),
   plan("Review","2026-10-27","2026-10-29",20),plan("Vocab","2026-10-27","2026-10-29",30));
  http.perform(get("/api/goals").header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
   .andExpect(jsonPath("$[0].categoryId").value("english"))
   .andExpect(jsonPath("$[1].categoryId").value("english"))
   .andExpect(jsonPath("$[2].categoryId").value("english"));
  for(Long id:ids){
   http.perform(get("/api/schedules/goal/"+id).header("Authorization",access))
    .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
  }
  http.perform(get("/api/schedules/today").header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.date").value("2026-10-27"))
   .andExpect(jsonPath("$.schedules.length()").value(3))
   .andExpect(jsonPath("$.schedules[0].categoryId").value("english"))
   .andExpect(jsonPath("$.schedules[1].categoryId").value("english"))
   .andExpect(jsonPath("$.schedules[2].categoryId").value("english"));
  http.perform(get("/api/goals/categories/english/today").header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.totalCount").value(3))
   .andExpect(jsonPath("$.completedCount").value(0)).andExpect(jsonPath("$.completed").value(false));
 }

 @Test void deletingOneGoalKeepsTheOthersAndANewGoalShowsUp() throws Exception {
  var ids=createPlans(plan("Read","2026-10-27","2026-10-29",10),
   plan("Review","2026-10-27","2026-10-29",20),plan("Vocab","2026-10-27","2026-10-29",30));
  http.perform(delete("/api/goals/"+ids.get(1)).header("Authorization",access)).andExpect(status().isOk());
  http.perform(get("/api/goals").header("Authorization",access)).andExpect(jsonPath("$.length()").value(2));
  http.perform(get("/api/schedules/today").header("Authorization",access))
   .andExpect(jsonPath("$.schedules.length()").value(2));
  http.perform(get("/api/goals/categories/english/today").header("Authorization",access))
   .andExpect(jsonPath("$.totalCount").value(2));

  var added=createPlans(plan("Listening","2026-10-27","2026-10-29",12));
  Assertions.assertEquals(1,added.size());
  http.perform(get("/api/goals").header("Authorization",access)).andExpect(jsonPath("$.length()").value(3));
  http.perform(get("/api/schedules/goal/"+added.get(0)).header("Authorization",access))
   .andExpect(jsonPath("$.length()").value(3));
  http.perform(get("/api/schedules/today").header("Authorization",access))
   .andExpect(jsonPath("$.schedules.length()").value(3));
  http.perform(get("/api/goals/categories/english/today").header("Authorization",access))
   .andExpect(jsonPath("$.totalCount").value(3));
 }

 @Test void completedGoalCanBeDeletedAndANewGoalIsListedWithoutOldCompletion() throws Exception {
  var ids=createPlans(plan("Read","2026-10-27","2026-10-29",10),plan("Review","2026-10-27","2026-10-29",20));
  var today=http.perform(get("/api/schedules/today").header("Authorization",access))
   .andExpect(jsonPath("$.schedules.length()").value(2)).andReturn();
  var first=json.readTree(today.getResponse().getContentAsString()).get("schedules").get(0);
  long scheduleId=first.get("scheduleId").asLong();
  long goalId=first.get("goalId").asLong();
  http.perform(patch("/api/schedules/"+scheduleId+"/complete").header("Authorization",access))
   .andExpect(status().isOk()).andExpect(jsonPath("$.completed").value(true));
  http.perform(get("/api/goals/categories/english/today").header("Authorization",access))
   .andExpect(jsonPath("$.totalCount").value(2)).andExpect(jsonPath("$.completedCount").value(1))
   .andExpect(jsonPath("$.completed").value(false));

  http.perform(delete("/api/goals/"+goalId).header("Authorization",access)).andExpect(status().isOk());
  createPlans(plan("Listening","2026-10-27","2026-10-29",12));

  http.perform(get("/api/goals").header("Authorization",access)).andExpect(jsonPath("$.length()").value(2));
  http.perform(get("/api/schedules/today").header("Authorization",access))
   .andExpect(jsonPath("$.schedules.length()").value(2));
  http.perform(get("/api/goals/categories/english/today").header("Authorization",access))
   .andExpect(jsonPath("$.totalCount").value(2)).andExpect(jsonPath("$.completedCount").value(0));
  Assertions.assertTrue(ids.contains(goalId));
  Assertions.assertEquals(0,records.count());
 }

 @Test void categoryPlanDeleteRemovesEveryGoalWithTheSamePeriodButNotOthers() throws Exception {
  var ids=createPlans(plan("Read","2026-10-27","2026-10-29",10),
   plan("Review","2026-10-27","2026-10-29",20),plan("Other period","2026-10-27","2026-10-30",30));
  // 카테고리 단위 삭제는 같은 카테고리·같은 기간의 목표를 한꺼번에 지운다. 개별 삭제는 DELETE /api/goals/{id}.
  http.perform(delete("/api/goals/"+ids.get(0)+"/category-plan").header("Authorization",access))
   .andExpect(status().isNoContent());
  http.perform(get("/api/goals").header("Authorization",access))
   .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].title").value("Other period"));
  http.perform(get("/api/schedules/today").header("Authorization",access))
   .andExpect(jsonPath("$.schedules.length()").value(1));
 }
}
