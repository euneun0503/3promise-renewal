/**
 * GitHub Pages 데모 모드
 * 서버 없이 브라우저 안에서 /api/* 요청을 처리합니다. 데이터는 이 브라우저의 IndexedDB에만 저장됩니다.
 * (실서버 배포 시에는 이 파일이 포함되지 않습니다)
 */
(() => {
  const me = document.currentScript.src;
  window.BASE = new URL(me).pathname.replace(/\/js\/demo-api\.js$/, '');
  const ORIGIN_FETCH = window.fetch.bind(window);
  const DBN = '3promise-demo', STORE = 'kv';

  /* ---- IndexedDB ---- */
  const idb = new Promise((res, rej) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idbGet = async (k) => { const d = await idb; return new Promise((res) => { const q = d.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); };
  const idbSet = async (k, v) => { const d = await idb; return new Promise((res) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = res; }); };

  let db = null;
  const ready = (async () => {
    db = await idbGet('db');
    const seed = await (await ORIGIN_FETCH(window.BASE + '/demo-seed.json', { cache: 'no-cache' })).json();
    if (!db || db._version !== seed._version) { db = seed; await idbSet('db', db); } // 새 배포가 올라오면 데모 데이터를 새로 받음
  })();
  let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => idbSet('db', db), 30); };
  window.resetDemo = async () => { await idbSet('db', null); localStorage.removeItem('demo_login'); location.reload(); };

  const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const now = () => new Date().toISOString();
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const kst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  const err = (m, s = 400) => json({ error: m }, s);
  const sortBy = (a, b) => (a.order ?? 0) - (b.order ?? 0);
  const postSort = (a, b) => (b.isNotice ? 1 : 0) - (a.isNotice ? 1 : 0) || (b.createdAt || '').localeCompare(a.createdAt || '');
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const firstImg = (h) => (String(h || '').match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1] || '';
  const summary = (p) => ({ id: p.id, title: p.title, isNotice: !!p.isNotice, createdAt: p.createdAt, views: p.views || 0, author: p.author, thumbnail: p.thumbnail || firstImg(p.content), excerpt: strip(p.content).slice(0, 120) });
  const COLS = ['banners', 'popups', 'products', 'extras', 'reviews', 'faqs', 'notices', 'inquiries', 'customers', 'funerals', 'staff', 'admins', 'menus', 'boards', 'posts', 'pages'];
  const logged = () => localStorage.getItem('demo_login') === '1';
  const admin = () => db.admins[0] || { name: '데모관리자', username: 'admin', role: 'super' };
  const fileToDataUrl = (f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
  const CHANNELS = {
    instagram: { label: '인스타그램', w: 1080, h: 1350, api: true, writeUrl: 'https://www.instagram.com/' }, facebook: { label: '페이스북 페이지', w: 1200, h: 630, api: true, writeUrl: 'https://www.facebook.com/' },
    threads: { label: '스레드', w: 1080, h: 1350, api: true, writeUrl: 'https://www.threads.net/' }, x: { label: 'X (트위터)', w: 1600, h: 900, api: true, writeUrl: 'https://x.com/compose/post' },
    naverblog: { label: '네이버 블로그', w: 1000, h: 1000, api: false, writeUrl: 'https://blog.naver.com/' }, kakao: { label: '카카오톡 채널', w: 800, h: 800, api: false, writeUrl: 'https://center-pf.kakao.com/' },
    youtube: { label: '유튜브 (커뮤니티/썸네일)', w: 1280, h: 720, api: false, writeUrl: 'https://studio.youtube.com/' },
  };
  const maskAcc = (a) => { const o = { ...a, passwordSet: !!a.password, apiTokenSet: !!a.apiToken }; delete o.password; delete o.apiToken; return o; };

  async function handle(method, path, qs, body) {
    await ready;
    db.snsAccounts = db.snsAccounts || []; db.snsPosts = db.snsPosts || [];
    let m;
    /* ---- 공개 ---- */
    if (method === 'GET' && path === '/api/site') {
      const d = today(); const inP = (x) => (!x.startDate || x.startDate <= d) && (!x.endDate || x.endDate >= d);
      const { kakaoRestKey, kakaoClientSecret, teamRates, retentionDays, ...pub } = db.settings;
      return json({ settings: { ...pub, kakaoMemo: false }, content: db.content, banners: db.banners.filter((b) => b.active && inP(b)).sort(sortBy), popups: db.popups.filter((p) => p.active && inP(p)).sort(sortBy), products: db.products.filter((p) => p.visible).sort(sortBy), extras: db.extras.filter((p) => p.visible !== false).sort(sortBy), reviews: db.reviews.filter((r) => r.visible).sort((a, b) => (b.date || '').localeCompare(a.date || '')), faqs: db.faqs.filter((f) => f.visible).sort(sortBy), notices: [], menus: db.menus.filter((x) => x.visible).sort(sortBy), mainSections: db.mainSections, boards: db.boards.filter((b) => b.visible).sort(sortBy).map((b) => ({ ...b, latest: db.posts.filter((p) => p.boardId === b.id && p.visible).sort(postSort).slice(0, 4).map(summary) })), pages: db.pages.filter((p) => p.visible).map(({ id, slug, title }) => ({ id, slug, title })) });
    }
    if (method === 'POST' && path === '/api/inquiries') {
      if (body.type === '체크리스트' && !body.name) body.name = '체크리스트 신청';
      if (!body.name || String(body.phone || '').replace(/\D/g, '').length < 9) return err('성함과 연락처를 확인해 주세요.');
      if (!body.agree) return err('개인정보 수집·이용에 동의해 주세요.');
      const it = { id: uid('inq_'), no: 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'), name: body.name, phone: body.phone, type: body.type || '사전상담', product: body.product || '', region: body.region || '', message: body.message || '', source: body.source || '홈페이지', status: '신규', manager: '', logs: [], createdAt: now(), updatedAt: now() };
      db.inquiries.unshift(it); save(); return json({ ok: true, no: it.no });
    }
    if ((m = path.match(/^\/api\/boards\/([^/]+)$/))) {
      const b = db.boards.find((x) => x.slug === decodeURIComponent(m[1]) && x.visible); if (!b) return err('게시판을 찾을 수 없습니다.', 404);
      const q = qs.get('q') || ''; let l = db.posts.filter((p) => p.boardId === b.id && p.visible && (!q || p.title.includes(q) || strip(p.content).includes(q))).sort(postSort);
      const per = Number(b.perPage) || 10, page = Math.max(1, Number(qs.get('page')) || 1);
      return json({ board: b, total: l.length, page, pages: Math.max(1, Math.ceil(l.length / per)), posts: l.slice((page - 1) * per, page * per).map(summary) });
    }
    if ((m = path.match(/^\/api\/posts\/([^/]+)$/))) {
      const p = db.posts.find((x) => x.id === m[1] && x.visible); const b = p && db.boards.find((x) => x.id === p.boardId); if (!p || !b) return err('게시글을 찾을 수 없습니다.', 404);
      p.views = (p.views || 0) + 1; save(); const l = db.posts.filter((x) => x.boardId === b.id && x.visible).sort(postSort); const i = l.findIndex((x) => x.id === p.id);
      return json({ board: b, post: p, prev: l[i + 1] ? summary(l[i + 1]) : null, next: l[i - 1] ? summary(l[i - 1]) : null });
    }
    if ((m = path.match(/^\/api\/pages\/([^/]+)$/))) { const p = db.pages.find((x) => x.slug === decodeURIComponent(m[1]) && x.visible); return p ? json(p) : err('페이지를 찾을 수 없습니다.', 404); }

    /* ---- 관리자 ---- */
    if (path === '/api/admin/session') { await ready; if (!logged()) return json({ loggedIn: false }); const { password, ...a } = admin(); return json({ loggedIn: true, admin: { ...a, mustChange: false } }); }
    if (path === '/api/admin/login') { if (body.username === 'admin' && body.password === 'admin1234') { localStorage.setItem('demo_login', '1'); return json({ ok: true }); } return err('데모 계정은 admin / admin1234 입니다.', 401); }
    if (!path.startsWith('/api/admin/')) return err('없는 경로', 404);
    if (!logged()) return err('로그인이 필요합니다.', 401);
    const A = admin();
    if (path === '/api/admin/logout') { localStorage.removeItem('demo_login'); return json({ ok: true }); }
    if (path === '/api/admin/me') { const { password, ...a } = A; return json({ ...a, mustChange: false }); }
    if (path === '/api/admin/password') return err('데모에서는 비밀번호를 바꿀 수 없습니다.');
    if (path === '/api/admin/dashboard') {
      const d = today(), month = d.slice(0, 7), inq = db.inquiries, fun = db.funerals; const mf = fun.filter((f) => (f.startDate || '').startsWith(month));
      const byStatus = {}; inq.forEach((i) => (byStatus[i.status] = (byStatus[i.status] || 0) + 1));
      const trend = []; for (let i = 13; i >= 0; i--) { const dd = new Date(Date.now() + 9 * 3600e3 - i * 86400e3).toISOString().slice(0, 10); trend.push({ day: dd, count: inq.filter((x) => kst(x.createdAt) === dd).length }); }
      return json({ todayInquiries: inq.filter((i) => kst(i.createdAt) === d).length, newInquiries: inq.filter((i) => i.status === '신규').length, ongoingFunerals: fun.filter((f) => ['진행중', '접수'].includes(f.status)).length, monthFunerals: mf.length, monthRevenue: mf.reduce((s, f) => s + (+f.totalAmount || 0), 0), unpaid: fun.filter((f) => f.payStatus !== '완납' && f.status !== '취소').reduce((s, f) => s + Math.max(0, (+f.totalAmount || 0) - (+f.paidAmount || 0)), 0), customers: db.customers.length, byStatus, trend, recentInquiries: inq.slice(0, 6), activeFunerals: fun.filter((f) => ['진행중', '접수'].includes(f.status)).slice(0, 6) });
    }
    if (path === '/api/admin/settings') { if (method === 'PUT') { db.settings = { ...db.settings, ...body }; save(); } return json(db.settings); }
    if (path === '/api/admin/content' && method === 'GET') return json({ schema: db._schema, content: db.content });
    if ((m = path.match(/^\/api\/admin\/content\/(\w+)$/))) { db.content[m[1]] = body; save(); return json(body); }
    if (path === '/api/admin/brochure') {
      if (method === 'PUT') { db.brochure = { ...(db.brochure || {}), ...body, updatedAt: now() }; const pg = db.pages.find((x) => x.slug === db.brochure.pageSlug); if (pg && db.brochure.fileUrl) { pg.downloadUrl = db.brochure.fileUrl; pg.downloadName = db.brochure.fileName; } save(); }
      return json(db.brochure || {});
    }
    if (path === '/api/admin/main-sections') { if (method === 'PUT') { db.mainSections = body; save(); } return json(db.mainSections); }
    if (path === '/api/admin/upload-file') { const f = body.get('file'); if (!f) return err('파일을 선택하세요.'); if (f.size > 8e6) return err('데모에서는 8MB 이하 파일만 올릴 수 있습니다.'); return json({ url: await fileToDataUrl(f) }); }
    if (path === '/api/admin/upload') { const f = body.get('file'); if (!f || !f.type.startsWith('image/')) return err('이미지 파일만 올릴 수 있습니다.'); if (f.size > 3e6) return err('데모에서는 3MB 이하 이미지만 올릴 수 있습니다.'); return json({ url: await fileToDataUrl(f) }); }
    if ((m = path.match(/^\/api\/admin\/inquiries\/([^/]+)\/(log|convert)$/))) {
      const i = db.inquiries.find((x) => x.id === m[1]); if (!i) return err('없음', 404);
      if (m[2] === 'log') { i.logs = [{ at: now(), by: A.name, text: body.text }, ...(i.logs || [])]; save(); return json(i); }
      let c = db.customers.find((x) => x.phone === i.phone);
      if (!c) { c = { id: uid('cus_'), no: 'C' + String(db.customers.length + 1).padStart(5, '0'), name: i.name, phone: i.phone, address: i.region, grade: '일반', source: i.source, interest: i.product, status: '상담고객', memo: i.message, createdAt: now(), updatedAt: now() }; db.customers.unshift(c); }
      i.customerId = c.id; if (i.status === '신규') i.status = '상담중'; i.logs = [{ at: now(), by: A.name, text: `고객 DB 등록 (${c.no})` }, ...(i.logs || [])]; save(); return json({ inquiry: i, customer: c });
    }
    if ((m = path.match(/^\/api\/admin\/export\/(\w+)$/))) {
      const rows = db[m[1]] || []; const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !['password', 'logs', 'items', 'content'].includes(k));
      const e = (v) => { if (v == null) return ''; const s = typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      return new Response('﻿' + [keys.join(','), ...rows.map((r) => keys.map((k) => e(r[k])).join(','))].join('\n'), { headers: { 'Content-Type': 'text/csv' } });
    }
    if (path === '/api/admin/retention/count') return json({ expired: 0, days: db.settings.retentionDays || 90 });
    if (path === '/api/admin/retention') return json({ days: db.settings.retentionDays || 90, targets: [], total: db.customers.length, purgeLog: [] });
    if (path.startsWith('/api/admin/retention/')) return err('암호화 엑셀 내보내기·파기는 실서버에서 동작합니다. (데모에서는 지원하지 않음)');
    /* SNS */
    if (path === '/api/admin/sns/channels') return json(CHANNELS);
    if (path === '/api/admin/sns/accounts') { if (method === 'POST') { const a = { id: uid('sns_'), ...body, createdAt: now() }; db.snsAccounts.push(a); save(); return json(maskAcc(a)); } return json(db.snsAccounts.map(maskAcc)); }
    if ((m = path.match(/^\/api\/admin\/sns\/accounts\/([^/]+)(\/(reveal|test))?$/))) {
      const a = db.snsAccounts.find((x) => x.id === m[1]); if (!a) return err('없음', 404);
      if (m[3] === 'reveal') return json({ loginId: a.loginId, password: a.password });
      if (m[3] === 'test') return json({ ok: false, error: '데모에서는 실제 API 연결을 확인하지 않습니다.' });
      if (method === 'DELETE') { db.snsAccounts = db.snsAccounts.filter((x) => x !== a); save(); return json({ ok: true }); }
      for (const [k, v] of Object.entries(body)) { if ((k === 'password' || k === 'apiToken') && !v) continue; if (k.endsWith('Clear')) { if (v) a[k.replace('Clear', '')] = ''; continue; } a[k] = v; } save(); return json(maskAcc(a));
    }
    if (path === '/api/admin/sns/og') return err('데모(GitHub Pages)에서는 외부 링크 정보를 가져올 수 없습니다. 실서버에서는 동작합니다. 제목·이미지를 직접 입력하거나 "우리 홈페이지 글에서 선택"을 이용하세요.', 502);
    if (path === '/api/admin/sns/image') return new Response('', { status: 415 });
    if (path === '/api/admin/sns/thumbnail') return json({ url: body.dataUrl });
    if (path === '/api/admin/sns/posts') { if (method === 'POST') { const p = { id: uid('post_'), ...body, results: {}, status: body.scheduledAt ? 'scheduled' : 'draft', createdAt: now() }; db.snsPosts.unshift(p); save(); return json(p); } return json(db.snsPosts); }
    if ((m = path.match(/^\/api\/admin\/sns\/posts\/([^/]+)(\/(publish|manual))?$/))) {
      const p = db.snsPosts.find((x) => x.id === m[1]); if (!p) return err('없음', 404);
      if (method === 'DELETE') { db.snsPosts = db.snsPosts.filter((x) => x !== p); save(); return json({ ok: true }); }
      p.results = p.results || {};
      if (m[3] === 'publish') { for (const c of body.channels || p.targets) p.results[c] = { state: 'manual', mode: 'manual', at: now(), by: A.username, note: '데모에서는 실제 게시하지 않습니다. 실서버에서 API 토큰이 있으면 자동 게시됩니다.' }; p.status = 'partial'; save(); return json(p); }
      if (m[3] === 'manual') { p.results[body.channel] = { state: 'published', mode: 'manual', postUrl: body.postUrl, at: now() }; p.status = (p.targets || []).every((c) => p.results[c]?.state === 'published') ? 'published' : 'partial'; save(); return json(p); }
      Object.assign(p, body, { updatedAt: now() }); if (p.status === 'draft' && p.scheduledAt) p.status = 'scheduled'; save(); return json(p);
    }
    /* 범용 CRUD */
    if ((m = path.match(/^\/api\/admin\/(\w+)(\/([^/]+))?$/)) && COLS.includes(m[1])) {
      const col = m[1], id = m[3]; db[col] = db[col] || [];
      const strip2 = (x) => { if (col !== 'admins') return x; const { password, ...r } = x; return r; };
      if (method === 'GET') return json(db[col].map(strip2));
      if (method === 'POST') {
        const it = { id: uid(col.slice(0, 3) + '_'), ...body, createdAt: now(), updatedAt: now() };
        if (col === 'customers' && !it.no) it.no = 'C' + String(db.customers.length + 1).padStart(5, '0');
        if (col === 'funerals' && !it.no) it.no = 'F' + today().replace(/-/g, '') + '-' + String(db.funerals.length + 1).padStart(3, '0');
        if (col === 'posts') { const bd = db.boards.find((x) => x.id === it.boardId); const vs = Number(bd && bd.viewStart) || 0; if (!it.views) it.views = vs ? vs + Math.floor(Math.random() * 400) : 0; }
        if (col === 'inquiries') { it.no = it.no || 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'); it.logs = it.logs || []; }
        db[col].unshift(it); save(); return json(strip2(it));
      }
      const i = db[col].findIndex((x) => x.id === id); if (i < 0) return err('없음', 404);
      if (method === 'PUT') { const b = { ...body }; delete b.id; if (col === 'admins' && !b.password) delete b.password; db[col][i] = { ...db[col][i], ...b, updatedAt: now() }; save(); return json(strip2(db[col][i])); }
      if (method === 'DELETE') { db[col].splice(i, 1); save(); return json({ ok: true }); }
    }
    return err('데모에서 지원하지 않는 기능입니다.', 404);
  }

  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return ORIGIN_FETCH(input, init);
    const method = (init.method || 'GET').toUpperCase();
    let body = init.body;
    if (typeof body === 'string') try { body = JSON.parse(body); } catch {}
    try { return await handle(method, url.pathname, url.searchParams, body || {}); }
    catch (e) { console.error(e); return err('데모 처리 오류: ' + e.message, 500); }
  };

  // 데모 안내 리본
  addEventListener('DOMContentLoaded', () => {
    const r = document.createElement('div');
    r.innerHTML = '데모 버전 · 데이터는 이 브라우저에만 저장됩니다 <button style="margin-left:8px;text-decoration:underline;color:inherit;background:none;border:0;cursor:pointer;font:inherit">초기화</button>';
    r.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;background:#c0392b;color:#fff;font:600 12px/1 sans-serif;padding:8px 12px;border-radius:20px;box-shadow:0 4px 12px rgba(0,0,0,.2)';
    r.querySelector('button').onclick = () => confirm('데모 데이터를 처음 상태로 되돌릴까요?') && window.resetDemo();
    document.body.appendChild(r);
  });
})();
