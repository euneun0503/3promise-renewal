/* 공통: API, 아이콘, 헤더/메뉴/푸터/팝업/배너 렌더 */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const won = (n) => Number(n || 0).toLocaleString('ko-KR');
const ymd = (iso) => (iso ? String(iso).slice(0, 10).replace(/-/g, '.') : '');
/* 데모(GitHub Pages) 하위경로 대응 */
const fixHtml = (html) => String(html || '').replace(/(src|href)="(\/(?!\/)[^"]*)"/g, (m, a, u) => `${a}="${(window.BASE || '') + u}"`);
const asset = (u) => (u && u.startsWith('/') && !u.startsWith('//') ? (window.BASE || '') + u : u || '');
const tel = (n) => 'tel:' + String(n || '').replace(/[^0-9]/g, '');

/* 화면 깜빡임·글자 밀림 방지: 머리·본문·글꼴이 다 준비된 뒤 한 번에 보여줌 (head 의 booting 클래스) */
let pageShown = false;
function pageReady() {
  if (pageShown) return; pageShown = true;
  try { addConsultBand(); } catch (e) { /* 무시 */ }
  const show = () => requestAnimationFrame(() => document.documentElement.classList.remove('booting'));
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 700))]).then(show, show);
}

async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts, body: opts.body && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '요청에 실패했습니다.');
  return j;
}
function toast(msg, ms = 3200) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

const ICON_PATHS = {
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  news: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 8h10M7 12h4M7 16h4M14 12h3v4h-3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  car: '<path d="M3 16V11l2.5-5h13L21 11v5"/><path d="M3 16h18v2H3z"/><circle cx="7.5" cy="16" r="1.6"/><circle cx="16.5" cy="16" r="1.6"/><path d="M5 11h14"/>',
  flower: '<circle cx="12" cy="9" r="2.2"/><path d="M12 6.8C12 4 9.5 3 9.5 3s-1 3 2.5 3.8M12 6.8C12 4 14.5 3 14.5 3s1 3-2.5 3.8M9.8 9C7 9 6 6.5 6 6.5s3-1 3.8 2.5M14.2 9C17 9 18 6.5 18 6.5s-3-1-3.8 2.5M12 11.2V21M12 17c-2-2.5-5-2-5-2s1 4 5 4M12 15c2-2.5 5-2 5-2s-1 4-5 4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>',
  heart: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/>',
  building: '<path d="M4 21V5l8-2v18M12 8h8v13M4 21h16"/><path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2"/>',
  leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 10"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
  map: '<path d="M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  hand: '<path d="M7 11V6a1.5 1.5 0 013 0v4M10 10V4.5a1.5 1.5 0 013 0V10M13 10V5.5a1.5 1.5 0 013 0V11M16 11V8a1.5 1.5 0 013 0v6a7 7 0 01-7 7h-1a6 6 0 01-5-2.7L3.5 14a1.5 1.5 0 012.3-1.8L7 13.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="M6 14l6-6 6 6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
};
const icon = (n, extra = '') => `<svg class="ico ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[n] || ICON_PATHS.check}</svg>`;

const IS_HOME = !!document.body.dataset.home;
function menuHref(m) {
  if (m.type === 'section') return (IS_HOME ? '' : 'index.html') + '#' + m.target;
  if (m.type === 'board') return 'board.html?b=' + encodeURIComponent(m.target);
  if (m.type === 'page') return 'page.html?p=' + encodeURIComponent(m.target);
  return m.target || '#';
}
const linkAttr = (m) => `href="${esc(menuHref(m))}"${m.type === 'link' && m.newWindow ? ' target="_blank" rel="noopener"' : ''}`;
function menuTree(menus) {
  const tops = menus.filter((m) => !m.parentId);
  return tops.map((t) => ({ ...t, children: menus.filter((c) => c.parentId === t.id) }));
}
/* 버튼 링크 (#section 은 서브페이지에서 홈으로) */
const btnHref = (u) => (!u ? '#' : u.startsWith('#') && !IS_HOME ? 'index.html' + u : u);

/* 글씨체·글자 크기: 지난번 값을 먼저 적용해 화면 깜빡임을 줄임 */
const TYPO_PREVIEW = /[?&]typo-preview=1/.test(location.search);
try { const t = JSON.parse(localStorage.getItem('site_typo') || 'null'); if (t && window.TYPO && !TYPO_PREVIEW) TYPO.apply(document, t); } catch (e) { /* 저장소를 못 쓰는 브라우저 */ }
/* 숨긴 페이지·게시판으로 가는 링크(본문·버튼·배너 등)는 화면에서 자동으로 숨김 */
function hideDeadLinks(site) {
  const pages = new Set((site.pages || []).map((p) => p.slug)), boards = new Set((site.boards || []).map((b) => b.slug));
  const offSec = new Set((site.mainSections || []).filter((x) => x.visible === false).map((x) => x.key));
  const dead = (a) => { const h = a.getAttribute('href') || ''; let m = h.match(/page\.html\?p=([\w-]+)/); if (m) return !pages.has(m[1]); m = h.match(/board\.html\?b=([\w-]+)/); if (m) return !boards.has(m[1]); m = h.match(/^(?:index\.html)?#([\w-]+)$/); return m ? offSec.has(m[1]) : false; };
  const sweep = (root) => { (root.querySelectorAll ? root.querySelectorAll('a[href*="page.html?p="],a[href*="board.html?b="],a[href^="#"],a[href^="index.html#"]') : []).forEach((a) => { if (dead(a)) a.style.display = 'none'; }); };
  sweep(document);
  try { new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches && n.matches('a') && dead(n)) n.style.display = 'none'; sweep(n); } }))).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* 옛 브라우저 */ }
}
async function bootSite() {
  const site = await api('/api/site');
  // 장례 준비 체크리스트 끄기: 관리자 설정에서 끄면 상단 띠·오른쪽 버튼·홈 카드·다운로드 창이 모두 사라짐
  if (site.settings && site.settings.checklistOn === false) { site.settings.checklistUrl = ''; site.banners = (site.banners || []).filter((b) => !/checklist|체크리스트/i.test(`${b.buttonLink || ''} ${b.title || ''} ${b.subtitle || ''}`)); }
  document.documentElement.classList.toggle('ck-off', !!(site.settings && (site.settings.checklistOn === false || !site.settings.checklistUrl)));
  window.SITE = site;
  hideDeadLinks(site);
  const s = site.settings;
  document.documentElement.style.setProperty('--accent', s.accentColor || '#a8834f');
  if (window.TYPO && !window.__typoPreview) {
    TYPO.apply(document, s);
    if (!TYPO_PREVIEW) try { localStorage.setItem('site_typo', JSON.stringify(TYPO.clean(s))); } catch (e) { /* 무시 */ }
  }
  if (s.favicon) { const l = document.createElement('link'); l.rel = 'icon'; l.href = asset(s.favicon); document.head.appendChild(l); }
  if (s.ogImage && !document.querySelector('meta[property="og:image"]')) { const og = document.createElement('meta'); og.setAttribute('property', 'og:image'); og.content = (s.siteUrl || location.origin) + s.ogImage; document.head.appendChild(og); }
  const md = document.querySelector('meta[name=description]');
  if (md && !document.body.dataset.geoRendered && (!md.content || IS_HOME)) md.content = s.seoDescription || '';

  renderTopbar(site);
  renderHeader(site);
  renderFooter(site);
  renderFloat(site);
  renderPopups(site);
  return site;
}

function renderTopbar(site) {
  const b = site.banners.filter((x) => x.position === 'top').sort((x, y) => (x.order || 0) - (y.order || 0))[0];
  const el = $('#topbar');
  if (!b || !el) return;
  const key = 'tb_hide_' + b.id;
  try { if (localStorage.getItem(key) === new Date().toDateString()) return; } catch {}
  el.outerHTML = `<div class="topbar" id="topbar" style="background:${esc(b.bgColor || '#1d2a2b')};color:${esc(b.textColor || '#fff')}">
    ${esc(b.title)}${b.buttonText ? `<a class="tb-btn" href="${esc(btnHref(b.buttonLink))}">${esc(b.buttonText)}</a>` : ''}
    <button class="tb-close" aria-label="닫기">${icon('close')}</button></div>`;
  $('#topbar .tb-close').onclick = () => { $('#topbar').remove(); try { localStorage.setItem(key, new Date().toDateString()); } catch {} };
}

function renderHeader(site) {
  const s = site.settings;
  const tree = menuTree(site.menus);
  const logo = s.logoImage ? `<img src="${esc(asset(s.logoImage))}" alt="${esc(s.siteName)}">` : `<span class="logo-text">${esc(s.logoText)}</span><span class="logo-sub">${esc(s.logoSub || '')}</span>`;
  $('#header').innerHTML = `<div class="wrap">
    <a class="logo" href="index.html">${logo}</a>
    <ul class="gnb">${tree.map((t) => `<li><a ${linkAttr(t)}>${esc(t.label)}</a>${t.children.length ? `<div class="sub">${t.children.map((c) => `<a ${linkAttr(c)}>${esc(c.label)}</a>`).join('')}</div>` : ''}</li>`).join('')}</ul>
    <a class="hd-call" href="${tel(s.phoneEmergency)}"><span class="dot">${icon('phone')}</span><span><small>24시간 장례접수</small><strong>${esc(s.phoneEmergency)}</strong></span></a>
    <button class="menu-btn" aria-label="메뉴">${icon('menu')}</button>
  </div>`;
  const mnav = document.createElement('nav');
  mnav.className = 'mnav';
  mnav.innerHTML = tree.map((t) => `<div><${t.children.length ? 'button' : 'a ' + linkAttr(t)} class="m1">${esc(t.label)}${t.children.length ? '<span>+</span>' : ''}</${t.children.length ? 'button' : 'a'}>
    ${t.children.length ? `<div class="m2">${t.children.map((c) => `<a ${linkAttr(c)}>${esc(c.label)}</a>`).join('')}</div>` : ''}</div>`).join('') +
    `<div class="calls"><a class="btn btn-accent" href="${tel(s.phoneEmergency)}">${icon('phone')} 긴급 장례접수 ${esc(s.phoneEmergency)}</a><a class="btn btn-dark" href="${tel(s.phoneConsult)}">장례상담 ${esc(s.phoneConsult)}</a></div>`;
  document.body.appendChild(mnav);
  $('.menu-btn').onclick = () => { mnav.classList.toggle('on'); $('.menu-btn').innerHTML = icon(mnav.classList.contains('on') ? 'close' : 'menu'); };
  $$('.m1', mnav).forEach((b) => b.tagName === 'BUTTON' && (b.onclick = () => b.parentElement.classList.toggle('on')));
  $$('a', mnav).forEach((a) => a.addEventListener('click', () => { mnav.classList.remove('on'); $('.menu-btn').innerHTML = icon('menu'); }));
  const hd = $('#header');
  const onScroll = () => { hd.classList.toggle('scrolled', scrollY > 10); $('.top-btn')?.classList.toggle('show', scrollY > 600); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
}

function renderFooter(site) {
  const s = site.settings;
  const sns = [['블로그', s.blogUrl], ['유튜브', s.youtubeUrl], ['카카오톡 상담', s.kakaoUrl]].filter((x) => x[1]);
  $('#footer').innerHTML = `<div class="wrap">
    <div class="top">
      <div><span class="logo-text">${esc(s.logoText)}</span><p style="margin-top:8px">${esc(s.slogan)}</p></div>
      <div class="fcalls">
        <a href="${tel(s.phoneConsult)}" title="누르면 전화 연결" aria-label="장례상담 ${esc(s.phoneConsult)} 전화 걸기"><small>장례상담 · ${esc(s.phoneConsultHours)}</small><strong>${icon('phone')}${esc(s.phoneConsult)}</strong></a>
        <a href="${tel(s.phoneEmergency)}" title="누르면 전화 연결" aria-label="장례접수 ${esc(s.phoneEmergency)} 전화 걸기"><small>장례접수 · ${esc(s.phoneEmergencyHours)}</small><strong>${icon('phone')}${esc(s.phoneEmergency)}</strong></a>
      </div>
    </div>
    <div class="links">${site.pages.some((p) => p.slug === 'privacy') ? '<a href="page.html?p=privacy">개인정보처리방침</a>' : ''}${site.pages.some((p) => p.slug === 'terms') ? '<a href="page.html?p=terms">이용약관</a>' : ''}${sns.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>
    <div class="info">
      <span>상호 ${esc(s.company)}</span><span>대표이사 ${esc(s.ceo)}</span><span>주소 ${esc(s.address)}</span><br>
      <span>사업자등록번호 ${esc(s.bizNo)}</span><span>통신판매업신고 ${esc(s.mailOrderNo)}</span>${s.fax ? `<span data-notel>팩스 ${esc(s.fax)}</span>` : ""}<span>이메일 ${esc(s.email)}</span>
    </div>
    <p class="copy">${esc(s.copyright)}</p>
  </div>`;
}

/** 카카오톡 채널 채팅 바로가기 (관리자 > 설정 > 카카오톡 상담 링크, 비우면 3일의약속 채널) */
const kakaoChat = (s) => (s && s.kakaoUrl) || 'https://pf.kakao.com/_nhxjwT/chat';
function renderFloat(site) {
  const s = site.settings;
  const on = (k) => s.wingOn !== false && s[k] !== false;
  const f = document.createElement('div');
  f.className = 'float';
  f.innerHTML = `${on('wingEmg') ? `<a class="emg" href="${tel(s.phoneEmergency)}" aria-label="긴급 장례접수 ${esc(s.phoneEmergency)} 전화걸기">${icon('phone')}<span class="lbl">24시간 긴급접수<b>${esc(s.phoneEmergency)}</b></span></a>` : ''}
    ${on('wingConsult') ? `<a href="${tel(s.phoneConsult)}" aria-label="장례상담 ${esc(s.phoneConsult)} 전화걸기">${icon('chat')}<span class="lbl">장례상담<b>${esc(s.phoneConsult)}</b></span></a>` : ''}
    ${on('wingKakao') ? `<a class="kakao" href="${esc(kakaoChat(s))}" target="_blank" rel="noopener" aria-label="카카오톡 상담 열기"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.5c-5.1 0-9.2 3.2-9.2 7.2 0 2.6 1.7 4.8 4.3 6.1l-.9 3.3c-.1.3.2.5.5.4l3.9-2.6c.5.1 1 .1 1.4.1 5.1 0 9.2-3.2 9.2-7.2S17.1 3.5 12 3.5z"/></svg><span class="lbl">카카오톡 상담<b>바로 채팅</b></span></a>` : ''}
    ${on('wingForm') ? `<button class="lite" data-consult aria-label="온라인 상담신청">${icon('receipt')}<span class="lbl">온라인 상담신청</span></button>` : ''}
    ${s.checklistUrl && on('wingChecklist') ? `<button class="lite" data-checklist aria-label="장례 준비 체크리스트 받기">${icon('check')}<span class="lbl">체크리스트 받기<b>무료 PDF</b></span></button>` : ''}
    ${on('wingTop') ? `<button class="top-btn" title="맨 위로">${icon('up')}</button>` : ''}`;
  if (f.querySelector('a, button')) document.body.appendChild(f);
  const tb = $('.top-btn', f); if (tb) tb.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  const m = document.createElement('div');
  m.className = 'mbar';
  m.innerHTML = `<button type="button" class="cs" data-consult>${icon('receipt')} 상담하기</button><a class="mb-kakao" href="${esc(kakaoChat(s))}" target="_blank" rel="noopener"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.5c-5.1 0-9.2 3.2-9.2 7.2 0 2.6 1.7 4.8 4.3 6.1l-.9 3.3c-.1.3.2.5.5.4l3.9-2.6c.5.1 1 .1 1.4.1 5.1 0 9.2-3.2 9.2-7.2S17.1 3.5 12 3.5z"/></svg> 카톡상담</a><a class="emg" href="${tel(s.phoneEmergency)}" aria-label="24시간 긴급접수 ${esc(s.phoneEmergency)} 전화걸기">${icon('phone')} 긴급접수</a>`;
  document.body.appendChild(m);
}

function renderPopups(site) {
  if (TYPO_PREVIEW) return; // 관리자 글씨체 미리보기에서는 팝업을 띄우지 않음
  if (!IS_HOME) return; // 팝업은 메인에서만
  const mobile = innerWidth < 768;
  const list = site.popups.filter((p) => {
    if (p.device === 'pc' && mobile) return false;
    if (p.device === 'mobile' && !mobile) return false;
    try { return localStorage.getItem('pop_hide_' + p.id) !== new Date().toDateString(); } catch { return true; }
  });
  if (!list.length) return;
  // 첫 화면(메인 사진·제목)을 가리지 않도록, 첫 화면을 지나 내려가면 팝업을 띄움
  const hero = document.getElementById('hero');
  if (hero && !renderPopups.ready) {
    const show = () => { if (scrollY > hero.offsetHeight * 0.55) { removeEventListener('scroll', show); renderPopups.ready = true; renderPopups(site); } };
    addEventListener('scroll', show, { passive: true });
    return;
  }
  const wrap = document.createElement('div');
  wrap.className = 'popups';
  wrap.innerHTML = list.map((p, i) => {
    const pos = mobile ? `left:12px;right:12px;bottom:${70 + i * 16}px;` : `left:${Number(p.positionX) || 80 + i * 30}px;top:${Number(p.positionY) || 120 + i * 30}px;width:${Number(p.width) || 400}px;`;
    const img = p.image ? (p.link ? `<a href="${esc(btnHref(p.link))}"><img src="${esc(asset(p.image))}" alt="${esc(p.title)}"></a>` : `<img src="${esc(asset(p.image))}" alt="${esc(p.title)}">`) : '';
    const txt = p.content || (!p.image && p.title) ? `<div class="ptxt">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}${p.content ? `<p>${esc(p.content)}</p>` : ''}${p.link && p.linkText ? `<a class="btn btn-accent btn-sm" href="${esc(btnHref(p.link))}">${esc(p.linkText)}</a>` : ''}</div>` : '';
    return `<div class="popup" data-id="${p.id}" style="${pos}z-index:${100 - i}"><div class="pc">${img}${txt}</div>
      <div class="pf"><button data-act="today">오늘 하루 보지 않기</button><button data-act="close">닫기 ✕</button></div></div>`;
  }).join('');
  document.body.appendChild(wrap);
  // 화면 아래로 넘치면 화면 안으로 올림
  if (!mobile) $$('.popup', wrap).forEach((el) => { const r = el.getBoundingClientRect(); if (r.bottom > innerHeight - 16) el.style.top = Math.max(16, innerHeight - r.height - 16) + 'px'; });
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const pop = b.closest('.popup');
    if (b.dataset.act === 'today') try { localStorage.setItem('pop_hide_' + pop.dataset.id, new Date().toDateString()); } catch {}
    pop.remove();
    if (e.target.closest('a')) pop.remove();
  });
}

/* ---------- 공유하기 (카카오톡 나에게 보내기 기본 / 다른 사람에게·SNS 옵션) ---------- */
function loadKakao(key) {
  if (window.Kakao?.isInitialized?.()) return Promise.resolve(window.Kakao);
  return new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js'; sc.crossOrigin = 'anonymous';
    sc.onload = () => { try { if (!Kakao.isInitialized()) Kakao.init(key); res(Kakao); } catch (e) { rej(e); } };
    sc.onerror = rej; document.head.appendChild(sc);
  });
}
function shareData(extra = {}) {
  const s = window.SITE.settings;
  const url = new URL('index.html#products', location.href).href;
  const prices = window.SITE.products.map((p) => `${p.name} ${Math.round(p.price / 10000)}만원`).join(' · ');
  const pick = s.kakaoShareImage || s.ogImage;
  const img = pick ? new URL(asset(pick), location.href).href : '';
  const tel = String(s.phoneConsult || '').replace(/[^\d]/g, '');
  return {
    url, title: s.kakaoShareTitle || `${s.siteName} 정찰제 장례비용 안내`,
    text: s.kakaoShareDesc || `가입비·선납금 없는 후불 정산\n${prices}`,
    image: img, button: s.kakaoShareBtn || '장례비용 보기',
    call: s.kakaoCallBtn !== false && tel ? { label: `전화 상담 ${s.phoneConsult}`, url: new URL(`call.html?n=${tel}`, location.href).href } : null,
    ...extra,
  };
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } }
function shareIcons(label = '') {
  return `<div class="share-icons">${label ? `<span>${esc(label)}</span>` : ''}<button class="si-btn" data-share-open title="공유하기" aria-label="공유하기">${icon('share')}</button></div>`;
}
/** 카카오톡 공유 창 (JavaScript 키 필요). 대화방 고르는 화면 맨 위에 '나와의 채팅'이 있어 바로 보낼 수 있음 */
async function kakaoShare(d) {
  const s = window.SITE.settings; if (!s.kakaoJsKey) return false;
  try {
    const K = await loadKakao(s.kakaoJsKey);
    const link = { mobileWebUrl: d.url, webUrl: d.url };
    const buttons = [{ title: d.button || '장례비용 보기', link }];
    if (d.call) buttons.push({ title: d.call.label.slice(0, 14), link: { mobileWebUrl: d.call.url, webUrl: d.call.url } });
    let imageUrl = d.image;
    // 관리자에서 올린 이미지가 주소가 아닌 경우(데모 등): 카카오 서버에 올려 주소를 받음
    if (imageUrl && !/^https?:/.test(imageUrl)) { try { const blob = await (await fetch(imageUrl)).blob(); const r = await K.Share.uploadImage({ file: [new File([blob], 'share.jpg', { type: blob.type || 'image/jpeg' })] }); imageUrl = r.infos.original.url; } catch { imageUrl = ''; } }
    if (imageUrl) K.Share.sendDefault({ objectType: 'feed', content: { title: d.title, description: d.text, imageUrl, imageWidth: 800, imageHeight: 400, link }, buttons });
    else K.Share.sendDefault({ objectType: 'text', text: `${d.title}\n${d.text}`, link, buttons });
    return true;
  } catch (e) { console.warn('[카카오 공유]', e); return false; }
}
async function shareToMe(extra) {
  const s = window.SITE.settings; const d = shareData(extra);
  if (s.kakaoMemo) { location.href = `${window.BASE || ''}/api/kakao/memo?url=${encodeURIComponent(d.url)}&title=${encodeURIComponent(d.title)}&desc=${encodeURIComponent(d.text)}`; return; }
  if (await kakaoShare(d)) return;
  if (navigator.share && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) { try { await navigator.share({ title: d.title, text: d.text, url: d.url }); } catch {} return; }
  await copyText(`${d.title}\n${d.text}\n${d.url}`);
  toast("안내 링크를 복사했습니다.\n카카오톡 '나와의 채팅'에 붙여넣어 보관하세요.", 4500);
}
function openShare(extra) {
  const s = window.SITE.settings; const d = shareData(extra);
  const enc = encodeURIComponent;
  const m = document.createElement('div'); m.className = 'modal on share-modal';
  m.innerHTML = `<div class="box" style="width:min(440px,100%)"><div class="mh"><div><span class="sub">공유하기</span><h3 style="font-size:22px">${esc(d.title)}</h3></div><button class="x" data-close>${icon('close')}</button></div>
    <div class="mb">
      <p class="share-pv">${esc(d.text)}<br><span>${esc(d.url)}</span></p>
      <button class="btn kakao-btn" data-act="me"><span class="kk">TALK</span> 카카오톡 나에게 보내기</button>
      <details class="share-more"><summary>다른 사람에게 보내기</summary>
        <div class="share-grid">
          <button data-act="friend"><span class="si kk2">TALK</span>카카오톡 친구</button>
          <a href="sms:?&body=${enc(d.title + '\n' + d.url)}"><span class="si">${icon('chat')}</span>문자</a>
          ${navigator.share ? `<button data-act="native"><span class="si">${icon('arrow')}</span>더보기</button>` : ''}
        </div></details>
      <p class="share-h">SNS 공유</p>
      <div class="share-grid">
        <a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${enc(d.url)}"><span class="si" style="background:#1877f2;color:#fff">f</span>페이스북</a>
        <a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${enc(d.title)}&url=${enc(d.url)}"><span class="si" style="background:#111;color:#fff">X</span>X</a>
        <a target="_blank" rel="noopener" href="https://band.us/plugin/share?body=${enc(d.title + '\n' + d.url)}&route=${enc(location.host)}"><span class="si" style="background:#00c73c;color:#fff">B</span>밴드</a>
        <a target="_blank" rel="noopener" href="https://share.naver.com/web/shareView?url=${enc(d.url)}&title=${enc(d.title)}"><span class="si" style="background:#03c75a;color:#fff">N</span>네이버</a>
        <button data-act="copy"><span class="si">🔗</span>링크 복사</button>
      </div>
    </div></div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  const fallbackMe = async () => {
    if (await kakaoShare(d)) return;
    if (navigator.share && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) { try { await navigator.share({ title: d.title, text: d.text, url: d.url }); return; } catch { return; } }
    await copyText(`${d.title}\n${d.text}\n${d.url}`);
    toast("안내 링크를 복사했습니다.\n카카오톡 '나와의 채팅'에 붙여넣어 보관하세요.", 4500);
  };
  m.addEventListener('click', async (e) => {
    if (e.target === m || e.target.closest('[data-close]')) return close();
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'me') {
      if (s.kakaoMemo) { location.href = `${window.BASE || ''}/api/kakao/memo?url=${enc(d.url)}&title=${enc(d.title)}&desc=${enc(d.text)}`; return; }
      return fallbackMe();
    }
    if (a === 'friend') {
      if (await kakaoShare(d)) return;
      if (navigator.share) { try { await navigator.share({ title: d.title, text: d.text, url: d.url }); } catch {} return; }
      await copyText(`${d.title}\n${d.url}`); toast('링크를 복사했습니다. 카카오톡 대화방에 붙여넣어 보내세요.', 4000);
    }
    if (a === 'native') { try { await navigator.share({ title: d.title, text: d.text, url: d.url }); } catch {} }
    if (a === 'copy') { await copyText(d.url); toast('링크를 복사했습니다.'); }
  });
}
/* 카카오 나에게 보내기 결과 안내 */
(() => { const k = new URLSearchParams(location.search).get('kakao'); if (!k) return; setTimeout(() => toast({ sent: '카카오톡 나와의 채팅으로 보냈습니다.', fail: '카카오톡 전송에 실패했습니다. 잠시 후 다시 시도해 주세요.', cancel: '카카오톡 보내기를 취소했습니다.' }[k] || ''), 600); history.replaceState(null, '', location.pathname + location.hash); })();

/* 글 속 전화번호를 전화 연결 링크로 (이미 링크인 곳은 제외) */
function linkifyPhones(root = document.body) {
  // 구형 Safari(iOS 16.3 이하) 호환: lookbehind 정규식 사용 안 함
  const re = /(^|[^\d-])(1[5-9]\d{2}-\d{4}|0\d{1,2}-\d{3,4}-\d{4})(?![\d-])/g;
  const skip = 'a,button,script,style,textarea,input,select,option,[data-notel]';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const nodes = [];
  while (walker.nextNode()) { const n = walker.currentNode; re.lastIndex = 0; if (re.test(n.nodeValue) && !(n.parentElement && n.parentElement.closest(skip))) nodes.push(n); }
  nodes.forEach((n) => {
    const span = document.createElement('span');
    span.innerHTML = esc(n.nodeValue).replace(re, (m, pre, num) => `${pre}<a class="tel-link" href="tel:${num.replace(/-/g, '')}">${num}</a>`);
    n.replaceWith(...span.childNodes);
  });
}
function revealOnScroll() {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: 0.12 });
  $$('.reveal').forEach((el) => io.observe(el));
}

/* ===== 장례 준비 체크리스트: 전화번호 + 상담 동의 → 바로 다운로드 ===== */
function fileDownload(url, name) {
  // 카카오톡·네이버 등 앱 안 브라우저는 download 속성을 무시하므로 파일을 바로 열어 저장하게 함
  if (/KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent)) { location.href = url; return; }
  const a = document.createElement('a');
  a.href = url; a.download = name || ''; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
}
/* ===== 상담하기 팝업 (모든 페이지 공통) ===== */
function openConsult(opt = {}) {
  const site = window.SITE || {}, s = site.settings || {}, cc = ((site.content || {}).home || {}).contact || {};
  document.querySelector('.consult-modal')?.remove();
  const types = ['사전상담', '긴급접수', '장지상담', '법인제휴', '기타'];
  const m = document.createElement('div'); m.className = 'modal on consult-modal';
  m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', '상담 신청');
  m.innerHTML = `<div class="box" style="width:min(480px,100%)"><div class="mh"><div><span class="sub">무료 상담</span><h3 style="font-size:22px">상담 신청</h3></div><button class="x" data-close aria-label="닫기">${icon('close')}</button></div>
    <div class="mb"><form class="cs-form" novalidate>
      <p class="ck-desc">남겨주시면 전문 장례지도사가 바로 연락드립니다.${s.phoneEmergency ? ` 급하신 경우 <a class="tel-link" href="${tel(s.phoneEmergency)}"><b>${esc(s.phoneEmergency)}</b></a>(24시간)으로 전화 주세요.` : ''}</p>
      <div class="cs-row"><label class="f"><span>성함 <i>*</i></span><input name="name" maxlength="30" autocomplete="name" placeholder="홍길동" required></label>
      <label class="f"><span>연락처 <i>*</i></span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" required></label></div>
      <div class="cs-row"><label class="f"><span>상담 유형</span><select name="type">${types.map((t) => `<option ${t === opt.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="f"><span>관심 상품</span><select name="product"><option value="">선택 안 함</option>${(site.products || []).map((p) => `<option ${p.name === opt.product ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
      <label class="f"><span>문의 내용 <small>(선택)</small></span><textarea name="message" rows="3" maxlength="1000" placeholder="상황을 간단히 남겨주시면 더 정확히 안내해 드립니다."></textarea></label>
      <details class="cs-terms"><summary>개인정보 수집·이용 안내 보기</summary><div>${esc(cc.privacy || '수집 항목: 성함, 연락처, 상담 내용 / 이용 목적: 장례 상담 안내 / 보유 기간: 상담 완료 후 3개월')}</div></details>
      <label class="agree"><input type="checkbox" name="agree"> 개인정보 수집·이용에 동의합니다. (필수)</label>
      <button class="btn btn-accent ck-submit" type="submit">상담 신청하기</button>
    </form></div></div>`;
  document.body.appendChild(m);
  const prevFocus = document.activeElement;
  const close = () => { m.remove(); try { prevFocus && prevFocus.focus({ preventScroll: true }); } catch {} };
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const form = m.querySelector('form'), ph = form.phone;
  ph.addEventListener('input', () => { const d = ph.value.replace(/\D/g, '').slice(0, 11); ph.value = d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`; });
  setTimeout(() => form.name.focus({ preventScroll: true }), 50);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.name.value.trim()) { toast('성함을 입력해 주세요.'); form.name.focus(); return; }
    if (ph.value.replace(/\D/g, '').length < 9) { toast('연락처를 정확히 입력해 주세요.'); ph.focus(); return; }
    if (!form.agree.checked) { toast('개인정보 수집·이용에 동의해 주세요.'); return; }
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = '접수 중…';
    const data = Object.fromEntries(new FormData(form)); data.agree = true;
    data.source = opt.source || `상담하기 팝업 · ${(document.title || '').split('|')[0].trim() || location.pathname}`;
    try {
      await api('/api/inquiries', { method: 'POST', body: data });
      m.querySelector('.mb').innerHTML = `<div class="cs-done"><div class="ic">${icon('check')}</div><h4>상담 신청이 접수되었습니다</h4><p>${esc(cc.done || '담당 장례지도사가 곧 연락드리겠습니다.')}</p><button class="btn btn-accent ck-submit" data-close>확인</button></div>`;
    } catch (err) { toast(err.message || '잠시 후 다시 시도해 주세요.'); btn.disabled = false; btn.textContent = '상담 신청하기'; }
  });
}
// "상담 신청" 으로 가는 링크·버튼은 모두 팝업으로 (상품·유형 미리 선택)
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-consult], a[href$="#contact"]');
  if (!t) return;
  e.preventDefault();
  const typ = t.dataset.type || '';
  openConsult({ product: t.dataset.pick || t.dataset.product || '', type: /법인|기업/.test(typ) ? '법인제휴' : /장지/.test(typ) ? '장지상담' : t.dataset.consult || '' });
});
addEventListener('load', () => { if (location.hash === '#contact') setTimeout(() => openConsult(), 300); });
/** 아래쪽에 상담 버튼이 없는 화면에는 본문 끝·푸터 위에 '상담하기' 띠를 붙임 */
function addConsultBand() {
  if (document.querySelector('.page-cta, #contact, .consult-band') || !document.getElementById('footer')) return;
  const s = (window.SITE && window.SITE.settings) || {};
  const b = document.createElement('section'); b.className = 'consult-band';
  b.innerHTML = `<div class="wrap"><div class="cb-txt"><strong>장례 준비, 혼자 고민하지 마세요</strong><span>전문 장례지도사가 1:1로 정직하게 안내해 드립니다.</span></div>
    <div class="cb-act"><button type="button" class="btn btn-accent" data-consult>상담하기</button></div></div>`;
  document.getElementById('footer').before(b);
}

function openChecklist() {
  const s = (window.SITE && window.SITE.settings) || {};
  if (!s.checklistUrl) return;
  const url = asset(s.checklistUrl), name = s.checklistName || '장례준비_체크리스트.pdf';
  let done = false; try { done = localStorage.getItem('ck_done') === '1'; } catch {}
  const m = document.createElement('div'); m.className = 'modal on ck-modal';
  const doneHtml = `<div class="ck-done"><span class="ck-ok">✓</span><h4>다운로드를 시작했습니다</h4><p>파일이 보이지 않으면 아래 버튼을 눌러 주세요.<br>상담사가 남겨주신 번호로 연락드립니다.</p>
      <a class="btn btn-accent ck-submit" href="${esc(url)}" download="${esc(name)}">⬇ 체크리스트 다시 받기 (PDF)</a></div>`;
  m.innerHTML = `<div class="box" style="width:min(440px,100%)"><div class="mh"><div><span class="sub">무료 · PDF</span><h3 style="font-size:22px">장례 준비 체크리스트</h3></div><button class="x" data-close aria-label="닫기">${icon('close')}</button></div>
    <div class="mb">${done ? doneHtml : `<form class="ck-form" novalidate>
      <p class="ck-desc">임종 직후 할 일, 3일 장례 순서, 사망신고·상속 기한까지 한 장에 정리했습니다. 휴대폰 번호를 남겨주시면 바로 내려받으실 수 있습니다.</p>
      <label class="f"><span>휴대폰 번호 <i>*</i></span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" required></label>
      <div class="ck-terms"><b>개인정보 수집·이용 및 상담 안내 동의</b><br>수집 항목: 휴대폰 번호<br>이용 목적: 체크리스트 제공, 장례 상담 안내 연락<br>보유 기간: 수집일로부터 3개월 후 파기<br>동의하지 않으실 수 있으며, 이 경우 체크리스트를 받으실 수 없습니다.</div>
      <label class="agree"><input type="checkbox" name="agree"> 위 내용에 동의하고 상담 안내를 받겠습니다. (필수)</label>
      <button class="btn btn-accent ck-submit" type="submit">동의하고 바로 다운로드</button>
    </form>`}</div></div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  const form = m.querySelector('.ck-form');
  if (!form) return;
  const ph = form.phone;
  ph.addEventListener('input', () => {
    const d = ph.value.replace(/\D/g, '').slice(0, 11);
    ph.value = d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
  });
  setTimeout(() => ph.focus({ preventScroll: true }), 50);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const digits = ph.value.replace(/\D/g, '');
    if (!/^01[016789]\d{7,8}$/.test(digits)) { toast('휴대폰 번호를 정확히 입력해 주세요.'); ph.focus(); return; }
    if (!form.agree.checked) { toast('개인정보 수집·이용 및 상담 안내에 동의해 주세요.'); return; }
    const btn = form.querySelector('button'); btn.disabled = true; btn.textContent = '준비 중…';
    try {
      await api('/api/inquiries', { method: 'POST', body: { type: '체크리스트', phone: ph.value, agree: true, source: '체크리스트 다운로드', message: '장례 준비 체크리스트(PDF) 다운로드 · 상담 안내 동의' } });
      try { localStorage.setItem('ck_done', '1'); } catch {}
      fileDownload(url, name);
      m.querySelector('.mb').innerHTML = doneHtml;
    } catch (err) { toast(err.message || '잠시 후 다시 시도해 주세요.'); btn.disabled = false; btn.textContent = '동의하고 바로 다운로드'; }
  });
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-checklist], a[href$="#checklist"]');
  if (!t) return;
  e.preventDefault();
  openChecklist();
});
addEventListener('load', () => { if (location.hash === '#checklist') setTimeout(openChecklist, 300); });
