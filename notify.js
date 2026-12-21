/**
 * 상담 알림: 새 상담·문의가 들어오면 담당자 메일과 법인폰 문자로 알립니다.
 * - 메일: SMTP (네이버웍스·Gmail·사내 메일 서버 등)
 * - 문자: 솔라피(SOLAPI) 또는 알리고(Aligo) — 발신번호는 업체에 미리 등록돼 있어야 합니다.
 * 비밀번호·API 키는 서버에 암호화해서 보관하고, 화면에는 ●●●● 로만 보입니다.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

module.exports = function notifyModule({ app, auth, db, save, DATA_DIR }) {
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

  const SECRETS = ['smtpPass', 'smsApiSecret', 'smsApiKey'];
  const MASK = '●●●●●●●●';
  if (!db.notify || typeof db.notify !== 'object') {
    db.notify = {
      enabled: false, types: [],
      emailOn: true, emails: 'yth@chosun.com', smtpHost: '', smtpPort: 465, smtpSecure: true, smtpUser: '', smtpPass: '', smtpFrom: '',
      smsOn: true, smsProvider: 'solapi', smsApiKey: '', smsApiSecret: '', smsUserId: '', smsSender: '', smsTo: '',
    };
  }
  if (!Array.isArray(db.notifyLog)) db.notifyLog = [];
  const cfg = () => db.notify;
  const view = () => { const c = { ...cfg() }; SECRETS.forEach((k) => { c[k] = c[k] ? MASK : ''; }); return c; };
  const list = (s) => String(s || '').split(/[,\n;]/).map((x) => x.trim()).filter(Boolean);
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const log = (entry) => { db.notifyLog.unshift({ at: new Date().toISOString(), ...entry }); if (db.notifyLog.length > 300) db.notifyLog.length = 300; save(); };

  /* ---------- 메시지 ---------- */
  const kst = (iso) => { const d = new Date(new Date(iso || Date.now()).getTime() + 9 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  const site = () => (db.settings && db.settings.siteUrl ? String(db.settings.siteUrl).replace(/\/$/, '') : '');
  function smsText(i) {
    const rows = [`[3일의약속] 새 ${i.type === '긴급접수' ? '긴급 접수' : '상담신청'}`, `유형: ${i.category ? i.category + ' · ' : ''}${i.type}`, i.name && i.name !== '체크리스트 신청' ? `성함: ${i.name}` : '', `연락처: ${i.phone}`, i.product ? `상품: ${i.product}` : '', i.region ? `지역: ${i.region}` : '', i.message && i.type !== '체크리스트' ? `내용: ${String(i.message).replace(/\s+/g, ' ').slice(0, 60)}` : '', i.source ? `경로: ${String(i.source).replace(/^홈페이지\((.+)\)$/, '$1')}` : '', `접수: ${kst(i.createdAt)} (${i.no})`];
    return rows.filter(Boolean).join('\n');
  }
  function mailBody(i) {
    const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const rows = [['접수번호', i.no], ['접수 시각', kst(i.createdAt)], ['구분·유형', `${i.category ? i.category + ' · ' : ''}${i.type}`], ['성함', i.name], ['연락처', i.phone], ['관심 상품', i.product], ['지역', i.region], ['문의 내용', i.message], ['유입 경로', i.source]].filter(([, v]) => v);
    const link = site() ? `${site()}/admin/#/inquiries` : '';
    const html = `<div style="font-family:'Malgun Gothic',sans-serif;max-width:560px;color:#1b2425">
      <h2 style="font-size:18px;margin:0 0 6px">새 ${esc(i.type)} 접수</h2><p style="color:#777;margin:0 0 16px">홈페이지로 상담이 들어왔습니다. 빠르게 연락해 주세요.</p>
      <table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([k, v]) => `<tr><th style="text-align:left;background:#f3ece0;border:1px solid #e3d6c0;padding:8px 10px;width:110px">${esc(k)}</th><td style="border:1px solid #e3d6c0;padding:8px 10px;white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table>
      ${link ? `<p style="margin-top:18px"><a href="${esc(link)}" style="background:#a8834f;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">관리자에서 보기</a></p>` : ''}</div>`;
    const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n') + (link ? `\n\n관리자: ${link}` : '');
    return { subject: `[3일의약속] 새 ${i.type} - ${i.name && i.name !== '체크리스트 신청' ? i.name : i.phone}`, html, text };
  }

  /* ---------- 발송 ---------- */
  async function sendMail(to, { subject, html, text }) {
    const c = cfg();
    if (!c.smtpHost || !c.smtpUser || !c.smtpPass) throw new Error('메일 서버(SMTP) 설정이 비어 있습니다.');
    const nodemailer = require('nodemailer');
    const t = nodemailer.createTransport({ host: c.smtpHost, port: Number(c.smtpPort) || 465, secure: !!c.smtpSecure, auth: { user: c.smtpUser, pass: dec(c.smtpPass) }, connectionTimeout: 15000 });
    await t.sendMail({ from: c.smtpFrom || c.smtpUser, to: to.join(', '), subject, html, text });
  }
  async function sendSms(to, text) {
    const c = cfg();
    const from = digits(c.smsSender);
    if (!from) throw new Error('발신번호가 비어 있습니다.');
    const bytes = Buffer.byteLength(text, 'utf8'); // 한글 3바이트 기준 — 넉넉히 LMS 판단
    if (c.smsProvider === 'aligo') {
      if (!c.smsApiKey || !c.smsUserId) throw new Error('알리고 API 키·아이디가 비어 있습니다.');
      const body = new URLSearchParams({ key: dec(c.smsApiKey), user_id: c.smsUserId, sender: from, receiver: to.join(','), msg: text, msg_type: bytes > 130 ? 'LMS' : 'SMS', title: '3일의약속 상담 알림' });
      const r = await fetch('https://apis.aligo.in/send/', { method: 'POST', body, signal: AbortSignal.timeout(15000) });
      const j = await r.json().catch(() => ({}));
      if (String(j.result_code) !== '1') throw new Error(`알리고 오류: ${j.message || r.status}`);
      return;
    }
    if (!c.smsApiKey || !c.smsApiSecret) throw new Error('솔라피 API 키·시크릿이 비어 있습니다.');
    const date = new Date().toISOString();
    const salt = crypto.randomBytes(16).toString('hex');
    const signature = crypto.createHmac('sha256', dec(c.smsApiSecret)).update(date + salt).digest('hex');
    const r = await fetch('https://api.solapi.com/messages/v4/send-many/detail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `HMAC-SHA256 apiKey=${dec(c.smsApiKey)}, date=${date}, salt=${salt}, signature=${signature}` },
      body: JSON.stringify({ messages: to.map((n) => ({ to: n, from, text, ...(bytes > 130 ? { subject: '3일의약속 상담 알림' } : {}) })) }),
      signal: AbortSignal.timeout(15000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`솔라피 오류: ${j.errorMessage || j.message || r.status}`);
    const failed = (j.failedMessageList || []).length;
    if (failed) throw new Error(`솔라피: ${failed}건 실패 (${(j.failedMessageList[0] || {}).statusMessage || ''})`);
  }

  /** 새 상담 알림 (응답을 기다리지 않음) */
  async function onInquiry(i) {
    const c = cfg();
    if (!c.enabled) return;
    if (Array.isArray(c.types) && c.types.length && !c.types.includes(i.type) && !c.types.includes(i.category)) return;
    const result = {};
    const emails = list(c.emails), phones = list(c.smsTo).map(digits).filter((n) => n.length >= 9);
    if (c.emailOn && emails.length) {
      try { await sendMail(emails, mailBody(i)); result.email = '성공'; } catch (e) { result.email = '실패: ' + e.message; }
    }
    if (c.smsOn && phones.length) {
      try { await sendSms(phones, smsText(i)); result.sms = '성공'; } catch (e) { result.sms = '실패: ' + e.message; }
    }
    if (!Object.keys(result).length) return;
    const it = db.inquiries.find((x) => x.id === i.id); if (it) it.notified = result;
    log({ kind: '상담 알림', target: `${i.no} ${i.type}`, email: result.email || '-', sms: result.sms || '-' });
  }

  /* ---------- 관리자 API ---------- */
  app.get('/api/admin/notify', auth, (req, res) => res.json({ config: view(), log: db.notifyLog.slice(0, 50) }));
  app.put('/api/admin/notify', auth, (req, res) => {
    const b = req.body || {};
    const c = cfg();
    const keys = ['enabled', 'types', 'emailOn', 'emails', 'smtpHost', 'smtpPort', 'smtpSecure', 'smtpUser', 'smtpPass', 'smtpFrom', 'smsOn', 'smsProvider', 'smsApiKey', 'smsApiSecret', 'smsUserId', 'smsSender', 'smsTo'];
    for (const k of keys) {
      if (!(k in b)) continue;
      if (SECRETS.includes(k)) { if (b[k] === MASK) continue; c[k] = b[k] ? enc(String(b[k]).trim()) : ''; continue; }
      c[k] = k === 'types' ? (Array.isArray(b.types) ? b.types.map(String) : []) : typeof c[k] === 'boolean' || ['enabled', 'emailOn', 'smsOn', 'smtpSecure'].includes(k) ? !!b[k] : k === 'smtpPort' ? Number(b[k]) || 465 : String(b[k] ?? '').trim();
    }
    save();
    res.json({ config: view() });
  });
  app.post('/api/admin/notify/test', auth, async (req, res) => {
    const kind = (req.body || {}).kind;
    const sample = { id: '', no: 'TEST-0001', type: '사전상담', name: '테스트', phone: '010-0000-0000', product: '존엄한 380', region: '서울 중구', message: '알림 테스트입니다.', source: '관리자 테스트', createdAt: new Date().toISOString() };
    try {
      if (kind === 'sms') { const to = list(cfg().smsTo).map(digits).filter(Boolean); if (!to.length) throw new Error('받는 번호가 비어 있습니다.'); await sendSms(to, smsText(sample)); }
      else { const to = list(cfg().emails); if (!to.length) throw new Error('받는 메일이 비어 있습니다.'); await sendMail(to, mailBody(sample)); }
      log({ kind: kind === 'sms' ? '테스트 문자' : '테스트 메일', target: req.admin.username, email: kind === 'sms' ? '-' : '성공', sms: kind === 'sms' ? '성공' : '-' });
      res.json({ ok: true });
    } catch (e) {
      log({ kind: kind === 'sms' ? '테스트 문자' : '테스트 메일', target: req.admin.username, email: kind === 'sms' ? '-' : '실패: ' + e.message, sms: kind === 'sms' ? '실패: ' + e.message : '-' });
      res.status(400).json({ error: e.message });
    }
  });

  return { onInquiry, sendSms };
};
