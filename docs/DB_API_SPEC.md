# FocusGrow DB & API Specification

> 집중 성장 스터디 플래너(FocusGrow)의 DB 설계 및 REST API 명세서
> 버전: v0.3 (2026-11-30) · 작성: 한예원 (Backend1) · 기준: 최종 제안서 v1.2.0 + 가입 방식 변경(아이디 로그인)
>
> v0.3 변경: 이메일 → **아이디** 로그인, 닉네임은 가입이 아닌 **집중력 Test에서 입력(캐릭터 닉네임)**, `USER`에 `login_id`·`grade` 등 추가, 진단 API 요청 형식 확정

## 이 문서의 읽는 법

각 API와 테이블에는 상태 표시가 붙어 있다.

| 표시 | 의미 |
|---|---|
| ✅ 구현 | 현재 서버에 실제로 동작하는 코드가 있다 |
| 🟡 임시 응답 | 컨트롤러만 있고 고정된 예시 값을 돌려준다. DB와 연결되어 있지 않다 |
| 🔧 코드 작성 | 코드를 작성했고 서버 실행 확인 전이다 |
| 🆕 신규(제안) | 제안서 v1.2.0 반영을 위해 새로 필요한 항목이다. 팀 확정 전이며 구현 전이다 |

**변경 원칙**: 프론트엔드가 기존 응답 형식으로 개발 중이므로 기존 필드는 삭제하거나 이름을 바꾸지 않는다. 필드는 추가만 한다.

---

## 1. 화면 및 기능 흐름

```text
[첫 화면]
 ├─ 회원가입
 └─ 로그인
       │
       ▼
[최초 1회] 집중력 Test: 캐릭터 닉네임 입력 + 설문 5문항 → 계급 결정 (아기 / 어린이 / 성인)
       │
       ▼
[메인 화면]
 ├─ 목표 설정      (계급별 하루 할당량 제한)
 ├─ 오늘의 할 일   (타이머 · 완료 체크)
 ├─ 기록 조회
 ├─ 쪽지바         (계급별 열람 제한)
 ├─ 캐릭터         (EXP → 주변 요소 해금)
 └─ MY
```

```text
회원가입/로그인
      ↓
집중력 진단 → 계급(grade) 저장
      ↓
목표(GOAL) 생성 ← 계급별 개수 검증
      ↓
일일 일정(SCHEDULE) 생성
      ↓
일정 완료 → 기록(RECORD) 저장
      ↓
캐릭터 경험치 반영 → 조건 달성 시 레이어 해금
```

---

## 2. 계급(Grade) 규칙

### 2.1 진단 점수 → 계급

5문항, 문항당 1~5점. 합계(5~25점)로 계급을 정한다.

| 합계 | 계급 | 코드 |
|---|---|---|
| 5 ~ 6 | 아기 | `BABY` |
| 7 ~ 14 | 어린이 | `CHILD` |
| 15 ~ 25 | 성인 | `ADULT` |

> 경계값 테스트 대상: 5, 6, 7, 14, 15, 25. 화면에는 "성인"으로 표기한다. "어른" 표기 여부는 팀 확인 필요.

### 2.2 계급별 하루 할당량 (서버에서 강제)

| 계급 | 목표 구조 | 제한 |
|---|---|---|
| `BABY` | 할 일 1개만 등록 | 진행 중인 할 일 합계 1개 |
| `CHILD` | 과목 여러 개, 과목당 할 일 1개 | 과목 수 제한 없음, 과목당 할 일 1개 |
| `ADULT` | 카테고리 안에 할 일 여러 개 | 카테고리·할 일 수 제한 없음 |

예시

```text
아기   : 한국사 - 기출 1회 풀기
어린이 : 한국사 - 기출 1회 풀기 / 영어 - 영단어 50개 암기
성인   : 한국사 > 기출 1회 풀기, 한능검 강의 3강 듣기
         토익   > 영단어 100개 암기, 영상 강의 1회 수강
```

성인 계급은 카테고리 체크박스가 할 일 100% 완료 시에만 활성화된다. 이 값은 서버가 계산해 응답에 포함한다(`categoryCompleted`).

### 2.3 쪽지바 열람·작성 권한

| 요청자 계급 | 쪽지 열람 | 쪽지 작성 |
|---|---|---|
| `BABY` | 불가 (서버에서 403) | 불가 (403) |
| `CHILD` | 같은 `CHILD` 작성자의 쪽지만 | 가능 |
| `ADULT` | 전체 | 가능 |

쪽지를 쓸 때 작성자의 계급을 함께 저장하고, 조회 시 `WHERE author_grade = 'CHILD'` 같은 조건으로 서버에서 걸러낸다. 화면 블러 처리는 보조 수단이며 서버 차단이 기준이다.

---

# 3. ERD

## 3.1 테이블 관계

```text
USER 1 ──── N GOAL 1 ──── N TASK 1 ──── N SCHEDULE 1 ──── 1 RECORD
 │                                                  
 ├── 1 ──── 1 CHARACTER
 ├── 1 ──── N MESSAGE
 └── 1 ──── N REVIEW
```

- ✅ 현재 구현된 테이블: `USER`, `GOAL`
- 🟡 정의만 있고 서버 코드가 없는 테이블: `SCHEDULE`, `RECORD`, `CHARACTER`
- 🆕 신규: `TASK`, `MESSAGE`, `REVIEW`, USER·CHARACTER의 추가 컬럼

### 관계 설명

- USER 1 : N GOAL — 한 사용자는 여러 목표(과목/카테고리)를 가질 수 있다. 개수는 계급이 제한한다.
- 🆕 GOAL 1 : N TASK — 하나의 목표(카테고리) 아래 할 일이 여러 개 들어간다. 개수는 계급이 제한한다.
- SCHEDULE 1 : 1 RECORD — 완료된 일정에 대해 기록을 만든다.
- USER 1 : 1 CHARACTER — 한 사용자에게 캐릭터 하나가 연결된다.
- 🆕 USER 1 : N MESSAGE, USER 1 : N REVIEW

---

# 4. DB 설계

## 4.1 USER ✅ (🆕 컬럼 추가)

| 컬럼 | 타입 | 제약조건 | 설명 | 상태 |
|---|---|---|---|---|
| user_id | BIGINT | PK, AUTO_INCREMENT | 사용자 ID | ✅ |
| login_id | VARCHAR(20) | UNIQUE, NOT NULL | 로그인 아이디. 영문+숫자 4~20자(영문·숫자 각 1개 이상), 중복 불가 | 🔧 |
| password | VARCHAR(255) | NOT NULL | BCrypt 해시. 8자 이상 | ✅ |
| nickname | VARCHAR(50) | NULL | **캐릭터 닉네임**. 가입 때는 비어 있고 집중력 Test에서 입력. 쪽지바 표시 이름으로도 사용 | 🔧 |
| email | VARCHAR(255) | UNIQUE, NULL | 추후 비밀번호 찾기·이메일 인증용. 현재 입력받지 않음 | 🔧 |
| created_at | DATETIME | NOT NULL | 가입일 | ✅ |
| grade | VARCHAR(10) | NULL | `BABY` / `CHILD` / `ADULT`. 진단 전에는 NULL | 🔧 |
| diagnosis_score | INT | NULL | 진단 합계 점수(5~25) | 🔧 |
| diagnosed_at | DATETIME | NULL | 진단 완료 시각 | 🔧 |

> 🔧 = 코드를 작성했고 서버 실행 확인 전. 기존 DB는 컬럼 제약이 달라(`email` 필수 → `login_id` 필수, `nickname` 필수 → 빈 값 허용) 그대로 쓸 수 없으므로 개발 DB를 한 번 비우고 다시 만든다.

## 4.2 GOAL ✅ (🆕 컬럼 추가)

목표 = 과목(어린이) 또는 카테고리(성인)의 단위다.

| 컬럼 | 타입 | 제약조건 | 설명 | 상태 |
|---|---|---|---|---|
| goal_id | BIGINT | PK, AUTO_INCREMENT | 목표 ID | ✅ |
| user_id | BIGINT | FK, NOT NULL | 소유 사용자 | ✅ |
| title | VARCHAR(255) | NOT NULL | 목표 이름 (예: 한국사) | ✅ |
| description | TEXT | NULL | 설명 | ✅ |
| start_date | DATE | NOT NULL | 시작일 | ✅ |
| end_date | DATE | NOT NULL | 종료일 | ✅ |
| total_amount | INT | NOT NULL | 전체 분량 | ✅ |
| unit | VARCHAR(30) | NOT NULL | 분량 단위 (page, count, minute 등) | ✅ |
| status | VARCHAR(30) | NOT NULL | IN_PROGRESS / COMPLETED / CANCELLED | ✅ |
| created_at | DATETIME | NOT NULL | 생성일 | ✅ |

> 기존 `total_amount`, `unit`은 유지한다. 할 일이 하나뿐인 목표(아기·어린이)는 기존 방식 그대로 쓸 수 있다. 🆕 `TASK`를 쓰는 방식과 어떻게 합칠지는 6장의 "팀 결정 필요 항목"에서 정한다.

## 4.3 🆕 TASK

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| task_id | BIGINT | PK, AUTO_INCREMENT | 할 일 ID |
| goal_id | BIGINT | FK, NOT NULL | 소속 목표(카테고리) |
| title | VARCHAR(255) | NOT NULL | 할 일 (예: 기출 1회 풀기) |
| total_amount | INT | NOT NULL | 전체 분량 |
| unit | VARCHAR(30) | NOT NULL | 분량 단위 |
| status | VARCHAR(30) | NOT NULL | IN_PROGRESS / COMPLETED / CANCELLED |
| created_at | DATETIME | NOT NULL | 생성일 |

## 4.4 SCHEDULE 🟡

| 컬럼 | 타입 | 제약조건 | 설명 | 상태 |
|---|---|---|---|---|
| schedule_id | BIGINT | PK, AUTO_INCREMENT | 일정 ID | 🟡 |
| goal_id | BIGINT | FK, NOT NULL | 연결된 목표 | 🟡 |
| task_id | BIGINT | FK, NULL | 연결된 할 일 | 🆕 |
| date | DATE | NOT NULL | 일정 날짜 | 🟡 |
| title | VARCHAR(255) | NOT NULL | 오늘 할 일 | 🟡 |
| amount | INT | NULL | 오늘 수행할 분량 | 🟡 |
| start_time | TIME | NULL | 시작 시간 | 🟡 |
| end_time | TIME | NULL | 종료 시간 | 🟡 |
| completed | BOOLEAN | NOT NULL, DEFAULT FALSE | 완료 여부 | 🟡 |
| completed_at | DATETIME | NULL | 완료 시간 | 🟡 |

## 4.5 RECORD 🟡

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| record_id | BIGINT | PK, AUTO_INCREMENT | 기록 ID |
| user_id | BIGINT | FK, NOT NULL | 사용자 ID |
| schedule_id | BIGINT | FK, NOT NULL | 완료한 일정 |
| completed_at | DATETIME | NOT NULL | 완료 시간 |
| study_time | INT | NULL | 실제 공부 시간(분) |

## 4.6 CHARACTER 🟡 (🆕 컬럼 추가)

| 컬럼 | 타입 | 제약조건 | 설명 | 상태 |
|---|---|---|---|---|
| character_id | BIGINT | PK, AUTO_INCREMENT | 캐릭터 ID | 🟡 |
| user_id | BIGINT | FK, UNIQUE, NOT NULL | 사용자 ID | 🟡 |
| level | INT | NOT NULL, DEFAULT 1 | 레벨 | 🟡 |
| experience | INT | NOT NULL, DEFAULT 0 | 경험치 | 🟡 |
| pot_variant | TINYINT | NULL, 1~3 | 화분 이미지 종류 | 🆕 |
| window_variant | TINYINT | NULL, 1~3 | 창밖 배경 이미지 종류 | 🆕 |
| lamp_variant | TINYINT | NULL, 1~3 | 조명 이미지 종류 | 🆕 |
| prop_variant | TINYINT | NULL, 1~3 | 주변 소품 이미지 종류 | 🆕 |
| art_variant | TINYINT | NULL, 1~3 | 5번째 요소(벽 장식, 예시) 이미지 종류 | 🆕 |
| unlocked_layers | TINYINT | NOT NULL, DEFAULT 0 | 해금된 레이어 수(0~5) | 🆕 |

캐릭터 성장 방식

- 메인 사람 캐릭터는 고정이고, 조건 달성 시 주변에 투명 PNG 레이어가 하나씩 추가된다.
- 레이어 종류는 5가지, 종류마다 이미지 3종이다. 서버가 종류별로 1~3 중 하나를 무작위로 골라 DB에 저장한다. 같은 사용자는 다시 접속해도 같은 모습이 유지된다.
- 최종 모습 조합은 3^5 = 243가지이고, 성장 도중 단계까지 세면 4^5 = 1,024가지이다.
- 이미지는 S3에 두고 응답에는 URL을 담는다.

## 4.7 🆕 MESSAGE (쪽지)

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| message_id | BIGINT | PK, AUTO_INCREMENT | 쪽지 ID |
| user_id | BIGINT | FK, NOT NULL | 작성자 |
| author_grade | VARCHAR(10) | NOT NULL | 작성 시점의 작성자 계급 |
| content | VARCHAR(200) | NOT NULL | 내용(200자 이내) |
| created_at | DATETIME | NOT NULL | 작성 시각 |

## 4.8 🆕 REVIEW (후기 게시판, Should)

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| review_id | BIGINT | PK, AUTO_INCREMENT | 후기 ID |
| user_id | BIGINT | FK, NOT NULL | 작성자 |
| content | VARCHAR(500) | NOT NULL | 내용 |
| created_at | DATETIME | NOT NULL | 작성 시각 |

---

# 5. REST API 공통 규칙

## Base URL

```text
개발: http://localhost:8081
Swagger UI: http://localhost:8081/swagger-ui/index.html
```

운영은 AWS EC2 배포 후 실제 주소로 바꾼다. 서버 포트는 8081이다.

## 인증

### 현재 (임시)

JWT는 아직 구현되지 않았다. 임시로 아래 방식을 쓴다.

```http
X-User-Id: 1
```

- 헤더가 없으면 사용자 1로 처리한다.
- 로그인 응답의 `accessToken`은 임시 값(`TEMP_ACCESS_TOKEN`)이다.

### 목표 (JWT)

```http
Authorization: Bearer {accessToken}
```

JWT 적용 후에는 `X-User-Id`를 제거한다. 전환 시점은 프론트와 합의해 공지한다.

### 인증 필요 여부

| API | 인증 |
|---|---|
| 회원가입 | X |
| 로그인 | X |
| 그 외 모든 API | O |

## 공통 오류 응답

```json
{
  "status": 400,
  "message": "오류 설명"
}
```

> 위 형식은 예시다. 실제 필드는 코드의 `ErrorResponse`(`common` 패키지)를 기준으로 하며, 확인 후 이 문서를 맞춘다.

| 상태 코드 | 의미 |
|---|---|
| 400 | 요청 값 오류(필수값 누락, 기간 오류 등) |
| 401 | 인증 실패 |
| 403 | 권한 없음 (계급 제한, 타인 리소스) |
| 404 | 대상 없음 |
| 409 | 중복(이메일 등) |
| 422 | 🆕 계급별 할당량 초과 |

---

# 6. API 명세

## 6.1 인증

### POST `/api/auth/signup` 🔧

아이디와 비밀번호만 받는다. 닉네임은 집중력 Test에서 받는다.

```json
// Request
{ "loginId": "yewon01", "password": "12345678" }
```

```json
// Response 201 Created  (비밀번호는 응답에 포함하지 않는다)
{ "userId": 1, "loginId": "yewon01" }
```

검증

| 항목 | 규칙 | 위반 시 |
|---|---|---|
| loginId | 영문+숫자 4~20자, 영문·숫자 각 1개 이상 | 400 |
| loginId | 중복 불가(대소문자 구분 없이 같은 아이디로 취급) | 400 "이미 사용 중인 아이디입니다." |
| password | 8자 이상 | 400 |

### POST `/api/auth/login` 🔧

```json
// Request
{ "loginId": "yewon01", "password": "12345678" }
```

```json
// Response 200 OK
{
  "accessToken": "TEMP_ACCESS_TOKEN",
  "user": {
    "userId": 1,
    "loginId": "yewon01",
    "nickname": null,
    "grade": null
  }
}
```

- 집중력 Test 전에는 `nickname`과 `grade`가 `null`이다. 프론트는 `grade`가 `null`이면 집중력 Test 화면으로 보낸다.
- 아이디 또는 비밀번호가 틀리면 `401` "아이디 또는 비밀번호가 올바르지 않습니다." (어느 쪽이 틀렸는지 알려 주지 않는다)
- `accessToken`은 JWT 적용 시 실제 토큰으로 바뀐다.

## 6.2 MY

### GET `/api/users/me` 🔧

```json
// Response 200 OK
{
  "userId": 1,
  "loginId": "yewon01",
  "nickname": "콩이",
  "grade": "CHILD",
  "diagnosisScore": 10,
  "createdAt": "2026-09-23T10:00:00"
}
```

> 기존 `email` 필드는 없어지고 `loginId`로 바뀌었다. `grade`, `diagnosisScore`가 추가되었다. 집중력 Test 전에는 `nickname`, `grade`, `diagnosisScore`가 `null`이다.

## 6.3 집중력 Test

### POST `/api/users/me/diagnosis` 🔧

캐릭터 닉네임과 5문항 점수를 받아, 서버가 합산하고 계급을 정해 저장한다. 계급 계산은 서버에서만 한다.

```http
X-User-Id: 1      (필수. 임시 인증. JWT 적용 후에는 Authorization 헤더로 대체)
```

```json
// Request
{ "nickname": "콩이", "answers": [3, 4, 2, 5, 3] }
```

| 항목 | 규칙 | 위반 시 |
|---|---|---|
| nickname | 공백 제외 1~20자 | 400 |
| answers | 정수 5개, 각 1~5 | 400 |
| X-User-Id 헤더 | 없으면 거절 | 401 "로그인이 필요합니다." |

```json
// Response 200 OK
{
  "userId": 1,
  "nickname": "콩이",
  "score": 17,
  "grade": "ADULT"
}
```

- 설문 5문항: 제안서 7-1장의 문항을 사용한다. ① 매우 그렇다 1점 ~ ⑤ 매우 아니다 5점.
- 현재는 다시 제출하면 결과를 덮어쓴다. 재진단 허용 여부는 팀 결정 필요(8장).

## 6.4 목표 설정

### POST `/api/goals` ✅ (🆕 계급 검증)

```json
// Request
{
  "title": "한국사",
  "description": "한능검 대비",
  "startDate": "2026-12-03",
  "endDate": "2026-12-31",
  "totalAmount": 20,
  "unit": "회"
}
```

```json
// Response 201 Created
{
  "goalId": 1,
  "title": "한국사",
  "startDate": "2026-12-03",
  "endDate": "2026-12-31",
  "totalAmount": 20,
  "unit": "회",
  "dailyAmount": 1,
  "status": "IN_PROGRESS"
}
```

- `dailyAmount` = 올림(전체 분량 ÷ 시작일~종료일 일수). 시작일과 종료일을 모두 포함해서 센다.
- 🆕 계급별 개수 검증을 추가한다. 초과하면 `422`.

```json
// 422 예시 (BABY가 두 번째 할 일을 등록)
{ "status": 422, "message": "아기 계급은 할 일을 1개만 등록할 수 있습니다." }
```

### GET `/api/goals` ✅

```json
[
  {
    "goalId": 1,
    "title": "한국사",
    "startDate": "2026-12-03",
    "endDate": "2026-12-31",
    "progress": 35,
    "status": "IN_PROGRESS"
  }
]
```

### GET `/api/goals/{goalId}` ✅

```json
{
  "goalId": 1,
  "title": "한국사",
  "description": "한능검 대비",
  "startDate": "2026-12-03",
  "endDate": "2026-12-31",
  "totalAmount": 20,
  "completedAmount": 7,
  "progress": 35,
  "dailyAmount": 1,
  "status": "IN_PROGRESS"
}
```

### PATCH `/api/goals/{goalId}` ✅

```json
// Request (보낸 필드만 수정)
{ "title": "한국사 심화", "endDate": "2026-12-31" }
```

### DELETE `/api/goals/{goalId}` ✅

```json
{ "message": "목표가 삭제되었습니다." }
```

> 타인의 `goalId` 접근 차단은 구현했으나 테스트는 아직 하지 않았다. 검증 기간(12/10~11)에 확인한다.

## 6.5 🆕 할 일(TASK) — 성인 카테고리 구조

성인은 카테고리(GOAL) 안에 할 일(TASK) 여러 개를 넣는다. 기존 `/api/goals`를 바꾸지 않고 하위 리소스를 추가한다.

### POST `/api/goals/{goalId}/tasks` 🆕

```json
// Request
{ "title": "한능검 강의 3강 듣기", "totalAmount": 3, "unit": "강" }
```

```json
// Response 201 Created
{
  "taskId": 5,
  "goalId": 1,
  "title": "한능검 강의 3강 듣기",
  "totalAmount": 3,
  "unit": "강",
  "status": "IN_PROGRESS"
}
```

### GET `/api/goals/{goalId}/tasks` 🆕

```json
[
  { "taskId": 4, "title": "기출 1회 풀기", "completed": true },
  { "taskId": 5, "title": "한능검 강의 3강 듣기", "completed": false }
]
```

### DELETE `/api/goals/{goalId}/tasks/{taskId}` 🆕

검증 규칙 요약

| 계급 | 규칙 | 위반 시 |
|---|---|---|
| BABY | 사용자 전체에서 진행 중인 할 일 1개 | 422 |
| CHILD | 목표(과목)당 할 일 1개 | 422 |
| ADULT | 제한 없음 | - |

## 6.6 일정

### GET `/api/schedules/today` 🟡

```json
{
  "date": "2026-12-03",
  "schedules": [
    {
      "scheduleId": 1,
      "goalId": 1,
      "title": "기출 1회 풀기",
      "amount": 1,
      "startTime": "19:00",
      "endTime": "19:30",
      "completed": false
    }
  ]
}
```

🆕 추가 필드(성인 카테고리 체크박스용)

```json
{
  "date": "2026-12-03",
  "schedules": [ ... ],
  "categories": [
    {
      "goalId": 1,
      "title": "한국사",
      "taskCount": 2,
      "completedCount": 1,
      "categoryCompleted": false
    }
  ]
}
```

`categoryCompleted`는 해당 카테고리의 오늘 할 일이 모두 완료됐을 때만 `true`다.

### PATCH `/api/schedules/{scheduleId}/complete` 🟡

```json
// Response 200 OK
{ "scheduleId": 1, "completed": true, "completedAt": "2026-12-03T19:32:00" }
```

🆕 요청 본문(선택): 타이머로 잰 공부 시간을 받는다. 본문이 없으면 지금처럼 동작한다.

```json
{ "studyTime": 32 }
```

완료 처리 시 연동

```text
SCHEDULE.completed = true
  ↓
RECORD 생성 (study_time 포함)
  ↓
CHARACTER 경험치 증가
  ↓
해금 조건 달성 여부 확인 → 레이어 추가
```

## 6.7 기록

### GET `/api/records` 🟡

```json
{
  "totalGoals": 3,
  "completedGoals": 1,
  "totalStudyTime": 1250,
  "completionRate": 82,
  "records": [
    { "date": "2026-12-03", "completedCount": 4, "totalCount": 5, "studyTime": 80 }
  ]
}
```

### GET `/api/records/monthly?year=2026&month=12` 🟡

```json
{
  "year": 2026,
  "month": 12,
  "records": [
    { "date": "2026-12-03", "completionRate": 80 },
    { "date": "2026-12-04", "completionRate": 100 }
  ]
}
```

## 6.8 캐릭터

### GET `/api/character` 🟡

```json
{
  "characterId": 1,
  "level": 3,
  "experience": 240,
  "nextLevelExperience": 300
}
```

🆕 추가 필드

```json
{
  "characterId": 1,
  "level": 3,
  "experience": 240,
  "nextLevelExperience": 300,
  "unlockedLayers": 3,
  "layers": [
    { "type": "POT",    "variant": 2, "imageUrl": "https://{S3}/layers/pot_B.png" },
    { "type": "WINDOW", "variant": 1, "imageUrl": "https://{S3}/layers/win_A.png" },
    { "type": "LAMP",   "variant": 3, "imageUrl": "https://{S3}/layers/lamp_C.png" }
  ]
}
```

- `layers`에는 해금된 레이어만 담는다. 해금 순서는 `POT → WINDOW → LAMP → PROP → ART`로 둔다(팀 확정 필요).
- 같은 사용자는 항상 같은 이미지 조합을 받는다. 처음 해금될 때 서버가 무작위로 고르고 저장한다.

### GET `/api/character/history` 🟡

```json
{
  "history": [
    { "date": "2026-12-03", "experience": 10, "reason": "일정 완료" }
  ]
}
```

## 6.9 🆕 쪽지바

### GET `/api/messages?page=0&size=20` 🆕

요청자의 계급으로 서버가 걸러서 돌려준다.

| 요청자 | 결과 |
|---|---|
| BABY | `403` |
| CHILD | 작성자 계급이 CHILD인 쪽지만 |
| ADULT | 전체 |

```json
// Response 200 OK
{
  "messages": [
    {
      "messageId": 12,
      "nickname": "홍길동",
      "authorGrade": "CHILD",
      "content": "오늘도 화이팅!",
      "createdAt": "2026-12-03T20:00:00"
    }
  ],
  "page": 0,
  "size": 20,
  "hasNext": false
}
```

### POST `/api/messages` 🆕

```json
// Request
{ "content": "오늘도 화이팅!" }
```

```json
// Response 201 Created
{ "messageId": 13, "authorGrade": "CHILD", "createdAt": "2026-12-03T20:05:00" }
```

- 내용 1~200자. 아니면 400.
- BABY는 `403`.
- 도배 방지: 같은 사용자의 연속 작성 간격 제한(값은 팀 결정).

## 6.10 🆕 후기 게시판 (Should)

### GET `/api/reviews?page=0&size=20` 🆕
### POST `/api/reviews` 🆕

```json
// POST Request
{ "content": "집중이 잘 돼요." }
```

---

# 7. API 전체 목록

| 기능 | Method | Endpoint | 상태 | 인증 |
|---|---|---|---|---|
| 회원가입 | POST | `/api/auth/signup` | 🔧 | X |
| 로그인 | POST | `/api/auth/login` | 🔧 | X |
| 내 정보 조회 | GET | `/api/users/me` | 🔧 | O |
| 집중력 Test | POST | `/api/users/me/diagnosis` | 🔧 | O |
| 목표 생성 | POST | `/api/goals` | ✅ (계급 검증 🆕) | O |
| 목표 목록 조회 | GET | `/api/goals` | ✅ | O |
| 목표 상세 조회 | GET | `/api/goals/{goalId}` | ✅ | O |
| 목표 수정 | PATCH | `/api/goals/{goalId}` | ✅ | O |
| 목표 삭제 | DELETE | `/api/goals/{goalId}` | ✅ | O |
| 할 일 등록 | POST | `/api/goals/{goalId}/tasks` | 🆕 | O |
| 할 일 조회 | GET | `/api/goals/{goalId}/tasks` | 🆕 | O |
| 할 일 삭제 | DELETE | `/api/goals/{goalId}/tasks/{taskId}` | 🆕 | O |
| 오늘 일정 조회 | GET | `/api/schedules/today` | 🟡 | O |
| 일정 완료 | PATCH | `/api/schedules/{scheduleId}/complete` | 🟡 | O |
| 기록 조회 | GET | `/api/records` | 🟡 | O |
| 월별 기록 조회 | GET | `/api/records/monthly` | 🟡 | O |
| 캐릭터 조회 | GET | `/api/character` | 🟡 (layers 🆕) | O |
| 캐릭터 성장 기록 | GET | `/api/character/history` | 🟡 | O |
| 쪽지 조회 | GET | `/api/messages` | 🆕 | O |
| 쪽지 작성 | POST | `/api/messages` | 🆕 | O |
| 후기 조회 | GET | `/api/reviews` | 🆕 (Should) | O |
| 후기 작성 | POST | `/api/reviews` | 🆕 (Should) | O |

현황: ✅ 5개(목표 CRUD), 🔧 4개(회원가입·로그인·내 정보·집중력 Test), 🟡 6개, 🆕 7개(할 일 3, 쪽지 2, 후기 2).

---

# 8. 팀 결정 필요 항목

| # | 항목 | 현재 가정 | 영향 |
|---|---|---|---|
| 1 | 로그인 ID | **확정: 아이디**(영문+숫자 4~20자). 이메일은 추후 인증용으로 컬럼만 보유 | 제안서 7-1장·MoSCoW 표 문구 수정 필요 |
| 2 | 일수 계산 | 시작일·종료일 포함(예: 60일 목표 = 61일로 셈) | `dailyAmount` |
| 3 | GOAL과 TASK 합치는 방식 | 기존 GOAL 유지 + TASK 추가 | 목표 생성 API |
| 4 | 일정 완료 시 공부 시간 | 선택 본문 `studyTime` | 기록·EXP |
| 5 | EXP 규칙과 레이어 해금 조건 | 미정 | 캐릭터 API |
| 6 | 레이어 5번째 종류 | 벽 장식(예시) | 캐릭터 컬럼명 |
| 7 | 재진단 허용 | 미정 | 진단 API |
| 8 | 미달성 일정 이월 방식 | 미정(Should) | 일정 API |
| 9 | 쪽지 도배 방지 간격 | 미정 | 쪽지 API |
| 10 | 클라이언트 | 웹/앱 확정 필요 | CORS 허용 주소 |

---

# 9. 개발 시 확인할 사항

- 비밀번호는 평문으로 저장하지 않는다(BCrypt).
- 사용자별 데이터는 반드시 로그인한 사용자의 `user_id` 기준으로 조회한다.
- `goalId`, `scheduleId`, `taskId` 등 다른 사용자의 리소스에 접근하지 못하도록 서버에서 확인한다.
- 계급 판정과 계급별 제한은 서버에서만 한다. 화면 처리는 보조 수단이다.
- 계정 비밀값(DB 비밀번호 등)은 `local-secret.properties`에 두고 저장소에 올리지 않는다.
- API 형식이 바뀌면 팀에 알리고 이 문서와 Swagger를 함께 수정한다.
- 일정 자동 분배 알고리즘의 상세 규칙은 API 담당자(한예원)와 알고리즘 담당자(이현지)가 협의해 별도 문서로 남긴다.

---

# 10. 구현 일정

| 기간 | 작업 |
|---|---|
| 11/26 ~ 12/2 | 명세서 확정, README·CORS 반영, 팀 결정 항목 정리 |
| 12/3 ~ 12/9 | 진단·계급 → JWT → 목표/할 일 계급 검증 → 쪽지 → 일정·기록·EXP → 캐릭터 → (Should) 후기 |
| 12/10 ~ 12/11 | 경계값 JUnit, 쪽지 권한 6조합, 401·타인 접근 차단, 응답 시간 측정, Swagger 갱신 |
| 12/14 | 최종 리허설 |
