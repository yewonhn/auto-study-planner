# 부하 테스트 (k6)

설계서 9.4 성능 시험 계획 기준. 실제 서비스 서버와 데이터가 섞이지 않게, 시험 전용 계정(loadtest001~)만 쓴다.

## 준비
1. k6 설치 (Windows): `winget install k6`
2. 이 폴더로 이동: `cd load-test`

## 순서
```
k6 run -e BASE_URL=http://localhost:8081 -e USERS=60 prepare.js     # 계정 만들기, tokens.json 생성
k6 run -e BASE_URL=http://localhost:8081 read-load.js               # 시험 1 조회 (50명, 5분)
k6 run -e BASE_URL=http://localhost:8081 goal-create-load.js        # 시험 2 60일 일정 생성 (20명)
k6 run -e BASE_URL=http://localhost:8081 upload-load.js             # 시험 3 업로드 (10명, 9MB)
k6 run -e BASE_URL=http://localhost:8081 ws-load.js                 # 시험 4 WebSocket (100접속)
```
서버 주소로 시험할 때는 BASE_URL 만 바꾼다. 먼저 `-e VUS=5 -e DURATION=20s` 같은 작은 값으로 돌려 보고 키운다.

## 결과 읽기
- `http_req_duration ... p(95)` 가 목표 이하인지, `http_req_failed` 가 0.1% 이하인지 본다.
- 끝에 `✓` 면 통과, `✗` 면 목표 미달이다.
