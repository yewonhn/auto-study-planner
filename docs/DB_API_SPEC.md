# FocusGrow DB & API Specification

## 로그인(JWT)·집중력 Test·등급별 기능 연동

이 절은 아래 초기 명세 중 인증, 회원가입·로그인, 집중력 Test, 목표·일정 API에 대한 **최신 규격**이다(제안서 v1.4 기준). 아래 초기 명세와 다르면 이 절이 우선한다. 요청과 응답은 JSON이다.

### 인증 방식 (JWT)

- 가입·로그인 성공 시 서버가 JWT `accessToken`(HS256, 기본 유효시간 24시간)을 발급한다. 페이로드는 사용자 ID(`sub`), 발급 시각, 만료 시각뿐이다.
- 보호된 모든 API는 `Authorization: Bearer <accessToken>` 헤더가 필요하다. 사용자 ID는 요청으로 받지 않고 토큰에서 꺼낸다. 예전 개발용 `X-User-Id` 헤더는 **더 이상 인증으로 인정하지 않는다.**
- 토큰이 없거나, 위조·만료·형식 오류이면 `401 UNAUTHORIZED`다. 프론트는 401을 받으면 저장한 토큰을 지우고 로그인 화면으로 보낸다.
- 다른 사용자의 목표·일정은 서버가 소유자를 확인하므로 접근할 수 없다(목표·일정 조회는 `404`, 쓰기는 `404`).
- 서명 키는 설정 `focusgrow.jwt.secret`(환경변수 `FOCUSGROW_JWT_SECRET`, 32바이트 이상)이다. 비어 있으면 서버가 켜질 때마다 임시 키를 만들어 재시작하면 로그인이 풀린다. **EC2 Auto Scaling처럼 서버가 여러 대인 배포에서는 모든 서버에 같은 값을 환경변수로 지정해야 한다.** 유효시간은 `focusgrow.jwt.access-ttl-minutes`(분)로 바꾼다.
- Swagger(`/swagger-ui/index.html`) 오른쪽 위 Authorize에 `accessToken` 값만 붙여 넣으면 모든 API를 시험할 수 있다.

### 회원가입과 로그인

| API | 요청 필드 | 성공 응답 |
| --- | --- | --- |
| `POST /api/auth/signup` | `loginId`, `password` | `201`. `userId`, `loginId`, `accessToken`, `diagnosisRequired`(항상 `true`)를 반환한다. |
| `POST /api/auth/login` | `loginId`, `password` | `200`. `accessToken`, `user`(`userId`, `loginId`, `grade`, `characterNickname`), `diagnosisRequired`를 반환한다. |

| 항목 | 규칙 |
| --- | --- |
| `loginId` | 영문+숫자 4~20자, 영문과 숫자를 각각 1개 이상 포함, 중복 불가. 한글·특수문자·공백 불가. |
| `password` | 8~30자. 특수문자는 선택이며 BCrypt로 암호화해 저장한다. 응답에는 절대 포함되지 않는다. |
| 닉네임 | 가입에서는 받지 않는다. 캐릭터 닉네임을 집중력 Test에서 받는다(한글 가능). |

- 규칙 위반·아이디 중복은 `400 BAD_REQUEST`다. 로그인 실패(없는 아이디, 틀린 비밀번호)는 같은 문구의 `401`이다.
- `diagnosisRequired: true`(집중력 Test 미완료)이면 프론트는 Test 화면으로 이동한다. 가입하면 바로 로그인된 상태로 Test 화면으로 간다. 답안은 서버에 임시 저장하지 않으므로, 제출 전에 앱을 닫으면 다음 로그인에서 Test를 처음부터 다시 연다.
- `diagnosisRequired: false`이면 홈 화면으로 이동한다. 저장된 `grade`와 `characterNickname`이 `user`에 들어 있다.

### 내 정보

`GET /api/users/me` (인증 필요)

```json
{
  "userId": 42,
  "loginId": "focus123",
  "characterNickname": "새싹",
  "grade": "CHILD",
  "diagnosisScore": 60,
  "diagnosisRequired": false,
  "createdAt": "2026-11-30T13:00:00"
}
```

### 집중력 Test 제출 (가입 직후 1회)

`POST /api/users/me/diagnosis`

```http
Authorization: Bearer <accessToken>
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
| `answers` | v1.4 제안서 7-1-1의 `Q1`~`Q20` 순서로 정확히 20개. 각 값은 1~5 사이의 정수다. 매우 그렇다는 1, 전혀 아니다는 5이며 총점이 높을수록 집중력이 높다. |
| `characterNickname` | 앞뒤 공백 제거 후 1~50자(화면은 20자). 채점에서 제외한다. |

성공 응답은 `200 OK`다.

```json
{
  "score": 60,
  "grade": "CHILD",
  "characterNickname": "새싹"
}
```

| 합계 | `grade` | 화면 표시 |
| --- | --- | --- |
| 20~46 | `BABY` | 아기 |
| 47~73 | `CHILD` | 어린이 |
| 74~100 | `ADULT` | 성인 |

- 점수·등급·캐릭터 닉네임을 함께 저장한다. DB에 등급이 저장됐는지로 Test 완료를 판단한다. 등급 계산은 서버에서만 한다.
- **재진단은 없다.** 이미 완료한 계정이 다시 제출하면 `409 CONFLICT`이고 저장된 결과는 바뀌지 않는다.
- `400 BAD_REQUEST`는 문항 수, 점수 범위 또는 닉네임 오류이며 수정 후 다시 제출할 수 있다. `401`은 토큰 문제다.
- 공통 오류 응답은 `{ "status": 400, "error": "BAD_REQUEST", "message": "..." }` 형태다.

### 등급별 목표·일정 API

아래 API에는 `Authorization: Bearer <accessToken>`을 보낸다. 서버가 토큰에서 계정을 찾고 저장된 등급을 확인한다. 요청에 등급이나 사용자 ID를 따로 보낼 필요가 없다.

| API | 서버 규칙 |
| --- | --- |
| `POST /api/goals` | 기존 목표 필드를 유지한다. `subjectId`, `categoryId`를 추가할 수 있다. Test 완료 및 등급별 제한을 확인한 후 일정과 목표를 저장한다. |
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

일정 건수는 기간 내 날짜별로 판단하며 완료한 일정도 포함한다. 이미 취소된 목표의 미완료 일정은 제외한다. 한도를 넘으면 `409 CONFLICT`가 반환되고 이번 목표·일정 변경은 저장되지 않는다. 토큰이 없거나 유효하지 않으면 `401 UNAUTHORIZED`다. Test 미완료 상태의 목표 등록·수정·재계산 또는 허용되지 않은 등급의 카테고리 요청은 `403 FORBIDDEN`이다. 소유한 목표가 없으면 `404 NOT_FOUND`다.

성인 카테고리 응답 예시

```json
{
  "categoryId": "exam",
  "totalCount": 2,
  "completedCount": 1,
  "completed": false
}
```

`GET /api/goals`, `GET /api/goals/{goalId}`, `GET /api/schedules/today` 응답에도 `subjectId`와 `categoryId`가 포함된다.

### 쪽지바 API (`/api/messages`, Bearer 필수)

서버가 등급 규칙을 강제한다. 설문 미완료 403, 아기 열람·작성 403, 어린이는 어린이 쪽지만, 성인은 어린이+성인 쪽지를 본다(어린이·성인 모두 작성 가능, 작성 시 자신의 등급으로 저장).

- `GET /api/messages?limit=30&beforeId=123` — 최신순. `limit` 1~100(기본 30), `beforeId`는 이전 응답의 `nextBeforeId`(더 불러오기).
  응답: `{ "messages": [{ "messageId", "authorGrade", "authorNickname", "content", "createdAt", "mine" }], "hasMore": true, "nextBeforeId": 98 }`
  `authorNickname`은 캐릭터 이름(없으면 "익명")이며 loginId·userId는 내려주지 않는다.
- `POST /api/messages` — `{ "content": "..." }`, 앞뒤 공백 제거 후 1~200자. 성공 201과 쪽지 1건을 돌려준다.
- 오류: 토큰 없음 401, 등급 불가 403, 입력 오류 400.
- 프론트(유진): `content`는 사용자가 쓴 글이므로 `innerHTML`이 아니라 `textContent`로 그린다.
- DB: 기존 DB는 `database/message_addition.sql`(데이터 유지), 새로 만들 땐 `schema.sql`.

### 실시간 공부 현황 API (`/api/study-sessions`, Bearer 필수)

타이머는 앱에서 그대로 돌리고, 서버는 "누가 몇 시에 시작했는지"와 "아직 하고 있는지"만 기억한다. 앱은 `현재 시각 - startedAt`을 1초마다 계산해 경과 시간을 그린다(기기 시계 차이는 응답의 `serverTime`으로 보정). 모든 등급(아기 포함)이 시작할 수 있고 모든 등급의 목록을 본다. 설문 미완료 계정만 403이다.

- `POST /api/study-sessions/start` — 본문 `{ "pledge": "한줄 각오", "scheduleId": 12 }`는 모두 선택. `pledge`는 앞뒤 공백 제거 후 30자 이하(초과 400). `scheduleId`는 사용자가 일정을 골라 시작할 때만 보내며, 서버가 어느 일정인지 기억해 뒀다가 종료할 때 돌려준다. 내 일정이 아니거나 없으면 404, 이미 완료했거나 미래 일정이면 409. 새로 시작하면 201, 이미 공부 중이면 기존 세션을 그대로 200으로 돌려준다(이때 본문 값은 무시).
  응답: `{ sessionId, characterNickname, grade, pledge, startedAt, serverTime, scheduleId, scheduleTitle }`
- `POST /api/study-sessions/heartbeat` — 공부 중 30초마다 호출, 204. 90초 동안 신호가 없으면 목록에서 사라지고, 진행 중인 공부가 없으면 404(앱은 `start`를 다시 호출).
- `POST /api/study-sessions/stop` — 응답: `{ sessionId, startedAt, endedAt, studySeconds, scheduleId, scheduleTitle }`. 일정을 골라 시작했으면 그 일정 정보가 함께 오고, 자유 공부면 `scheduleId`는 null이다. 진행 중인 공부가 없으면 404.
- `GET /api/study-sessions/live?limit=50&cursor=...` — 오래 공부한 사람부터 정렬. `limit` 1~100(기본 50), `cursor`는 이전 응답의 `nextCursor`.
  응답: `{ serverTime, totalCount, items: [{ sessionId, characterNickname, pledge, startedAt, mine }], nextCursor }`
  `totalCount`는 전체 공부 중 인원, `loginId`·`userId`는 내려주지 않는다.
- 오류: 토큰 없음 401, 설문 미완료 403, 입력 오류 400, 진행 중인 공부 없음 404.
- 프론트(유진): `pledge`는 사용자가 쓴 글이므로 `textContent`로 그린다. 목록 화면이 열려 있는 동안 `GET /live`를 몇 초마다 다시 부르면 지금 구현만으로도 목록이 갱신된다.
- 현재 한계: 목록은 서버 메모리에 있어 서버가 한 대일 때만 모두 같은 목록을 본다. 서버를 늘릴 때는 `StudyPresenceStore`를 Redis로 구현해 바꿔 끼운다(서비스 코드는 그대로).
- **실시간 알림(WebSocket)**: 누군가 공부를 시작/종료하면 접속 중인 모든 화면에 "바뀌었다"는 알림만 보내고, 화면은 알림을 받으면 `GET /live`를 다시 부른다(목록 자체는 알림에 싣지 않는다).
  1. `POST /api/study-sessions/live-ticket` (Bearer 필수) → `{ ticket, expiresInSeconds: 60 }`. 설문 미완료 403. 브라우저 WebSocket은 Authorization 헤더를 못 보내므로 티켓을 주소에 붙인다.
  2. `ws(s)://서버/ws/study-live?ticket=티켓` 으로 접속(일반 WebSocket, STOMP·SockJS 아님). 티켓이 없거나 틀리거나 만료되면 401로 접속이 거절된다. 연결이 끊기면 새 티켓을 받아 다시 접속한다.
  3. 서버가 보내는 메시지: `{"type":"STARTED"|"STOPPED","sessionId":"s_...","at":밀리초}`. 닉네임·각오는 담지 않는다. 서버가 30초마다 ping을 보낸다(로드밸런서 유휴 시간 60초 대응).
  - 알림 전송이 실패해도 공부 시작/종료는 성공한다. 알림을 놓쳐도 화면이 주기적으로 `GET /live`를 부르므로 목록은 결국 맞춰진다.
  - 설정: `focusgrow.live.broadcast=local`(기본, 이 서버에 붙은 화면에만) / `redis`(Redis 채널을 거쳐 모든 서버의 화면에 전달). 환경변수로는 `FOCUSGROW_LIVE_BROADCAST=redis`, `SPRING_DATA_REDIS_HOST`(예: `focus-redis`), `SPRING_DATA_REDIS_PORT`(6379), 채널 `FOCUSGROW_LIVE_CHANNEL`(기본 `study-channel`).
  - Redis 모드에서 Redis로 보내지 못하면 이 서버의 화면에는 직접 보낸다(다른 서버 화면은 주기적 조회로 맞춰진다).
  - 서버를 여러 대 둘 때는 `FOCUSGROW_JWT_SECRET`을 모든 서버에 같은 값으로 지정해야 한다(로그인 토큰과 접속 티켓을 어느 서버에서나 검증하기 위해).
  - 아직 서버 메모리의 공부 중 목록(`StudyPresenceStore`)은 서버별로 따로이므로, 서버를 여러 대 두려면 목록 저장소도 Redis로 바꿔야 한다(다음 단계).
- `stop`이 발행하는 `StudyFinishedEvent`를 받아 서버가 학습 기록과 캐릭터 EXP를 같은 트랜잭션에 저장한다. 세션 ID당 한 번 반영하며, 일정이 없는 세션은 EXP에만 반영한다. 일정 통계에서 서버 종료 기록이 있는 일정은 기존 완료 요청의 학습 시간을 중복 합산하지 않는다. MySQL에서 기존 DB를 사용하는 경우 `database/study_session_record_addition.sql`도 적용한다.
- 백엔드 연동 화면은 `GET /api/character` 값을 표시한다. 타이머 종료 전에는 마지막으로 확정된 EXP를 보여 준다. 현재 서버에는 일시정지 API가 없어 서버 타이머에서 일시정지는 비활성화한다.
- 설정: `focusgrow.study.session-ttl-seconds`(기본 90).

### DB 적용

테이블 구조가 바뀔 때마다 `database/schema.sql`을 MySQL에서 전체 실행해 다시 만든다(같은 이름의 테이블을 지우고 새로 만들므로 기존 데이터는 사라진다). 서버는 `ddl-auto=validate`라서 테이블이 이 파일과 다르면 켜지지 않는다. `USER` 테이블은 `login_id`(UNIQUE), `password`, `diagnosis_score`, `grade`, `character_nickname`을 가진다.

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
http://localhost:8081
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
  "diagnosisRequired": false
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

내 캐릭터를 조회한다. 캐릭터가 아직 없으면 1레벨로 만들어 돌려준다. 경험치는 서버가 계산해 저장하므로 새로고침해도 사라지지 않는다.

### Response `200 OK`

```json
{
  "characterId": 1,
  "name": "별빛토끼",
  "level": 3,
  "experience": 240,
  "nextLevelExperience": 300,
  "totalStudySeconds": 14400
}
```

- `experience`는 지금까지 쌓은 전체 경험치(레벨이 올라도 줄지 않음), `nextLevelExperience`는 다음 레벨이 되는 전체 경험치다. `name`은 집중력 Test에서 정한 캐릭터 닉네임이다.

### 경험치 규칙 (현지 명세 EXP-01)

| 모드 | 분당 EXP | 레벨업 기준 |
| --- | --- | --- |
| 일반 모드 | 약 1.67 EXP | 누적 60분 = 100 EXP |
| 테스트 모드 | 100 EXP | 누적 1분 = 100 EXP |

- 레벨은 1에서 시작해 100 EXP마다 1 오른다(0~99 = Lv.1, 100~199 = Lv.2).
- `POST /api/study-sessions/stop`으로 공부 시간이 확정되면 서버가 자동으로 경험치에 반영한다(`StudyFinishedEvent`). 같은 공부는 한 번만 반영하고, 36초 같은 자투리 시간은 버리지 않고 이어서 합산한다.
- 일시정지는 없다(타이머가 서버의 공부 시작·종료를 그대로 쓴다).
- 테스트 모드는 서버 설정으로만 켠다: `focusgrow.exp.seconds-per-100-exp=60` (기본 3600). 앱이 보낸 값으로는 바꿀 수 없다.
- 일일 최대 지급량은 아직 없다.
- DB: 기존 DB는 `database/character_exp_addition.sql`(컬럼 3개 추가, 한 번만 실행), 새로 만들 땐 `schema.sql`.
- 아래 성장 기록(`/history`)은 아직 임시 응답이다.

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
