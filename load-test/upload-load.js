// 시험 3: 자료 업로드 (동시 10명)  목표: 완료 10초 이하
// 앱의 파일 한도는 10MB 이므로 기본 9MB 로 시험한다(설계서의 20MB 는 한도 초과로 거절됨).
// 서버 앞 nginx 의 client_max_body_size 가 작으면 413 이 난다.
import http from 'k6/http';
import { check } from 'k6';
import { SharedArray } from 'k6/data';
import { Trend } from 'k6/metrics';
import { BASE, auth } from './common.js';

const tokens = new SharedArray('tokens', () => JSON.parse(open('./tokens.json')));
const uploadTime = new Trend('upload_ms', true);
const SIZE_MB = Number(__ENV.SIZE_MB || 9);

// %PDF 로 시작하는 가짜 PDF (용량만 맞춘 시험용 파일)
const pdf = (() => {
  const head = '%PDF-1.4\n%시험용\n';
  const pad = '0'.repeat(1024 * 1024);
  let s = head;
  for (let i = 0; i < SIZE_MB; i++) s += pad;
  return s + '\n%%EOF\n';
})();

export const options = {
  scenarios: {
    upload: { executor: 'per-vu-iterations', vus: Number(__ENV.VUS || 10), iterations: Number(__ENV.ITER || 3), maxDuration: '15m' },
  },
  thresholds: { upload_ms: ['p(95)<10000'], http_req_failed: ['rate<0.01'] },
};

export default function () {
  const token = tokens[(__VU - 1) % tokens.length];
  const form = { kind: 'MATERIAL', file: http.file(pdf, `load-${__VU}-${__ITER}.pdf`, 'application/pdf') };
  const r = http.post(`${BASE}/api/files`, form, { headers: { Authorization: `Bearer ${token}` }, timeout: '60s' });
  uploadTime.add(r.timings.duration);
  const ok = check(r, { 'upload 201': (x) => x.status === 201 });
  if (ok) {
    http.del(`${BASE}/api/files/${r.json('fileId')}`, null, auth(token)); // 쌓이지 않게 바로 지운다
  } else {
    console.error(`업로드 실패 ${r.status}: ${String(r.body).slice(0, 200)}`);
  }
}
