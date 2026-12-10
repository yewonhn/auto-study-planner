// 1단계: 시험 계정 만들기 + 토큰 저장. 맨 먼저 한 번만 실행한다.
//   k6 run -e BASE_URL=http://localhost:8081 -e USERS=60 prepare.js
// 실행이 끝나면 tokens.json 이 생긴다(다른 스크립트가 읽는다). tokens.json 은 git 에 올리지 않는다.
import http from 'k6/http';
import { BASE, PASSWORD, JSON_HEADERS, userId } from './common.js';

const COUNT = Number(__ENV.USERS || 60);
export const options = { vus: 1, iterations: 1, setupTimeout: '10m' };

function login(id) {
  const r = http.post(`${BASE}/api/auth/login`, JSON.stringify({ loginId: id, password: PASSWORD }), { headers: JSON_HEADERS });
  return r.status === 200 ? r.json() : null;
}

export function setup() {
  const tokens = [];
  for (let i = 1; i <= COUNT; i++) {
    const id = userId(i);
    let res = login(id);
    if (!res) {
      http.post(`${BASE}/api/auth/signup`, JSON.stringify({ loginId: id, password: PASSWORD }), { headers: JSON_HEADERS });
      res = login(id);
    }
    if (!res) { console.error(`로그인 실패: ${id}`); continue; }
    if (res.diagnosisRequired) {
      // 20문항 모두 4점 = 80점 = 성인(ADULT). 성인은 하루 일정 수 제한이 없어 부하 시험에 편하다.
      const r = http.post(`${BASE}/api/users/me/diagnosis`,
        JSON.stringify({ answers: new Array(20).fill(4), characterNickname: `loadtest${i}` }),
        { headers: { ...JSON_HEADERS, Authorization: `Bearer ${res.accessToken}` } });
      if (r.status >= 300) console.error(`진단 실패 ${id}: ${r.status} ${r.body}`);
    }
    tokens.push(res.accessToken);
  }
  console.log(`준비된 계정: ${tokens.length}개`);
  return { tokens };
}

export default function () {}

export function handleSummary(data) {
  return { 'tokens.json': JSON.stringify(data.setup_data ? data.setup_data.tokens : []) };
}
