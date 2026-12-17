/**
 * GEO (AI 검색 최적화) 서버 연결
 * - 홈·페이지·게시판 HTML에 메타태그·JSON-LD·AI가 읽는 본문을 넣어서 보냅니다.
 * - /robots.txt, /sitemap.xml, /llms.txt, /llms-full.txt 를 실제 데이터로 만듭니다.
 * - 관리자(마스터) API: /api/admin/geo
 */
const fs = require('fs');
const path = require('path');
const GEO = require('./admin/geo-core.js');

module.exports = function geoModule({ app, auth, db, save, PUBLIC_DIR }) {
  if (!db.geo || typeof db.geo !== 'object') db.geo = JSON.parse(JSON.stringify(GEO.DEFAULTS));
  const origin = (req) => {
    const u = String((db.settings && db.settings.siteUrl) || '').replace(/\/+$/, '');
    return /^https?:\/\//.test(u) ? u : `${req.protocol}://${req.get('host')}`;
  };
  const tpl = {};
  const read = (f) => (tpl[f] ||= fs.readFileSync(path.join(PUBLIC_DIR, f + '.html'), 'utf8'));
  const send = (file) => (req, res, next) => {
    try {
      const view = GEO.viewOf(db, file, req.query);
      const html = GEO.inject(read(file), db, origin(req), view);
      res.set('Content-Type', 'text/html; charset=utf-8').set('Cache-Control', 'no-cache').send(html);
    } catch (e) { console.error('[GEO]', e.message); next(); }
  };
  app.get(['/', '/index.html'], send('index'));
  app.get('/page.html', send('page'));
  app.get('/board.html', send('board'));
  const text = (type, fn) => (req, res) => res.set('Content-Type', `${type}; charset=utf-8`).set('Cache-Control', 'public, max-age=600').send(fn(req));
  app.get('/robots.txt', text('text/plain', (req) => GEO.robots(db, origin(req))));
  app.get('/sitemap.xml', text('application/xml', (req) => GEO.sitemap(db, origin(req))));
  app.get('/llms.txt', (req, res, next) => (GEO.cfgOf(db).llms ? text('text/markdown', (r) => GEO.llms(db, origin(r)))(req, res) : next()));
  app.get('/llms-full.txt', (req, res, next) => (GEO.cfgOf(db).llms && GEO.cfgOf(db).llmsFull ? text('text/markdown', (r) => GEO.llms(db, origin(r), true))(req, res) : next()));

  /* 관리자 (마스터) */
  app.get('/api/admin/geo', auth, (req, res) => {
    const o = origin(req);
    res.json({ config: GEO.cfgOf(db), bots: GEO.BOTS, audit: GEO.audit(db), origin: o,
      preview: { robots: GEO.robots(db, o), sitemap: GEO.sitemap(db, o), llms: GEO.llms(db, o), jsonld: GEO.jsonLd(db, o, { kind: 'home' }) } });
  });
  app.put('/api/admin/geo', auth, (req, res) => {
    const b = req.body || {}; const cur = GEO.cfgOf(db); const next = { ...cur };
    for (const k of Object.keys(GEO.DEFAULTS)) {
      if (!(k in b)) continue;
      const d = GEO.DEFAULTS[k];
      if (k === 'bots') next.bots = Object.fromEntries(GEO.BOTS.map(([n]) => [n, b.bots && n in b.bots ? !!b.bots[n] : cur.bots[n]]));
      else if (k === 'facts') next.facts = (Array.isArray(b.facts) ? b.facts : String(b.facts || '').split('\n')).map((x) => String(x).trim()).filter(Boolean).slice(0, 20);
      else if (typeof d === 'boolean') next[k] = !!b[k];
      else next[k] = String(b[k] ?? '').trim().slice(0, k === 'summary' ? 2000 : 500);
    }
    db.geo = next; save();
    res.json({ ok: true });
  });
};
