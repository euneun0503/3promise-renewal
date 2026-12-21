/* 자동 점검: 개인정보 금고 (회원·상담·고객·장례 암호화 · USB 열쇠 파일/시크릿키 + 휴대폰 인증 · 접속별 열림 · 권한)
 * 문자 발송은 VAULT_TEST_OTP=1 로 건너뛰고 인증번호를 응답으로 받습니다(점검 전용). */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
process.env.PORT = 0;
process.env.VAULT_TEST_OTP = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '3pv-'));
const dbFile = path.join(__dirname, '..', 'data', 'db.json');
const had = fs.existsSync(dbFile);
if (had) { fs.copyFileSync(dbFile, path.join(tmp, 'db.json')); fs.rmSync(dbFile); }

const app = require('../server');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const eq = (a, b, m) => { if (a != b) console.error('위치:', new Error().stack.split('\n')[2]); assert.equal(a, b, m); passed++; };
const flush = () => new Promise((r) => setTimeout(r, 700)); // 서버 지연 저장 대기
const fileText = () => fs.readFileSync(dbFile, 'utf8');

const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}`;
  let cookie = '';
  const call = async (p, opt = {}) => {
    const r = await fetch(base + p, { ...opt, headers: { 'Content-Type': 'application/json', cookie, ...(opt.headers || {}) } });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const post = (p, b) => call(p, { method: 'POST', body: JSON.stringify(b || {}) });
  const put = (p, b) => call(p, { method: 'PUT', body: JSON.stringify(b || {}) });
  let lastLogin = null;
  const login = async (u, pw, file, presence) => { await post('/api/admin/logout'); cookie = ''; const r = await post('/api/admin/login', { username: u, password: pw }); if (r.body && r.body.otp) { const v = await post('/api/admin/login/verify', r.body.method === 'usb' ? { ticket: r.body.ticket, file, presence } : { ticket: r.body.ticket, code: r.body.testCode }); lastLogin = v.body; return v.status; } return r.status; };
  const person = (name, phone) => ({ name, phone, birth: '19600101', gender: '여', email: 'kim@example.com', zip: '04519', address: '경기 수원시 장안구 정자로 77', addressDetail: '101호', agrees: { terms: true, privacy: true, marketing: false } });
  try {
    /* 1. 금고 설정 전 가입(평문) */
    const o1 = await post('/api/membership/orders', person('김평문', '010-1111-2222'));
    eq(o1.status, 200);
    eq(await login('admin', 'admin1234'), 200);
    let st = (await call('/api/admin/vault/status')).body;
    eq(st.setup, false); ok(st.plain >= 1, '암호화 안 된 기록 수 표시');
    let list = (await call('/api/admin/members')).body;
    ok(list.some((m) => m.nameMask === '김○문'), '목록에 가린 이름');

    /* 2. 설정 → 키 한 번만, 기존 기록까지 암호화, 파일에 평문·키 없음 */
    const setup = await post('/api/admin/vault/setup', { mode: 'usb' });
    eq(setup.status, 200); ok(/^HP-/.test(setup.body.secretKey) && /^RC-/.test(setup.body.recoveryKey), '시크릿키·복구키 발급');
    eq(setup.body.sealed >= 2, true, '기존 회원·신청서 암호화');
    eq((await post('/api/admin/vault/setup', { mode: 'usb' })).status, 400, '두 번 설정 불가');
    await flush();
    let f = fileText();
    for (const w of ['김평문', '010-1111-2222', '정자로 77']) if (f.includes(w)) { const j = JSON.parse(f); for (const [k, v] of Object.entries(j)) if (JSON.stringify(v).includes(w)) console.log('평문 위치:', w, k, JSON.stringify(v).slice(Math.max(0, JSON.stringify(v).indexOf(w) - 150), JSON.stringify(v).indexOf(w) + 40)); }
    ok(!f.includes('김평문') && !f.includes('010-1111-2222') && !f.includes('정자로 77'), 'db.json 에 회원 평문 없음');
    ok(!f.includes(setup.body.secretKey) && !f.includes(setup.body.recoveryKey) && !f.includes('BEGIN PRIVATE KEY'), 'db.json 에 시크릿키·개인키 없음');
    ok(!JSON.stringify((await call('/api/admin/vault/status')).body).includes('HP-'), '상태 화면에 키 안 보임');

    /* 3. 설정 후 가입도 바로 암호화 */
    await post('/api/membership/orders', person('이암호', '010-3333-4444'));
    await flush(); f = fileText();
    ok(!f.includes('이암호') && !f.includes('010-3333-4444'), '새 가입도 평문 없이 저장');
    list = (await call('/api/admin/members')).body;
    const m2 = list.find((m) => m.nameMask === '이○호');
    ok(m2 && m2.encrypted && m2.phoneMask === '010-****-4444' && !('enc' in m2) && !m2.name, '목록은 가린 값만');
    const orders = (await call('/api/admin/member-orders')).body;
    ok(orders.every((o) => !o.applicant && !o.enc), '결제 시도 목록에도 원문 없음');

    /* 3-1. 상담신청·고객·장례도 암호화 (알림에는 원문, 저장은 암호) */
    const q = await post('/api/inquiries', { name: '박상담', phone: '010-2222-3333', region: '서울 강남구 비밀동', message: '어머니 상담 원함', agree: true });
    eq(q.status, 200);
    await flush(); f = fileText();
    ok(!f.includes('박상담') && !f.includes('010-2222-3333') && !f.includes('비밀동'), '상담신청 평문 없이 저장');
    // 금고를 만든 마스터 접속은 열려 있음 → 원문
    let inqs = (await call('/api/admin/inquiries')).body;
    let iq = inqs.find((x) => x.no === q.body.no);
    ok(iq && iq.name === '박상담' && iq.phone === '010-2222-3333' && !iq.enc && !iq.phoneIdx, '열린 접속은 원문, 암호문은 안 보냄');

    /* 4. 잠그면 못 봄 */
    await post('/api/admin/vault/end');
    eq((await call('/api/admin/vault/status')).body.unlocked, false, '잠금');
    inqs = (await call('/api/admin/inquiries')).body; iq = inqs.find((x) => x.no === q.body.no);
    ok(iq.name === '박○담' && iq.phone === '010-****-3333' && iq.region === '🔒' && iq._locked, '잠기면 가린 값');
    eq((await put('/api/admin/inquiries/' + iq.id, { name: iq.name, phone: iq.phone, status: '상담중' })).status, 200, '잠긴 채 상태 변경');
    eq((await post('/api/admin/inquiries/' + iq.id + '/convert')).status, 423, '잠긴 채 새 고객 등록 불가');
    eq((await post('/api/admin/funerals', { chiefMourner: '김○○', status: '접수' })).status, 423, '가린 값으로 새 기록 불가');
    let r = await call(`/api/admin/members/${m2.id}/pii`);
    eq(r.status, 423); eq(r.body.needOtp, true);
    eq((await post('/api/admin/members/export', { ids: [m2.id] })).status, 423, '엑셀 원문도 열쇠 필요');
    eq((await put('/api/admin/members/' + m2.id, { name: '바꿈' })).status, 423, '잠긴 채 개인정보 수정 차단');
    eq((await put('/api/admin/members/' + m2.id, { memo: '전화 안내함' })).status, 200, '개인정보 아닌 칸은 수정 가능');
    eq((await post('/api/admin/vault/key', { key: setup.body.secretKey })).status, 400, '휴대폰 번호 없으면 인증 불가');
    const me = (await call('/api/admin/admins')).body.find((a) => a.username === 'admin');
    await put('/api/admin/admins/' + me.id, { phone: '010-9999-8888' });

    /* 5. 시크릿키 + 인증번호 */
    let otp = await post('/api/admin/vault/key', { key: setup.body.secretKey });
    eq(otp.status, 200); eq(otp.body.to, '010-****-8888');
    eq((await post('/api/admin/vault/key', { key: setup.body.secretKey })).status, 429, '30초에 한 번');
    r = await post('/api/admin/vault/verify', { code: otp.body.testCode === '000000' ? '111111' : '000000' });
    eq(r.status, 400, '틀린 번호');
    r = await post('/api/admin/vault/verify', { code: otp.body.testCode });
    eq(r.status, 200); ok(r.body.until > Date.now() + 29 * 60e3, '30분 열림');
    r = await call(`/api/admin/members/${m2.id}/pii`);
    eq(r.status, 200); eq(r.body.name, '이암호'); eq(r.body.phone, '010-3333-4444'); eq(r.body.address, '경기 수원시 장안구 정자로 77');
    r = await put('/api/admin/members/' + m2.id, { address: '서울 마포구 새주소 1' });
    eq(r.status, 200);
    eq((await call(`/api/admin/members/${m2.id}/pii`)).body.address, '서울 마포구 새주소 1', '수정 후 다시 암호화');
    await flush(); ok(!fileText().includes('새주소'), '수정한 값도 평문 저장 안 함');
    r = await post('/api/admin/members/export', { ids: [m2.id] });
    eq(r.body[0].name, '이암호', '열린 뒤 엑셀 원문');
    // 상담 → 고객 등록 · 장례 접수도 암호화
    iq = (await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no);
    eq(iq.name, '박상담', '잠긴 채 저장해도 원문 유지'); eq(iq.status, '상담중');
    r = await post('/api/admin/inquiries/' + iq.id + '/convert');
    eq(r.status, 200); eq(r.body.customer.name, '박상담', '고객 DB 원문(열린 접속)');
    const cid = r.body.customer.id;
    eq((await post('/api/admin/inquiries/' + iq.id + '/convert')).body.customer.id, cid, '같은 번호면 같은 고객 (암호화돼도 연락처 색인으로)');
    r = await post('/api/admin/funerals', { customerId: cid, chiefMourner: '박상주', chiefPhone: '010-4444-5555', deceased: '박고인', funeralHall: '비밀장례식장', status: '진행중', totalAmount: 1000 });
    eq(r.status, 200); eq(r.body.chiefMourner, '박상주');
    const fid = r.body.id;
    r = await put('/api/admin/funerals/' + fid, { chiefMourner: '박상주2', paidAmount: 500 });
    eq(r.body.chiefMourner, '박상주2'); eq(r.body.paidAmount, 500);
    await flush(); f = fileText();
    ok(!f.includes('박상주') && !f.includes('010-4444-5555') && !f.includes('박고인') && !f.includes('비밀장례식장') && !f.includes('"name":"박상담"'), '고객·장례 평문 없음');
    const act = JSON.stringify((await call('/api/admin/activity')).body);
    ok(act.includes('회원정보 열람') && act.includes('회원정보 엑셀 내려받기') && act.includes('개인정보 열기') && !act.includes('이암호'), '열람 기록 · 기록에도 실명 없음');

    /* 6. 모든 접속 잠그기 → 복구키로 다시 */
    await post('/api/admin/vault/lock');
    eq((await call(`/api/admin/members/${m2.id}/pii`)).status, 423, '모두 잠그면 못 봄');
    eq((await post('/api/admin/retention/export', { keys: ['c:' + cid], password: 'abcdef12' })).status, 423, '보관기간 엑셀도 열쇠 필요');
    eq((await post('/api/admin/vault/key', { key: 'HP-AAAA-BBBB-CCCC-DDDD-EEEE' })).status, 400, '틀린 키');
    const unlockText = async (key) => { const o = await post('/api/admin/vault/key', { key }); if (o.status !== 200) return o.status; return (await post('/api/admin/vault/verify', { code: o.body.testCode })).status; };
    // 30초 발송 제한은 접속별 → 다시 로그인해 새 접속으로
    eq(await login('admin', 'admin1234'), 200);
    eq(await unlockText(setup.body.recoveryKey.toLowerCase()), 200, '복구키로 열기 (대소문자·하이픈 무관)');
    eq((await call(`/api/admin/members/${m2.id}/pii`)).body.name, '이암호', '다시 열람');

    /* 7. 시크릿키 바꾸기 → 이전 키 무효 */
    const rot = await post('/api/admin/vault/rotate', { which: 'secret' });
    eq(rot.status, 200);
    eq(await login('admin', 'admin1234'), 200);
    eq(await unlockText(setup.body.secretKey), 400, '이전 시크릿키 무효');
    eq(await unlockText(rot.body.key), 200, '새 시크릿키로 열기');

    /* 7-0. USB 열쇠 파일 발급 */
    eq((await post('/api/admin/admins', { username: 'v_staff', password: 'pw-1234', name: '직원', role: 'staff', perms: ['members', 'inquiries'], phone: '010-7777-6666' })).status, 200);
    eq((await post('/api/admin/admins', { username: 'v_other', password: 'pw-1234', name: '외부', role: 'staff', perms: ['posts'] })).status, 200);
    const staff = (await call('/api/admin/admins')).body.find((a) => a.username === 'v_staff');
    const kf = await post('/api/admin/vault/keys', { adminId: staff.id, label: 'USB 1' });
    eq(kf.status, 200); ok(kf.body.file.type === '3promise-key' && kf.body.file.secret, '열쇠 파일 발급');
    await flush(); f = fileText(); ok(!f.includes(kf.body.file.secret), '열쇠 파일 비밀은 서버에 저장 안 함');
    eq((await call('/api/admin/vault/keys')).body.length, 1);

    /* 7-1. 엑셀 업로드: 암호화 저장 · 같은 번호 건너뜀 · 회원번호로 수정 (잠긴 채 개인정보 수정 안 함) */
    await post('/api/admin/vault/end');
    const imp = await post('/api/admin/members/import', { rows: [
      { _line: 2, name: '정엑셀', phone: '010-5555-6666', birth: '1955-05-05', address: '부산 해운대구 업로드로 1', status: '정상', marketing: '예', fee: '100,000' },
      { _line: 3, name: '중복이', phone: '010-3333-4444' },
      { _line: 4, name: '', phone: '010-7777-0000' },
      { _line: 5, no: m2.no, memo: '엑셀로 메모 수정', name: '바꾸려함' },
    ] });
    eq(imp.status, 200); eq(imp.body.added, 1, '1명 추가'); eq(imp.body.updated, 1, '회원번호로 1명 수정');
    ok(imp.body.skipped.some((s) => s.line === 3 && /같은 휴대폰/.test(s.reason)), '같은 번호 건너뜀');
    ok(imp.body.skipped.some((s) => s.line === 4), '이름 없는 줄 건너뜀');
    ok(imp.body.skipped.some((s) => s.line === 5 && /인증/.test(s.reason)), '잠긴 채 개인정보 수정은 건너뜀');
    await flush(); f = fileText();
    ok(!f.includes('정엑셀') && !f.includes('010-5555-6666') && !f.includes('업로드로'), '엑셀로 올린 회원도 평문 없음');
    list = (await call('/api/admin/members')).body;
    const mx = list.find((m) => m.nameMask === '정○셀'); ok(mx && mx.encrypted && mx.marketing === true && mx.fee === 100000 && mx.source === '엑셀 업로드', '엑셀 회원 저장 값');
    ok(list.find((m) => m.id === m2.id).memo === '엑셀로 메모 수정' && list.find((m) => m.id === m2.id).nameMask === '이○호', '메모만 수정, 이름은 그대로');
    ok(JSON.stringify((await call('/api/admin/activity')).body).includes('회원 엑셀 업로드'), '업로드 기록');

    /* 8. 직원 (USB 방식): 로그인 2단계가 본인 USB 열쇠 파일 → 개인정보 열림 */
    eq(await login('v_staff', 'pw-1234', { ...kf.body.file, secret: Buffer.alloc(32, 1).toString('base64') }), 400, '가짜 열쇠 파일로는 로그인 안 됨');
    eq(await login('v_staff', 'pw-1234', kf.body.file, true), 200, 'USB 열쇠로 로그인');
    eq(lastLogin.piiOpen, true, 'USB 로그인 → 개인정보 열림');
    eq((await call('/api/admin/vault/status')).body.mode, 'usb', 'USB 모드');
    ok((await call('/api/admin/vault/status')).body.until < Date.now() + 120e3, 'USB 모드는 신호가 끊기면 곧 잠김');
    eq((await post('/api/admin/vault/key', { key: rot.body.key })).status, 403, '시크릿키는 마스터만');
    eq((await post('/api/admin/vault/rotate')).status, 403, '키 바꾸기는 마스터만');
    eq((await post('/api/admin/vault/keys', { adminId: staff.id })).status, 403, '열쇠 발급은 마스터만');
    eq((await post('/api/admin/vault/beat')).body.ok, true, 'USB 확인 신호');
    eq((await call(`/api/admin/members/${m2.id}/pii`)).status, 200, '직원도 USB 로그인 후 열람');
    eq((await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no).name, '박상담');
    await post('/api/admin/vault/end', { reason: 'USB 빠짐' });
    eq((await call(`/api/admin/members/${m2.id}/pii`)).status, 423, 'USB 빼면 잠김');
    // 태블릿(USB 확인 불가): 열쇠 파일로 다시 열면 4시간 (인증번호는 본인 휴대폰)
    otp = await post('/api/admin/vault/key', { file: kf.body.file, presence: false }); eq(otp.body.to, '010-****-6666', '본인 번호로만 발송');
    r = await post('/api/admin/vault/verify', { code: otp.body.testCode });
    eq(r.body.mode, 'file'); ok(r.body.until > Date.now() + 3.9 * 3600e3 && r.body.until < Date.now() + 4.1 * 3600e3, '태블릿은 4시간');
    // 마스터가 열쇠 폐기 → 그 파일로 못 엶
    eq(await login('admin', 'admin1234'), 200);
    eq((await call('/api/admin/vault/keys/' + kf.body.kid, { method: 'DELETE' })).status, 200);
    eq(await login('v_staff', 'pw-1234'), 200, '열쇠가 폐기되면 OTP·문자 로그인으로 (개인정보는 잠김)');
    eq((await post('/api/admin/vault/key', { file: kf.body.file })).status, 403, '폐기된 열쇠');
    eq(await login('v_other', 'pw-1234'), 200);
    eq((await call('/api/admin/vault/status')).status, 403, '권한 없으면 차단');
    eq((await call(`/api/admin/members/${m2.id}/pii`)).status, 403);

    console.log(`✅ 회원정보 금고(암호화·인증 열람) 점검 ${passed}건 통과`);
  } catch (e) {
    console.error('❌ 점검 실패:', e.message);
    process.exitCode = 1;
  } finally {
    srv.close();
    setTimeout(() => {
      if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
      if (had) fs.copyFileSync(path.join(tmp, 'db.json'), dbFile);
      process.exit(process.exitCode || 0);
    }, 1200);
  }
});
