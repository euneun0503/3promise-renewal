/* 자동 점검: '로그인 휴대폰 인증' 방식 개인정보 금고
 *  - 아이디·비밀번호 → 본인 휴대폰 인증번호 → 로그인 (휴대폰 인증한 접속만 개인정보가 풀림)
 *  - DB 에는 암호문만 · 휴대폰 없이 들어온 접속은 가린 값 · 로그아웃하면 잠김 · USB 방식으로 바꿨다가 되돌리기
 * 문자 발송은 VAULT_TEST_OTP=1 로 건너뛰고 인증번호를 응답으로 받습니다(점검 전용). */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
process.env.PORT = 0;
process.env.VAULT_TEST_OTP = '1';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '3pvl-'));
const dataDir = path.join(__dirname, '..', 'data');
const dbFile = path.join(dataDir, 'db.json'), keyFile = path.join(dataDir, 'vault.key');
const had = fs.existsSync(dbFile), hadKey = fs.existsSync(keyFile);
if (had) { fs.copyFileSync(dbFile, path.join(tmp, 'db.json')); fs.rmSync(dbFile); }
if (hadKey) { fs.copyFileSync(keyFile, path.join(tmp, 'vault.key')); fs.rmSync(keyFile); }

const app = require('../server');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const eq = (a, b, m) => { assert.equal(a, b, m); passed++; };
const flush = () => new Promise((r) => setTimeout(r, 700));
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
  const logout = async () => { await post('/api/admin/logout'); cookie = ''; };
  try {
    /* 1. 휴대폰 없는 마스터: 비밀번호만으로 로그인 (안내 문구) → 금고 만들기 */
    await logout();
    let r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    eq(r.status, 200); ok(!r.body.otp && /인증 없이 로그인/.test(r.body.notice), '2단계 인증 없으면 인증 없이 로그인 + 안내');
    const setup = await post('/api/admin/vault/setup', { mode: 'login' });
    eq(setup.status, 200);
    let st = (await call('/api/admin/vault/status')).body;
    eq(st.vaultMode, 'login', '로그인 휴대폰 인증 방식'); eq(st.unlocked, true, '만든 접속은 열림');
    ok(fs.existsSync(keyFile), '서버 열쇠는 DB와 다른 파일(data/vault.key)');
    await flush(); ok(!fileText().includes(fs.readFileSync(keyFile, 'utf8').trim()), 'DB 안에 서버 열쇠 없음');

    /* 2. 상담 접수 → DB 에는 암호문만 */
    const q = await post('/api/inquiries', { name: '최로그', phone: '010-5151-6262', region: '인천 연수구', message: '아버지 상담', agree: true });
    eq(q.status, 200);
    await flush(); let f = fileText();
    ok(!f.includes('최로그') && !f.includes('5151-6262') && !f.includes('연수구'), 'DB에 평문 없음');

    /* 3. 휴대폰 인증 없이 들어온 접속은 가린 값 */
    await logout();
    eq((await post('/api/admin/login', { username: 'admin', password: 'admin1234' })).status, 200);
    let iq = (await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no);
    ok(iq.name === '최○그' && iq._locked, '인증 없는 접속은 가린 값');
    const me = (await call('/api/admin/admins')).body.find((a) => a.username === 'admin');
    await put('/api/admin/admins/' + me.id, { phone: '010-9999-1111' });

    /* 4. 휴대폰 등록 후: 비밀번호 → 인증번호 → 로그인, 바로 열림 */
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    eq(r.status, 200); eq(r.body.otp, true, '휴대폰 있으면 인증번호 단계'); eq(r.body.to, '010-****-1111');
    eq((await call('/api/admin/inquiries')).status, 401, '인증번호 전에는 로그인 안 됨');
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, code: r.body.testCode === '000000' ? '111111' : '000000' })).status, 400, '틀린 인증번호');
    const v = await post('/api/admin/login/verify', { ticket: r.body.ticket, code: r.body.testCode });
    eq(v.status, 200); eq(v.body.piiOpen, true, '휴대폰 인증 로그인 → 개인정보 열림');
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, code: r.body.testCode })).status, 400, '같은 인증번호 재사용 불가');
    iq = (await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no);
    eq(iq.name, '최로그', '원문으로 보임'); eq(iq.phone, '010-5151-6262');
    r = await put('/api/admin/inquiries/' + iq.id, { region: '인천 남동구 새주소' });
    eq(r.body.region, '인천 남동구 새주소');
    await flush(); f = fileText(); ok(!f.includes('남동구') && !f.includes('최로그'), '고친 내용도 암호화 저장');
    ok(JSON.stringify((await call('/api/admin/activity')).body).includes('휴대폰 인증'), '로그인 기록에 휴대폰 인증');

    /* 5. 다른 직원: 같은 방식 · 권한 */
    eq((await post('/api/admin/admins', { username: 'l_staff', password: 'pw-1234', name: '직원', role: 'staff', perms: ['inquiries'], phone: '010-2222-3333' })).status, 200);
    await logout();
    r = await post('/api/admin/login', { username: 'l_staff', password: 'pw-1234' });
    eq(r.body.to, '010-****-3333', '본인 번호로만');
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, code: r.body.testCode })).body.piiOpen, true);
    eq((await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no).name, '최로그', '직원도 휴대폰 인증 후 열람');
    eq((await post('/api/admin/vault/mode', { mode: 'usb' })).status, 403, '방식 바꾸기는 마스터만');
    eq((await post('/api/admin/vault/lock')).status, 403, '모두 잠그기는 마스터만');

    /* 6. 로그아웃하면 잠김 (새 접속 + 인증 없음 = 가림) · 모두 잠그기 후 휴대폰으로 다시 열기 */
    const old = cookie; await logout();
    cookie = old; eq((await call('/api/admin/inquiries')).status, 401, '로그아웃한 접속은 못 씀');
    cookie = '';
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    await post('/api/admin/login/verify', { ticket: r.body.ticket, code: r.body.testCode });
    eq((await post('/api/admin/vault/lock')).status, 200);
    ok((await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no)._locked, '모두 잠그기 → 가림');
    const k = await post('/api/admin/vault/key', {});
    eq(k.status, 200, '휴대폰 인증만으로 다시 열기');
    eq((await post('/api/admin/vault/verify', { code: k.body.testCode })).body.mode, 'login');
    eq((await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no).name, '최로그');

    /* 7. USB 방식으로 바꾸면 휴대폰 인증 로그인만으로는 안 열림 → 다시 되돌리기 */
    eq((await post('/api/admin/vault/mode', { mode: 'usb' })).status, 200);
    await flush(); ok(!JSON.parse(fileText()).vault.wrapServer, 'USB 방식: 서버 보관 열쇠 지움');
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, code: r.body.testCode })).body.piiOpen, false, 'USB 방식에선 로그인만으로 안 열림');
    const o = await post('/api/admin/vault/key', { key: setup.body.secretKey });
    await post('/api/admin/vault/verify', { code: o.body.testCode });
    eq((await post('/api/admin/vault/mode', { mode: 'login' })).status, 200, '되돌리기 (데이터 그대로)');
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, code: r.body.testCode })).body.piiOpen, true);
    eq((await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no).name, '최로그', '되돌린 뒤에도 같은 데이터');

    /* 7-1. 구글 OTP (무료 인증 앱) */
    const T = require('../totp');
    if (Date.now() % 30000 > 22000) await new Promise((res) => setTimeout(res, 30000 - (Date.now() % 30000) + 200)); // 30초 경계에 걸리지 않게
    let ts = await post('/api/admin/totp/setup');
    eq(ts.status, 200); ok(/^otpauth:\/\/totp\//.test(ts.body.uri), 'QR 주소');
    const sec = ts.body.secret.replace(/\s/g, '');
    eq((await post('/api/admin/totp/enable', { code: '000000' === T.codeAt(sec, T.stepNow()) ? '111111' : '000000' })).status, 400, '틀린 숫자로는 등록 안 됨');
    eq((await post('/api/admin/totp/enable', { code: T.codeAt(sec, T.stepNow()) })).status, 200, '구글 OTP 등록');
    await flush(); ok(!fileText().includes(sec), '구글 OTP 비밀값은 암호화 저장');
    ok((await call('/api/admin/admins')).body.find((a) => a.username === 'admin').totpOn && !JSON.stringify((await call('/api/admin/admins')).body).includes('"secret"'), '목록엔 켜짐 여부만');
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    eq(r.body.method, 'totp', '로그인 2단계가 구글 OTP로'); eq(r.body.canSms, true);
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, code: T.codeAt(sec, T.stepNow()) })).status, 400, '등록 때 쓴 숫자 재사용 불가');
    const v2 = await post('/api/admin/login/verify', { ticket: r.body.ticket, code: T.codeAt(sec, T.stepNow() + 1) });
    eq(v2.status, 200); eq(v2.body.piiOpen, true, '구글 OTP 로그인 → 개인정보 열림');
    ok(JSON.stringify((await call('/api/admin/activity')).body).includes('구글 OTP'), '기록에 구글 OTP');
    // 앱을 못 쓸 때 문자로
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    const sm = await post('/api/admin/login/sms', { ticket: r.body.ticket });
    eq(sm.status, 200); eq(sm.body.to, '010-****-1111');
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, code: sm.body.testCode })).body.piiOpen, true, '문자로 대신 로그인');
    // 마스터가 직원 구글 OTP 초기화
    const stf = (await call('/api/admin/admins')).body.find((a) => a.username === 'l_staff');
    eq((await call('/api/admin/admins/' + stf.id + '/totp', { method: 'DELETE' })).status, 200, '마스터 초기화');
    eq((await put('/api/admin/admins/' + stf.id, { totp: { on: true, secret: 'x' } })).status, 200);
    ok(!(await call('/api/admin/admins')).body.find((a) => a.username === 'l_staff').totpOn, '화면에서 totp 값을 넣어도 무시');

    /* 7-2. 무활동 자동 로그아웃 (점검에선 2.5초) · 화면의 자동 확인 요청(X-Bg)은 활동으로 안 침 */
    process.env.ADMIN_IDLE_MS = '2500'; // 점검용: 무활동 자동 로그아웃을 2.5초로
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    const sms2 = await post('/api/admin/login/sms', { ticket: r.body.ticket });
    await post('/api/admin/login/verify', { ticket: r.body.ticket, code: sms2.body.testCode });
    await new Promise((res) => setTimeout(res, 1500));
    eq((await call('/api/admin/session')).body.loggedIn, true, '활동 중엔 유지');
    await new Promise((res) => setTimeout(res, 1500));
    const bt = await call('/api/admin/vault/beat', { method: 'POST', headers: { 'X-Bg': '1' } }); eq(bt.status, 200, '자동 확인 요청 ' + JSON.stringify(bt.body));
    await new Promise((res) => setTimeout(res, 1500));
    const idle = await call('/api/admin/inquiries');
    eq(idle.status, 401, '무활동 시간이 지나면 자동 로그아웃'); eq(idle.body.idle, true);
    eq((await call('/api/admin/session')).body.loggedIn, false, '세션도 끝남');
    delete process.env.ADMIN_IDLE_MS;

    /* 7-3. VPN 접속 제한: 허용 주소에서만 관리자 화면·API, 홈페이지는 그대로 */
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    await post('/api/admin/login/verify', { ticket: r.body.ticket, code: T.codeAt(sec, T.stepNow() + 1) === T.codeAt(sec, T.stepNow()) ? '' : T.codeAt(sec, T.stepNow() + 1) });
    if (!(await call('/api/admin/session')).body.loggedIn) { const s3 = await post('/api/admin/login/sms', { ticket: r.body.ticket }); await post('/api/admin/login/verify', { ticket: r.body.ticket, code: s3.body.testCode }); }
    let ac = await call('/api/admin/access');
    eq(ac.status, 200); ok(/127\.0\.0\.1/.test(ac.body.myIp), '내 접속 주소 표시');
    eq((await call('/api/admin/access', { method: 'PUT', body: JSON.stringify({ on: true, allow: '10.8.0.0/24' }) })).status, 400, '내 주소가 목록에 없으면 켜지지 않음(스스로 잠김 방지)');
    eq((await call('/api/admin/access', { method: 'PUT', body: JSON.stringify({ on: true, allow: 'abc' }) })).status, 400, '틀린 주소 형식');
    eq((await call('/api/admin/access', { method: 'PUT', body: JSON.stringify({ on: true, allow: '10.8.0.0/24\n127.0.0.1' }) })).status, 200, 'VPN 주소 + 내 주소로 켜기');
    eq((await call('/api/admin/access')).body.on, true);
    // 다른 주소(127.0.0.2)에서 들어오는 요청 = VPN 밖
    const http = require('http'); const port = srv.address().port;
    const from = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((res, rej) => {
      const rq = http.request({ host: '127.0.0.1', port, path: p, method, localAddress: '127.0.0.2', headers: { 'Content-Type': 'application/json', ...headers } }, (rs) => { let d = ''; rs.on('data', (x) => (d += x)); rs.on('end', () => res({ status: rs.statusCode, text: d })); });
      rq.on('error', rej); if (body) rq.write(body); rq.end();
    });
    const r6 = await from('/api/admin/inquiries', { headers: { cookie } });
    eq(r6.status, 403, '허용 안 된 주소에선 관리자 API 차단'); eq(JSON.parse(r6.text).vpn, true);
    const h6 = await from('/admin/'); eq(h6.status, 403, '관리자 화면도 차단'); ok(h6.text.includes('VPN'), 'VPN 안내 화면'); ok(h6.text.includes('play.google.com/store/apps/details?id=com.wireguard.android') && h6.text.includes('여러 기기') && !h6.text.includes('<!--BLOCK-->'), '기기별 VPN 앱 설치 안내');
    eq((await from('/')).status, 200, '홈페이지는 누구나');
    eq((await from('/api/inquiries', { method: 'POST', body: JSON.stringify({ name: '외부', phone: '010-1212-3434', agree: true }) })).status, 200, '상담 접수는 누구나');
    eq((await from('/api/admin/inquiries', { headers: { cookie, 'X-Forwarded-For': '127.0.0.1' } })).status, 403, '주소 위조(X-Forwarded-For)로는 못 뚫음');
    eq((await call('/api/admin/access', { method: 'PUT', body: JSON.stringify({ on: false, allow: '10.8.0.0/24' }) })).status, 200, '끄기');
    eq((await from('/api/admin/inquiries', { headers: { cookie } })).status, 200, '끄면 다시 열림');
    eq((await call('/api/admin/access', { method: 'PUT', body: JSON.stringify({ on: false }) })).status, 200);

    /* 7-4. USB 방식으로 바꾸면 OTP 대신 USB 열쇠 파일로 로그인 */
    const kf = await post('/api/admin/vault/keys', { adminId: (await call('/api/admin/admins')).body.find((a) => a.username === 'admin').id, label: 'PC USB' });
    eq(kf.status, 200);
    eq((await post('/api/admin/vault/mode', { mode: 'usb' })).status, 200);
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    eq(r.body.method, 'usb', 'USB 방식: 2단계가 USB 열쇠로 (OTP 안 물음)');
    eq((await post('/api/admin/login/verify', { ticket: r.body.ticket, file: { ...kf.body.file, secret: Buffer.alloc(32, 7).toString('base64') } })).status, 400, '가짜 열쇠 파일 거절');
    const vu = await post('/api/admin/login/verify', { ticket: r.body.ticket, file: kf.body.file, presence: true });
    eq(vu.status, 200); eq(vu.body.piiOpen, true, 'USB로 로그인 → 개인정보 열림');
    eq((await call('/api/admin/inquiries')).body.find((x) => x.no === q.body.no).name, '최로그');
    // 열쇠가 없는 직원은 OTP/문자로 로그인하되 개인정보는 잠김
    await logout();
    r = await post('/api/admin/login', { username: 'l_staff', password: 'pw-1234' });
    ok(r.body.method !== 'usb', '열쇠 없는 직원은 USB 단계 없음');
    // 다시 구글 OTP 방식으로
    await logout();
    r = await post('/api/admin/login', { username: 'admin', password: 'admin1234' });
    await post('/api/admin/login/verify', { ticket: r.body.ticket, file: kf.body.file });
    eq((await post('/api/admin/vault/mode', { mode: 'login' })).status, 200, 'OTP 방식으로 되돌리기');

    /* 8. 비밀번호 10번 틀리면 잠시 막힘 */
    await logout();
    for (let i = 0; i < 10; i++) await post('/api/admin/login', { username: 'l_staff', password: 'wrong' });
    eq((await post('/api/admin/login', { username: 'l_staff', password: 'pw-1234' })).status, 429, '10번 틀리면 10분 막힘');

    console.log(`✅ 로그인 휴대폰 인증 금고 점검 ${passed}건 통과`);
  } catch (e) {
    console.error('❌ 로그인 휴대폰 인증 금고 점검 실패:', e.message);
    process.exitCode = 1;
  } finally {
    srv.close();
    setTimeout(() => {
      if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
      if (fs.existsSync(keyFile)) fs.rmSync(keyFile);
      if (had) fs.copyFileSync(path.join(tmp, 'db.json'), dbFile);
      if (hadKey) fs.copyFileSync(path.join(tmp, 'vault.key'), keyFile);
      process.exit(process.exitCode || 0);
    }, 1200);
  }
});
