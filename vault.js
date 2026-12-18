/**
 * 헬스플러스 회원정보 금고 (개인정보 암호화 보관 · 휴대폰 인증 열람)
 *
 * 저장
 *  - 이름·휴대폰·생년월일·성별·이메일·주소는 회원마다 새 AES-256-GCM 키로 암호화하고,
 *    그 키는 "자물쇠(공개키, RSA-OAEP 3072)"로 잠가 둡니다. 잠그는 데는 비밀이 필요 없어 가입은 언제나 됩니다.
 *  - 목록에는 가린 값(김○○, 010-****-5678)만 따로 둡니다.
 *
 * 열기
 *  - 여는 열쇠(개인키)는 시크릿키(scrypt)로 암호화해 둡니다. 시크릿키 자체는 서버 어디에도 저장하지 않습니다.
 *    → data/db.json 과 data/secret.key 가 함께 유출돼도 시크릿키 없이는 못 엽니다.
 *  - 비상 복구키로도 같은 개인키를 열 수 있습니다(마스터 금고 보관용).
 *  - 서버를 켤 때마다 마스터가 시크릿키(또는 복구키)를 한 번 넣어 "잠금 해제" → 개인키는 메모리에만 있음.
 *  - 회원정보 보기는 관리자 본인 휴대폰 문자 인증번호를 넣은 뒤 30분 동안만. 열람할 때마다 활동 기록에 남김.
 */
const crypto = require('crypto');

module.exports = function vaultModule({ app, auth, db, save, sendSms, logActivity, isMaster }) {
  const PII = ['name', 'phone', 'birth', 'gender', 'email', 'zip', 'address', 'addressDetail'];
  const VIEW_MIN = 30;
  const now = () => new Date().toISOString();
  const b64 = (b) => Buffer.from(b).toString('base64');
  const unb64 = (s) => Buffer.from(String(s || ''), 'base64');

  let priv = null; // 잠금 해제된 개인키 (메모리에만)
  const V = () => db.vault || null;

  /* ---------- 가린 값 ---------- */
  const maskName = (n) => { n = String(n || ''); return n ? n.slice(0, 1) + '○'.repeat(Math.max(1, n.length - 2)) + (n.length > 2 ? n.slice(-1) : '') : ''; };
  const maskPhone = (p) => String(p || '').replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');
  const masks = (o) => ({ nameMask: maskName(o.name), phoneMask: maskPhone(o.phone) });

  /* ---------- 키 ---------- */
  const newKeyText = (prefix) => prefix + '-' + crypto.randomBytes(15).toString('base64').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 20).match(/.{1,4}/g).join('-');
  const normKey = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  function wrapPriv(pem, keyText) {
    const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
    const k = crypto.scryptSync(normKey(keyText), salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const c = crypto.createCipheriv('aes-256-gcm', k, iv);
    const d = Buffer.concat([c.update(pem, 'utf8'), c.final()]);
    return { salt: b64(salt), iv: b64(iv), t: b64(c.getAuthTag()), d: b64(d) };
  }
  function unwrapPriv(w, keyText) {
    if (!w) return null;
    try {
      const k = crypto.scryptSync(normKey(keyText), unb64(w.salt), 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
      const dd = crypto.createDecipheriv('aes-256-gcm', k, unb64(w.iv)); dd.setAuthTag(unb64(w.t));
      return Buffer.concat([dd.update(unb64(w.d)), dd.final()]).toString('utf8');
    } catch { return null; }
  }

  /* ---------- 봉인 / 열기 ---------- */
  function seal(obj) {
    const v = V(); if (!v) return null;
    const key = crypto.randomBytes(32), iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const d = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
    const k = crypto.publicEncrypt({ key: v.pub, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
    return { v: 1, k: b64(k), iv: b64(iv), t: b64(c.getAuthTag()), d: b64(d) };
  }
  function open(enc) {
    if (!enc || !priv) return null;
    const key = crypto.privateDecrypt({ key: priv, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, unb64(enc.k));
    const dd = crypto.createDecipheriv('aes-256-gcm', key, unb64(enc.iv)); dd.setAuthTag(unb64(enc.t));
    return JSON.parse(Buffer.concat([dd.update(unb64(enc.d)), dd.final()]).toString('utf8'));
  }
  /** 회원(또는 신청서) 객체의 개인정보를 봉인: 평문 칸은 지우고 enc·가린 값만 남김. 금고 설정 전이면 그대로 둠 */
  function sealRecord(rec, src) {
    const s = src || rec;
    if (!V()) return rec;
    const pii = {}; PII.forEach((k) => { if (s[k] != null && s[k] !== '') pii[k] = s[k]; });
    Object.assign(rec, masks(pii), { enc: seal(pii) });
    PII.forEach((k) => delete rec[k]);
    return rec;
  }
  const plainCount = () => db.members.filter((m) => !m.enc && PII.some((k) => m[k])).length + (db.memberOrders || []).filter((o) => o.applicant && !o.enc).length;
  function sealAll() {
    db.members.forEach((m) => { if (!m.enc && PII.some((k) => m[k])) sealRecord(m); });
    (db.memberOrders || []).forEach((o) => { if (o.applicant && !o.enc) { const a = o.applicant; Object.assign(o, masks(a), { enc: seal(a) }); delete o.applicant; } });
  }

  /* ---------- 세션 열람 허가 ---------- */
  const viewOk = (req) => !!(priv && req.sess && req.sess.piiUntil && req.sess.piiUntil > Date.now());
  const need = (req, res) => {
    if (!V()) return res.status(400).json({ error: '회원정보 암호화가 아직 설정되지 않았습니다. 마스터가 설정 > 회원정보 금고에서 먼저 설정하세요.' }), false;
    if (!priv) return res.status(423).json({ error: '금고가 잠겨 있습니다. 서버가 다시 켜져서 마스터가 시크릿키로 잠금 해제해야 합니다.', locked: true }), false;
    if (!viewOk(req)) return res.status(403).json({ error: '휴대폰 인증 후 볼 수 있습니다.', needOtp: true }), false;
    return true;
  };

  /* ---------- 상태 ---------- */
  app.get('/api/admin/vault/status', auth, (req, res) => {
    const v = V(), me = req.admin;
    res.json({
      setup: !!v, unlocked: !!priv, createdAt: v ? v.createdAt : '', rotatedAt: v ? v.rotatedAt || '' : '', fingerprint: v ? v.fp : '',
      viewUntil: viewOk(req) ? req.sess.piiUntil : 0, myPhone: me.phone ? maskPhone(me.phone) : '', plain: plainCount(), master: isMaster(me),
      phonesMissing: isMaster(me) ? db.admins.filter((a) => a.active !== false && !a.phone).map((a) => a.name || a.username) : undefined,
    });
  });

  /* ---------- 마스터: 처음 설정 → 시크릿키·복구키를 한 번만 보여줌 ---------- */
  app.post('/api/admin/vault/setup', auth, (req, res) => {
    if (V()) return res.status(400).json({ error: '이미 설정되어 있습니다.' });
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 3072, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
    const secretKey = newKeyText('HP'), recoveryKey = newKeyText('RC');
    db.vault = {
      pub: publicKey, wrap: wrapPriv(privateKey, secretKey), wrapRecovery: wrapPriv(privateKey, recoveryKey),
      fp: crypto.createHash('sha256').update(publicKey).digest('hex').slice(0, 12), createdAt: now(), by: req.admin.username,
    };
    priv = privateKey;
    const n = plainCount();
    sealAll();
    save();
    logActivity(req, req.admin, { action: '회원정보 금고 설정', menu: '회원정보 금고', target: `기존 ${n}건 암호화` });
    res.json({ ok: true, secretKey, recoveryKey, sealed: n });
  });

  /* ---------- 마스터: 잠금 해제 / 잠그기 / 시크릿키 바꾸기 ---------- */
  const fails = { n: 0, until: 0 };
  app.post('/api/admin/vault/unlock', auth, (req, res) => {
    const v = V(); if (!v) return res.status(400).json({ error: '아직 설정되지 않았습니다.' });
    if (fails.until > Date.now()) return res.status(429).json({ error: '여러 번 틀려 잠시 막혔습니다. 5분 뒤 다시 시도하세요.' });
    const key = (req.body || {}).key;
    const p = unwrapPriv(v.wrap, key) || unwrapPriv(v.wrapRecovery, key);
    if (!p) {
      fails.n++; if (fails.n >= 5) { fails.n = 0; fails.until = Date.now() + 5 * 60e3; }
      logActivity(req, req.admin, { action: '금고 잠금 해제 실패', menu: '회원정보 금고', target: '' });
      return res.status(400).json({ error: '시크릿키(또는 복구키)가 맞지 않습니다.' });
    }
    fails.n = 0; priv = p;
    if (plainCount()) { sealAll(); save(); }
    logActivity(req, req.admin, { action: '금고 잠금 해제', menu: '회원정보 금고', target: unwrapPriv(v.wrap, key) ? '시크릿키' : '비상 복구키' });
    res.json({ ok: true });
  });
  app.post('/api/admin/vault/lock', auth, (req, res) => {
    priv = null;
    logActivity(req, req.admin, { action: '금고 잠그기', menu: '회원정보 금고', target: '' });
    res.json({ ok: true });
  });
  app.post('/api/admin/vault/rotate', auth, (req, res) => {
    const v = V(); if (!v) return res.status(400).json({ error: '아직 설정되지 않았습니다.' });
    if (!priv) return res.status(423).json({ error: '먼저 지금 시크릿키로 잠금 해제하세요.' });
    const which = (req.body || {}).which === 'recovery' ? 'recovery' : 'secret';
    const key = newKeyText(which === 'recovery' ? 'RC' : 'HP');
    if (which === 'recovery') v.wrapRecovery = wrapPriv(priv, key); else v.wrap = wrapPriv(priv, key);
    v.rotatedAt = now(); save();
    logActivity(req, req.admin, { action: which === 'recovery' ? '비상 복구키 새로 발급' : '시크릿키 바꾸기', menu: '회원정보 금고', target: '이전 키는 더 이상 쓸 수 없음' });
    res.json({ ok: true, which, key });
  });

  /* ---------- 관리자: 휴대폰 인증 → 30분 열람 ---------- */
  const otps = new Map(); // adminId → { hash, exp, tries, sentAt }
  const hashCode = (c) => crypto.createHash('sha256').update('otp:' + c).digest('hex');
  app.post('/api/admin/vault/otp', auth, async (req, res) => {
    if (!V()) return res.status(400).json({ error: '회원정보 암호화가 아직 설정되지 않았습니다.' });
    if (!priv) return res.status(423).json({ error: '금고가 잠겨 있습니다. 마스터가 시크릿키로 잠금 해제해야 합니다.', locked: true });
    const a = req.admin;
    const phone = String(a.phone || '').replace(/\D/g, '');
    if (!/^01\d{8,9}$/.test(phone)) return res.status(400).json({ error: '내 계정에 휴대폰 번호가 없습니다. 마스터에게 관리자·권한에서 번호 등록을 요청하세요.' });
    const prev = otps.get(a.id);
    if (prev && Date.now() - prev.sentAt < 60e3) return res.status(429).json({ error: '인증번호는 1분에 한 번 보낼 수 있습니다.' });
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    try { if (process.env.VAULT_TEST_OTP !== '1') await sendSms([phone], `[3일의약속 관리자] 회원정보 열람 인증번호 ${code} (5분 안에 입력)`); }
    catch (e) { return res.status(400).json({ error: '문자를 보내지 못했습니다: ' + e.message + ' (상담 알림(메일·문자)의 문자 설정을 확인하세요)' }); }
    otps.set(a.id, { hash: hashCode(code), exp: Date.now() + 5 * 60e3, tries: 0, sentAt: Date.now() });
    logActivity(req, a, { action: '열람 인증번호 발송', menu: '헬스플러스 회원', target: maskPhone(a.phone) });
    res.json({ ok: true, to: maskPhone(a.phone), ...(process.env.VAULT_TEST_OTP === '1' ? { testCode: code } : {}) });
  });
  app.post('/api/admin/vault/verify', auth, (req, res) => {
    const o = otps.get(req.admin.id);
    if (!o || o.exp < Date.now()) return res.status(400).json({ error: '인증번호가 만료되었습니다. 다시 받아 주세요.' });
    if (o.tries >= 5) { otps.delete(req.admin.id); return res.status(400).json({ error: '5번 틀려 인증번호가 취소되었습니다. 다시 받아 주세요.' }); }
    const code = String((req.body || {}).code || '').replace(/\D/g, '');
    if (!crypto.timingSafeEqual(Buffer.from(hashCode(code)), Buffer.from(o.hash))) { o.tries++; return res.status(400).json({ error: `인증번호가 맞지 않습니다. (${5 - o.tries}번 남음)` }); }
    otps.delete(req.admin.id);
    req.sess.piiUntil = Date.now() + VIEW_MIN * 60e3;
    logActivity(req, req.admin, { action: '회원정보 열람 인증', menu: '헬스플러스 회원', target: `${VIEW_MIN}분` });
    res.json({ ok: true, viewUntil: req.sess.piiUntil });
  });
  app.post('/api/admin/vault/end', auth, (req, res) => { if (req.sess) req.sess.piiUntil = 0; res.json({ ok: true }); });

  /* ---------- 회원 목록 · 수정 (개인정보는 가린 값만, 원문은 인증 후) ---------- */
  const listView = (m) => { const { enc, ...rest } = m; return { ...rest, encrypted: !!enc, ...(enc ? {} : masks(m)) }; };
  app.get('/api/admin/members', auth, (req, res) => res.json(db.members.map(listView)));
  app.post('/api/admin/members', auth, (req, res) => {
    const b = { ...(req.body || {}) }; delete b.id; delete b.enc;
    if (!b.name || !b.phone) return res.status(400).json({ error: '이름과 휴대폰을 입력하세요.' });
    const item = { id: 'mem_' + crypto.randomBytes(6).toString('hex'), status: '정상', usedCount: 0, ...b, no: b.no || 'HP' + String(db.members.length + 1).padStart(5, '0'), source: '관리자 등록', createdAt: now(), updatedAt: now() };
    sealRecord(item);
    db.members.unshift(item); save();
    res.json(listView(item));
  });
  app.put('/api/admin/members/:id', auth, (req, res) => {
    const m = db.members.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: '없음' });
    const b = { ...(req.body || {}) };
    ['id', 'createdAt', 'enc', 'nameMask', 'phoneMask', 'encrypted'].forEach((k) => delete b[k]);
    const piiIn = PII.filter((k) => k in b);
    if (piiIn.length && m.enc) {
      if (!need(req, res)) return;
      const cur = open(m.enc) || {};
      piiIn.forEach((k) => { cur[k] = b[k]; delete b[k]; });
      Object.assign(m, masks(cur), { enc: seal(cur) });
      logActivity(req, req.admin, { action: '회원정보 수정', menu: '헬스플러스 회원', target: `${m.no} ${m.nameMask}` });
    }
    Object.assign(m, b, { updatedAt: now() });
    if (!m.enc && V()) sealRecord(m);
    save();
    res.json(listView(m));
  });
  /** 한 명 원문 보기 (인증 후) */
  app.get('/api/admin/members/:id/pii', auth, (req, res) => {
    if (!need(req, res)) return;
    const m = db.members.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: '없음' });
    const pii = m.enc ? open(m.enc) : Object.fromEntries(PII.map((k) => [k, m[k] || '']));
    logActivity(req, req.admin, { action: '회원정보 열람', menu: '헬스플러스 회원', target: `${m.no} ${m.nameMask || ''}` });
    res.json(pii);
  });
  /** 엑셀 업로드로 회원 여러 명 등록·수정 (개인정보는 저장할 때 바로 암호화)
   *  - 회원번호가 있는 회원이면: 상태·메모 등은 바로 수정, 개인정보(이름·연락처 등) 수정은 휴대폰 인증 중일 때만
   *  - 없으면 새 회원. 같은 휴대폰 번호의 회원이 이미 있으면 건너뜀 */
  app.post('/api/admin/members/import', auth, (req, res) => {
    const rows = Array.isArray((req.body || {}).rows) ? req.body.rows.slice(0, 2000) : [];
    if (!rows.length) return res.status(400).json({ error: '올릴 회원이 없습니다.' });
    const digits = (s) => String(s || '').replace(/\D/g, '');
    const plainOf = (m) => (m.enc ? (priv ? open(m.enc) : null) : m);
    const known = new Set(); let unknownPhones = false;
    db.members.forEach((m) => { const p = plainOf(m); if (p && p.phone) known.add(digits(p.phone)); else if (m.enc) unknownPhones = true; });
    const maskKey = (n, p) => maskName(n) + '|' + maskPhone(p);
    const masksSeen = new Set(db.members.map((m) => (m.nameMask || maskName(m.name)) + '|' + (m.phoneMask || maskPhone(m.phone))));
    const OK_ST = ['정상', '결제 전', '해지', '환불'];
    let added = 0, updated = 0; const skipped = [];
    rows.forEach((r, i) => {
      const line = r._line || i + 2;
      const o = {}; Object.keys(r).forEach((k) => { if (k !== '_line' && r[k] !== '' && r[k] != null) o[k] = typeof r[k] === 'string' ? r[k].trim().slice(0, 500) : r[k]; });
      if (o.status && !OK_ST.includes(o.status)) delete o.status;
      if ('marketing' in o) o.marketing = /^(예|y|yes|true|o|동의|1)$/i.test(String(o.marketing));
      ['usedCount', 'fee'].forEach((k) => { if (k in o) o[k] = Number(String(o[k]).replace(/[^\d.-]/g, '')) || 0; });
      const ex = o.no ? db.members.find((m) => m.no === o.no) : null;
      if (ex) {
        const pii = PII.filter((k) => k in o);
        if (pii.length && ex.enc && !viewOk(req)) { pii.forEach((k) => delete o[k]); skipped.push({ line, name: ex.nameMask, reason: '개인정보 수정은 휴대폰 인증 후 다시 올려 주세요 (나머지 칸은 반영)' }); }
        if (pii.some((k) => k in o)) {
          const cur = (ex.enc ? open(ex.enc) : Object.fromEntries(PII.map((k) => [k, ex[k]]))) || {};
          PII.forEach((k) => { if (k in o) { cur[k] = o[k]; delete o[k]; } });
          if (V()) Object.assign(ex, masks(cur), { enc: seal(cur) }); else Object.assign(ex, cur);
        }
        delete o.no; Object.assign(ex, o, { updatedAt: now() }); updated++;
        return;
      }
      if (!o.name || !o.phone) { skipped.push({ line, name: o.name ? maskName(o.name) : '', reason: '이름과 휴대폰은 꼭 적어야 합니다' }); return; }
      const d = digits(o.phone);
      if (known.has(d) || (unknownPhones && masksSeen.has(maskKey(o.name, o.phone)))) { skipped.push({ line, name: maskName(o.name), reason: known.has(d) ? '같은 휴대폰 번호의 회원이 이미 있습니다' : '같은 이름·번호로 보이는 회원이 이미 있습니다 (금고 잠김으로 정확히 비교 못 함)' }); return; }
      known.add(d); masksSeen.add(maskKey(o.name, o.phone));
      const item = { id: 'mem_' + crypto.randomBytes(6).toString('hex'), status: '정상', usedCount: 0, ...o, no: o.no || 'HP' + String(db.members.length + 1).padStart(5, '0'), source: '엑셀 업로드', createdAt: o.joinedAt ? new Date(o.joinedAt).toISOString() : now(), updatedAt: now() };
      delete item.joinedAt;
      if (isNaN(new Date(item.createdAt))) item.createdAt = now();
      sealRecord(item); db.members.unshift(item); added++;
    });
    save();
    logActivity(req, req.admin, { action: '회원 엑셀 업로드', menu: '헬스플러스 회원', target: `추가 ${added} · 수정 ${updated} · 건너뜀 ${skipped.length}` });
    res.json({ ok: true, added, updated, skipped });
  });

  /** 엑셀용 원문 (인증 후, 선택한 회원만) */
  app.post('/api/admin/members/export', auth, (req, res) => {
    if (!need(req, res)) return;
    const ids = new Set(Array.isArray((req.body || {}).ids) ? req.body.ids : []);
    const rows = db.members.filter((m) => ids.has(m.id)).map((m) => ({ id: m.id, ...(m.enc ? open(m.enc) : Object.fromEntries(PII.map((k) => [k, m[k] || '']))) }));
    logActivity(req, req.admin, { action: '회원정보 엑셀 내려받기', menu: '헬스플러스 회원', target: `${rows.length}명` });
    res.json(rows);
  });

  return { seal, sealRecord, masks, maskName, maskPhone, isSetup: () => !!V(), PII };
};
