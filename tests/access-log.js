// 접속기록 보관 파일: 추가·검색·위조 확인·보관기간 정리
const fs = require('fs'), os = require('os'), path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'alog-'));
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log('  ✗', m)); };
const L = require('../access-log')({ DATA_DIR: dir });
const at = (d) => new Date(d + 'T03:00:00Z').toISOString();
L.append({ id: 'a', at: at('2026-11-02'), username: 'admin', action: '로그인', target: '' });
L.append({ id: 'b', at: at('2026-11-03'), username: 'manager', action: '고객정보 조회', target: 'F-1' });
L.append({ id: 'c', at: at('2026-12-01'), username: 'admin', action: '엑셀 다운로드', target: '' });
ok(L.months().join() === '2026-11,2026-12', '달별 파일');
let r = L.search({ from: '2026-11-01', to: '2026-11-30', filter: () => true });
ok(r.total === 2 && r.items[0].id === 'b', '기간 검색 (최신순)');
r = L.search({ from: '2026-01-01', to: '2026-12-31', filter: (x) => x.username === 'admin' });
ok(r.total === 2, '조건 검색');
ok(L.verify().every((m) => m.ok), '처음엔 무결성 정상');
// 새로 띄워도 사슬이 이어지는지
const L2 = require('../access-log')({ DATA_DIR: dir });
L2.append({ id: 'd', at: at('2026-11-20'), username: 'x', action: '로그아웃', target: '' });
ok(L2.verify().every((m) => m.ok), '재시작 후 이어 쓰기 정상');
// 변조
const f = L2.file('2026-11'); const t = fs.readFileSync(f, 'utf8').replace('"manager"', '"someone"'); fs.writeFileSync(f, t);
const v = L2.verify().find((m) => m.month === '2026-11');
ok(!v.ok && v.firstBad === 2, '고친 줄을 찾아냄');
// 줄 삭제
const lines = fs.readFileSync(L2.file('2026-12'), 'utf8').split('\n'); fs.writeFileSync(L2.file('2026-12'), ''); fs.appendFileSync(L2.file('2026-12'), lines.join('\n'));
ok(L2.verify().find((m) => m.month === '2026-12').ok, '그대로면 정상');
// 보관기간: 3년 전 파일은 정리
fs.writeFileSync(path.join(dir, 'logs', 'activity-2020-01.jsonl'), '{}\n');
require('../access-log')({ DATA_DIR: dir });
ok(!fs.existsSync(path.join(dir, 'logs', 'activity-2020-01.jsonl')), '보관기간 지난 파일 정리');
ok(L2.keepDays >= 365, '최소 1년');
fs.rmSync(dir, { recursive: true, force: true });
console.log(`접속기록 보관: ${pass} 통과, ${fail} 실패`); if (fail) process.exit(1);
