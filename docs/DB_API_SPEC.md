# FocusGrow DB & API Specification

## 최초 설문과 등급별 기능 연동

이 절은 아래 초기 명세 중 회원가입·로그인 및 목표 저장·재계산에 대한 최신 규격이다. 요청과 응답은 JSON을 사용한다.

### 회원가입과 로그인

| API | 요청 필드 | 성공 응답 |
| --- | --- | --- |
| `POST /api/auth/signup` | `loginId`, `password` | `201`. `userId`, `loginId`, `accessToken`, `diagnosisRequired`, `diagnosisToken`을 반환한다. 아이디는 영문·숫자 4~20자(영문과 숫자 각 1자 이상, 중복 불가), 비밀번호는 8~30자(특수문자 선택). 닉네임은 가입에서 받지 않고 집중력 Test에서 캐릭터 닉네임으로 받는다. |
| `POST /api/auth/login` | `loginId`, `password` | `200`. `accessToken`, `user.userId`, `user.loginId`, `user.grade`, `user.characterNickname`, `diagnosisRequired`, `diagnosisToken`을 반환한다. |

설문 미완료 계정의 로그인 응답 예시

```json
{
  "accessToken": "<로그인 토큰>",
  "user": {
    "userId": 42,
    "nickname": "현지",
    "grade": null,
    "characterNickname": null
  },
  "diagnosisRequired": true,
  "diagnosisToken": "<설문 제출 토큰>"
}
```

- `diagnosisRequired: true`이면 설문 화면으로 이동한다. 최초 설문을 제출하기 전에 앱을 닫으면 다음 로그인에서 새 설문 토큰을 받아 설문을 다시 열 수 있다. 작성 중인 답안은 서버에 저장하지 않는다.
- `diagnosisRequired: false`이면 일반 화면으로 이동한다. `diagnosisToken`은 `null`이며, 저장된 등급과 캐릭터 닉네임은 `user`에 포함된다. 도입 전에 가입한 계정도 저장된 등급이 없으면 미완료로 처리한다.
- 로그인할 때마다 새 `accessToken`이 발급된다. 설문이 미완료 상태라면 새 `diagnosisToken`도 발급된다. 이전에 발급된 같은 종류의 토큰은 무효가 된다. 새 토큰을 받으면 앱에 저장된 기존 토큰을 교체한다.
- 사용자 닉네임 `nickname`과 캐릭터 닉네임 `characterNickname`은 서로 다른 값이다.

### 최초 설문 제출

`POST /api/users/me/diagnosis`

```http
Authorization: Bearer <diagnosisToken>
Content-Type: application/json
```

```json
{
  "answers": [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
  "characterNickname": "새싹"
}
```

| 필드 | 규칙 |
| --- | --- |
| `answers` | v1.4 제안서 14~15장의 `Q1`~`Q20` 순서로 정확히 20개를 보낸다. 각 값은 1~5 사이의 정수다. 매우 그렇다는 1, 전혀 아니다는 5다. |
| `characterNickname` | 화면 마지막 입력란의 값이다. 앞뒤 공백 제거 후 1~50자여야 하며 채점에서 제외한다. |

성공 응답은 `200 OK`다.

```json
{
  "score": 60,
  "grade": "CHILD",
  "characterNickname": "새싹"
}
```

| 합계 | `grade` | 발표 화면 문구 |
| --- | --- | --- |
| 20~46 | `BABY` | 아기입니다! |
| 47~73 | `CHILD` | 어린이입니다! |
| 74~100 | `ADULT` | 성인입니다! |

서버는 점수·등급·캐릭터 닉네임을 함께 저장한다. DB에 등급이 저장됐는지로 최초 설문 완료를 판단한다. 성공 응답을 받으면 발표 화면에 `grade`를 넘기고 설문 토큰을 폐기한다. 응답을 받기 전에 연결이 끊겼다면 다시 로그인해 완료 여부와 저장된 결과를 확인한다.

- `400 BAD_REQUEST`는 문항 수, 점수 범위 또는 닉네임 오류다. 발급받은 설문 토큰으로 수정 후 다시 제출할 수 있다.
- `401 UNAUTHORIZED`는 토큰 누락, 로그인 토큰을 잘못 사용한 경우, 재로그인으로 교체된 토큰 또는 이미 사용된 설문 토큰이다. 같은 계정의 동시 제출도 먼저 성공한 한 건만 저장한다.
- 공통 오류 응답은 `{ "status": 400, "error": "BAD_REQUEST", "message": "..." }` 형태다.

### 등급별 목표·일정 API

아래 API에는 가입·로그인에서 받은 `Authorization: Bearer <accessToken>`을 보낸다. 서버가 토큰에서 계정을 찾고 저장된 등급을 확인한다. 목표 및 일정 요청에 등급이나 사용자 ID를 따로 보낼 필요가 없다.

| API | 서버 규칙 |
| --- | --- |
| `POST /api/goals` | 기존 목표 필드를 유지한다. `subjectId`, `categoryId`를 추가할 수 있다. 설문 완료 및 등급별 제한을 확인한 후 일정과 목표를 저장한다. |
| `PATCH /api/goals/{goalId}` | 일정 재생성이 필요한 변경에도 동일한 제한을 적용한다. `subjectId`, `categoryId`를 생략하면 기존 값이 유지된다. 완료 기록이 있는 목표의 과목 변경은 `409`다. |
| `DELETE /api/goals/{goalId}` | 로그인한 계정의 목표만 삭제할 수 있다. |
| `POST /api/schedules/replan/{goalId}` | 완료 기록을 유지하며 남은 분량을 다시 배정하고, 저장 전에 일별 한도를 확인한다. |
| `GET /api/goals/categories/{categoryId}/today` | 성인만 본인의 카테고리를 조회할 수 있다. 오늘 할 일을 전부 끝냈으면 `completed: true`다. 오늘 카테고리 일정이 없으면 `404`다. |

`subjectId`와 `categoryId`는 1~64자의 영문·숫자·하이픈·밑줄로 이루어진 식별자다. 입력 앞뒤 공백을 제거하고 소문자로 저장한다. 같은 과목에는 프론트에서 항상 같은 식별자(예: `english`)를 보낸다.

| 등급 | 서버 제한 |
| --- | --- |
| `BABY` | 하루 일정 최대 1건. |
| `CHILD` | 하루 일정 최대 3건, 같은 과목은 하루 최대 1건. 일정 배정에는 `subjectId`가 필요하다. |
| `ADULT` | 등급에 따른 일일 건수 제한 없이 목표별로 분량을 나눈다. 목표의 `categoryId`를 설정하고 오늘 카테고리의 완료 상태를 볼 수 있다. |

일정 건수는 기간 내 날짜별로 판단하며 완료한 일정도 포함한다. 이미 취소된 목표의 미완료 일정은 제외한다. 한도를 넘으면 `409 CONFLICT`가 반환되고 이번 목표·일정 변경은 저장되지 않는다. 토큰이 없거나 유효하지 않으면 `401 UNAUTHORIZED`다. 최초 설문 미완료 상태의 목표 등록·수정·재계산 또는 허용되지 않은 등급의 카테고리 요청은 `403 FORBIDDEN`이다. 소유한 목표가 없으면 `404 NOT_FOUND`다.

성인 카테고리 응답 예시

```json
{
  "categoryId": "exam",
  "totalCount": 2,
  "completedCount": 1,
  "completed": false
}
```

기존 `GET /api/goals`, `GET /api/goals/{goalId}`, `GET /api/schedules/today` 응답에도 `subjectId`와 `categoryId`가 포함된다. 기존 조회와 타이머 완료 등 이 표 밖의 API에는 현재 개발용 `X-User-Id` 규격이 남아 있다. 쪽지바는 별도 API 작업이며 그 기능을 추가할 때 서버 쪽 계급별 열람·작성 규칙이 필요하다.

### 기존 MySQL 적용

기존 DB에 `database/user_diagnosis_addition.sql`을 아직 적용하지 않았다면 먼저 적용하고, 그다음 `database/grade_access_addition.sql`을 한 번 실행한다. 빈 DB는 현재 스키마 파일에 두 변경이 모두 포함되어 있다.

> ADHD 스터디 플래너 앱의 초기 DB 설계 및 REST API 명세서  
> 대상 화면: 로그인/회원가입 → 목표 설정/기록 조회/MY

---

## 1. 화면 및 기능 흐름

```text
[첫 화면]
 ├─ 회원가입
 └─ 로그인
       │
       ▼
[메인 화면]
 ├─ 목표 설정
 ├─ 기록 조회
 └─ MY
```

목표를 등록하면 목표 기간과 분량을 기준으로 하루 단위의 일정(Schedule)을 생성한다.

```text
회원가입/로그인
      ↓
사용자(USER)
      ↓
목표(GOAL) 생성
      ↓
일일 일정(SCHEDULE) 생성
      ↓
일정 완료
      ↓
기록(RECORD) 저장
      ↓
캐릭터 경험치/레벨 반영
```

---

# 2. ERD

## 2.1 테이블 관계

```text
┌───────────────┐
│     USER      │
├───────────────┤
│ PK user_id    │
│ login_id      │
│ password      │
│ character_nickname │
│ created_at    │
└───────┬───────┘
        │ 1:N
        ▼
┌───────────────┐
│      GOAL     │
├───────────────┤
│ PK goal_id    │
│ FK user_id    │
│ title         │
│ description   │
│ start_date    │
│ end_date      │
│ total_amount  │
│ unit          │
│ status        │
│ created_at    │
└───────┬───────┘
        │ 1:N
        ▼
┌───────────────┐
│   SCHEDULE    │
├───────────────┤
│ PK schedule_id│
│ FK goal_id    │
│ date          │
│ title         │
│ amount        │
│ start_time    │
│ end_time      │
│ completed     │
│ completed_at  │
└───────┬───────┘
        │ 1:1
        ▼
┌───────────────┐
│    RECORD     │
├───────────────┤
│ PK record_id  │
│ FK user_id    │
│ FK schedule_id│
│ completed_at  │
│ study_time    │
└───────────────┘

┌───────────────┐
│   CHARACTER   │
├───────────────┤
│ PK character_id│
│ FK user_id    │
│ level         │
│ experience    │
└───────────────┘
```

### 관계 설명

- USER 1 : N GOAL
  - 한 명의 사용자는 여러 개의 목표를 가질 수 있다.
- GOAL 1 : N SCHEDULE
  - 하나의 목표는 여러 날짜의 일정으로 나뉜다.
- SCHEDULE 1 : 1 RECORD
  - 완료된 일정에 대해 기록을 생성한다.
- USER 1 : 1 CHARACTER
  - 한 명의 사용자에게 하나의 캐릭터가 연결된다.

---

# 3. DB 설계

## 3.1 USER

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| user_id | BIGINT | PK, AUTO_INCREMENT | 사용자 ID |
| login_id | VARCHAR(20) | UNIQUE, NOT NULL | 로그인 아이디 (영문+숫자 4~20자) |
| password | VARCHAR(255) | NOT NULL | 암호화된 비밀번호 |
| character_nickname | VARCHAR(50) | NULL | 캐릭터 닉네임 (집중력 Test에서 입력) |
| created_at | DATETIME | NOT NULL | 가입일 |

## 3.2 GOAL

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| goal_id | BIGINT | PK, AUTO_INCREMENT | 목표 ID |
| user_id | BIGINT | FK, NOT NULL | 목표를 생성한 사용자 |
| title | VARCHAR(255) | NOT NULL | 목표 이름 |
| description | TEXT | NULL | 목표 설명 |
| start_date | DATE | NOT NULL | 목표 시작일 |
| end_date | DATE | NOT NULL | 목표 종료일 |
| total_amount | INT | NOT NULL | 전체 분량 |
| unit | VARCHAR(30) | NOT NULL | 분량 단위 (page, count, minute 등) |
| status | VARCHAR(30) | NOT NULL | IN_PROGRESS / COMPLETED / CANCELLED |
| created_at | DATETIME | NOT NULL | 목표 생성일 |

## 3.3 SCHEDULE

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| schedule_id | BIGINT | PK, AUTO_INCREMENT | 일정 ID |
| goal_id | BIGINT | FK, NOT NULL | 연결된 목표 |
| date | DATE | NOT NULL | 일정 날짜 |
| title | VARCHAR(255) | NOT NULL | 오늘 할 일 |
| amount | INT | NULL | 오늘 수행할 분량 |
| start_time | TIME | NULL | 시작 시간 |
| end_time | TIME | NULL | 종료 시간 |
| completed | BOOLEAN | NOT NULL, DEFAULT FALSE | 완료 여부 |
| completed_at | DATETIME | NULL | 완료 시간 |

## 3.4 RECORD

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| record_id | BIGINT | PK, AUTO_INCREMENT | 기록 ID |
| user_id | BIGINT | FK, NOT NULL | 사용자 ID |
| schedule_id | BIGINT | FK, NOT NULL | 완료한 일정 |
| completed_at | DATETIME | NOT NULL | 완료 시간 |
| study_time | INT | NULL | 실제 공부 시간(분) |

## 3.5 CHARACTER

| 컬럼 | 타입 | 제약조건 | 설명 |
|---|---|---|---|
| character_id | BIGINT | PK, AUTO_INCREMENT | 캐릭터 ID |
| user_id | BIGINT | FK, UNIQUE, NOT NULL | 사용자 ID |
| level | INT | NOT NULL, DEFAULT 1 | 캐릭터 레벨 |
| experience | INT | NOT NULL, DEFAULT 0 | 경험치 |

---

# 4. REST API 공통 규칙

## Base URL

개발 환경 예시:

```text
http://localhost:8080
```

운영 환경에서는 AWS 배포 후 실제 도메인으로 변경한다.

## 인증

로그인 성공 시 JWT Access Token을 발급한다.

인증이 필요한 API는 아래 Header를 사용한다.

```http
Authorization: Bearer {accessToken}
```

### 인증 필요 여부

| API | 인증 |
|---|---|
| 회원가입 | X |
| 로그인 | X |
| 내 정보 조회 | O |
| 목표 관련 API | O |
| 일정 관련 API | O |
| 기록 관련 API | O |
| 캐릭터 관련 API | O |

---

# 5. API 명세

## 5.1 회원가입

### POST `/api/auth/signup`

회원가입을 처리한다.

### Request

```json
{
  "loginId": "focus123",
  "password": "12345678"
}
```

### Response `201 Created`

```json
{
  "userId": 1,
  "loginId": "focus123"
}
```

---

## 5.2 로그인

### POST `/api/auth/login`

로그인 후 JWT Access Token을 발급한다.

### Request

```json
{
  "loginId": "focus123",
  "password": "12345678"
}
```

### Response `200 OK`

```json
{
  "accessToken": "ACCESS_TOKEN",
  "user": {
    "userId": 1,
    "loginId": "focus123",
    "grade": "CHILD",
    "characterNickname": "새싹"
  },
  "diagnosisRequired": false,
  "diagnosisToken": null
}
```

---

# 6. MY

## 6.1 내 정보 조회

### GET `/api/users/me`

현재 로그인한 사용자의 정보를 조회한다.

### Response `200 OK`

```json
{
  "userId": 1,
  "loginId": "focus123",
  "characterNickname": "새싹",
  "grade": "CHILD",
  "createdAt": "2026-09-23T10:00:00"
}
```

---

# 7. 목표 설정

## 7.1 목표 생성

### POST `/api/goals`

사용자가 새로운 목표를 생성한다.

### Request

```json
{
  "title": "책 2권 읽기",
  "description": "두 달 동안 책 2권 완독",
  "startDate": "2026-10-01",
  "endDate": "2026-11-30",
  "totalAmount": 600,
  "unit": "page"
}
```

### Response `201 Created`

```json
{
  "goalId": 1,
  "title": "책 2권 읽기",
  "startDate": "2026-10-01",
  "endDate": "2026-11-30",
  "totalAmount": 600,
  "unit": "page",
  "dailyAmount": 10,
  "status": "IN_PROGRESS"
}
```

> `dailyAmount`는 목표 기간을 기준으로 계산하는 값이다.
> 실제 자동 일정 분배 알고리즘의 상세 규칙은 별도로 정의한다.

---

## 7.2 목표 목록 조회

### GET `/api/goals`

현재 로그인한 사용자의 목표 목록을 조회한다.

### Response `200 OK`

```json
[
  {
    "goalId": 1,
    "title": "책 2권 읽기",
    "startDate": "2026-10-01",
    "endDate": "2026-11-30",
    "progress": 35,
    "status": "IN_PROGRESS"
  }
]
```

---

## 7.3 목표 상세 조회

### GET `/api/goals/{goalId}`

### Response `200 OK`

```json
{
  "goalId": 1,
  "title": "책 2권 읽기",
  "description": "두 달 동안 책 2권 완독",
  "startDate": "2026-10-01",
  "endDate": "2026-11-30",
  "totalAmount": 600,
  "completedAmount": 210,
  "progress": 35,
  "dailyAmount": 10,
  "status": "IN_PROGRESS"
}
```

---

## 7.4 목표 수정

### PATCH `/api/goals/{goalId}`

### Request

```json
{
  "title": "책 3권 읽기",
  "endDate": "2026-12-15"
}
```

### Response `200 OK`

```json
{
  "goalId": 1,
  "title": "책 3권 읽기",
  "endDate": "2026-12-15",
  "status": "IN_PROGRESS"
}
```

---

## 7.5 목표 삭제

### DELETE `/api/goals/{goalId}`

### Response `200 OK`

```json
{
  "message": "목표가 삭제되었습니다."
}
```

---

# 8. 일정

## 8.1 오늘 일정 조회

### GET `/api/schedules/today`

현재 로그인한 사용자의 오늘 일정을 조회한다.

### Response `200 OK`

```json
{
  "date": "2026-10-01",
  "schedules": [
    {
      "scheduleId": 1,
      "goalId": 1,
      "title": "책 10페이지 읽기",
      "amount": 10,
      "startTime": "19:00",
      "endTime": "19:30",
      "completed": false
    }
  ]
}
```

---

## 8.2 일정 완료

### PATCH `/api/schedules/{scheduleId}/complete`

사용자가 오늘의 일정을 완료 처리한다.

### Request (선택)

```json
{
  "studyTime": 30
}
```

`studyTime`은 해당 일정에 대해 실제 측정한 누적 정수 분이다. 일시정지를 제외한 시간을 합산한 뒤 1분 미만을 내림하며, 허용 범위는 0~525600이다. 음수·소수·범위 초과는 400을 반환한다. 본문 또는 필드를 생략하면 측정하지 않은 시간으로 취급하여 `RECORD.study_time`을 NULL로 저장한다. 기존 NULL 기록은 수정하지 않는다.

프론트엔드는 중지한 시간을 사용자·일정별로 임시 보관하고 사용자가 완료 체크를 눌렀을 때 전송한다. 타이머 종료만으로 일정 분량을 완료 처리하지 않는다. 중복 완료는 409이며 기록과 시간은 중복 가산하지 않는다.

### Response `200 OK`

```json
{
  "scheduleId": 1,
  "completed": true,
  "completedAt": "2026-10-01T19:32:00"
}
```

완료 처리 시 다음 작업을 연동할 수 있다.

```text
일정 완료
  ↓
SCHEDULE.completed = true
  ↓
RECORD 생성
  ↓
CHARACTER 경험치 증가
  ↓
레벨업 여부 확인
```

---

# 9. 기록 조회

## 9.1 기록 조회

### GET `/api/records`

사용자의 공부/목표 수행 기록을 조회한다.

`totalStudyTime`과 날짜별 `studyTime`의 단위는 분이다. NULL은 합산에서만 0으로 취급하며, 시간은 기록의 `completed_at` 날짜에 귀속한다. 예정된 일정이 없는 완료 날짜도 응답에 포함한다. 여러 날의 임시 학습 시간을 완료 시 한 번 전송한 경우 최종 완료 날짜로 합산한다.

### Response `200 OK`

```json
{
  "totalGoals": 3,
  "completedGoals": 1,
  "totalStudyTime": 1250,
  "completionRate": 82,
  "records": [
    {
      "date": "2026-10-01",
      "completedCount": 4,
      "totalCount": 5,
      "studyTime": 80
    }
  ]
}
```

---

## 9.2 월별 기록 조회

### GET `/api/records/monthly?year=2026&month=10`

캘린더 형태의 기록 화면에서 사용한다.

### Response `200 OK`

```json
{
  "year": 2026,
  "month": 10,
  "records": [
    {
      "date": "2026-10-01",
      "completionRate": 80
    },
    {
      "date": "2026-10-02",
      "completionRate": 100
    }
  ]
}
```

---

# 10. 캐릭터

## 10.1 캐릭터 조회

### GET `/api/character`

### Response `200 OK`

```json
{
  "characterId": 1,
  "level": 3,
  "experience": 240,
  "nextLevelExperience": 300
}
```

---

## 10.2 캐릭터 성장 기록 조회

### GET `/api/character/history`

캐릭터의 성장 내역을 조회한다.

### Response `200 OK`

```json
{
  "history": [
    {
      "date": "2026-10-01",
      "experience": 10,
      "reason": "일정 완료"
    }
  ]
}
```

---

# 11. API 전체 목록

| 기능 | Method | Endpoint | 인증 |
|---|---|---|---|
| 회원가입 | POST | `/api/auth/signup` | X |
| 로그인 | POST | `/api/auth/login` | X |
| 내 정보 조회 | GET | `/api/users/me` | O |
| 목표 생성 | POST | `/api/goals` | O |
| 목표 목록 조회 | GET | `/api/goals` | O |
| 목표 상세 조회 | GET | `/api/goals/{goalId}` | O |
| 목표 수정 | PATCH | `/api/goals/{goalId}` | O |
| 목표 삭제 | DELETE | `/api/goals/{goalId}` | O |
| 오늘 일정 조회 | GET | `/api/schedules/today` | O |
| 일정 완료 | PATCH | `/api/schedules/{scheduleId}/complete` | O |
| 기록 조회 | GET | `/api/records` | O |
| 월별 기록 조회 | GET | `/api/records/monthly` | O |
| 캐릭터 조회 | GET | `/api/character` | O |
| 캐릭터 성장 기록 | GET | `/api/character/history` | O |

---

# 12. 개발 우선순위

## 1주차

```text
1. ERD 확정
2. USER / GOAL / SCHEDULE 테이블 설계
3. 프로젝트 DB 연결
4. API 기본 구조 생성
5. Swagger/OpenAPI 설정
6. 회원가입 API
7. 로그인 API
8. 목표 CRUD
```

## 2주차 이후

```text
일정 자동 분배
    ↓
SCHEDULE API
    ↓
일정 완료
    ↓
RECORD
    ↓
CHARACTER 성장
    ↓
프론트엔드 연동
```

---

# 13. 개발 시 확인할 사항

- 비밀번호는 DB에 평문으로 저장하지 않는다.
- 로그인 인증은 JWT를 사용하는 것을 기본으로 한다.
- 사용자별 데이터는 반드시 로그인한 사용자의 `user_id`를 기준으로 조회한다.
- `goalId`, `scheduleId` 등 다른 사용자의 리소스에 접근하지 못하도록 서버에서 권한을 확인한다.
- API Request/Response 형식이 변경되면 팀원에게 공유하고 이 문서도 함께 수정한다.
- 자동 일정 분배 알고리즘의 상세 규칙은 API 담당자와 알고리즘 담당자가 협의하여 별도 문서화한다.

---

# 14. GitHub 권장 폴더 구조

```text
FocusGrow/
├── README.md
├── docs/
│   ├── API_DB_SPEC.md
│   └── ERD.png
├── backend/
├── frontend/
└── ...
```

`API_DB_SPEC.md`에는 이 문서를 넣고, ERD를 이미지로 따로 만들어 `docs/ERD.png`로 관리하는 것을 권장한다.
