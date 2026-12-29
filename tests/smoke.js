/* 자동 점검: 서버를 띄우고 주요 API를 호출합니다. (GitHub Actions에서 실행) */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
process.env.PORT = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '3p-'));
// 테스트용 데이터 폴더를 따로 쓰도록 작업 디렉터리 복사 없이 db 백업/복원
const dbFile = path.join(__dirname, '..', 'data', 'db.json');
const had = fs.existsSync(dbFile) && fs.copyFileSync(dbFile, path.join(tmp, 'db.json')) === undefined;
if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
const app = require('../server');
const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}`;
  let cookie = '';
  const call = async (p, opt = {}) => {
    const r = await fetch(base + p, { ...opt, headers: { 'Content-Type': 'application/json', cookie, ...(opt.headers || {}) } });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  try {
    const site = await call('/api/site');
    assert.equal(site.status, 200); assert.ok(site.body.products.length >= 4); assert.ok(site.body.menus.length > 0);
    assert.equal((await call('/api/boards/notice')).status, 200);
    assert.equal((await call('/api/pages/privacy')).status, 200);
    const inq = await call('/api/inquiries', { method: 'POST', body: JSON.stringify({ name: '테스트', phone: '010-1234-5678', agree: true }) });
    // 카카오 챗봇 스킬: 상담 접수 · 가입 확인 · 상품 안내 · 보안키
    const sk = (path, params, headers = {}) => fetch(base + '/api/kakao/skill/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ userRequest: { utterance: '상담', user: { id: 'u-test' } }, action: { params } }) });
    const kc = await (await sk('consult', { name: '카톡고객', phone: '010-5555-6666', region: '서울' })).json();
    assert.equal(kc.version, '2.0'); assert.ok(JSON.stringify(kc).includes('접수되었습니다'), '카톡 상담 접수 답');
    assert.ok(JSON.stringify(await (await sk('consult', { name: '김', phone: '123' })).json()).includes('다시 확인'), '잘못된 번호 안내');
    assert.ok(JSON.stringify(await (await sk('member', { name: '없는사람', phone: '010-0000-0001' })).json()).includes('찾지 못했습니다'), '가입 확인: 없음');
    assert.ok(JSON.stringify(await (await sk('products', {})).json()).includes('원'), '상품 안내');
    app.locals.kakao.forceLive(false);
    { const r = JSON.stringify(await (await sk('products', {})).json()); assert.ok(r.includes('견적 상담 전화') && !r.includes('webLink'), '새 사이트 연결 전: 페이지 버튼 숨김'); }
    app.locals.kakao.forceLive(true);
    { const r = JSON.stringify(await (await sk('products', {})).json()); assert.ok(r.includes('webLink'), '새 사이트 연결 후: 페이지 버튼 보임'); }
    const sku = (path, utterance, params = {}) => fetch(base + '/api/kakao/skill/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userRequest: { utterance, user: { id: 'u-' + path } }, action: { params } }) }).then((r) => r.json());
    const kmb = JSON.stringify(await sku('membership', '헬스플러스')); assert.ok(kmb.includes('헬스플러스 멤버십 안내') && kmb.includes('join.html'), '헬스플러스 안내');
    const kco = JSON.stringify(await sku('corporate', '기업 제휴')); assert.ok(kco.includes('기업 장례복지') && kco.includes('partner.html'), '기업 장례복지 안내');
    const kj0 = await sku('jangji', '장지 알려줘'); assert.ok(kj0.template.quickReplies.some((q) => q.messageText === '서울 장지'), '장지: 지역 고르기');
    const kj1 = JSON.stringify(await sku('jangji', '서울 장지')); assert.ok(kj1.includes('용미리') && !kj1.includes('평온의숲'), '장지: 서울만');
    const kj2 = await sku('jangji', '경기 장지'); assert.ok(JSON.stringify(kj2).includes('평온의숲') && kj2.template.outputs.every((o) => !o.textCard || o.textCard.text.length <= 400), '장지: 경기 · 카드 400자 이하');
    assert.ok(JSON.stringify(await sku('jangji', '강원 장지')).includes('따로 찾아'), '장지: 표에 없는 지역');
    assert.ok(JSON.stringify(await sku('corporate-apply', '제휴', { company: '㈜챗봇산업', name: '박담당', phone: '010-7777-8888' })).includes('제휴 문의가 접수'), '제휴 문의 접수');
    assert.ok(JSON.stringify(await sku('corporate-apply', '제휴', { company: '', name: '박', phone: '1' })).includes('다시 확인'), '제휴 문의 잘못된 값');
    assert.ok(JSON.stringify(await sku('jangji-apply', '장지 상담', { name: '장지고객', phone: '010-2222-3333', region: '경기', method: '수목장' })).includes('장지 상담이 접수'), '장지 상담 접수');

    assert.ok(inq.body.ok);
    assert.equal((await call('/api/admin/dashboard')).status, 401);
    assert.equal((await call('/api/admin/geo')).status, 401);
    assert.equal((await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin1234' }) })).status, 200);
    const kinq = (await call('/api/admin/inquiries')).body; assert.ok((Array.isArray(kinq) ? kinq : kinq.items || []).some((x) => x.source === '카카오 챗봇'), '카톡 상담이 상담신청에 저장');
    { const ks = (Array.isArray(kinq) ? kinq : kinq.items || []).filter((x) => x.source === '카카오 챗봇'); assert.ok(ks.some((x) => x.category === '법인제휴'), '카톡 제휴 문의 = 법인제휴'); assert.ok(ks.some((x) => x.type === '장지상담'), '카톡 장지 상담 = 장지상담'); }
    await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ kakaoSkillKey: 'test-skill-key-123456' }) });
    assert.equal((await sk('products', {})).status, 403, '보안키 없으면 거절');
    assert.equal((await sk('products', {}, { 'X-Skill-Key': 'test-skill-key-123456' })).status, 200, '보안키 맞으면 응답');
    assert.ok(!JSON.stringify(await (await fetch(base + '/api/site')).json()).includes('test-skill-key'), '보안키는 공개 설정에 안 나감');
    await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ kakaoSkillKey: '' }) });
    for (const col of ['banners', 'popups', 'products', 'menus', 'boards', 'posts', 'pages', 'inquiries', 'customers', 'funerals']) assert.equal((await call('/api/admin/' + col)).status, 200, col);
    assert.equal((await call('/api/admin/dashboard')).status, 200);
    // 페이지를 숨기면 그 페이지로 가는 메뉴도 빠짐
    const mp = (await call('/api/admin/pages')).body.find((x) => x.slug === 'membership');
    if (mp) {
      await call('/api/admin/pages/' + mp.id, { method: 'PUT', body: JSON.stringify({ ...mp, visible: false }) });
      const site1 = await (await fetch(base + '/api/site')).json();
      assert.ok(!site1.menus.some((m) => m.type === 'page' && m.target === 'membership'), '숨긴 페이지의 메뉴가 빠짐');
      assert.equal((await fetch(base + '/page.html?p=membership')).status, 404);
      await call('/api/admin/pages/' + mp.id, { method: 'PUT', body: JSON.stringify({ ...mp, visible: true }) });
      const site2 = await (await fetch(base + '/api/site')).json();
      assert.ok(site2.menus.some((m) => m.type === 'page' && m.target === 'membership'), '다시 켜면 메뉴도 돌아옴');
    }
    // 고객 한 사람의 상담·행사 이력: 같은 전화번호로 상담·장례·옛 기록이 묶이는지
    const cu = await call('/api/admin/customers', { method: 'POST', body: JSON.stringify({ name: '테스트', phone: '010-1234-5678', status: '상담중', memo: '[2018-03 장례] 고인 옛고인 · 정직한 259' }) });
    assert.equal(cu.status, 200);
    await call('/api/admin/funerals', { method: 'POST', body: JSON.stringify({ memberName: '테스트', memberPhone: '01012345678', deceased: '고인테스트', chiefMourner: '상주테스트', status: '진행중', startDate: '2026-12-01' }) });
const lg = await call(`/api/admin/customers/${cu.body.id}/log`, { method: 'POST', body: JSON.stringify({ text: '첫 통화' }) });
    assert.equal(lg.status, 200); assert.equal(lg.body.logs[0].text, '첫 통화');
    await call(`/api/admin/customers/${cu.body.id}/log`, { method: 'POST', body: JSON.stringify({ text: '두번째 통화' }) });
    const hs = await call(`/api/admin/customers/${cu.body.id}/history`);
    assert.equal(hs.status, 200); assert.equal(hs.body.logs.length, 2, '상담 기록이 쌓임'); assert.equal(hs.body.logs[0].text, '두번째 통화');
    assert.ok(hs.body.inquiries.length >= 1, '같은 번호 상담신청이 묶임'); assert.equal(hs.body.funerals.length, 1, '같은 번호 장례가 묶임');
    assert.equal(hs.body.legacy.length, 1, '옛 장례 요약 줄'); assert.equal(hs.body.state, '장례중');
    assert.equal((await call('/api/admin/customers')).body.find((x) => x.id === cu.body.id).status, '장례중', '장례 등록하면 고객 상태 자동');
    assert.ok((await call('/api/admin/inquiries')).body.filter((x) => x.phone === '010-1234-5678').every((x) => x.status === '장례중'), '장례 등록하면 그 사람의 상담도 장례중');
    const sm = (await call('/api/admin/customers-summary')).body[cu.body.id];
    assert.equal(sm.funerals, 2); assert.equal(sm.state, '장례중'); assert.ok(sm.consults >= 3); assert.match(sm.find, /고인테스트/); assert.equal(sm.lastFuneral, '2026-12');
    const isum = await call('/api/admin/inquiries-summary'); assert.equal(isum.status, 200);
    assert.ok(Object.values(isum.body).some((x) => x.customerId === cu.body.id && x.funerals === 1), '상담 목록에 기존 고객·장례 표시');
    assert.equal((await call(`/api/admin/customers/${cu.body.id}/log`, { method: 'POST', body: JSON.stringify({ text: ' ' }) })).status, 400);
    // 상담 구분: 법인제휴는 구분으로 옮기고 접수 유형은 사전상담, 일반 상담은 일반상담
    const corp = await call('/api/admin/inquiries', { method: 'POST', body: JSON.stringify({ name: '법인', phone: '010-5555-0001', type: '법인제휴' }) });
    assert.equal(corp.body.category, '법인제휴'); assert.equal(corp.body.type, '사전상담');
    const gen = await call('/api/admin/inquiries', { method: 'POST', body: JSON.stringify({ name: '일반', phone: '010-5555-0002', type: '긴급접수' }) });
    { const up = await call('/api/admin/inquiries/' + gen.body.id, { method: 'PUT', body: JSON.stringify({ status: '상담중' }) }); assert.equal(up.status, 200); assert.ok(/^상태 변경: 접수 → 상담중/.test((up.body.logs || [])[0]?.text || ''), '상태가 바뀌면 타임라인 기록이 남음'); }
    { const cp = await call('/api/admin/inquiries/' + corp.body.id + '/partner', { method: 'POST', body: JSON.stringify({ name: '㈜테스트' }) }); assert.equal(cp.status, 200, '법인제휴 상담 → 제휴 법인 등록'); assert.match(cp.body.partner.no, /^CP\d{4}$/); assert.equal(cp.body.inquiry.partnerId, cp.body.partner.id);
      const lg2 = await call('/api/admin/partners/' + cp.body.partner.id + '/log', { method: 'POST', body: JSON.stringify({ text: '계약서 초안 전달' }) }); assert.equal(lg2.body.logs[0].text, '계약서 초안 전달', '처리 내역이 남음');
      const pl = await call('/api/admin/partners'); assert.equal(pl.status, 200); assert.ok(pl.body.some((x) => x.name === '㈜테스트'), '제휴 법인 목록에 보임');
      const np = await call('/api/admin/partners', { method: 'POST', body: JSON.stringify({ name: '㈜직접등록', contactName: '홍담당', contactPhone: '010-3333-4444' }) }); assert.equal(np.status, 200); assert.equal(np.body.status, '협의중'); }
    { await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ ckTopbarOn: false }) }); const st = await call('/api/site'); assert.ok(!st.body.banners.some((b) => /체크리스트|checklist/i.test(`${b.title} ${b.buttonLink || ''}`)), '맨 위 체크리스트 띠만 끄기'); assert.ok(st.body.settings.checklistUrl !== undefined); await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ ckTopbarOn: true }) }); }
    { await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ analyticsIds: 'G-TEST12345\nGTM-ABC1234\n<script>bad</script>', gscVerify: '<meta name="google-site-verification" content="abcDEF_123-x" />' }) });
      const html = await (await fetch(base + '/', { headers: { 'User-Agent': 'Mozilla/5.0 test' } })).text();
      assert.ok(html.includes('gtag/js?id=G-TEST12345') && html.includes("'GTM-ABC1234'"), '분석 태그가 소스에 들어감'); assert.ok(!html.includes('<script>bad'), '형식이 틀린 값은 안 들어감');
      assert.ok(html.includes('name="google-site-verification" content="abcDEF_123-x"'), '서치콘솔 확인 태그');
      const jh = await (await fetch(base + '/join.html', { headers: { 'User-Agent': 'Mozilla/5.0 test' } })).text(); assert.ok(jh.includes('G-TEST12345'), '가입 화면에도 태그');
      const dash = await call('/api/admin/dashboard'); assert.ok(dash.body.visits.today.uv >= 1, '오늘 방문자 수'); assert.ok(dash.body.visits.days.length === 14); assert.equal(typeof dash.body.partners.ending, 'number', '제휴 종료 임박 수'); const vs = await call('/api/admin/visits'); assert.ok(vs.body.days.some((x) => x.uv >= 1 && x.ref && x.ref['바로 방문'] >= 1), '접속 통계 누적·들어온 곳');
      await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ analyticsIds: '', gscVerify: '' }) }); }
    { const cs = (await call('/api/admin/customers')).body[0]; const pd = await call('/api/admin/person?type=customer&id=' + cs.id); assert.equal(pd.status, 200); assert.ok(pd.body.customer && Array.isArray(pd.body.funerals) && Array.isArray(pd.body.inquiries), '고객 한 사람 상세: 회원정보·장례·상담'); assert.equal((await call('/api/admin/person?type=inq&id=nope')).status, 404); }
    { const cx = await call('/api/admin/customers-extra'); assert.equal(cx.status, 200); assert.ok(cx.body.rows.some((r) => r._kind === '비회원'), '고객 DB에 상담만 한 비회원도 보임'); assert.ok(Object.values(cx.body.kinds).every((k) => ['회원', '법인', '헬플'].includes(k)), '고객 구분'); }
    { // 장례: 행사번호 자동, 카드 승인번호는 OTP 접속 때만, 회원 조회(휴대폰)
      const f1 = await call('/api/admin/funerals', { method: 'POST', body: JSON.stringify({ deceased: '고인가', chiefMourner: '상주가', chiefPhone: '010-4444-0001', cardApprovalNo: '12345678', status: '접수' }), headers: { 'X-Import': '1' } });
      assert.equal(f1.status, 200); assert.match(f1.body.eventNo, /^\d{8}$/, '행사번호 자동'); assert.equal(f1.body.cardApprovalNo, '●●●● (OTP 접속 때만 보임)', 'OTP 없으면 카드 승인번호 가림');
      const f2 = await call('/api/admin/funerals', { method: 'POST', body: JSON.stringify({ eventNo: '26120100', deceased: '고인나', chiefMourner: '상주나', chiefPhone: '010-4444-0002' }) }); assert.equal(f2.body.eventNo, '26120100', '옮긴 행사번호는 그대로');
      const up = await call('/api/admin/funerals/' + f1.body.id, { method: 'PUT', body: JSON.stringify({ cardApprovalNo: '●●●● (OTP 접속 때만 보임)', memo: 'x' }) }); assert.equal(up.status, 200);
      const raw = require('../server').__db ? null : null; void raw;
      const lk = await call('/api/admin/funerals/member-lookup?phone=010-9999-0000'); assert.equal(lk.status, 200); assert.equal(lk.body.found, false, '없으면 비회원');
      assert.equal((await call('/api/admin/funerals/member-lookup?phone=12')).status, 400);
    }
    { // 제휴 법인 포털: 아이디=사업자등록번호, 처음 비밀번호=뒷자리 5자리, 최대 2개, 초기화 요청→승인
      const P = (await call('/api/admin/partners')).body.find((x) => x.name === '㈜직접등록');
      assert.equal((await call(`/api/admin/partners/${P.id}/accounts`, { method: 'POST', body: JSON.stringify({ name: '홍담당' }) })).status, 400, '사업자등록번호 없으면 못 만듦');
      await call('/api/admin/partners/' + P.id, { method: 'PUT', body: JSON.stringify({ bizNo: '123-45-67890' }) });
      const a1 = await call(`/api/admin/partners/${P.id}/accounts`, { method: 'POST', body: JSON.stringify({ name: '홍담당' }) }); assert.equal(a1.status, 200); assert.equal(a1.body.account.username, '1234567890');
      const a2 = await call(`/api/admin/partners/${P.id}/accounts`, { method: 'POST', body: JSON.stringify({ name: '김담당' }) }); assert.equal(a2.body.account.username, '1234567890-2');
      assert.equal((await call(`/api/admin/partners/${P.id}/accounts`, { method: 'POST', body: JSON.stringify({}) })).status, 400, '법인당 최대 2개');
      let pck = ''; const pc = async (u, opt = {}) => { const r = await fetch(base + u, { ...opt, headers: { 'Content-Type': 'application/json', cookie: pck } }); const sc = r.headers.get('set-cookie'); if (sc) pck = sc.split(';')[0]; return { status: r.status, body: await r.json().catch(() => null) }; };
      assert.equal((await pc('/api/partner/login', { method: 'POST', body: JSON.stringify({ username: '123-45-67890', password: 'wrong' }) })).status, 401);
      const li = await pc('/api/partner/login', { method: 'POST', body: JSON.stringify({ username: '123-45-67890', password: '67890' }) }); assert.equal(li.status, 200, '사업자번호(하이픈 포함) + 뒷자리 5자리로 로그인'); assert.equal(li.body.mustChange, true);
      assert.equal((await pc('/api/partner/requests', { method: 'POST', body: JSON.stringify({ kind: 'dispatch', fields: {} }) })).status, 403, '비밀번호 바꾸기 전엔 접수 안 됨');
      assert.equal((await pc('/api/partner/password', { method: 'POST', body: JSON.stringify({ current: '67890', next: 'short' }) })).status, 400);
      assert.equal((await pc('/api/partner/password', { method: 'POST', body: JSON.stringify({ current: '67890', next: 'NewPass2027' }) })).status, 200);
      const me = await pc('/api/partner/me'); assert.equal(me.body.partner.name, '㈜직접등록'); assert.ok(me.body.kinds.wreath && me.body.kinds.staff, '근조·인력 접수 종류');
      assert.equal((await pc('/api/partner/requests', { method: 'POST', body: JSON.stringify({ kind: 'dispatch', fields: { chief: '김상주' } }) })).status, 400, '필수 칸 확인');
      const rq = await pc('/api/partner/requests', { method: 'POST', body: JSON.stringify({ kind: 'dispatch', fields: { deceased: '김고인', chief: '김상주', chiefPhone: '010-8888-1212', place: '서울대병원' } }) }); assert.equal(rq.status, 200);
      const wr = await pc('/api/partner/requests', { method: 'POST', body: JSON.stringify({ kind: 'wreath', fields: { hall: '서울대병원 장례식장', item: '근조화환 3단', ribbon: '㈜직접등록 임직원 일동', applicant: '홍담당', applicantPhone: '010-3333-4444' } }) }); assert.equal(wr.status, 200);
      const iq = (await call('/api/admin/inquiries')).body.find((x) => x.no === rq.body.no); assert.equal(iq.category, '법인제휴'); assert.equal(iq.partnerId, P.id); assert.equal(iq.partnerName, '㈜직접등록'); assert.equal(iq.type, '긴급접수');
      const mine = await pc('/api/partner/requests'); assert.equal(mine.body.length, 2, '우리 법인 접수만 보임'); assert.ok(mine.body.some((x) => x.kind === '근조 접수'));
      // 비밀번호 분실 → 초기화 요청 → 관리자 승인 → 다시 뒷자리 5자리
      assert.equal((await pc('/api/partner/reset-request', { method: 'POST', body: JSON.stringify({ username: '1234567890' }) })).status, 200);
      assert.equal((await call('/api/admin/partners')).body.find((x) => x.id === P.id).resetPending, 1, '관리자 목록에 초기화 요청 표시');
      const ac = (await call(`/api/admin/partners/${P.id}/accounts`)).body.accounts.find((x) => x.username === '1234567890'); assert.ok(ac.resetRequestedAt);
      assert.equal((await call(`/api/admin/partners/${P.id}/accounts/${ac.id}/reset`, { method: 'POST' })).status, 200);
      assert.equal((await pc('/api/partner/me')).status, 401, '초기화하면 접속이 끊김');
      assert.equal((await pc('/api/partner/login', { method: 'POST', body: JSON.stringify({ username: '1234567890', password: 'NewPass2027' }) })).status, 401);
      const li2 = await pc('/api/partner/login', { method: 'POST', body: JSON.stringify({ username: '1234567890', password: '67890' }) }); assert.equal(li2.status, 200); assert.equal(li2.body.mustChange, true);
      assert.equal((await call('/api/admin/partners')).body.find((x) => x.id === P.id).resetPending, 0);
      await call(`/api/admin/partners/${P.id}/accounts/${ac.id}`, { method: 'PUT', body: JSON.stringify({ active: false }) });
      assert.equal((await pc('/api/partner/me')).status, 401, '계정을 끄면 바로 로그아웃');
      await call('/api/admin/partners/' + P.id, { method: 'DELETE' });
      assert.equal((await call(`/api/admin/partners/${P.id}/accounts`)).status, 404);
    }
    { const lg = await call('/api/admin/inquiries/' + gen.body.id + '/log', { method: 'POST', body: JSON.stringify({ text: '전체 장례비용 문의 요청, 서울 중구' }) }); assert.equal(lg.body.logs[0].text, '전체 장례비***', 'OTP 없이 접속하면 메모는 앞 6자만'); assert.ok(/^상태 변경/.test(lg.body.logs[1].text), '상태 변경 기록은 그대로'); const again = await call('/api/admin/inquiries/' + gen.body.id, { method: 'PUT', body: JSON.stringify({ status: '상담완료', logs: [] }) }); assert.equal(again.body.logs.length, 3, '화면에서 저장해도 메모가 지워지지 않음'); }
    assert.equal(gen.body.category, '일반상담'); assert.equal(gen.body.type, '긴급접수');
    const all = (await call('/api/admin/inquiries')).body; assert.ok(all.every((x) => ['일반상담', '플러스회원', '법인제휴'].includes(x.category)), '예전 상담도 구분이 채워짐');
    assert.ok(!all.some((x) => x.type === '법인제휴'), '유형에서 법인제휴가 빠짐');
    assert.equal((await call('/api/admin/retention')).status, 200);
    const geo=await call('/api/admin/geo');assert.equal(geo.status,200);assert.ok(geo.body.targets.length);
    const settings=await call('/api/admin/geo',{method:'PUT',body:JSON.stringify({targets:[{id:'goal_test',keyword:'PRIVATE_GEO_TEST',question:'PRIVATE_QUESTION_TEST',target:'home'}],meta:{'page:jangji':{title:'장지 안내 검증',description:'장지 비교 안내'}}})});
    assert.equal(settings.status,200);assert.equal(settings.body.targets[0].bodyMatch,false);
    const html=await (await fetch(base+'/page.html?p=jangji')).text();assert.match(html,/<title>장지 안내 검증<\/title>/);assert.match(html,/data-geo-rendered="1"/);
    const publicHome=await (await fetch(base+'/')).text();assert.doesNotMatch(publicHome,/PRIVATE_GEO_TEST|PRIVATE_QUESTION_TEST/);
    const siteAfter=await call('/api/site');assert.doesNotMatch(JSON.stringify(siteAfter.body),/PRIVATE_GEO_TEST|PRIVATE_QUESTION_TEST/);
    // 숨긴 게시판·페이지로 가는 메뉴는 공통 데이터에서 빠짐
    const brds = (await call('/api/admin/boards')).body; const nb = brds.find((b) => b.slug === 'notice');
    await call('/api/admin/boards/' + nb.id, { method: 'PUT', body: JSON.stringify({ ...nb, visible: false }) });
    const smn = (await call('/api/site')).body; assert.ok(!smn.menus.some((m) => m.type === 'board' && m.target === 'notice'), '숨긴 게시판 메뉴 빠짐');
    await call('/api/admin/boards/' + nb.id, { method: 'PUT', body: JSON.stringify({ ...nb, visible: true }) });
    assert.ok((await call('/api/site')).body.menus.some((m) => m.type === 'board' && m.target === 'notice'), '다시 켜면 메뉴 돌아옴');
    // 회원번호(P+연월+순번) · 회원증서 링크(링크로만 풀림) · 고객 안내 문자 설정
    const nm = await call('/api/admin/members', { method: 'POST', body: JSON.stringify({ name: '증서테스트', phone: '010-7777-0001', status: '정상' }) });
    assert.match(nm.body.no, /^P\d{4}\d{5}$/, '새 회원번호 형식');
    const cl = await call(`/api/admin/members/${nm.body.id}/cert-link`, { method: 'POST', body: JSON.stringify({ name: '증서테스트', grade: '헬스플러스', no: nm.body.no, date: '2027-01-02' }) });
    assert.equal(cl.status, 200); const tok = new URL(cl.body.url).searchParams.get('t');
    const cv = await (await fetch(base + '/api/cert/' + tok)).json(); assert.equal(cv.name, '증서테스트'); assert.equal(cv.no, nm.body.no);
    assert.equal((await fetch(base + '/api/cert/wrongtoken')).status, 404, '틀린 링크는 못 엶');
    assert.ok(!JSON.stringify(JSON.parse(fs.readFileSync(dbFile, 'utf8')).certs || []).includes('증서테스트'), '증서 내용은 암호화 보관');
    assert.equal((await call(`/api/admin/members/${nm.body.id}/cert-link`, { method: 'POST', body: JSON.stringify({ name: '김○○', no: 'P1' }) })).status, 400, '가린 이름은 거부');
    const cmg = await call('/api/admin/custmsg'); assert.equal(cmg.status, 200); assert.equal(cmg.body.on.join, false, '자동 문자는 처음엔 꺼짐'); assert.ok(cmg.body.custom.length, '저장 문구 기본값');
    const cup = await call('/api/admin/custmsg', { method: 'PUT', body: JSON.stringify({ custom: [{ title: '새 문구', text: '안녕하세요 {이름}님' }] }) }); assert.equal(cup.body.custom[0].title, '새 문구');
    assert.equal((await call('/api/admin/custmsg/send', { method: 'POST', body: JSON.stringify({ phone: '010-****-1234', text: 'x' }) })).status, 400, '가린 번호로는 못 보냄');
    // 상담 단계 의전팀장 배정 → 팀장·고객 문자 / 장례: 고객 접수 문자 없음 / 완납+완료 → 만족도 조사 1번
    await call('/api/admin/custmsg', { method: 'PUT', body: JSON.stringify({ on: { inqStaff: true, inqCustomer: true, funeralStaff: true, funeralClose: true }, surveyUrl: 'https://forms.gle/test' }) });
    assert.equal((await call('/api/admin/custmsg', { method: 'PUT', body: JSON.stringify({ surveyUrl: 'javascript:x' }) })).status, 400, '설문 링크는 https만');
    const stf = await call('/api/admin/staff', { method: 'POST', body: JSON.stringify({ teamName: '배정테스트팀', name: '배팀장', phone: '010-7777-1111', status: '대기' }) });
    const iq = await call('/api/admin/inquiries', { method: 'POST', body: JSON.stringify({ name: '배정고객', phone: '010-7777-2222', status: '접수', message: '문의' }) });
    const logN = async (k) => (await call('/api/admin/notify')).body.log.filter((l) => String(l.kind).includes(k)).length;
    const b1 = await logN('상담 배정');
    await call('/api/admin/inquiries/' + iq.body.id, { method: 'PUT', body: JSON.stringify({ staffId: stf.body.id }) });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal((await logN('상담 배정')) - b1, 2, '상담 배정 때 팀장·고객 2통');
    await call('/api/admin/inquiries/' + iq.body.id, { method: 'PUT', body: JSON.stringify({ staffId: stf.body.id, manager: 'x' }) });
    await new Promise((r) => setTimeout(r, 200));
    assert.equal((await logN('상담 배정')) - b1, 2, '같은 팀장 다시 저장하면 안 보냄');
    await call('/api/admin/custmsg', { method: 'PUT', body: JSON.stringify({ on: { inqChange: true, inqStaffOff: true } }) });
    const stf2 = await call('/api/admin/staff', { method: 'POST', body: JSON.stringify({ teamName: '변경팀', name: '변팀장', phone: '010-7777-3333', status: '대기' }) });
    const c0 = await logN('팀장 변경');
    await call('/api/admin/inquiries/' + iq.body.id, { method: 'PUT', body: JSON.stringify({ staffId: stf2.body.id }) });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal((await logN('팀장 변경')) - c0, 2, '팀장 바꾸면 고객 변경 안내 + 이전 팀장 해제');
    const fz = await call('/api/admin/funerals', { method: 'POST', body: JSON.stringify({ staffId: stf.body.id, chiefMourner: '배정고객', chiefPhone: '010-7777-2222', status: '진행중', payStatus: '미납' }) });
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(await logN('장례 접수 (상주'), 0, '장례 진행 때 고객 문자 없음');
    assert.ok((await logN('장례 진행 (의전팀장')) >= 1, '장례 진행 때 팀장 문자');
    const sv0 = await logN('만족도');
    await call('/api/admin/funerals/' + fz.body.id, { method: 'PUT', body: JSON.stringify({ status: '완료' }) });
    await new Promise((r) => setTimeout(r, 200));
    assert.equal((await logN('만족도')) - sv0, 0, '완료만으로는 안 보냄 (완납 전)');
    await call('/api/admin/funerals/' + fz.body.id, { method: 'PUT', body: JSON.stringify({ payStatus: '완납' }) });
    await call('/api/admin/funerals/' + fz.body.id, { method: 'PUT', body: JSON.stringify({ memo: '다시 저장' }) });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal((await logN('만족도')) - sv0, 1, '완납+완료 때 만족도 조사 1번만');
    await call('/api/admin/custmsg', { method: 'PUT', body: JSON.stringify({ on: { inqStaff: false, inqCustomer: false, funeralStaff: false, funeralClose: false } }) });
    // 장례 준비 체크리스트 끄기 → 모든 페이지 공통 데이터에서 상단 띠·파일이 빠지고, 켜면 돌아옴
    const ck0 = (await call('/api/site')).body; assert.ok(ck0.settings.checklistUrl && ck0.banners.some((b) => /checklist/.test(b.buttonLink || '')), '체크리스트 켜짐');
    await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ checklistOn: false }) });
    const ck1 = (await call('/api/site')).body; assert.equal(ck1.settings.checklistUrl, ''); assert.ok(!ck1.banners.some((b) => /checklist|체크리스트/.test(`${b.buttonLink} ${b.title}`)), '끄면 상단 띠 빠짐');
    await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ checklistOn: true }) });
    assert.ok((await call('/api/site')).body.settings.checklistUrl, '켜면 다시 나옴');
    // 공유 미리보기: 서버가 처음 보내는 HTML에 이미지·제목·문구가 들어가야 카톡이 읽음
    await call('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ ogTitle: '공유제목테스트', ogDescription: '공유문구테스트', ogImage: '/img/site/og_test.jpg' }) });
    const ogHtml = await (await fetch(base + '/')).text();
    assert.match(ogHtml, /<meta property="og:title" content="공유제목테스트">/); assert.match(ogHtml, /<meta property="og:description" content="공유문구테스트">/);
    assert.match(ogHtml, /<meta property="og:image" content="http:\/\/[^"]+\/img\/site\/og_test\.jpg">/, '공유 이미지는 지금 주소 기준 전체 주소');
    const acc = await call('/api/admin/sns/accounts', { method: 'POST', body: JSON.stringify({ channel: 'naverblog', accountName: 't', password: 'secret' }) });
    assert.equal(acc.body.passwordSet, true); assert.equal(acc.body.password, undefined);
    const raw = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    const post = await call('/api/admin/posts', { method: 'POST', body: JSON.stringify({ title: 'x', content: '<p onclick="a()">hi</p><script>alert(1)</script>', boardId: 'brd_notice', visible: true }) });
    assert.ok(!/script|onclick/.test(post.body.content), 'sanitize');
    console.log('✅ 모든 점검 통과');
    process.exitCode = 0;
  } catch (e) { console.error('❌ 실패:', e.message); process.exitCode = 1; }
  finally {
    srv.close();
    setTimeout(() => { fs.rmSync(dbFile, { force: true }); if (had) fs.copyFileSync(path.join(tmp, 'db.json'), dbFile); process.exit(); }, 1200);
  }
});
