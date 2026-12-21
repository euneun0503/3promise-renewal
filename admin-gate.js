/**
 * 관리자 접속 제한 (VPN) — 관리자 화면(/admin)과 관리자 API(/api/admin)는 허용된 주소(VPN)에서만 열림.
 * 홈페이지·상담 접수 등 공개 화면은 그대로.
 *
 *  - 허용 주소: 관리자 > 관리자 접속 보안(마스터)에서 입력, 또는 서버 환경변수 ADMIN_ALLOW_IPS (쉼표로 여러 개, 예: 10.8.0.0/24)
 *    환경변수가 있으면 화면 설정보다 우선하고 화면에서 끌 수 없음.
 *  - 비상 해제: 서버 환경변수 ADMIN_GATE_OFF=1 로 다시 켜면 제한이 풀림(서버에 직접 들어갈 수 있는 사람만 가능).
 *  - 접속 주소 판단: 기본은 실제 연결 주소(위조 불가). nginx 등 앞단 서버 뒤에서 돌리면 BEHIND_PROXY=1
 *    (이때 nginx 는 X-Forwarded-For 를 $remote_addr 로 "덮어쓰기" 해야 함).
 */
const net = require('net');

function parseRule(s) {
  s = String(s || '').trim(); if (!s) return null;
  const [ip, bitsRaw] = s.split('/');
  const v = net.isIP(ip); if (!v) return null;
  const max = v === 4 ? 32 : 128;
  const bits = bitsRaw === undefined ? max : Number(bitsRaw);
  if (!Number.isInteger(bits) || bits < 0 || bits > max) return null;
  return { v, ip, bits, text: bitsRaw === undefined ? ip : `${ip}/${bits}` };
}
function toBig(ip, v) {
  if (v === 4) return ip.split('.').reduce((a, x) => (a << 8n) + BigInt(+x), 0n);
  const [h, t] = ip.split('::'); const hp = h ? h.split(':') : [], tp = t !== undefined ? (t ? t.split(':') : []) : [];
  const parts = t !== undefined ? [...hp, ...Array(8 - hp.length - tp.length).fill('0'), ...tp] : hp;
  return parts.reduce((a, x) => (a << 16n) + BigInt(parseInt(x || '0', 16)), 0n);
}
function norm(ip) { ip = String(ip || ''); return ip.startsWith('::ffff:') && net.isIPv4(ip.slice(7)) ? ip.slice(7) : ip; }
function matches(ip, rule) {
  ip = norm(ip); const v = net.isIP(ip); if (!v || v !== rule.v) return false;
  const max = v === 4 ? 32n : 128n, sh = max - BigInt(rule.bits);
  return (toBig(ip, v) >> sh) === (toBig(rule.ip, v) >> sh);
}

module.exports = function adminGate({ db, save, logActivity }) {
  const envRules = String(process.env.ADMIN_ALLOW_IPS || '').split(/[,\s]+/).map(parseRule).filter(Boolean);
  const off = process.env.ADMIN_GATE_OFF === '1';
  const cfg = () => db.adminAccess || (db.adminAccess = { on: false, allow: [] });
  const rules = () => (envRules.length ? envRules : (cfg().allow || []).map(parseRule).filter(Boolean));
  const active = () => !off && (envRules.length > 0 || (cfg().on && rules().length > 0));
  const clientIp = (req) => norm(process.env.BEHIND_PROXY === '1' ? req.ip : req.socket.remoteAddress);
  const allowedIp = (ip) => rules().some((r) => matches(ip, r));

  const BLOCK_HTML = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>접속 제한</title>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif;background:#f6f3ee;color:#222;padding:24px;box-sizing:border-box">
<div style="max-width:420px;text-align:center"><div style="font-size:42px">🔒</div><h1 style="font-size:20px">관리자 화면은 VPN으로만 접속할 수 있습니다</h1>
<p style="color:#666;line-height:1.7">휴대폰·태블릿·PC의 <b>WireGuard 앱</b>에서 회사 VPN을 켠 뒤 다시 접속해 주세요.<br>VPN 등록(QR)은 관리자에게 요청하세요.</p></div></body></html>`;

  /** /admin 과 /api/admin 앞에 붙는 문지기 */
  function middleware(req, res, next) {
    if (!active()) return next();
    const ip = clientIp(req);
    if (allowedIp(ip)) return next();
    if (req.originalUrl.startsWith('/api/')) return res.status(403).json({ error: '관리자는 회사 VPN으로만 접속할 수 있습니다. VPN을 켠 뒤 다시 시도하세요.', vpn: true });
    return res.status(403).type('html').send(BLOCK_HTML);
  }

  return {
    middleware, clientIp, allowedIp, parseRule, matches,
    status: (req) => ({ on: active(), configuredOn: !!cfg().on, allow: (cfg().allow || []), envRules: envRules.map((r) => r.text), envForced: envRules.length > 0, emergencyOff: off, myIp: clientIp(req), myIpAllowed: allowedIp(clientIp(req)) }),
    /** 마스터가 화면에서 저장: 지금 내 주소가 허용 목록에 없으면 켜지 못하게(스스로 잠기는 사고 방지) */
    update(req, body) {
      const lines = Array.isArray(body.allow) ? body.allow : String(body.allow || '').split(/[\n,]+/);
      const parsed = lines.map((s) => String(s).trim()).filter(Boolean);
      const bad = parsed.filter((s) => !parseRule(s));
      if (bad.length) return { error: `주소 형식이 맞지 않습니다: ${bad.join(', ')} (예: 10.8.0.0/24 또는 10.8.0.2)` };
      const on = !!body.on;
      if (on && !parsed.length) return { error: '허용할 VPN 주소를 한 줄 이상 넣어 주세요.' };
      const me = clientIp(req);
      if (on && !envRules.length && !parsed.map(parseRule).some((r) => matches(me, r))) return { error: `지금 접속한 주소(${me})가 허용 목록에 없습니다. 이대로 켜면 바로 접속이 막힙니다. VPN을 켠 상태에서 설정하세요.` };
      db.adminAccess = { on, allow: parsed, updatedAt: new Date().toISOString(), by: req.admin.username };
      save();
      logActivity(req, req.admin, { action: on ? 'VPN 접속 제한 켬' : 'VPN 접속 제한 끔', menu: '관리자 접속 보안', target: parsed.join(', ') });
      return { ok: true };
    },
  };
};
