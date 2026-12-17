/* 자동 점검: 회사소개 · 장례 상품 4종 · 헬스플러스 가입 · 이노페이 결제 승인 흐름
 * 이노페이 서버는 실제로 부르지 않고, 승인 API 응답을 흉내 내서 확인합니다. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
process.env.PORT = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '3pm-'));
const dbFile = path.join(__dirname, '..', 'data', 'db.json');
const had = fs.existsSync(dbFile);
if (had) fs.copyFileSync(dbFile, path.join(tmp, 'db.json'));
if (had) fs.rmSync(dbFile);

// 이노페이 승인 API 흉내 (같은 프로세스의 fetch 를 가로챔)
const realFetch = global.fetch;
let pgReply = null; const pgCalls = [];
global.fetch = async (url, opt = {}) => {
  if (String(url).startsWith('https://api.innopay.co.kr/')) {
    pgCalls.push({ url: String(url), headers: opt.headers, body: JSON.parse(opt.body) });
    return new Response(JSON.stringify(pgReply(JSON.parse(opt.body))), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  return realFetch(url, opt);
};

const app = require('../server');
const PAGE_TPL = require('../public/js/page-templates.js');
const KEY = 'MERCHANT_KEY_PLAINTEXT_9f3a';
let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; };
const eq = (a, b, msg) => { assert.equal(a, b, msg); passed++; };

const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}`;
  let cookie = '';
  const call = async (p, opt = {}) => {
    const r = await realFetch(base + p, { redirect: 'manual', ...opt, headers: { 'Content-Type': 'application/json', cookie, ...(opt.headers || {}) } });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, location: r.headers.get('location'), body: await r.json().catch(() => null) };
  };
  const person = (o = {}) => ({ name: '김가입', phone: '010-2345-6789', birth: '19600101', gender: '여', email: 'join@example.com', zip: '04519', address: '서울 중구 세종대로21길 30', addressDetail: '1층', agrees: { terms: true, privacy: true, marketing: false }, ...o });
  // 이노페이가 returnUrl 로 보내는 것과 같은 form POST
  const pgReturn = (fields) => realFetch(base + '/api/membership/pay/return', { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString() });

  try {
    /* 1. 회사소개 페이지 (CEO 인사말 · BI) */
    const about = await call('/api/pages/about');
    eq(about.status, 200, '회사소개 페이지');
    eq(about.body.template, 'about');
    ok(about.body.ceoText.includes("'준비된 3일' '정직한 3일' '존엄한 3일'"), 'CEO 인사말 원문');
    ok(about.body.ceoPhoto.endsWith('/ceo.jpg') && about.body.biColors.length === 2, 'CEO 사진 · BI 색상');
    const html = PAGE_TPL.render(about.body, { asset: (u) => u });
    ok(html.includes('data-ab-tab="ceo"') && html.includes('data-ab-tab="bi"'), 'CEO / BI 탭');
    ok(html.includes('PANTONE 1797 C') && html.includes('헬스조선 대표이사 임호준 올림'), 'BI 색상 · 맺음말');
    ok(!/undefined|NaN/.test(html), '빈 값 없음');
    ok(!PAGE_TPL.render({ ...about.body, ceoText: '<script>alert(1)</script>' }, { asset: (u) => u }).includes('<script>alert'), '인사말 HTML 차단');

    /* 2. 장례 상품 4종 */
    const site = await call('/api/site');
    const ps = site.body.products;
    eq(ps.map((p) => p.name).join(','), '존엄한 380,정직한 259,준비된 199,알뜰한 150', '상품 4종 순서');
    eq(ps[0].price, 3800000); eq(ps[0].memberPrice, 3500000);
    eq(ps[1].memberPrice, 2440000); eq(ps[2].memberPrice, 1890000); eq(ps[3].memberPrice, 0, '알뜰한150 회원가 없음');
    ok(ps.every((p) => p.items.reduce((s, i) => s + i.price, 0) === p.price), '정산 항목 합계 = 상품 금액');
    ok(ps[0].components.some((c) => c.category === '헌화' && c.spec === '헌화꽃 50송이'), '존엄한380 헌화');
    ok(ps.every((p) => p.components.filter((c) => c.image).every((c) => fs.existsSync(path.join(__dirname, '..', 'public', c.image)))), '구성품 사진 파일');
    eq(site.body.content.products.features.length, 4, '특징 4가지');
    ok(site.body.menus.some((m) => m.label === '헬스플러스' && m.target === 'membership'), '헬스플러스 메뉴');
    ok(site.body.menus.some((m) => m.id === 'm1a' && m.type === 'page' && m.target === 'about'), '회사소개 메뉴 → 페이지');
    const mem = await call('/api/pages/membership');
    eq(mem.body.template, 'membership'); eq(mem.body.guides.length, 4, '멤버십 사용 설명서 4개');

    /* 3. 가입 화면 설정 (결제 연결 전) */
    const cfg = await call('/api/membership/config');
    eq(cfg.body.fee, 100000); eq(cfg.body.payReady, false);
    eq(cfg.body.agreements.map((a) => a.key + (a.required ? '!' : '')).join(','), 'terms!,privacy!,marketing', '동의 항목');
    ok(cfg.body.agreements[0].text.startsWith('제1조 목적') && cfg.body.agreements[1].text.includes('㈜인피니소프트'), '약관 원문');

    /* 4. 가입 신청 검사 */
    eq((await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ agrees: { terms: true } })) })).status, 400, '필수 동의 없으면 거절');
    eq((await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ phone: '123' })) })).status, 400, '휴대폰 형식');
    eq((await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ birth: '600101' })) })).status, 400, '생년월일 형식');
    eq((await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ email: 'x' })) })).status, 400, '이메일 형식');
    const pend = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ name: '박결제전' })) });
    eq(pend.status, 200); eq(pend.body.pending, true, '결제 미연결 → 신청(결제 전)');
    const pr = await call('/api/membership/orders/' + pend.body.moid);
    eq(pr.body.status, '신청(결제 전)'); ok(!pr.body.name.includes('결제전'), '결과 화면 이름 가림');

    /* 5. 관리자: 권한 · 결제 설정 (MerchantKey 암호화) */
    eq((await call('/api/admin/members')).status, 401, '로그인 전 회원 목록 차단');
    eq((await call('/api/admin/membership')).status, 401);
    eq((await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin1234' }) })).status, 200);
    const mlist = await call('/api/admin/members');
    ok(mlist.body.some((m) => m.name === '박결제전' && m.status === '결제 전'), '결제 전 신청이 회원 목록에');
    const put = await call('/api/admin/membership', { method: 'PUT', body: JSON.stringify({ pg: { enabled: true, mode: 'test', mid: 'testpay01m', merchantKey: KEY } }) });
    eq(put.status, 200); eq(put.body.payReady, true, '결제 연결됨'); eq(put.body.pg.merchantKey, '●●●●●●●●', 'MerchantKey 가려서 보여줌');
    ok(!fs.readFileSync(dbFile, 'utf8').includes(KEY), 'MerchantKey 평문 저장 안 함');
    await call('/api/admin/membership', { method: 'PUT', body: JSON.stringify({ pg: { merchantKey: '●●●●●●●●' } }) });
    eq((await call('/api/membership/config')).body.payReady, true, '가린 값 그대로 저장해도 키 유지');
    eq((await call('/api/admin/membership', { method: 'PUT', body: JSON.stringify({ pg: { apiUrl: 'https://evil.example.com/pay' } }) })).body.pg.apiUrl, '', '승인 주소는 이노페이 도메인만');

    /* 6. 결제창 정보: 금액은 서버가 정함 */
    const ord = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ amt: 1, fee: 1 })) });
    eq(ord.status, 200); eq(ord.body.pay.amt, 100000, '화면에서 보낸 금액 무시'); eq(ord.body.pay.mid, 'testpay01m');
    ok(ord.body.pay.returnUrl.endsWith('/api/membership/pay/return') && ord.body.sdk === 'https://pg.innopay.co.kr/tpay/js/innopay.js', 'returnUrl · SDK');
    ok(!JSON.stringify(ord.body).includes(KEY), 'MerchantKey 는 화면에 안 보냄');
    const moid = ord.body.moid;

    /* 7. 승인 — 금액이 다르면 거절 */
    pgReply = (b) => ({ success: true, data: { tid: b.tid, moid: b.moid, amt: 1000, status: '0' } });
    let r = await pgReturn({ tid: 'T1', moid, paymentToken: 'PT1' });
    eq(r.status, 303); ok(r.headers.get('location').includes('result=fail'), '금액 다르면 실패');
    eq((await call('/api/membership/orders/' + moid)).body.status, '결제실패');

    /* 8. 승인 — 토큰 없으면 승인 요청하지 않음 */
    const n0 = pgCalls.length;
    const ord2 = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ name: '이승인' })) });
    r = await pgReturn({ moid: ord2.body.moid, resultCode: '9999', resultMsg: '사용자 취소' });
    ok(r.headers.get('location').includes('result=fail') && new URLSearchParams(r.headers.get('location').split('?')[1]).get('msg') === '사용자 취소', '인증 취소 안내');
    eq(pgCalls.length, n0, '토큰 없으면 승인 API 안 부름');

    /* 9. 승인 성공 → 회원 등록 */
    const ord3 = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ name: '최정상', agrees: { terms: true, privacy: true, marketing: true } })) });
    pgReply = (b) => ({ success: true, data: { tid: b.tid, moid: b.moid, amt: b.amt, status: '0', authNum: '30012345', approvedAt: '2026-12-17T10:00:00+09:00', payMethod: 'CARD', card: { fnName: '신한카드' }, receiptUrl: 'https://pg.innopay.co.kr/receipt/T3' } });
    r = await pgReturn({ tid: 'T3', moid: ord3.body.moid, paymentToken: 'PT3' });
    ok(r.headers.get('location').endsWith('/join.html?done=' + ord3.body.moid), '완료 화면으로 이동');
    const call3 = pgCalls[pgCalls.length - 1];
    eq(call3.url, 'https://api.innopay.co.kr/v1/transactions/pay');
    eq(call3.headers['Payment-Token'], 'PT3'); eq(call3.headers['Merchant-Key'], KEY, '승인 요청에 복호화한 MerchantKey');
    eq(call3.body.amt, 100000); eq(call3.body.mid, 'testpay01m'); eq(call3.body.tid, 'T3');
    const done = await call('/api/membership/orders/' + ord3.body.moid);
    eq(done.body.status, '결제완료'); eq(done.body.receiptUrl, 'https://pg.innopay.co.kr/receipt/T3');
    const m3 = (await call('/api/admin/members')).body.find((m) => m.moid === ord3.body.moid);
    ok(m3 && m3.status === '정상' && m3.authNum === '30012345' && m3.cardName === '신한카드' && m3.marketing === true, '회원 등록 · 결제 정보');
    eq(m3.phone, '010-2345-6789'); eq(m3.birth, '1960-01-01');
    // 같은 결과가 한 번 더 와도 회원이 두 번 생기지 않음
    await pgReturn({ tid: 'T3', moid: ord3.body.moid, paymentToken: 'PT3' });
    eq((await call('/api/admin/members')).body.filter((m) => m.moid === ord3.body.moid).length, 1, '중복 등록 없음');
    eq((await pgReturn({ tid: 'T', moid: 'NOPE', paymentToken: 'x' })).headers.get('location').includes('result=fail'), true, '없는 주문');

    /* 10. 일반 관리자 권한 */
    const staff = await call('/api/admin/admins', { method: 'POST', body: JSON.stringify({ username: 'memtest', password: 'pw-1234', name: '테스트', role: 'staff', perms: ['posts'] }) });
    eq(staff.status, 200);
    await call('/api/admin/logout', { method: 'POST' }); cookie = '';
    eq((await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: 'memtest', password: 'pw-1234' }) })).status, 200);
    eq((await call('/api/admin/members')).status, 403, '권한 없으면 회원 목록 차단');
    eq((await call('/api/admin/membership', { method: 'PUT', body: JSON.stringify({ fee: 1 }) })).status, 403, '권한 없으면 가입비 수정 차단');

    /* 11. 페이지 · 이미지 파일 */
    for (const f of ['join.html', 'js/join.js', 'js/page-templates.js', 'img/about/ceo.jpg', 'img/membership/hero.png', 'img/products/coffin.jpg']) eq((await realFetch(base + '/' + f)).status, 200, f);

    console.log(`✅ 회사소개·상품·헬스플러스 가입/결제 점검 ${passed}건 통과`);
  } catch (e) {
    console.error('❌ 점검 실패:', e.message);
    process.exitCode = 1;
  } finally {
    srv.close();
    if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
    if (had) fs.copyFileSync(path.join(tmp, 'db.json'), dbFile);
    setTimeout(() => process.exit(process.exitCode || 0), 200);
  }
});
