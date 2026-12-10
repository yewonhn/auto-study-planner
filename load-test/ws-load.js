// 시험 4: WebSocket 접속 100개 + 알림 지연
// 100개 접속을 유지한 채, 1명이 공부를 시작/종료해서 알림이 오는 시간을 잰다.
// 지연은 서버가 적은 시각(occurredAtMillis)과 내 PC 시각의 차이라서, 두 시계가 다르면 오차가 있다(참고용).
import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Trend, Counter } from 'k6/metrics';
import { BASE, auth } from './common.js';

const tokens = new SharedArray('tokens', () => JSON.parse(open('./tokens.json')));
const delay = new Trend('ws_notify_delay_ms', true);
const received = new Counter('ws_messages');
const WS_BASE = BASE.replace(/^http/, 'ws');
const HOLD = Number(__ENV.HOLD_SEC || 60);

export const options = {
  scenarios: {
    listeners: { executor: 'per-vu-iterations', vus: Number(__ENV.VUS || 100), iterations: 1, exec: 'listen', maxDuration: '5m' },
    starter: { executor: 'per-vu-iterations', vus: 1, iterations: 1, exec: 'starter', startTime: '15s', maxDuration: '5m' },
  },
  thresholds: { ws_notify_delay_ms: ['p(95)<1000'] },
};

export function listen() {
  const token = tokens[(__VU - 1) % tokens.length];
  const t = http.post(`${BASE}/api/study-sessions/live-ticket`, null, auth(token));
  if (!check(t, { 'ticket 200': (r) => r.status === 200 })) return;
  const res = ws.connect(`${WS_BASE}/ws/study-live?ticket=${t.json('ticket')}`, {}, (socket) => {
    socket.on('message', (msg) => {
      received.add(1);
      try {
        const e = JSON.parse(msg);
        if (e.occurredAtMillis) delay.add(Date.now() - e.occurredAtMillis);
      } catch (err) { /* 무시 */ }
    });
    socket.setTimeout(() => socket.close(), HOLD * 1000);
  });
  check(res, { 'ws 101': (r) => r && r.status === 101 });
}

export function starter() {
  // 마지막 계정으로 공부를 시작했다가 끝낸다 → 접속한 모두에게 STARTED / STOPPED 알림이 간다.
  const p = auth(tokens[tokens.length - 1]);
  for (let i = 0; i < 3; i++) {
    http.post(`${BASE}/api/study-sessions/start`, JSON.stringify({ pledge: '부하 시험' }), p);
    sleep(3);
    http.post(`${BASE}/api/study-sessions/stop`, null, p);
    sleep(3);
  }
}
