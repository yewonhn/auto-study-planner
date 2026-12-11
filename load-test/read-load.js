// 시험 1: 조회 API (동시 50명, 5분)  목표 p95 500ms 이하, 오류율 0.1% 이하
//   k6 run -e BASE_URL=... read-load.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { BASE, auth } from './common.js';

const tokens = new SharedArray('tokens', () => JSON.parse(open('./tokens.json')));

export const options = {
  vus: Number(__ENV.VUS || 50),
  duration: __ENV.DURATION || '5m',
  thresholds: {
    http_req_duration: [
      'p(95)<500',
      // 안전장치: 서버가 많이 느려지면(p95 3초 초과) 시험을 스스로 멈춘다.
      { threshold: 'p(95)<3000', abortOnFail: true, delayAbortEval: '15s' },
    ],
    http_req_failed: [
      'rate<0.001',
      // 안전장치: 오류가 5%를 넘으면 멈춘다.
      { threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '15s' },
    ],
    // API별로 따로 보려는 항목(통과/실패 판정에는 쓰지 않고 결과 표에 나오게 한다)
    'http_req_duration{name:today}': ['max>=0'],
    'http_req_duration{name:goals}': ['max>=0'],
    'http_req_duration{name:ranking}': ['max>=0'],
  },
};

export default function () {
  const p = auth(tokens[(__VU - 1) % tokens.length]);
  check(http.get(`${BASE}/api/schedules/today`, { ...p, tags: { name: 'today' } }), { 'today 200': (r) => r.status === 200 });
  check(http.get(`${BASE}/api/goals`, { ...p, tags: { name: 'goals' } }), { 'goals 200': (r) => r.status === 200 });
  check(http.get(`${BASE}/api/rankings/league?limit=10`, { ...p, tags: { name: 'ranking' } }), { 'ranking 200': (r) => r.status === 200 });
  sleep(1);
}
