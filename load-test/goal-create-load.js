// 시험 2: 60일 일정 생성 (동시 20명)  목표 p95 1초 이하
// 만든 목표는 끝에 지운다.
import http from 'k6/http';
import { check } from 'k6';
import { SharedArray } from 'k6/data';
import { Trend } from 'k6/metrics';
import { BASE, auth, studyToday, addDays } from './common.js';

const tokens = new SharedArray('tokens', () => JSON.parse(open('./tokens.json')));
const createTime = new Trend('goal_create_ms', true);

export const options = {
  scenarios: {
    create: { executor: 'per-vu-iterations', vus: Number(__ENV.VUS || 20), iterations: Number(__ENV.ITER || 5), maxDuration: '10m' },
  },
  thresholds: { goal_create_ms: ['p(95)<1000'], http_req_failed: ['rate<0.01'] },
};

export default function () {
  const p = auth(tokens[(__VU - 1) % tokens.length]);
  const start = studyToday();
  const body = {
    title: `부하시험 ${__VU}-${__ITER}`,
    startDate: start,
    endDate: addDays(start, 59), // 60일
    totalAmount: 600,
    unit: '페이지',
  };
  const r = http.post(`${BASE}/api/goals`, JSON.stringify(body), p);
  createTime.add(r.timings.duration);
  const ok = check(r, { 'goal 201': (x) => x.status === 201 });
  if (ok) {
    const id = r.json('goalId') || r.json('id');
    if (id) http.del(`${BASE}/api/goals/${id}`, null, p);
  } else {
    console.error(`목표 생성 실패 ${r.status}: ${r.body}`);
  }
}
