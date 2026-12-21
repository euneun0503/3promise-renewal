/**
 * 비공개 파일 (정산서 사진 등 고객 개인정보가 든 파일)
 *  - 홈페이지 공개 폴더(/uploads)가 아니라 data/private 에 저장 → 주소를 알아도 밖에서 못 엶
 *  - 개인정보 금고가 켜져 있으면 파일마다 새 열쇠로 암호화(AES-256-GCM, 열쇠는 금고 자물쇠로 잠금)
 *  - 보기: 로그인 + 권한 + (암호화된 파일은) 개인정보가 열린 접속만
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function privateFiles({ app, auth, db, save, vault, logActivity, DATA_DIR }) {
  const dir = path.join(DATA_DIR, 'private');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  db.privateFiles = db.privateFiles || {};
  const fileOf = (id) => path.join(dir, id.replace(/[^\w-]/g, '') + '.bin');

  app.post('/api/admin/files', auth, (req, res) => {
    const m = String((req.body || {}).image || '').match(/^data:(image\/(?:png|jpe?g|webp));base64,(.+)$/);
    if (!m) return res.status(400).json({ error: '사진(JPG·PNG)을 올려 주세요.' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 12 * 1024 * 1024) return res.status(400).json({ error: '사진이 너무 큽니다 (12MB 이하).' });
    const id = 'pf_' + crypto.randomBytes(9).toString('hex');
    let meta = { type: m[1], size: buf.length, at: new Date().toISOString(), by: req.admin.username, label: String((req.body || {}).label || '').slice(0, 60) };
    if (vault.isSetup()) {
      const key = crypto.randomBytes(32), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
      const d = Buffer.concat([c.update(buf), c.final()]);
      fs.writeFileSync(fileOf(id), d, { mode: 0o600 });
      meta = { ...meta, enc: vault.seal({ k: key.toString('base64'), iv: iv.toString('base64'), t: c.getAuthTag().toString('base64') }) };
    } else fs.writeFileSync(fileOf(id), buf, { mode: 0o600 });
    db.privateFiles[id] = meta; save();
    logActivity(req, req.admin, { action: '비공개 파일 올림', menu: '장례 진행', target: meta.label || '정산서 사진' });
    res.json({ id, at: meta.at, label: meta.label, encrypted: !!meta.enc });
  });

  app.get('/api/admin/files/:id', auth, (req, res) => {
    const meta = db.privateFiles[req.params.id];
    if (!meta || !fs.existsSync(fileOf(req.params.id))) return res.status(404).json({ error: '파일이 없습니다.' });
    let buf = fs.readFileSync(fileOf(req.params.id));
    if (meta.enc) {
      const p = vault.privOf(req); if (!p) return res.status(423).json({ error: '개인정보가 잠겨 있습니다. 2단계 인증으로 로그인해 열어 주세요.', locked: true });
      const k = vault.open(meta.enc, p); if (!k) return res.status(500).json({ error: '파일을 열 수 없습니다.' });
      const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(k.k, 'base64'), Buffer.from(k.iv, 'base64')); d.setAuthTag(Buffer.from(k.t, 'base64'));
      buf = Buffer.concat([d.update(buf), d.final()]);
    }
    logActivity(req, req.admin, { action: '비공개 파일 열람', menu: '장례 진행', target: meta.label || '정산서 사진' });
    res.set({ 'Content-Type': meta.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).send(buf);
  });

  app.delete('/api/admin/files/:id', auth, (req, res) => {
    const meta = db.privateFiles[req.params.id]; if (!meta) return res.json({ ok: true });
    fs.rmSync(fileOf(req.params.id), { force: true }); delete db.privateFiles[req.params.id]; save();
    logActivity(req, req.admin, { action: '비공개 파일 삭제', menu: '장례 진행', target: meta.label || '정산서 사진' });
    res.json({ ok: true });
  });
};
