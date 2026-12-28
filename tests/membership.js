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
let pgReply = null; const pgCalls = []; const testCalls = []; let sdkUp = true;
global.fetch = async (url, opt = {}) => {
  if (String(url).startsWith('https://pg.innopay.co.kr/')) return new Response('/* innopay sdk */', { status: sdkUp ? 200 : 503 });
  if (String(url).startsWith('https://api.innopay.co.kr/')) {
    if (opt.headers && opt.headers['Payment-Token'] === 'CONNTEST') {
      testCalls.push({ headers: opt.headers, body: JSON.parse(opt.body) });
      const good = opt.headers['Merchant-Key'] === KEY;
      return new Response(JSON.stringify(good ? { success: false, code: 'T001', message: '거래 정보가 존재하지 않습니다.' } : { success: false, code: 'A002', message: 'Merchant-Key 인증에 실패했습니다.' }), { status: good ? 400 : 401, headers: { 'Content-Type': 'application/json' } });
    }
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
  const backUrl = async (r) => { const t = await r.text(); const m = t.match(/replace\(("[^"]*")\)/); return m ? JSON.parse(m[1]) : ''; };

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
    /* 5-1. 결제 모듈: 마스터 · 연결 테스트를 통과해야만 켜짐 */
    eq((await call('/api/admin/pg/enable', { method: 'POST', body: JSON.stringify({ enabled: true }) })).status, 400, '테스트 전에는 켤 수 없음');
    eq((await call('/api/admin/membership', { method: 'PUT', body: JSON.stringify({ pg: { enabled: true, mid: 'x', merchantKey: 'y' } }) })).status, 200);
    eq((await call('/api/membership/config')).body.payReady, false, '가입 설정 화면으로는 결제 모듈을 못 바꿈');
    let t = await call('/api/admin/pg/test', { method: 'POST', body: JSON.stringify({ mode: 'test', mid: 'testpay01m', merchantKey: 'WRONG_KEY_123456', activate: true }) });
    eq(t.body.ok, false, '틀린 키는 연결 실패'); eq(t.body.enabled, false); ok(/거부/.test(t.body.verified.steps[2].msg), '실패 이유 표시');
    eq(testCalls[0].body.amt, 0, '연결 테스트는 0원 가짜 거래'); ok(testCalls[0].body.tid.startsWith('CONNTEST'), '가짜 거래번호');
    await new Promise((r) => setTimeout(r, 3100));
    sdkUp = false;
    t = await call('/api/admin/pg/test', { method: 'POST', body: JSON.stringify({ merchantKey: KEY }) });
    eq(t.body.verified.steps[1].ok, true, '서버에서 결제창 스크립트가 막혀도(이노페이는 브라우저에만 내려줌) 주소 형식이 맞으면 통과'); ok(/브라우저/.test(t.body.verified.steps[1].msg), '내 브라우저로 확인 안내'); sdkUp = true;
    await new Promise((r) => setTimeout(r, 3100));
    t = await call('/api/admin/pg/test', { method: 'POST', body: JSON.stringify({ merchantKey: '●●●●●●●●' }) });
    eq(t.body.ok, true, '맞는 키는 연결 확인'); eq(t.body.enabled, false, '테스트만 하면 아직 꺼짐'); eq(t.body.verifiedNow, true);
    eq(t.body.merchantKey, '●●●●●●●●', 'MerchantKey 가려서 보여줌');
    let en = await call('/api/admin/pg/enable', { method: 'POST', body: JSON.stringify({ enabled: true }) });
    eq(en.body.payReady, true, '테스트 통과 후 사용 켜기');
    ok(!fs.readFileSync(dbFile, 'utf8').includes(KEY), 'MerchantKey 평문 저장 안 함');
    await call('/api/admin/pg', { method: 'PUT', body: JSON.stringify({ merchantKey: '●●●●●●●●' }) });
    eq((await call('/api/membership/config')).body.payReady, true, '가린 값 그대로 저장해도 키·사용 유지');
    eq((await call('/api/admin/pg', { method: 'PUT', body: JSON.stringify({ apiUrl: 'https://evil.example.com/pay' }) })).body.apiUrl, 'https://api.innopay.co.kr/v1/transactions/pay', '승인 주소는 이노페이 도메인만');
    eq((await call('/api/admin/pg', { method: 'PUT', body: JSON.stringify({ mid: '애드버토리얼 · 1칼럼' }) })).status, 400, '한글·공백 MID 거절 (자동완성 방지)');
    const chg = await call('/api/admin/pg', { method: 'PUT', body: JSON.stringify({ merchantKey: 'ANOTHER_KEY_77777' }) });
    eq(chg.body.enabled, false, '키를 바꾸면 결제 자동으로 꺼짐'); eq(chg.body.verifiedNow, false, '다시 테스트 필요');
    eq((await call('/api/admin/pg/enable', { method: 'POST', body: JSON.stringify({ enabled: true }) })).status, 400, '바뀐 키로는 바로 못 켬');
    await new Promise((r) => setTimeout(r, 3100));
    t = await call('/api/admin/pg/test', { method: 'POST', body: JSON.stringify({ mode: 'test', mid: 'testpay01m', merchantKey: KEY, activate: true }) });
    eq(t.body.ok && t.body.payReady, true, '연결 테스트 후 사용 켜기 한 번에');
    const act = (await call('/api/admin/activity')).body; const actText = JSON.stringify(act);
    ok(/결제 모듈/.test(actText) && !actText.includes(KEY), '활동 기록에 남고 키는 안 남음');

    /* 6. 결제창 정보: 금액은 서버가 정함 */
    const ord = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ amt: 1, fee: 1 })) });
    eq(ord.status, 200); eq(ord.body.pay.amt, 100000, '화면에서 보낸 금액 무시'); eq(ord.body.pay.mid, 'testpay01m');
    ok(ord.body.pay.returnUrl.endsWith('/api/membership/pay/return') && ord.body.sdk === 'https://pg.innopay.co.kr/tpay/js/v1/innopay.js', 'returnUrl · SDK');
    ok(!JSON.stringify(ord.body).includes(KEY), 'MerchantKey 는 화면에 안 보냄');
    const moid = ord.body.moid;

    /* 7. 승인 — 금액이 다르면 거절 */
    pgReply = (b) => ({ success: true, data: { tid: b.tid, moid: b.moid, amt: 1000, status: '0' } });
    let r = await pgReturn({ tid: 'T1', moid, paymentToken: 'PT1' });
    eq(r.status, 200); ok((await backUrl(r)).includes('result=fail'), '금액 다르면 실패');
    eq((await call('/api/membership/orders/' + moid)).body.status, '결제실패');

    /* 8. 승인 — 토큰 없으면 승인 요청하지 않음 */
    const n0 = pgCalls.length;
    const ord2 = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ name: '이승인' })) });
    r = await pgReturn({ moid: ord2.body.moid, resultCode: '9999', resultMsg: '사용자 취소' });
    { const u = await backUrl(r); ok(u.includes('result=fail') && new URLSearchParams(u.split('?')[1]).get('msg') === '사용자 취소', '인증 취소 안내'); }
    eq(pgCalls.length, n0, '토큰 없으면 승인 API 안 부름');

    /* 9. 승인 성공 → 회원 등록 */
    const ord3 = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ name: '최정상', agrees: { terms: true, privacy: true, marketing: true } })) });
    pgReply = (b) => ({ success: true, data: { tid: b.tid, moid: b.moid, amt: b.amt, status: '0', authNum: '30012345', approvedAt: '2026-12-17T10:00:00+09:00', payMethod: 'CARD', card: { fnName: '신한카드' }, receiptUrl: 'https://pg.innopay.co.kr/receipt/T3' } });
    r = await pgReturn({ tid: 'T3', moid: ord3.body.moid, paymentToken: 'PT3' });
    ok((await backUrl(r)).endsWith('/join.html?done=' + ord3.body.moid), '완료 화면으로 이동');
    const call3 = pgCalls[pgCalls.length - 1];
    eq(call3.url, 'https://api.innopay.co.kr/v1/transactions/pay');
    eq(call3.headers['Payment-Token'], 'PT3'); eq(call3.headers['Merchant-Key'], KEY, '승인 요청에 복호화한 MerchantKey');
    eq(call3.body.amt, 100000); eq(call3.body.mid, 'testpay01m'); eq(call3.body.tid, 'T3');
    const done = await call('/api/membership/orders/' + ord3.body.moid);
    eq(done.body.status, '결제완료'); eq(done.body.receiptUrl, 'https://pg.innopay.co.kr/receipt/T3');
    const m3 = (await call('/api/admin/members')).body.find((m) => m.moid === ord3.body.moid);
    ok(m3 && m3.status === '정상' && m3.authNum === '30012345' && m3.cardName === '신한카드' && m3.marketing === true, '회원 등록 · 결제 정보');
    { const again = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ name: '최정상', agrees: { terms: true, privacy: true } })) }); eq(again.status, 409, '이미 결제한 번호는 다시 가입 결제 안 됨'); ok(/이미 헬스플러스에 가입/.test(again.body.error), '가입 이력 안내'); }
    { // 수기 결제: '결제 전' 회원 → 정상
      const pre = (await call('/api/admin/members')).body.find((x) => x.status === '결제 전');
      if (pre) {
        eq((await call(`/api/admin/members/${pre.id}/manual-pay`, { method: 'POST', body: JSON.stringify({ amount: 100000 }) })).status, 400, '결제 방법 필수');
        const mp = await call(`/api/admin/members/${pre.id}/manual-pay`, { method: 'POST', body: JSON.stringify({ method: '계좌이체', amount: '100,000', paidAt: '2026-12-28', authNum: '홍길동' }) });
        eq(mp.status, 200); eq(mp.body.member.status, '정상', '수기 결제 후 정상'); eq(mp.body.member.fee, 100000);
        eq((await call(`/api/admin/members/${pre.id}/manual-pay`, { method: 'POST', body: JSON.stringify({ method: '현금', amount: 1 }) })).status, 400, '두 번은 안 됨');
      } else ok(true, '결제 전 회원 없음');
    }
    { // 가입 확인: 이름+휴대폰 → 가입 여부·사용 횟수·가입일 · 회원증서 · 상주 연락처
      eq((await call('/api/membership/check', { method: 'POST', body: JSON.stringify({ name: '다른사람', phone: '010-2345-6789' }) })).body.found, false, '이름이 다르면 못 찾음');
      const ck = await call('/api/membership/check', { method: 'POST', body: JSON.stringify({ name: '최정상', phone: '01023456789' }) });
      eq(ck.body.found, true, '이름+휴대폰 맞으면 가입 확인'); ok(ck.body.no && ck.body.joinedAt, '회원번호·가입일'); eq(ck.body.usedCount, 0);
      const kc = await call('/api/membership/check/cert', { method: 'POST', body: JSON.stringify({ token: ck.body.token, via: 'kakao' }) }); ok(/cert\.html\?t=/.test(kc.body.url), '카톡용 회원증서 링크');
      eq((await call('/api/membership/check/mourners', { method: 'POST', body: JSON.stringify({ token: ck.body.token, list: [{ name: '최상주', relation: '아들', phone: '010-5555-1111' }, { name: '', phone: '123' }] }) })).status, 400, '상주 번호 확인');
      const mo = await call('/api/membership/check/mourners', { method: 'POST', body: JSON.stringify({ token: ck.body.token, list: [{ name: '최상주', relation: '아들', phone: '010-5555-1111' }, { name: '최둘째', relation: '딸', phone: '01066662222' }] }) });
      eq(mo.status, 200); eq(mo.body.mournerCount, 2, '상주 연락처 2명 등록'); eq(mo.body.mourners[0].phone, '010-****-1111', '가려서 보여줌');
      eq((await call('/api/membership/check/cert', { method: 'POST', body: JSON.stringify({ token: 'bad', via: 'kakao' }) })).status, 401, '확인 없이 증서 못 받음');
    }
    { const o4 = await call('/api/membership/orders', { method: 'POST', body: JSON.stringify(person({ name: '박실패', phone: '010-7777-1212', agrees: { terms: true, privacy: true } })) }); ok(o4.body.moid && o4.body.sdk, '결제창 정보');
      const fb = await call(`/api/membership/orders/${o4.body.moid}/fallback`, { method: 'POST', body: JSON.stringify({ reason: 'test' }) }); eq(fb.status, 200, '결제창을 못 열면 신청서로 받음'); eq(fb.body.pending, true);
      eq((await call(`/api/membership/orders/${o4.body.moid}/fallback`, { method: 'POST' })).status, 404, '두 번은 안 됨'); }
    eq(m3.phone, '010-2345-6789'); eq(m3.birth, '1960-01-01');
    // 같은 결과가 한 번 더 와도 회원이 두 번 생기지 않음
    await pgReturn({ tid: 'T3', moid: ord3.body.moid, paymentToken: 'PT3' });
    eq((await call('/api/admin/members')).body.filter((m) => m.moid === ord3.body.moid).length, 1, '중복 등록 없음');
    eq((await backUrl(await pgReturn({ tid: 'T', moid: 'NOPE', paymentToken: 'x' }))).includes('result=fail'), true, '없는 주문');
    eq((await backUrl(await realFetch(base + '/api/membership/pay/return?tid=T&moid=NOPE&paymentToken=x', { redirect: 'manual' }))).includes('result=fail'), true, 'GET으로 온 결과도 받음');

    /* 10. 일반 관리자 권한 */
    const staff = await call('/api/admin/admins', { method: 'POST', body: JSON.stringify({ username: 'memtest', password: 'pw-1234', name: '테스트', role: 'staff', perms: ['posts'] }) });
    eq(staff.status, 200);
    await call('/api/admin/logout', { method: 'POST' }); cookie = '';
    eq((await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: 'memtest', password: 'pw-1234' }) })).status, 200);
    eq((await call('/api/admin/members')).status, 403, '권한 없으면 회원 목록 차단');
    eq((await call('/api/admin/membership', { method: 'PUT', body: JSON.stringify({ fee: 1 }) })).status, 403, '권한 없으면 가입비 수정 차단');
    eq((await call('/api/admin/pg')).status, 403, '일반 관리자는 결제 모듈 못 봄');
    eq((await call('/api/admin/pg/test', { method: 'POST', body: JSON.stringify({ mid: 'x' }) })).status, 403, '일반 관리자는 연결 테스트 못 함');

    /* 11. 페이지 · 이미지 파일 */
    for (const f of ['join.html', 'js/join.js', 'js/page-templates.js', 'img/about/ceo.jpg', 'img/membership/hero.png', 'img/products/coffin.jpg']) eq((await realFetch(base + '/' + f)).status, 200, f);

    /* 12. 다른 디자인 적용: 부분 HTML · 전체 HTML · 실행 코드 제거 */
    await call('/api/admin/logout', { method: 'POST' }); cookie = '';
    eq((await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin1234' }) })).status, 200);
    const pages = (await call('/api/admin/pages')).body; const mp = pages.find((x) => x.slug === 'membership');
    const design = '<style>.my-b{color:red}</style><section class="my-b" onclick="alert(1)">새 혜택 디자인<a href="javascript:alert(1)">x</a><script>alert(1)</script><button type="button">탭</button></section>';
    let up = await call('/api/admin/pages/' + mp.id, { method: 'PUT', body: JSON.stringify({ secHtml_benefits: design }) });
    eq(up.status, 200);
    const sh = up.body.secHtml_benefits;
    ok(sh.includes('<style>.my-b{color:red}</style>') && sh.includes('<button'), '디자인용 style·button 은 유지');
    ok(!/onclick|<script|javascript:/i.test(sh), '실행 코드 제거');
    let pubm = (await call('/api/pages/membership')).body;
    let dh = PAGE_TPL.render(pubm, { asset: (u) => u });
    ok(dh.includes('새 혜택 디자인') && dh.includes('data-sec="benefits"') && !dh.includes('mem-benefit-row') && dh.includes('mem-pillars'), '그 부분만 새 디자인, 나머지는 그대로');
    ok(PAGE_TPL.sectionHtml(pubm, 'benefits', { asset: (u) => u }).includes('mem-benefit-row'), '지금 모양 불러오기는 원래 틀 HTML');
    up = await call('/api/admin/pages/' + mp.id, { method: 'PUT', body: JSON.stringify({ htmlMode: true, customHtml: '<div class="whole">전체 새 디자인</div>' }) });
    pubm = (await call('/api/pages/membership')).body; dh = PAGE_TPL.render(pubm, { asset: (u) => u });
    ok(dh.includes('전체 새 디자인') && !dh.includes('mem-hero') && !dh.includes('새 혜택 디자인'), '전체 HTML 모드');
    await call('/api/admin/pages/' + mp.id, { method: 'PUT', body: JSON.stringify({ htmlMode: false, customHtml: '', secHtml_benefits: '' }) });
    pubm = (await call('/api/pages/membership')).body; dh = PAGE_TPL.render(pubm, { asset: (u) => u });
    ok(dh.includes('mem-benefit-row') && dh.includes('mem-hero'), '비우면 원래 모양으로');

    console.log(`✅ 회사소개·상품·헬스플러스 가입/결제 점검 ${passed}건 통과`);
  } catch (e) {
    console.error('❌ 점검 실패:', e.message);
    process.exitCode = 1;
  } finally {
    srv.close();
    // 서버의 지연 저장(save)이 끝난 뒤에 원래 데이터를 되돌림
    setTimeout(() => {
      if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
      if (had) fs.copyFileSync(path.join(tmp, 'db.json'), dbFile);
      process.exit(process.exitCode || 0);
    }, 1200);
  }
});
