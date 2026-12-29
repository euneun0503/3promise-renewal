/**
 * 헬스플러스 멤버십 가입 + 이노페이(INNOPAY, ㈜인피니소프트) 결제
 *
 * 흐름
 *  1) 가입 화면(join.html)에서 약관 동의 · 가입 정보 입력 → POST /api/membership/orders
 *     서버가 주문번호(moid)와 금액을 정합니다. 금액은 화면에서 받지 않습니다.
 *  2) 화면에서 이노페이 결제창(innopay.goPay)을 띄움 → 카드사 인증
 *  3) 이노페이가 인증 결과를 returnUrl(POST /api/membership/pay/return)로 보냄
 *  4) 서버가 이노페이 승인 API(https://api.innopay.co.kr/v1/transactions/pay)를
 *     Payment-Token · Merchant-Key 헤더로 호출 → 금액·주문번호가 맞을 때만 가입 완료
 *
 * MID · MerchantKey 는 관리자 > 설정 > 결제 모듈(마스터 전용)에서 넣고, 연결 테스트를 통과해야 켤 수 있습니다 (MerchantKey 는 암호화 저장).
 * 결제 설정 전에는 결제 없이 "가입 신청(결제 대기)"으로 받아 담당자가 결제를 안내합니다.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');

module.exports = function membershipModule({ app, auth, db, save, DATA_DIR, notifier, defaults, vault, custMsg }) {
  /* ---------- 암호화 (notify.js 와 같은 열쇠 파일 사용) ---------- */
  const keyFile = path.join(DATA_DIR, 'secret.key');
  let KEY;
  if (process.env.SNS_SECRET) KEY = crypto.createHash('sha256').update(process.env.SNS_SECRET).digest();
  else {
    if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    KEY = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'hex');
  }
  const enc = (s) => {
    if (!s) return '';
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
    const d = Buffer.concat([c.update(String(s), 'utf8'), c.final()]);
    return 'enc:' + Buffer.concat([iv, c.getAuthTag(), d]).toString('base64');
  };
  const dec = (s) => {
    if (!s || !String(s).startsWith('enc:')) return s || '';
    try {
      const b = Buffer.from(s.slice(4), 'base64');
      const d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12));
      d.setAuthTag(b.subarray(12, 28));
      return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
    } catch { return ''; }
  };
  const MASK = '●●●●●●●●';

  /* ---------- 데이터 ---------- */
  if (!db.membership || typeof db.membership !== 'object') db.membership = defaults();
  const base = defaults();
  db.membership = { ...base, ...db.membership, pg: { ...base.pg, ...(db.membership.pg || {}) } };
  if (!Array.isArray(db.membership.agreements) || !db.membership.agreements.length) db.membership.agreements = base.agreements;
  if (!Array.isArray(db.members)) db.members = [];
  if (!Array.isArray(db.memberOrders)) db.memberOrders = [];
  const M = () => db.membership;
  const now = () => new Date().toISOString();
  /* 키 지문: 키 자체는 남기지 않고, 연결 테스트 때와 같은 키인지만 비교 */
  const keyFp = (k) => (k ? crypto.createHmac('sha256', KEY).update('pg-key:' + k).digest('hex').slice(0, 24) : '');
  const verifiedNow = (p = M().pg || {}) => { const v = p.verified; return !!(v && v.ok && v.mid === p.mid && v.mode === p.mode && v.keyFp === keyFp(dec(p.merchantKey))); };
  const pgReady = () => { const p = M().pg || {}; return !!(p.enabled && p.mid && dec(p.merchantKey) && verifiedNow(p)); };
  const API_URL = () => (M().pg && M().pg.apiUrl) || 'https://api.innopay.co.kr/v1/transactions/pay';
  const SDK = () => (M().pg && M().pg.sdkUrl) || SDK_DEFAULT;
  // 결제창 스크립트 주소: 이노페이가 주소를 바꾸면 관리자(결제 설정)에서 바로 바꿀 수 있게
  const SDK_DEFAULT = 'https://pg.innopay.co.kr/tpay/js/v1/innopay.js';
  const onlyDigits = (s) => String(s || '').replace(/[^0-9]/g, '');
  const clean = (s, n = 200) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

  /* ---------- 공개: 가입 화면 설정 ---------- */
  app.get('/api/membership/config', (req, res) => {
    const m = M();
    res.json({
      fee: m.fee, goodsName: m.goodsName, joinTitle: m.joinTitle, joinIntro: m.joinIntro,
      agreements: (m.agreements || []).map(({ key, title, required, text }) => ({ key, title, required: !!required, text })),
      payReady: pgReady(), payMethods: (m.pg && m.pg.payMethods) || ['CARD'], sdk: SDK(),
    });
  });

  /* ---------- 공개: 가입 신청(주문 만들기) ---------- */
  const hits = new Map(); // ip → [시각]
  const limited = (ip) => { const t = Date.now(); const L = (hits.get(ip) || []).filter((x) => t - x < 3600e3); L.push(t); hits.set(ip, L); return L.length > 15; };
  app.post('/api/membership/orders', (req, res) => {
    if (limited(req.ip)) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
    const b = req.body || {};
    const m = M();
    const agrees = b.agrees || {};
    for (const a of m.agreements || []) if (a.required && !agrees[a.key]) return res.status(400).json({ error: `(필수) ${a.title}에 동의해 주세요.` });
    const name = clean(b.name, 30), phone = onlyDigits(b.phone), birth = onlyDigits(b.birth), email = clean(b.email, 100);
    if (name.length < 2) return res.status(400).json({ error: '이름을 입력해 주세요.' });
    if (!/^01[016789]\d{7,8}$/.test(phone)) return res.status(400).json({ error: '휴대폰 번호를 확인해 주세요.' });
    if (!/^(19|20)\d{6}$/.test(birth)) return res.status(400).json({ error: '생년월일 8자리(예: 19600101)를 확인해 주세요.' });
    if (!['남', '여'].includes(b.gender)) return res.status(400).json({ error: '성별을 선택해 주세요.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: '이메일 주소를 확인해 주세요.' });
    if (!clean(b.address)) return res.status(400).json({ error: '주소를 입력해 주세요.' });
    const fmtPhone = phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
    // 이미 가입(결제 완료)한 번호면 다시 결제하지 않게 막음
    const dup = findMemberByPhone(phone);
    if (dup && !['결제 전', '해지', '탈퇴', '취소'].includes(dup.status)) return res.status(409).json({ error: `이미 헬스플러스에 가입되어 있습니다${dup.no ? ` (회원번호 ${dup.no})` : ''}. 가입 내용 확인이나 변경은 1668-0331로 연락 주세요.`, duplicate: true, memberNo: dup.no || '' });
    const moid = 'HP' + new Date(Date.now() + 9 * 3600e3).toISOString().slice(2, 10).replace(/-/g, '') + crypto.randomBytes(5).toString('hex').toUpperCase();
    const order = {
      id: 'mo_' + crypto.randomBytes(6).toString('hex'), moid, amount: Number(m.fee) || 0, goodsName: m.goodsName,
      status: pgReady() ? '결제대기' : '신청(결제 전)', createdAt: now(), updatedAt: now(), ip: req.ip,
      applicant: { name, phone: fmtPhone, birth: birth.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'), gender: b.gender, email, zip: clean(b.zip, 10), address: clean(b.address), addressDetail: clean(b.addressDetail) },
      agrees: Object.fromEntries((m.agreements || []).map((a) => [a.key, !!agrees[a.key]])), agreedAt: now(),
    };
    // 개인정보 암호화(금고 설정 후): 신청서 원문은 지우고 가린 값만 남김
    if (vault && vault.isSetup()) { if (custMsg && pgReady()) order.welcome = custMsg.seal({ name, phone: fmtPhone }); Object.assign(order, vault.masks(order.applicant), { enc: vault.seal(order.applicant), phoneIdx: [vault.phoneIdx(phone)].filter(Boolean), nameIdx: vault.nameIdx(name) }); delete order.applicant; }
    db.memberOrders.unshift(order);
    if (db.memberOrders.length > 3000) db.memberOrders.length = 3000;
    if (!pgReady()) {
      // 결제 설정 전: 신청을 회원 목록에 "결제 전"으로 올리고 담당자에게 알림
      const mem = addMember(order, '결제 전');
      save();
      notify(mem, '헬스플러스 가입 신청(결제 전)');
      return res.json({ moid, pending: true, message: '가입 신청이 접수되었습니다. 담당자가 확인 후 결제 방법을 안내해 드립니다.' });
    }
    save();
    const p = M().pg;
    const origin = `${req.protocol}://${req.get('host')}`;
    res.json({
      moid, sdk: SDK(),
      pay: { payMethod: (p.payMethods && p.payMethods[0]) || 'CARD', mid: p.mid, moid, goodsName: order.goodsName, amt: order.amount, buyerName: name, buyerTel: phone, buyerEmail: email, returnUrl: origin + '/api/membership/pay/return' },
    });
  /** 결제창을 열지 못했을 때(이노페이 쪽 문제 등): 신청서를 '결제 전'으로 받아 두고 담당자에게 알림 → 고객은 신청 완료 화면 */
  app.post('/api/membership/orders/:moid/fallback', (req, res) => {
    if (limited(req.ip)) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
    const o = (db.memberOrders || []).find((x) => x.moid === req.params.moid);
    if (!o || o.status !== '결제대기') return res.status(404).json({ error: '신청 정보를 찾을 수 없습니다.' });
    o.status = '신청(결제 전)'; o.updatedAt = now(); o.fallback = String(req.body?.reason || '결제창 열기 실패').slice(0, 100);
    const mem = addMember(o, '결제 전');
    save();
    notify(mem, '헬스플러스 가입 신청(결제창 열기 실패 · 결제 안내 필요)');
    res.json({ moid: o.moid, pending: true });
  });
  });

  /** 휴대폰 번호로 기존 회원 찾기 (암호화돼 있으면 연락처 색인으로) */
  function findMemberByPhone(digits) {
    const idx = vault && vault.phoneIdx ? vault.phoneIdx(digits) : '';
    return (db.members || []).find((x) => (idx && (x.phoneIdx || []).includes(idx)) || String(x.phone || '').replace(/\D/g, '') === digits);
  }
  function addMember(order, status) {
    const a = order.enc ? { nameMask: order.nameMask, phoneMask: order.phoneMask, enc: order.enc, phoneIdx: order.phoneIdx || [], nameIdx: order.nameIdx || '' } : order.applicant;
    const mem = {
      id: 'mem_' + crypto.randomBytes(6).toString('hex'), no: global.__nextMemberNo ? global.__nextMemberNo() : 'HP' + String(db.members.length + 1).padStart(5, '0'),
      ...a, status, fee: order.amount, moid: order.moid, paidAt: order.paidAt || '', payMethod: order.payMethod || '', tid: order.tid || '', authNum: order.authNum || '', cardName: order.cardName || '', receiptUrl: order.receiptUrl || '',
      marketing: !!(order.agrees && order.agrees.marketing), usedCount: 0, memo: '', seen: false, createdAt: now(), updatedAt: now(),
    };
    if (vault && !mem.enc) vault.sealRecord(mem);
    db.members.unshift(mem);
    return mem;
  }
  function notify(mem, kind) {
    if (!notifier || !notifier.onInquiry) return;
    notifier.onInquiry({ no: mem.no, type: '헬스플러스', name: mem.nameMask || mem.name, phone: mem.phoneMask || mem.phone, message: `${kind} · ${Number(mem.fee || 0).toLocaleString('ko-KR')}원`, source: '헬스플러스 회원가입', createdAt: now() }).catch((e) => console.error('[알림]', e.message));
  }

  /* ---------- 공개: 이노페이 인증 결과 → 승인 ---------- */
  // PC는 결제창이 화면 위 작은 창(iframe) 안에서 열리므로, 결과 화면은 그 창이 아니라 페이지 전체에 띄움
  const back = (res, q) => { const url = '/join.html?' + new URLSearchParams(q).toString(); res.set('Cache-Control', 'no-store').type('html').send(`<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${url.replace(/"/g, '&quot;')}"><title>결제 처리 중</title><p style="font-family:sans-serif;padding:24px">결제 결과를 확인하는 중입니다…</p><script>try{(window.top||window).location.replace(${JSON.stringify(url)})}catch(e){location.replace(${JSON.stringify(url)})}</script>`); };
  // 이노페이 v1은 결과를 주소 뒤에 붙여(GET) 보내고, 예전 방식은 양식(POST)으로 보냄 → 둘 다 받음
  app.all('/api/membership/pay/return', express.urlencoded({ extended: false, limit: '200kb' }), async (req, res) => {
    if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();
    const b = { ...(req.query || {}), ...(req.body || {}) };
    const pick = (...ks) => { for (const k of ks) if (b[k] != null && b[k] !== '') return String(b[k]); return ''; };
    const moid = pick('moid', 'Moid', 'MOID');
    const tid = pick('tid', 'Tid', 'TID');
    const token = pick('paymentToken', 'PaymentToken', 'payment_token', 'Payment-Token', 'token');
    const resultCode = pick('resultCode', 'ResultCode');
    const order = db.memberOrders.find((o) => o.moid === moid);
    if (!order) return back(res, { result: 'fail', msg: '주문 정보를 찾을 수 없습니다.' });
    if (order.status === '결제완료') return back(res, { done: moid });
    const fail = (msg) => { order.status = '결제실패'; order.failMsg = clean(msg, 300); order.updatedAt = now(); save(); return back(res, { result: 'fail', msg: order.failMsg, moid }); };
    if (!tid || !token) return fail(pick('resultMsg', 'ResultMsg') || `결제 인증이 완료되지 않았습니다.${resultCode ? ' (' + resultCode + ')' : ''}`);
    const p = M().pg || {};
    let r;
    try {
      const resp = await fetch(API_URL(), {
        method: 'POST',
        headers: { 'Payment-Token': token, 'Merchant-Key': dec(p.merchantKey), 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ tid, mid: p.mid, moid, amt: order.amount, taxFreeAmt: 0 }),
        signal: AbortSignal.timeout(20000),
      });
      r = await resp.json().catch(() => ({}));
    } catch (e) { return fail('결제 승인 요청에 실패했습니다: ' + e.message); }
    const d = (r && r.data) || {};
    const ok = r && r.success === true && String(d.moid || moid) === moid && Number(d.amt) === Number(order.amount) && (d.status == null || String(d.status) === '0');
    if (!ok) return fail((r && (r.message || r.resultMsg || (r.error && r.error.message))) || '결제 승인이 거절되었습니다.');
    Object.assign(order, {
      status: '결제완료', paidAt: d.approvedAt || now(), tid, authNum: d.authNum || '', payMethod: d.payMethod || 'CARD',
      cardName: (d.card && (d.card.fnName || d.card.acquCardName)) || '', receiptUrl: d.receiptUrl || '', updatedAt: now(),
    });
    const mem = addMember(order, '정상');
    // 가입 환영 문자 (회원증서 링크 포함): 주문 때 서버 열쇠로 잠깐 보관한 이름·번호를 쓰고 바로 지움
    const w = order.welcome && custMsg ? custMsg.open(order.welcome) : (order.applicant ? { name: order.applicant.name, phone: order.applicant.phone } : null);
    delete order.welcome;
    save();
    notify(mem, '헬스플러스 가입 · 결제완료');
    if (custMsg && w && w.name) custMsg.onJoin({ name: w.name, phone: w.phone, no: mem.no, date: String(order.paidAt || now()).slice(0, 10).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'), memberId: mem.id }, req);
    return back(res, { done: moid });
  });

  /* ---------- 공개: 결과 확인 (주문번호는 추측할 수 없는 값) ---------- */
  app.get('/api/membership/orders/:moid', (req, res) => {
    const o = db.memberOrders.find((x) => x.moid === req.params.moid);
    if (!o) return res.status(404).json({ error: '주문 정보를 찾을 수 없습니다.' });
    const n = o.applicant ? o.applicant.name : '';
    res.json({ moid: o.moid, status: o.status, amount: o.amount, goodsName: o.goodsName, name: o.nameMask || (n ? n.slice(0, 1) + '○'.repeat(Math.max(1, n.length - 2)) + (n.length > 2 ? n.slice(-1) : '') : ''), paidAt: o.paidAt || '', receiptUrl: o.receiptUrl || '', failMsg: o.failMsg || '', doneMessage: M().doneMessage });
  });

  /* ---------- 관리자: 가입·결제 설정 ---------- */
  const view = () => { const m = M(); return { ...m, pg: { enabled: !!m.pg.enabled, mode: m.pg.mode, configured: !!(m.pg.mid && m.pg.merchantKey) }, payReady: pgReady() }; };
  app.get('/api/admin/membership', auth, (req, res) => res.json(view()));
  app.put('/api/admin/membership', auth, (req, res) => {
    const b = req.body || {}, m = M();
    if (b.fee != null) { const f = Math.round(Number(b.fee)); if (!(f >= 0 && f <= 10000000)) return res.status(400).json({ error: '가입비를 확인해 주세요.' }); m.fee = f; }
    ['goodsName', 'joinTitle', 'joinIntro', 'doneMessage'].forEach((k) => { if (k in b) m[k] = clean(b[k], 2000); });
    if (Array.isArray(b.agreements)) m.agreements = b.agreements.slice(0, 10).map((a, i) => ({ key: clean(a.key, 30).replace(/[^a-z0-9_-]/gi, '') || 'agree' + (i + 1), title: clean(a.title, 100), required: !!a.required, text: String(a.text || '').slice(0, 60000) }));
    save();
    res.json(view());
  });
  app.get('/api/admin/member-orders', auth, (req, res) => res.json(db.memberOrders.slice(0, 500).map(({ enc, applicant, ...o }) => ({ ...o, ...(applicant && !o.nameMask && vault ? vault.masks(applicant) : {}) }))));

  /* ---------- 관리자: '결제 전' 회원을 수기 결제(현장 카드·계좌이체·현금)로 결제 완료 처리 ---------- */
  app.post('/api/admin/members/:id/manual-pay', auth, (req, res) => {
    const m = db.members.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: '회원이 없습니다.' });
    if (m.status === '정상') return res.status(400).json({ error: '이미 결제가 끝난 회원입니다.' });
    const b = req.body || {};
    const method = ['카드', '계좌이체', '현금', '기타'].includes(b.method) ? b.method : '';
    if (!method) return res.status(400).json({ error: '결제 방법을 골라 주세요.' });
    const amount = Math.round(Number(String(b.amount ?? '').replace(/[^\d]/g, '')));
    if (!amount) return res.status(400).json({ error: '받은 금액을 적어 주세요.' });
    const paidAt = /^\d{4}-\d{2}-\d{2}$/.test(b.paidAt || '') ? b.paidAt : now().slice(0, 10);
    Object.assign(m, { status: '정상', fee: amount, paidAt, payMethod: method, authNum: clean(b.authNum, 30), cardName: method === '카드' ? clean(b.cardName, 20) : '', manualPay: { by: req.admin.name || req.admin.username, at: now(), memo: clean(b.memo, 200) }, updatedAt: now() });
    save();
    let sent = false;
    if (b.sendWelcome && custMsg && custMsg.onJoin) {
      // 회원 이름·연락처는 금고가 열려 있을 때만 꺼낼 수 있음 (잠겨 있으면 문자 없이 결제만 처리)
      let pii = m.enc ? (vault && vault.privOf && vault.privOf(req) ? vault.open(m.enc, vault.privOf(req)) : null) : { name: m.name, phone: m.phone };
      if (pii && pii.name && pii.phone) { custMsg.onJoin({ name: pii.name, phone: pii.phone, no: m.no, date: paidAt, memberId: m.id }, req); sent = true; }
    }
    res.json({ ok: true, sent, member: { id: m.id, no: m.no, status: m.status, paidAt: m.paidAt, payMethod: m.payMethod, fee: m.fee } });
  });

  /* ---------- 회원이 직접: 가입 확인 (이름 + 휴대폰) → 가입 여부·사용 횟수·가입일, 회원증서 받기, 상주 연락처 등록 ---------- */
  const checks = new Map(); // token → { memberId, phone, name, exp }
  const checkRate = new Map();
  const tooMany = (k, n, ms) => { const r = (checkRate.get(k) || []).filter((t) => t > Date.now() - ms); if (r.length >= n) return true; checkRate.set(k, [...r, Date.now()]); return false; };
  const sameName = (m, name) => { const t = String(name || '').replace(/\s/g, ''); if (!t) return false; if (m.nameIdx && vault && vault.nameIdx) return m.nameIdx === vault.nameIdx(t); if (m.name) return String(m.name).replace(/\s/g, '') === t; return false; };
  const maskN = (n) => { const c = [...String(n || '')]; return c.length <= 1 ? c.join('') : c.length === 2 ? c[0] + '○' : c[0] + '○'.repeat(c.length - 2) + c[c.length - 1]; };
  const maskT = (p) => String(p || '').replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');
  const mournersOf = (m) => (m.mourners || []).map((x) => ({ name: maskN(x.name), relation: x.relation || '', phone: maskT(x.phone) }));
  const checkView = (m, token) => ({ found: true, token, no: m.no || '', status: m.status || '', joinedAt: String(m.joinedAt || m.paidAt || m.createdAt || '').slice(0, 10), usedCount: Number(m.usedCount) || 0, mourners: m.mournersEnc ? (m.mournersMask || []) : mournersOf(m), mournerCount: Number(m.mournerCount) || (m.mourners || []).length });
  /* 카카오 챗봇 스킬: 헬스플러스 가입 확인 (이름 + 휴대폰). 회원번호 일부·상태·가입일·사용 횟수만 알려 줌 */
  if (app.locals.kakao) app.locals.kakao.skill('member', (b, user) => {
    const { reply, param, tooMany: many } = app.locals.kakao;
    const name = param(b, 'name', '이름', 'sys_person_name').replace(/\s/g, '').slice(0, 30);
    const phone = onlyDigits(param(b, 'phone', '연락처', '휴대폰', 'sys_phone'));
    if (name.length < 2 || !/^01[016789]\d{7,8}$/.test(phone)) return reply('성함과 휴대폰 번호를 다시 확인해 주세요.\n예) 홍길동 / 010-1234-5678', { quick: ['가입 확인'] });
    if (many('kmember-ph:' + phone, 5, 10 * 60e3)) return reply('여러 번 시도해 잠시 막혔습니다. 10분 뒤 다시 해 주세요.');
    const m = findMemberByPhone(phone);
    const site = String((db.settings || {}).siteUrl || '').replace(/\/$/, '');
    if (!m || !sameName(m, name) || ['해지', '탈퇴', '취소'].includes(m.status)) {
      return reply('입력하신 정보로 가입된 헬스플러스 회원을 찾지 못했습니다.\n성함과 번호를 다시 확인하시거나 아래에서 가입해 주세요.', { buttons: [site ? { label: '헬스플러스 가입하기', action: 'webLink', webLinkUrl: site + '/join.html' } : null, { label: '상담 전화', action: 'phone', phoneNumber: '1668-0331' }].filter(Boolean) });
    }
    const v = checkView(m, '');
    const no = String(v.no || ''), noMask = no.length > 4 ? no.slice(0, -4) + '****' : no;
    const st = v.status === '정상' ? '정상 (이용 가능)' : v.status === '결제 전' ? '결제 전 (결제 후 이용 가능)' : v.status;
    return reply(`${name.slice(0, 1)}○${name.slice(-1)}님은 헬스플러스 회원입니다.\n\n• 회원번호: ${noMask}\n• 상태: ${st}\n• 가입일: ${v.joinedAt}\n• 사용 횟수: ${v.usedCount}회\n\n회원증서 받기와 상주 연락처 등록은 아래 [가입 확인하기]에서 할 수 있습니다.`,
      { buttons: [site ? { label: '가입 확인하기', action: 'webLink', webLinkUrl: site + '/join.html?check=1' } : null, { label: '상담 전화', action: 'phone', phoneNumber: '1668-0331' }].filter(Boolean) });
  });
  app.post('/api/membership/check', (req, res) => {
    const name = clean(req.body?.name, 30), phone = onlyDigits(req.body?.phone);
    if (tooMany('ip:' + req.ip, 8, 10 * 60e3) || tooMany('ph:' + phone, 5, 10 * 60e3)) return res.status(429).json({ error: '여러 번 시도해 잠시 막혔습니다. 10분 뒤 다시 해 주세요.' });
    if (name.length < 2 || !/^01[016789]\d{7,8}$/.test(phone)) return res.status(400).json({ error: '이름과 휴대폰 번호를 확인해 주세요.' });
    const m = findMemberByPhone(phone);
    if (!m || !sameName(m, name) || ['해지', '탈퇴', '취소'].includes(m.status)) return res.json({ found: false });
    const token = crypto.randomBytes(18).toString('hex');
    checks.set(token, { memberId: m.id, phone, name, exp: Date.now() + 15 * 60e3 });
    res.json(checkView(m, token));
  });
  const checked = (req, res) => { const c = checks.get(String(req.body?.token || '')); const m = c && c.exp > Date.now() && db.members.find((x) => x.id === c.memberId); if (!m) { res.status(401).json({ error: '확인 시간이 지났습니다. 이름과 휴대폰 번호로 다시 확인해 주세요.' }); return null; } return { c, m }; };
  app.post('/api/membership/check/cert', async (req, res) => {
    const v = checked(req, res); if (!v) return; const { c, m } = v;
    if (m.status !== '정상') return res.status(400).json({ error: '결제가 끝난 회원만 회원증서를 받을 수 있습니다.' });
    if (!custMsg || !custMsg.makeCert) return res.status(400).json({ error: '회원증서를 만들 수 없습니다.' });
    const url = custMsg.makeCert({ name: c.name, grade: '헬스플러스', no: m.no, date: String(m.paidAt || m.joinedAt || m.createdAt || '').slice(0, 10), memberId: m.id }, req);
    if (req.body?.via === 'kakao') return res.json({ ok: true, url });
    if (tooMany('cert:' + m.id, 3, 60 * 60e3)) return res.status(429).json({ error: '회원증서 문자는 1시간에 3번까지 받을 수 있습니다.' });
    try { await custMsg.sendCert(c.phone, { 이름: c.name, 회원번호: m.no, 증서링크: url }, `${m.no} ${maskN(c.name)} (본인 요청)`); res.json({ ok: true, sent: true }); }
    catch (e) { res.status(400).json({ error: '문자를 보내지 못했습니다. 1668-0331로 연락 주세요.' }); }
  });
  app.post('/api/membership/check/mourners', (req, res) => {
    const v = checked(req, res); if (!v) return; const { m } = v;
    const list = (Array.isArray(req.body?.list) ? req.body.list : []).slice(0, 2).map((x) => ({ name: clean(x.name, 30), relation: clean(x.relation, 20), phone: onlyDigits(x.phone).replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3') })).filter((x) => x.name || x.phone);
    if (list.some((x) => !x.name || !/^01[016789]-?\d{3,4}-?\d{4}$/.test(x.phone))) return res.status(400).json({ error: '상주 이름과 휴대폰 번호를 확인해 주세요.' });
    if (vault && vault.isSetup()) { m.mournersEnc = vault.seal(list); m.mournersMask = list.map((x) => ({ name: maskN(x.name), relation: x.relation, phone: maskT(x.phone) })); delete m.mourners; }
    else m.mourners = list;
    m.mournerCount = list.length; m.updatedAt = now(); m.seen = false; save();
    res.json(checkView(m, req.body.token));
  });

  /* ---------- 마스터 전용: 결제 모듈(이노페이) 설정 · 연결 테스트 · 사용 켜기 ---------- */
  const pgView = () => {
    const p = M().pg, v = p.verified || null;
    return {
      provider: 'innopay', mode: p.mode, mid: p.mid, merchantKey: p.merchantKey ? MASK : '', payMethods: p.payMethods || ['CARD'],
      enabled: !!p.enabled, payReady: pgReady(), verifiedNow: verifiedNow(p),
      verified: v ? { ok: !!v.ok, at: v.at, mid: v.mid, mode: v.mode, steps: v.steps || [], summary: v.summary || '' } : null,
      apiUrl: API_URL(), sdk: SDK(), sdkUrl: SDK(),
    };
  };
  /* 값 저장. MID·키·구분이 바뀌면 지난 테스트가 무효라서 결제를 끕니다. */
  const badMid = (b) => 'mid' in b && b.mid && !/^[A-Za-z0-9_-]{2,40}$/.test(String(b.mid).trim());
  const MID_ERR = 'MID는 영문·숫자로만 넣어 주세요. (브라우저가 다른 값을 자동으로 채웠을 수 있습니다)';
  const applyPg = (b) => {
    const p = M().pg;
    const before = [p.mid, p.mode, dec(p.merchantKey)].join('|');
    if ('mode' in b) p.mode = b.mode === 'live' ? 'live' : 'test';
    if ('mid' in b) p.mid = clean(b.mid, 40).replace(/\s/g, '');
    if ('merchantKey' in b && b.merchantKey !== MASK) p.merchantKey = b.merchantKey ? enc(String(b.merchantKey).trim()) : '';
    if (Array.isArray(b.payMethods)) p.payMethods = b.payMethods.filter((x) => ['CARD', 'BANK', 'VBANK', 'EPAY'].includes(x));
    if (!p.payMethods || !p.payMethods.length) p.payMethods = ['CARD'];
    if ('sdkUrl' in b) p.sdkUrl = /^https:\/\/[a-z0-9.-]+\.innopay\.co\.kr\/[^\s"'<>]+\.js$/i.test(b.sdkUrl || '') ? b.sdkUrl : '';
    if ('apiUrl' in b) p.apiUrl = /^https:\/\/[a-z0-9.-]+\.innopay\.co\.kr\//i.test(b.apiUrl || '') ? b.apiUrl : '';
    if ([p.mid, p.mode, dec(p.merchantKey)].join('|') !== before) p.enabled = false;
  };
  /* 연결 테스트
   * 1) 값 형식  2) 결제창 스크립트(pg.innopay.co.kr) 접속  3) 승인 API(api.innopay.co.kr)에 이 MID·키로 요청
   * 3)은 없는 거래번호로 보내므로 돈이 나가거나 승인되는 일은 없습니다.
   * 이노페이가 키·가맹점을 거부하면 실패, 거래가 없다는 식으로 답하면 키는 받아들여진 것으로 봅니다. */
  const REJECT = /(merchant[ _-]?key|unauthori[sz]ed|forbidden|authenticat|인증\s*(실패|오류|불가)|키\s*(가|이)?\s*(올바르지|잘못|불일치|일치하지|없)|가맹점\s*(정보|아이디|ID|MID)?\s*(가|이)?\s*(없|오류|불일치|일치하지|확인|등록되지|사용할 수 없)|(mid|merchant).{0,20}(invalid|not found|없|오류))/i;
  async function runTest(p) {
    const steps = [], add = (name, ok, msg) => steps.push({ name, ok, msg });
    const mid = p.mid, key = dec(p.merchantKey);
    const fmt = /^[A-Za-z0-9_-]{4,40}$/.test(mid || '') && String(key || '').length >= 8;
    add('입력값 확인', fmt, fmt ? `MID ${mid} · MerchantKey ${String(key).length}자` : (!mid ? 'MID를 넣어 주세요.' : !key ? 'MerchantKey를 넣어 주세요.' : 'MID(영문·숫자 4자 이상) 또는 MerchantKey(8자 이상) 형식이 맞지 않습니다.'));
    if (!fmt) return steps;
    try {
      // 이노페이는 결제창 스크립트를 '고객 브라우저'에서만 내려주고, 서버에서 부르면 404·403을 주는 경우가 있습니다.
      // 그래서 브라우저처럼 불러 보고, 그래도 막히면 가이드 주소 형식이 맞는지만 보고 통과시킵니다 (실제 확인은 관리자 화면의 '내 브라우저로 확인').
      const r = await fetch(SDK(), { method: 'GET', signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', Accept: '*/*', Referer: (M().siteUrl || 'https://healthchosun2.mycafe24.com') + '/' } });
      const okFmt = /^https:\/\/[a-z0-9.-]+\.innopay\.co\.kr\/[^\s"'<>]+\.js$/i.test(SDK());
      if (r.ok) add('결제창 스크립트 확인', true, `접속됨 (${SDK()})`);
      else add('결제창 스크립트 확인', okFmt, okFmt ? `서버에서는 응답 ${r.status}로 막혔지만 이노페이 주소 형식이 맞아 통과로 봅니다. 결제창은 고객 브라우저에서 열리므로, 아래 '내 브라우저로 확인' 버튼으로 한 번 더 확인해 주세요.` : `응답 ${r.status} — 결제창 스크립트 주소(${SDK()})가 이노페이 주소가 아닙니다.`);
    } catch (e) { add('결제창 스크립트 확인', true, '서버에서 접속하지 못했지만(' + e.message + ') 결제창은 고객 브라우저에서 열리므로 통과로 봅니다. 아래 \'내 브라우저로 확인\'으로 확인해 주세요.'); }
    const t = 'CONNTEST' + Date.now();
    try {
      const resp = await fetch(API_URL(), {
        method: 'POST',
        headers: { 'Payment-Token': 'CONNTEST', 'Merchant-Key': key, 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ tid: t, mid, moid: t, amt: 0, taxFreeAmt: 0 }),
        signal: AbortSignal.timeout(15000),
      });
      const j = await resp.json().catch(() => null);
      const code = j ? (j.code || j.resultCode || (j.error && j.error.code) || '') : '';
      const msg = j ? String(j.message || j.resultMsg || (j.error && j.error.message) || '') : '';
      const said = `이노페이 응답 ${resp.status}${code ? ' · 코드 ' + code : ''}${msg ? ' · ' + msg.slice(0, 160) : ''}`;
      if (!j) add('MID·MerchantKey 확인 (api.innopay.co.kr)', false, `알 수 없는 응답입니다 (${resp.status}).`);
      else if (resp.status === 401 || resp.status === 403 || REJECT.test(msg + ' ' + code)) add('MID·MerchantKey 확인 (api.innopay.co.kr)', false, '이노페이가 MID 또는 MerchantKey를 거부했습니다. ' + said);
      else if (j.success === true) add('MID·MerchantKey 확인 (api.innopay.co.kr)', false, '테스트 요청이 승인으로 답했습니다. 승인 주소를 확인해 주세요. ' + said);
      else add('MID·MerchantKey 확인 (api.innopay.co.kr)', true, '키·가맹점 거부 없이 응답했습니다 (테스트용 가짜 거래라 "거래 없음"이 정상). ' + said);
    } catch (e) { add('MID·MerchantKey 확인 (api.innopay.co.kr)', false, '승인 서버에 접속하지 못했습니다: ' + e.message); }
    return steps;
  }
  const lastTest = { at: 0 };
  app.get('/api/admin/pg', auth, (req, res) => res.json(pgView()));
  app.put('/api/admin/pg', auth, (req, res) => { if (badMid(req.body || {})) return res.status(400).json({ error: MID_ERR }); applyPg(req.body || {}); save(); res.json(pgView()); });
  app.post('/api/admin/pg/test', auth, async (req, res) => {
    if (Date.now() - lastTest.at < 3000) return res.status(429).json({ error: '잠시 후 다시 눌러 주세요.' });
    lastTest.at = Date.now();
    const b = req.body || {};
    if (badMid(b)) return res.status(400).json({ error: MID_ERR });
    applyPg(b);
    const p = M().pg;
    const steps = await runTest(p);
    const ok = steps.length >= 3 && steps.every((s) => s.ok);
    p.verified = { ok, at: now(), mid: p.mid, mode: p.mode, keyFp: keyFp(dec(p.merchantKey)), steps, summary: ok ? '연결 확인됨' : (steps.find((s) => !s.ok) || {}).msg || '연결 실패' };
    if (ok && b.activate) p.enabled = true;
    if (!ok) p.enabled = false;
    save();
    res.json({ ok, ...pgView() });
  });
  app.post('/api/admin/pg/enable', auth, (req, res) => {
    const p = M().pg, on = !!(req.body || {}).enabled;
    if (on && !verifiedNow(p)) return res.status(400).json({ error: '연결 테스트를 통과한 뒤에 켤 수 있습니다. (MID·키·구분을 바꾸면 다시 테스트해야 합니다)' });
    p.enabled = on; save();
    res.json(pgView());
  });
};
