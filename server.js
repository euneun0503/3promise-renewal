/**
 * 3일의약속 후불제상조 - 홈페이지 + 관리자(CMS/CRM) 서버
 * 실행: npm install && npm start  →  http://localhost:3000 , 관리자: /admin
 */
// 서버 설정 파일(server.env, KEY=값 한 줄씩)을 먼저 읽음 — PM2 설정과 상관없이 VPN 제한·서버 열쇠가 항상 적용되게
(() => { try { require('fs').readFileSync(require('path').join(__dirname, 'server.env'), 'utf8').split(/\r?\n/).forEach((l) => { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, ''); }); } catch {} })();
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { CONTENT_SCHEMA, buildSeed, REVIEW_BOARD, REVIEW_POSTS, REVIEW_HIGHLIGHTS, REAL_PRODUCTS, PRODUCT_FEATURES, ABOUT_PAGE, MEMBERSHIP_PAGE, MEMBERSHIP_CONFIG, HEALTHPLUS_MENUS } = require('./seed');
const { makeRenderer } = require('./geo-render');
const GEOCore = require('./admin/geo-core');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* ---------------- 비밀번호 ---------------- */
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(pw, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex'));
}

/* ---------------- JSON DB ---------------- */
let db;
if (fs.existsSync(DB_FILE)) {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
} else {
  db = buildSeed(hashPassword, process.env.ADMIN_INIT_PASSWORD || 'admin1234');
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  console.log('[init] 초기 데이터 생성 완료 (관리자 아이디: admin)');
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  }, 50);
}
const uid = (p = '') => p + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
const now = () => new Date().toISOString();
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // KST

/* 관리자에서 다루는 컬렉션 (화이트리스트) */
const COLLECTIONS = {
  banners: { label: '배너' },
  popups: { label: '팝업' },
  products: { label: '상품' },
  extras: { label: '추가품목' },
  reviews: { label: '메인 후기 카드' },
  faqs: { label: 'FAQ' },
  notices: { label: '언론홍보/공지' },
  inquiries: { label: '상담신청' },
  customers: { label: '고객' },
  partners: { label: '제휴 법인' },
  funerals: { label: '장례진행' },
  staff: { label: '의전팀' },
  menus: { label: '메뉴' },
  boards: { label: '게시판' },
  posts: { label: '게시글' },
  pages: { label: '페이지' },
  members: { label: '헬스플러스 회원' },
  admins: { label: '관리자계정', super: true },
};
for (const k of Object.keys(COLLECTIONS)) if (!Array.isArray(db[k])) db[k] = [];
// 헬스플러스 하위 메뉴에 '가입 확인하기' (한 번만 추가 · 지우면 다시 생기지 않음)
if (!db.settings.menuJoinCheckV1 && Array.isArray(db.menus)) {
  const hp = db.menus.find((m) => !m.parentId && /헬스플러스/.test(m.label || ''));
  if (hp && !db.menus.some((m) => String(m.target || '').includes('check=1'))) db.menus.push({ id: 'm7c', parentId: hp.id, label: '가입 확인하기', type: 'link', target: 'join.html?check=1', visible: true, order: Math.max(0, ...db.menus.filter((m) => m.parentId === hp.id).map((m) => Number(m.order) || 0)) + 1 });
  db.settings.menuJoinCheckV1 = true;
}
// 카카오톡 상담: 비어 있으면 3일의약속 카카오톡 채널 채팅으로
if (db.settings && !db.settings.kakaoUrl) db.settings.kakaoUrl = 'https://pf.kakao.com/_nhxjwT/chat';
if (db.settings && db.settings.retentionDays == null) db.settings.retentionDays = 90;
if (!db.brochure) db.brochure = buildSeed(hashPassword).brochure;
const ACCESS = require('./admin/access-rules.js');
if (!Array.isArray(db.activity)) db.activity = [];
// 권한 항목이 없던 기존 일반 관리자는 이전처럼 모든 메뉴를 쓰도록 맞춤 (마스터가 나중에 조정)
db.admins.forEach((a) => { if (a.role !== 'super' && !Array.isArray(a.perms)) a.perms = [...ACCESS.ALL_PERMS]; });
// 새 메뉴 "글씨체·글자 크기": 기본정보 권한이 있던 관리자에게 함께 줌
db.admins.forEach((a) => { if (Array.isArray(a.perms) && a.perms.includes('settings') && !a.perms.includes('typography')) a.perms.push('typography'); });
if (!Array.isArray(db.mainSections)) db.mainSections = buildSeed(hashPassword).mainSections;
// 첫 화면 제목을 가리던 기본 팝업 위치 조정 (관리자가 바꾸지 않은 경우만)
{ const pp = db.popups.find((x) => x.id === 'pop_1' && Number(x.positionX) === 80 && Number(x.positionY) === 120); if (pp) { pp.positionX = 40; pp.positionY = 420; save(); } }
// 헬스플러스 페이지 정리 (한 번만, 관리자가 바꾸지 않은 값만): 겹치는 머리·영문 소제목·혜택과 맞지 않는 할인 그림 빼기
// 문구 통일 (한 번만): "지역별 협력 의전팀" → "전담 의전팀 출동" — 페이지·FAQ·첫 화면 문구 전체
if (!db.dedicatedTeamWording) {
  const fix = (v) => String(v)
    .replace(/지방 사업장·지사 임직원도 지역별 협력 의전팀이 연락 후 2시간 안에 도착합니다/g, '지방 사업장·지사 임직원에게도 연락 후 2시간 안에 전담 의전팀이 출동합니다')
    .replace(/지역별 협력 의전팀이 연락 후 2시간 이내 출동합니다/g, '연락 후 2시간 이내 전담 의전팀이 출동합니다')
    .replace(/지역별 협력 의전팀이/g, '전담 의전팀이').replace(/지역별 협력 의전팀/g, '전담 의전팀 출동');
  const walk = (o) => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string' && v.includes('협력 의전팀')) o[k] = fix(v); else if (v && typeof v === 'object') walk(v); } };
  ['pages', 'faqs', 'content', 'brochure', 'mainSections', 'settings', 'posts', 'menus', 'banners', 'popups'].forEach((k) => walk(db[k]));
  db.dedicatedTeamWording = new Date().toISOString();
  save();
}
// 3대 약속: 사진 카드형용 큰 제목 기본값 (한 번만, 비어 있을 때만)
if (!db.promiseHeadline) {
  const H = { '후불 정산': '가입비나\n선결제 없이 후결제', '투명한 정찰제': '사용 항목만 정산,\n추가금 없음', '투명한 가격': '사용 항목만 정산,\n추가금 없음', '언론사의 상조': '조선미디어그룹의\n검증된 시스템' };
  ((db.content && db.content.promise && db.content.promise.items) || []).forEach((it) => { if (!it.headline && H[it.title]) it.headline = H[it.title]; if (it.title === '투명한 정찰제') it.title = '투명한 가격'; });
  db.promiseHeadline = new Date().toISOString();
  save();
}
// 3대 약속 사진 기본값 (한 번만, 사진이 비어 있을 때만)
if (!db.promiseImages) {
  const IMG = { '후불 정산': '/img/site/promise_1.jpg', '투명한 가격': '/img/site/promise_2.jpg', '투명한 정찰제': '/img/site/promise_2.jpg', '언론사의 상조': '/img/site/promise_3.jpg' };
  ((db.content && db.content.promise && db.content.promise.items) || []).forEach((it) => { if (!it.image && IMG[it.title]) it.image = IMG[it.title]; });
  db.promiseImages = new Date().toISOString();
  save();
}
if (!db.membershipTrim) {
  const mp = db.pages.find((x) => x.slug === 'membership' && x.template === 'membership');
  if (mp) {
    if (mp.hideHero == null) mp.hideHero = true;
    if (mp.pillarEyebrow === 'PREMIUM MEMBERSHIP HEALTHCHOSUN PLUS') mp.pillarEyebrow = '';
    if (mp.benefitEyebrow === 'PREMIUM MEMBERSHIP BENEFIT') mp.benefitEyebrow = '';
    if (mp.guideEyebrow === 'PREMIUM MEMBERSHIP GUIDE') mp.guideEyebrow = '';
    if (mp.benefitImage === '/img/membership/benefit_banner.png') mp.benefitImage = '';
    if (mp.ctaButton === '회원가입 바로가기→') mp.ctaButton = '회원가입 바로가기';
    ['showPillars', 'showBenefits', 'showGuides', 'showCta'].forEach((k) => { if (mp[k] == null) mp[k] = true; });
  }
  db.membershipTrim = new Date().toISOString();
  save();
}
// 기존 3promise.com 내용 이전 (한 번만): 회사소개 · 헬스플러스 페이지, 장례 상품 4종, 메뉴
if (!db.migrated3promise) {
  if (!db.pages.some((p) => p.slug === 'about')) db.pages.unshift(ABOUT_PAGE());
  if (!db.pages.some((p) => p.slug === 'membership')) db.pages.unshift(MEMBERSHIP_PAGE());
  const OLD = ['prd_family', 'prd_300', 'prd_400', 'prd_500', 'prd_vip'];
  if (!db.products.some((p) => p.id === 'prd_380')) {
    db.products.forEach((p) => { if (OLD.includes(p.id)) p.visible = false; });
    db.products.push(...REAL_PRODUCTS());
  }
  db.content.products = { ...PRODUCT_FEATURES(), ...(db.content.products || {}) };
  const m1a = db.menus.find((m) => m.id === 'm1a' && m.type === 'section' && m.target === 'intro');
  if (m1a) Object.assign(m1a, { type: 'page', target: 'about' });
  if (!db.menus.some((m) => m.id === 'm7')) db.menus.push(...HEALTHPLUS_MENUS());
  db.migrated3promise = new Date().toISOString();
  save();
}
// 샘플 데이터의 옛 상품명(약속 400) → 실제 상품(존엄한 380)으로 (샘플 기록만)
if (!db.sampleProductFix) {
  (db.inquiries || []).forEach((x) => { if (/SAMPLE/.test(x.no || '') && x.product === '약속 400') x.product = '존엄한 380'; });
  (db.customers || []).forEach((x) => { if (x.id === 'cus_s1' && x.interest === '약속 400') x.interest = '존엄한 380'; });
  (db.funerals || []).forEach((x) => { if (/SAMPLE/.test(x.no || '') && x.productName === '약속 400') Object.assign(x, { productId: 'prd_380', productName: '존엄한 380', basePrice: x.basePrice === 3900000 ? 3800000 : x.basePrice }); });
  db.sampleProductFix = new Date().toISOString();
  save();
}
// 소개서: 홈페이지는 PDF로만, PPT는 관리자에서만 (한 번만)
if (!db.brochurePdf) {
  const NAME = '임직원 기업 복지 서비스_3일의약속_1668-0331';
  const br = db.brochure || {};
  if (!br.fileUrl || br.fileUrl === '/files/3promise_corporate_brochure.pptx') {
    Object.assign(br, { fileUrl: '/files/3promise_corporate_brochure.pdf', fileName: NAME + '.pdf', pptUrl: br.pptUrl || '/files/3promise_corporate_brochure.pptx', pptName: NAME + '.pptx' });
  } else if (/\.pptx?$/i.test(br.fileUrl)) {
    // 관리자가 직접 만든 PPT 가 걸려 있던 경우: PPT 는 관리자용으로 옮기고 홈페이지는 기본 PDF 로
    Object.assign(br, { pptUrl: br.fileUrl, pptName: NAME + '.pptx', fileUrl: '/files/3promise_corporate_brochure.pdf', fileName: NAME + '.pdf' });
  } else br.fileName = NAME + '.pdf';
  db.brochure = br;
  (db.pages || []).forEach((p) => {
    if (p.slug === br.pageSlug || /\.pptx?$/i.test(p.downloadUrl || '')) { if (p.downloadUrl) { p.downloadUrl = br.fileUrl; p.downloadName = br.fileName; } }
    if (typeof p.content === 'string' && p.content.includes('data-brochure')) p.content = p.content.replace(/(<a[^>]*data-brochure[^>]*?)href="[^"]*"([^>]*?)download="[^"]*"/g, `$1href="${br.fileUrl.replace(/^\//, '')}"$2download="${br.fileName}"`);
  });
  db.brochurePdf = new Date().toISOString();
  save();
}
// 사전상담 이벤트: 공지사항 등록 + 팝업 (한 번만, 이후는 관리자에서)
if (!db.eventPreconsult) {
  const { EVENT_POST, EVENT_POPUP } = require('./seed-events');
  if (db.boards.some((b) => b.id === 'brd_notice') && !db.posts.some((p) => p.id === EVENT_POST().id)) db.posts.unshift(EVENT_POST());
  if (!db.popups.some((p) => p.id === EVENT_POPUP().id)) {
    db.popups.forEach((p) => { if (p.id === 'pop_1' && p.title === '홈페이지 리뉴얼 안내') p.active = false; }); // 같은 자리에 겹치지 않게 리뉴얼 안내 팝업은 끔
    db.popups.unshift(EVENT_POPUP());
  }
  db.eventPreconsult = new Date().toISOString();
  save();
}
// 사전상담 이벤트 팝업: 글자를 키운 새 이미지로 교체 (관리자가 다른 이미지로 바꿨으면 그대로 둠)
{ const pp = db.popups.find((x) => x.id === 'pop_evt_preconsult' && x.image === '/img/notice/popup_preconsult.jpg'); if (pp) { pp.image = '/img/notice/popup_preconsult_v2.jpg'; save(); } }
// 홍보관 게시판 추가 · 언론홍보는 관리자에만 남기고 비활성화 (한 번만)
if (!db.promoBoard) {
  const { PROMO_BOARD, PROMO_MENU } = require('./seed-events');
  if (!db.boards.some((b) => b.id === 'brd_promo' || b.slug === 'promo')) db.boards.push(PROMO_BOARD());
  const press = db.boards.find((b) => b.id === 'brd_press' || b.slug === 'press'); if (press) press.visible = false;
  db.menus.forEach((m) => { if (m.type === 'board' && m.target === 'press') m.visible = false; });
  const parent = db.menus.find((m) => m.id === 'm1') || db.menus.find((m) => !m.parentId && m.label === '3일의약속');
  if (parent && !db.menus.some((m) => m.type === 'board' && m.target === 'promo')) db.menus.push({ ...PROMO_MENU(), parentId: parent.id });
  db.promoBoard = new Date().toISOString();
  save();
}
// 기존 홈페이지 이용후기 411건 이전 (한 번만): 이용후기 게시판·게시글 추가, 샘플 후기 카드 교체, 메뉴 연결
if (!db.boards.some((b) => b.id === 'brd_review' || b.slug === 'review')) {
  db.boards.push(REVIEW_BOARD());
  const have = new Set(db.posts.map((p) => p.id));
  db.posts.push(...REVIEW_POSTS().filter((p) => !have.has(p.id)));
  if (!db.reviews.length || db.reviews.every((r) => /^\[샘플\]/.test(r.title || ''))) db.reviews = REVIEW_HIGHLIGHTS();
  const m5 = db.menus.find((m) => m.id === 'm5' && m.type === 'section' && m.target === 'reviews');
  if (m5) Object.assign(m5, { type: 'board', target: 'review' });
  save();
}

const { applyViewFloor, pickViews } = require('./seed-events');
// 게시판별 시작 조회수 (공지 169~, 이용후기 682~, 나머지 230~300) — 한 번만
if (!db.viewFloor2) { applyViewFloor(db); db.viewFloor2 = new Date().toISOString(); save(); }

/* ---------------- 세션 ---------------- */
const sessions = new Map(); // token -> {sid, adminId, exp, ip, ua, loginAt, lastSeen}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((c) => {
    const i = c.indexOf('=');
    if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim());
  });
  return out;
}
/* 활동 기록: 최근 5,000건 보관 */
const accessLog = require('./access-log')({ DATA_DIR });
function logActivity(req, admin, info) {
  if (!info) return;
  db.activity.unshift({
    id: crypto.randomBytes(6).toString('hex'), at: new Date().toISOString(),
    adminId: admin ? admin.id : '', username: admin ? admin.username : String(info.username || ''), name: admin ? admin.name || admin.username : '',
    ip: (req.ip || '').replace(/^::ffff:/, ''), action: info.action, menu: info.menu || '', target: String(info.target || '').slice(0, 120),
  });
  accessLog.append(db.activity[0]); // 화면용 5,000건과 별개로 파일에 2년 보관
  if (db.activity.length > 5000) db.activity.length = 5000;
  save();
}
const readSeen = new Map(); // 같은 사람의 같은 조회는 10분에 한 번만 기록
const idleMs = () => Number(process.env.ADMIN_IDLE_MS) || 60 * 60e3, SESSION_MAX_MS = 12 * 3600e3; // 무활동 1시간 자동 로그아웃 · 최대 12시간
function auth(req, res, next) {
  const t = parseCookies(req).sid;
  const s = t && sessions.get(t);
  if (!s || s.exp < Date.now()) return res.status(401).json({ error: '로그인이 필요합니다.' });
  // 1시간 동안 아무 활동이 없으면 자동 로그아웃 (화면이 알아서 보내는 확인 요청은 활동으로 치지 않음)
  if ((s.lastAct || 0) + idleMs() < Date.now()) { sessions.delete(t); try { vault.endSession(s.sid); } catch {} return res.status(401).json({ error: '1시간 동안 활동이 없어 자동 로그아웃되었습니다. 다시 로그인하세요.', idle: true }); }
  if (req.headers['x-bg'] !== '1') s.lastAct = Date.now();
  const admin = db.admins.find((a) => a.id === s.adminId && a.active !== false);
  if (!admin) { sessions.delete(t); return res.status(401).json({ error: '계정을 찾을 수 없습니다.' }); }
  s.lastSeen = new Date().toISOString();
  req.admin = admin; req.sess = s;
  if (!ACCESS.allowed(admin, req.method, req.originalUrl)) {
    const need = ACCESS.required(req.method, req.originalUrl);
    logActivity(req, admin, { action: '권한 없음 시도', menu: Array.isArray(need) ? need.map((k) => ACCESS.MENU_LABEL[k] || k).join('/') : '마스터 전용', target: `${req.method} ${req.originalUrl.split('?')[0]}` });
    return res.status(403).json({ error: '이 메뉴를 쓸 권한이 없습니다. 마스터에게 요청하세요.' });
  }
  // 요청이 끝나면 활동 기록
  const before = (() => { const m = req.originalUrl.split('?')[0].match(/^\/api\/admin\/(\w+)\/([^/]+)/); return m && Array.isArray(db[m[1]]) ? db[m[1]].find((x) => x.id === m[2]) : null; })();
  const beforeLabel = before ? ACCESS.itemLabel(before) : '';
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    let info = ACCESS.describe(req.method, req.originalUrl, req.body, before);
    if (!info) return;
    if (!info.target && beforeLabel) info.target = beforeLabel;
    if (req.method === 'GET') {
      const k = admin.id + info.target; const last = readSeen.get(k) || 0;
      if (Date.now() - last < 10 * 60e3) return;
      readSeen.set(k, Date.now());
    }
    logActivity(req, admin, info);
  });
  next();
}
const publicAdmin = ({ password, totp: t, ...a }) => ({ ...a, totpOn: !!(t && t.on) });

/* ---------------- 앱 ---------------- */
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(require('compression')()); // 글·스크립트를 압축해 보내 화면이 빨리 뜸
// 기본 보안 머리글: 다른 사이트가 우리 화면을 몰래 띄우거나(클릭재킹) 파일 종류를 속이는 것 방지
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' });
  if (process.env.COOKIE_SECURE === '1') res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(express.json({ limit: '15mb' }));
// 관리자 접속 제한(VPN): 관리자 화면·관리자 API 는 허용된 VPN 주소에서만
const gate = require('./admin-gate')({ db, save, logActivity });
app.use('/api/admin', gate.middleware);
app.use('/admin', gate.middleware, (req,res,next)=>{res.set('X-Robots-Tag','noindex, nofollow');next();}, express.static(path.join(__dirname, 'admin')));
const geo = (req) => makeRenderer(db, { baseUrl: process.env.GEO_BASE_URL || db.settings.siteUrl, imageBase: req ? `${req.protocol}://${req.get('host')}` : undefined });
/* ===== 분석 태그 (관리자 > 기본정보 > 분석 태그): 넣은 ID마다 구글 태그를 페이지 소스 <head>에 넣음 ===== */
const TAG_RE = { gtag: /^(G|GT|AW|DC|UA)-[A-Z0-9-]{4,24}$/, gtm: /^GTM-[A-Z0-9]{4,12}$/ };
const tagIds = () => String(db.settings.analyticsIds || '').split(/[\s,]+/).map((x) => x.trim().toUpperCase()).filter((x) => TAG_RE.gtag.test(x) || TAG_RE.gtm.test(x)).slice(0, 10);
function tagHead() {
  const S = db.settings, ids = tagIds();
  const vc = (v) => String(v || '').replace(/.*content=["']?([^"'\s>]+).*/i, '$1').replace(/[^A-Za-z0-9_\-]/g, '').slice(0, 100); // 메타 태그 전체를 붙여넣어도 코드만 꺼냄
  let meta = '';
  if (vc(S.gscVerify)) meta += `\n<meta name="google-site-verification" content="${vc(S.gscVerify)}">`;
  if (vc(S.naverVerify)) meta += `\n<meta name="naver-site-verification" content="${vc(S.naverVerify)}">`;
  if (!ids.length) return meta ? meta + '\n' : '';
  const g = ids.filter((x) => TAG_RE.gtag.test(x)), m = ids.filter((x) => TAG_RE.gtm.test(x));
  let h = meta;
  if (g.length) h += `\n<!-- 분석 태그 (관리자에서 설정) -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=${g[0]}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${g.map((x) => `gtag('config','${x}');`).join('')}</script>`;
  m.forEach((x) => { h += `\n<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${x}');</script>`; });
  return h + '\n';
}
const withTags = (html) => { const t = tagHead(); return t ? html.replace(/<\/head>/i, t + '</head>') : html; };

/* ===== 접속자 수 (대시보드): 하루 단위 방문자(같은 사람은 하루 1번) · 페이지 보기 수. 검색로봇은 빼고, 사람 정보는 남기지 않음 ===== */
if (!db.visits || typeof db.visits !== 'object') db.visits = {};
const BOT_RE = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|kakaotalk-scrap|yeti|daum|headless|lighthouse|curl|wget|python|axios|node-fetch/i;
let visitSalt = { day: '', salt: '' }, visitSave = null;
function countVisit(req) {
  try {
    const ua = String(req.headers['user-agent'] || ''); if (!ua || BOT_RE.test(ua)) return;
    const day = today(); if (visitSalt.day !== day) visitSalt = { day, salt: crypto.randomBytes(16).toString('hex') };
    const v = db.visits[day] || (db.visits[day] = { pv: 0, uv: 0, h: [] });
    v.pv++;
    const hsh = crypto.createHash('sha256').update(visitSalt.salt + '|' + (req.ip || '') + '|' + ua).digest('hex').slice(0, 16);
    if (!v.h.includes(hsh)) {
      v.h.push(hsh); v.uv++; if (v.h.length > 50000) v.h.length = 50000;
      // 어디서 들어왔는지 (첫 방문 때만): 네이버·구글·다음·카카오·인스타·유튜브·페이스북·바로 방문·기타
      let host = ''; try { host = new URL(String(req.headers.referer || '')).hostname; } catch { /* 없음 */ }
      const own = String(req.get('host') || '').split(':')[0];
      const src = !host || host === own ? '바로 방문' : /naver/.test(host) ? '네이버' : /google/.test(host) ? '구글' : /daum|kakao\.com\/search/.test(host) ? '다음' : /kakao/.test(host) ? '카카오톡' : /instagram/.test(host) ? '인스타그램' : /youtube|youtu\.be/.test(host) ? '유튜브' : /facebook|fb\./.test(host) ? '페이스북' : /bing/.test(host) ? '빙' : '기타';
      v.ref = v.ref || {}; v.ref[src] = (v.ref[src] || 0) + 1;
    }
    { const pg = String(req.path || '/').replace(/^\/$/, '/index.html') + (req.query.p ? '?p=' + String(req.query.p).slice(0, 40) : req.query.b ? '?b=' + String(req.query.b).slice(0, 40) : req.query.check ? '?check=1' : ''); v.pages = v.pages || {}; if (v.pages[pg] || Object.keys(v.pages).length < 80) v.pages[pg] = (v.pages[pg] || 0) + 1; }
    Object.keys(db.visits).forEach((k) => { if (k !== day && db.visits[k].h) delete db.visits[k].h; }); // 지난날은 숫자만
    const keys = Object.keys(db.visits).sort(); while (keys.length > 400) delete db.visits[keys.shift()];
    if (!visitSave) visitSave = setTimeout(() => { visitSave = null; save(); }, 30000);
  } catch { /* 접속자 세기 실패는 무시 */ }
}
function sendGeo(res, renderer, file, data, req) {
  res.set('Cache-Control','no-cache');
  if (req) countVisit(req);
  return res.type('html').send(withTags(renderer.doc(fs.readFileSync(path.join(__dirname,'public',file),'utf8'),data)));
}
app.get('/join.html', (req, res) => { res.set('Cache-Control', 'no-cache'); countVisit(req); res.type('html').send(withTags(fs.readFileSync(path.join(__dirname, 'public', 'join.html'), 'utf8'))); });
app.get(['/', '/index.html'], (req,res)=>{const g=geo(req);return sendGeo(res,g,'index.html',g.homeData(),req);});
app.get('/page.html', (req,res)=>{const g=geo(req),p=g.pages.find(x=>x.slug===req.query.p);if(!p)return res.status(404).set('X-Robots-Tag','noindex').send('페이지를 찾을 수 없습니다.');return sendGeo(res,g,'page.html',g.pageData(p),req);});
app.get('/board.html', (req,res)=>{const g=geo(req),b=g.boards.find(x=>x.slug===req.query.b);if(!b)return res.status(404).set('X-Robots-Tag','noindex').send('게시판을 찾을 수 없습니다.');if(req.query.id){const p=g.posts.find(x=>x.id===req.query.id&&x.boardId===b.id);if(!p)return res.status(404).set('X-Robots-Tag','noindex').send('게시글을 찾을 수 없습니다.');return sendGeo(res,g,'board.html',g.postData(p,b),req);}const page=Math.max(1,parseInt(req.query.page,10)||1);return sendGeo(res,g,'board.html',g.boardData(b,String(req.query.q||''),page),req);});
app.get('/robots.txt',(req,res)=>res.type('text/plain').send(geo().robots()));
app.get('/sitemap.xml',(req,res)=>res.type('application/xml').send(geo().sitemap()));
// 이미지·글꼴은 브라우저가 잠시 기억(빠르게), 화면(html)은 항상 새로
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', setHeaders: (res, f) => { if (/\.(html?|js|css)$/.test(f) && !/[\\/]vendor[\\/]/.test(f)) res.set('Cache-Control', 'no-cache'); else if (/[\\/](vendor|fonts)[\\/]/.test(f)) res.set('Cache-Control', 'public, max-age=604800'); } }));

/* ===== 공개 API ===== */
/** 헬스플러스 회원번호: P + 연월(YYMM) + 그 달 순번 5자리 (예: P270100001) · 기존 회원 번호는 그대로 */
/** 화면에서 보낸 원문 중 가린 값(김○○, 010-****-1234)은 빼고 문자에 씀 */
const plainOf = (b) => Object.fromEntries(Object.entries(b || {}).filter(([, v]) => typeof v === 'string' && !/○|\*{2,}/.test(v)));
function nextMemberNo() {
  const ym = today().slice(2, 7).replace('-', ''), pre = 'P' + ym;
  const used = new Set((db.members || []).map((m) => m.no));
  let n = (db.members || []).filter((m) => String(m.no || '').startsWith(pre)).reduce((mx, m) => Math.max(mx, Number(String(m.no).slice(pre.length)) || 0), 0) + 1;
  while (used.has(pre + String(n).padStart(5, '0'))) n++;
  return pre + String(n).padStart(5, '0');
}
global.__nextMemberNo = nextMemberNo;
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
const isCkBanner = (b) => /checklist|체크리스트/i.test(`${b.buttonLink || ''} ${b.title || ''} ${b.subtitle || ''}`);
app.get('/api/site', (req, res) => {
  const d = today();
  const inPeriod = (x) => (!x.startDate || x.startDate <= d) && (!x.endDate || x.endDate >= d);
  const sortBy = (a, b) => (a.order ?? 0) - (b.order ?? 0);
  const { kakaoRestKey, kakaoClientSecret, kakaoSkillKey, teamRates, retentionDays, ...pub } = db.settings;
  // 장례 준비 체크리스트를 끄면 모든 페이지에서 상단 띠·버튼·카드·다운로드가 함께 빠짐
  const ckOff = db.settings.checklistOn === false;
  res.json({
    settings: { ...pub, kakaoMemo: !!kakaoRestKey, ...(ckOff ? { checklistUrl: '' } : {}) },
    content: db.content,
    banners: db.banners.filter((b) => b.active && inPeriod(b) && !((ckOff || db.settings.ckTopbarOn === false) && isCkBanner(b))).sort(sortBy),
    popups: db.popups.filter((p) => p.active && inPeriod(p)).sort(sortBy),
    products: db.products.filter((p) => p.visible).sort(sortBy),
    extras: db.extras.filter((p) => p.visible !== false).sort(sortBy),
    reviews: db.reviews.filter((r) => r.visible).sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    faqs: db.faqs.filter((f) => f.visible).sort(sortBy),
    notices: db.notices.filter((n) => n.visible).sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    menus: visibleMenus(db).sort(sortBy),
    mainSections: db.mainSections || [],
    boards: db.boards.filter((b) => b.visible).sort(sortBy).map((b) => ({ ...b,
      latest: db.posts.filter((p) => p.boardId === b.id && p.visible).sort(postSort).slice(0, 4).map(postSummary) })),
    pages: db.pages.filter((p) => p.visible).map(({ id, slug, title }) => ({ id, slug, title })),
  });
});

const postSort = (a, b) => (b.isNotice ? 1 : 0) - (a.isNotice ? 1 : 0) || (b.createdAt || '').localeCompare(a.createdAt || '');
const stripTags = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const firstImg = (h) => (String(h || '').match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1] || '';
const postSummary = (p) => ({ id: p.id, title: p.title, isNotice: !!p.isNotice, createdAt: p.createdAt, views: p.views || 0, author: p.author, thumbnail: p.thumbnail || firstImg(p.content), excerpt: stripTags(p.content).slice(0, 120), linkUrl: /^https?:\/\//i.test(p.linkUrl || '') ? p.linkUrl : '', media: p.media || '' });

app.get('/api/boards/:slug', (req, res) => {
  const b = db.boards.find((x) => x.slug === req.params.slug && x.visible);
  if (!b) return res.status(404).json({ error: '게시판을 찾을 수 없습니다.' });
  const q = String(req.query.q || '').trim();
  let list = db.posts.filter((p) => p.boardId === b.id && p.visible);
  if (q) list = list.filter((p) => p.title.includes(q) || stripTags(p.content).includes(q));
  list.sort(postSort);
  const per = Number(b.perPage) || 10;
  const page = Math.max(1, Number(req.query.page) || 1);
  res.json({ board: b, total: list.length, page, pages: Math.max(1, Math.ceil(list.length / per)), posts: list.slice((page - 1) * per, page * per).map(postSummary) });
});
app.get('/api/posts/:id', (req, res) => {
  const p = db.posts.find((x) => x.id === req.params.id && x.visible);
  const b = p && db.boards.find((x) => x.id === p.boardId && x.visible);
  if (!p || !b) return res.status(404).json({ error: '게시글을 찾을 수 없습니다.' });
  p.views = (p.views || 0) + 1; save();
  const list = db.posts.filter((x) => x.boardId === b.id && x.visible).sort(postSort);
  const i = list.findIndex((x) => x.id === p.id);
  res.json({ board: b, post: p, prev: list[i + 1] ? postSummary(list[i + 1]) : null, next: list[i - 1] ? postSummary(list[i - 1]) : null });
});
app.get('/api/pages/:slug', (req, res) => {
  const p = db.pages.find((x) => x.slug === req.params.slug && x.visible);
  if (!p) return res.status(404).json({ error: '페이지를 찾을 수 없습니다.' });
  res.json(p);
});

/* 에디터 HTML 정리: script/iframe(유튜브 제외)/이벤트 속성/javascript: 링크 제거 */
function sanitizeHtml(html) {
  return String(html || '')
    .replace(/<\s*(script|style|object|embed|form|input|button|textarea|select|meta|link)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|object|embed|meta|link|input|button)[^>]*\/?>/gi, '')
    .replace(/<iframe(?![^>]*src=["']https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|player\.vimeo\.com)\/)[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}
/* 페이지 디자인용 HTML (관리자가 직접 쓰는 부분·전체 HTML): <style>·버튼은 허용, 실행 코드는 제거 */
function sanitizeDesignHtml(html) {
  return String(html || '')
    .replace(/<\s*(script|object|embed|form|input|textarea|select|meta|link|base|frame|frameset|applet)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*\/?\s*(script|object|embed|meta|link|base|input|frame|frameset|applet|form)[^>]*\/?>/gi, '')
    .replace(/<iframe(?![^>]*src=["']https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|player\.vimeo\.com)\/)[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\s(on\w+|srcdoc|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|action|xlink:href)\s*=\s*(["'])\s*(javascript|vbscript|data:text\/html)[^"']*\2/gi, '$1="#"')
    .replace(/expression\s*\(|url\(\s*["']?\s*javascript:/gi, '/*x*/(')
    .replace(/@import[^;]*;?/gi, '');
}
app.use('/api/admin/:col', (req, res, next) => {
  if (['posts', 'pages'].includes(req.params.col) && req.body && typeof req.body.content === 'string') req.body.content = sanitizeHtml(req.body.content);
  if (req.params.col === 'pages' && req.body && typeof req.body === 'object') Object.keys(req.body).forEach((k) => { if ((k === 'customHtml' || k.startsWith('secHtml_')) && typeof req.body[k] === 'string') req.body[k] = sanitizeDesignHtml(req.body[k]).slice(0, 300000); });
  next();
});
app.put('/api/admin/main-sections', auth, (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: '형식 오류' });
  db.mainSections = req.body.map(({ key, label, visible }) => ({ key, label, visible: !!visible }));
  save();
  res.json(db.mainSections);
});
app.get('/api/admin/brochure', auth, (req, res) => res.json(db.brochure || {}));
app.put('/api/admin/brochure', auth, (req, res) => {
  db.brochure = { ...(db.brochure || {}), ...(req.body || {}), updatedAt: now() };
  // 소개서 파일이 바뀌면 연결된 페이지의 다운로드 버튼도 함께 갱신
  const pg = db.pages.find((p) => p.slug === db.brochure.pageSlug);
  if (pg && db.brochure.fileUrl) { pg.downloadUrl = db.brochure.fileUrl; pg.downloadName = db.brochure.fileName; pg.updatedAt = now(); }
  save();
  res.json(db.brochure);
});
app.get('/api/admin/main-sections', auth, (req, res) => res.json(db.mainSections || []));

const rate = new Map();
let notifier = null; // notify.js (아래에서 연결)
let partnerPortal = null; // partner-portal.js (아래에서 연결)
let custMsg = null; // customer-msg.js (고객 안내 문자·회원증서)
/* 상담 구분: 일반상담 / 플러스회원 / 법인제휴 · 접수 유형: 긴급접수 / 사전상담 (그 밖: 장지상담·체크리스트·기타) */
const INQ_CATS = ['일반상담', '플러스회원', '법인제휴'];
const memberKeys = () => new Set(db.members.filter((m) => m.status === '정상').flatMap((m) => [...(m.phoneIdx || []), vault.phoneIdx(m.phone)]).filter(Boolean));
const isPlusMember = (phoneOrKeys) => { const ks = Array.isArray(phoneOrKeys) ? phoneOrKeys : [vault.phoneIdx(phoneOrKeys)]; const mk = memberKeys(); return ks.some((k) => k && mk.has(k)); };
function classifyInquiry(it, plainPhone, wanted) {
  if (it.type === '법인제휴') { it.category = '법인제휴'; it.type = '사전상담'; }
  else if (!INQ_CATS.includes(it.category)) it.category = INQ_CATS.includes(wanted) ? wanted : '일반상담';
  if (it.category === '일반상담' && isPlusMember(plainPhone)) it.category = '플러스회원';
  return it;
}
app.post('/api/inquiries', (req, res) => {
  const ip = req.ip;
  const r = rate.get(ip) || [];
  const recent = r.filter((t) => t > Date.now() - 60e3);
  if (recent.length >= 5) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
  rate.set(ip, [...recent, Date.now()]);

  const b = req.body || {};
  const isChecklist = b.type === '체크리스트';
  const name = String(b.name || '').trim().slice(0, 30) || (isChecklist ? '체크리스트 신청' : '');
  const phone = String(b.phone || '').replace(/[^0-9-]/g, '').slice(0, 20);
  if (!name || phone.replace(/-/g, '').length < 9) return res.status(400).json({ error: '성함과 연락처를 확인해 주세요.' });
  if (!b.agree) return res.status(400).json({ error: '개인정보 수집·이용에 동의해 주세요.' });
  const item = addInquiry({ ...b, name, phone });
  res.json({ ok: true, no: item.no });
});
/** 상담 한 건 저장 (홈페이지 폼·카카오 챗봇 공통): 구분 정하기 → 암호화 저장 → 담당자 알림 */
function addInquiry(b) {
  const item = {
    id: uid('inq_'),
    no: 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'),
    name: String(b.name || '').trim().slice(0, 30), phone: String(b.phone || '').replace(/[^0-9-]/g, '').slice(0, 20),
    type: String(b.type || '사전상담').slice(0, 20),
    product: String(b.product || '').slice(0, 50),
    region: String(b.region || '').slice(0, 50),
    message: String(b.message || '').slice(0, 2000),
    source: String(b.source || '홈페이지').slice(0, 30),
    status: '접수', manager: '', logs: [],
    createdAt: now(), updatedAt: now(),
  };
  classifyInquiry(item, item.phone, b.category);
  const plain = { ...item }; // 담당자 알림에는 이름·연락처를 그대로 (저장은 암호화)
  vault.sealGeneric('inquiries', item);
  db.inquiries.unshift(item);
  save();
  if (notifier) notifier.onInquiry(plain).catch((e) => console.error('[알림]', e.message));
  return item;
}

/* ===== 카카오 챗봇 스킬: 상담 접수 · 상품 안내 (가입 확인은 membership.js) ===== */
const kakao = require('./kakao-skill')({ app, db });
app.locals.kakao = kakao;
kakao.skill('consult', (b) => {
  const { reply, param } = kakao;
  const name = param(b, 'name', '이름', 'sys_person_name').replace(/\s/g, '').slice(0, 30);
  const phone = param(b, 'phone', '연락처', '휴대폰', 'sys_phone').replace(/[^0-9]/g, '');
  const region = param(b, 'region', '지역', 'sys_location').slice(0, 50);
  const message = param(b, 'message', '문의', '내용').slice(0, 500) || String(b.userRequest?.utterance || '').slice(0, 200);
  const urgent = /긴급|임종|돌아가|위독|지금/.test(param(b, 'type', '유형') + ' ' + message);
  if (name.length < 2 || !/^0\d{8,10}$/.test(phone)) return reply('성함과 휴대폰 번호를 다시 확인해 주세요.\n예) 홍길동 / 010-1234-5678', { quick: ['상담 신청'] });
  const p = phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
  const it = addInquiry({ name, phone: p, region, message, type: urgent ? '긴급접수' : '사전상담', source: '카카오 챗봇' });
  return reply(`${name}님, 상담 신청이 접수되었습니다.\n접수번호 ${it.no}\n\n담당 의전팀장이 곧 연락드리겠습니다.\n급한 경우 아래 버튼으로 바로 전화해 주세요.`,
    { buttons: [{ label: '24시간 장례접수', action: 'phone', phoneNumber: '1668-0332' }] });
});
kakao.skill('products', () => {
  const won = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';
  const list = (db.products || []).filter((x) => x.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0)).slice(0, 6);
  if (!list.length) return kakao.reply('상품 안내를 준비 중입니다.\n※ 상담 1668-0331');
  const lines = list.map((x) => `• ${x.name} ${won(x.price)}${x.memberPrice && x.memberPrice < x.price ? ` (헬스플러스 회원 ${won(x.memberPrice)})` : ''}`);
  return kakao.reply(`3일의약속 상품 안내\n\n${lines.join('\n')}\n\n장례를 마친 뒤 사용한 항목만 정산합니다.`,
    { buttons: [kakao.link('상품 자세히 보기', '/#products'), kakao.tel('견적 상담 전화')].filter(Boolean) });
});

/* 챗봇: 관리자에서 고친 페이지 내용을 그대로 읽어 답함 */
const kSite = () => String(db.settings.siteUrl || '').replace(/\/$/, '');
const kPage = (slug) => (db.pages || []).find((x) => x.slug === slug && x.visible !== false);
const kText = (h) => String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const kRows = (html) => [...String(html || '').matchAll(/<tr>([\s\S]*?)<\/tr>/gi)].map((m) => [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => kText(c[1])));
const kLink = (label, path) => kakao.link(label, path);
const kTel = (label, n = '1668-0331') => ({ label, action: 'phone', phoneNumber: n });
const kPhone = (v) => { const d = String(v || '').replace(/[^0-9]/g, ''); return /^0\d{8,10}$/.test(d) ? d.replace(/^(\d{2,3})(\d{3,4})(\d{4})$/, '$1-$2-$3') : ''; };

kakao.skill('membership', () => {
  const pg = kPage('membership') || {}, fee = Number((db.membership || {}).fee || 0);
  const items = (pg.guides || []).filter((g) => g && g.title).slice(0, 4).map((g) => `• ${g.title}: ${String(g.text || '').split('\n').filter(Boolean).join(', ')}`);
  const head = fee ? `단 1회 ${fee.toLocaleString('ko-KR')}원 납부로 혜택을 받는 멤버십입니다.` : String(pg.subtitle || '헬스조선 플러스 멤버십입니다.');
  return kakao.reply(`헬스플러스 멤버십 안내\n\n${head}\n\n${items.join('\n')}\n\n가족·지인 상관없이 4명까지 장례 할인을 받을 수 있습니다.`,
    { cardText: '가입과 가입 확인은 아래에서 할 수 있습니다.', buttons: [kLink('가입하기', '/join.html'), kLink('가입 확인하기', '/join.html?check=1'), kTel('상담 전화')].filter(Boolean) });
});
kakao.skill('corporate', () => {
  const pg = kPage('corporate') || {};
  const why = kRows(pg.content).filter((r) => r.length === 2 && r[0] && r[0] !== '방식').slice(0, 4).map((r) => `• ${r[0]}: ${r[1].split('.')[0]}`);
  return kakao.reply(`기업 장례복지 (B2B 제휴) 안내\n\n${pg.subtitle || '가입비·연회비 없이 협약만으로 임직원과 가족의 장례를 지원합니다.'}\n\n${why.join('\n')}`,
    { cardText: '제휴 문의나 소개서는 아래에서 보실 수 있습니다.', buttons: [kTel('기업 제휴 문의'), kLink('자세히 보기', '/page.html?p=corporate'), kLink('제휴사 직원 전용', '/partner.html')].filter(Boolean) });
});
kakao.skill('corporate-apply', (b) => {
  const { reply, param } = kakao;
  const company = param(b, 'company', '회사', '회사명').trim().slice(0, 60);
  const name = param(b, 'name', '이름', 'sys_person_name').replace(/\s/g, '').slice(0, 30);
  const phone = kPhone(param(b, 'phone', '연락처', '휴대폰', 'sys_phone'));
  const message = param(b, 'message', '문의', '내용').slice(0, 500);
  if (company.length < 2 || name.length < 2 || !phone) return reply('회사명, 담당자 성함, 연락처를 다시 확인해 주세요.\n예) ㈜OO산업 / 홍길동 / 010-1234-5678', { quick: ['기업 제휴 문의'] });
  const it = addInquiry({ name, phone, type: '법인제휴', message: `[회사] ${company}${message ? '\n' + message : ''}`, source: '카카오 챗봇' });
  return reply(`${company} 제휴 문의가 접수되었습니다.\n접수번호 ${it.no}\n\n담당자가 영업일 기준 1일 안에 연락드리겠습니다.`, { buttons: [kTel('기업 제휴 문의')] });
});
const JANGJI_AREA = [['서울', /서울/], ['경기', /경기/], ['인천', /인천/], ['충청·대전·세종', /충청|충남|충북|대전|세종/], ['광주·전라', /광주|전라|전남|전북/], ['울산·부산·경상', /울산|부산|대구|경상|경남|경북/], ['강원', /강원/], ['제주', /제주/]];
kakao.skill('jangji', (b) => {
  const pg = kPage('jangji') || {};
  const rows = kRows(pg.content).filter((r) => r.length >= 5 && r[0] !== '권역');
  const said = String(b.userRequest?.utterance || '') + ' ' + kakao.param(b, 'region', '지역', 'sys_location');
  const area = JANGJI_AREA.find(([, re]) => re.test(said));
  const has = JANGJI_AREA.filter(([, re]) => rows.some((r) => re.test(r[0])));
  const quick = has.map(([n]) => ({ label: n, action: 'message', messageText: `${n.split('·')[0]} 장지` }));
  if (!area) return kakao.reply('장지 안내\n\n어느 지역의 장지를 찾으시나요?\n아래에서 지역을 골라 주세요.\n\n※ 봉안당·자연장·수목장 방식 비교와 답사 동행도 도와드립니다.', { quick: quick.length ? quick : undefined, buttons: [kTel('장지 상담 전화')] });
  const hit = rows.filter((r) => area[1].test(r[0]));
  const site = kLink('장지 안내 자세히', '/page.html?p=jangji');
  if (!hit.length) return kakao.reply(`${area[0]} 지역 장지\n\n이 지역은 예산과 방식에 맞춰 공설·사설 장지를 따로 찾아 안내해 드립니다.\n전화 주시면 바로 알아봐 드리겠습니다.`, { buttons: [kTel('장지 상담 전화'), site].filter(Boolean), quick });
  const lines = hit.slice(0, 6).map((r) => `• ${r[1]}\n  ${r[3]} / ${r[4]}`);
  return kakao.reply(`${area[0]} 추천 장지 (공설·국립)\n\n${lines.join('\n\n')}\n\n※ 이용 자격·사용료·잔여 기수는 시설마다 다르고 수시로 바뀝니다. 상담 때 최신 정보로 다시 확인해 드립니다.`,
    { cardText: '방식 비교·답사 동행은 장지 상담으로 도와드립니다.', buttons: [kTel('장지 상담 전화'), site].filter(Boolean), quick });
});
kakao.skill('jangji-apply', (b) => {
  const { reply, param } = kakao;
  const name = param(b, 'name', '이름', 'sys_person_name').replace(/\s/g, '').slice(0, 30);
  const phone = kPhone(param(b, 'phone', '연락처', '휴대폰', 'sys_phone'));
  const region = param(b, 'region', '지역', 'sys_location').slice(0, 50);
  const method = param(b, 'method', '방식').slice(0, 30);
  const message = param(b, 'message', '문의', '내용').slice(0, 500);
  if (name.length < 2 || !phone) return reply('성함과 휴대폰 번호를 다시 확인해 주세요.\n예) 홍길동 / 010-1234-5678', { quick: ['장지 상담 신청'] });
  const it = addInquiry({ name, phone, region, type: '장지상담', message: [method && `[희망 방식] ${method}`, message].filter(Boolean).join('\n'), source: '카카오 챗봇' });
  return reply(`${name}님, 장지 상담이 접수되었습니다.\n접수번호 ${it.no}\n\n장지 담당자가 곧 연락드리겠습니다.`, { buttons: [kTel('장지 상담 전화')] });
});

/* ===== 관리자 인증 ===== */
/* 관리자 로그인: 아이디·비밀번호 → (휴대폰이 등록돼 있으면) 본인 휴대폰 인증번호 → 접속.
   휴대폰 인증까지 마친 접속만 개인정보가 열립니다(금고가 '로그인 휴대폰 인증' 방식일 때). */
const loginPending = new Map(); // ticket → { adminId, codeHash, exp, tries }
const otpHash = (c) => crypto.createHash('sha256').update('login-otp:' + c).digest('hex');
function startSession(req, res, a, otp, how) {
  const token = crypto.randomBytes(24).toString('hex');
  const sess = { sid: crypto.randomBytes(6).toString('hex'), adminId: a.id, exp: Date.now() + SESSION_MAX_MS, lastAct: Date.now(), ip: (req.ip || '').replace(/^::ffff:/, ''), ua: String(req.headers['user-agent'] || '').slice(0, 200), loginAt: now(), lastSeen: now(), otp: !!otp };
  sessions.set(token, sess);
  // 접속 IP 기록 (계정마다 최근 접속 IP + 최근 20번 로그인 기록)
  const ip = (req.ip || '').replace(/^::ffff:/, ''), ua = String(req.headers['user-agent'] || '');
  const dev = /iPhone|Android.*Mobile|Mobile/i.test(ua) ? '휴대폰' : /iPad|Tablet/i.test(ua) ? '태블릿' : 'PC';
  const br = /Edg\//.test(ua) ? '엣지' : /Whale\//.test(ua) ? '웨일' : /SamsungBrowser/.test(ua) ? '삼성인터넷' : /Chrome\//.test(ua) ? '크롬' : /Safari\//.test(ua) ? '사파리' : /Firefox\//.test(ua) ? '파이어폭스' : '기타';
  a.lastLogin = now(); a.lastLoginIp = ip;
  a.loginHistory = [{ at: a.lastLogin, ip, device: `${dev} · ${br}${otp ? (how === 'totp' ? ' · 구글 OTP' : how === 'usb' ? ' · USB 열쇠' : ' · 휴대폰 인증') : ''}` }, ...(a.loginHistory || [])].slice(0, 20);
  save();
  logActivity(req, a, { action: '로그인', menu: '로그인', target: `${dev} · ${br}${otp ? (how === 'totp' ? ' · 구글 OTP' : how === 'usb' ? ' · USB 열쇠' : ' · 휴대폰 인증') : ' · 2단계 인증 없음'}` });
  const opened = otp ? vault.onLoginVerified(sess.sid, a.id) : false;
  res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=43200${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`);
  return { ok: true, admin: publicAdmin(a), otp: !!otp, piiOpen: opened, _sid: sess.sid };
}
const noSid = ({ _sid, ...r }) => r;
const loginFails = new Map();
app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body || {};
  const f = loginFails.get(String(username)) || { n: 0, until: 0 };
  if (f.until > Date.now()) return res.status(429).json({ error: '여러 번 틀려 10분 동안 막혔습니다. 잠시 뒤 다시 시도하세요.' });
  const a = db.admins.find((x) => x.username === username && x.active !== false);
  if (!a || !verifyPassword(String(password || ''), a.password)) {
    f.n++; if (f.n >= 10) { f.n = 0; f.until = Date.now() + 10 * 60e3; } loginFails.set(String(username), f);
    logActivity(req, null, { action: '로그인 실패', menu: '로그인', target: '', username: String(username || '').slice(0, 40) });
    return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' });
  }
  loginFails.delete(String(username));
  const phone = String(a.phone || '').replace(/\D/g, '');
  const hasPhone = /^01\d{8,9}$/.test(phone);
  if (vault.modeOf() === 'usb' && vault.hasKey(a.id)) {
    // USB 방식: 구글 OTP 대신 본인 USB 열쇠 파일로 2단계 인증 (+ 개인정보 열림)
    const ticket = crypto.randomBytes(18).toString('hex');
    loginPending.set(ticket, { adminId: a.id, method: 'usb', exp: Date.now() + 5 * 60e3, tries: 0 });
    return res.json({ otp: true, method: 'usb', ticket });
  }
  if (totp.isOn(a)) {
    // 구글 OTP(인증 앱)를 등록한 관리자: 앱의 6자리로 (무료). 앱을 못 쓰면 문자로 받기 가능
    const ticket = crypto.randomBytes(18).toString('hex');
    loginPending.set(ticket, { adminId: a.id, method: 'totp', exp: Date.now() + 5 * 60e3, tries: 0 });
    return res.json({ otp: true, method: 'totp', ticket, canSms: hasPhone, ...(process.env.VAULT_TEST_OTP === '1' ? { testCode: 'totp' } : {}) });
  }
  if (hasPhone) {
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    try {
      if (process.env.VAULT_TEST_OTP !== '1') await notifier.sendSms([phone], `[3일의약속 관리자] 로그인 인증번호 ${code} (5분 안에 입력)`);
      const ticket = crypto.randomBytes(18).toString('hex');
      loginPending.set(ticket, { adminId: a.id, method: 'sms', codeHash: otpHash(code), exp: Date.now() + 5 * 60e3, tries: 0 });
      return res.json({ otp: true, method: 'sms', ticket, to: phone.replace(/(\d{3})\d{3,4}(\d{4})/, '$1-****-$2'), ...(process.env.VAULT_TEST_OTP === '1' ? { testCode: code } : {}) });
    } catch (e) {
      // 문자 설정이 아직 안 된 경우: 로그인은 되지만 개인정보는 잠긴 채로
      return res.json({ ...noSid(startSession(req, res, a, false)), notice: '문자를 보내지 못해 휴대폰 인증 없이 로그인했습니다. 고객 개인정보는 잠긴 채로 보입니다. (상담 알림(메일·문자)에서 문자 설정을 확인하세요)' });
    }
  }
  res.json({ ...noSid(startSession(req, res, a, false)), notice: '구글 OTP·휴대폰 인증 없이 로그인했습니다. 고객 개인정보는 잠긴 채로 보입니다. [설정 > 비밀번호·구글 OTP]에서 구글 OTP를 등록한 뒤 다시 로그인하세요.' });
});
app.post('/api/admin/login/verify', (req, res) => {
  const { ticket, code } = req.body || {};
  const p = ticket && loginPending.get(String(ticket));
  if (!p || p.exp < Date.now()) { loginPending.delete(String(ticket)); return res.status(400).json({ error: '인증번호가 만료되었습니다. 처음부터 다시 로그인하세요.', restart: true }); }
  const pa = db.admins.find((x) => x.id === p.adminId && x.active !== false);
  let usbPem = null;
  if (p.method === 'usb') usbPem = vault.unwrapFile(pa, (req.body || {}).file);
  const good = p.method === 'usb' ? !!usbPem : p.method === 'totp' ? totp.check(pa, code) : otpHash(String(code || '').replace(/\D/g, '')) === p.codeHash;
  if (!good) {
    p.tries++; if (p.tries >= 5) { loginPending.delete(String(ticket)); return res.status(400).json({ error: '5번 틀려 취소되었습니다. 처음부터 다시 로그인하세요.', restart: true }); }
    return res.status(400).json({ error: `인증번호가 맞지 않습니다. (${5 - p.tries}번 남음)` });
  }
  loginPending.delete(String(ticket));
  const a = db.admins.find((x) => x.id === p.adminId && x.active !== false);
  if (!a) return res.status(400).json({ error: '계정을 찾을 수 없습니다.', restart: true });
  const out = startSession(req, res, a, true, p.method);
  if (usbPem) out.piiOpen = vault.openWithFile(out._sid, a.id, usbPem, (req.body || {}).file, !!(req.body || {}).presence);
  delete out._sid;
  res.json(out);
});
/* 구글 OTP 앱을 못 쓸 때: 같은 로그인 단계에서 문자로 받기 */
app.post('/api/admin/login/sms', async (req, res) => {
  const p = loginPending.get(String((req.body || {}).ticket || ''));
  if (!p || p.exp < Date.now()) return res.status(400).json({ error: '시간이 지났습니다. 처음부터 다시 로그인하세요.', restart: true });
  const a = db.admins.find((x) => x.id === p.adminId); const phone = String((a && a.phone) || '').replace(/\D/g, '');
  if (!/^01\d{8,9}$/.test(phone)) return res.status(400).json({ error: '휴대폰 번호가 등록되지 않아 문자로 받을 수 없습니다. 마스터에게 구글 OTP 초기화를 요청하세요.' });
  if (p.sentAt && Date.now() - p.sentAt < 30e3) return res.status(429).json({ error: '문자는 30초에 한 번 보낼 수 있습니다.' });
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  try { if (process.env.VAULT_TEST_OTP !== '1') await notifier.sendSms([phone], `[3일의약속 관리자] 로그인 인증번호 ${code} (5분 안에 입력)`); }
  catch (e) { return res.status(400).json({ error: '문자를 보내지 못했습니다: ' + e.message }); }
  Object.assign(p, { method: 'sms', codeHash: otpHash(code), exp: Date.now() + 5 * 60e3, tries: 0, sentAt: Date.now() });
  res.json({ ok: true, to: phone.replace(/(\d{3})\d{3,4}(\d{4})/, '$1-****-$2'), ...(process.env.VAULT_TEST_OTP === '1' ? { testCode: code } : {}) });
});
setInterval(() => { const t = Date.now(); for (const [k, p] of loginPending) if (p.exp < t) loginPending.delete(k); }, 60e3).unref();
app.post('/api/admin/logout', (req, res) => {
  const tk = parseCookies(req).sid; const ss = tk && sessions.get(tk);
  if (ss) { const a = db.admins.find((x) => x.id === ss.adminId); logActivity(req, a, { action: '로그아웃', menu: '로그인', target: '' }); vault.endSession(ss.sid); }
  sessions.delete(tk);
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/api/admin/session', (req, res) => {
  const t = parseCookies(req).sid; const s2 = t && sessions.get(t);
  if (s2 && (s2.lastAct || 0) + idleMs() < Date.now()) { sessions.delete(t); try { vault.endSession(s2.sid); } catch {} return res.json({ loggedIn: false, idle: true }); }
  const a = s2 && s2.exp > Date.now() && db.admins.find((x) => x.id === s2.adminId && x.active !== false);
  if (a && req.headers['x-bg'] !== '1') s2.lastAct = Date.now();
  res.json(a ? { loggedIn: true, admin: publicAdmin(a) } : { loggedIn: false });
});
app.get('/favicon.ico', (req, res) => res.redirect(301, '/img/site/favicon.png'));
app.get('/api/admin/me', auth, (req, res) => res.json(publicAdmin(req.admin)));
app.post('/api/admin/password', auth, (req, res) => {
  const { current, next: nw } = req.body || {};
  if (!verifyPassword(String(current || ''), req.admin.password)) return res.status(400).json({ error: '현재 비밀번호가 다릅니다.' });
  if (!nw || String(nw).length < 8) return res.status(400).json({ error: '새 비밀번호는 8자 이상이어야 합니다.' });
  req.admin.password = hashPassword(String(nw));
  req.admin.mustChange = false;
  save();
  res.json({ ok: true });
});

/* ===== 대시보드 ===== */
app.get('/api/admin/dashboard', auth, (req, res) => {
  const d = today();
  const month = d.slice(0, 7);
  const kst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  const inq = db.inquiries;
  const fun = db.funerals;
  const monthFun = fun.filter((f) => (f.startDate || '').startsWith(month));
  const revenue = monthFun.reduce((s, f) => s + (Number(f.totalAmount) || 0), 0);
  const byStatus = {};
  inq.forEach((i) => (byStatus[i.status] = (byStatus[i.status] || 0) + 1));
  // 최근 14일 상담 추이
  const trend = [];
  for (let i = 13; i >= 0; i--) {
    const day = new Date(Date.now() + 9 * 3600e3 - i * 86400e3).toISOString().slice(0, 10);
    trend.push({ day, count: inq.filter((x) => kst(x.createdAt) === day).length });
  }
  res.json({
    todayInquiries: inq.filter((i) => kst(i.createdAt) === d).length,
    newInquiries: inq.filter((i) => i.status === '접수').length,
    ongoingFunerals: fun.filter((f) => f.status === '진행중' || f.status === '접수').length,
    monthFunerals: monthFun.length,
    monthRevenue: revenue,
    unpaid: fun.filter((f) => f.payStatus !== '완납' && f.status !== '취소').reduce((s, f) => s + Math.max(0, (Number(f.totalAmount) || 0) - (Number(f.paidAmount) || 0)), 0),
    customers: db.customers.length,
    visits: (() => { const dd = (n) => new Date(Date.now() + 9 * 3600e3 - n * 86400e3).toISOString().slice(0, 10); const V = (k) => { const v = db.visits[k] || {}; return { uv: v.uv || 0, pv: v.pv || 0 }; }; return { today: V(dd(0)), yesterday: V(dd(1)), days: Array.from({ length: 14 }, (_, i) => ({ day: dd(13 - i), ...V(dd(13 - i)) })) }; })(),
    members: { month: (db.members || []).filter((m) => String(m.createdAt || '').slice(0, 7) === month && m.status === '정상').length, unpaid: (db.members || []).filter((m) => m.status === '결제 전').length, total: (db.members || []).filter((m) => m.status === '정상').length },
    partners: { requests: inq.filter((i) => i.source === '제휴 법인 포털' && i.status === '접수').length, resets: (db.partners || []).reduce((n, x) => n + (Number(x.resetPending) || 0), 0), active: (db.partners || []).filter((x) => x.status === '제휴중').length, ending: (db.partners || []).filter((x) => { if (x.status !== '제휴중' || !/^\d{4}-\d{2}-\d{2}$/.test(x.endDate || '')) return false; const t = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); return (Date.parse(x.endDate) - Date.parse(t)) / 864e5 <= 90; }).length },
    byStatus, trend,
    recentInquiries: [...inq].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 6).map((i) => out('inquiries', i, req)),
    activeFunerals: fun.filter((f) => f.status === '진행중' || f.status === '접수').slice(0, 6).map((f) => out('funerals', f, req)),
  });
});

/* 접속자 통계 (누적): 날마다 방문자·페이지 보기·들어온 곳·많이 본 페이지 */
app.get('/api/admin/visits', auth, (req, res) => {
  const days = Object.keys(db.visits || {}).sort().map((k) => { const v = db.visits[k] || {}; return { day: k, uv: v.uv || 0, pv: v.pv || 0, ref: v.ref || {}, pages: v.pages || {} }; });
  res.json({ days });
});
/* ===== 사이트 설정 / 콘텐츠 ===== */
app.get('/api/admin/geo', auth, (req,res)=>res.json(GEOCore.report(db)));
app.put('/api/admin/geo', auth, (req,res)=>{db.geoConfig=GEOCore.clean(req.body);save();res.json(GEOCore.report(db));});
const TYPO = require('./public/js/typography.js');
app.put('/api/admin/typography', auth, (req, res) => {
  db.settings = { ...db.settings, ...TYPO.clean(req.body) };
  save();
  res.json(TYPO.clean(db.settings));
});
app.get('/api/admin/settings', auth, (req, res) => res.json(db.settings));
app.put('/api/admin/settings', auth, (req, res) => {
  db.settings = { ...db.settings, ...(req.body || {}) };
  save();
  res.json(db.settings);
});
app.get('/api/admin/content', auth, (req, res) => res.json({ schema: CONTENT_SCHEMA, content: db.content }));
app.put('/api/admin/content/:section', auth, (req, res) => {
  const s = req.params.section;
  if (!CONTENT_SCHEMA.find((x) => x.key === s)) return res.status(404).json({ error: '없는 섹션' });
  db.content[s] = req.body || {};
  save();
  res.json(db.content[s]);
});

/* ===== 업로드 ===== */
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = (path.extname(file.originalname) || '.jpg').toLowerCase().replace(/[^.a-z0-9]/g, '');
      cb(null, uid('img_') + ext);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(png|jpe?g|gif|webp|svg\+xml)$/.test(file.mimetype)),
});
app.post('/api/admin/upload', auth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: '이미지 파일(png, jpg, gif, webp, svg)만 올릴 수 있습니다.' });
  res.json({ url: '/uploads/' + req.file.filename });
});

const uploadDoc = multer({
  storage: multer.diskStorage({ destination: (req, file, cb) => { const d = path.join(UPLOAD_DIR, 'files'); fs.mkdirSync(d, { recursive: true }); cb(null, d); },
    filename: (req, file, cb) => cb(null, uid('doc_') + (path.extname(file.originalname) || '').toLowerCase().replace(/[^.a-z0-9]/g, '')) }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /\.(pdf|pptx?|docx?|xlsx?|hwpx?|zip)$/i.test(file.originalname)),
});
app.post('/api/admin/upload-file', auth, uploadDoc.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'PDF·PPT·워드·엑셀·한글·ZIP 파일(20MB 이하)만 올릴 수 있습니다.' });
  res.json({ url: '/uploads/files/' + req.file.filename });
});

/* ===== 상담 메모 / 전환 ===== */
app.post('/api/admin/inquiries/:id/log', auth, (req, res) => {
  const i = db.inquiries.find((x) => x.id === req.params.id);
  if (!i) return res.status(404).json({ error: '없음' });
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: '내용을 입력하세요.' });
  i.logs = i.logs || [];
  i.logs.unshift({ at: now(), by: req.admin.name || req.admin.username, text });
  i.updatedAt = now();
  save();
  res.json(out('inquiries', i, req));
});
app.post('/api/admin/inquiries/:id/convert', auth, (req, res) => {
  const i = db.inquiries.find((x) => x.id === req.params.id);
  if (!i) return res.status(404).json({ error: '없음' });
  // 같은 연락처의 고객이 있으면 연결 (암호화돼 있어도 연락처 색인으로 비교)
  let c = db.customers.find((x) => vault.samePhone(x, i));
  const ip = i.enc ? vault.view(req, 'inquiries', i) : i;
  if (!c && ip._locked) return res.status(423).json({ error: '새 고객으로 등록하려면 열쇠(USB)와 휴대폰 인증으로 먼저 열어 주세요.', locked: true });
  if (!c) {
    c = { id: uid('cus_'), no: 'C' + String(db.customers.length + 1).padStart(5, '0'), name: ip.name, phone: ip.phone, phone2: '', email: '', address: ip.region, grade: '일반', source: i.source, interest: i.product, status: '상담중', memo: ip.message, tags: '', createdAt: now(), updatedAt: now() };
    vault.sealGeneric('customers', c);
    db.customers.unshift(c);
  }
  i.customerId = c.id;
  i.status = i.status === '접수' ? '상담중' : i.status;
  i.logs = [{ at: now(), by: req.admin.name || req.admin.username, text: `고객 DB 등록 (${c.no})` }, ...(i.logs || [])];
  save();
  res.json({ inquiry: out('inquiries', i, req), customer: out('customers', c, req) });
});

/* ===== 장례: 행사번호 · 회원 조회 (휴대폰 번호) ===== */
/** 행사번호: 연월(YYMM) + 그 달 순번 4자리 (예: 26120101). 옛 홈페이지에서 옮긴 번호는 그대로 둠 */
const nextEventNo = () => { const ym = today().slice(2, 7).replace('-', ''); const n = (db.funerals || []).reduce((m, f) => { const e = String(f.eventNo || ''); return e.length === 8 && e.startsWith(ym) ? Math.max(m, Number(e.slice(4)) || 0) : m; }, 0); return ym + String(n + 1).padStart(4, '0'); };
app.get('/api/admin/funerals/member-lookup', auth, (req, res) => {
  const d = String(req.query.phone || '').replace(/\D/g, '');
  if (d.length < 9) return res.status(400).json({ error: '휴대폰 번호를 확인해 주세요.' });
  const idx = vault.phoneIdx(d), open = vault.isOpen(req);
  const m = (db.members || []).find((x) => (x.phoneIdx || []).includes(idx) || String(x.phone || '').replace(/\D/g, '') === d);
  if (m) {
    let name = m.name || m.nameMask || '';
    if (m.enc && open) { const pii = vault.open(m.enc, vault.privOf(req)); if (pii && pii.name) name = pii.name; }
    return res.json({ found: true, kind: '헬스플러스 회원', locked: !!(m.enc && !open), memberNo: m.no || '', name, phone: open || !m.enc ? (m.phone || d) : m.phoneMask || '', grade: m.grade || '플러스', joinedAt: m.joinedAt || m.createdAt || '', paidAt: m.paidAt || '', route: m.source || '', routeDetail: m.sourceDetail || '', discount: m.discount || '', status: m.status || '' });
  }
  const c = (db.customers || []).find((x) => vault.samePhone(x, { phone: d }));
  if (c) { const v = vault.view(req, 'customers', c); return res.json({ found: true, kind: '고객 DB', locked: !!v._locked, name: v.name || '', grade: c.grade || '일반', joinedAt: c.createdAt || '', route: c.source || '', customerId: c.id }); }
  res.json({ found: false });
});

/* ===== 제휴 법인 DB: 번호 · 처리 내역 · 법인제휴 상담에서 등록 ===== */
const nextPartnerNo = () => 'CP' + String((db.partners || []).reduce((m, x) => Math.max(m, Number(String(x.no || '').replace(/\D/g, '')) || 0), 0) + 1).padStart(4, '0');
app.post('/api/admin/partners/:id/log', auth, (req, res) => {
  const c = db.partners.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: '없음' });
  const text = String(req.body?.text || '').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ error: '처리 내용을 입력하세요.' });
  c.logs = [{ at: now(), by: req.admin.name || req.admin.username, text }, ...(c.logs || [])];
  c.updatedAt = now(); save();
  logActivity(req, req.admin, { action: '수정', menu: 'partners', target: `${c.no} ${c.name} 처리 내역` });
  res.json({ logs: c.logs, updatedAt: c.updatedAt });
});
app.post('/api/admin/inquiries/:id/partner', auth, (req, res) => {
  const i = db.inquiries.find((x) => x.id === req.params.id);
  if (!i) return res.status(404).json({ error: '없음' });
  let c = i.partnerId && db.partners.find((x) => x.id === i.partnerId);
  if (!c) {
    const ip = i.enc ? vault.view(req, 'inquiries', i) : i;
    if (ip._locked) return res.status(423).json({ error: '제휴 법인으로 등록하려면 열쇠(USB)와 휴대폰 인증으로 먼저 열어 주세요.', locked: true });
    const name = String(req.body?.name || '').trim().slice(0, 80);
    if (!name) return res.status(400).json({ error: '법인 이름을 입력하세요.' });
    c = { id: uid('par_'), no: nextPartnerNo(), name, bizType: '', contactName: ip.name || '', contactDept: '', contactPhone: ip.phone || '', contactEmail: ip.email || '', status: '협의중', terms: ip.message || '', benefit: '', startDate: '', endDate: '', memo: '', inquiryIds: [i.id],
      logs: [{ at: now(), by: req.admin.name || req.admin.username, text: `법인제휴 상담 ${i.no}에서 등록` }], createdAt: now(), updatedAt: now() };
    vault.sealGeneric('partners', c);
    db.partners.unshift(c);
  }
  i.partnerId = c.id;
  if (i.status === '접수') i.status = '상담중';
  i.logs = [{ at: now(), by: req.admin.name || req.admin.username, text: `제휴 법인 DB 등록 (${c.no})` }, ...(i.logs || [])];
  save();
  res.json({ partner: out('partners', c, req), inquiry: out('inquiries', i, req) });
});

/* ===== 고객 한 사람의 상담·행사 이력 (상담만 한 사람 / 고객이 된 사람 모두 연락처로 묶음) ===== */
const idxOf = (col, r) => (r.phoneIdx && r.phoneIdx.length ? r.phoneIdx : (vault.SPEC[col]?.phones || []).map((k) => vault.phoneIdx(r[k])).filter(Boolean));
const linked = (c, col, r) => (col === 'funerals' || col === 'inquiries') && r.customerId === c.id || idxOf(col, r).some((x) => idxOf('customers', c).includes(x));
const LEGACY_RE = /^\[(\d{4}-\d{2})(?:-\d{2})? 장례\]/gm; // 옮겨 온 옛 행사 요약 줄
const funState = (fs) => (fs.some((f) => ['접수', '진행중'].includes(f.status)) ? '장례중' : fs.some((f) => f.status === '완료') ? '완료' : '');
/** 장례가 등록·수정되면 연결된 고객의 상태를 장례진행/장례완료로 맞춤 (휴면은 그대로) */
function syncFunState() {
  const fun = db.funerals.filter((f) => f.status !== '취소');
  db.customers.forEach((c) => { if (c.status === '휴면') return; const st = funState(fun.filter((f) => linked(c, 'funerals', f))); if (st && c.status !== st) { c.status = st; c.updatedAt = now(); } });
  // 상담도 같이: 장례가 진행 중이면 그 사람의 진행 중 상담 → 장례중, 장례가 끝나면 장례중 상담 → 완료
  db.inquiries.forEach((i) => {
    const fs = fun.filter((f) => idxOf('funerals', f).some((x) => idxOf('inquiries', i).includes(x)) || (i.customerId && f.customerId === i.customerId));
    const st = funState(fs);
    if (st === '장례중' && OPEN_INQ.includes(i.status)) { i.status = '장례중'; i.updatedAt = now(); }
    else if (st === '완료' && i.status === '장례중') { i.status = '완료'; i.updatedAt = now(); }
    else if (!st && i.status === '장례중') { i.status = '상담중'; i.updatedAt = now(); } // 연결된 장례가 없는데 장례중으로 남은 상담 바로잡기
  });
  db.customers.forEach((c) => { if (c.status === '장례중' && !funState(fun.filter((f) => linked(c, 'funerals', f)))) { c.status = '상담중'; c.updatedAt = now(); } });
}
app.get('/api/admin/customers/:id/history', auth, (req, res) => {
  const c = db.customers.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: '없음' });
  const cv = out('customers', c, req);
  const inq = db.inquiries.filter((i) => linked(c, 'inquiries', i)).map((i) => out('inquiries', i, req));
  const fun = db.funerals.filter((f) => f.status !== '취소' && linked(c, 'funerals', f)).map((f) => out('funerals', f, req));
  const legacy = [...String(cv.memo || '').matchAll(LEGACY_RE)].map((m) => ({ month: m[1], line: String(cv.memo).slice(m.index).split('\n')[0] }));
  res.json({
    logs: c.logs || [],
    inquiries: inq.map((i) => ({ id: i.id, no: i.no, at: i.createdAt, type: i.type, status: i.status, product: i.product, message: i.message, logs: i.logs || [] })),
    funerals: fun.map((f) => ({ id: f.id, no: f.no, start: f.startDate, end: f.endDate, status: f.status, deceased: f.deceased, chief: f.chiefMourner, hall: f.funeralHall, product: f.productName, total: f.totalAmount, staff: f.staffName })),
    legacy, state: funState(fun),
  });
});
app.post('/api/admin/customers/:id/log', auth, (req, res) => {
  const c = db.customers.find((x) => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: '없음' });
  const text = String(req.body?.text || '').trim().slice(0, 2000);
  if (!text) return res.status(400).json({ error: '상담 내용을 입력하세요.' });
  c.logs = [{ at: now(), by: req.admin.name || req.admin.username, text }, ...(c.logs || [])];
  c.lastContactAt = now(); c.updatedAt = now();
  save();
  logActivity(req, req.admin, { action: '수정', menu: 'customers', target: `${c.no} 상담 기록` });
  res.json({ logs: c.logs });
});
// 고객 목록용 요약: 상담·장례 횟수, 장례 진행 여부, 고인·상주 이름(검색용)
/* 고객 한 사람 모아 보기: 어느 기록(고객·상담·장례·헬스플러스)에서 눌러도 연락처로 묶어 회원정보 → 장례 → 상담 순서로 */
app.get('/api/admin/person', auth, (req, res) => {
  const type = String(req.query.type || ''), id = String(req.query.id || '');
  const memIdx = (m) => (m.phoneIdx && m.phoneIdx.length ? m.phoneIdx : [vault.phoneIdx(m.phone)]).filter(Boolean);
  let base = null, ix = [];
  if (type === 'customer') { base = db.customers.find((x) => x.id === id); if (base) ix = idxOf('customers', base); }
  else if (type === 'inq') { base = db.inquiries.find((x) => x.id === id); if (base) ix = idxOf('inquiries', base); }
  else if (type === 'fun') { base = db.funerals.find((x) => x.id === id); if (base) ix = idxOf('funerals', base); }
  else if (type === 'mem') { base = (db.members || []).find((x) => x.id === id); if (base) ix = memIdx(base); }
  if (!base) return res.status(404).json({ error: '기록을 찾지 못했습니다.' });
  const hit = (arr) => arr.some((x) => ix.includes(x));
  const cust = (type === 'customer' && base) || db.customers.find((c) => hit(idxOf('customers', c)) || (base.customerId && c.id === base.customerId));
  const cid = cust && cust.id;
  const canMem = ACCESS.allowed(req.admin, 'GET', '/api/admin/members');
  const mems = canMem ? (db.members || []).filter((m) => (type === 'mem' && m.id === id) || hit(memIdx(m))) : [];
  const funs = db.funerals.filter((f) => (type === 'fun' && f.id === id) || hit(idxOf('funerals', f)) || (cid && f.customerId === cid));
  const inqs = db.inquiries.filter((i) => (type === 'inq' && i.id === id) || hit(idxOf('inquiries', i)) || (cid && i.customerId === cid));
  const memView = (m) => { let name = m.name || m.nameMask || '', phone = m.phone || m.phoneMask || ''; if (m.enc && vault.isOpen(req)) { const pii = vault.open(m.enc, vault.privOf(req)); if (pii) { name = pii.name || name; phone = pii.phone || phone; } } return { id: m.id, no: m.no, name, phone, status: m.status, joinedAt: String(m.paidAt || m.joinedAt || m.createdAt || '').slice(0, 10), usedCount: Number(m.usedCount) || 0, mournerCount: Number(m.mournerCount) || (m.mourners || []).length }; };
  res.json({
    customer: cust ? out('customers', cust, req) : null,
    members: mems.map(memView),
    funerals: funs.sort((a, b) => String(b.startDate || b.createdAt || '').localeCompare(String(a.startDate || a.createdAt || ''))).map((f) => { const v = out('funerals', f, req); return { id: f.id, eventNo: f.eventNo || '', no: f.no, status: f.status, deceased: v.deceased || '', chiefMourner: v.chiefMourner || '', funeralHall: v.funeralHall || '', startDate: f.startDate || '', endDate: f.endDate || '', productName: f.productName || '', totalAmount: f.totalAmount || 0, payStatus: f.payStatus || '' }; }),
    inquiries: inqs.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map((i) => { const v = out('inquiries', i, req); return { id: i.id, no: i.no, status: i.status, type: i.partnerKind || i.type, category: i.category, partnerName: i.partnerName || '', name: v.name || '', phone: v.phone || '', createdAt: i.createdAt, logs: (v.logs || []).length }; }),
  });
});
/* 고객 DB 통합 보기: 고객 DB에 없는 상담만 한 사람(비회원·법인)과 헬스플러스 회원도 함께. 구분: 회원 / 비회원 / 법인 / 헬플 */
app.get('/api/admin/customers-extra', auth, (req, res) => {
  const memIdx = new Set(), canMem = ACCESS.allowed(req.admin, 'GET', '/api/admin/members');
  (db.members || []).forEach((m) => (m.phoneIdx && m.phoneIdx.length ? m.phoneIdx : [vault.phoneIdx(m.phone)]).filter(Boolean).forEach((x) => memIdx.add(x)));
  const custIdx = new Set(); db.customers.forEach((c) => idxOf('customers', c).forEach((x) => custIdx.add(x)));
  const kinds = {};
  db.customers.forEach((c) => {
    const iq = db.inquiries.filter((i) => linked(c, 'inquiries', i));
    kinds[c.id] = c.grade === '법인' || c.source === '법인제휴' || iq.some((i) => i.partnerId || i.category === '법인제휴') ? '법인' : idxOf('customers', c).some((x) => memIdx.has(x)) ? '헬플' : '회원';
  });
  const rows = [], seen = new Set();
  db.inquiries.filter((i) => !i.customerId).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).forEach((i) => {
    const ix = idxOf('inquiries', i); if (ix.some((x) => custIdx.has(x))) return;
    const key = ix[0] || i.id; if (seen.has(key)) return; seen.add(key); ix.forEach((x) => seen.add(x));
    const v = out('inquiries', i, req);
    rows.push({ id: 'x_' + i.id, _x: 'inq', refId: i.id, _kind: i.partnerId || i.category === '법인제휴' ? '법인' : ix.some((x) => memIdx.has(x)) ? '헬플' : '비회원', no: i.no, name: v.name || '', phone: v.phone || '', address: v.region || '', interest: i.product || '', grade: i.partnerName || '', status: i.status, createdAt: i.createdAt, _partner: i.partnerName || '' });
  });
  // 고객 DB에 안 들어간 장례(옛 홈페이지에서 옮긴 행사 등)의 회원·상주
  db.funerals.filter((f) => !f.customerId).forEach((f) => {
    const ix = idxOf('funerals', f); if (ix.some((x) => custIdx.has(x) || seen.has(x))) return;
    ix.forEach((x) => seen.add(x)); if (!ix.length) return;
    const v = out('funerals', f, req);
    rows.push({ id: 'x_' + f.id, _x: 'fun', refId: f.id, _kind: /플러스/.test(f.memberGrade || '') || ix.some((x) => memIdx.has(x)) ? '헬플' : f.isMember === '비회원' || (!v.memberName && !f.memberGrade) ? '비회원' : '회원', no: f.eventNo || f.no || '', name: v.memberName || v.chiefMourner || '', phone: v.memberPhone || v.chiefPhone || '', address: v.funeralHall || '', interest: f.productName || '', grade: '', status: f.status || '', createdAt: f.createdAt || f.startDate || '' });
  });
  if (canMem) (db.members || []).forEach((m) => {
    const ix = (m.phoneIdx && m.phoneIdx.length ? m.phoneIdx : [vault.phoneIdx(m.phone)]).filter(Boolean);
    if (ix.some((x) => custIdx.has(x) || seen.has(x))) return;
    let name = m.name || m.nameMask || '', phone = m.phone || m.phoneMask || '';
    if (m.enc && vault.isOpen(req)) { const pii = vault.open(m.enc, vault.privOf(req)); if (pii) { name = pii.name || name; phone = pii.phone || phone; } }
    rows.push({ id: 'x_' + m.id, _x: 'mem', refId: m.id, _kind: '헬플', no: m.no || '', name, phone, address: '', interest: '', grade: '', status: m.status || '', createdAt: m.createdAt || '' });
  });
  res.json({ kinds, rows });
});
app.get('/api/admin/customers-summary', auth, (req, res) => {
  const out2 = {};
  const fun = db.funerals.filter((f) => f.status !== '취소');
  db.customers.forEach((c) => {
    const fs = fun.filter((f) => linked(c, 'funerals', f)), iq = db.inquiries.filter((i) => linked(c, 'inquiries', i));
    const memo = String(out('customers', c, req).memo || '');
    const legacy = [...memo.matchAll(LEGACY_RE)].map((m) => m[1]);
    const fv = fs.map((f) => out('funerals', f, req));
    const dates = [...fv.map((f) => (f.startDate || '').slice(0, 7)), ...legacy].filter(Boolean).sort();
    const contacts = [...iq.map((i) => i.createdAt), ...(iq.flatMap((i) => (i.logs || []).map((l) => l.at))), ...(c.logs || []).map((l) => l.at)].filter(Boolean).sort();
    out2[c.id] = {
      funerals: fs.length + legacy.length, lastFuneral: dates[dates.length - 1] || '', state: funState(fs),
      consults: iq.length + (c.logs || []).length, lastContact: contacts[contacts.length - 1] || '',
      find: fv.map((f) => `${f.deceased || ''} ${f.chiefMourner || ''} ${f.memberName || ''} ${f.chiefPhone || ''} ${f.memberPhone || ''}`).join(' '),
    };
  });
  res.json(out2);
});

// 상담 목록용: 이 상담이 기존 고객인지(고객 DB·장례 이력) 연락처로 확인
app.get('/api/admin/inquiries-summary', auth, (req, res) => {
  const fun = db.funerals.filter((f) => f.status !== '취소'), r = {};
  const mk = memberKeys();
  db.inquiries.forEach((i) => {
    const c = db.customers.find((x) => x.id === i.customerId) || db.customers.find((x) => linked(x, 'inquiries', i));
    const fs = fun.filter((f) => (c && linked(c, 'funerals', f)) || idxOf('funerals', f).some((x) => idxOf('inquiries', i).includes(x)));
    const others = db.inquiries.filter((j) => j !== i && idxOf('inquiries', j).some((x) => idxOf('inquiries', i).includes(x))).length;
    r[i.id] = { customerId: c ? c.id : '', customerNo: c ? c.no : '', funerals: fs.length, state: funState(fs), prior: others, member: idxOf('inquiries', i).some((k) => mk.has(k)) };
  });
  res.json(r);
});

/* ===== SNS 관리 ===== */
require('./sns')({ app, auth, db, save, uid, now, DATA_DIR, UPLOAD_DIR });
require('./kakao')({ app, db });
notifier = require('./notify')({ app, auth, db, save, DATA_DIR });
const VAULT_KEY = (() => { const kf = path.join(DATA_DIR, 'secret.key'); if (process.env.SNS_SECRET) return crypto.createHash('sha256').update(process.env.SNS_SECRET).digest(); if (!fs.existsSync(kf)) fs.writeFileSync(kf, crypto.randomBytes(32).toString('hex'), { mode: 0o600 }); return Buffer.from(fs.readFileSync(kf, 'utf8').trim(), 'hex'); })();
const vault = require('./vault')({ app, auth, db, save, sendSms: (to, text) => notifier.sendSms(to, text), logActivity, isMaster: ACCESS.isMaster, KEY: VAULT_KEY, DATA_DIR });
// 예전 상담(구분 없음) 정리: 법인제휴는 구분으로 옮기고, 플러스회원 번호면 플러스회원
// 상태 이름 정리 (접수·상담중·상담완료·장례예정·장례중·완료·보류·취소 / 고객: 상담중·장례예정·장례중·완료·휴면)
const OPEN_INQ = ['접수', '상담중', '상담완료', '장례예정', '보류'];
/* 의전팀장 → 의전팀 (팀 이름·담당지역 목록) */
{ const RG = ['서울', '인천', '경기도', '강원', '대전', '세종', '충북', '충남', '광주', '전북', '전남', '부산', '대구', '울산', '경북', '경남', '제주'];
  const pr = (v) => { const t = (Array.isArray(v) ? v.join(',') : String(v || '')).replace(/\s+/g, '').replace(/부천|수원|성남|용인|안산|안양|화성|평택|시흥|광명|군포|오산|이천|안성|하남|과천|의왕|여주|고양|의정부|파주|남양주|구리|양주|포천|동두천|가평|연천|김포/g, '경기').replace(/경기(도|남부|북부)?/g, '경기도'); const set = new Set(RG.filter((x) => t.includes(x))); const G = { 수도권: RG.slice(0, 3), 충청: RG.slice(4, 8), 호남: RG.slice(8, 11), 전라: RG.slice(8, 11), 영남: RG.slice(11, 16), 경상: RG.slice(11, 16), 전국: RG }; Object.entries(G).forEach(([k, l]) => { if (t.includes(k)) l.forEach((x) => set.add(x)); }); return RG.filter((x) => set.has(x)); };
  // 담당지역: 경기남부·경기북부 → 경기도 (한 칸으로 합침)
  let n = 0; (db.staff || []).forEach((x) => { if (!x.teamName) { x.teamName = `${x.name || ''}팀`; n++; } const want = pr(Array.isArray(x.regions) ? x.regions : x.region); if (JSON.stringify(want) !== JSON.stringify(x.regions || null)) { x.regions = want; n++; } }); (db.funerals || []).forEach((f) => { if (f.staffId && !f.staffTeam) { const t = (db.staff || []).find((x) => x.id === f.staffId); if (t) { f.staffTeam = t.teamName; n++; } } }); if (n) save(); }
{ const IM = { 신규: '접수', 계약: '장례예정', 장례진행: '장례중' }, CM = { 상담고객: '상담중', 계약고객: '장례예정', 장례진행: '장례중', 장례완료: '완료' }; let n = 0;
  (db.inquiries || []).forEach((i) => { if (IM[i.status]) { i.status = IM[i.status]; n++; } });
  (db.customers || []).forEach((c) => { if (CM[c.status]) { c.status = CM[c.status]; n++; } });
  if (n) save(); }
{ let n = 0; (db.inquiries || []).forEach((i) => { if (!i.category) { classifyInquiry(i, i.phoneIdx && i.phoneIdx.length ? i.phoneIdx : i.phone, ''); n++; } }); if (n) save(); }
const totp = require('./totp')({ app, auth, db, save, logActivity, KEY: VAULT_KEY });
require('./ocr')({ app, auth, logActivity }); // 정산서 사진 글자 인식 (서버 안에서, 무료)
require('./private-files')({ app, auth, db, save, vault, logActivity, DATA_DIR }); // 정산서 사진 등 비공개·암호화 파일
/* 마스터: 관리자 접속 보안(VPN 허용 주소) */
app.get('/api/admin/access', auth, (req, res) => res.json({ ...gate.status(req), idleMinutes: Math.round(idleMs() / 60e3) }));
app.put('/api/admin/access', auth, (req, res) => { const r = gate.update(req, req.body || {}); if (r.error) return res.status(400).json(r); res.json({ ...gate.status(req), ok: true }); });
require('./retention')({ app, auth, db, save, now, vault });
custMsg = require('./customer-msg')({ app, auth, db, save, DATA_DIR, notifier });
partnerPortal = require('./partner-portal')({ app, auth, db, save, uid, now, today, hashPassword, verifyPassword, vault, getNotifier: () => notifier, logActivity, parseCookies });
try { syncFunState(); save(); } catch (e) { console.error('[상태 맞춤]', e.message); } // 시작할 때 상담·고객·장례 상태를 한 번 맞춤
require('./membership')({ app, auth, db, save, DATA_DIR, notifier, defaults: MEMBERSHIP_CONFIG, vault, custMsg });

/* ===== 마스터: 활동 기록 · 접속 현황 ===== */
app.get('/api/admin/activity', auth, (req, res) => {
  const { admin = '', action = '', from = '', to = '', q = '' } = req.query;
  const kst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  const list = db.activity.filter((x) => (!admin || x.adminId === admin || x.username === admin) && (!action || x.action.includes(action)) && (!from || kst(x.at) >= from) && (!to || kst(x.at) <= to) && (!q || `${x.name} ${x.username} ${x.menu} ${x.target} ${x.ip}`.includes(q)));
  // 화면 기록(최근 5,000건)보다 오래된 기간을 찾으면 보관 파일에서 검색
  const oldest = db.activity.length ? kst(db.activity[db.activity.length - 1].at) : '9999-99-99';
  if (from && from < oldest && db.activity.length >= 5000) {
    const r = accessLog.search({ from, to, filter: (x) => (!admin || x.adminId === admin || x.username === admin) && (!action || String(x.action).includes(action)) && (!q || `${x.name} ${x.username} ${x.target} ${x.menu} ${x.ip}`.includes(q)) && (!from || kst(x.at) >= from) && (!to || kst(x.at) <= to) });
    return res.json({ ...r, archive: true });
  }
  res.json({ total: list.length, items: list.slice(0, 3000) });
});
// 접속기록 보관 현황·무결성 확인·달별 원본 내려받기 (마스터)
app.get('/api/admin/activity/archive', auth, (req, res) => {
  if (req.admin.role !== 'super') return res.status(403).json({ error: '마스터만 볼 수 있습니다.' });
  res.json({ keepDays: accessLog.keepDays, backup: accessLog.backup, months: accessLog.verify() });
});
app.get('/api/admin/activity/archive/:month', auth, (req, res) => {
  if (req.admin.role !== 'super') return res.status(403).json({ error: '마스터만 받을 수 있습니다.' });
  const f = /^\d{4}-\d{2}$/.test(req.params.month) && accessLog.file(req.params.month);
  if (!f) return res.status(404).json({ error: '그 달의 기록이 없습니다.' });
  logActivity(req, req.admin, { action: '접속기록 내려받기', menu: 'activity', target: req.params.month });
  res.download(f, `접속기록-${req.params.month}.jsonl`);
});
app.post('/api/admin/track', auth, (req, res) => {
  const b = req.body || {};
  logActivity(req, req.admin, { action: String(b.action || '').slice(0, 30) || '기타', menu: String(b.menu || '').slice(0, 30), target: String(b.target || '').slice(0, 120) });
  res.json({ ok: true });
});
app.get('/api/admin/online', auth, (req, res) => {
  const list = [];
  for (const [, s] of sessions) {
    if (s.exp < Date.now()) continue;
    const a = db.admins.find((x) => x.id === s.adminId); if (!a) continue;
    list.push({ sid: s.sid, adminId: a.id, username: a.username, name: a.name, role: a.role, ip: s.ip, ua: s.ua, loginAt: s.loginAt, lastSeen: s.lastSeen, me: s === req.sess });
  }
  res.json(list.sort((x, y) => (y.lastSeen || '').localeCompare(x.lastSeen || '')));
});
app.delete('/api/admin/sessions/:sid', auth, (req, res) => {
  if (!ACCESS.isMaster(req.admin)) return res.status(403).json({ error: '마스터만 할 수 있습니다.' });
  for (const [tk, s] of sessions) if (s.sid === req.params.sid) {
    if (s === req.sess) return res.status(400).json({ error: '내 접속은 로그아웃으로 끊어 주세요.' });
    const a = db.admins.find((x) => x.id === s.adminId);
    sessions.delete(tk);
    logActivity(req, req.admin, { action: '접속 끊기', menu: '접속 현황', target: a ? `${a.name || ''} (${a.username})` : '' });
    return res.json({ ok: true });
  }
  res.status(404).json({ error: '이미 끊긴 접속입니다.' });
});

/* ===== 범용 CRUD ===== */
function guard(req, res, next) {
  const c = COLLECTIONS[req.params.col];
  if (!c) return res.status(404).json({ error: '없는 메뉴' });
  if (c.super && req.admin.role !== 'super') return res.status(403).json({ error: '마스터만 가능합니다.' });
  next();
}
// 화면으로 보낼 때: 관리자 비밀번호 숨김 · 개인정보는 이 접속이 열쇠로 열려 있을 때만 원문
const outRaw = (col, x, req) => (col === 'admins' ? publicAdmin(x) : vault.SPEC[col] && req ? vault.view(req, col, x) : x);
/** 상담 메모: OTP로 들어온 관리자만 전체, 아니면 앞 6자 + *** (상태 변경·고객 DB 등록 같은 기록은 그대로) */
const SYS_LOG = /^(상태 변경|고객 DB 등록|제휴 법인 DB 등록|장례 접수|자동 )/;
const maskMemo = (t) => { const c = [...String(t || '')]; return c.length > 6 ? c.slice(0, 6).join('') + '***' : c.join(''); };
const CARD_HIDDEN = '●●●● (OTP 접속 때만 보임)';
const out = (col, x, req) => { let v = outRaw(col, x, req); if (col === 'funerals' && v && req && !(req.sess && req.sess.otp) && v.cardApprovalNo) v = { ...v, cardApprovalNo: CARD_HIDDEN }; if (col === 'inquiries' && v && req && !(req.sess && req.sess.otp) && Array.isArray(v.logs)) return { ...v, logs: v.logs.map((g) => (SYS_LOG.test(g.text || '') ? g : { ...g, text: maskMemo(g.text), masked: true })) }; return v; };
const looksMasked = (v) => typeof v === 'string' && /○|\*\*\*\*|🔒/.test(v);
app.get('/api/admin/:col', auth, guard, (req, res) => res.json(db[req.params.col].map((x) => out(req.params.col, x, req))));
app.post('/api/admin/:col', auth, guard, (req, res) => {
  const col = req.params.col;
  const body = { ...(req.body || {}) };
  delete body.id;
  const item = { id: uid(col.slice(0, 3) + '_'), ...body, createdAt: now(), updatedAt: now() };
  if (col === 'admins') {
    if (!body.username || !body.password) return res.status(400).json({ error: '아이디/비밀번호 필수' });
    if (db.admins.some((a) => a.username === body.username)) return res.status(400).json({ error: '이미 있는 아이디' });
    item.password = hashPassword(String(body.password));
    item.role = item.role === 'super' ? 'super' : 'staff';
    item.perms = (Array.isArray(body.perms) ? body.perms : []).filter((k) => ACCESS.ALL_PERMS.includes(k));
  }
  const plainNew = col === 'funerals' ? plainOf(body) : null; const bodyCopy = { ...body };
  if (col === 'members' && !item.no) item.no = nextMemberNo();
  if (col === 'customers' && !item.no) item.no = 'C' + String(db.customers.length + 1).padStart(5, '0');
  if (col === 'partners') { item.no = item.no || nextPartnerNo(); item.logs = []; item.status = item.status || '협의중'; }
  if (col === 'funerals' && !item.no) item.no = 'F' + today().replace(/-/g, '') + '-' + String(db.funerals.length + 1).padStart(3, '0');
  if (col === 'funerals') { if (String(item.cardApprovalNo || '').startsWith('●')) delete item.cardApprovalNo; if (!item.eventNo) item.eventNo = nextEventNo(); }
  if (col === 'posts') { const bd = db.boards.find((x) => x.id === item.boardId); if (!item.views) item.views = pickViews(bd); }
  if (col === 'inquiries') classifyInquiry(item, body.phone, body.category);
  if (col === 'inquiries') { item.no = item.no || 'Q' + today().replace(/-/g, '') + '-' + String(db.inquiries.length + 1).padStart(4, '0'); item.logs = item.logs || []; item.status = item.status || '접수'; }
  if (vault.SPEC[col]) {
    delete item.enc; delete item.phoneIdx; delete item._locked;
    // 잠긴 화면에서 가린 값(김○○ 등)을 그대로 새 기록에 옮기면 원문이 사라지므로 막음
    if (!vault.isOpen(req) && vault.SPEC[col].fields.some((k) => looksMasked(item[k]))) return res.status(423).json({ error: '가려진 정보로는 등록할 수 없습니다. 열쇠(USB)와 휴대폰 인증으로 연 뒤 다시 해 주세요.', locked: true });
    vault.sealGeneric(col, item);
  }
  db[col].unshift(item);
  if (col === 'funerals') syncFunState();
  save();
  const viewR = (c, r) => (r && vault.SPEC[c] ? vault.view(req, c, r) : r); // 자동 문자: 금고가 열려 있으면 원문으로
  if (col === 'funerals' && custMsg && req.headers['x-import'] !== '1') try { custMsg.onFuneral(null, item, plainNew, viewR); } catch (e) { console.error('[고객 문자]', e.message); }
  if (col === 'inquiries' && custMsg && req.headers['x-import'] !== '1') try { custMsg.onInquiry(null, item, plainOf(bodyCopy), viewR); } catch (e) { console.error('[상담 배정 문자]', e.message); }
  res.json(out(col, item, req));
});
app.put('/api/admin/:col/:id', auth, guard, (req, res) => {
  const col = req.params.col;
  const i = db[col].findIndex((x) => x.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: '없음' });
  const body = { ...(req.body || {}) };
  delete body.id; delete body.createdAt;
  if (col === 'admins') {
    ['lastLogin', 'lastLoginIp', 'loginHistory', 'totp', 'totpOn'].forEach((k) => delete body[k]); // 접속 기록은 화면에서 못 고침
    if (body.password) body.password = hashPassword(String(body.password));
    else delete body.password;
    const target = db.admins[i];
    const masters = db.admins.filter((a) => a.role === 'super' && a.active !== false);
    const losesMaster = target.role === 'super' && ((body.role && body.role !== 'super') || body.active === false);
    if (losesMaster && masters.length <= 1) return res.status(400).json({ error: '마스터는 최소 한 명 있어야 합니다. 다른 계정을 먼저 마스터로 지정하세요.' });
    if (target.id === req.admin.id && (body.active === false || (body.role && body.role !== 'super'))) return res.status(400).json({ error: '내 계정의 마스터 권한이나 사용 여부는 직접 바꿀 수 없습니다.' });
    if ('perms' in body) body.perms = (Array.isArray(body.perms) ? body.perms : []).filter((k) => ACCESS.ALL_PERMS.includes(k));
    if ('username' in body && db.admins.some((a, j) => j !== i && a.username === body.username)) return res.status(400).json({ error: '이미 있는 아이디' });
  }
  if (col === 'inquiries' || col === 'partners') delete body.logs;
  if (col === 'funerals' && String(body.cardApprovalNo || '').startsWith('●')) delete body.cardApprovalNo;
  const prevSt = col === 'inquiries' ? db[col][i].status : null;
  const prevRec = col === 'funerals' ? { ...db[col][i] } : null, plainBody = col === 'funerals' ? plainOf(body) : null;
  const prevInq = col === 'inquiries' ? { ...db[col][i] } : null, plainInq = col === 'inquiries' ? plainOf(body) : null;
  if (vault.SPEC[col]) { vault.applyUpdate(req, col, db[col][i], body); db[col][i].updatedAt = now(); }
  else db[col][i] = { ...db[col][i], ...body, updatedAt: now() };
  if (col === 'inquiries' && body.status && prevSt && body.status !== prevSt) db[col][i].logs = [{ at: now(), by: req.admin.name || req.admin.username, text: `상태 변경: ${prevSt} → ${body.status}` }, ...(db[col][i].logs || [])];
  if (col === 'funerals') syncFunState();
  save();
  const viewR = (c, r) => (r && vault.SPEC[c] ? vault.view(req, c, r) : r);
  if (col === 'funerals' && custMsg && req.headers['x-import'] !== '1') try { custMsg.onFuneral(prevRec, db[col][i], plainBody, viewR); } catch (e) { console.error('[고객 문자]', e.message); }
  if (col === 'inquiries' && custMsg && req.headers['x-import'] !== '1') try { custMsg.onInquiry(prevInq, db[col][i], plainInq, viewR); } catch (e) { console.error('[상담 배정 문자]', e.message); }
  res.json(out(col, db[col][i], req));
});
app.delete('/api/admin/:col/:id', auth, guard, (req, res) => {
  const col = req.params.col;
  if (col === 'admins' && req.params.id === req.admin.id) return res.status(400).json({ error: '본인 계정은 삭제할 수 없습니다.' });
  if (col === 'admins') { const t = db.admins.find((a) => a.id === req.params.id); if (t && t.role === 'super' && db.admins.filter((a) => a.role === 'super' && a.active !== false).length <= 1) return res.status(400).json({ error: '마스터는 최소 한 명 있어야 합니다.' }); }
  db[col] = db[col].filter((x) => x.id !== req.params.id);
  if (col === 'partners' && partnerPortal) partnerPortal.prune();
  save();
  res.json({ ok: true });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || '서버 오류' });
});

app.get('/healthz', (req, res) => res.json({ ok: true }));

if (require.main === module) app.listen(PORT, () => console.log(`3일의약속 서버 실행: http://localhost:${PORT}  (관리자: /admin)`));

module.exports = app;
