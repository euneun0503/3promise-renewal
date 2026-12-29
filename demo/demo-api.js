/**
 * GitHub Pages 데모 모드
 * 서버 없이 브라우저 안에서 /api/* 요청을 처리합니다. 데이터는 이 브라우저의 IndexedDB에만 저장됩니다.
 * (실서버 배포 시에는 이 파일이 포함되지 않습니다)
 */
const CM_DEF = { join: '[3일의약속] {이름}님, 헬스플러스 회원가입을 환영합니다.\n회원번호: {회원번호}\n회원증서 보기: {증서링크}\n문의 {상담번호}', cert: '[3일의약속] {이름}님의 헬스플러스 회원증서입니다.\n{증서링크}\n문의 {상담번호}', funeralOpen: '[3일의약속] {상주}님, 삼가 고인의 명복을 빕니다.\n장례 접수가 완료되었습니다.\n담당 의전팀: {의전팀} {팀장} {팀장연락처}\n24시간 장례접수 {장례접수번호}', funeralStaff: '[3일의약속 출동] {고인} / {장례식장}\n상주 {상주} {상주연락처}\n장례기간 {장례기간}\n접수번호 {접수번호}', funeralClose: '[3일의약속] {상주}님, 장례를 잘 마치셨습니다. 그동안 애쓰셨습니다.\n정산·사후 문의는 {상담번호}로 연락 주세요.' };
const CM_LABEL = { join: '가입 완료 (회원에게)', cert: '회원증서 보내기', funeralOpen: '장례 접수 (상주에게)', funeralStaff: '장례 접수·배정 (의전팀장에게)', funeralClose: '장례 종료 (상주에게)' };
const b64u = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/'))));
function visibleMenus(db) {
  // 숨긴 페이지·게시판·홈 섹션으로 가는 메뉴는 함께 숨김 (모든 페이지 공통)
  const pageOn = (slug) => (db.pages || []).some((p) => p.slug === slug && p.visible);
  const boardOn = (slug) => (db.boards || []).some((b) => b.slug === slug && b.visible);
  const secOn = (key) => { const x = (db.mainSections || []).find((s) => s.key === key); return !x || x.visible !== false; };
  const ok = (m) => {
    const t = String(m.target || ''); let mm;
    if (m.type === 'page') return pageOn(t);
    if (m.type === 'board') return boardOn(t);
    if (m.type === 'section') return secOn(t);
    if ((mm = t.match(/page\.html\?p=([\w-]+)/))) return pageOn(mm[1]);
    if ((mm = t.match(/board\.html\?b=([\w-]+)/))) return boardOn(mm[1]);
    if ((mm = t.match(/^(?:index\.html)?#([\w-]+)$/))) return secOn(mm[1]);
    return true;
  };
  const all = (db.menus || []).filter((m) => m.visible);
  const on = new Set(all.filter(ok).map((m) => m.id));
  const out = [];
  all.forEach((m) => {
    if (m.parentId) { if (on.has(m.id) && all.some((p) => p.id === m.parentId && (on.has(p.id) || all.some((c) => c.parentId === p.id && on.has(c.id))))) out.push(m); return; }
    if (on.has(m.id)) return out.push(m);
    // 위 메뉴 자체의 연결 대상이 숨겨졌어도 아래 메뉴가 남아 있으면 첫 아래 메뉴로 연결
    const kids = all.filter((c) => c.parentId === m.id && on.has(c.id)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    if (kids.length) out.push({ ...m, type: kids[0].type, target: kids[0].target });
  });
  return out;
}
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
  const summary = (p) => ({ id: p.id, title: p.title, isNotice: !!p.isNotice, createdAt: p.createdAt, views: p.views || 0, author: p.author, thumbnail: p.thumbnail || firstImg(p.content), excerpt: strip(p.content).slice(0, 120), linkUrl: /^https?:\/\//i.test(p.linkUrl || '') ? p.linkUrl : '', media: p.media || '' });
  const parNo = () => 'CP' + String((db.partners || []).reduce((mx, x) => Math.max(mx, Number(String(x.no || '').replace(/\D/g, '')) || 0), 0) + 1).padStart(4, '0');
  const COLS = ['banners', 'popups', 'products', 'extras', 'reviews', 'faqs', 'notices', 'inquiries', 'customers', 'partners', 'funerals', 'staff', 'admins', 'menus', 'boards', 'posts', 'pages'];
  const DEMO_PW = { admin: 'admin1234', manager: 'manager1234' };
  const loginId = () => localStorage.getItem('demo_login');
  const admin = () => db.admins.find((a) => a.id === loginId() && a.active !== false) || null;
  const logged = () => !!admin();
  /* 상담 구분 (서버와 같은 규칙): 법인제휴는 구분으로, 플러스회원 번호면 플러스회원 */
  const dgt = (v) => String(v || '').replace(/\D/g, '');
  const isPlus = (ph) => (db.members || []).some((x) => x.status === '정상' && dgt(x.phone) && dgt(x.phone) === dgt(ph));
  const demoClassify = (it, want) => { if (it.type === '법인제휴') { it.category = '법인제휴'; it.type = '사전상담'; } else if (!['일반상담', '플러스회원', '법인제휴'].includes(it.category)) it.category = ['일반상담', '플러스회원', '법인제휴'].includes(want) ? want : '일반상담'; if (it.category === '일반상담' && isPlus(it.phone)) it.category = '플러스회원'; return it; };
  ready.then(() => { if (!db.settings.menuJoinCheckV1 && Array.isArray(db.menus)) { const hp = db.menus.find((m) => !m.parentId && /헬스플러스/.test(m.label || '')); if (hp && !db.menus.some((m) => String(m.target || '').includes('check=1'))) db.menus.push({ id: 'm7c', parentId: hp.id, label: '가입 확인하기', type: 'link', target: 'join.html?check=1', visible: true, order: 3 }); db.settings.menuJoinCheckV1 = true; save(); } });
  ready.then(() => { if (!Array.isArray(db.partners) || !db.partners.length) { db.partners = [{ id: 'par_s1', no: 'CP0001', name: '㈜샘플산업', bizType: '제조업', contactName: '이철수', contactDept: '인사팀 과장', contactPhone: '010-0000-3333', contactEmail: '', status: '제휴중', benefit: '임직원·가족 장례비 10% 할인 (샘플)', terms: '임직원 복지 제휴 (샘플 데이터)', startDate: '2026-03-16', endDate: '2027-03-15', memo: '', inquiryIds: [], logs: [], createdAt: now(), updatedAt: now() }]; save(); } });
  ready.then(() => { const IM = { 신규: '접수', 계약: '장례예정', 장례진행: '장례중' }, CM = { 상담고객: '상담중', 계약고객: '장례예정', 장례진행: '장례중', 장례완료: '완료' }; (db.inquiries || []).forEach((i) => { if (!i.category) demoClassify(i, ''); if (IM[i.status]) i.status = IM[i.status]; }); (db.customers || []).forEach((c) => { if (CM[c.status]) c.status = CM[c.status]; }); (db.staff || []).forEach((x) => { if (!x.teamName) x.teamName = `${x.name || ''}팀`; if (Array.isArray(x.regions) && x.regions.some((r) => /경기(남부|북부)?$/.test(r))) x.regions = [...new Set(x.regions.map((r) => (/^경기/.test(r) ? '경기도' : r)))]; }); (db.funerals || []).forEach((f) => { if (f.staffId && !f.staffTeam) { const t = (db.staff || []).find((x) => x.id === f.staffId); if (t) f.staffTeam = t.teamName; } }); });
  const act = (a, info) => { if (!info) return; db.activity = db.activity || []; db.activity.unshift({ id: uid('act_'), at: now(), adminId: a ? a.id : '', username: a ? a.username : info.username || '', name: a ? a.name || a.username : '', ip: '데모', action: info.action, menu: info.menu || '', target: String(info.target || '').slice(0, 120) }); if (db.activity.length > 5000) db.activity.length = 5000; save(); };
  const seenRead = {};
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
      try { const dv = today(); db.visits = db.visits || {}; const v = db.visits[dv] || (db.visits[dv] = { pv: 0, uv: 0 }); v.pv++; if (!sessionStorage.getItem('demo_uv_' + dv)) { sessionStorage.setItem('demo_uv_' + dv, '1'); v.uv++; let h = ''; try { h = new URL(document.referrer).hostname; } catch {} const src = !h || h === location.hostname ? '바로 방문' : /naver/.test(h) ? '네이버' : /google/.test(h) ? '구글' : /kakao/.test(h) ? '카카오톡' : '기타'; v.ref = v.ref || {}; v.ref[src] = (v.ref[src] || 0) + 1; } { const pg = location.pathname.replace(/^.*\//, '/') || '/index.html'; v.pages = v.pages || {}; v.pages[pg] = (v.pages[pg] || 0) + 1; } save(); } catch { /* 무시 */ }
      const d = today(); const inP = (x) => (!x.startDate || x.startDate <= d) && (!x.endDate || x.endDate >= d);
      const { kakaoRestKey, kakaoClientSecret, kakaoSkillKey, teamRates, retentionDays, ...pub } = db.settings;
      const ckOff = db.settings.checklistOn === false, isCk = (b) => /checklist|체크리스트/i.test(`${b.buttonLink || ''} ${b.title || ''} ${b.subtitle || ''}`);
      return json({ settings: { ...pub, kakaoMemo: false, ...(ckOff ? { checklistUrl: '' } : {}) }, content: db.content, banners: db.banners.filter((b) => b.active && inP(b) && !((ckOff || db.settings.ckTopbarOn === false) && isCk(b))).sort(sortBy), popups: db.popups.filter((p) => p.active && inP(p)).sort(sortBy), products: db.products.filter((p) => p.visible).sort(sortBy), extras: db.extras.filter((p) => p.visible !== false).sort(sortBy), reviews: db.reviews.filter((r) => r.visible).sort((a, b) => (b.date || '').localeCompare(a.date || '')), faqs: db.faqs.filter((f) => f.visible).sort(sortBy), notices: [], menus: visibleMenus(db).sort(sortBy), mainSections: db.mainSections, boards: db.boards.filter((b) => b.visible).sort(sortBy).map((b) => ({ ...b, latest: db.posts.filter((p) => p.boardId === b.id && p.visible).sort(postSort).slice(0, 4).map(summary) })), pages: db.pages.filter((p) => p.visible).map(({ id, slug, title }) => ({ id, slug, title })) });
    }
    if (method === 'POST' && path === '/api/inquiries') {
      if (body.type === '체크리스트' && !body.name) body.name = '체크리스트 신청';
      if (!body.name || String(body.phone || '').replace(/\D/g, '').length < 9) return err('성함과 연락처를 확인해 주세요.');
      if (!body.agree) return err('개인정보 수집·이용에 동의해 주세요.');
      const it = { id: uid('inq_'), no: 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'), name: body.name, phone: body.phone, type: body.type || '사전상담', product: body.product || '', region: body.region || '', message: body.message || '', source: body.source || '홈페이지', status: '접수', manager: '', logs: [], createdAt: now(), updatedAt: now() };
      demoClassify(it, body.category); db.inquiries.unshift(it); save(); return json({ ok: true, no: it.no });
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
    if (path === '/api/admin/session') { await ready; if (!logged()) return json({ loggedIn: false }); const { password, totp, ...a } = admin(); return json({ loggedIn: true, admin: { ...a, mustChange: false } }); }
    /* 구글 OTP (데모: 이 브라우저에 저장) */
    const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const b32dec = (s) => { s = String(s).toUpperCase().replace(/[^A-Z2-7]/g, ''); let bits = 0, val = 0; const out = []; for (const ch of s) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); };
    const totpAt = async (sec, step) => { const k = await crypto.subtle.importKey('raw', b32dec(sec), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']); const m = new ArrayBuffer(8); new DataView(m).setUint32(4, step); const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, m)); const o = h[19] & 15; return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0'); };
    const totpOk = async (sec, code, last = -1) => { const n = Math.floor(Date.now() / 30000); for (const s of [n, n - 1, n + 1]) if (s > last && (await totpAt(sec, s)) === String(code || '').replace(/\D/g, '')) return s; return -1; };
    if (path === '/api/admin/login/verify') {
      const p = window.__loginOtp; if (!p) return err('인증번호가 만료되었습니다. 처음부터 다시 로그인하세요.');
      if (p.usb) { const k = body.file && (db.vaultDemo.keys || {})[body.file.kid]; if (!k || k.adminId !== p.id || k.revokedAt || k.s !== body.file.secret) return err('열쇠 파일이 맞지 않습니다.'); }
      else if (p.totp) { const ta = db.admins.find((x) => x.id === p.id); const s = await totpOk(ta.totp.secret, body.code, ta.totp.lastStep ?? -1); if (s < 0) return err('숫자가 맞지 않습니다. 앱에 지금 보이는 6자리를 넣어 주세요.'); ta.totp.lastStep = s; }
      else if (String(body.code || '').replace(/\D/g, '') !== p.code) return err('인증번호가 맞지 않습니다.');
      window.__loginOtp = null; const a = db.admins.find((x) => x.id === p.id);
      localStorage.setItem('demo_login', a.id); localStorage.setItem('demo_login_at', now()); a.lastLogin = now(); a.lastLoginIp = '데모(이 브라우저)'; a.loginHistory = [{ at: a.lastLogin, ip: '데모(이 브라우저)', device: 'PC · 휴대폰 인증' }, ...(a.loginHistory || [])].slice(0, 20); save(); act(a, { action: '로그인', menu: '로그인', target: '휴대폰 인증' });
      const open = !!(db.vaultDemo && (db.vaultDemo.mode !== 'usb' || p.usb)); if (open) { const t = Date.now(); window.__vaultMode = 'login'; window.__vaultHard = t + 8 * 3600e3; window.__vaultUntil = t + 8 * 3600e3; }
      return json({ ok: true, otp: true, piiOpen: open });
    }
    if (path === '/api/admin/login/sms') { const p = window.__loginOtp; const a = p && db.admins.find((x) => x.id === p.id); if (!a || !a.phone) return err('휴대폰 번호가 등록되지 않아 문자로 받을 수 없습니다.'); const code = String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); window.__loginOtp = { id: a.id, code }; return json({ ok: true, to: String(a.phone).replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3'), testCode: code }); }
    if (path === '/api/admin/login') {
      const a = db.admins.find((x) => x.username === body.username && x.active !== false);
      if (a && DEMO_PW[a.username] === body.password && db.vaultDemo && db.vaultDemo.mode === 'usb' && Object.values(db.vaultDemo.keys || {}).some((k) => k.adminId === a.id && k.s && !k.revokedAt)) { window.__loginOtp = { id: a.id, usb: true }; return json({ otp: true, method: 'usb', ticket: 'demo' }); }
      if (a && DEMO_PW[a.username] === body.password && a.totp && a.totp.on) { window.__loginOtp = { id: a.id, totp: true }; return json({ otp: true, method: 'totp', ticket: 'demo', canSms: !!a.phone }); }
      const finish = (a, otp) => { window.__vaultUntil = 0; if (otp && db.vaultDemo && db.vaultDemo.mode !== 'usb') { const t = Date.now(); window.__vaultMode = 'login'; window.__vaultHard = t + 8 * 3600e3; window.__vaultUntil = t + 8 * 3600e3; } };
      if (a && DEMO_PW[a.username] === body.password && /^01\d{8,9}$/.test(String(a.phone || '').replace(/\D/g, ''))) {
        const code = String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); window.__loginOtp = { id: a.id, code };
        return json({ otp: true, ticket: 'demo', to: String(a.phone).replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3'), testCode: code });
      }
      if (a && DEMO_PW[a.username] === body.password) { finish(a, false); localStorage.setItem('demo_login', a.id); localStorage.setItem('demo_login_at', now()); a.lastLogin = now(); a.lastLoginIp = '데모(이 브라우저)'; a.loginHistory = [{ at: a.lastLogin, ip: '데모(이 브라우저)', device: /Mobile/i.test(navigator.userAgent) ? '휴대폰' : 'PC' }, ...(a.loginHistory || [])].slice(0, 20); save(); act(a, { action: '로그인', menu: '로그인' }); return json({ ok: true, notice: '구글 OTP·휴대폰 인증 없이 로그인했습니다. 고객 개인정보는 잠긴 채로 보입니다. [설정 > 비밀번호·구글 OTP]에서 구글 OTP를 등록한 뒤 다시 로그인하세요.' }); }
      act(null, { action: '로그인 실패', menu: '로그인', username: body.username }); return err('데모 계정: 마스터 admin / admin1234 · 일반 manager / manager1234', 401);
    }
    /* 헬스플러스 가입 (데모: 실제 결제 없이 완료 처리) */
    if (path === '/api/membership/config') { const m = db.membership || {}; return json({ fee: m.fee, goodsName: m.goodsName, joinTitle: m.joinTitle, joinIntro: m.joinIntro, agreements: m.agreements || [], payReady: true, payMethods: ['CARD'], demo: true }); }
    if (path.startsWith('/api/membership/check')) {
      window.__ck = window.__ck || {}; const mN = (n) => { const c = [...String(n || '')]; return c.length <= 1 ? c.join('') : c.length === 2 ? c[0] + '○' : c[0] + '○'.repeat(c.length - 2) + c[c.length - 1]; }; const mP = (p) => String(p || '').replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');
      const view = (mm, token) => ({ found: true, token, no: mm.no || '', status: mm.status || '', joinedAt: String(mm.joinedAt || mm.paidAt || mm.createdAt || '').slice(0, 10), usedCount: Number(mm.usedCount) || 0, mourners: (mm.mourners || []).map((x) => ({ name: mN(x.name), relation: x.relation, phone: mP(x.phone) })), mournerCount: (mm.mourners || []).length });
      if (path === '/api/membership/check') { const ph = String(body.phone || '').replace(/\D/g, ''); const mm = (db.members || []).find((x) => String(x.phone || '').replace(/\D/g, '') === ph && String(x.name || '').replace(/\s/g, '') === String(body.name || '').replace(/\s/g, '')); if (!mm) return json({ found: false }); const t = uid('ck'); window.__ck[t] = mm.id; return json(view(mm, t)); }
      const mm = (db.members || []).find((x) => x.id === window.__ck[body.token]); if (!mm) return err('확인 시간이 지났습니다. 이름과 휴대폰 번호로 다시 확인해 주세요.', 401);
      if (path === '/api/membership/check/cert') return body.via === 'kakao' ? json({ ok: true, url: location.origin + location.pathname.replace(/[^/]*$/, '') + 'cert.html?t=' + b64u(JSON.stringify({ name: mm.name, grade: '헬스플러스', no: mm.no, date: String(mm.createdAt || '').slice(0, 10) })) }) : err('데모에서는 실제 문자를 보내지 않습니다.');
      if (path === '/api/membership/check/mourners') { mm.mourners = (body.list || []).slice(0, 2); mm.seen = false; save(); return json(view(mm, body.token)); }
    }
    if (path === '/api/membership/orders' && method === 'POST') {
      const m = db.membership || {}; const ag = body.agrees || {};
      for (const a of m.agreements || []) if (a.required && !ag[a.key]) return err(`(필수) ${a.title}에 동의해 주세요.`);
      const ph = String(body.phone || '').replace(/\D/g, ''); const bi = String(body.birth || '').replace(/\D/g, '');
      if (String(body.name || '').trim().length < 2) return err('이름을 입력해 주세요.');
      if (!/^01[016789]\d{7,8}$/.test(ph)) return err('휴대폰 번호를 확인해 주세요.');
      if (!/^(19|20)\d{6}$/.test(bi)) return err('생년월일 8자리(예: 19600101)를 확인해 주세요.');
      { const dup = (db.members || []).find((x) => String(x.phone || '').replace(/\D/g, '') === ph && !['결제 전', '해지', '탈퇴', '취소'].includes(x.status)); if (dup) return json({ error: `이미 헬스플러스에 가입되어 있습니다${dup.no ? ` (회원번호 ${dup.no})` : ''}. 가입 내용 확인이나 변경은 1668-0331로 연락 주세요.`, duplicate: true }, 409); }
      if (!['남', '여'].includes(body.gender)) return err('성별을 선택해 주세요.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email || '')) return err('이메일 주소를 확인해 주세요.');
      if (!String(body.address || '').trim()) return err('주소를 입력해 주세요.');
      const moid = 'HPDEMO' + Date.now().toString(36).toUpperCase();
      db.memberOrders = db.memberOrders || [];
      db.memberOrders.unshift({ id: 'mo_' + moid, moid, amount: m.fee, goodsName: m.goodsName, status: '결제대기', createdAt: new Date().toISOString(), applicant: { name: body.name, phone: ph.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'), birth: bi.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'), gender: body.gender, email: body.email, zip: body.zip || '', address: body.address, addressDetail: body.addressDetail || '' }, agrees: ag });
      save(); return json({ moid, demo: true });
    }
    if (path === '/api/membership/demo-complete' && method === 'POST') {
      const o = (db.memberOrders || []).find((x) => x.moid === body.moid); if (!o) return err('주문 정보를 찾을 수 없습니다.', 404);
      if (o.status !== '결제완료') {
        Object.assign(o, { status: '결제완료', paidAt: new Date().toISOString(), payMethod: 'CARD', cardName: '데모카드', authNum: 'DEMO' });
        db.members = db.members || [];
        db.members.unshift({ id: 'mem_' + o.moid, no: 'P' + new Date(Date.now() + 9 * 3600e3).toISOString().slice(2, 7).replace('-', '') + String(db.members.length + 1).padStart(5, '0'), ...o.applicant, status: '정상', fee: o.amount, moid: o.moid, paidAt: o.paidAt, payMethod: 'CARD', cardName: '데모카드', authNum: 'DEMO', tid: '', receiptUrl: '', marketing: !!(o.agrees && o.agrees.marketing), usedCount: 0, memo: '데모 가입', seen: false, createdAt: o.paidAt, updatedAt: o.paidAt });
        clearTimeout(saveT); await idbSet('db', db); // 다음 화면으로 넘어가기 전에 바로 저장
      }
      return json({ ok: true });
    }
    if ((m = path.match(/^\/api\/membership\/orders\/([\w-]+)$/))) { const o = (db.memberOrders || []).find((x) => x.moid === m[1]); if (!o) return err('주문 정보를 찾을 수 없습니다.', 404); const n = o.applicant.name; return json({ moid: o.moid, status: o.status, amount: o.amount, goodsName: o.goodsName, name: n.slice(0, 1) + '○' + (n.length > 2 ? n.slice(-1) : ''), paidAt: o.paidAt || '', receiptUrl: '', failMsg: '', doneMessage: (db.membership || {}).doneMessage }); }
    if (path.startsWith('/api/cert/')) { try { return json({ ...JSON.parse(unb64u(path.slice(10))), template: (db.settings || {}).certTemplate || '/img/cert/cert_template.jpg' }); } catch { return err('회원증서를 찾을 수 없습니다.', 404); } }
    /* ----- 제휴 법인 포털 (데모: 샘플 계정 partner / partner1234) ----- */
    if (path.startsWith('/api/partner/')) {
      db.partnerUsers = db.partnerUsers || [];
      if (!db.partnerUsers.length && (db.partners || []).some((x) => x.id === 'par_s1')) { const sp = db.partners.find((x) => x.id === 'par_s1'); if (!sp.bizNo) sp.bizNo = '123-45-67890'; db.partnerUsers.push({ id: 'pu_s1', partnerId: 'par_s1', username: '1234567890', name: '이담당', phone: '010-0000-3333', pw: 'Sample2027', mustChange: false, active: true, createdAt: now() }); }
      const PK = {
        dispatch: { label: '출동 접수', type: '긴급접수', main: 'chief', phone: 'chiefPhone', fields: { deceased: '고인', chief: '상주', chiefPhone: '상주 연락처', relation: '임직원과의 관계', place: '임종·안치 장소', region: '지역', memo: '전할 말' }, need: ['chief', 'chiefPhone'] },
        wreath: { label: '근조 접수', type: '근조', main: 'applicant', phone: 'applicantPhone', fields: { hall: '장례식장', room: '호실', deceased: '고인', chief: '상주', item: '품목', qty: '수량', ribbon: '리본 문구(보내는 분)', arrive: '도착 희망', applicant: '신청자', applicantPhone: '신청자 연락처', memo: '전할 말' }, need: ['hall', 'item', 'ribbon', 'applicant', 'applicantPhone'] },
        consult: { label: '장례상담 접수', type: '사전상담', main: 'target', phone: 'targetPhone', fields: { target: '상담 받을 분', targetPhone: '연락처', relation: '임직원과의 관계', interest: '궁금한 내용', region: '지역', memo: '자세한 내용' }, need: ['target', 'targetPhone'] },
        supplies: { label: '일회용품 접수', type: '일회용품', main: 'applicant', phone: 'applicantPhone', fields: { hall: '장례식장', room: '호실', guests: '예상 조문객(명)', sets: '세트 수', arrive: '배송 희망', applicant: '받는 분', applicantPhone: '받는 분 연락처', memo: '전할 말' }, need: ['hall', 'applicant', 'applicantPhone'] },
        staff: { label: '장례인력 접수', type: '장례인력', main: 'applicant', phone: 'applicantPhone', fields: { hall: '장례식장', room: '호실', role: '필요 인력', people: '인원(명)', from: '시작', to: '종료', applicant: '신청자', applicantPhone: '신청자 연락처', memo: '전할 말' }, need: ['hall', 'role', 'applicant', 'applicantPhone'] },
        etc: { label: '기타 접수', type: '기타', main: 'applicant', phone: 'applicantPhone', fields: { title: '요청 내용(한 줄)', hall: '장소', applicant: '신청자', applicantPhone: '신청자 연락처', memo: '자세한 내용' }, need: ['title', 'applicant', 'applicantPhone'] },
      };
      const bizD = (v) => String(v || '').replace(/\D/g, ''); const normId = (v) => { const t = String(v || '').replace(/\s/g, ''); const mm = t.match(/^(.*)-([2-9])$/); return mm && bizD(mm[1]).length === 10 ? bizD(mm[1]) + '-' + mm[2] : bizD(t); };
      const sub = path.slice(13);
      if (sub === 'login' && method === 'POST') {
        const u = db.partnerUsers.find((x) => x.username === normId(body.username) && x.active !== false); const pp = u && (db.partners || []).find((x) => x.id === u.partnerId);
        if (!u || u.pw !== String(body.password || '') || !pp || pp.status === '종료') return err('아이디 또는 비밀번호가 올바르지 않습니다.', 401);
        localStorage.setItem('demo_partner', u.id); u.lastLogin = now(); save(); return json({ ok: true, mustChange: !!u.mustChange });
      }
      if (sub === 'logout') { localStorage.removeItem('demo_partner'); return json({ ok: true }); }
      if (sub === 'reset-request') { const id = normId(body.username); if (bizD(id).length < 10) return err('사업자등록번호 10자리를 적어 주세요.'); const u = db.partnerUsers.find((x) => x.username === id && x.active !== false); const pp = u && (db.partners || []).find((x) => x.id === u.partnerId); if (u && pp && !u.resetRequestedAt) { u.resetRequestedAt = now(); pp.resetPending = db.partnerUsers.filter((x) => x.partnerId === pp.id && x.resetRequestedAt).length; pp.logs = [{ at: now(), by: pp.name + ' (포털)', text: '비밀번호 초기화 요청 · 아이디 ' + u.username }, ...(pp.logs || [])]; pp.updatedAt = now(); save(); } return json({ ok: true }); }
      const pu = db.partnerUsers.find((x) => x.id === localStorage.getItem('demo_partner') && x.active !== false); const P = pu && (db.partners || []).find((x) => x.id === pu.partnerId);
      if (!pu || !P || P.status === '종료') return err('로그인이 필요합니다.', 401);
      if (sub === 'password') { if (String(body.current || '') !== pu.pw) return err('지금 비밀번호가 맞지 않습니다.'); const n = String(body.next || ''); if (n.length < 8 || !/[A-Za-z]/.test(n) || !/\d/.test(n)) return err('새 비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요.'); pu.pw = n; pu.mustChange = false; save(); return json({ ok: true }); }
      if (sub === 'me') return json({ user: { name: pu.name, phone: pu.phone || '', username: pu.username, mustChange: !!pu.mustChange }, partner: { no: P.no, name: P.name, status: P.status, startDate: P.startDate || '', endDate: P.endDate || '', benefit: P.benefit || '', terms: P.terms || '' }, contact: { consult: db.settings.phoneConsult || '1668-0331', emergency: db.settings.phoneEmergency || '1668-0332' }, kinds: Object.fromEntries(Object.entries(PK).map(([k, v]) => [k, { label: v.label, fields: v.fields, need: v.need }])) });
      if (pu.mustChange) return json({ error: '먼저 비밀번호를 바꿔 주세요.', mustChange: true }, 403);
      if (sub === 'requests' && method === 'POST') {
        const K = PK[body.kind]; if (!K) return err('접수 종류를 골라 주세요.'); const f = body.fields || {}, v = {}; Object.keys(K.fields).forEach((k) => { v[k] = String(f[k] ?? '').trim(); });
        const miss = K.need.filter((k) => !v[k]); if (miss.length) return err(`${miss.map((k) => K.fields[k]).join(', ')}을(를) 적어 주세요.`);
        const lines = Object.entries(K.fields).filter(([k]) => v[k] && k !== K.main && k !== K.phone).map(([k, l]) => `${l}: ${v[k]}`);
        const it = { id: uid('inq_'), no: 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'), name: v[K.main], phone: v[K.phone], type: K.type, product: '', region: v.region || v.hall || '', message: `[${K.label}] ${P.name}\n${lines.join('\n')}`, source: '제휴 법인 포털', category: '법인제휴', partnerId: P.id, partnerName: P.name, partnerKind: K.label, requestedBy: pu.name || pu.username, status: '접수', manager: '', logs: [], createdAt: now(), updatedAt: now() };
        db.inquiries.unshift(it); P.inquiryIds = [it.id, ...(P.inquiryIds || [])]; P.logs = [{ at: now(), by: `${P.name} ${pu.name || pu.username}`, text: `${K.label} ${it.no} (포털)` }, ...(P.logs || [])]; P.updatedAt = now(); save(); return json({ ok: true, no: it.no });
      }
      if (sub === 'requests') return json(db.inquiries.filter((i) => i.partnerId === P.id && i.source === '제휴 법인 포털').map((i) => ({ no: i.no, at: i.createdAt, kind: i.partnerKind || i.type, status: i.status, by: i.requestedBy || '' })));
      return err('없는 경로', 404);
    }
    if (!path.startsWith('/api/admin/')) return err('없는 경로', 404);
    if (!logged()) return err('로그인이 필요합니다.', 401);
    const A = admin();
    if (path === '/api/admin/logout') { window.__vaultUntil = 0; act(A, { action: '로그아웃', menu: '로그인' }); localStorage.removeItem('demo_login'); return json({ ok: true }); }
    const AC = window.ACCESS;
    if (AC && !AC.allowed(A, method, path)) { act(A, { action: '권한 없음 시도', menu: '', target: method + ' ' + path }); return err('이 메뉴를 쓸 권한이 없습니다. 마스터에게 요청하세요.', 403); }
    if (AC) { const mm = path.match(/^\/api\/admin\/(\w+)\/([^/]+)/); const before = mm && Array.isArray(db[mm[1]]) ? db[mm[1]].find((x) => x.id === mm[2]) : null; const info = AC.describe(method, path, body, before); if (info) { const k = A.id + info.target; if (method !== 'GET' || !seenRead[k] || Date.now() - seenRead[k] > 600e3) { seenRead[k] = Date.now(); act(A, info); } } }
    if (path === '/api/admin/activity/archive') { const by = {}; (db.activity || []).forEach((x) => { const m = kst(x.at).slice(0, 7); by[m] = (by[m] || 0) + 1; }); return json({ keepDays: 730, backup: false, months: Object.keys(by).sort().map((m) => ({ month: m, lines: by[m], ok: true, firstBad: 0 })) }); }
    if (path === '/api/admin/activity') { const f = Object.fromEntries(qs); const L = (db.activity || []).filter((x) => (!f.admin || x.adminId === f.admin) && (!f.action || x.action.includes(f.action)) && (!f.from || kst(x.at) >= f.from) && (!f.to || kst(x.at) <= f.to) && (!f.q || `${x.name} ${x.username} ${x.menu} ${x.target}`.includes(f.q))); return json({ total: L.length, items: L.slice(0, 3000) }); }
    if (path === '/api/admin/notify') {
      db.notify = db.notify || { enabled: false, types: [], emailOn: true, emails: 'yth@chosun.com', smtpHost: '', smtpPort: 465, smtpSecure: true, smtpUser: '', smtpPass: '', smtpFrom: '', smsOn: true, smsProvider: 'solapi', smsApiKey: '', smsApiSecret: '', smsUserId: '', smsSender: '', smsTo: '' };
      const M = '●●●●●●●●', SEC = ['smtpPass', 'smsApiKey', 'smsApiSecret'];
      if (method === 'PUT') { for (const [k, v] of Object.entries(body)) { if (SEC.includes(k) && v === M) continue; db.notify[k] = v; } save(); }
      const v = { ...db.notify }; SEC.forEach((k) => (v[k] = v[k] ? M : '')); return json({ config: v, log: db.notifyLog || [] });
    }
    if (path === '/api/admin/custmsg') {
      db.custMsg = db.custMsg || { on: { join: false, cert: true, funeralOpen: false, funeralStaff: false, funeralClose: false }, tpl: { ...CM_DEF } };
      if (!db.custMsg.custom) db.custMsg.custom = [{ id: 'c1', to: 'staff', title: '출동 요청', text: '[3일의약속] {이름}님, 장례 출동 요청드립니다. 확인 후 회신 부탁드립니다.\n문의 {장례접수번호}' }, { id: 'c2', to: 'customer', title: '일반 안내', text: '[3일의약속] {이름}님, 안녕하세요.\n\n문의 {상담번호}' }];
      if (method === 'PUT') { Object.keys(CM_LABEL).forEach((k) => { if (body.on && k in body.on) db.custMsg.on[k] = !!body.on[k]; if (body.tpl && typeof body.tpl[k] === 'string') db.custMsg.tpl[k] = body.tpl[k] || CM_DEF[k]; }); if (Array.isArray(body.custom)) db.custMsg.custom = body.custom.map((x, i) => ({ id: x.id || 'c' + Date.now() + i, to: ['staff', 'customer', 'inquiry', 'member', 'funeral', 'partner'].includes(x.to) ? x.to : 'customer', title: x.title || '문구 ' + (i + 1), text: x.text || '' })).filter((x) => x.text.trim()); save(); }
      return json({ on: db.custMsg.on, tpl: db.custMsg.tpl, custom: db.custMsg.custom, defaults: CM_DEF, labels: CM_LABEL, provider: (db.notify || {}).smsProvider || '', common: { 상담번호: db.settings.phoneConsult || '1668-0331', 장례접수번호: db.settings.phoneEmergency || '1668-0332' } });
    }
    if (path === '/api/admin/custmsg/send') return err('데모에서는 실제 문자를 보내지 않습니다. 실서버에서 문자 업체(메일링크) 정보를 넣으면 발송됩니다.');
    if (path === '/api/admin/custmsg/test') return err('데모에서는 실제 문자를 보내지 않습니다. 실서버에서 문자 업체 정보를 넣으면 발송됩니다.');
    { const cm = path.match(/^\/api\/admin\/members\/([^/]+)\/cert-(link|send)$/); if (cm) {
      if (!body.name || /○/.test(body.name)) return err('회원 이름이 가려져 있습니다.');
      const url = new URL('cert.html?t=' + b64u(JSON.stringify({ name: body.name, grade: body.grade, no: body.no, date: body.date })), location.href.replace(/admin\/.*$/, '')).href;
      if (cm[2] === 'send') return err('데모에서는 실제 문자를 보내지 않습니다. (증서 링크: ' + url + ')');
      return json({ url });
    } }
    if (path === '/api/admin/notify/test') return err('데모에서는 실제 메일·문자를 보내지 않습니다. 실서버에서 메일 서버와 문자 업체 정보를 넣으면 발송됩니다.');
    if (path === '/api/admin/track') { act(A, { action: body.action, menu: body.menu, target: body.target }); return json({ ok: true }); }
    if (path === '/api/admin/online') return json([{ sid: 'me', adminId: A.id, username: A.username, name: A.name, role: A.role, ip: '데모', ua: navigator.userAgent, loginAt: localStorage.getItem('demo_login_at') || now(), lastSeen: now(), me: true }]);
    if (path.startsWith('/api/admin/sessions/')) return err('데모에서는 이 브라우저의 접속만 있습니다.');
    if (path === '/api/admin/me') { const { password, ...a } = A; return json({ ...a, mustChange: false }); }
    if (path === '/api/admin/password') return err('데모에서는 비밀번호를 바꿀 수 없습니다.');
    if (path === '/api/admin/visits') return json({ days: Object.keys(db.visits || {}).sort().map((k) => ({ day: k, uv: db.visits[k].uv || 0, pv: db.visits[k].pv || 0, ref: db.visits[k].ref || {}, pages: db.visits[k].pages || {} })) });
    if (path === '/api/admin/dashboard') {
      { const dgt = (v) => String(v || '').replace(/\D/g, ''); const live = db.funerals.filter((f) => ['접수', '진행중'].includes(f.status)); const has = (r) => live.some((f) => (r.customerId && f.customerId === r.customerId) || r.id === f.customerId || [f.chiefPhone, f.memberPhone].map(dgt).filter((x) => x.length >= 9).some((x) => [r.phone, r.phone2].map(dgt).includes(x))); let ch = 0; db.inquiries.forEach((r) => { if (r.status === '장례중' && !has(r)) { r.status = '상담중'; ch++; } }); db.customers.forEach((r) => { if (r.status === '장례중' && !has(r)) { r.status = '상담중'; ch++; } }); if (ch) save(); }
      const d = today(), month = d.slice(0, 7), inq = db.inquiries, fun = db.funerals; const mf = fun.filter((f) => (f.startDate || '').startsWith(month));
      const byStatus = {}; inq.forEach((i) => (byStatus[i.status] = (byStatus[i.status] || 0) + 1));
      const trend = []; for (let i = 13; i >= 0; i--) { const dd = new Date(Date.now() + 9 * 3600e3 - i * 86400e3).toISOString().slice(0, 10); trend.push({ day: dd, count: inq.filter((x) => kst(x.createdAt) === dd).length }); }
      const dd2 = (n) => new Date(Date.now() + 9 * 3600e3 - n * 86400e3).toISOString().slice(0, 10); const VV = (k) => ({ uv: ((db.visits || {})[k] || {}).uv || 0, pv: ((db.visits || {})[k] || {}).pv || 0 });
      const extra = { visits: { today: VV(dd2(0)), yesterday: VV(dd2(1)), days: Array.from({ length: 14 }, (_, k) => ({ day: dd2(13 - k), ...VV(dd2(13 - k)) })) }, members: { month: (db.members || []).filter((m) => String(m.createdAt || '').slice(0, 7) === month && m.status === '정상').length, unpaid: (db.members || []).filter((m) => m.status === '결제 전').length, total: (db.members || []).filter((m) => m.status === '정상').length }, partners: { requests: inq.filter((x) => x.source === '제휴 법인 포털' && x.status === '접수').length, resets: (db.partners || []).reduce((n, x) => n + (Number(x.resetPending) || 0), 0), active: (db.partners || []).filter((x) => x.status === '제휴중').length, ending: (db.partners || []).filter((x) => { if (x.status !== '제휴중' || !x.endDate) return false; const dd = Math.round((Date.parse(x.endDate) - Date.parse(dd2(0))) / 864e5); return dd <= 90; }).length } };
      return json({ ...extra, todayInquiries: inq.filter((i) => kst(i.createdAt) === d).length, newInquiries: inq.filter((i) => i.status === '접수').length, ongoingFunerals: fun.filter((f) => ['진행중', '접수'].includes(f.status)).length, monthFunerals: mf.length, monthRevenue: mf.reduce((s, f) => s + (+f.totalAmount || 0), 0), unpaid: fun.filter((f) => f.payStatus !== '완납' && f.status !== '취소').reduce((s, f) => s + Math.max(0, (+f.totalAmount || 0) - (+f.paidAmount || 0)), 0), customers: db.customers.length, byStatus, trend, recentInquiries: [...inq].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 6), activeFunerals: fun.filter((f) => ['진행중', '접수'].includes(f.status)).slice(0, 6) });
    }
    if (path === '/api/admin/geo') { if (!window.GEOCore) return err('GEO 관리 모듈을 불러오지 못했습니다.'); if (method === 'PUT') { db.geoConfig = window.GEOCore.clean(body); save(); } return json(window.GEOCore.report(db)); }
    const demoPgOk = () => { const pg = (db.membership || {}).pg || {}, v = pg.verified; return !!(v && v.ok && v.mid === pg.mid && v.mode === pg.mode && v.keyLen === pg.keyLen && pg.merchantKey); };
    if (path === '/api/admin/membership') {
      const mm = db.membership;
      if (method === 'PUT') { ['fee', 'goodsName', 'joinTitle', 'joinIntro', 'doneMessage', 'agreements'].forEach((k) => { if (k in body) mm[k] = k === 'fee' ? Number(body.fee) || 0 : body[k]; }); save(); }
      return json({ ...mm, pg: { enabled: !!mm.pg.enabled, mode: mm.pg.mode, configured: !!(mm.pg.mid && mm.pg.merchantKey) }, payReady: !!(mm.pg.enabled && demoPgOk()) });
    }
    /* 결제 모듈 (마스터 전용) — 데모는 이노페이 서버에 접속할 수 없어 형식만 보고 모의로 확인합니다. 키는 저장하지 않습니다. */
    if (path.startsWith('/api/admin/pg')) {
      const pg = db.membership.pg;
      const apply = (b) => { const before = [pg.mid, pg.mode, pg.keyLen].join('|'); if ('mode' in b) pg.mode = b.mode === 'live' ? 'live' : 'test'; if ('mid' in b) pg.mid = String(b.mid || '').replace(/\s/g, '').slice(0, 40); if ('merchantKey' in b && b.merchantKey !== '●●●●●●●●') { pg.merchantKey = b.merchantKey ? 'demo-set' : ''; pg.keyLen = String(b.merchantKey || '').trim().length; } if (Array.isArray(b.payMethods)) pg.payMethods = b.payMethods.length ? b.payMethods : ['CARD']; if ([pg.mid, pg.mode, pg.keyLen].join('|') !== before) pg.enabled = false; };
      const view = () => ({ provider: 'innopay', mode: pg.mode, mid: pg.mid, merchantKey: pg.merchantKey ? '●●●●●●●●' : '', payMethods: pg.payMethods || ['CARD'], enabled: !!pg.enabled, payReady: !!(pg.enabled && demoPgOk()), verifiedNow: demoPgOk(), verified: pg.verified || null, apiUrl: 'https://api.innopay.co.kr/v1/transactions/pay', demo: true });
      if (method !== 'GET' && body && body.mid && !/^[A-Za-z0-9_-]{2,40}$/.test(String(body.mid).trim())) return err('MID는 영문·숫자로만 넣어 주세요. (브라우저가 다른 값을 자동으로 채웠을 수 있습니다)');
      if (path === '/api/admin/pg' && method === 'PUT') { apply(body); save(); return json(view()); }
      if (path === '/api/admin/pg/test') {
        apply(body);
        const fmt = /^[A-Za-z0-9_-]{4,40}$/.test(pg.mid || '') && (pg.keyLen || 0) >= 8;
        const steps = [{ name: '입력값 확인', ok: fmt, msg: fmt ? `MID ${pg.mid} · MerchantKey ${pg.keyLen}자` : !pg.mid ? 'MID를 넣어 주세요.' : !pg.keyLen ? 'MerchantKey를 넣어 주세요.' : 'MID(영문·숫자 4자 이상) 또는 MerchantKey(8자 이상) 형식이 맞지 않습니다.' }];
        if (fmt) steps.push({ name: '결제창 서버 접속 (pg.innopay.co.kr)', ok: true, msg: '(데모 모의) 실제 서버에서는 이노페이에 직접 접속해 확인합니다.' }, { name: 'MID·MerchantKey 확인 (api.innopay.co.kr)', ok: true, msg: '(데모 모의) 실제 서버에서는 이 MID·키로 이노페이에 가짜 거래를 보내 거부되는지 확인합니다.' });
        const ok = steps.length === 3;
        pg.verified = { ok, at: now(), mid: pg.mid, mode: pg.mode, keyLen: pg.keyLen, steps, summary: ok ? '연결 확인됨 (데모 모의)' : steps[0].msg };
        pg.enabled = ok && body.activate ? true : ok ? !!pg.enabled : false; save();
        return json({ ok, ...view() });
      }
      if (path === '/api/admin/pg/enable') { if (body.enabled && !demoPgOk()) return err('연결 테스트를 통과한 뒤에 켤 수 있습니다. (MID·키·구분을 바꾸면 다시 테스트해야 합니다)'); pg.enabled = !!body.enabled; save(); return json(view()); }
      return json(view());
    }
    /* 헬스플러스 회원 · 회원정보 금고 (데모: 브라우저에만 저장, 인증번호는 화면에 표시) */
    const PIIK = ['name', 'phone', 'birth', 'gender', 'email', 'zip', 'address', 'addressDetail'];
    const mName = (n) => { n = String(n || ''); return n ? n.slice(0, 1) + '○'.repeat(Math.max(1, n.length - 2)) + (n.length > 2 ? n.slice(-1) : '') : ''; };
    const mPhone = (p) => String(p || '').replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');
    if (path === '/api/admin/access') {
      if (admin().role !== 'super') return err('마스터만 할 수 있습니다.', 403);
      if (method === 'PUT') { db.adminAccess = { on: !!body.on, allow: String(body.allow || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean) }; save(); }
      const cf = db.adminAccess || { on: false, allow: [] };
      return json({ on: false, configuredOn: cf.on, allow: cf.allow, envRules: [], envForced: false, emergencyOff: false, myIp: '데모(실제 서버에서 확인)', myIpAllowed: false, idleMinutes: 60, ok: true });
    }
    if (path === '/api/admin/files' && method === 'POST') { db.privateFiles = db.privateFiles || {}; const id = 'pf_' + Math.random().toString(16).slice(2, 14); db.privateFiles[id] = { data: body.image, at: now(), label: body.label || '' }; save(); return json({ id, at: db.privateFiles[id].at, label: body.label || '' }); }
    { const m = path.match(/^\/api\/admin\/files\/([\w-]+)$/); if (m) { const f = (db.privateFiles || {})[m[1]]; if (method === 'DELETE') { if (f) { delete db.privateFiles[m[1]]; save(); } return json({ ok: true }); } if (!f) return err('파일이 없습니다.', 404); const bin = atob(f.data.split(',')[1]); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new Response(u8, { status: 200, headers: { 'Content-Type': f.data.slice(5, f.data.indexOf(';')) } }); } }
    if (path === '/api/admin/ocr/status') return json({ available: false });
    if (path === '/api/admin/ocr/settlement') return err('데모(브라우저 저장)에서는 사진 글자 인식을 할 수 없습니다. 실제 서버에서 동작합니다.', 501);
    if (path === '/api/admin/totp') { const a = admin(); return json({ on: !!(a.totp && a.totp.on), since: a.totp ? a.totp.createdAt : '', lastUsed: '' }); }
    if (path === '/api/admin/totp/setup') { const a = admin(); const r = crypto.getRandomValues(new Uint8Array(20)); let bits = 0, val = 0, sec = ''; for (const x of r) { val = (val << 8) | x; bits += 8; while (bits >= 5) { sec += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } window.__totpPending = sec; return json({ secret: sec.match(/.{1,4}/g).join(' '), uri: `otpauth://totp/${encodeURIComponent('3일의약속 관리자(데모):' + a.username)}?secret=${sec}&issuer=${encodeURIComponent('3일의약속 관리자(데모)')}&algorithm=SHA1&digits=6&period=30` }); }
    if (path === '/api/admin/totp/enable') { const sec = window.__totpPending; if (!sec) return err('QR을 다시 만들어 주세요.'); const s = await totpOk(sec, body.code); if (s < 0) return err('숫자가 맞지 않습니다. 앱에 지금 보이는 6자리를 넣어 주세요.'); const a = admin(); a.totp = { on: true, secret: sec, createdAt: now(), lastStep: s }; save(); return json({ ok: true }); }
    if (path === '/api/admin/totp/disable') { const a = admin(); if (!a.totp) return json({ ok: true }); if ((await totpOk(a.totp.secret, body.code)) < 0) return err('앱에 지금 보이는 6자리가 맞지 않습니다.'); delete a.totp; save(); return json({ ok: true }); }
    { const m = path.match(/^\/api\/admin\/admins\/([^/]+)\/totp$/); if (m && method === 'DELETE') { const a = db.admins.find((x) => x.id === m[1]); if (a) { delete a.totp; save(); } return json({ ok: true }); } }
    const V = db.vaultDemo || null;
    const vOpen = () => !!(V && (window.__vaultUntil || 0) > Date.now());
    const unlocked = vOpen, viewing = vOpen;
    const SPEC = { partners: { f: ['contactName', 'contactPhone', 'contactEmail'], n: ['contactName'], p: ['contactPhone'] }, inquiries: { f: ['name', 'phone', 'region', 'message', 'email'], n: ['name'], p: ['phone'] }, customers: { f: ['name', 'phone', 'phone2', 'email', 'address', 'deceasedName', 'memo'], n: ['name', 'deceasedName'], p: ['phone', 'phone2'] }, funerals: { f: ['chiefMourner', 'chiefPhone', 'deceased', 'funeralHall', 'burial', 'relation'], n: ['chiefMourner', 'deceased'], p: ['chiefPhone'] } };
    const gView = (col, x) => { const s = SPEC[col]; if (!s || !V || vOpen()) return x; const o = { ...x, _locked: true }; s.f.forEach((k) => { if (o[k]) o[k] = s.n.includes(k) ? mName(o[k]) : s.p.includes(k) ? mPhone(o[k]) : '🔒'; }); return o; };
    const memView = (x) => { const o = { ...x, nameMask: mName(x.name), phoneMask: mPhone(x.phone), encrypted: !!V }; if (V) PIIK.forEach((k) => delete o[k]); return o; };
    const needView = () => (!V ? err('회원정보 암호화가 아직 설정되지 않았습니다.') : !vOpen() ? json({ error: '잠겨 있습니다. 열쇠(USB)와 휴대폰 인증으로 열어 주세요.', locked: true, needOtp: true }, 423) : null);
    db.members = db.members || [];
    if (path.startsWith('/api/admin/vault/')) {
      const a = path.slice(17), me = admin();
      const mk = (p) => p + '-' + Array.from({ length: 5 }, () => Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X')).join('-');
      const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const isM = me.role === 'super';
      if (a === 'status') return json({ vaultMode: V ? (V.mode === 'usb' ? 'usb' : 'login') : '', keyWhere: V && V.mode !== 'usb' ? '데모: 이 브라우저' : undefined, setup: !!V, unlocked: vOpen(), mode: vOpen() ? window.__vaultMode : '', until: vOpen() ? window.__vaultUntil : 0, hard: vOpen() ? window.__vaultHard : 0, createdAt: V ? V.createdAt : '', rotatedAt: V ? V.rotatedAt || '' : '', fingerprint: V ? 'demo' : '', myPhone: me.phone ? mPhone(me.phone) : '', plain: V ? 0 : db.members.length, master: isM, openSessions: vOpen() ? 1 : 0, phonesMissing: db.admins.filter((x) => x.active !== false && !x.phone).map((x) => x.name || x.username), demo: true });
      const openNow = (mode) => { const t = Date.now(); window.__vaultMode = mode; window.__vaultHard = t + 8 * 3600e3; window.__vaultUntil = t + (mode === 'usb' ? 90e3 : mode === 'login' ? 8 * 3600e3 : mode === 'file' ? 4 * 3600e3 : 30 * 60e3); };
      if (a === 'setup') { if (V) return err('이미 설정되어 있습니다.'); const s = mk('HP'), r = mk('RC'); db.vaultDemo = { s: norm(s), r: norm(r), keys: {}, mode: body.mode === 'usb' ? 'usb' : 'login', createdAt: now() }; save(); openNow(db.vaultDemo.mode === 'login' ? 'login' : 'text'); return json({ ok: true, secretKey: s, recoveryKey: r, sealed: db.members.length }); }
      if (!V) return err('아직 설정되지 않았습니다.');
      V.keys = V.keys || {};
      if (a === 'keys' && method === 'GET') return json(Object.entries(V.keys).map(([kid, k]) => { const ad = db.admins.find((x) => x.id === k.adminId); return { kid, adminId: k.adminId, admin: ad ? `${ad.name || ad.username} (${ad.username})` : '(삭제된 계정)', label: k.label, createdAt: k.createdAt, lastUsed: k.lastUsed || '', revokedAt: k.revokedAt || '' }; }));
      if (a === 'keys' && method === 'POST') { if (!isM) return err('마스터만 할 수 있습니다.', 403); if (!vOpen()) return err('먼저 금고를 여세요.', 423); const ad = db.admins.find((x) => x.id === body.adminId); if (!ad) return err('관리자를 골라 주세요.'); const kid = 'k' + Math.random().toString(16).slice(2, 14), secret = btoa(String(Math.random()) + Date.now()); V.keys[kid] = { adminId: ad.id, label: body.label || 'USB', s: secret, createdAt: now() }; save(); return json({ ok: true, kid, file: { type: '3promise-key', v: 1, kid, fp: 'demo', admin: ad.username, name: ad.name || ad.username, issuedAt: now(), secret } }); }
      if (a.startsWith('keys/') && method === 'DELETE') { const k = V.keys[a.slice(5)]; if (!k) return err('없음', 404); k.revokedAt = now(); delete k.s; save(); return json({ ok: true }); }
      if (a === 'mode') { if (!isM) return err('마스터만 할 수 있습니다.', 403); if (!vOpen()) return err('먼저 금고를 여세요.', 423); V.mode = body.mode === 'usb' ? 'usb' : 'login'; save(); return json({ ok: true, mode: V.mode }); }
      if (a === 'key') {
        let via = '', kid = '';
        if (V.mode !== 'usb' && !body.key) via = 'login';
        if (via) {} else if (body.file) { const k = V.keys[body.file.kid]; if (k && k.adminId !== me.id) return err('다른 관리자의 열쇠 파일입니다. 본인 열쇠로 여세요.', 403); if (k && k.revokedAt) return err('폐기된 열쇠 파일입니다. 마스터에게 새 열쇠를 받으세요.', 403); if (k && k.s === body.file.secret) { via = 'file'; kid = body.file.kid; k.lastUsed = now(); save(); } }
        else if (body.key) { if (!isM) return err('시크릿키·복구키는 마스터만 쓸 수 있습니다. 내 열쇠 파일(USB)을 골라 주세요.', 403); if ([V.s, V.r].includes(norm(body.key))) via = 'secret'; }
        if (!via) return err('열쇠가 맞지 않습니다.');
        if (!me.phone) return err('내 계정에 휴대폰 번호가 없습니다. 마스터에게 관리자·권한에서 번호 등록을 요청하세요.');
        window.__otp = String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); window.__pendMode = via === 'login' ? 'login' : via === 'file' && body.presence ? 'usb' : via === 'file' ? 'file' : 'text';
        return json({ ok: true, to: mPhone(me.phone), testCode: window.__otp, demo: true });
      }
      if (a === 'verify') { if (!window.__otp || String(body.code) !== window.__otp) return err('인증번호가 맞지 않습니다.'); window.__otp = ''; openNow(window.__pendMode || 'text'); return json({ ok: true, mode: window.__vaultMode, until: window.__vaultUntil, hard: window.__vaultHard }); }
      if (a === 'beat') { if (!vOpen()) return json({ ok: false }); if (window.__vaultMode === 'usb') window.__vaultUntil = Date.now() + 90e3; return json({ ok: true, until: window.__vaultUntil }); }
      if (a === 'end' || a === 'lock') { window.__vaultUntil = 0; return json({ ok: true, closed: 1 }); }
      if (a === 'rotate') { if (!vOpen()) return err('먼저 금고를 여세요.', 423); const k = mk(body.which === 'recovery' ? 'RC' : 'HP'); V[body.which === 'recovery' ? 'r' : 's'] = norm(k); V.rotatedAt = now(); save(); return json({ ok: true, which: body.which, key: k }); }
    }
    if (path === '/api/admin/members' && method === 'GET') return json(db.members.map(memView));
    if ((m = path.match(/^\/api\/admin\/members\/([^/]+)\/manual-pay$/))) { const mm = (db.members || []).find((x) => x.id === m[1]); if (!mm) return err('회원이 없습니다.', 404); if (mm.status === '정상') return err('이미 결제가 끝난 회원입니다.'); if (!body.method) return err('결제 방법을 골라 주세요.'); Object.assign(mm, { status: '정상', fee: Number(String(body.amount || '').replace(/\D/g, '')) || mm.fee, paidAt: body.paidAt || today(), payMethod: body.method, authNum: body.authNum || '', cardName: body.cardName || '', manualPay: { by: A.name, at: now(), memo: body.memo || '' }, updatedAt: now() }); save(); return json({ ok: true, sent: false }); }
    if (path === '/api/admin/members' && method === 'POST') { const it = { id: uid('mem_'), status: '정상', usedCount: 0, ...body, no: body.no || 'HP' + String(db.members.length + 1).padStart(5, '0'), createdAt: now(), updatedAt: now() }; db.members.unshift(it); save(); return json(memView(it)); }
    if (path === '/api/admin/members/import') {
      const rows = (body.rows || []).slice(0, 2000); let added = 0, updated = 0; const skipped = [];
      const known = new Set(db.members.map((x) => String(x.phone || '').replace(/\D/g, '')));
      rows.forEach((r) => { const o = { ...r }; const line = o._line; delete o._line; if ('marketing' in o) o.marketing = /^(예|y|yes|true|동의|1)$/i.test(String(o.marketing));
        const ex = o.no && db.members.find((x) => x.no === o.no);
        if (ex) { delete o.no; Object.assign(ex, o, { updatedAt: now() }); updated++; return; }
        if (!o.name || !o.phone) { skipped.push({ line, name: '', reason: '이름과 휴대폰은 꼭 적어야 합니다' }); return; }
        const d = String(o.phone).replace(/\D/g, ''); if (known.has(d)) { skipped.push({ line, name: mName(o.name), reason: '같은 휴대폰 번호의 회원이 이미 있습니다' }); return; } known.add(d);
        const it = { id: uid('mem_'), status: '정상', usedCount: 0, ...o, no: o.no || 'HP' + String(db.members.length + 1).padStart(5, '0'), source: '엑셀 업로드', createdAt: o.joinedAt ? new Date(o.joinedAt).toISOString() : now(), updatedAt: now() }; delete it.joinedAt;
        db.members.unshift(it); added++; });
      save(); return json({ ok: true, added, updated, skipped });
    }
    if (path === '/api/admin/members/export') { const e = needView(); if (e) return e; const ids = new Set(body.ids || []); return json(db.members.filter((x) => ids.has(x.id)).map((x) => ({ id: x.id, ...Object.fromEntries(PIIK.map((k) => [k, x[k] || ''])) }))); }
    if ((m = path.match(/^\/api\/admin\/members\/([\w-]+)\/pii$/))) { const e = needView(); if (e) return e; const x = db.members.find((y) => y.id === m[1]); if (!x) return err('없음', 404); return json(Object.fromEntries(PIIK.map((k) => [k, x[k] || '']))); }
    if ((m = path.match(/^\/api\/admin\/members\/([\w-]+)$/))) {
      const i = db.members.findIndex((y) => y.id === m[1]); if (i < 0) return err('없음', 404);
      if (method === 'DELETE') { db.members.splice(i, 1); save(); return json({ ok: true }); }
      const b = { ...body }; ['id', 'enc', 'nameMask', 'phoneMask', 'encrypted'].forEach((k) => delete b[k]);
      if (V && PIIK.some((k) => k in b)) { const e = needView(); if (e) return e; }
      db.members[i] = { ...db.members[i], ...b, updatedAt: now() }; save(); return json(memView(db.members[i]));
    }
    if (path === '/api/admin/member-orders') return json((db.memberOrders || []).slice(0, 500));
    if (path === '/api/admin/typography' && method === 'PUT') { const T = window.TYPO; db.settings = { ...db.settings, ...(T ? T.clean(body) : body) }; save(); return json(T ? T.clean(db.settings) : db.settings); }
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
    /* 고객 상담·행사 이력 (서버와 같은 규칙: 고객번호 연결 또는 같은 전화번호) */
    const dg = (v) => String(v || '').replace(/\D/g, '');
    const phonesOf = (r) => [r.phone, r.phone2, r.chiefPhone, r.memberPhone, r.receiptNo].map(dg).filter((x) => x.length >= 9);
    const linkC = (c, r) => r.customerId === c.id || phonesOf(r).some((x) => phonesOf(c).includes(x));
    const LEG = /^\[(\d{4}-\d{2})(?:-\d{2})? 장례\]/gm;
    const fState = (fs) => (fs.some((f) => ['접수', '진행중'].includes(f.status)) ? '장례중' : fs.some((f) => f.status === '완료') ? '완료' : '');
    const liveF = () => (db.funerals || []).filter((f) => f.status !== '취소');
    const syncF = () => { db.customers.forEach((c) => { if (c.status === '휴면') return; const st = fState(liveF().filter((f) => linkC(c, f))); if (st) c.status = st; else if (c.status === '장례중') c.status = '상담중'; });
      db.inquiries.forEach((i) => { const st = fState(liveF().filter((f) => (i.customerId && f.customerId === i.customerId) || phonesOf(f).some((x) => phonesOf(i).includes(x)))); if (st === '장례중' && ['접수', '상담중', '상담완료', '장례예정', '보류'].includes(i.status)) i.status = '장례중'; else if (st === '완료' && i.status === '장례중') i.status = '완료'; else if (!st && i.status === '장례중') i.status = '상담중'; }); };
    if (path === '/api/admin/person') {
      const tp = qs.get('type'), id = qs.get('id'), dg3 = (v) => String(v || '').replace(/\D/g, '');
      const base = tp === 'customer' ? db.customers.find((x) => x.id === id) : tp === 'inq' ? db.inquiries.find((x) => x.id === id) : tp === 'fun' ? db.funerals.find((x) => x.id === id) : (db.members || []).find((x) => x.id === id);
      if (!base) return err('기록을 찾지 못했습니다.', 404);
      const P = new Set([base.phone, base.phone2, base.chiefPhone, base.memberPhone].map(dg3).filter((x) => x.length >= 9));
      const hit = (r) => [r.phone, r.phone2, r.chiefPhone, r.memberPhone].map(dg3).some((x) => P.has(x));
      const cust = (tp === 'customer' && base) || db.customers.find((c) => hit(c) || (base.customerId && c.id === base.customerId)); const cid = cust && cust.id;
      const mems = (db.members || []).filter((x) => (tp === 'mem' && x.id === id) || hit(x));
      const funs = db.funerals.filter((f) => (tp === 'fun' && f.id === id) || hit(f) || (cid && f.customerId === cid));
      const inqs = db.inquiries.filter((i) => (tp === 'inq' && i.id === id) || hit(i) || (cid && i.customerId === cid));
      return json({ customer: cust || null, members: mems.map((x) => ({ id: x.id, no: x.no, name: x.name, phone: x.phone, status: x.status, joinedAt: String(x.paidAt || x.createdAt || '').slice(0, 10), usedCount: x.usedCount || 0, mournerCount: (x.mourners || []).length })), funerals: funs.map((f) => ({ id: f.id, eventNo: f.eventNo || '', no: f.no, status: f.status, deceased: f.deceased, chiefMourner: f.chiefMourner, funeralHall: f.funeralHall, startDate: f.startDate || '', endDate: f.endDate || '', totalAmount: f.totalAmount || 0, payStatus: f.payStatus || '' })), inquiries: inqs.map((i) => ({ id: i.id, no: i.no, status: i.status, type: i.partnerKind || i.type, category: i.category, partnerName: i.partnerName || '', name: i.name, phone: i.phone, createdAt: i.createdAt, logs: (i.logs || []).length })) });
    }
    if (path === '/api/admin/customers-extra') {
      const dg2 = (v) => String(v || '').replace(/\D/g, ''); const memP = new Set((db.members || []).map((x) => dg2(x.phone)).filter(Boolean)); const custP = new Set(db.customers.map((c) => dg2(c.phone)).filter(Boolean));
      const kinds = {}; db.customers.forEach((c) => { kinds[c.id] = c.grade === '법인' || c.source === '법인제휴' ? '법인' : memP.has(dg2(c.phone)) ? '헬플' : '회원'; });
      const rows = [], seen = new Set();
      db.inquiries.filter((i) => !i.customerId).forEach((i) => { const p2 = dg2(i.phone); if (custP.has(p2) || seen.has(p2)) return; seen.add(p2); const v = gView('inquiries', i); rows.push({ id: 'x_' + i.id, _x: 'inq', refId: i.id, _kind: i.partnerId || i.category === '법인제휴' ? '법인' : memP.has(p2) ? '헬플' : '비회원', no: i.no, name: v.name, phone: v.phone, address: v.region || '', interest: i.product || '', grade: '', status: i.status, createdAt: i.createdAt, _partner: i.partnerName || '' }); });
      (db.funerals || []).filter((f) => !f.customerId).forEach((f) => { const p2 = dg2(f.memberPhone || f.chiefPhone); if (!p2 || custP.has(p2) || seen.has(p2)) return; seen.add(p2); const v = gView('funerals', f); rows.push({ id: 'x_' + f.id, _x: 'fun', refId: f.id, _kind: /플러스/.test(f.memberGrade || '') || memP.has(p2) ? '헬플' : f.isMember === '비회원' ? '비회원' : '회원', no: f.eventNo || f.no || '', name: v.memberName || v.chiefMourner || '', phone: v.memberPhone || v.chiefPhone || '', address: v.funeralHall || '', interest: f.productName || '', grade: '', status: f.status || '', createdAt: f.createdAt || '' }); });
      (db.members || []).forEach((mm) => { const p2 = dg2(mm.phone); if (custP.has(p2) || seen.has(p2)) return; const v = memView(mm); rows.push({ id: 'x_' + mm.id, _x: 'mem', refId: mm.id, _kind: '헬플', no: mm.no || '', name: V ? v.nameMask : mm.name, phone: V ? v.phoneMask : mm.phone, address: '', interest: '', grade: '', status: mm.status || '', createdAt: mm.createdAt || '' }); });
      return json({ kinds, rows });
    }
    if ((m = path.match(/^\/api\/admin\/customers\/([^/]+)\/(history|log)$/))) {
      const c = db.customers.find((x) => x.id === m[1]); if (!c) return err('없음', 404);
      if (m[2] === 'log') { if (!String(body.text || '').trim()) return err('상담 내용을 입력하세요.'); c.logs = [{ at: now(), by: A.name, text: String(body.text).trim() }, ...(c.logs || [])]; c.updatedAt = now(); save(); return json({ logs: c.logs }); }
      const fs = liveF().filter((f) => linkC(c, f));
      return json({ logs: c.logs || [], inquiries: db.inquiries.filter((i) => linkC(c, i)).map((i) => ({ id: i.id, no: i.no, at: i.createdAt, type: i.type, status: i.status, product: i.product, message: i.message, logs: i.logs || [] })),
        funerals: fs.map((f) => ({ id: f.id, no: f.no, start: f.startDate, end: f.endDate, status: f.status, deceased: f.deceased, chief: f.chiefMourner, hall: f.funeralHall, product: f.productName, total: f.totalAmount, staff: f.staffName })),
        legacy: [...String(c.memo || '').matchAll(LEG)].map((x) => ({ month: x[1], line: String(c.memo).slice(x.index).split('\n')[0] })), state: fState(fs) });
    }
    if (path === '/api/admin/customers-summary') {
      const o = {}; db.customers.forEach((c) => { const fs = liveF().filter((f) => linkC(c, f)), iq = db.inquiries.filter((i) => linkC(c, i)); const leg = [...String(c.memo || '').matchAll(LEG)].map((x) => x[1]);
        const ds = [...fs.map((f) => (f.startDate || '').slice(0, 7)), ...leg].filter(Boolean).sort(); const cs = [...iq.map((i) => i.createdAt), ...iq.flatMap((i) => (i.logs || []).map((l) => l.at)), ...(c.logs || []).map((l) => l.at)].filter(Boolean).sort();
        o[c.id] = { funerals: fs.length + leg.length, lastFuneral: ds[ds.length - 1] || '', state: fState(fs), consults: iq.length + (c.logs || []).length, lastContact: cs[cs.length - 1] || '', find: fs.map((f) => `${f.deceased || ''} ${f.chiefMourner || ''} ${f.memberName || ''} ${f.chiefPhone || ''} ${f.memberPhone || ''}`).join(' ') }; });
      return json(o);
    }
    if (path === '/api/admin/inquiries-summary') {
      const o = {}; db.inquiries.forEach((i) => { const c = db.customers.find((x) => x.id === i.customerId) || db.customers.find((x) => linkC(x, i)); const fs = liveF().filter((f) => (c && linkC(c, f)) || phonesOf(f).some((x) => phonesOf(i).includes(x)));
        o[i.id] = { customerId: c ? c.id : '', customerNo: c ? c.no : '', funerals: fs.length, state: fState(fs), prior: db.inquiries.filter((j) => j !== i && phonesOf(j).some((x) => phonesOf(i).includes(x))).length, member: isPlus(i.phone) }; });
      return json(o);
    }
    if (path === '/api/admin/funerals/member-lookup') {
      const d = String(qs.get('phone') || '').replace(/\D/g, ''); if (d.length < 9) return err('휴대폰 번호를 확인해 주세요.');
      const mm = (db.members || []).find((x) => String(x.phone || '').replace(/\D/g, '') === d);
      if (mm) return json({ found: true, kind: '헬스플러스 회원', memberNo: mm.no || '', name: mm.name || '', grade: '플러스', joinedAt: mm.joinedAt || mm.createdAt || '', paidAt: mm.paidAt || '', route: mm.source || '' });
      const cc = (db.customers || []).find((x) => String(x.phone || '').replace(/\D/g, '') === d);
      if (cc) return json({ found: true, kind: '고객 DB', name: cc.name || '', grade: cc.grade || '일반', joinedAt: cc.createdAt || '', route: cc.source || '' });
      return json({ found: false });
    }
    if ((m = path.match(/^\/api\/admin\/partners\/([^/]+)\/accounts(?:\/([^/]+)(\/reset|\/deny)?)?$/))) {
      const P = (db.partners || []).find((x) => x.id === m[1]); if (!P) return err('없음', 404); db.partnerUsers = db.partnerUsers || [];
      const bz = String(P.bizNo || '').replace(/\D/g, ''); const sync = () => { P.resetPending = db.partnerUsers.filter((x) => x.partnerId === P.id && x.resetRequestedAt).length; };
      const pub = (u) => ({ id: u.id, username: u.username, name: u.name || '', phone: u.phone || '', active: u.active !== false, mustChange: !!u.mustChange, lastLogin: u.lastLogin || '', resetRequestedAt: u.resetRequestedAt || '' });
      if (!m[2] && method === 'GET') return json({ max: 2, accounts: db.partnerUsers.filter((u) => u.partnerId === P.id).map(pub) });
      if (!m[2] && method === 'POST') {
        const mine = db.partnerUsers.filter((u) => u.partnerId === P.id); if (mine.length >= 2) return err('계정은 법인마다 최대 2개까지 만들 수 있습니다.');
        if (bz.length !== 10) return err('먼저 법인 정보에 사업자등록번호 10자리를 넣고 저장해 주세요.');
        const un = mine.some((u) => u.username === bz) ? bz + '-2' : bz; if (db.partnerUsers.some((u) => u.username === un)) return err('같은 사업자등록번호로 만든 계정이 다른 법인에 있습니다.');
        const u = { id: uid('pu_'), partnerId: P.id, username: un, name: String(body.name || '').trim(), phone: String(body.phone || '').trim(), pw: bz.slice(-5), mustChange: true, active: true, createdAt: now() }; db.partnerUsers.push(u); save(); return json({ account: pub(u) });
      }
      const u = db.partnerUsers.find((x) => x.id === m[2] && x.partnerId === P.id); if (!u) return err('계정이 없습니다.', 404);
      if (m[3] === '/reset') { if (bz.length !== 10) return err('법인 정보에 사업자등록번호 10자리가 없어 초기화할 수 없습니다.'); const asked = !!u.resetRequestedAt; u.pw = bz.slice(-5); u.mustChange = true; delete u.resetRequestedAt; sync(); P.logs = [{ at: now(), by: A.name, text: (asked ? '초기화 요청 승인' : '비밀번호 초기화') + ' · 아이디 ' + u.username }, ...(P.logs || [])]; P.updatedAt = now(); if (localStorage.getItem('demo_partner') === u.id) localStorage.removeItem('demo_partner'); save(); return json({ account: pub(u) }); }
      if (m[3] === '/deny') { delete u.resetRequestedAt; sync(); save(); return json({ account: pub(u) }); }
      if (method === 'PUT') { if ('active' in body) u.active = !!body.active; if ('name' in body) u.name = body.name; if ('phone' in body) u.phone = body.phone; save(); return json({ account: pub(u) }); }
      if (method === 'DELETE') { db.partnerUsers = db.partnerUsers.filter((x) => x.id !== u.id); sync(); save(); return json({ ok: true }); }
    }
    if ((m = path.match(/^\/api\/admin\/partners\/([^/]+)\/log$/))) {
      const c = (db.partners || []).find((x) => x.id === m[1]); if (!c) return err('없음', 404);
      if (!String(body.text || '').trim()) return err('처리 내용을 입력하세요.');
      c.logs = [{ at: now(), by: A.name, text: String(body.text).trim() }, ...(c.logs || [])]; c.updatedAt = now(); save(); return json({ logs: c.logs, updatedAt: c.updatedAt });
    }
    if ((m = path.match(/^\/api\/admin\/inquiries\/([^/]+)\/partner$/))) {
      const i = db.inquiries.find((x) => x.id === m[1]); if (!i) return err('없음', 404); db.partners = db.partners || [];
      let c = i.partnerId && db.partners.find((x) => x.id === i.partnerId);
      if (!c) { const name = String(body.name || '').trim(); if (!name) return err('법인 이름을 입력하세요.'); c = { id: uid('par_'), no: parNo(), name, bizType: '', contactName: i.name, contactPhone: i.phone, contactEmail: i.email || '', status: '협의중', terms: i.message || '', inquiryIds: [i.id], logs: [{ at: now(), by: A.name, text: `법인제휴 상담 ${i.no}에서 등록` }], createdAt: now(), updatedAt: now() }; db.partners.unshift(c); }
      i.partnerId = c.id; if (i.status === '접수') i.status = '상담중'; i.logs = [{ at: now(), by: A.name, text: `제휴 법인 DB 등록 (${c.no})` }, ...(i.logs || [])]; save(); return json({ partner: c, inquiry: i });
    }
    if ((m = path.match(/^\/api\/admin\/inquiries\/([^/]+)\/(log|convert)$/))) {
      const i = db.inquiries.find((x) => x.id === m[1]); if (!i) return err('없음', 404);
      if (m[2] === 'log') { i.logs = [{ at: now(), by: A.name, text: body.text }, ...(i.logs || [])]; save(); return json(i); }
      let c = db.customers.find((x) => x.phone === i.phone);
      if (!c) { c = { id: uid('cus_'), no: 'C' + String(db.customers.length + 1).padStart(5, '0'), name: i.name, phone: i.phone, address: i.region, grade: '일반', source: i.source, interest: i.product, status: '상담중', memo: i.message, createdAt: now(), updatedAt: now() }; db.customers.unshift(c); }
      i.customerId = c.id; if (i.status === '접수') i.status = '상담중'; i.logs = [{ at: now(), by: A.name, text: `고객 DB 등록 (${c.no})` }, ...(i.logs || [])]; save(); return json({ inquiry: i, customer: c });
    }
    if (path === '/api/admin/retention/count') return json({ expired: 0, days: db.settings.retentionDays || 90 });
    if (path === '/api/admin/retention') return json({ days: db.settings.retentionDays || 90, targets: [], total: db.customers.length, purgeLog: [] });
    if (path.startsWith('/api/admin/retention/')) return err('암호화 엑셀 내보내기·파기는 실서버에서 동작합니다. (데모에서는 지원하지 않음)');
    /* SNS */
    if (path === '/api/admin/sns/channels') return json(db._snsChannels || CHANNELS);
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
      const strip2 = (x) => { if (col !== 'admins') return x; const { password, totp, ...r } = x; return { ...r, totpOn: !!(totp && totp.on) }; };
      const mMemo = (x) => { if (col !== 'inquiries' || (A.totp && A.totp.on) || !Array.isArray(x.logs)) return x; return { ...x, logs: x.logs.map((g) => (/^(상태 변경|고객 DB 등록|장례 접수|자동 )/.test(g.text || '') ? g : { ...g, text: [...String(g.text || '')].length > 6 ? [...String(g.text)].slice(0, 6).join('') + '***' : g.text, masked: true })) }; };
      if (method === 'GET') return json(db[col].map((x) => mMemo(gView(col, strip2(x)))));
      if (method === 'POST') {
        const it = { id: uid(col.slice(0, 3) + '_'), ...body, createdAt: now(), updatedAt: now() };
        if (col === 'customers' && !it.no) it.no = 'C' + String(db.customers.length + 1).padStart(5, '0');
        if (col === 'partners') { it.no = it.no || parNo(); it.logs = []; it.status = it.status || '협의중'; }
        if (col === 'funerals' && !it.no) it.no = 'F' + today().replace(/-/g, '') + '-' + String(db.funerals.length + 1).padStart(3, '0');
        if (col === 'funerals' && !it.eventNo) { const ym = today().slice(2, 7).replace('-', ''); const n = db.funerals.reduce((mx, f) => { const e = String(f.eventNo || ''); return e.length === 8 && e.startsWith(ym) ? Math.max(mx, Number(e.slice(4)) || 0) : mx; }, 0); it.eventNo = ym + String(n + 1).padStart(4, '0'); }
        if (col === 'posts') { const bd = db.boards.find((x) => x.id === it.boardId); const lo = Number(bd && bd.viewStart) || 230, hi = Math.max(lo, Number(bd && bd.viewEnd) || lo + 70); if (!it.views) it.views = lo + Math.floor(Math.random() * (hi - lo + 1)); }
        if (col === 'inquiries') { it.no = it.no || 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'); it.logs = it.logs || []; }
        if (col === 'inquiries') demoClassify(it, body.category); db[col].unshift(it); if (col === 'funerals') syncF(); save(); return json(gView(col, strip2(it)));
      }
      const i = db[col].findIndex((x) => x.id === id); if (i < 0) return err('없음', 404);
      if (method === 'PUT') { const b = { ...body }; delete b.id; if (col === 'inquiries' || col === 'partners') delete b.logs; if (col === 'inquiries' && b.status && db[col][i].status && b.status !== db[col][i].status) b.logs = [{ at: now(), by: A.name || A.username, text: `상태 변경: ${db[col][i].status} → ${b.status}` }, ...(db[col][i].logs || [])]; if (col === 'admins' && !b.password) delete b.password; if (col === 'admins') { const t = db[col][i]; const ms = db.admins.filter((a) => a.role === 'super' && a.active !== false); if (t.role === 'super' && ((b.role && b.role !== 'super') || b.active === false) && ms.length <= 1) return err('마스터는 최소 한 명 있어야 합니다.'); if (t.id === A.id && (b.active === false || (b.role && b.role !== 'super'))) return err('내 계정의 마스터 권한이나 사용 여부는 직접 바꿀 수 없습니다.'); } delete b._locked; if (SPEC[col] && V && !vOpen()) SPEC[col].f.forEach((k) => delete b[k]); db[col][i] = { ...db[col][i], ...b, updatedAt: now() }; if (col === 'funerals') syncF(); save(); return json(gView(col, strip2(db[col][i]))); }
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

})();
