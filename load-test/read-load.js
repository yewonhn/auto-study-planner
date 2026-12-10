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
  thresholds: { http_req_duration: ['p(95)<500'], http_req_failed: ['rate<0.001'] },
};

export default function () {
  const p = auth(tokens[(__VU - 1) % tokens.length]);
  check(http.get(`${BASE}/api/schedules/today`, p), { 'today 200': (r) => r.status === 200 });
  check(http.get(`${BASE}/api/goals`, p), { 'goals 200': (r) => r.status === 200 });
  check(http.get(`${BASE}/api/rankings/league?limit=10`, p), { 'ranking 200': (r) => r.status === 200 });
  sleep(1);
}
