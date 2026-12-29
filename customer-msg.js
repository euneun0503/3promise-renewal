/**
 * 고객 안내 문자 + 회원증서
 *  - 상황별 문자: 헬스플러스 가입 완료 · 장례 접수(상주/의전팀장) · 장례 종료 · 회원증서 보내기
 *    (문자 업체는 상담 알림 설정에서 고른 곳: 메일링크·솔라피·알리고)
 *  - 회원증서 링크: 관리자가 만들거나 가입 완료 때 자동으로 만듦.
 *    증서 내용(이름·번호·가입일)은 링크 안의 열쇠로만 풀리게 암호화해서 보관하므로,
 *    서버 자료가 새어 나가도 링크가 없으면 읽을 수 없습니다.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DEFAULT_TPL = {
  join: '[3일의약속] {이름}님, 헬스플러스 회원가입을 환영합니다.\n회원번호: {회원번호}\n회원증서 보기: {증서링크}\n문의 {상담번호}',
  cert: '[3일의약속] {이름}님의 헬스플러스 회원증서입니다.\n{증서링크}\n문의 {상담번호}',
  funeralOpen: '[3일의약속] {상주}님, 삼가 고인의 명복을 빕니다.\n장례 접수가 완료되었습니다.\n담당 의전팀: {의전팀} {팀장} {팀장연락처}\n24시간 장례접수 {장례접수번호}',
  funeralStaff: '[3일의약속 출동] {고인} / {장례식장}\n상주 {상주} {상주연락처}\n장례기간 {장례기간}\n접수번호 {접수번호}',
  funeralClose: '[3일의약속] {상주}님, 장례를 잘 마치셨습니다. 그동안 애쓰셨습니다.\n더 나은 서비스를 위해 만족도 조사에 참여해 주시면 감사하겠습니다.\n{설문링크}\n문의 {상담번호}',
  inqStaff: '[3일의약속 상담 배정] {고객}님 {고객연락처}\n지역 {지역} · {유형}\n내용: {문의내용}\n접수번호 {접수번호}\n빠른 연락 부탁드립니다.',
  inqCustomer: '[3일의약속] {고객}님, 상담 신청이 접수되었습니다.\n담당 의전팀장: {팀장} {팀장연락처}\n곧 연락드리겠습니다.\n24시간 장례접수 {장례접수번호}',
  inqChange: '[3일의약속] {고객}님, 담당 의전팀장이 변경되었습니다.\n새 담당: {팀장} {팀장연락처}\n곧 연락드리겠습니다.\n24시간 장례접수 {장례접수번호}',
  inqStaffOff: '[3일의약속] {이전팀장} 팀장님, 상담 {접수번호} ({고객}님) 담당이 다른 팀장으로 변경되었습니다.\n문의 {상담번호}',
};
const OLD_CLOSE = '[3일의약속] {상주}님, 장례를 잘 마치셨습니다. 그동안 애쓰셨습니다.\n정산·사후 문의는 {상담번호}로 연락 주세요.';
// 흐름: 상담 단계에서 의전팀장 배정 → 팀장·고객 둘 다 / 장례 진행 → 팀장에게만 / 결제 완납 + 장례 완료 → 고객에게 만족도 조사
const LABEL = { join: '가입 완료 (회원에게)', cert: '회원증서 보내기', inqStaff: '상담 배정 (의전팀장에게)', inqCustomer: '상담 배정 (고객에게 · 담당 팀장 안내)', inqChange: '팀장 변경 (고객에게 · 새 담당 안내)', inqStaffOff: '팀장 변경 (이전 팀장에게 · 배정 해제)', funeralStaff: '장례 진행 (의전팀장에게)', funeralClose: '완납 + 장례 완료 → 만족도 조사 (상주에게)' };

module.exports = function customerMsg({ app, auth, db, save, DATA_DIR, notifier }) {
  /* 서버 열쇠(secret.key)로 잠깐 보관할 값 암호화 — 가입 환영 문자용 */
  const keyFile = path.join(DATA_DIR, 'secret.key');
  let KEY;
  if (process.env.SNS_SECRET) KEY = crypto.createHash('sha256').update(process.env.SNS_SECRET).digest();
  else { if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 }); KEY = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'hex'); }
  const seal = (obj, key = KEY) => { const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key, iv); const d = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64'); };
  const open = (s, key = KEY) => { try { const b = Buffer.from(String(s), 'base64'); const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); } catch { return null; } };

  if (!db.custMsg || typeof db.custMsg !== 'object') db.custMsg = {};
  const C = db.custMsg;
  C.on = { join: false, cert: true, inqStaff: false, inqCustomer: false, inqChange: false, inqStaffOff: false, funeralStaff: false, funeralClose: false, ...(C.on || {}) };
  C.on.funeralOpen = false; // 장례 진행 단계에서는 고객에게 보내지 않음
  C.tpl = { ...DEFAULT_TPL, ...(C.tpl || {}) };
  if (C.tpl.funeralClose === OLD_CLOSE) C.tpl.funeralClose = DEFAULT_TPL.funeralClose;
  if (typeof C.surveyUrl !== 'string') C.surveyUrl = '';
  if (Array.isArray(C.custom)) C.custom.forEach((x) => { if (!x.to || x.to === 'all') x.to = /출동|의전팀장/.test(x.title + x.text) ? 'staff' : 'customer'; });
  if (!Array.isArray(C.custom)) C.custom = [{ id: 'c1', to: 'staff', title: '출동 요청', text: '[3일의약속] {이름}님, 장례 출동 요청드립니다. 확인 후 회신 부탁드립니다.\n문의 {장례접수번호}' }, { id: 'c2', to: 'customer', title: '일반 안내', text: '[3일의약속] {이름}님, 안녕하세요.\n\n문의 {상담번호}' }];
  if (!Array.isArray(db.certs)) db.certs = [];
  if (!Array.isArray(db.notifyLog)) db.notifyLog = [];

  const digits = (s) => String(s || '').replace(/\D/g, '');
  const S = () => db.settings || {};
  const fill = (tpl, v) => String(tpl || '').replace(/\{([^}]+)\}/g, (m, k) => (v[k] != null && v[k] !== '' ? String(v[k]) : ''))
    .split('\n').filter((line) => !/^[^:：]*[:：]\s*$/.test(line.trim())).join('\n').replace(/[ \t]+\n/g, '\n').trim();
  const log = (kind, target, result) => { db.notifyLog.unshift({ at: new Date().toISOString(), kind, target, email: '-', sms: result }); if (db.notifyLog.length > 300) db.notifyLog.length = 300; save(); };
  const base = (req) => (req ? `${req.protocol}://${req.get('host')}` : String(S().siteUrl || '').replace(/\/$/, ''));
  const common = () => ({ 상담번호: S().phoneConsult || '1668-0331', 장례접수번호: S().phoneEmergency || '1668-0332' });

  async function send(kind, phone, vars, target) {
    const to = digits(phone);
    if (to.length < 9) { log('고객 문자 · ' + LABEL[kind], target, '건너뜀: 받는 번호 없음'); return false; }
    try {
      await notifier.sendSms([to], fill(C.tpl[kind], { ...common(), ...vars }), '3일의약속 안내');
      log('고객 문자 · ' + LABEL[kind], target, '성공');
      return true;
    } catch (e) { log('고객 문자 · ' + LABEL[kind], target, '실패: ' + e.message); throw e; }
  }

  /* ---------- 회원증서 링크 ---------- */
  function makeCert({ name, grade, no, date, memberId }, req) {
    const token = crypto.randomBytes(18).toString('base64url');
    const key = crypto.createHash('sha256').update('cert:' + token).digest();
    const h = crypto.createHash('sha256').update(token).digest('hex');
    db.certs = db.certs.filter((x) => x.memberId !== memberId || !memberId); // 회원당 최신 링크 하나만 유효
    db.certs.unshift({ h, memberId: memberId || '', data: seal({ name: String(name || '').slice(0, 30), grade: String(grade || '헬스플러스').slice(0, 20), no: String(no || '').slice(0, 30), date: String(date || '').slice(0, 10) }, key), createdAt: new Date().toISOString() });
    if (db.certs.length > 20000) db.certs.length = 20000;
    save();
    return `${base(req)}/cert.html?t=${token}`;
  }
  app.get('/api/cert/:token', (req, res) => {
    const token = String(req.params.token || '');
    const h = crypto.createHash('sha256').update(token).digest('hex');
    const c = db.certs.find((x) => x.h === h);
    const v = c && open(c.data, crypto.createHash('sha256').update('cert:' + token).digest());
    if (!v) return res.status(404).json({ error: '회원증서를 찾을 수 없습니다. 링크가 바뀌었을 수 있으니 고객센터로 문의해 주세요.' });
    res.set('Cache-Control', 'no-store').set('X-Robots-Tag', 'noindex');
    res.json({ ...v, template: S().certTemplate || '/img/cert/cert_template.jpg' });
  });
  const certBody = (b) => ({ name: String(b.name || '').trim(), grade: String(b.grade || '헬스플러스').trim(), no: String(b.no || '').trim(), date: String(b.date || '').trim() });
  const certCheck = (v) => (!v.name || /○|\*/.test(v.name) ? '회원 이름이 가려져 있습니다. 개인정보를 연 상태(🔓)에서 다시 해 주세요.' : !v.no ? '회원번호가 비어 있습니다.' : '');
  app.post('/api/admin/members/:id/cert-link', auth, (req, res) => {
    const v = certBody(req.body || {}); const err = certCheck(v); if (err) return res.status(400).json({ error: err });
    res.json({ url: makeCert({ ...v, memberId: req.params.id }, req) });
  });
  app.post('/api/admin/members/:id/cert-send', auth, async (req, res) => {
    const b = req.body || {}; const v = certBody(b); const err = certCheck(v); if (err) return res.status(400).json({ error: err });
    if (digits(b.phone).length < 9 || /\*/.test(String(b.phone))) return res.status(400).json({ error: '받는 휴대폰 번호가 없거나 가려져 있습니다.' });
    const url = makeCert({ ...v, memberId: req.params.id }, req);
    try { await send('cert', b.phone, { 이름: v.name, 회원번호: v.no, 증서링크: url }, `${v.no} ${v.name.slice(0, 1)}○○`); res.json({ ok: true, url }); }
    catch (e) { res.status(400).json({ error: e.message, url }); }
  });

  /* ---------- 상황별 자동 문자 ---------- */
  /** 헬스플러스 가입·결제 완료 */
  function onJoin({ name, phone, no, date, memberId }, req) {
    if (!C.on.join) return;
    const url = makeCert({ name, grade: '헬스플러스', no, date, memberId }, req);
    send('join', phone, { 이름: name, 회원번호: no, 증서링크: url }, `${no} ${String(name || '').slice(0, 1)}○○`).catch((e) => console.error('[고객 문자]', e.message));
  }
  /** 장례 진행 저장 때: prev(이전 기록, 없으면 새 접수) · plain(화면에서 보낸 원문 값) */
  /** 상담신청 저장 때: 의전팀장이 새로 배정(또는 바뀜)되면 팀장과 고객에게 문자. view(col, rec) = 금고가 열려 있으면 원문 */
  function onInquiry(prev, cur, plain, view = (c, r) => r) {
    const p = { ...view('inquiries', cur), ...(plain || {}) };
    if (!p.staffId || (prev && prev.staffId === p.staffId)) return;
    if (!['접수', '상담중'].includes(p.status || '접수')) return;
    const staff = view('staff', (db.staff || []).find((x) => x.id === p.staffId) || {}) || {};
    const v = { 고객: p.name, 고객연락처: p.phone, 지역: p.region, 유형: [p.category, p.type].filter(Boolean).join(' '), 문의내용: String(p.message || '').replace(/\s+/g, ' ').slice(0, 60), 접수번호: p.no, 의전팀: staff.teamName || '', 팀장: staff.name || '', 팀장연락처: staff.phone || '' };
    const tag = p.no || '';
    const changed = !!(prev && prev.staffId);
    const err = (e) => console.error('[상담 배정 문자]', e.message);
    if (C.on.inqStaff) send('inqStaff', staff.phone, v, tag).catch(err); // 새 팀장
    if (!changed && C.on.inqCustomer) send('inqCustomer', p.phone, v, tag).catch(err);
    if (changed && C.on.inqChange) send('inqChange', p.phone, v, tag).catch(err); // 고객: 담당 변경 안내
    if (changed && C.on.inqStaffOff) { const old = view('staff', (db.staff || []).find((x) => x.id === prev.staffId) || {}) || {}; if (old.phone) send('inqStaffOff', old.phone, { ...v, 이전팀장: old.name || '' }, tag).catch(err); }
  }
  function onFuneral(prev, cur, plain, view = (c, r) => r) {
    const p = { ...view('funerals', cur), ...(plain || {}) };
    const staff = view('staff', (db.staff || []).find((x) => x.id === p.staffId) || {}) || {};
    const v = { 상주: p.chiefMourner, 상주연락처: p.chiefPhone, 고인: p.deceased, 장례식장: [p.funeralHall, p.hallRoom].filter(Boolean).join(' '), 장례기간: [p.startDate, p.endDate].filter(Boolean).join(' ~ '), 접수번호: p.no, 의전팀: staff.teamName || '', 팀장: staff.name || p.staffName || '', 팀장연락처: staff.phone || '' };
    const tag = `${p.no || ''}`;
    const run = (kind, phone) => send(kind, phone, v, tag).catch((e) => console.error('[고객 문자]', e.message));
    // 장례 진행: 의전팀장에게만 (고객에게는 보내지 않음)
    if (C.on.funeralStaff && p.staffId && (!prev || p.staffId !== prev.staffId)) run('funeralStaff', staff.phone);
    // 결제 완납 + 장례 완료가 둘 다 된 순간 한 번만 → 상주에게 만족도 조사
    const done = p.status === '완료' && p.payStatus === '완납';
    if (C.on.funeralClose && done && !cur.surveyAt) {
      cur.surveyAt = new Date().toISOString(); save();
      send('funeralClose', p.chiefPhone, { ...v, 설문링크: C.surveyUrl || '' }, tag).catch((e) => console.error('[만족도 조사 문자]', e.message));
    }
  }

  /* ---------- 관리자: 설정 ---------- */
  app.get('/api/admin/custmsg', auth, (req, res) => res.json({ on: C.on, tpl: C.tpl, surveyUrl: C.surveyUrl, custom: C.custom, defaults: DEFAULT_TPL, labels: LABEL, provider: (db.notify || {}).smsProvider || '', common: common() }));
  /* 직접 문자 보내기 (의전팀장·회원·상주 등): 저장한 문구 또는 직접 쓴 내용 */
  app.post('/api/admin/custmsg/send', auth, async (req, res) => {
    const b = req.body || {}; const to = digits(b.phone); const text = String(b.text || '').trim().slice(0, 1000);
    if (to.length < 9 || /\*/.test(String(b.phone))) return res.status(400).json({ error: '받는 휴대폰 번호가 없거나 가려져 있습니다.' });
    if (!text) return res.status(400).json({ error: '보낼 내용을 써 주세요.' });
    try { await notifier.sendSms([to], text, '3일의약속 안내'); log('직접 문자 · ' + String(b.label || '').slice(0, 30), `${req.admin.username} → ${to.slice(0, 3)}-****-${to.slice(-4)}`, '성공'); res.json({ ok: true }); }
    catch (e) { log('직접 문자 · ' + String(b.label || '').slice(0, 30), `${req.admin.username} → ${to.slice(-4)}`, '실패: ' + e.message); res.status(400).json({ error: e.message }); }
  });
  app.put('/api/admin/custmsg', auth, (req, res) => {
    const b = req.body || {};
    Object.keys(LABEL).forEach((k) => { if (b.on && k in b.on) C.on[k] = !!b.on[k]; if (b.tpl && typeof b.tpl[k] === 'string') C.tpl[k] = b.tpl[k].slice(0, 1000) || DEFAULT_TPL[k]; });
    if (typeof b.surveyUrl === 'string') { const u = b.surveyUrl.trim().slice(0, 500); if (u && !/^https?:\/\//i.test(u)) return res.status(400).json({ error: '만족도 조사 링크는 https:// 로 시작하는 주소를 넣어 주세요.' }); C.surveyUrl = u; }
    if (Array.isArray(b.custom)) C.custom = b.custom.slice(0, 50).map((x, i) => ({ id: String(x.id || 'c' + Date.now().toString(36) + i).slice(0, 30), to: ['staff', 'customer', 'inquiry', 'member', 'funeral', 'partner'].includes(x.to) ? x.to : 'customer', title: String(x.title || '').slice(0, 40) || '문구 ' + (i + 1), text: String(x.text || '').slice(0, 1000) })).filter((x) => x.text.trim());
    save(); res.json({ on: C.on, tpl: C.tpl, custom: C.custom, surveyUrl: C.surveyUrl });
  });
  app.post('/api/admin/custmsg/test', auth, async (req, res) => {
    const b = req.body || {}; const kind = LABEL[b.kind] ? b.kind : 'join';
    const sample = { 이름: '홍길동', 회원번호: 'P270100001', 증서링크: `${base(req)}/cert.html?t=예시`, 상주: '홍길동', 상주연락처: '010-0000-0000', 고인: '홍○○', 장례식장: '○○병원 장례식장 1호', 장례기간: '2027-01-01 ~ 2027-01-03', 접수번호: 'F-TEST', 의전팀: '○○팀', 팀장: '김팀장', 팀장연락처: '010-0000-0000', 고객: '홍길동', 고객연락처: '010-0000-0000', 지역: '서울 강남구', 유형: '일반상담 사전상담', 문의내용: '장례 절차와 비용이 궁금합니다', 이전팀장: '박팀장', 설문링크: C.surveyUrl || 'https://example.com/설문' };
    try { await send(kind, b.phone, sample, '테스트 ' + req.admin.username); res.json({ ok: true }); } catch (e) { res.status(400).json({ error: e.message }); }
  });

  /** 회원이 직접 '가입 확인'에서 회원증서 문자를 요청할 때 (확인된 본인 번호로만) */
  const sendCert = (phone, vars, target) => send('cert', phone, vars, target);
  return { onJoin, onFuneral, onInquiry, makeCert, sendCert, seal, open };
};
