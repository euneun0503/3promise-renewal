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
 * MID · MerchantKey 는 관리자 > 헬스플러스 > 가입·결제 설정에서 넣습니다 (MerchantKey 는 암호화 저장).
 * 결제 설정 전에는 결제 없이 "가입 신청(결제 대기)"으로 받아 담당자가 결제를 안내합니다.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');

module.exports = function membershipModule({ app, auth, db, save, DATA_DIR, notifier, defaults }) {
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
  const pgReady = () => { const p = M().pg || {}; return !!(p.enabled && p.mid && dec(p.merchantKey)); };
  const API_URL = () => (M().pg && M().pg.apiUrl) || 'https://api.innopay.co.kr/v1/transactions/pay';
  const SDK_URL = 'https://pg.innopay.co.kr/tpay/js/innopay.js';
  const onlyDigits = (s) => String(s || '').replace(/[^0-9]/g, '');
  const clean = (s, n = 200) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

  /* ---------- 공개: 가입 화면 설정 ---------- */
  app.get('/api/membership/config', (req, res) => {
    const m = M();
    res.json({
      fee: m.fee, goodsName: m.goodsName, joinTitle: m.joinTitle, joinIntro: m.joinIntro,
      agreements: (m.agreements || []).map(({ key, title, required, text }) => ({ key, title, required: !!required, text })),
      payReady: pgReady(), payMethods: (m.pg && m.pg.payMethods) || ['CARD'], sdk: SDK_URL,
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
    const moid = 'HP' + new Date(Date.now() + 9 * 3600e3).toISOString().slice(2, 10).replace(/-/g, '') + crypto.randomBytes(5).toString('hex').toUpperCase();
    const order = {
      id: 'mo_' + crypto.randomBytes(6).toString('hex'), moid, amount: Number(m.fee) || 0, goodsName: m.goodsName,
      status: pgReady() ? '결제대기' : '신청(결제 전)', createdAt: now(), updatedAt: now(), ip: req.ip,
      applicant: { name, phone: fmtPhone, birth: birth.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'), gender: b.gender, email, zip: clean(b.zip, 10), address: clean(b.address), addressDetail: clean(b.addressDetail) },
      agrees: Object.fromEntries((m.agreements || []).map((a) => [a.key, !!agrees[a.key]])), agreedAt: now(),
    };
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
      moid, sdk: SDK_URL,
      pay: { payMethod: (p.payMethods && p.payMethods[0]) || 'CARD', mid: p.mid, moid, goodsName: order.goodsName, amt: order.amount, buyerName: name, buyerTel: phone, buyerEmail: email, returnUrl: origin + '/api/membership/pay/return' },
    });
  });

  function addMember(order, status) {
    const a = order.applicant;
    const mem = {
      id: 'mem_' + crypto.randomBytes(6).toString('hex'), no: 'HP' + String(db.members.length + 1).padStart(5, '0'),
      ...a, status, fee: order.amount, moid: order.moid, paidAt: order.paidAt || '', payMethod: order.payMethod || '', tid: order.tid || '', authNum: order.authNum || '', cardName: order.cardName || '', receiptUrl: order.receiptUrl || '',
      marketing: !!(order.agrees && order.agrees.marketing), usedCount: 0, memo: '', createdAt: now(), updatedAt: now(),
    };
    db.members.unshift(mem);
    return mem;
  }
  function notify(mem, kind) {
    if (!notifier || !notifier.onInquiry) return;
    notifier.onInquiry({ no: mem.no, type: '헬스플러스', name: mem.name, phone: mem.phone, message: `${kind} · ${Number(mem.fee || 0).toLocaleString('ko-KR')}원`, source: '헬스플러스 회원가입', createdAt: now() }).catch((e) => console.error('[알림]', e.message));
  }

  /* ---------- 공개: 이노페이 인증 결과 → 승인 ---------- */
  const back = (res, q) => res.redirect(303, '/join.html?' + new URLSearchParams(q).toString());
  app.post('/api/membership/pay/return', express.urlencoded({ extended: false, limit: '200kb' }), async (req, res) => {
    const b = req.body || {};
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
    save();
    notify(mem, '헬스플러스 가입 · 결제완료');
    return back(res, { done: moid });
  });

  /* ---------- 공개: 결과 확인 (주문번호는 추측할 수 없는 값) ---------- */
  app.get('/api/membership/orders/:moid', (req, res) => {
    const o = db.memberOrders.find((x) => x.moid === req.params.moid);
    if (!o) return res.status(404).json({ error: '주문 정보를 찾을 수 없습니다.' });
    const n = o.applicant.name;
    res.json({ moid: o.moid, status: o.status, amount: o.amount, goodsName: o.goodsName, name: n.slice(0, 1) + '○'.repeat(Math.max(1, n.length - 2)) + (n.length > 2 ? n.slice(-1) : ''), paidAt: o.paidAt || '', receiptUrl: o.receiptUrl || '', failMsg: o.failMsg || '', doneMessage: M().doneMessage });
  });

  /* ---------- 관리자: 가입·결제 설정 ---------- */
  const view = () => { const m = M(); return { ...m, pg: { ...m.pg, merchantKey: m.pg.merchantKey ? MASK : '' }, payReady: pgReady() }; };
  app.get('/api/admin/membership', auth, (req, res) => res.json(view()));
  app.put('/api/admin/membership', auth, (req, res) => {
    const b = req.body || {}, m = M();
    if (b.fee != null) { const f = Math.round(Number(b.fee)); if (!(f >= 0 && f <= 10000000)) return res.status(400).json({ error: '가입비를 확인해 주세요.' }); m.fee = f; }
    ['goodsName', 'joinTitle', 'joinIntro', 'doneMessage'].forEach((k) => { if (k in b) m[k] = clean(b[k], 2000); });
    if (Array.isArray(b.agreements)) m.agreements = b.agreements.slice(0, 10).map((a, i) => ({ key: clean(a.key, 30).replace(/[^a-z0-9_-]/gi, '') || 'agree' + (i + 1), title: clean(a.title, 100), required: !!a.required, text: String(a.text || '').slice(0, 60000) }));
    if (b.pg) {
      const p = m.pg;
      if ('enabled' in b.pg) p.enabled = !!b.pg.enabled;
      if ('mode' in b.pg) p.mode = b.pg.mode === 'live' ? 'live' : 'test';
      if ('mid' in b.pg) p.mid = clean(b.pg.mid, 40);
      if ('apiUrl' in b.pg) p.apiUrl = /^https:\/\/[a-z0-9.-]+\.innopay\.co\.kr\//i.test(b.pg.apiUrl || '') ? b.pg.apiUrl : '';
      if (Array.isArray(b.pg.payMethods)) p.payMethods = b.pg.payMethods.filter((x) => ['CARD', 'BANK', 'VBANK', 'EPAY'].includes(x));
      if ('merchantKey' in b.pg && b.pg.merchantKey !== MASK) p.merchantKey = b.pg.merchantKey ? enc(String(b.pg.merchantKey).trim()) : '';
    }
    save();
    res.json(view());
  });
  app.get('/api/admin/member-orders', auth, (req, res) => res.json(db.memberOrders.slice(0, 500)));
};
