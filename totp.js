/**
 * 구글 OTP(Google Authenticator 등 인증 앱) — 무료 관리자 2단계 인증
 *  - 표준 TOTP(RFC 6238): 30초마다 바뀌는 6자리, HMAC-SHA1. 외부 서비스·요금 없음.
 *  - 관리자마다 비밀값을 하나 만들어 QR로 앱에 등록. 비밀값은 서버 열쇠(data/secret.key)로 암호화해 저장.
 *  - 같은 숫자는 한 번만 쓸 수 있음(되풀이 방지). 앞뒤 30초까지 허용(휴대폰 시계 차이).
 */
const crypto = require('crypto');

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32encode(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function b32decode(s) {
  s = String(s || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, val = 0; const out = [];
  for (const ch of s) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
function codeAt(secretB32, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', b32decode(secretB32)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
}
const stepNow = () => Math.floor(Date.now() / 30000);
/** 맞으면 사용한 step 을, 틀리면 -1 (앞뒤 1칸 = ±30초 허용, lastStep 이하는 재사용으로 거절) */
function verify(secretB32, code, lastStep = -1) {
  code = String(code || '').replace(/\D/g, '');
  if (code.length !== 6) return -1;
  const now = stepNow();
  for (const s of [now, now - 1, now + 1]) {
    if (s <= lastStep) continue;
    const c = codeAt(secretB32, s);
    if (crypto.timingSafeEqual(Buffer.from(c), Buffer.from(code))) return s;
  }
  return -1;
}

module.exports = function totpModule({ app, auth, db, save, logActivity, KEY }) {
  const enc = (s) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv); const d = Buffer.concat([c.update(String(s), 'utf8'), c.final()]); return 'enc:' + Buffer.concat([iv, c.getAuthTag(), d]).toString('base64'); };
  const dec = (s) => { try { const b = Buffer.from(String(s).slice(4), 'base64'); const d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); } catch { return ''; } };
  const isOn = (a) => !!(a && a.totp && a.totp.on && a.totp.secret);
  const pendingSetup = new Map(); // adminId → { secret, exp }

  /** 로그인 때 확인 (server.js 에서 부름) */
  function check(a, code) {
    if (!isOn(a)) return false;
    const s = verify(dec(a.totp.secret), code, a.totp.lastStep ?? -1);
    if (s < 0) return false;
    a.totp.lastStep = s; a.totp.lastUsed = new Date().toISOString(); save();
    return true;
  }

  /* 내 구글 OTP 상태 */
  app.get('/api/admin/totp', auth, (req, res) => res.json({ on: isOn(req.admin), since: isOn(req.admin) ? req.admin.totp.createdAt : '', lastUsed: isOn(req.admin) ? req.admin.totp.lastUsed || '' : '' }));
  /* 1단계: 새 비밀값 → QR(otpauth 주소)와 직접 입력용 글자 */
  app.post('/api/admin/totp/setup', auth, (req, res) => {
    const a = req.admin;
    const secret = b32encode(crypto.randomBytes(20));
    pendingSetup.set(a.id, { secret, exp: Date.now() + 10 * 60e3 });
    const label = encodeURIComponent(`3일의약속 관리자:${a.username}`);
    res.json({ secret: secret.match(/.{1,4}/g).join(' '), uri: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('3일의약속 관리자')}&algorithm=SHA1&digits=6&period=30` });
  });
  /* 2단계: 앱에 뜬 숫자로 확인 → 켜짐 */
  app.post('/api/admin/totp/enable', auth, (req, res) => {
    const a = req.admin, p = pendingSetup.get(a.id);
    if (!p || p.exp < Date.now()) return res.status(400).json({ error: '등록 시간이 지났습니다. QR을 다시 만들어 주세요.' });
    const s = verify(p.secret, (req.body || {}).code);
    if (s < 0) return res.status(400).json({ error: '숫자가 맞지 않습니다. 앱에 지금 보이는 6자리를 넣어 주세요. (휴대폰 시간이 자동으로 맞춰져 있는지도 확인)' });
    pendingSetup.delete(a.id);
    a.totp = { on: true, secret: enc(p.secret), createdAt: new Date().toISOString(), lastStep: s };
    save();
    logActivity(req, a, { action: '구글 OTP 등록', menu: '계정', target: '본인' });
    res.json({ ok: true });
  });
  /* 내 구글 OTP 끄기 (지금 숫자 확인) */
  app.post('/api/admin/totp/disable', auth, (req, res) => {
    const a = req.admin;
    if (!isOn(a)) return res.json({ ok: true });
    if (!check(a, (req.body || {}).code)) return res.status(400).json({ error: '앱에 지금 보이는 6자리가 맞지 않습니다.' });
    delete a.totp; save();
    logActivity(req, a, { action: '구글 OTP 해제', menu: '계정', target: '본인' });
    res.json({ ok: true });
  });
  /* 마스터: 다른 관리자의 구글 OTP 초기화 (휴대폰 분실·교체) */
  app.delete('/api/admin/admins/:id/totp', auth, (req, res) => {
    const a = db.admins.find((x) => x.id === req.params.id);
    if (!a) return res.status(404).json({ error: '없음' });
    delete a.totp; save();
    logActivity(req, req.admin, { action: '구글 OTP 초기화', menu: '관리자·권한', target: a.name || a.username });
    res.json({ ok: true });
  });

  return { check, isOn, codeAt, stepNow };
};
module.exports.codeAt = codeAt;
module.exports.stepNow = stepNow;
