/**
 * 제휴 법인 포털 — 제휴 법인 담당자가 로그인해서
 *  · 우리 회사 제휴 내용 확인
 *  · 출동 / 근조 / 장례상담 / 일회용품 / 장례인력 접수
 *  · 우리 회사가 넣은 접수 진행 상태 확인
 * 계정은 관리자가 제휴 법인 DB에서 만듭니다 (법인마다 기본 1개 · 최대 2개).
 *  · 아이디 = 사업자등록번호 (두 번째 계정은 사업자등록번호-2)
 *  · 처음 비밀번호 = 사업자등록번호 뒷자리 5자리 → 들어오면 반드시 새 비밀번호로 바꿈
 *  · 비밀번호를 잊으면 포털에서 '초기화 요청' → 관리자가 제휴 법인 DB에서 승인 → 다시 뒷자리 5자리로
 * 접수는 상담신청에 "법인제휴"로, 어느 법인이 넣었는지 붙어서 바로 올라갑니다.
 */
const crypto = require('crypto');

const MAX_ACCOUNTS = 2;
const SESSION_MS = 12 * 3600e3, IDLE_MS = 60 * 60e3;

/** 접수 종류: 화면 칸 정의는 partner.js와 같은 이름을 씁니다 */
const KINDS = {
  dispatch: { label: '출동 접수', type: '긴급접수', main: 'chief', phone: 'chiefPhone',
    fields: { deceased: '고인', chief: '상주', chiefPhone: '상주 연락처', relation: '임직원과의 관계', place: '임종·안치 장소', region: '지역', memo: '전할 말' }, need: ['chief', 'chiefPhone'] },
  wreath: { label: '근조 접수', type: '근조', main: 'applicant', phone: 'applicantPhone',
    fields: { hall: '장례식장', room: '호실', deceased: '고인', chief: '상주', item: '품목', qty: '수량', ribbon: '리본 문구(보내는 분)', arrive: '도착 희망', applicant: '신청자', applicantPhone: '신청자 연락처', memo: '전할 말' }, need: ['hall', 'item', 'ribbon', 'applicant', 'applicantPhone'] },
  consult: { label: '장례상담 접수', type: '사전상담', main: 'target', phone: 'targetPhone',
    fields: { target: '상담 받을 분', targetPhone: '연락처', relation: '임직원과의 관계', interest: '궁금한 내용', region: '지역', memo: '자세한 내용' }, need: ['target', 'targetPhone'] },
  supplies: { label: '일회용품 접수', type: '일회용품', main: 'applicant', phone: 'applicantPhone',
    fields: { hall: '장례식장', room: '호실', guests: '예상 조문객(명)', sets: '세트 수', arrive: '배송 희망', applicant: '받는 분', applicantPhone: '받는 분 연락처', memo: '전할 말' }, need: ['hall', 'applicant', 'applicantPhone'] },
  staff: { label: '장례인력 접수', type: '장례인력', main: 'applicant', phone: 'applicantPhone',
    fields: { hall: '장례식장', room: '호실', role: '필요 인력', people: '인원(명)', from: '시작', to: '종료', applicant: '신청자', applicantPhone: '신청자 연락처', memo: '전할 말' }, need: ['hall', 'role', 'applicant', 'applicantPhone'] },
  etc: { label: '기타 접수', type: '기타', main: 'applicant', phone: 'applicantPhone',
    fields: { title: '요청 내용(한 줄)', hall: '장소', applicant: '신청자', applicantPhone: '신청자 연락처', memo: '자세한 내용' }, need: ['title', 'applicant', 'applicantPhone'] },
};

module.exports = function partnerPortal({ app, auth, db, save, uid, now, today, hashPassword, verifyPassword, vault, getNotifier, logActivity, parseCookies }) {
  if (!Array.isArray(db.partnerUsers)) db.partnerUsers = [];
  const sessions = new Map(); // token → { userId, exp, lastAct }
  const fails = new Map(); // username → { n, until }
  const rate = new Map(); // userId → [times]

  const maskN = (n = '') => { const c = [...String(n || '').trim()]; if (c.length <= 1) return c.join(''); if (c.length === 2) return c[0] + '○'; return c[0] + '○'.repeat(c.length - 2) + c[c.length - 1]; };
  const bizDigits = (v) => String(v || '').replace(/\D/g, '');
  const initPw = (p) => bizDigits(p.bizNo).slice(-5);
  /** 아이디 정리: 123-45-67890 / 1234567890 → 1234567890, 1234567890-2 → 1234567890-2 */
  const normId = (v) => { const t = String(v || '').replace(/\s/g, ''); const m = t.match(/^(.*)-([2-9])$/); if (m && bizDigits(m[1]).length === 10) return bizDigits(m[1]) + '-' + m[2]; return bizDigits(t); };
  const resetRate = new Map();
  const syncPending = (p) => { p.resetPending = db.partnerUsers.filter((u) => u.partnerId === p.id && u.resetRequestedAt).length; };
  const partnerOf = (u) => db.partners.find((p) => p.id === u.partnerId);
  const pubUser = (u) => ({ id: u.id, username: u.username, resetRequestedAt: u.resetRequestedAt || '', name: u.name || '', phone: u.phone || '', active: u.active !== false, mustChange: !!u.mustChange, lastLogin: u.lastLogin || '', createdAt: u.createdAt || '' });
  const cookie = (res, v, age) => res.setHeader('Set-Cookie', `psid=${v}; HttpOnly; Path=/api/partner; SameSite=Strict; Max-Age=${age}${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`);
  const strongPw = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 72 && /[A-Za-z]/.test(p) && /\d/.test(p);

  function pAuth(req, res, next) {
    const t = parseCookies(req).psid; const s = t && sessions.get(t);
    if (!s || s.exp < Date.now() || s.lastAct + IDLE_MS < Date.now()) { if (t) sessions.delete(t); return res.status(401).json({ error: '로그인이 필요합니다.' }); }
    const u = db.partnerUsers.find((x) => x.id === s.userId && x.active !== false);
    const p = u && partnerOf(u);
    if (!u || !p || p.status === '종료') { sessions.delete(t); return res.status(401).json({ error: '사용할 수 없는 계정입니다. 3일의약속에 문의해 주세요.' }); }
    s.lastAct = Date.now(); req.puser = u; req.partner = p; req.ptoken = t;
    next();
  }
  const ready = (req, res, next) => (req.puser.mustChange ? res.status(403).json({ error: '먼저 비밀번호를 바꿔 주세요.', mustChange: true }) : next());

  /* ---------- 포털: 로그인 · 비밀번호 ---------- */
  app.post('/api/partner/login', (req, res) => {
    const username = normId(req.body?.username).slice(0, 20), password = String(req.body?.password || '');
    const f = fails.get(username) || { n: 0, until: 0 };
    if (f.until > Date.now()) return res.status(429).json({ error: '여러 번 틀려 10분 동안 막혔습니다. 잠시 뒤 다시 시도해 주세요.' });
    const u = db.partnerUsers.find((x) => x.username === username && x.active !== false);
    const p = u && partnerOf(u);
    if (!u || !verifyPassword(password, u.password) || !p || p.status === '종료') {
      f.n++; if (f.n >= 5) { f.n = 0; f.until = Date.now() + 10 * 60e3; } fails.set(username, f);
      return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' });
    }
    fails.delete(username);
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { userId: u.id, exp: Date.now() + SESSION_MS, lastAct: Date.now() });
    u.lastLogin = now(); save();
    cookie(res, token, SESSION_MS / 1000);
    res.json({ ok: true, mustChange: !!u.mustChange });
  });
  app.post('/api/partner/logout', (req, res) => { const t = parseCookies(req).psid; if (t) sessions.delete(t); cookie(res, '', 0); res.json({ ok: true }); });
  /** 비밀번호를 잊었을 때: 아이디(사업자등록번호)로 초기화 요청 → 관리자 승인 대기. 있는 아이디인지 알려 주지 않음 */
  app.post('/api/partner/reset-request', (req, res) => {
    const ip = req.ip || ''; const r = (resetRate.get(ip) || []).filter((t) => t > Date.now() - 10 * 60e3);
    if (r.length >= 3) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
    resetRate.set(ip, [...r, Date.now()]);
    const id = normId(req.body?.username); if (bizDigits(id).length < 10) return res.status(400).json({ error: '사업자등록번호 10자리를 적어 주세요.' });
    const u = db.partnerUsers.find((x) => x.username === id && x.active !== false); const p = u && partnerOf(u);
    if (u && p && !u.resetRequestedAt) {
      u.resetRequestedAt = now(); syncPending(p);
      p.logs = [{ at: now(), by: `${p.name} (포털)`, text: `비밀번호 초기화 요청 · 아이디 ${u.username}` }, ...(p.logs || [])]; p.updatedAt = now(); save();
      const n = getNotifier(); if (n) n.onInquiry({ no: p.no, type: '비밀번호 초기화 요청', name: p.name, phone: '', message: `제휴 법인 포털 아이디 ${u.username} · 관리자 > 제휴 법인 DB에서 승인해 주세요.`, source: '제휴 법인 포털', createdAt: now() }).catch(() => {});
    }
    res.json({ ok: true });
  });
  app.post('/api/partner/password', pAuth, (req, res) => {
    const { current, next } = req.body || {};
    if (!verifyPassword(String(current || ''), req.puser.password)) return res.status(400).json({ error: '지금 비밀번호가 맞지 않습니다.' });
    if (!strongPw(next)) return res.status(400).json({ error: '새 비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요.' });
    if (next === current) return res.status(400).json({ error: '지금과 다른 비밀번호로 정해 주세요.' });
    if (bizDigits(next).length === String(next).length && String(req.partner.bizNo || '').replace(/\D/g, '').includes(next)) return res.status(400).json({ error: '사업자등록번호와 겹치지 않는 비밀번호로 정해 주세요.' });
    req.puser.password = hashPassword(next); req.puser.mustChange = false; req.puser.pwChangedAt = now();
    for (const [t, s] of sessions) if (s.userId === req.puser.id && t !== req.ptoken) sessions.delete(t); // 다른 곳 접속은 끊기
    save(); res.json({ ok: true });
  });

  /* ---------- 포털: 내 정보 · 제휴 내용 ---------- */
  app.get('/api/partner/me', pAuth, (req, res) => {
    const p = req.partner, S = db.settings || {};
    res.json({
      user: { name: req.puser.name || '', phone: req.puser.phone || '', username: req.puser.username, mustChange: !!req.puser.mustChange },
      partner: { no: p.no, name: p.name, status: p.status, startDate: p.startDate || '', endDate: p.endDate || '', benefit: p.benefit || '', terms: p.terms || '' },
      contact: { consult: S.phoneConsult || '1668-0331', emergency: S.phoneEmergency || S.phoneConsult || '1668-0331' },
      kinds: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, { label: v.label, fields: v.fields, need: v.need }])),
    });
  });

  /* ---------- 포털: 접수하기 · 접수 내역 ---------- */
  app.post('/api/partner/requests', pAuth, ready, (req, res) => {
    const r = (rate.get(req.puser.id) || []).filter((t) => t > Date.now() - 60e3);
    if (r.length >= 6) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
    rate.set(req.puser.id, [...r, Date.now()]);
    const K = KINDS[req.body?.kind]; if (!K) return res.status(400).json({ error: '접수 종류를 골라 주세요.' });
    const f = req.body?.fields || {}, v = {};
    Object.keys(K.fields).forEach((k) => { v[k] = String(f[k] ?? '').trim().slice(0, k === 'memo' ? 1000 : 120); });
    const miss = K.need.filter((k) => !v[k]); if (miss.length) return res.status(400).json({ error: `${miss.map((k) => K.fields[k]).join(', ')}을(를) 적어 주세요.` });
    const phone = v[K.phone].replace(/[^0-9-]/g, '').slice(0, 20);
    if (phone.replace(/-/g, '').length < 9) return res.status(400).json({ error: `${K.fields[K.phone]}를 확인해 주세요.` });
    const lines = Object.entries(K.fields).filter(([k]) => v[k] && k !== K.main && k !== K.phone).map(([k, l]) => `${l}: ${v[k]}`);
    const p = req.partner;
    const item = {
      id: uid('inq_'), no: 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'),
      name: v[K.main], phone, type: K.type, product: '', region: v.region || v.hall || '',
      message: `[${K.label}] ${p.name}\n${lines.join('\n')}`.slice(0, 2000),
      source: '제휴 법인 포털', category: '법인제휴', partnerId: p.id, partnerName: p.name, partnerKind: K.label,
      requestedBy: req.puser.name || req.puser.username, status: '접수', manager: '', logs: [], createdAt: now(), updatedAt: now(),
    };
    const plain = { ...item };
    vault.sealGeneric('inquiries', item);
    db.inquiries.unshift(item);
    p.inquiryIds = [...new Set([item.id, ...(p.inquiryIds || [])])].slice(0, 500);
    p.logs = [{ at: now(), by: `${p.name} ${req.puser.name || req.puser.username}`, text: `${K.label} ${item.no} (포털)` }, ...(p.logs || [])];
    p.updatedAt = now();
    save();
    res.json({ ok: true, no: item.no });
    const n = getNotifier(); if (n) n.onInquiry({ ...plain, type: `${K.label} · ${p.name}` }).catch((e) => console.error('[알림]', e.message));
  });
  app.get('/api/partner/requests', pAuth, ready, (req, res) => {
    const KL = Object.fromEntries(Object.values(KINDS).map((k) => [k.type, k.label]));
    res.json(db.inquiries.filter((i) => i.partnerId === req.partner.id && i.source === '제휴 법인 포털').slice(0, 100).map((i) => ({
      no: i.no, at: i.createdAt, kind: i.partnerKind || KL[i.type] || i.type, status: i.status, by: i.requestedBy || '', who: maskN(i.enc ? '' : i.name) || '',
    })));
  });

  /* ---------- 관리자: 법인 담당자 계정 (최대 2개) ---------- */
  const findP = (req, res) => { const p = db.partners.find((x) => x.id === req.params.id); if (!p) res.status(404).json({ error: '없음' }); return p; };
  app.get('/api/admin/partners/:id/accounts', auth, (req, res) => { const p = findP(req, res); if (!p) return; res.json({ max: MAX_ACCOUNTS, accounts: db.partnerUsers.filter((u) => u.partnerId === p.id).map(pubUser) }); });
  app.post('/api/admin/partners/:id/accounts', auth, (req, res) => {
    const p = findP(req, res); if (!p) return;
    const mine = db.partnerUsers.filter((u) => u.partnerId === p.id);
    if (mine.length >= MAX_ACCOUNTS) return res.status(400).json({ error: `계정은 법인마다 최대 ${MAX_ACCOUNTS}개까지 만들 수 있습니다.` });
    const biz = bizDigits(p.bizNo); if (biz.length !== 10) return res.status(400).json({ error: '먼저 법인 정보에 사업자등록번호 10자리를 넣고 저장해 주세요.' });
    const username = mine.some((u) => u.username === biz) ? biz + '-2' : biz;
    if (db.partnerUsers.some((u) => u.username === username)) return res.status(400).json({ error: '같은 사업자등록번호로 만든 계정이 다른 법인에 있습니다. 사업자등록번호를 확인해 주세요.' });
    const u = { id: uid('pu_'), partnerId: p.id, username, name: String(req.body?.name || '').trim().slice(0, 30), phone: String(req.body?.phone || '').replace(/[^0-9-]/g, '').slice(0, 20), password: hashPassword(initPw(p)), mustChange: true, active: true, createdAt: now() };
    db.partnerUsers.push(u); save();
    logActivity(req, req.admin, { action: '등록', menu: 'partners', target: `${p.no} ${p.name} 포털 계정 ${username}` });
    res.json({ account: pubUser(u) });
  });
  const findU = (req, res) => { const u = db.partnerUsers.find((x) => x.id === req.params.uid && x.partnerId === req.params.id); if (!u) res.status(404).json({ error: '계정이 없습니다.' }); return u; };
  const kick = (u) => { for (const [t, s] of sessions) if (s.userId === u.id) sessions.delete(t); };
  /** 비밀번호 초기화 (초기화 요청 승인 포함): 사업자등록번호 뒷자리 5자리로 되돌리고, 들어오면 다시 바꾸게 함 */
  app.post('/api/admin/partners/:id/accounts/:uid/reset', auth, (req, res) => {
    const u = findU(req, res); if (!u) return; const p = partnerOf(u);
    if (bizDigits(p && p.bizNo).length !== 10) return res.status(400).json({ error: '법인 정보에 사업자등록번호 10자리가 없어 초기화할 수 없습니다.' });
    const asked = !!u.resetRequestedAt;
    u.password = hashPassword(initPw(p)); u.mustChange = true; delete u.resetRequestedAt; kick(u); syncPending(p);
    p.logs = [{ at: now(), by: req.admin.name || req.admin.username, text: `${asked ? '초기화 요청 승인' : '비밀번호 초기화'} · 아이디 ${u.username}` }, ...(p.logs || [])]; p.updatedAt = now();
    save();
    logActivity(req, req.admin, { action: '수정', menu: 'partners', target: `포털 계정 ${u.username} 비밀번호 초기화${asked ? ' (요청 승인)' : ''}` });
    res.json({ account: pubUser(u) });
  });
  app.post('/api/admin/partners/:id/accounts/:uid/deny', auth, (req, res) => {
    const u = findU(req, res); if (!u) return; const p = partnerOf(u);
    delete u.resetRequestedAt; syncPending(p); save(); res.json({ account: pubUser(u) });
  });
  app.put('/api/admin/partners/:id/accounts/:uid', auth, (req, res) => {
    const u = findU(req, res); if (!u) return; const b = req.body || {};
    if ('name' in b) u.name = String(b.name || '').trim().slice(0, 30);
    if ('phone' in b) u.phone = String(b.phone || '').replace(/[^0-9-]/g, '').slice(0, 20);
    if ('active' in b) { u.active = !!b.active; if (!u.active) kick(u); }
    save(); res.json({ account: pubUser(u) });
  });
  app.delete('/api/admin/partners/:id/accounts/:uid', auth, (req, res) => {
    const u = findU(req, res); if (!u) return;
    kick(u); db.partnerUsers = db.partnerUsers.filter((x) => x.id !== u.id); const pp = partnerOf(u); if (pp) syncPending(pp); save();
    logActivity(req, req.admin, { action: '삭제', menu: 'partners', target: `포털 계정 ${u.username}` });
    res.json({ ok: true });
  });
  /** 제휴 법인이 지워지면 그 계정도 함께 정리 */
  const prune = () => { const ids = new Set(db.partners.map((p) => p.id)); const before = db.partnerUsers.length; db.partnerUsers = db.partnerUsers.filter((u) => ids.has(u.partnerId)); return before !== db.partnerUsers.length; };
  return { KINDS, prune, MAX_ACCOUNTS };
};
