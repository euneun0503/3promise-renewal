/**
 * SNS 관리 모듈
 *  - 채널 계정 정보 (아이디/비밀번호/API 토큰은 AES-256-GCM 암호화 저장)
 *  - 링크 → OG 정보(제목/설명/이미지) 추출
 *  - 채널별 썸네일(관리자 화면에서 캔버스로 생성 → 서버 저장)
 *  - 공식 API 배포 (Facebook 페이지 / Instagram 비즈니스 / Threads / X) + 예약 배포
 *  - API 미지원·미설정 채널은 '수동 배포' (썸네일 다운로드 + 문구 복사 + 작성 페이지 열기)
 *
 * ※ 저장된 비밀번호는 팀 내 계정 공유·보관용입니다. 비밀번호로 자동 로그인해서 글을 올리는 방식은
 *   각 플랫폼 약관 위반이며 계정 정지 위험이 있어 사용하지 않습니다. 자동 배포는 공식 API 토큰으로만 동작합니다.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CHANNELS = {
  instagram: { label: '인스타그램', w: 1080, h: 1350, sizes: [[1080, 1350, '세로 4:5'], [1080, 1080, '정사각 1:1']], api: true, needs: ['accountId', 'apiToken'], idLabel: 'Instagram 비즈니스 계정 ID', writeUrl: 'https://www.instagram.com/' },
  facebook: { label: '페이스북 페이지', w: 1200, h: 750, sizes: [[1200, 750, '가로 16:10 (헬스조선 페이지와 같은 모양)'], [1200, 630, '링크 미리보기 1.91:1'], [1080, 1080, '정사각 1:1'], [1080, 1350, '세로 4:5']], api: true, needs: ['accountId', 'apiToken'], idLabel: '페이지 ID', writeUrl: 'https://www.facebook.com/' },
  threads: { label: '스레드', w: 1080, h: 1350, sizes: [[1080, 1350, '세로 4:5'], [1080, 1080, '정사각 1:1']], api: true, needs: ['accountId', 'apiToken'], idLabel: 'Threads 사용자 ID', writeUrl: 'https://www.threads.net/' },
  x: { label: 'X (트위터)', w: 1600, h: 900, api: true, needs: ['apiToken'], idLabel: '', writeUrl: 'https://x.com/compose/post' },
  naverblog: { label: '네이버 블로그', w: 1000, h: 1000, sizes: [[1000, 1000, '정사각 1:1'], [1200, 750, '가로 16:10']], api: false, writeUrl: 'https://blog.naver.com/' },
  kakao: { label: '카카오톡 채널', w: 800, h: 800, api: false, writeUrl: 'https://center-pf.kakao.com/' },
  youtube: { label: '유튜브 (커뮤니티/썸네일)', w: 1280, h: 720, api: false, writeUrl: 'https://studio.youtube.com/' },
};

module.exports = function mountSns({ app, auth, db, save, uid, now, DATA_DIR, UPLOAD_DIR }) {
  if (!Array.isArray(db.snsAccounts)) db.snsAccounts = [];
  if (!Array.isArray(db.snsPosts)) db.snsPosts = [];

  /* ---------- 암호화 ---------- */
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
    const data = Buffer.concat([c.update(String(s), 'utf8'), c.final()]);
    return 'enc:' + Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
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
  const SECRET_FIELDS = ['password', 'apiToken'];
  const mask = (a) => {
    const o = { ...a };
    for (const f of SECRET_FIELDS) { o[f + 'Set'] = !!a[f]; delete o[f]; }
    return o;
  };

  /* ---------- 채널 정보 ---------- */
  app.get('/api/admin/sns/channels', auth, (req, res) => res.json(CHANNELS));

  /* ---------- 계정 ---------- */
  app.get('/api/admin/sns/accounts', auth, (req, res) => res.json(db.snsAccounts.map(mask)));
  app.post('/api/admin/sns/accounts', auth, (req, res) => {
    const b = req.body || {};
    if (!CHANNELS[b.channel]) return res.status(400).json({ error: '채널을 선택하세요.' });
    const a = { id: uid('sns_'), channel: b.channel, accountName: b.accountName || '', loginId: b.loginId || '', password: enc(b.password), apiToken: enc(b.apiToken), accountId: b.accountId || '', profileUrl: b.profileUrl || '', defaultHashtags: b.defaultHashtags || '', memo: b.memo || '', active: b.active !== false, createdAt: now(), updatedAt: now() };
    db.snsAccounts.push(a); save();
    res.json(mask(a));
  });
  app.put('/api/admin/sns/accounts/:id', auth, (req, res) => {
    const a = db.snsAccounts.find((x) => x.id === req.params.id);
    if (!a) return res.status(404).json({ error: '없음' });
    const b = req.body || {};
    for (const k of ['channel', 'accountName', 'loginId', 'accountId', 'profileUrl', 'defaultHashtags', 'memo', 'active']) if (k in b) a[k] = b[k];
    for (const f of SECRET_FIELDS) {
      if (b[f + 'Clear']) a[f] = '';
      else if (b[f]) a[f] = enc(b[f]); // 빈 값이면 기존 유지
    }
    a.updatedAt = now(); save();
    res.json(mask(a));
  });
  app.delete('/api/admin/sns/accounts/:id', auth, (req, res) => {
    db.snsAccounts = db.snsAccounts.filter((x) => x.id !== req.params.id); save();
    res.json({ ok: true });
  });
  // 비밀번호 보기 (마스터만, 열람 기록 남김)
  app.post('/api/admin/sns/accounts/:id/reveal', auth, (req, res) => {
    if (req.admin.role !== 'super') return res.status(403).json({ error: '마스터만 열람할 수 있습니다.' });
    const a = db.snsAccounts.find((x) => x.id === req.params.id);
    if (!a) return res.status(404).json({ error: '없음' });
    a.revealLog = [{ at: now(), by: req.admin.username }, ...(a.revealLog || [])].slice(0, 30);
    save();
    res.json({ loginId: a.loginId, password: dec(a.password) });
  });
  // API 연결 확인
  app.post('/api/admin/sns/accounts/:id/test', auth, async (req, res) => {
    const a = db.snsAccounts.find((x) => x.id === req.params.id);
    if (!a) return res.status(404).json({ error: '없음' });
    try { res.json({ ok: true, info: await testConnection(a) }); }
    catch (e) { res.json({ ok: false, error: e.message }); }
  });

  /* ---------- 링크 정보 추출 ---------- */
  app.get('/api/admin/sns/og', auth, async (req, res) => {
    let url = String(req.query.url || '').trim();
    if (!/^https?:\/\//i.test(url)) return res.status(400).json({ error: 'http(s):// 로 시작하는 링크를 입력하세요.' });
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; 3promise-sns/1.0)', 'Accept-Language': 'ko' }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
      const html = (await r.text()).slice(0, 500000);
      const meta = (names) => {
        for (const n of names) {
          const re = new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*>`, 'i');
          const m = html.match(re);
          if (m) { const c = m[0].match(/content=["']([^"']*)["']/i); if (c) return decodeEntities(c[1]); }
        }
        return '';
      };
      let image = meta(['og:image', 'twitter:image', 'twitter:image:src']);
      if (image && !/^https?:/i.test(image)) image = new URL(image, r.url).href;
      const titleTag = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '';
      res.json({
        url: r.url,
        title: meta(['og:title', 'twitter:title']) || decodeEntities(titleTag.trim()),
        description: meta(['og:description', 'twitter:description', 'description']),
        image,
        siteName: meta(['og:site_name']) || new URL(r.url).hostname,
      });
    } catch (e) {
      res.status(502).json({ error: '링크 정보를 가져오지 못했습니다. 제목과 이미지를 직접 입력해 주세요. (' + e.message + ')' });
    }
  });
  // 외부 이미지를 캔버스에서 쓰기 위한 프록시
  app.get('/api/admin/sns/image', auth, async (req, res) => {
    const url = String(req.query.url || '');
    if (!/^https?:\/\//i.test(url)) return res.status(400).end();
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0' } });
      const type = r.headers.get('content-type') || '';
      if (!r.ok || !type.startsWith('image/')) return res.status(415).end();
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 15 * 1024 * 1024) return res.status(413).end();
      res.setHeader('Content-Type', type);
      res.send(buf);
    } catch { res.status(502).end(); }
  });
  // 썸네일 저장 (PNG data URL)
  app.post('/api/admin/sns/thumbnail', auth, (req, res) => {
    const m = String(req.body?.dataUrl || '').match(/^data:image\/(png|jpeg);base64,(.+)$/);
    if (!m) return res.status(400).json({ error: '이미지 형식 오류' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 12 * 1024 * 1024) return res.status(413).json({ error: '이미지가 너무 큽니다.' });
    const dir = path.join(UPLOAD_DIR, 'sns');
    fs.mkdirSync(dir, { recursive: true });
    const name = uid('th_') + (m[1] === 'png' ? '.png' : '.jpg');
    fs.writeFileSync(path.join(dir, name), buf);
    res.json({ url: '/uploads/sns/' + name });
  });

  /* ---------- 게시물 ---------- */
  app.get('/api/admin/sns/posts', auth, (req, res) => res.json(db.snsPosts));
  app.post('/api/admin/sns/posts', auth, (req, res) => {
    const p = { id: uid('post_'), ...pickPost(req.body), results: {}, status: 'draft', createdBy: req.admin.username, createdAt: now(), updatedAt: now() };
    if (p.scheduledAt) p.status = 'scheduled';
    db.snsPosts.unshift(p); save();
    res.json(p);
  });
  app.put('/api/admin/sns/posts/:id', auth, (req, res) => {
    const p = db.snsPosts.find((x) => x.id === req.params.id);
    if (!p) return res.status(404).json({ error: '없음' });
    Object.assign(p, pickPost(req.body), { updatedAt: now() });
    if (p.status === 'draft' && p.scheduledAt) p.status = 'scheduled';
    if (p.status === 'scheduled' && !p.scheduledAt) p.status = 'draft';
    save(); res.json(p);
  });
  app.delete('/api/admin/sns/posts/:id', auth, (req, res) => {
    db.snsPosts = db.snsPosts.filter((x) => x.id !== req.params.id); save();
    res.json({ ok: true });
  });
  // 배포 실행
  app.post('/api/admin/sns/posts/:id/publish', auth, async (req, res) => {
    const p = db.snsPosts.find((x) => x.id === req.params.id);
    if (!p) return res.status(404).json({ error: '없음' });
    const chans = Array.isArray(req.body?.channels) && req.body.channels.length ? req.body.channels : p.targets;
    await publishPost(p, chans, req.admin.username);
    res.json(p);
  });
  // 수동 배포 완료 표시
  app.post('/api/admin/sns/posts/:id/manual', auth, (req, res) => {
    const p = db.snsPosts.find((x) => x.id === req.params.id);
    if (!p) return res.status(404).json({ error: '없음' });
    const ch = req.body?.channel;
    p.results = p.results || {};
    p.results[ch] = { state: 'published', mode: 'manual', postUrl: req.body?.postUrl || '', at: now(), by: req.admin.username };
    refreshStatus(p); save();
    res.json(p);
  });

  function pickPost(b = {}) {
    const o = {};
    for (const k of ['url', 'title', 'description', 'image', 'siteName', 'caption', 'hashtags', 'captions', 'thumbnails', 'targets', 'template', 'headline', 'subline', 'scheduledAt', 'design']) if (k in b) o[k] = b[k];
    if (o.targets) o.targets = o.targets.filter((c) => CHANNELS[c]);
    return o;
  }
  function refreshStatus(p) {
    const states = (p.targets || []).map((c) => p.results?.[c]?.state || 'pending');
    if (states.length && states.every((s) => s === 'published')) p.status = 'published';
    else if (states.some((s) => s === 'published')) p.status = 'partial';
    else if (states.some((s) => s === 'failed')) p.status = 'failed';
  }

  /* ---------- 배포 로직 ---------- */
  const siteUrl = () => (process.env.SITE_URL || db.settings?.siteUrl || '').replace(/\/$/, '');
  const absolute = (u) => (!u ? '' : /^https?:/i.test(u) ? u : siteUrl() + u);
  const textFor = (p, ch) => {
    const base = (p.captions && p.captions[ch]) || p.caption || p.title || '';
    const acc = db.snsAccounts.find((a) => a.channel === ch && a.active);
    const tags = [p.hashtags, acc?.defaultHashtags].filter(Boolean).join(' ').trim();
    const withLink = ch === 'instagram' ? base : base + (p.url ? '\n\n' + p.url : ''); // 인스타는 본문 링크 클릭 불가
    return (withLink + (tags ? '\n\n' + tags : '')).trim();
  };

  async function publishPost(p, chans, by) {
    p.results = p.results || {};
    for (const ch of chans) {
      const meta = CHANNELS[ch];
      const acc = db.snsAccounts.find((a) => a.channel === ch && a.active);
      const base = { at: now(), by };
      try {
        if (!meta?.api || !acc || !acc.apiToken) {
          p.results[ch] = { ...base, state: 'manual', mode: 'manual', note: meta?.api ? 'API 토큰이 없어 수동 배포로 전환되었습니다.' : '이 채널은 공식 게시 API가 없어 수동 배포합니다.' };
          continue;
        }
        const img = absolute(p.thumbnails?.[ch] || p.image);
        if (['instagram', 'threads', 'facebook'].includes(ch) && img && !/^https:\/\//.test(img)) throw new Error('이미지가 외부에서 접근 가능한 https 주소여야 합니다. 서버 환경변수 SITE_URL 을 설정하세요.');
        const r = await CONNECTORS[ch]({ token: dec(acc.apiToken), accountId: acc.accountId, text: textFor(p, ch), link: p.url, image: img });
        p.results[ch] = { ...base, state: 'published', mode: 'api', postId: r.id, postUrl: r.url || '' };
      } catch (e) {
        p.results[ch] = { ...base, state: 'failed', mode: 'api', error: e.message };
      }
    }
    refreshStatus(p);
    p.updatedAt = now();
    save();
  }

  async function graph(url, params) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error?.message || `HTTP ${r.status}`);
    return j;
  }
  const G = 'https://graph.facebook.com/v21.0';
  const CONNECTORS = {
    async facebook({ token, accountId, text, link, image }) {
      const j = image
        ? await graph(`${G}/${accountId}/photos`, { url: image, message: text, access_token: token })
        : await graph(`${G}/${accountId}/feed`, { message: text, link, access_token: token });
      const id = j.post_id || j.id;
      return { id, url: `https://www.facebook.com/${id}` };
    },
    async instagram({ token, accountId, text, image }) {
      if (!image) throw new Error('인스타그램은 이미지가 필요합니다.');
      const c = await graph(`${G}/${accountId}/media`, { image_url: image, caption: text, access_token: token });
      await waitReady(`${G}/${c.id}?fields=status_code&access_token=${encodeURIComponent(token)}`);
      const p = await graph(`${G}/${accountId}/media_publish`, { creation_id: c.id, access_token: token });
      return { id: p.id };
    },
    async threads({ token, accountId, text, image }) {
      const T = 'https://graph.threads.net/v1.0';
      const params = image ? { media_type: 'IMAGE', image_url: image, text, access_token: token } : { media_type: 'TEXT', text, access_token: token };
      const c = await graph(`${T}/${accountId}/threads`, params);
      await new Promise((r) => setTimeout(r, 3000));
      const p = await graph(`${T}/${accountId}/threads_publish`, { creation_id: c.id, access_token: token });
      return { id: p.id };
    },
    async x({ token, text }) {
      // OAuth 2.0 사용자 액세스 토큰(tweet.write 권한) 필요. 이미지 첨부는 X 정책상 별도 미디어 업로드 권한이 있어야 하므로 링크 카드로 게시합니다.
      const r = await fetch('https://api.x.com/2/tweets', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 280) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail || j.title || `HTTP ${r.status}`);
      return { id: j.data.id, url: `https://x.com/i/web/status/${j.data.id}` };
    },
  };
  async function waitReady(url) {
    for (let i = 0; i < 10; i++) {
      const j = await (await fetch(url)).json().catch(() => ({}));
      if (j.status_code === 'FINISHED') return;
      if (j.status_code === 'ERROR') throw new Error('인스타그램 미디어 처리 실패');
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  async function testConnection(a) {
    const token = dec(a.apiToken);
    if (!token) throw new Error('API 토큰이 없습니다.');
    if (a.channel === 'facebook' || a.channel === 'instagram') {
      const j = await (await fetch(`${G}/${a.accountId}?fields=id,name,username&access_token=${encodeURIComponent(token)}`)).json();
      if (j.error) throw new Error(j.error.message);
      return j.name || j.username || j.id;
    }
    if (a.channel === 'threads') {
      const j = await (await fetch(`https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(token)}`)).json();
      if (j.error) throw new Error(j.error.message);
      return '@' + j.username;
    }
    if (a.channel === 'x') {
      const r = await fetch('https://api.x.com/2/users/me', { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || j.title || 'X 인증 실패');
      return '@' + j.data.username;
    }
    throw new Error('이 채널은 API 연결 확인을 지원하지 않습니다.');
  }

  /* ---------- 예약 배포 (1분마다) ---------- */
  setInterval(() => {
    const t = Date.now();
    db.snsPosts.filter((p) => p.status === 'scheduled' && p.scheduledAt && new Date(p.scheduledAt).getTime() <= t)
      .forEach((p) => { p.status = 'publishing'; publishPost(p, p.targets || [], 'scheduler').catch(console.error); });
  }, 60e3).unref();
};

function decodeEntities(s) {
  return String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
}
module.exports.CHANNELS = CHANNELS;
