// 부하 테스트 공통 설정. 주소와 계정은 환경변수로 바꾼다.
//   BASE_URL  (기본 http://localhost:8081)
//   PASSWORD  (기본 LoadTest2345)
export const BASE = __ENV.BASE_URL || 'http://localhost:8081';
export const PASSWORD = __ENV.PASSWORD || 'LoadTest2345';
export const JSON_HEADERS = { 'Content-Type': 'application/json' };

export function auth(token) {
  return { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } };
}

export function userId(i) {
  // 로그인 아이디 규칙: 영문+숫자 4~20자
  return `loadtest${String(i).padStart(3, '0')}`;
}

// 서버의 "오늘"은 새벽 4시 기준(한국 시간). 시험 데이터 날짜 계산에 쓴다.
export function studyToday() {
  const kst = new Date(Date.now() + 9 * 3600 * 1000 - 4 * 3600 * 1000);
  return kst.toISOString().slice(0, 10);
}

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
