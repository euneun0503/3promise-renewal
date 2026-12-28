/**
 * 개인정보 금고 — 헬스플러스 회원 · 상담신청 · 고객 DB · 장례 진행(정산)
 *
 * 저장
 *  - 개인정보 칸(이름·연락처·주소 등)은 기록마다 새 AES-256-GCM 키로 암호화하고, 그 키는 "자물쇠(공개키, RSA-OAEP 3072)"로 잠급니다.
 *    잠그는 데는 비밀이 필요 없어 홈페이지 상담·가입은 언제나 접수됩니다.
 *  - 원래 칸에는 가린 값(김○○, 010-****-5678)만 남기고, 같은 번호 찾기용으로 연락처 색인(HMAC)만 둡니다.
 *
 * 열기 (접속한 사람마다 따로)
 *  - 여는 열쇠(개인키)는 ① 관리자별 "열쇠 파일"(USB 보관) ② 마스터 시크릿키 ③ 비상 복구키 로만 풀 수 있게 각각 암호화해 둡니다.
 *    열쇠들은 서버에 저장하지 않습니다 → data/db.json · data/secret.key 가 새어도 열쇠 없이는 못 엽니다.
 *  - 관리자: 열쇠 파일(또는 마스터 시크릿키) + 본인 휴대폰 문자 인증 → 그 접속(세션)만 잠금 해제. 개인키는 메모리에만.
 *  - USB 모드: 화면이 15초마다 USB 안 열쇠 파일이 있는지 확인해 신호를 보냅니다. 신호가 끊기면(USB 뺌·창 닫음) 90초 안에 잠김.
 *  - 태블릿처럼 USB를 확인할 수 없는 곳은 열쇠 파일로 연 뒤 4시간. 시크릿키로 연 경우 30분.
 *  - 최대 8시간, 로그아웃·"잠그기"·서버 재시작 때 잠김. 열람·수정·엑셀은 활동 기록에 남김.
 */
const crypto = require('crypto');

module.exports = function vaultModule({ app, auth, db, save, sendSms, logActivity, isMaster, KEY, DATA_DIR }) {
  const fs = require('fs'), path = require('path');
  /** 서버 보관 열쇠(로그인 인증 방식용): 환경변수 VAULT_KEY 를 쓰면 DB·데이터 폴더와 완전히 떨어져 보관됨. 없으면 data/vault.key (DB 와 별도 파일) */
  let SERVER_KEY = null;
  const serverKey = (create) => {
    if (SERVER_KEY) return SERVER_KEY;
    if (process.env.VAULT_KEY) return (SERVER_KEY = crypto.createHash('sha256').update('vault:' + process.env.VAULT_KEY).digest());
    const kf = path.join(DATA_DIR || '.', 'vault.key');
    if (!fs.existsSync(kf)) { if (!create) return null; fs.writeFileSync(kf, crypto.randomBytes(32).toString('hex'), { mode: 0o600 }); }
    return (SERVER_KEY = Buffer.from(fs.readFileSync(kf, 'utf8').trim(), 'hex'));
  };
  const serverKeyWhere = () => (process.env.VAULT_KEY ? '환경변수 VAULT_KEY' : 'data/vault.key 파일');
  const now = () => new Date().toISOString();
  const b64 = (b) => Buffer.from(b).toString('base64');
  const unb64 = (s) => Buffer.from(String(s || ''), 'base64');
  const V = () => db.vault || null;
  /** 여는 방식: 'login' = 관리자 로그인 휴대폰 인증으로 자동 열림(서버가 열쇠 보관) · 'usb' = USB 열쇠 파일 + 휴대폰 인증 */
  const modeOf = () => (V() && V().wrapServer ? 'login' : 'usb');
  const serverPriv = () => { const v = V(); const k = v && v.wrapServer && serverKey(false); return k ? unwrapWith(k, v.wrapServer) : null; };
  const BEAT_MS = 90e3, MAX_MS = 8 * 3600e3, PLAIN_MS = 30 * 60e3, FILE_MS = 4 * 3600e3; // 태블릿 등 USB 확인이 안 되는 곳: 열쇠 파일로 연 뒤 4시간

  /* ---------- 암호화할 칸 (기록 종류별) ---------- */
  const PII = ['name', 'phone', 'birth', 'gender', 'email', 'zip', 'address', 'addressDetail']; // 헬스플러스 회원
  const SPEC = {
    inquiries: { fields: ['name', 'phone', 'region', 'message', 'email'], names: ['name'], phones: ['phone'] },
    customers: { fields: ['name', 'phone', 'phone2', 'email', 'address', 'deceasedName', 'memo'], names: ['name', 'deceasedName'], phones: ['phone', 'phone2'] },
    partners: { fields: ['contactName', 'contactPhone', 'contactEmail'], names: ['contactName'], phones: ['contactPhone'] },
    funerals: { fields: ['chiefMourner', 'chiefPhone', 'deceased', 'funeralHall', 'burial', 'relation', 'memberName', 'memberPhone', 'receiptName', 'receiptNo', 'reporterName', 'reporterPhone', 'reporterPhone2', 'payerName', 'payerPhone', 'cardApprovalNo', 'deceasedLocation', 'deceasedBirth'], names: ['chiefMourner', 'deceased', 'memberName', 'receiptName', 'reporterName', 'payerName'], phones: ['chiefPhone', 'memberPhone', 'receiptNo', 'reporterPhone', 'reporterPhone2', 'payerPhone'] },
    staff: { fields: ['phone', 'bank', 'bankAccount', 'accountHolder'], names: ['accountHolder'], phones: ['phone'] }, // 의전팀장 연락처·지급 계좌
  };

  /* ---------- 가린 값 · 연락처 색인 ---------- */
  const maskName = (n) => { n = String(n || ''); return n ? n.slice(0, 1) + '○'.repeat(Math.max(1, n.length - 2)) + (n.length > 2 ? n.slice(-1) : '') : ''; };
  const maskPhone = (p) => String(p || '').replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');
  const masks = (o) => ({ nameMask: maskName(o.name), phoneMask: maskPhone(o.phone) });
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const phoneIdx = (p) => (digits(p).length >= 9 ? crypto.createHmac('sha256', KEY).update('phone:' + digits(p)).digest('hex').slice(0, 32) : '');
  const nameIdx = (n) => { const t = String(n || '').replace(/\s/g, ''); return t ? crypto.createHmac('sha256', KEY).update('name:' + t).digest('hex').slice(0, 32) : ''; };
  const maskField = (spec, k, v) => (v == null || v === '' ? '' : spec.names.includes(k) ? maskName(v) : spec.phones.includes(k) ? maskPhone(v) : '🔒');

  /* ---------- 열쇠 ---------- */
  const newKeyText = (prefix) => prefix + '-' + crypto.randomBytes(15).toString('base64').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 20).match(/.{1,4}/g).join('-');
  const normKey = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
  function wrapWith(k, pem) {
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv);
    const d = Buffer.concat([c.update(pem, 'utf8'), c.final()]);
    return { iv: b64(iv), t: b64(c.getAuthTag()), d: b64(d) };
  }
  function unwrapWith(k, w) {
    try { const dd = crypto.createDecipheriv('aes-256-gcm', k, unb64(w.iv)); dd.setAuthTag(unb64(w.t)); return Buffer.concat([dd.update(unb64(w.d)), dd.final()]).toString('utf8'); } catch { return null; }
  }
  const wrapText = (pem, text) => { const salt = crypto.randomBytes(16); return { salt: b64(salt), ...wrapWith(crypto.scryptSync(normKey(text), salt, 32, SCRYPT), pem) }; };
  const unwrapText = (w, text) => (w ? unwrapWith(crypto.scryptSync(normKey(text), unb64(w.salt), 32, SCRYPT), w) : null);
  // 열쇠 파일: 32바이트 무작위 비밀 → HKDF 로 감쌈 (파일 자체가 충분히 길어 scrypt 불필요)
  const fileKey = (secret, kid) => Buffer.from(crypto.hkdfSync('sha256', unb64(secret), Buffer.from(kid), Buffer.from('3promise-keyfile-v1'), 32));

  /* ---------- 봉인 / 열기 ---------- */
  function seal(obj) {
    const v = V(); if (!v) return null;
    const key = crypto.randomBytes(32), iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const d = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
    const k = crypto.publicEncrypt({ key: v.pub, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
    return { v: 1, k: b64(k), iv: b64(iv), t: b64(c.getAuthTag()), d: b64(d) };
  }
  function open(enc, priv) {
    if (!enc || !priv) return null;
    try {
      const key = crypto.privateDecrypt({ key: priv, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, unb64(enc.k));
      const dd = crypto.createDecipheriv('aes-256-gcm', key, unb64(enc.iv)); dd.setAuthTag(unb64(enc.t));
      return JSON.parse(Buffer.concat([dd.update(unb64(enc.d)), dd.final()]).toString('utf8'));
    } catch { return null; }
  }

  /* ---------- 접속별 잠금 해제 (메모리에만) ---------- */
  const unlocked = new Map(); // sid → { priv, until, hard, mode, kid, by }
  const pending = new Map(); // sid → { priv, kid, via, otpHash, exp, tries, sentAt }
  const sidOf = (req) => (req.sess && req.sess.sid) || '';
  function privOf(req) {
    const u = unlocked.get(sidOf(req)); if (!u) return null;
    if (u.until < Date.now() || u.hard < Date.now()) { unlocked.delete(sidOf(req)); return null; }
    return u.priv;
  }
  setInterval(() => { const t = Date.now(); for (const [k, u] of unlocked) if (u.until < t || u.hard < t) unlocked.delete(k); }, 30e3).unref();
  const isOpen = (req) => !!privOf(req);
  const need = (req, res) => {
    if (!V()) return res.status(400).json({ error: '개인정보 암호화가 아직 설정되지 않았습니다. 마스터가 설정 > 회원정보 금고에서 먼저 설정하세요.' }), false;
    if (!isOpen(req)) return res.status(423).json({ error: '잠겨 있습니다. 열쇠(USB)와 휴대폰 인증으로 열어 주세요.', locked: true, needOtp: true }), false;
    return true;
  };

  /* ---------- 상담·고객·장례: 저장할 때 봉인, 보낼 때 가림/열기 ---------- */
  /** 새로 들어온(평문) 기록을 봉인: 평문 칸은 가린 값으로 바꾸고 enc·연락처 색인을 둠 */
  function sealGeneric(col, rec) {
    const spec = SPEC[col]; if (!spec || !V() || rec.enc) return rec;
    const pii = {}; spec.fields.forEach((k) => { if (rec[k] != null && rec[k] !== '') pii[k] = rec[k]; });
    if (!Object.keys(pii).length) return rec;
    rec.phoneIdx = spec.phones.map((k) => phoneIdx(pii[k])).filter(Boolean);
    rec.enc = seal(pii);
    spec.fields.forEach((k) => { if (k in pii) rec[k] = maskField(spec, k, pii[k]); });
    return rec;
  }
  /** 화면으로 보낼 때: 그 접속이 열려 있으면 원문, 아니면 가린 값 그대로 */
  function view(req, col, rec) {
    if (!rec) return rec;
    const { enc, phoneIdx: _pi, ...rest } = rec;
    if (!enc) return rest;
    const p = privOf(req); if (!p) return { ...rest, _locked: true };
    const pii = open(enc, p); return pii ? { ...rest, ...pii } : { ...rest, _locked: true };
  }
  /** 화면에서 저장할 때: 열려 있으면 개인정보 칸을 다시 봉인, 잠겨 있으면 개인정보 칸은 건드리지 않음 */
  function applyUpdate(req, col, rec, body) {
    const spec = SPEC[col]; if (!spec) return Object.assign(rec, body);
    delete body.enc; delete body.phoneIdx; delete body._locked;
    const touched = spec.fields.filter((k) => k in body);
    if (rec.enc && touched.length) {
      const p = privOf(req);
      if (!p) touched.forEach((k) => delete body[k]);
      else {
        const cur = open(rec.enc, p) || {};
        touched.forEach((k) => { if (body[k] === '' || body[k] == null) delete cur[k]; else cur[k] = body[k]; delete body[k]; });
        rec.enc = seal(cur); rec.phoneIdx = spec.phones.map((k) => phoneIdx(cur[k])).filter(Boolean);
        spec.fields.forEach((k) => { rec[k] = k in cur ? maskField(spec, k, cur[k]) : ''; });
      }
    }
    Object.assign(rec, body);
    if (!rec.enc) sealGeneric(col, rec);
    return rec;
  }
  /** 서버 안에서 원문이 필요할 때(같은 사람 찾기 등)는 연락처 색인으로 비교 */
  const samePhone = (a, b) => {
    const ia = a.phoneIdx && a.phoneIdx.length ? a.phoneIdx : [phoneIdx(a.phone || a.chiefPhone)];
    const ib = b.phoneIdx && b.phoneIdx.length ? b.phoneIdx : [phoneIdx(b.phone || b.chiefPhone)];
    return ia.some((x) => x && ib.includes(x));
  };

  /* ---------- 헬스플러스 회원 (기존 형식: nameMask·phoneMask + enc) ---------- */
  function sealRecord(rec, src) {
    const s = src || rec;
    if (!V()) return rec;
    const pii = {}; PII.forEach((k) => { if (s[k] != null && s[k] !== '') pii[k] = s[k]; });
    Object.assign(rec, masks(pii), { enc: seal(pii), phoneIdx: [phoneIdx(pii.phone)].filter(Boolean), nameIdx: nameIdx(pii.name) });
    PII.forEach((k) => delete rec[k]);
    return rec;
  }
  const plainGeneric = () => Object.keys(SPEC).reduce((n, col) => n + (db[col] || []).filter((r) => !r.enc && SPEC[col].fields.some((k) => r[k])).length, 0);
  const plainCount = () => db.members.filter((m) => !m.enc && PII.some((k) => m[k])).length + (db.memberOrders || []).filter((o) => o.applicant && !o.enc).length + plainGeneric();
  function sealAll() {
    db.members.forEach((m) => { if (!m.enc && PII.some((k) => m[k])) sealRecord(m); });
    (db.memberOrders || []).forEach((o) => { if (o.applicant && !o.enc) { const a = o.applicant; Object.assign(o, masks(a), { enc: seal(a) }); delete o.applicant; } });
    Object.keys(SPEC).forEach((col) => (db[col] || []).forEach((r) => sealGeneric(col, r)));
  }
  // 이 판을 처음 켰을 때: 금고가 이미 있으면 상담·고객·장례의 평문도 바로 봉인 (공개키만 있으면 됨)
  if (V() && plainCount()) { sealAll(); save(); }

  /* ---------- 상태 ---------- */
  app.get('/api/admin/vault/status', auth, (req, res) => {
    const v = V(), me = req.admin, u = unlocked.get(sidOf(req)), open_ = isOpen(req);
    res.json({
      setup: !!v, unlocked: open_, mode: open_ ? u.mode : '', until: open_ ? Math.min(u.until, u.hard) : 0, hard: open_ ? u.hard : 0,
      viewUntil: open_ ? Math.min(u.until, u.hard) : 0, // (예전 화면 호환)
      createdAt: v ? v.createdAt : '', rotatedAt: v ? v.rotatedAt || '' : '', fingerprint: v ? v.fp : '',
      myPhone: me.phone ? maskPhone(me.phone) : '', myKeys: v ? Object.values(v.keys || {}).filter((k) => k.adminId === me.id && !k.revokedAt).length : 0,
      vaultMode: v ? modeOf() : '', keyWhere: v && modeOf() === 'login' && isMaster(me) ? serverKeyWhere() : undefined,
      plain: plainCount(), master: isMaster(me), openSessions: isMaster(me) ? unlocked.size : undefined,
      phonesMissing: isMaster(me) ? db.admins.filter((a) => a.active !== false && !a.phone).map((a) => a.name || a.username) : undefined,
    });
  });

  /* ---------- 마스터: 처음 설정 → 시크릿키·복구키 한 번만 ---------- */
  app.post('/api/admin/vault/setup', auth, (req, res) => {
    if (V()) return res.status(400).json({ error: '이미 설정되어 있습니다.' });
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 3072, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
    const secretKey = newKeyText('HP'), recoveryKey = newKeyText('RC');
    const mode = (req.body || {}).mode === 'usb' ? 'usb' : 'login';
    db.vault = {
      pub: publicKey, wrap: wrapText(privateKey, secretKey), wrapRecovery: wrapText(privateKey, recoveryKey), keys: {},
      ...(mode === 'login' ? { wrapServer: wrapWith(serverKey(true), privateKey) } : {}),
      fp: crypto.createHash('sha256').update(publicKey).digest('hex').slice(0, 12), createdAt: now(), by: req.admin.username,
    };
    const n = plainCount();
    sealAll();
    // 만든 사람(마스터) 접속은 바로 열어 둠 → 이어서 열쇠 파일 발급 가능
    unlocked.set(sidOf(req), { priv: privateKey, until: Date.now() + (mode === 'login' ? MAX_MS : PLAIN_MS), hard: Date.now() + MAX_MS, mode: mode === 'login' ? 'login' : 'text', kid: 'setup', by: req.admin.id });
    save();
    logActivity(req, req.admin, { action: '개인정보 금고 설정', menu: '회원정보 금고', target: `기존 ${n}건 암호화` });
    res.json({ ok: true, secretKey, recoveryKey, sealed: n });
  });

  /* ---------- 마스터: 관리자별 열쇠 파일 발급 · 폐기 ---------- */
  app.get('/api/admin/vault/keys', auth, (req, res) => {
    const v = V(); if (!v) return res.json([]);
    res.json(Object.entries(v.keys || {}).map(([kid, k]) => { const a = db.admins.find((x) => x.id === k.adminId); return { kid, adminId: k.adminId, admin: a ? `${a.name || a.username} (${a.username})` : '(삭제된 계정)', label: k.label, createdAt: k.createdAt, by: k.by, lastUsed: k.lastUsed || '', revokedAt: k.revokedAt || '' }; }).sort((a, b) => (a.revokedAt ? 1 : 0) - (b.revokedAt ? 1 : 0) || String(b.createdAt).localeCompare(a.createdAt)));
  });
  app.post('/api/admin/vault/keys', auth, (req, res) => {
    const v = V(); if (!v) return res.status(400).json({ error: '먼저 금고를 만드세요.' });
    const p = privOf(req); if (!p) return res.status(423).json({ error: '열쇠를 발급하려면 먼저 내 열쇠(또는 시크릿키)와 휴대폰 인증으로 금고를 여세요.', locked: true });
    const a = db.admins.find((x) => x.id === (req.body || {}).adminId);
    if (!a) return res.status(400).json({ error: '관리자를 골라 주세요.' });
    const kid = 'k' + crypto.randomBytes(6).toString('hex'), secret = b64(crypto.randomBytes(32));
    v.keys = v.keys || {};
    v.keys[kid] = { adminId: a.id, label: String((req.body || {}).label || '').slice(0, 40) || 'USB', wrap: wrapWith(fileKey(secret, kid), p), createdAt: now(), by: req.admin.username };
    save();
    logActivity(req, req.admin, { action: '열쇠 파일 발급', menu: '회원정보 금고', target: `${a.name || a.username} · ${v.keys[kid].label}` });
    res.json({ ok: true, kid, file: { type: '3promise-key', v: 1, kid, fp: v.fp, admin: a.username, name: a.name || a.username, issuedAt: v.keys[kid].createdAt, secret } });
  });
  app.delete('/api/admin/vault/keys/:kid', auth, (req, res) => {
    const v = V(); const k = v && v.keys && v.keys[req.params.kid];
    if (!k) return res.status(404).json({ error: '없는 열쇠입니다.' });
    k.revokedAt = now(); delete k.wrap; // 감싼 열쇠를 지워 그 파일로는 다시 못 엶
    for (const [sid, u] of unlocked) if (u.kid === req.params.kid) unlocked.delete(sid);
    save();
    const a = db.admins.find((x) => x.id === k.adminId);
    logActivity(req, req.admin, { action: '열쇠 파일 폐기', menu: '회원정보 금고', target: `${a ? a.name || a.username : ''} · ${k.label}` });
    res.json({ ok: true });
  });

  /* ---------- 열기 1단계: 열쇠 확인 → 본인 휴대폰으로 인증번호 ---------- */
  const fails = new Map(); // adminId → {n, until}
  const hashCode = (c) => crypto.createHash('sha256').update('otp:' + c).digest('hex');
  app.post('/api/admin/vault/key', auth, async (req, res) => {
    const v = V(); if (!v) return res.status(400).json({ error: '개인정보 암호화가 아직 설정되지 않았습니다.' });
    const a = req.admin, f = fails.get(a.id) || { n: 0, until: 0 };
    if (f.until > Date.now()) return res.status(429).json({ error: '여러 번 틀려 잠시 막혔습니다. 5분 뒤 다시 시도하세요.' });
    const b = req.body || {};
    let pem = null, kid = '', via = '';
    if (modeOf() === 'login' && !b.key) { pem = serverPriv(); kid = 'login'; via = 'login'; if (!pem) return res.status(500).json({ error: `서버 열쇠(${serverKeyWhere()})를 찾을 수 없습니다. 마스터가 시크릿키로 열어 다시 연결하세요.` }); }
    else if (b.file && typeof b.file === 'object') {
      const k = v.keys && v.keys[b.file.kid];
      if (k && k.wrap && !k.revokedAt && k.adminId === a.id) { pem = unwrapWith(fileKey(b.file.secret, b.file.kid), k.wrap); kid = b.file.kid; via = 'file'; }
      else if (k && k.adminId !== a.id) return res.status(403).json({ error: '다른 관리자의 열쇠 파일입니다. 본인 열쇠로 여세요.' });
      else if (k && k.revokedAt) return res.status(403).json({ error: '폐기된 열쇠 파일입니다. 마스터에게 새 열쇠를 받으세요.' });
    } else if (b.key && isMaster(a)) {
      pem = unwrapText(v.wrap, b.key); via = 'secret';
      if (!pem) { pem = unwrapText(v.wrapRecovery, b.key); via = 'recovery'; }
      kid = via;
    } else if (b.key) return res.status(403).json({ error: '시크릿키·복구키는 마스터만 쓸 수 있습니다. 내 열쇠 파일(USB)을 골라 주세요.' });
    if (!pem) {
      f.n++; if (f.n >= 5) { f.n = 0; f.until = Date.now() + 5 * 60e3; } fails.set(a.id, f);
      logActivity(req, a, { action: '금고 열기 실패', menu: '회원정보 금고', target: b.file ? '열쇠 파일' : '시크릿키' });
      return res.status(400).json({ error: '열쇠가 맞지 않습니다.' });
    }
    fails.delete(a.id);
    const phone = digits(a.phone);
    if (!/^01\d{8,9}$/.test(phone)) return res.status(400).json({ error: '내 계정에 휴대폰 번호가 없습니다. 마스터에게 관리자·권한에서 번호 등록을 요청하세요.' });
    const prev = pending.get(sidOf(req));
    if (prev && Date.now() - prev.sentAt < 30e3) return res.status(429).json({ error: '인증번호는 30초에 한 번 보낼 수 있습니다.' });
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    try { if (process.env.VAULT_TEST_OTP !== '1') await sendSms([phone], `[3일의약속 관리자] 개인정보 열람 인증번호 ${code} (5분 안에 입력)`); }
    catch (e) { return res.status(400).json({ error: '문자를 보내지 못했습니다: ' + e.message + ' (상담 알림(메일·문자)의 문자 설정을 확인하세요)' }); }
    pending.set(sidOf(req), { priv: pem, kid, via, presence: !!b.presence, otpHash: hashCode(code), exp: Date.now() + 5 * 60e3, tries: 0, sentAt: Date.now() });
    if (kid && v.keys && v.keys[kid]) { v.keys[kid].lastUsed = now(); save(); }
    res.json({ ok: true, to: maskPhone(a.phone), ...(process.env.VAULT_TEST_OTP === '1' ? { testCode: code } : {}) });
  });
  /* ---------- 열기 2단계: 인증번호 → 이 접속만 열림 ---------- */
  app.post('/api/admin/vault/verify', auth, (req, res) => {
    const sid = sidOf(req), p = pending.get(sid);
    if (!p || p.exp < Date.now()) { pending.delete(sid); return res.status(400).json({ error: '인증번호가 만료되었습니다. 열쇠를 다시 골라 주세요.' }); }
    if (p.tries >= 5) { pending.delete(sid); return res.status(400).json({ error: '5번 틀려 취소되었습니다. 열쇠를 다시 골라 주세요.' }); }
    const code = String((req.body || {}).code || '').replace(/\D/g, '');
    if (!crypto.timingSafeEqual(Buffer.from(hashCode(code)), Buffer.from(p.otpHash))) { p.tries++; return res.status(400).json({ error: `인증번호가 맞지 않습니다. (${5 - p.tries}번 남음)` }); }
    pending.delete(sid);
    const t = Date.now(), mode = p.via === 'login' ? 'login' : p.via === 'file' && p.presence ? 'usb' : p.via === 'file' ? 'file' : 'text';
    unlocked.set(sid, { priv: p.priv, until: t + (mode === 'usb' ? BEAT_MS : mode === 'login' ? MAX_MS : mode === 'file' ? FILE_MS : PLAIN_MS), hard: t + MAX_MS, mode, kid: p.kid, by: req.admin.id });
    logActivity(req, req.admin, { action: '개인정보 열기', menu: '회원정보 금고', target: mode === 'login' ? '휴대폰 인증' : mode === 'usb' ? 'USB 열쇠 + 휴대폰 인증' : p.via === 'file' ? '열쇠 파일 + 휴대폰 인증' : (p.via === 'recovery' ? '비상 복구키' : '시크릿키') + ' + 휴대폰 인증' });
    res.json({ ok: true, mode, until: Math.min(unlocked.get(sid).until, unlocked.get(sid).hard), hard: t + MAX_MS, viewUntil: unlocked.get(sid).until });
  });
  /** USB 모드 신호: 화면이 USB 안 열쇠 파일을 확인할 때마다 → 90초 연장 */
  app.post('/api/admin/vault/beat', auth, (req, res) => {
    const u = unlocked.get(sidOf(req));
    if (!u || u.hard < Date.now() || u.until < Date.now()) { unlocked.delete(sidOf(req)); return res.json({ ok: false }); }
    if (u.mode === 'usb') u.until = Date.now() + BEAT_MS;
    res.json({ ok: true, until: Math.min(u.until, u.hard) });
  });
  /** 이 접속 잠그기 (USB 뺌·직접 잠금) */
  app.post('/api/admin/vault/end', auth, (req, res) => {
    const had = unlocked.delete(sidOf(req)); pending.delete(sidOf(req));
    if (had) logActivity(req, req.admin, { action: '개인정보 잠그기', menu: '회원정보 금고', target: String((req.body || {}).reason || '직접 잠금').slice(0, 40) });
    res.json({ ok: true });
  });
  /** 마스터: 모든 접속 한꺼번에 잠그기 (비상) */
  app.post('/api/admin/vault/lock', auth, (req, res) => {
    const n = unlocked.size; unlocked.clear(); pending.clear();
    logActivity(req, req.admin, { action: '모든 접속 잠그기', menu: '회원정보 금고', target: `${n}개 접속` });
    res.json({ ok: true, closed: n });
  });
  /** 마스터: 시크릿키·복구키 바꾸기 (열린 상태에서) */
  app.post('/api/admin/vault/rotate', auth, (req, res) => {
    const v = V(); if (!v) return res.status(400).json({ error: '아직 설정되지 않았습니다.' });
    const p = privOf(req); if (!p) return res.status(423).json({ error: '먼저 금고를 여세요.' });
    const which = (req.body || {}).which === 'recovery' ? 'recovery' : 'secret';
    const key = newKeyText(which === 'recovery' ? 'RC' : 'HP');
    if (which === 'recovery') v.wrapRecovery = wrapText(p, key); else v.wrap = wrapText(p, key);
    v.rotatedAt = now(); save();
    logActivity(req, req.admin, { action: which === 'recovery' ? '비상 복구키 새로 발급' : '시크릿키 바꾸기', menu: '회원정보 금고', target: '이전 키는 더 이상 쓸 수 없음' });
    res.json({ ok: true, which, key });
  });

  /** 마스터: 여는 방식 바꾸기 (로그인 휴대폰 인증 ↔ USB 열쇠). 열린 상태에서만 */
  app.post('/api/admin/vault/mode', auth, (req, res) => {
    const v = V(); if (!v) return res.status(400).json({ error: '아직 설정되지 않았습니다.' });
    const p = privOf(req); if (!p) return res.status(423).json({ error: '먼저 금고를 여세요.', locked: true });
    const to = (req.body || {}).mode === 'usb' ? 'usb' : 'login';
    if (to === 'login') v.wrapServer = wrapWith(serverKey(true), p); else delete v.wrapServer;
    save();
    if (to === 'usb') for (const [sid, u] of unlocked) if (u.mode === 'login') unlocked.delete(sid);
    logActivity(req, req.admin, { action: '여는 방식 변경', menu: '회원정보 금고', target: to === 'login' ? '로그인 휴대폰 인증' : 'USB 열쇠 파일' });
    res.json({ ok: true, mode: to });
  });

  /** 로그인 휴대폰 인증을 마친 접속: 'login' 방식이면 바로 열어 줌 (server.js 에서 부름) */
  function onLoginVerified(sid, adminId) {
    if (modeOf() !== 'login') return false;
    const pem = serverPriv(); if (!pem) return false;
    const t = Date.now(); unlocked.set(sid, { priv: pem, until: t + MAX_MS, hard: t + MAX_MS, mode: 'login', kid: 'login', by: adminId });
    return true;
  }
  const endSession = (sid) => { unlocked.delete(sid); pending.delete(sid); };
  /* USB 방식 로그인: 관리자 본인의 (폐기되지 않은) 열쇠 파일인지 확인하고 열쇠를 꺼냄 */
  const hasKey = (adminId) => { const v = V(); return !!(v && Object.values(v.keys || {}).some((k) => k.adminId === adminId && k.wrap && !k.revokedAt)); };
  function unwrapFile(a, file) {
    const v = V(); if (!v || !a || !file || typeof file !== 'object') return null;
    const k = v.keys && v.keys[file.kid];
    if (!k || !k.wrap || k.revokedAt || k.adminId !== a.id) return null;
    const pem = unwrapWith(fileKey(file.secret, file.kid), k.wrap);
    if (pem) { k.lastUsed = now(); save(); }
    return pem;
  }
  function openWithFile(sid, adminId, pem, file, presence) {
    const t = Date.now(), mode = presence ? 'usb' : 'file';
    unlocked.set(sid, { priv: pem, until: t + (mode === 'usb' ? BEAT_MS : FILE_MS), hard: t + MAX_MS, mode, kid: file.kid, by: adminId });
    return true;
  }

  /* ---------- 헬스플러스 회원 목록 · 수정 ---------- */
  const listView = (m) => { const { enc, phoneIdx: _pi, nameIdx: _ni, mournersEnc: _me, mourners: _mo, ...rest } = m; return { ...rest, encrypted: !!enc, ...(enc ? {} : masks(m)) }; };
  app.get('/api/admin/members', auth, (req, res) => {
    // 가입 확인(이름+휴대폰)용 이름 색인이 없는 예전 회원은, 금고가 열린 김에 채워 둠
    const p = privOf(req); let n = 0;
    if (p) db.members.forEach((m) => { if (m.enc && !m.nameIdx) { const pii = open(m.enc, p); if (pii && pii.name) { m.nameIdx = nameIdx(pii.name); n++; } } });
    if (n) save();
    res.json(db.members.map(listView));
  });
  app.post('/api/admin/members', auth, (req, res) => {
    const b = { ...(req.body || {}) }; delete b.id; delete b.enc;
    if (!b.name || !b.phone) return res.status(400).json({ error: '이름과 휴대폰을 입력하세요.' });
    const item = { id: 'mem_' + crypto.randomBytes(6).toString('hex'), status: '정상', usedCount: 0, ...b, no: b.no || (global.__nextMemberNo ? global.__nextMemberNo() : 'HP' + String(db.members.length + 1).padStart(5, '0')), source: '관리자 등록', createdAt: now(), updatedAt: now() };
    sealRecord(item);
    db.members.unshift(item); save();
    res.json(listView(item));
  });
  app.put('/api/admin/members/:id', auth, (req, res) => {
    const m = db.members.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: '없음' });
    const b = { ...(req.body || {}) };
    ['id', 'createdAt', 'enc', 'nameMask', 'phoneMask', 'encrypted', 'phoneIdx'].forEach((k) => delete b[k]);
    const piiIn = PII.filter((k) => k in b);
    if (piiIn.length && m.enc) {
      if (!need(req, res)) return;
      const cur = open(m.enc, privOf(req)) || {};
      piiIn.forEach((k) => { cur[k] = b[k]; delete b[k]; });
      Object.assign(m, masks(cur), { enc: seal(cur), phoneIdx: [phoneIdx(cur.phone)].filter(Boolean) });
      logActivity(req, req.admin, { action: '회원정보 수정', menu: '헬스플러스 회원', target: `${m.no} ${m.nameMask}` });
    }
    Object.assign(m, b, { updatedAt: now() });
    if (!m.enc && V()) sealRecord(m);
    save();
    res.json(listView(m));
  });
  app.get('/api/admin/members/:id/pii', auth, (req, res) => {
    if (!need(req, res)) return;
    const m = db.members.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: '없음' });
    const pii = m.enc ? open(m.enc, privOf(req)) : Object.fromEntries(PII.map((k) => [k, m[k] || '']));
    if (pii) pii.mourners = m.mournersEnc ? (open(m.mournersEnc, privOf(req)) || []) : (m.mourners || []);
    logActivity(req, req.admin, { action: '회원정보 열람', menu: '헬스플러스 회원', target: `${m.no} ${m.nameMask || ''}` });
    res.json(pii);
  });
  app.post('/api/admin/members/import', auth, (req, res) => {
    const rows = Array.isArray((req.body || {}).rows) ? req.body.rows.slice(0, 2000) : [];
    if (!rows.length) return res.status(400).json({ error: '올릴 회원이 없습니다.' });
    const p = privOf(req);
    const known = new Set(); let unknownPhones = false;
    db.members.forEach((m) => { (m.phoneIdx || []).forEach((x) => known.add('i:' + x)); const pl = m.enc ? null : m; if (pl && pl.phone) known.add('i:' + phoneIdx(pl.phone)); if (m.enc && !(m.phoneIdx || []).length) unknownPhones = true; });
    const maskKey = (n, ph) => maskName(n) + '|' + maskPhone(ph);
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
        if (pii.length && ex.enc && !p) { pii.forEach((k) => delete o[k]); skipped.push({ line, name: ex.nameMask, reason: '개인정보 수정은 열쇠·휴대폰 인증으로 연 뒤 다시 올려 주세요 (나머지 칸은 반영)' }); }
        if (pii.some((k) => k in o)) {
          const cur = (ex.enc ? open(ex.enc, p) : Object.fromEntries(PII.map((k) => [k, ex[k]]))) || {};
          PII.forEach((k) => { if (k in o) { cur[k] = o[k]; delete o[k]; } });
          if (V()) Object.assign(ex, masks(cur), { enc: seal(cur), phoneIdx: [phoneIdx(cur.phone)].filter(Boolean) }); else Object.assign(ex, cur);
        }
        delete o.no; Object.assign(ex, o, { updatedAt: now() }); updated++;
        return;
      }
      if (!o.name || !o.phone) { skipped.push({ line, name: o.name ? maskName(o.name) : '', reason: '이름과 휴대폰은 꼭 적어야 합니다' }); return; }
      const ix = 'i:' + phoneIdx(o.phone);
      if (known.has(ix) || (unknownPhones && masksSeen.has(maskKey(o.name, o.phone)))) { skipped.push({ line, name: maskName(o.name), reason: known.has(ix) ? '같은 휴대폰 번호의 회원이 이미 있습니다' : '같은 이름·번호로 보이는 회원이 이미 있습니다' }); return; }
      known.add(ix); masksSeen.add(maskKey(o.name, o.phone));
      const item = { id: 'mem_' + crypto.randomBytes(6).toString('hex'), status: '정상', usedCount: 0, ...o, no: o.no || (global.__nextMemberNo ? global.__nextMemberNo() : 'HP' + String(db.members.length + 1).padStart(5, '0')), source: '엑셀 업로드', createdAt: o.joinedAt ? new Date(o.joinedAt).toISOString() : now(), updatedAt: now() };
      delete item.joinedAt;
      if (isNaN(new Date(item.createdAt))) item.createdAt = now();
      sealRecord(item); db.members.unshift(item); added++;
    });
    save();
    logActivity(req, req.admin, { action: '회원 엑셀 업로드', menu: '헬스플러스 회원', target: `추가 ${added} · 수정 ${updated} · 건너뜀 ${skipped.length}` });
    res.json({ ok: true, added, updated, skipped });
  });
  app.post('/api/admin/members/export', auth, (req, res) => {
    if (!need(req, res)) return;
    const ids = new Set(Array.isArray((req.body || {}).ids) ? req.body.ids : []);
    const rows = db.members.filter((m) => ids.has(m.id)).map((m) => ({ id: m.id, ...(m.enc ? open(m.enc, privOf(req)) : Object.fromEntries(PII.map((k) => [k, m[k] || '']))) }));
    logActivity(req, req.admin, { action: '회원정보 엑셀 내려받기', menu: '헬스플러스 회원', target: `${rows.length}명` });
    res.json(rows);
  });

  return { onLoginVerified, endSession, modeOf, hasKey, unwrapFile, openWithFile, seal, open, sealRecord, sealGeneric, view, applyUpdate, samePhone, phoneIdx, nameIdx, isOpen, privOf, masks, maskName, maskPhone, isSetup: () => !!V(), PII, SPEC };
};
