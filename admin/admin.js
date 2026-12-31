/* 3일의약속 관리자 */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const won = (n) => Number(n || 0).toLocaleString('ko-KR');
const dt = (iso) => { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return iso; const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const day = (iso) => (iso ? dt(iso).slice(0, 10) : '');
const asset = (u) => (u && u.startsWith('/') && !u.startsWith('//') ? (window.BASE || '') + u : u || '');
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

async function api(path, opts = {}) {
  const isForm = opts.body instanceof FormData;
  const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: isForm ? {} : { 'Content-Type': 'application/json', ...(opts.headers || {}) }, body: opts.body && !isForm && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.endsWith('/login')) { stopIdleWatch(); showLogin(j.idle ? j.error : ''); throw new Error(j.error || '로그인이 필요합니다.'); }
  if (!r.ok) throw new Error(j.error || '요청 실패');
  return j;
}
/* 무활동 1시간 자동 로그아웃: 화면에서 마우스·키보드·터치가 없으면 55분에 알림, 60분에 로그아웃.
   쓰는 중(입력·스크롤)에는 5분마다 서버에 "사용 중" 신호 → 목록만 보고 있어도 끊기지 않음 */
const IDLE_MIN = 60;
let lastInput = Date.now(), lastPing = Date.now(), idleTimer = null, idleWarn = null;
['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((ev) => addEventListener(ev, () => { lastInput = Date.now(); if (idleWarn) { idleWarn.remove(); idleWarn = null; } }, { passive: true, capture: true }));
function startIdleWatch() {
  stopIdleWatch(); lastInput = Date.now(); lastPing = Date.now();
  idleTimer = setInterval(async () => {
    const idle = Date.now() - lastInput;
    if (idle >= IDLE_MIN * 60e3) { stopIdleWatch(); try { await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }); } catch {} return showLogin('1시간 동안 활동이 없어 자동 로그아웃되었습니다. 다시 로그인하세요.'); }
    if (idle >= (IDLE_MIN - 5) * 60e3 && !idleWarn) { idleWarn = h('<div class="toast err" role="alert">5분 뒤 자동 로그아웃됩니다 · 계속 쓰시려면 화면을 아무 곳이나 누르세요</div>'); document.body.appendChild(idleWarn); }
    if (Date.now() - lastPing > 5 * 60e3 && idle < 5 * 60e3) { lastPing = Date.now(); fetch('/api/admin/session', { credentials: 'same-origin' }).catch(() => {}); }
  }, 20e3);
}
function stopIdleWatch() { clearInterval(idleTimer); idleTimer = null; if (idleWarn) { idleWarn.remove(); idleWarn = null; } }
function toast(msg, err) { const t = h(`<div class="toast ${err ? 'err' : ''}">${esc(msg)}</div>`); document.body.appendChild(t); setTimeout(() => t.remove(), Math.max(2600, String(msg).length * 70)); }
window.toast = toast;
/* ===== 엑셀(.xlsx) 다운로드 — 목록에 보이는 검색·필터 결과 그대로 ===== */
let _xlLib;
function loadExcel() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  return (_xlLib ||= new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = '../js/vendor/exceljs.min.js'; sc.onload = () => ok(window.ExcelJS); sc.onerror = () => { _xlLib = null; no(new Error('엑셀 모듈을 불러오지 못했습니다')); }; document.head.appendChild(sc); }));
}
const XL_COLS = {
  members: [['no', '회원번호'], ['status', '상태'], ['createdAt', '가입일시', 'dt'], ['name', '이름'], ['phone', '휴대폰'], ['birth', '생년월일'], ['gender', '성별'], ['email', '이메일'], ['zip', '우편번호'], ['address', '주소'], ['addressDetail', '상세주소'], ['fee', '가입비', 'money'], ['paidAt', '결제일시', 'dt'], ['payMethod', '결제수단'], ['cardName', '카드사'], ['authNum', '승인번호'], ['tid', '거래번호(TID)'], ['moid', '주문번호'], ['usedCount', '사용 구좌'], ['marketing', '마케팅 동의'], ['memo', '메모', 'wrap']],
  inquiries: [['no', '접수번호'], ['createdAt', '신청일시', 'dt'], ['status', '상태'], ['category', '구분'], ['type', '접수 유형'], ['name', '성함'], ['phone', '연락처'], ['product', '관심 상품'], ['region', '지역'], ['message', '문의 내용', 'wrap'], ['source', '유입 경로'], ['manager', '담당자'], ['logs', '상담 이력', 'logs']],
  funerals: [['no', '접수번호'], ['status', '진행'], ['startDate', '시작일'], ['deceased', '고인'], ['chiefMourner', '상주'], ['chiefPhone', '상주 연락처'], ['funeralHall', '장례식장'], ['productName', '상품'], ['customerItems', '고객 정산 항목 합계', 'sum'], ['discount', '할인', 'won'], ['totalAmount', '고객 청구액', 'won'], ['paidAmount', '입금액', 'won'], ['payStatus', '고객 정산'], ['teamItems', '의전팀 지급 합계', 'sum'], ['manager', '담당자'], ['memo', '메모', 'wrap']],
};
const XL_SKIP = ['section', 'readonly', 'image', 'file', 'editor', 'icon', 'list', 'color'];
function xlColumns(cfg, rows) {
  if (XL_COLS[cfg.col]) return XL_COLS[cfg.col].map(([key, label, kind]) => ({ key, label, kind }));
  let fs = []; try { fs = typeof cfg.fields === 'function' ? cfg.fields(rows[0] || {}) : cfg.fields || []; } catch {}
  const cols = [];
  if (rows.some((r) => r.no)) cols.push({ key: 'no', label: '번호' });
  fs.filter((f) => f.key && !XL_SKIP.includes(f.type) && f.inputType !== 'password').forEach((f) => cols.push({ key: f.key, label: f.label, kind: f.type === 'lines' ? 'sum' : f.type === 'money' ? 'won' : f.type === 'switch' ? 'yn' : f.type === 'textarea' ? 'wrap' : f.type === 'datetime' ? 'dt' : '' }));
  if (!cols.some((c) => c.key === 'no') && !fs.length) Object.keys(rows[0] || {}).filter((k) => !['id', 'password', 'logs', 'content'].includes(k)).forEach((k) => cols.push({ key: k, label: k }));
  cols.push({ key: 'createdAt', label: '등록일시', kind: 'dt' });
  return cols;
}
function xlValue(r, c) {
  const v = r[c.key];
  if (c.kind === 'sum') return (v || []).reduce((t, i) => t + lineAmt(i), 0);
  if (c.kind === 'won') return v === '' || v == null ? null : Number(v) || 0;
  if (c.kind === 'yn') return v ? '예' : '아니오';
  if (c.kind === 'dt') { if (!v) return ''; const d = new Date(v); return isNaN(d) ? String(v) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
  if (c.kind === 'logs') return (v || []).map((l) => `[${xlValue({ a: l.at }, { key: 'a', kind: 'dt' })}${l.by ? ' ' + l.by : ''}] ${l.text || ''}`).join('\n');
  if (v == null) return '';
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? x.name || x.label || x.title || JSON.stringify(x) : x)).join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}
function xlSheet(wb, name, cols, rows) {
  const ws = wb.addWorksheet(name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = cols.map((c) => ({ header: c.label, key: c.key, width: c.width || (c.kind === 'wrap' || c.kind === 'logs' ? 46 : c.kind === 'dt' ? 18 : Math.min(30, Math.max(10, c.label.length * 2 + 4))) }));
  rows.forEach((r) => ws.addRow(cols.map((c) => xlValue(r, c))));
  cols.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    if (['won', 'sum', 'num'].includes(c.kind)) col.numFmt = '#,##0';
    col.alignment = { vertical: 'top', wrapText: c.kind === 'wrap' || c.kind === 'logs' };
  });
  const head = ws.getRow(1); head.height = 24;
  head.eachCell((cell) => { cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2425' } }; cell.alignment = { vertical: 'middle', horizontal: 'center' }; });
  if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  return ws;
}
const track = (action, menu, target) => api('/api/admin/track', { method: 'POST', body: { action, menu, target } }).catch(() => {});
async function xlSave(fileTitle, build, count) {
  try {
    toast('엑셀 파일을 만드는 중…');
    const ExcelJS = await loadExcel();
    const wb = new ExcelJS.Workbook(); wb.creator = '3일의약속 관리자'; wb.created = new Date();
    build(wb);
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${fileTitle}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(`${count}건을 엑셀로 내려받았습니다`);
    track('엑셀 다운로드', TITLES[(location.hash.replace(/^#\//, '').split('?')[0]) || 'dashboard'] || '', `${fileTitle}.xlsx (${count}건)`);
  } catch (e) { toast(e.message || '엑셀 다운로드 실패', 1); }
}
const XL_LINE_C = [['_no', '접수번호'], ['_deceased', '고인'], ['_date', '시작일'], ['category', '구분'], ['name', '항목'], ['detail', '내용'], ['qty', '수량', 'num'], ['price', '단가', 'won'], ['_amt', '금액', 'won']].map(([key, label, kind]) => ({ key, label, kind }));
const XL_LINE_T = [['_no', '접수번호'], ['_deceased', '고인'], ['_date', '시작일'], ['type', '구분'], ['name', '항목'], ['payee', '지급 대상'], ['qty', '수량', 'num'], ['price', '단가', 'won'], ['_amt', '금액', 'won'], ['_paid', '지급 여부']].map(([key, label, kind]) => ({ key, label, kind }));
const xlLines = (funs, k) => funs.flatMap((f) => (f[k] || []).map((r) => ({ ...r, _no: f.no, _deceased: f.deceased, _date: f.startDate, _amt: lineAmt(r), _paid: r.paid ? '지급' : '미지급' })));
/* 파일 이름 규칙: 3일의약속_고객명_상품명_장례시작일 */
const fnSafe = (v) => String(v || '').replace(/[\\/:*?"<>|\s]+/g, '').trim();
function funeralFileBase(f) {
  const cus = (CACHE.customers || []).find((c) => c.id === f.customerId);
  return ['3일의약속', fnSafe(cus?.name || f.chiefMourner || f.deceased) || '고객', fnSafe(f.productName) || '상품미정', fnSafe(f.startDate) || '날짜미정'].join('_');
}
function downloadFuneralXlsx(f) {
  f = migrateFuneral({ ...f });
  const cus = (CACHE.customers || []).find((c) => c.id === f.customerId);
  const cs = (f.customerItems || []).reduce((t, r) => t + lineAmt(r), 0), ts = (f.teamItems || []).reduce((t, r) => t + lineAmt(r), 0);
  const info = [['접수번호', f.no], ['고객명', cus?.name || f.chiefMourner], ['고객 연락처', cus?.phone || f.chiefPhone], ['고인', f.deceased], ['상주', f.chiefMourner], ['상주 연락처', f.chiefPhone], ['고인과의 관계', f.relation], ['상품', f.productName], ['장례 시작일', f.startDate], ['발인일', f.endDate], ['장례식장', f.funeralHall], ['장지', f.burialPlace], ['진행 상태', f.status], ['고객 정산 항목 합계', cs, 'won'], ['할인', Number(f.discount) || 0, 'won'], ['고객 청구액', Number(f.totalAmount) || 0, 'won'], ['입금액', Number(f.paidAmount) || 0, 'won'], ['고객 정산 상태', f.payStatus], ['의전팀 지급 합계', ts, 'won'], ['차익 (청구액 − 의전팀 지급)', (Number(f.totalAmount) || 0) - ts, 'won'], ['담당자', f.manager], ['메모', f.memo, 'wrap']]
    .filter(([, v]) => v !== undefined).map(([k, v, kind]) => ({ k, v: v ?? '', kind }));
  return xlSave(funeralFileBase(f), (wb) => {
    const ws = xlSheet(wb, '장례 정보', [{ key: 'k', label: '항목', width: 26 }, { key: 'v', label: '내용', width: 50 }], info);
    info.forEach((r, i) => { const c = ws.getCell(i + 2, 2); if (r.kind === 'won') { c.numFmt = '#,##0'; c.alignment = { horizontal: 'left' }; } if (r.kind === 'wrap') c.alignment = { wrapText: true, vertical: 'top' }; ws.getCell(i + 2, 1).font = { bold: true }; });
    xlSheet(wb, '고객 정산 항목', XL_LINE_C, xlLines([f], 'customerItems'));
    xlSheet(wb, '의전팀 지급 항목', XL_LINE_T, xlLines([f], 'teamItems'));
  }, 1);
}
async function downloadXlsx(cfg, rows, title) {
  if (cfg.xlRows) { try { rows = await cfg.xlRows(rows); } catch (e) { return toast(e.message, 1); } }
  const name = title || cfg.title || ({ inquiries: '상담신청', customers: '고객', funerals: '장례' }[cfg.col]) || cfg.col;
  return xlSave(`3일의약속_${fnSafe(name)}_${new Date().toISOString().slice(0, 10)}`, (wb) => {
    xlSheet(wb, name, xlColumns(cfg, rows), rows);
    if (cfg.col === 'funerals') { xlSheet(wb, '고객 정산 항목', XL_LINE_C, xlLines(rows, 'customerItems')); xlSheet(wb, '의전팀 지급 항목', XL_LINE_T, xlLines(rows, 'teamItems')); }
  }, rows.length);
}
/* 업로드 전 자동 리사이즈·압축: 긴 변 최대 1920px, WebP(미지원 시 JPEG) 82% — 원본이 더 작으면 원본 유지 */
async function optimizeImage(file, max = 1920, quality = 0.82) {
  if (!/^image\/(jpeg|png|webp|bmp)$/.test(file.type)) return file; // gif(움짤)·svg는 그대로
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const r = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * r), hh = Math.round(img.height * r);
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, hh);
  URL.revokeObjectURL(img.src);
  let blob = await new Promise((res) => c.toBlob(res, 'image/webp', quality));
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
  if (!blob || (r === 1 && blob.size >= file.size)) return file;
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + ext, { type: blob.type });
}
/* 본문 이미지 → 1200×750 썸네일 생성·업로드 */
async function makeThumb(url, W = 1200, H = 750) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = asset(url); });
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const r = Math.max(W / img.naturalWidth, H / img.naturalHeight); const w = img.naturalWidth * r, hh = img.naturalHeight * r;
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, (W - w) / 2, (H - hh) / 2, w, hh);
  let blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.82));
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  const fd = new FormData(); fd.append('file', new File([blob], 'thumb.' + (blob.type === 'image/webp' ? 'webp' : 'jpg'), { type: blob.type }));
  return (await api('/api/admin/upload', { method: 'POST', body: fd })).url;
}
/* 이미지 자르기(트리밍): 자른 결과를 새 파일로 올리고 칸에 넣음 (원본 파일은 그대로) */
async function cropInto(inp, f, rec, after) {
  if (!inp.value) return toast('먼저 이미지를 올리세요', 1);
  if (/\.svg($|\?)|^data:image\/svg/i.test(inp.value)) return toast('벡터 이미지(SVG)는 자를 필요가 없습니다', 1);
  try {
    const blob = await openCropper(asset(inp.value), { ratio: rec ? [+rec[1], +rec[2]] : null, title: `이미지 자르기 · ${f.label || ''}` });
    if (!blob) return;
    const ext = blob.type === 'image/png' ? 'png' : 'jpg';
    inp.value = await uploadFile(new File([blob], `crop-${Date.now()}.${ext}`, { type: blob.type }));
    after(); toast('잘라서 저장했습니다 · 아래 저장 버튼을 눌러야 반영됩니다');
  } catch (er) { toast(er.message || '자르지 못했습니다', 1); }
}

async function uploadFile(file) {
  const before = file.size;
  try { file = await optimizeImage(file); } catch {}
  const fd = new FormData(); fd.append('file', file);
  const url = (await api('/api/admin/upload', { method: 'POST', body: fd })).url;
  if (file.size < before * 0.9) toast(`이미지 최적화: ${(before / 1048576).toFixed(1)}MB → ${(file.size / 1024).toFixed(0)}KB`);
  return url;
}

const IC = {
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  menu: '<path d="M4 6h16M4 12h10M4 18h16"/>', layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>', page: '<path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  img: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>', pop: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M3 8h18"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>', tag: '<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  board: '<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>', doc: '<path d="M6 3h9l5 5v13H6z"/><path d="M9 13h7M9 17h7M9 9h3"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', faq: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01"/>',
  inq: '<path d="M4 5h16v11H9l-5 4z"/>', biz: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.4-5 7-5s6.2 1.5 7 5M16 4.5a3.5 3.5 0 010 7M22 20c-.5-2.5-2-4-4-4.6"/>',
  flower: '<circle cx="12" cy="9" r="2.2"/><path d="M12 11.2V21M12 17c-2-2.5-5-2-5-2s1 4 5 4M12 15c2-2.5 5-2 5-2s-1 4-5 4M12 6.8C12 4 9.5 3 9.5 3s-1 3 2.5 3.8M12 6.8C12 4 14.5 3 14.5 3s1 3-2.5 3.8"/>',
  won: '<path d="M4 6l3 12 5-10 5 10 3-12M3 11h18M3 14h18"/>', staff: '<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a7 7 0 0114 0v2M12 11v5"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  hist: '<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', out: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
  ext: '<path d="M14 3h7v7M10 14L21 3M19 14v5a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h5"/>', bars: '<path d="M4 6h16M4 12h16M4 18h16"/>', banner: '<rect x="2" y="7" width="20" height="10" rx="1"/><path d="M6 11h8M6 14h5"/>',
};
const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[n] || IC.doc}</svg>`;
const FRONT_ICONS = ['receipt', 'shield', 'news', 'clock', 'car', 'flower', 'user', 'heart', 'building', 'leaf', 'check', 'phone', 'map', 'card', 'star', 'hand'];

/* ---------------- 오버레이 ---------------- */
function drawer(title, { wide, footer = [] } = {}) {
  const ov = h(`<div class="ov"><div class="drawer ${wide ? 'wide' : ''}"><div class="dh"><h3>${esc(title)}</h3><button class="btn btn-sm" data-x>닫기 ✕</button></div><div class="db"></div><div class="df"></div></div></div>`);
  const close = () => ov.remove();
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  $('[data-x]', ov).onclick = close;
  footer.forEach((b) => $('.df', ov).appendChild(b));
  if (!footer.length) $('.df', ov).remove();
  document.body.appendChild(ov);
  return { ov, body: $('.db', ov), foot: $('.df', ov), close };
}
function dialog(title, bodyHtml, buttons = []) {
  const ov = h(`<div class="ov center"><div class="dialog"><div class="dh"><h3>${esc(title)}</h3><button class="btn btn-sm" data-x>✕</button></div><div class="db">${bodyHtml}</div><div class="df"></div></div></div>`);
  const close = () => ov.remove();
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  $('[data-x]', ov).onclick = close;
  buttons.forEach(([label, cls, fn]) => { const b = h(`<button class="btn ${cls}">${label}</button>`); b.onclick = () => fn(close, ov); $('.df', ov).appendChild(b); });
  document.body.appendChild(ov);
  return { ov, body: $('.db', ov), close };
}
const confirmBox = (msg) => new Promise((res) => dialog('확인', `<p style="white-space:pre-line">${esc(msg)}</p>`, [['취소', '', (c) => { c(); res(false); }], ['확인', 'btn-p', (c) => { c(); res(true); }]]));
const btn = (label, cls, fn) => { const b = h(`<button class="btn ${cls || ''}">${label}</button>`); b.onclick = fn; return b; };

/* ---------------- 폼 엔진 ---------------- */
function buildForm(fields, data = {}, ctx = {}) {
  const el = h('<div class="fg"></div>');
  const getters = {};
  const wrap = (f, inner) => {
    const d = h(`<div class="fld ${f.full || ['textarea', 'list', 'lines', 'editor', 'image', 'icon'].includes(f.type) ? 'full' : ''}"><label>${esc(f.label)}${f.required ? ' <i>*</i>' : ''}</label></div>`);
    d.appendChild(inner);
    if (f.hint) d.appendChild(h(`<p class="hint">${esc(f.hint)}</p>`));
    d.dataset.key = f.key;
    return d;
  };
  for (const f of fields) {
    if (f.type === 'section') { el.appendChild(h(`<div class="full sec-t">${esc(f.label)}</div>`)); continue; }
    if (f.type === 'note') { el.appendChild(h(`<div class="full">${f.html}</div>`)); continue; }
    const v = data[f.key] ?? f.default ?? '';
    let inner;
    switch (f.type) {
      case 'textarea':
        inner = h(`<textarea class="ta" rows="${f.rows || 3}" placeholder="${esc(f.placeholder || '')}"></textarea>`); inner.value = v; getters[f.key] = () => inner.value; break;
      case 'number': case 'money':
        inner = h(`<input class="inp" type="number" step="${f.step || 1}" placeholder="${esc(f.placeholder || '')}">`); inner.value = v === '' ? '' : Number(v); getters[f.key] = () => (inner.value === '' ? '' : Number(inner.value)); break;
      case 'select': {
        const opts = typeof f.options === 'function' ? f.options(data) : f.options;
        inner = h(`<select class="sel">${opts.map((o) => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}">${esc(lab)}</option>`; }).join('')}</select>`);
        inner.value = v; if (inner.value !== String(v) && opts.length) inner.selectedIndex = 0;
        getters[f.key] = () => inner.value; break;
      }
      case 'switch':
        inner = h(`<div class="row"><label class="sw"><input type="checkbox"><span></span></label><span class="hint" style="margin:0">${esc(f.text || '')}</span></div>`);
        $('input', inner).checked = data[f.key] ?? f.default ?? false; getters[f.key] = () => $('input', inner).checked; break;
      case 'perms': {
        const cur = new Set(Array.isArray(data[f.key]) ? data[f.key] : []);
        inner = h(`<div class="perm-box">${ACCESS.MENU_GROUPS.map(([g, items]) => `<div class="perm-g"><label class="perm-h"><input type="checkbox" data-g> ${esc(g)}</label>${items.map(([k, t]) => `<label><input type="checkbox" value="${k}" ${cur.has(k) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`).join('')}
          <div class="perm-acts"><button type="button" class="btn btn-xs" data-all>모두 선택</button><button type="button" class="btn btn-xs" data-none>모두 해제</button></div></div>`);
        const sync = () => $$('.perm-g', inner).forEach((g) => { const cs = $$('input[value]', g); $('[data-g]', g).checked = cs.every((c) => c.checked); $('[data-g]', g).indeterminate = !cs.every((c) => c.checked) && cs.some((c) => c.checked); });
        inner.addEventListener('change', (e) => { if (e.target.matches('[data-g]')) $$('input[value]', e.target.closest('.perm-g')).forEach((c) => (c.checked = e.target.checked)); sync(); });
        $('[data-all]', inner).onclick = () => { $$('input[value]', inner).forEach((c) => (c.checked = true)); sync(); };
        $('[data-none]', inner).onclick = () => { $$('input[value]', inner).forEach((c) => (c.checked = false)); sync(); };
        sync();
        getters[f.key] = () => $$('input[value]:checked', inner).map((c) => c.value); break;
      }
      case 'date': inner = h('<input class="inp" type="date">'); inner.value = v; getters[f.key] = () => inner.value; break;
      case 'datetime': inner = h('<input class="inp" type="datetime-local">'); inner.value = v ? String(v).replace(' ', 'T').slice(0, 16) : ''; getters[f.key] = () => inner.value; break;
      case 'color':
        inner = h(`<div class="color-fld"><input type="color"><input class="inp" style="width:120px"></div>`);
        $('input[type=color]', inner).value = v || '#000000'; $('.inp', inner).value = v;
        $('input[type=color]', inner).oninput = (e) => ($('.inp', inner).value = e.target.value);
        getters[f.key] = () => $('.inp', inner).value; break;
      case 'image': {
        const rec = String(f.size || '').match(/(\d+)\s*[×x]\s*(\d+)/);
        inner = h(`<div class="img-fld"><div class="pv" style="${rec ? `aspect-ratio:${rec[1]}/${rec[2]};height:auto;max-height:110px;width:${Math.min(160, Math.round(110 * rec[1] / rec[2]))}px` : ''}"></div><div class="ctl"><div class="row"><input class="inp" placeholder="이미지 주소 또는 업로드"><button type="button" class="btn">업로드</button><button type="button" class="btn btn-sm" data-crop title="이미지 자르기(트리밍)">✂ 자르기</button><button type="button" class="btn btn-d btn-sm" title="지우기">✕</button></div><input type="file" accept="image/*" hidden>
          ${f.size ? `<p class="hint size-rec">📐 권장 크기 <b>${esc(f.size)}px</b>${f.note ? ` · ${esc(f.note)}` : ''}</p>` : f.note ? `<p class="hint">${esc(f.note)}</p>` : ''}<p class="hint size-now"></p></div></div>`);
        const inp = $('.inp', inner), pv = $('.pv', inner), now = $('.size-now', inner);
        const show = () => {
          pv.style.backgroundImage = inp.value ? `url('${asset(inp.value)}')` : ''; pv.textContent = inp.value ? '' : (f.size || '이미지 없음');
          now.textContent = ''; now.style.color = '';
          if (!inp.value) return;
          if (/\.svg($|\?)|^data:image\/svg/i.test(inp.value)) { now.textContent = '벡터 이미지(SVG) · 어떤 크기에서도 선명합니다 ✓'; now.style.color = 'var(--ok)'; return; }
          const im = new Image();
          im.onload = () => {
            const w = im.naturalWidth, hh = im.naturalHeight;
            if (!w) return;
            let msg = `현재 이미지 ${w}×${hh}px`;
            if (rec && !f.free) {
              const want = rec[1] / rec[2], got = w / hh;
              if (Math.abs(got - want) / want > 0.15) { msg += ` · 권장 비율과 달라 화면에서 위아래 또는 양옆이 잘릴 수 있습니다`; now.style.color = 'var(--warn)'; }
              else if (w < rec[1] * 0.6) { msg += ` · 권장보다 작아 흐릿하게 보일 수 있습니다`; now.style.color = 'var(--warn)'; }
              else { msg += ' ✓'; now.style.color = 'var(--ok)'; }
            }
            now.textContent = msg;
          };
          im.src = asset(inp.value);
        };
        inp.value = v; show(); inp.onchange = show; inp.oninput = show;
        $$('button', inner)[0].onclick = () => $('input[type=file]', inner).click();
        $('[data-crop]', inner).onclick = () => cropInto(inp, f, rec, show);
        $('.btn-d', inner).onclick = () => { inp.value = ''; show(); };
        $('input[type=file]', inner).onchange = async (e) => {
          try {
            inp.value = await uploadFile(e.target.files[0]); show(); toast('업로드 완료');
            // 권장 비율과 많이 다르면 바로 자를지 물어봄
            if (rec && window.IMG_FIT && !/\.svg($|\?)/i.test(inp.value)) {
              const im = await IMG_FIT.loadImage(asset(inp.value)).catch(() => null);
              if (im && Math.abs(im.naturalWidth / im.naturalHeight - rec[1] / rec[2]) / (rec[1] / rec[2]) > 0.08 && confirm(`올린 사진 비율(${im.naturalWidth}×${im.naturalHeight})이 권장 비율(${rec[1]}×${rec[2]})과 다릅니다.\n찌그러지거나 엉뚱한 곳이 잘리지 않게 지금 원하는 부분만 잘라 둘까요?`)) cropInto(inp, f, rec, show);
            }
          } catch (er) { toast(er.message, 1); }
          e.target.value = '';
        };
        getters[f.key] = () => inp.value; break;
      }
      case 'file': {
        inner = h(`<div class="row"><input class="inp" placeholder="파일 주소"><button type="button" class="btn">파일 올리기</button><a class="btn btn-sm" target="_blank">열기</a><input type="file" hidden accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.hwp,.hwpx,.zip"></div>`);
        const inp = $('.inp', inner), op = $('a', inner);
        const sync = () => { op.href = asset(inp.value); op.style.display = inp.value ? '' : 'none'; };
        inp.value = v; sync(); inp.oninput = sync;
        $('button', inner).onclick = () => $('input[type=file]', inner).click();
        $('input[type=file]', inner).onchange = async (e) => { const fd = new FormData(); fd.append('file', e.target.files[0]); try { inp.value = (await api('/api/admin/upload-file', { method: 'POST', body: fd })).url; sync(); toast('파일을 올렸습니다'); } catch (er) { toast(er.message, 1); } };
        getters[f.key] = () => inp.value.trim(); break;
      }
      case 'icon': {
        inner = h(`<div class="icon-pick">${FRONT_ICONS.map((n) => `<button type="button" data-i="${n}" title="${n}">${frontIcon(n)}</button>`).join('')}</div>`);
        let cur = v;
        const mark = () => $$('button', inner).forEach((b) => b.classList.toggle('on', b.dataset.i === cur));
        inner.onclick = (e) => { const b = e.target.closest('button'); if (b) { cur = b.dataset.i; mark(); } }; mark();
        getters[f.key] = () => cur; break;
      }
      case 'list': {
        inner = h('<div class="list-fld"><div class="items"></div><div class="list-add"><button type="button" class="btn btn-sm">＋ 항목 추가</button></div></div>');
        const items = $('.items', inner); const subs = [];
        const add = (val = {}) => {
          const it = h(`<div class="list-item"><div class="li-h"><span class="no"></span><span class="sp"></span><button type="button" class="btn btn-xs" data-m="up">▲</button><button type="button" class="btn btn-xs" data-m="dn">▼</button><button type="button" class="btn btn-xs" data-m="cp">복제</button><button type="button" class="btn btn-xs btn-d" data-m="rm">삭제</button></div></div>`);
          const sub = buildForm(f.fields, val); it.appendChild(sub.el); it._get = sub.get; items.appendChild(it); renum();
          it.querySelector('.li-h').onclick = (e) => {
            const m = e.target.dataset.m; if (!m) return;
            if (m === 'rm') it.remove(); if (m === 'up' && it.previousElementSibling) items.insertBefore(it, it.previousElementSibling);
            if (m === 'dn' && it.nextElementSibling) items.insertBefore(it.nextElementSibling, it); if (m === 'cp') { add(it._get()); items.insertBefore(items.lastElementChild, it.nextElementSibling); }
            renum();
          };
        };
        const renum = () => $$('.list-item', items).forEach((x, i) => ($('.no', x).textContent = `#${i + 1}`));
        (Array.isArray(v) ? v : []).forEach(add);
        $('.list-add button', inner).onclick = () => add({});
        getters[f.key] = () => $$('.list-item', items).map((x) => x._get());
        break;
      }
      case 'lines': {
        // 표 형태 줄 입력: columns [{key,label,type:text|number|money|check|calc,width,calc(row),list}]
        const cols = f.columns;
        inner = h(`<div class="lines"><div class="tw"><table class="t lt"><thead><tr>${cols.map((c) => `<th class="${['money', 'number', 'calc'].includes(c.type) ? 'num' : ''}" style="${c.width ? 'width:' + c.width : ''}">${esc(c.label)}</th>`).join('')}<th style="width:64px"></th></tr></thead><tbody></tbody><tfoot></tfoot></table></div><div class="lines-tools"><button type="button" class="btn btn-sm" data-add>＋ 줄 추가</button></div></div>`);
        const tb = $('tbody', inner), tf = $('tfoot', inner);
        const rowGet = (tr) => Object.fromEntries(cols.filter((c) => c.type !== 'calc').map((c) => { const i = $(`[data-c="${c.key}"]`, tr); return [c.key, c.type === 'check' ? i.checked : ['money', 'number'].includes(c.type) ? (i.value === '' ? 0 : Number(i.value)) : i.value]; }));
        const rows = () => $$('tr', tb).map(rowGet);
        const recalc = () => {
          $$('tr', tb).forEach((tr) => { const r = rowGet(tr); cols.filter((c) => c.type === 'calc').forEach((c) => ($(`[data-c="${c.key}"]`, tr).textContent = won(c.calc(r)))); });
          const all = rows();
          tf.innerHTML = f.footer ? `<tr>${cols.map((c) => `<td class="${c.total ? 'num' : ''}"><b>${c.total ? won(all.reduce((s2, r) => s2 + (c.type === 'calc' ? c.calc(r) : +r[c.key] || 0), 0)) : c.key === cols[0].key ? '합계' : ''}</b></td>`).join('')}<td></td></tr>` : '';
          f.onCalc?.(all, inner);
        };
        const add = (r = {}) => {
          const tr = h(`<tr>${cols.map((c) => c.type === 'calc' ? `<td class="num" data-c="${c.key}"></td>` : c.type === 'check' ? `<td style="text-align:center"><input type="checkbox" data-c="${c.key}" ${r[c.key] ? 'checked' : ''}></td>` : `<td><input class="inp" data-c="${c.key}" ${['money', 'number'].includes(c.type) ? 'type="number" style="text-align:right"' : ''} ${c.list ? `list="${c.list}"` : ''} placeholder="${esc(c.ph || '')}"></td>`).join('')}<td class="acts"><button type="button" class="btn btn-xs" data-up title="위로">▲</button><button type="button" class="btn btn-xs btn-d" data-rm title="삭제">✕</button></td></tr>`);
          cols.forEach((c) => { const i = $(`input[data-c="${c.key}"]:not([type=checkbox])`, tr); if (i) i.value = r[c.key] ?? (c.type === 'number' ? 1 : ''); });
          tb.appendChild(tr); recalc(); return tr;
        };
        tb.addEventListener('input', recalc); tb.addEventListener('change', recalc);
        tb.addEventListener('click', (e) => { const tr = e.target.closest('tr'); if (e.target.closest('[data-rm]')) { tr.remove(); recalc(); } if (e.target.closest('[data-up]') && tr.previousElementSibling) { tb.insertBefore(tr, tr.previousElementSibling); } });
        $('[data-add]', inner).onclick = () => add({});
        (Array.isArray(v) ? v : []).forEach(add); recalc();
        inner._add = add; inner._set = (list) => { tb.innerHTML = ''; list.forEach(add); recalc(); }; inner._rows = rows; inner._recalc = recalc;
        getters[f.key] = rows; break;
      }
      case 'editor': {
        inner = h('<div></div>');
        const ed = new RichEditor(inner, { value: v, upload: uploadFile, onLoadPrev: f.copy ? (e) => copyPicker(e, ctx) : null });
        getters[f.key] = () => ed.getHTML(); ctx.editor = ed; break;
      }
      case 'custom': { const r = f.render(v, data); inner = r.el; getters[f.key] = r.get; break; }
      case 'readonly': inner = h(`<div class="inp" style="background:#faf9f6;display:flex;align-items:center;flex-wrap:wrap;gap:6px;height:auto;min-height:42px">${f.html ? f.render(data) : esc(f.render ? f.render(data) : v)}</div>`); break;
      case 'code': {
        inner = h(`<div class="code-fld"><div class="code-bar">${f.load ? '<button type="button" class="btn btn-xs" data-load>지금 모양을 HTML로 불러오기</button>' : ''}<button type="button" class="btn btn-xs" data-clear>비우기 (원래 틀로)</button><span class="hint" style="margin:0">${esc(f.barHint || '')}</span></div><textarea class="inp code" rows="${f.rows || 14}" spellcheck="false" placeholder="${esc(f.placeholder || '')}"></textarea></div>`);
        const ta = $('textarea', inner); ta.value = v || '';
        ta.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); } });
        if (f.load) $('[data-load]', inner).onclick = () => {
          if (ta.value.trim() && !confirm('지금 쓴 HTML을 지우고 현재 모양으로 다시 불러올까요?')) return;
          const cur = {}; Object.entries(getters).forEach(([k, g]) => { try { cur[k] = g(); } catch { /* */ } });
          ta.value = f.load({ ...data, ...cur }); ta.dispatchEvent(new Event('input'));
        };
        $('[data-clear]', inner).onclick = () => { if (!ta.value.trim() || confirm('이 HTML을 지우면 칸에 입력한 원래 모양으로 돌아갑니다. 지울까요?')) ta.value = ''; };
        getters[f.key] = () => ta.value; break;
      }
      case 'regions': {
        const cur = new Set(f.value || (Array.isArray(v) ? v : []));
        inner = h(`<div class="rg-pick" style="display:grid;gap:8px">${REGION_GROUPS.map(([g, l]) => `<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center"><b style="width:56px;font-size:12.5px;color:var(--muted,#888)">${esc(g)}</b>${l.map((k) => `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" value="${esc(k)}" ${cur.has(k) ? 'checked' : ''}> ${esc(k)}</label>`).join('')}</div>`).join('')}</div>`);
        getters[f.key] = () => $$('input:checked', inner).map((x) => x.value); break;
      }
      case 'checks': {
        const cur = new Set(Array.isArray(v) ? v : []);
        inner = h(`<div class="row" style="flex-wrap:wrap;gap:14px">${f.options.map(([k, t]) => `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" value="${esc(k)}" ${cur.has(k) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`);
        getters[f.key] = () => $$('input:checked', inner).map((x) => x.value); break;
      }
      default:
        // secret: 비밀번호 칸으로 보이지 않게 해서 브라우저(크롬·엣지)가 저장된 로그인 정보를 자동으로 채우지 못하게 함
        inner = h(`<input class="inp" type="${f.secret ? 'text' : f.inputType || 'text'}" placeholder="${esc(f.placeholder || '')}" ${f.maxlength ? `maxlength="${f.maxlength}"` : ''} ${f.noAutofill || f.secret ? `autocomplete="off" name="x-${esc(f.key)}-${Date.now().toString(36)}" data-lpignore="true" data-1p-ignore data-form-type="other" spellcheck="false"` : ''} ${f.secret ? 'style="-webkit-text-security:disc;text-security:disc"' : ''}>`); inner.value = v; getters[f.key] = () => inner.value.trim();
    }
    const node = wrap(f, inner);
    if (f.onChange) inner.addEventListener('change', () => f.onChange(get(), api2));
    el.appendChild(node);
  }
  const get = () => Object.fromEntries(Object.entries(getters).map(([k, g]) => [k, g()]));
  const set = (k, val) => { const n = $(`[data-key="${k}"]`, el); if (!n) return; const i = $('input,select,textarea', n); if (i) { i.value = val; i.dispatchEvent(new Event('input')); } };
  const api2 = { get, set, el };
  return api2;
}
function frontIcon(n) {
  const P = { receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>', news: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M7 8h10M7 12h4M7 16h4M14 12h3v4h-3z"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', car: '<path d="M3 16V11l2.5-5h13L21 11v5M3 16h18v2H3z"/><circle cx="7.5" cy="16" r="1.6"/><circle cx="16.5" cy="16" r="1.6"/>', flower: IC.flower, user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>', heart: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/>', building: '<path d="M4 21V5l8-2v18M12 8h8v13M4 21h16"/>', leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l8-8"/>', check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 10"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>', map: '<path d="M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>', star: IC.star, hand: '<path d="M7 11V6a1.5 1.5 0 013 0v4M10 10V4.5a1.5 1.5 0 013 0V10M13 10V5.5a1.5 1.5 0 013 0V11M16 11V8a1.5 1.5 0 013 0v6a7 7 0 01-7 7h-1a6 6 0 01-5-2.7L3.5 14"/>' };
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${P[n] || P.check}</svg>`;
}

/* ---------------- 이전 문서 불러오기 ---------------- */
async function copyPicker(editor, ctx) {
  const [posts, pages, boards] = await Promise.all([api('/api/admin/posts'), api('/api/admin/pages'), api('/api/admin/boards')]);
  const bn = Object.fromEntries(boards.map((b) => [b.id, b.name]));
  const docs = [...posts.map((p) => ({ ...p, kind: bn[p.boardId] || '게시글' })), ...pages.map((p) => ({ ...p, kind: '페이지' }))]
    .filter((d) => d.id !== ctx.currentId).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  const d = dialog('이전 문서 불러오기', `<div class="toolbar"><input class="inp search" placeholder="제목 검색"><select class="sel" style="width:auto"><option value="">전체</option>${[...new Set(docs.map((x) => x.kind))].map((k) => `<option>${esc(k)}</option>`).join('')}</select></div>
    <div class="pick-list"></div><div class="pick-pv" hidden></div>
    <div style="display:flex;gap:16px;margin-top:12px;flex-wrap:wrap">
      <label><input type="radio" name="mode" value="replace" checked> 현재 내용을 바꾸기</label>
      <label><input type="radio" name="mode" value="insert"> 커서 위치에 끼워넣기</label>
      <label><input type="checkbox" name="title" checked> 제목도 가져오기</label></div>`, [
    ['취소', '', (c) => c()],
    ['가져오기', 'btn-p', (c, ov) => {
      const id = $('input[name=doc]:checked', ov)?.value; if (!id) return toast('문서를 선택하세요', 1);
      const doc = docs.find((x) => x.id === id);
      if ($('input[name=mode]:checked', ov).value === 'replace') editor.setHTML(doc.content || ''); else editor.insertHTML(doc.content || '');
      if ($('input[name=title]', ov).checked && ctx.form) ctx.form.set('title', doc.title + ' (복사)');
      c(); toast('이전 문서 내용을 가져왔습니다.');
    }],
  ]);
  const list = $('.pick-list', d.ov), q = $('.search', d.ov), k = $('select', d.ov), pv = $('.pick-pv', d.ov);
  const draw = () => {
    const rows = docs.filter((x) => (!q.value || x.title.includes(q.value)) && (!k.value || x.kind === k.value));
    list.innerHTML = rows.length ? rows.map((x) => `<label><input type="radio" name="doc" value="${x.id}"><span style="flex:1"><b>${esc(x.title)}</b><br><small>${esc(x.kind)} · ${day(x.updatedAt)}</small></span></label>`).join('') : '<div class="empty">문서가 없습니다.</div>';
  };
  q.oninput = draw; k.onchange = draw; draw();
  list.onchange = (e) => { const doc = docs.find((x) => x.id === e.target.value); pv.hidden = false; pv.innerHTML = doc.content || '(내용 없음)'; };
}

/* ===== 헬스플러스 회원 엑셀 업로드 (서식 샘플 → 작성 → 업로드, 개인정보는 저장 즉시 암호화) ===== */
const MEM_XL = [
  ['no', '회원번호', 12, '비워두면 자동으로 붙습니다. 있는 회원을 고칠 때만 적으세요.'],
  ['name', '이름 (필수)', 12, ''], ['phone', '휴대폰 (필수)', 16, '010-0000-0000'],
  ['birth', '생년월일', 13, '1960-01-01'], ['gender', '성별', 8, '남 / 여'],
  ['email', '이메일', 24, ''], ['zip', '우편번호', 10, ''], ['address', '주소', 34, ''], ['addressDetail', '상세주소', 18, ''],
  ['status', '상태', 10, '정상 / 결제 전 / 해지 / 환불 (비우면 정상)'], ['joinedAt', '가입일', 13, '2026-12-18 (비우면 오늘)'],
  ['fee', '가입비', 11, '100000'], ['payMethod', '결제수단', 11, '카드 / 계좌이체 / 현금'], ['marketing', '마케팅 동의', 11, '예 / 아니오'],
  ['usedCount', '사용한 구좌 수', 11, '0'], ['memo', '메모', 30, ''],
];
async function memberXlsxTemplate() {
  await xlSave('헬스플러스_회원등록_서식', (wb) => {
    const ws = xlSheet(wb, '회원 등록', MEM_XL.map(([key, label, width]) => ({ key, label, width })), []);
    for (let r = 2; r <= 501; r++) {
      ws.getCell(r, 5).dataValidation = { type: 'list', allowBlank: true, formulae: ['"남,여"'] };
      ws.getCell(r, 10).dataValidation = { type: 'list', allowBlank: true, formulae: ['"정상,결제 전,해지,환불"'] };
      ws.getCell(r, 14).dataValidation = { type: 'list', allowBlank: true, formulae: ['"예,아니오"'] };
      [3, 4, 7, 11].forEach((col) => (ws.getCell(r, col).numFmt = '@')); // 0으로 시작하는 번호·날짜가 바뀌지 않게 글자로
    }
    const ex = xlSheet(wb, '작성 예시', MEM_XL.map(([key, label, width]) => ({ key, label, width })), [
      { name: '홍길동', phone: '010-1234-5678', birth: '1958-03-02', gender: '남', email: 'hong@example.com', zip: '04519', address: '서울 중구 세종대로 135', addressDetail: '101호', status: '정상', joinedAt: '2026-12-18', fee: 100000, payMethod: '카드', marketing: '예', usedCount: 0, memo: '예시입니다. 실제 등록은 "회원 등록" 시트에 적으세요.' },
    ]);
    ex.getRow(2).font = { color: { argb: 'FF8A8A8A' }, italic: true };
    const g = wb.addWorksheet('작성 안내'); g.columns = [{ width: 18 }, { width: 70 }];
    g.addRow(['칸', '적는 법']).font = { bold: true };
    MEM_XL.forEach(([, label, , tip]) => g.addRow([label, tip || '']));
    g.addRow([]); g.addRow(['※', '"회원 등록" 시트의 2번째 줄부터 한 사람씩 적고, 관리자 > 헬스플러스 회원 > 엑셀 업로드로 올리세요.']);
    g.addRow(['※', '같은 휴대폰 번호의 회원이 이미 있으면 건너뜁니다. 개인정보는 올리는 즉시 암호화되어 저장됩니다.']);
    g.addRow(['※', '이 파일에는 개인정보가 들어가니 다 올린 뒤에는 컴퓨터에서 지워 주세요.']);
  }, 0);
}
function memberXlsxUp(reload) {
  const go = async (f) => {
    try {
      const ExcelJS = await loadExcel();
      const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
      const ws = wb.getWorksheet('회원 등록') || wb.worksheets.find((w) => !/예시|안내/.test(w.name));
      if (!ws) throw new Error('"회원 등록" 시트를 찾지 못했습니다. 서식 샘플 파일을 써 주세요.');
      const norm = (s) => String(s || '').replace(/\s+/g, '').replace(/\(.*\)/, '');
      const head = {}; ws.getRow(1).eachCell((cell, i) => { const t = norm(cell.text); const hit = MEM_XL.find(([, label]) => norm(label) === t); if (hit) head[hit[0]] = i; });
      if (!head.name || !head.phone) throw new Error('첫 줄에 "이름", "휴대폰" 칸이 없습니다. 서식 샘플 파일을 써 주세요.');
      const pad = (n) => String(n).padStart(2, '0');
      const val = (cell) => { const v = cell.value; if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`; return String(cell.text || '').trim(); };
      const fmtPhone = (s) => { const d = String(s).replace(/\D/g, '').replace(/^10/, '010'); return /^01\d{8,9}$/.test(d) ? d.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3') : String(s).trim(); };
      const fmtDate = (s) => { const d = String(s).replace(/\D/g, ''); return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : String(s).trim(); };
      const rows = [], bad = [];
      ws.eachRow((row, n) => {
        if (n === 1) return;
        const o = { _line: n };
        Object.entries(head).forEach(([k, i]) => { const v = val(row.getCell(i)); if (v) o[k] = v; });
        if (Object.keys(o).length === 1) return; // 빈 줄
        if (o.phone) o.phone = fmtPhone(o.phone);
        if (o.birth) o.birth = fmtDate(o.birth);
        if (o.joinedAt) o.joinedAt = fmtDate(o.joinedAt);
        if (o.zip) o.zip = o.zip.replace(/\D/g, '').padStart(5, '0');
        if (!o.no && (!o.name || !o.phone)) { bad.push(`${n}번째 줄: 이름과 휴대폰을 꼭 적어 주세요`); return; }
        if (o.phone && !/^01\d-\d{3,4}-\d{4}$/.test(o.phone)) { bad.push(`${n}번째 줄: 휴대폰 번호 "${o.phone}" 형식을 확인해 주세요`); return; }
        rows.push(o);
      });
      if (!rows.length) return toast(bad[0] || '올릴 회원이 없습니다. "회원 등록" 시트 2번째 줄부터 적어 주세요.', 1);
      const nNew = rows.filter((r) => !r.no).length, nUpd = rows.length - nNew;
      if (!(await confirmBox(`엑셀에서 ${rows.length}명을 읽었습니다.\n\n· 새 회원: ${nNew}명\n· 회원번호로 수정: ${nUpd}명${bad.length ? `\n\n건너뛸 줄 ${bad.length}개:\n` + bad.slice(0, 6).join('\n') : ''}\n\n개인정보는 저장하는 즉시 암호화됩니다. 올릴까요?`))) return;
      const r = await api('/api/admin/members/import', { method: 'POST', body: { rows } });
      const sk = [...bad, ...r.skipped.map((s) => `${s.line}번째 줄 ${s.name || ''}: ${s.reason}`)];
      if (sk.length) await dialog('업로드 결과', `<p><b>추가 ${r.added}명 · 수정 ${r.updated}명</b> 반영했습니다.</p><p class="hint">건너뛴 줄 ${sk.length}개</p><ul style="margin:6px 0 0;padding-left:18px;max-height:260px;overflow:auto">${sk.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, [['확인', 'btn-p', (cl) => cl()]]);
      else toast(`추가 ${r.added}명 · 수정 ${r.updated}명 반영했습니다`);
      reload();
    } catch (e) { toast(e.message || '엑셀을 읽지 못했습니다', 1); }
  };
  const pickFile = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx'; inp.onchange = () => inp.files[0] && go(inp.files[0]); inp.click(); };
  dialog('회원 엑셀 업로드', `<ol style="margin:0 0 10px;padding-left:20px;line-height:1.9"><li><b>서식 샘플</b>을 내려받습니다.</li><li>"회원 등록" 시트 2번째 줄부터 한 사람씩 적습니다. (이름·휴대폰은 꼭 적기)</li><li><b>파일 선택</b>으로 올리면 회원정보가 저장됩니다.</li></ol>
    <p class="hint" style="margin:0">· 같은 휴대폰 번호의 회원은 건너뜁니다. 있는 회원을 고칠 때는 "회원번호"를 적으세요.<br>· 개인정보는 올리는 즉시 암호화되어 저장되고, 업로드 기록이 활동 기록에 남습니다.<br>· 다 올린 엑셀 파일은 개인정보가 들어 있으니 컴퓨터에서 지워 주세요.</p>`,
    [['서식 샘플 다운받기', '', () => memberXlsxTemplate()], ['파일 선택', 'btn-p', (cl) => { cl(); pickFile(); }]]);
}

/* ===== 의전팀 담당지역 (기사식 표기 · 경기도는 하나로) ===== */
const REGION_GROUPS = [['수도권', ['서울', '인천', '경기도']], ['강원', ['강원']], ['충청', ['대전', '세종', '충북', '충남']], ['호남', ['광주', '전북', '전남']], ['영남', ['부산', '대구', '울산', '경북', '경남']], ['제주', ['제주']]];
const REGIONS = REGION_GROUPS.flatMap(([, l]) => l);
/** 글로 적힌 지역("서울·경기 남부", "인천, 부천")을 목록 이름으로 바꿈 */
function parseRegions(v) {
  // 예전 값(경기남부·경기북부·경기)은 "경기도" 하나로 합침
  const t = (Array.isArray(v) ? v.join(',') : String(v || '')).replace(/\s+/g, '').replace(/부천|수원|성남|용인|안산|안양|화성|평택|시흥|광명|군포|오산|이천|안성|하남|과천|의왕|여주|고양|의정부|파주|남양주|구리|양주|포천|동두천|가평|연천|김포/g, '경기').replace(/경기(도|남부|북부)?/g, '경기도');
  const set = new Set(REGIONS.filter((x) => t.includes(x)));
  // 묶음 이름도 받기: 수도권·충청·호남(전라)·영남(경상)·전국
  const G = { 수도권: REGION_GROUPS[0][1], 충청: REGION_GROUPS[2][1], 호남: REGION_GROUPS[3][1], 전라: REGION_GROUPS[3][1], 영남: REGION_GROUPS[4][1], 경상: REGION_GROUPS[4][1], 전국: REGIONS };
  Object.entries(G).forEach(([k, l]) => { if (t.includes(k)) l.forEach((x) => set.add(x)); });
  return REGIONS.filter((x) => set.has(x));
}
/** 장례 건의 의전팀 이름·팀장 (의전팀 메뉴에서 이름을 바꾸면 지난 건에도 지금 이름으로 보임) */
const teamOf = (f) => { const t = (CACHE.staff || []).find((x) => x.id === f.staffId); return (t && (t.teamName || t.name)) || f.staffTeam || f.staffName || '-'; };
const leadOf = (f) => { const t = (CACHE.staff || []).find((x) => x.id === f.staffId); return (t && t.name) || f.staffName || ''; };
const regionsOf = (r) => parseRegions(Array.isArray(r.regions) && r.regions.length ? r.regions : r.region);
const regionTags = (r) => regionsOf(r).map((x) => `<span class="pill" style="margin:1px 2px 1px 0">${esc(x)}</span>`).join('') || '<span class="hint" style="margin:0">미지정</span>';

/* ===== 의전팀 엑셀 내려받기 · 올리기 ===== */
const STAFF_XL = [['teamName', '의전팀 이름', 16], ['name', '의전팀장 이름 (필수)', 14], ['phone', '연락처', 16], ['regions', '담당지역 (쉼표로 여러 개)', 26], ['license', '자격증', 20], ['status', '상태', 10], ['memo', '메모', 40], ['id', '관리번호 (바꾸지 마세요 · 새 팀은 비워두기)', 26]];
const STAFF_ROLES = ['의전팀장', '부팀장', '입관보조', '접객도우미', '상담사'], STAFF_ST = ['대기', '출동중', '휴무'];
/** 헬스플러스 '결제 전' 회원 → 현장 카드·계좌이체·현금으로 받은 뒤 결제 완료 처리 */
function manualPayDialog(r, reload) {
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const dg = dialog(`${r.no || ''} ${r.nameMask || ''} 수기 결제 처리`, `<p class="hint" style="margin:0 0 14px">홈페이지 결제창이 아니라 <b>전화·현장에서 결제를 받았을 때</b> 씁니다. 처리하면 상태가 <b>정상(결제 완료)</b>으로 바뀝니다.</p>
    <div class="fg"><div class="fld"><label>결제 방법 <i>*</i></label><select class="sel" data-m><option value="">골라 주세요</option><option>카드</option><option>계좌이체</option><option>현금</option><option>기타</option></select></div>
    <div class="fld"><label>받은 금액 <i>*</i></label><input class="inp" data-a inputmode="numeric" value="${esc(String(r.fee || 100000))}"></div>
    <div class="fld"><label>결제일</label><input class="inp" type="date" data-d value="${today}"></div>
    <div class="fld"><label>카드사 (카드일 때)</label><input class="inp" data-c placeholder="신한 / 국민 …"></div>
    <div class="fld"><label>승인번호·입금자명</label><input class="inp" data-n placeholder="카드 승인번호 또는 입금자 이름"></div>
    <div class="fld full"><label>메모</label><input class="inp" data-memo placeholder="예: 12/28 전화 결제, 상담사 김○○"></div>
    <div class="fld full"><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" data-w checked> 가입 안내 문자(회원증서 링크)도 보내기</label><p class="hint" style="margin:4px 0 0">개인정보 금고가 잠겨 있으면 문자는 보내지 않고 결제만 처리합니다.</p></div></div>`, []);
  dg.ov.querySelector('.dialog').style.maxWidth = '640px';
  const q = (k) => $(`[data-${k}]`, dg.body);
  $('.df', dg.ov).append(btn('취소', '', dg.close), btn('결제 완료로 처리', 'btn-p', async () => {
    const body = { method: q('m').value, amount: q('a').value, paidAt: q('d').value, cardName: q('c').value, authNum: q('n').value, memo: q('memo').value, sendWelcome: q('w').checked };
    if (!body.method) return toast('결제 방법을 골라 주세요', 1);
    if (!(await confirmBox(`${r.no || ''} 회원을 ${Number(String(body.amount).replace(/\D/g, '')).toLocaleString('ko-KR')}원 ${body.method} 결제 완료로 처리할까요?`))) return;
    try { const x = await api(`/api/admin/members/${r.id}/manual-pay`, { method: 'POST', body }); toast(x.sent ? '결제 완료로 처리하고 가입 안내 문자를 보냈습니다' : '결제 완료로 처리했습니다'); dg.close(); reload && reload(); } catch (e) { toast(e.message, 1); }
  }));
}
/* ===== 제휴 법인: 처리 내역 · 연결된 법인제휴 상담 ===== */
const PAR_ST = ['협의중', '제휴중', '보류', '종료'];
/** 제휴 법인 포털 계정 (법인마다 기본 1개 · 최대 2개)
 *  아이디 = 사업자등록번호 (두 번째는 -2), 처음 비밀번호 = 사업자등록번호 뒷자리 5자리 */
function partnerAccounts(d) {
  const el = h('<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>포털 계정</h3><span class="sp"></span><a class="hint" href="../partner.html" target="_blank" rel="noopener">제휴 법인 포털 열기 ↗</a></div><div class="card-b"></div></div>');
  const body = $('.card-b', el);
  if (!d || !d.id) { body.innerHTML = '<p class="hint" style="margin:0">먼저 저장하면 담당자 계정을 만들 수 있습니다.</p>'; return el; }
  const biz = String(d.bizNo || '').replace(/\D/g, '');
  const fmtBiz = (v) => String(v).replace(/^(\d{3})(\d{2})(\d{5})(-\d)?$/, '$1-$2-$3$4');
  const draw = async () => {
    let r; try { r = await api(`/api/admin/partners/${d.id}/accounts`); } catch (e) { body.innerHTML = `<p class="hint">${esc(e.message)}</p>`; return; }
    const fmt = (v) => { const t = new Date(v); return v && !isNaN(t) ? `${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, '0')}.${String(t.getDate()).padStart(2, '0')} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` : '아직 없음'; };
    body.innerHTML = `<p class="hint" style="margin:0 0 12px">아이디는 <b>사업자등록번호</b>, 처음 비밀번호는 <b>사업자등록번호 뒷자리 5자리</b>입니다. 처음 들어오면 새 비밀번호로 바꾸게 됩니다.</p>
      ${r.accounts.length ? `<div style="display:grid;gap:10px">${r.accounts.map((a) => `<div data-acc="${esc(a.id)}" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid ${a.resetRequestedAt ? 'var(--warn)' : 'var(--line2)'};background:${a.resetRequestedAt ? 'var(--warn-bg)' : '#fff'};border-radius:10px;padding:10px 12px">
        <div style="flex:1;min-width:200px"><b>${esc(fmtBiz(a.username))}</b> ${a.resetRequestedAt ? pill('초기화 요청', { '초기화 요청': 'warn' }) : ''} ${a.active ? (a.mustChange ? pill('처음 비밀번호', { '처음 비밀번호': '' }) : pill('사용 중', { '사용 중': 'ok' })) : pill('꺼짐', { 꺼짐: '' })}
          <div class="sub">${esc(maskN(a.name) || '담당자 이름 없음')}${a.phone ? ' · ' + esc(maskP(a.phone)) : ''} · 최근 로그인 ${fmt(a.lastLogin)}${a.resetRequestedAt ? ' · 요청 ' + fmt(a.resetRequestedAt) : ''}</div></div>
        ${a.resetRequestedAt ? '<button type="button" class="btn btn-sm btn-p" data-act="reset">승인 (초기화)</button><button type="button" class="btn btn-sm" data-act="deny">거절</button>' : '<button type="button" class="btn btn-sm" data-act="reset">비밀번호 초기화</button>'}
        <button type="button" class="btn btn-sm" data-act="toggle">${a.active ? '끄기' : '켜기'}</button><button type="button" class="btn btn-sm" data-act="del" style="color:var(--bad)">삭제</button></div>`).join('')}</div>` : '<p class="hint" style="margin:0 0 4px">아직 계정이 없습니다. 계정을 만들면 담당자가 로그인해서 제휴 내용을 보고 출동·근조·장례상담·일회용품·장례인력·기타 접수를 할 수 있습니다.</p>'}
      ${r.accounts.length < r.max ? (biz.length === 10 ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center"><span class="hint" style="margin:0">새 아이디 <b>${esc(fmtBiz(r.accounts.some((a) => a.username === biz) ? biz + '-2' : biz))}</b></span><input class="inp" data-n placeholder="담당자 이름" style="width:140px"><input class="inp" data-ph placeholder="담당자 연락처" style="width:160px"><button type="button" class="btn btn-p" data-add>계정 만들기</button></div><p class="hint" style="margin:6px 0 0">법인마다 최대 ${r.max}개 · 지금 ${r.accounts.length}개</p>` : '<p class="hint" style="margin:10px 0 0;color:var(--bad)">계정을 만들려면 아래 법인 정보에 <b>사업자등록번호 10자리</b>를 넣고 저장해 주세요.</p>') : `<p class="hint" style="margin:10px 0 0">법인마다 최대 ${r.max}개까지 만들 수 있습니다 (모두 사용 중).</p>`}`;
    const add = $('[data-add]', body);
    if (add) add.onclick = async () => { try { const x = await api(`/api/admin/partners/${d.id}/accounts`, { method: 'POST', body: { name: $('[data-n]', body).value, phone: $('[data-ph]', body).value } }); toast(`계정을 만들었습니다 · 아이디 ${fmtBiz(x.account.username)} / 처음 비밀번호는 사업자등록번호 뒷자리 5자리`); draw(); } catch (e) { toast(e.message, 1); } };
    $$('[data-acc]', body).forEach((row) => {
      const id = row.dataset.acc, acc = r.accounts.find((a) => a.id === id);
      row.onclick = async (e) => {
        const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
        try {
          if (act === 'reset') { if (!(await confirmBox(`${fmtBiz(acc.username)} 계정의 비밀번호를 사업자등록번호 뒷자리 5자리로 초기화할까요?\n담당자는 들어오면 새 비밀번호로 바꾸게 됩니다.`))) return; await api(`/api/admin/partners/${d.id}/accounts/${id}/reset`, { method: 'POST' }); toast('비밀번호를 초기화했습니다'); refreshPartnerBadge(); }
          if (act === 'deny') { await api(`/api/admin/partners/${d.id}/accounts/${id}/deny`, { method: 'POST' }); refreshPartnerBadge(); }
          if (act === 'toggle') await api(`/api/admin/partners/${d.id}/accounts/${id}`, { method: 'PUT', body: { active: !acc.active } });
          if (act === 'del') { if (!(await confirmBox(`${fmtBiz(acc.username)} 계정을 삭제할까요?`))) return; await api(`/api/admin/partners/${d.id}/accounts/${id}`, { method: 'DELETE' }); refreshPartnerBadge(); }
          draw();
        } catch (er) { toast(er.message, 1); }
      };
    });
  };
  draw();
  return el;
}
/** 왼쪽 메뉴 "제휴 법인 DB" 옆 숫자 = 비밀번호 초기화 요청 수 */
/* 제휴 종료 임박: 제휴중 + 종료일 90일(3개월) 이내 또는 지남 */
const PAR_SOON = 90;
const parLeft = (r) => { if (!r || r.status !== '제휴중' || !/^\d{4}-\d{2}-\d{2}$/.test(r.endDate || '')) return null; const t = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); return Math.round((Date.parse(r.endDate) - Date.parse(t)) / 864e5); };
const parSoon = (r) => { const d = parLeft(r); return d !== null && d <= PAR_SOON; };
const parDday = (d) => (d < 0 ? `종료일 ${-d}일 지남` : d === 0 ? '오늘 종료' : `종료 D-${d}`);
const refreshPartnerBadge = () => { if (ACCESS.can(ME, 'partners')) safeList('partners').then((ps) => paintCnt('partners', ps.reduce((n, x) => n + (Number(x.resetPending) || 0) + (parSoon(x) ? 1 : 0), 0))).catch(() => {}); };
function parEndingBox(slot) {
  safeList('partners').then((ps) => {
    const list = ps.filter(parSoon).map((r) => ({ r, d: parLeft(r) })).sort((a, b) => a.d - b.d);
    if (!list.length) { slot.innerHTML = ''; return; }
    slot.innerHTML = `<section class="par-end" aria-label="제휴 종료 임박"><div class="par-end-h"><h3>제휴 종료 임박</h3><span>종료일 3개월 이내 · <b>${list.length}</b>곳</span><span class="sp"></span><small>재계약 연락 후 종료일을 고치거나 상태를 바꾸면 사라집니다</small></div>
      <ol>${list.map(({ r, d }) => `<li><a href="#/partners?open=${esc(r.id)}"><i class="tl-dot st-${d <= 30 ? 'bad' : 'warn'}"></i><b>${esc(r.name || '')}</b><span class="pe-cat">(${esc(r.no || '')}${r.contactName ? ' · 담당 ' + esc(maskN(r.contactName)) : ''})</span><span class="sp"></span><span class="pe-date">${esc(r.endDate)}</span><em class="${d <= 30 ? 'hot' : ''}">${parDday(d)}</em></a></li>`).join('')}</ol></section>`;
  }).catch(() => {});
}
function partnerHistory(d) {
  const el = h('<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>처리 내역</h3><span class="sp"></span><span class="hint" data-upd></span></div><div class="card-b"></div></div>');
  const body = $('.card-b', el);
  if (!d || !d.id) { body.innerHTML = '<p class="hint" style="margin:0">먼저 저장하면 처리 내역을 남길 수 있습니다.</p>'; return el; }
  const fmt = (v) => { const t = new Date(v); return isNaN(t) ? '' : `${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, '0')}.${String(t.getDate()).padStart(2, '0')} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
  const draw = (logs, upd) => {
    $('[data-upd]', el).textContent = upd ? '최근 업데이트 ' + fmt(upd) : '';
    body.innerHTML = `<div style="display:flex;gap:8px;margin-bottom:14px"><input class="inp" data-in placeholder="통화·미팅·계약 진행 내용을 남기세요" style="flex:1"><button type="button" class="btn btn-p" data-add>남기기</button></div>
      ${(logs || []).length ? `<ol class="memo-list" style="list-style:none;margin:0;padding:0;display:grid;gap:10px">${logs.map((g) => `<li style="border-left:2px solid var(--line2);padding-left:12px"><div class="sub">${esc(fmt(g.at))}${g.by ? ' · ' + esc(g.by) : ''}</div><div style="white-space:pre-line">${esc(g.text)}</div></li>`).join('')}</ol>` : '<p class="hint" style="margin:0">아직 처리 내역이 없습니다.</p>'}
      ${(d.inquiryIds || []).length ? `<p class="hint" style="margin:14px 0 0">연결된 법인제휴 상담 ${d.inquiryIds.length}건 · <a href="#/inquiries">상담신청에서 보기</a></p>` : ''}`;
    const add = async () => { const v = $('[data-in]', body).value.trim(); if (!v) return toast('처리 내용을 써 주세요', 1); try { const r = await api(`/api/admin/partners/${d.id}/log`, { method: 'POST', body: { text: v } }); d.logs = r.logs; d.updatedAt = r.updatedAt; draw(r.logs, r.updatedAt); toast('처리 내역을 남겼습니다'); } catch (e) { toast(e.message, 1); } };
    $('[data-add]', body).onclick = add; $('[data-in]', body).onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } };
  };
  draw(d.logs, d.updatedAt);
  return el;
}
/** 고객 한 사람 상세: 어느 기록에서 열어도 ① 회원정보 → ② 장례 → ③ 상담 순서, 칸은 늘 같은 모양 */
async function personDetail(ref, reload) {
  let d; try { d = await api(`/api/admin/person?type=${encodeURIComponent(ref.type)}&id=${encodeURIComponent(ref.id)}`); } catch (e) { return toast(e.message, 1); }
  const c = d.customer, m = d.members[0];
  const nm = (c && c.name) || (m && m.name) || (d.funerals[0] && d.funerals[0].chiefMourner) || (d.inquiries[0] && d.inquiries[0].name) || '';
  const ph = (c && c.phone) || (m && m.phone) || (d.inquiries[0] && d.inquiries[0].phone) || '';
  const kind = c ? (c.grade === '법인' || c.source === '법인제휴' ? '법인' : m ? '헬플' : '회원') : m ? '헬플' : d.inquiries.some((i) => i.partnerName || i.category === '법인제휴') ? '법인' : '비회원';
  const row = (l, v) => `<div class="pd-r"><span>${l}</span><b>${v || '-'}</b></div>`;
  const sec = (n, title, count, body) => `<section class="pd-s"><h4><i>${n}</i>${title}<em>${count}</em></h4>${body}</section>`;
  const memberBox = c || m ? `<div class="pd-card">${c ? `<div class="pd-h"><b>고객 DB</b>${pill(kind, { 회원: 'info', 비회원: '', 법인: 'acc', 헬플: 'ok' })}<span class="sp"></span><button type="button" class="btn btn-sm" data-pd="cust">고객정보 수정</button></div>
      <div class="pd-grid">${row('고객번호', esc(c.no))}${row('상태', pill(c.status || '-', { 상담중: 'warn', 장례예정: 'acc', 장례중: 'acc', 완료: 'ok', 휴면: '' }))}${row('등급', esc(c.grade))}${row('유입 경로', esc(c.source))}${row('주소·지역', esc(c.address))}${row('관심 상품', esc(c.interest))}</div>${c.memo ? `<p class="pd-memo">${esc(String(c.memo).slice(0, 300))}</p>` : ''}` : ''}
      ${m ? `<div class="pd-h" ${c ? 'style="margin-top:14px"' : ''}><b>헬스플러스</b>${pill(m.status, { 정상: 'ok', '결제 전': 'warn', 해지: 'bad', 환불: 'bad' })}<span class="sp"></span><button type="button" class="btn btn-sm" data-pd="mem">회원 열기</button></div>
      <div class="pd-grid">${row('회원번호', esc(m.no))}${row('가입일', esc(m.joinedAt))}${row('이용 횟수', `${m.usedCount}회`)}${row('상주 연락처', `${m.mournerCount}명 등록`)}</div>` : ''}</div>`
    : `<div class="pd-empty">회원정보가 없습니다 (비회원).${d.inquiries[0] ? ' <button type="button" class="btn btn-sm" data-pd="conv">고객 DB에 등록</button>' : ''}</div>`;
  const funBox = d.funerals.length ? `<div class="pd-list">${d.funerals.map((f) => `<button type="button" class="pd-li" data-fun="${esc(f.id)}">${pill(f.status, ST_FUN)}<b>${esc(f.eventNo || f.no)}</b><span>고인 ${esc(maskN(f.deceased))} · ${esc(f.funeralHall || '장례식장 미정')}</span><span class="sub">${esc(f.startDate)}${f.endDate ? ' ~ ' + esc(f.endDate) : ''}</span><span class="sp"></span><span>${f.totalAmount ? won(f.totalAmount) + '원 · ' + esc(f.payStatus) : ''}</span></button>`).join('')}</div>` : '<div class="pd-empty">장례 이력이 없습니다.</div>';
  const inqBox = d.inquiries.length ? `<div class="pd-list">${d.inquiries.map((i) => `<button type="button" class="pd-li" data-inq="${esc(i.id)}">${pill(i.status, ST_INQ)}<b>${esc(i.no)}</b><span>${esc(i.partnerName || i.category || '')} · ${esc(i.type || '')}</span><span class="sub">${dt(i.createdAt)}</span><span class="sp"></span><span class="sub">메모 ${i.logs}건</span></button>`).join('')}</div>` : '<div class="pd-empty">상담 기록이 없습니다.</div>';
  const dr = drawer(`${maskN(nm) || '고객'} 고객 정보`, { footer: [btn('닫기', '', () => dr.close())] });
  dr.body.innerHTML = `<div class="pd-top"><div><b>${esc(maskN(nm) || '-')}</b> ${pill(kind, { 회원: 'info', 비회원: '', 법인: 'acc', 헬플: 'ok' })}</div><span>${esc(maskP(ph))}</span>${ph && !/\*/.test(ph) ? msgBtns(ph, nm, { label: '고객 DB', to: 'customer' }) : ''}</div>
    ${sec(1, '회원정보', c || m ? '' : '없음', memberBox)}${sec(2, '장례', `${d.funerals.length}건`, funBox)}${sec(3, '상담', `${d.inquiries.length}건`, inqBox)}`;
  dr.body.onclick = async (e) => {
    const t = e.target.closest('[data-pd],[data-fun],[data-inq]'); if (!t) return;
    if (t.dataset.fun) { dr.close(); return go('funerals?open=' + encodeURIComponent(t.dataset.fun)); }
    if (t.dataset.inq) { const all = await api('/api/admin/inquiries'); const rec = all.find((x) => x.id === t.dataset.inq); return rec ? inquiryDetail(rec, () => { reload && reload(); }) : toast('상담 기록을 찾지 못했습니다', 1); }
    if (t.dataset.pd === 'cust') return openForm(R.customers, c, () => { dr.close(); reload && reload(); });
    if (t.dataset.pd === 'mem') { dr.close(); return go('members?open=' + encodeURIComponent(m.id)); }
    if (t.dataset.pd === 'conv') { try { await api(`/api/admin/inquiries/${d.inquiries[0].id}/convert`, { method: 'POST' }); toast('고객 DB에 등록했습니다'); dr.close(); reload && reload(); } catch (er) { toast(er.message, 1); } }
  };
}
/* ===== 고객 DB · 제휴 법인 DB 엑셀 다운로드 · 업로드 (같은 틀) ===== */
const CUS_ST = ['상담중', '장례예정', '장례중', '완료', '휴면'], CUS_GRADE = ['일반', 'VIP', '법인'], CUS_SRC = ['홈페이지', '홈페이지(빠른상담)', '전화', '지인소개', '법인제휴', '병원', '기타'];
const isMaskedV = (v) => /[○*]/.test(String(v || ''));
const XL_CONF = {
  funerals: { file: '장례접수', sheet: '장례접수', unit: '건', who: '행사', nameKey: 'deceased', phoneKey: 'chiefPhone', needPhone: false, importHeader: true,
    cols: [['eventNo', '행사번호', 11], ['isMember', '회원여부', 9], ['memberName', '회원명', 10], ['memberPhone', '회원 연락처', 15], ['memberGrade', '회원등급', 10], ['memberJoinedAt', '회원가입일', 12], ['memberPaidAt', '가입비결제일', 12], ['memberRoute', '가입경로', 10], ['memberRouteDetail', '경로상세', 10], ['memberDiscount', '상례할인', 10],
      ['reporterName', '접수자 이름', 10], ['reporterRelation', '접수자 관계', 10], ['reporterPhone', '접수자 연락처', 15], ['reporterPhone2', '비상연락처', 15],
      ['deceased', '고인명 (필수)', 10], ['relation', '회원과의관계', 10], ['deceasedLocation', '현재위치', 16], ['receivedAt', '접수일시', 16], ['religion', '종교', 12], ['familyRelation', '가족관계', 10], ['deceasedBirth', '생년월일', 12], ['deceasedGender', '성별', 7], ['specialNote', '특이사항', 30],
      ['center', '의전센터', 10], ['manualStaffName', '팀장 이름', 10], ['manualStaffPhone', '팀장 연락처', 15], ['etcNote', '기타', 20], ['proceed', '행사진행여부', 9], ['chiefMourner', '상주', 10], ['chiefPhone', '상주연락처', 15], ['funeralHall', '장례식장', 18],
      ['arrivalAt', '도착일시', 16], ['periodText', '장례기간', 16], ['deathAt', '사망일시', 16], ['encoffinAt', '입관일시', 16], ['burial', '1차장지', 16], ['departAt', '발인일시', 16], ['burial2', '2차장지', 16], ['cremationAt', '화장일시', 16],
      ['altarType', '제단장식', 10], ['altarText', '제단장식 내용', 14], ['burialFacility', '장지시설', 10], ['burialFacilityText', '장지시설 내용', 14], ['applyReason', '상례신청경위', 14], ['cancelReason', '취소사유', 20],
      ['productName', '상품', 14], ['listPrice', '정상가', 12], ['deduction', '공제', 10], ['extraAmount', '추가', 10], ['paidAmount', '결제금액', 12], ['payMethod', '결제방법', 9], ['cardCompany', '카드사', 9], ['payerName', '결제자성함', 10], ['payerPhone', '결제자연락처', 15], ['payApprovedAt', '결제승인일', 12], ['cardApprovalNo', '카드승인번호', 13],
      ['memo', '메모', 30], ['closed', '마감여부', 8], ['status', '진행 상태', 9], ['id', '관리번호 (바꾸지 마세요 · 새 행사는 비워두기)', 26]],
    lists: { status: ['진행 상태', ['접수', '진행중', '완료', '취소']], proceed: ['행사진행여부', ['Y', 'N']], closed: ['마감여부', ['예', '아니오']], deceasedGender: ['성별', ['남성', '여성']], isMember: ['회원여부', ['회원', '비회원']] },
    phones: ['memberPhone', 'reporterPhone', 'reporterPhone2', 'manualStaffPhone', 'chiefPhone', 'payerPhone'], money: ['listPrice', 'deduction', 'extraAmount', 'paidAmount'],
    datetimes: ['receivedAt', 'arrivalAt', 'deathAt', 'encoffinAt', 'departAt', 'cremationAt'], dates: ['deceasedBirth', 'payApprovedAt', 'memberJoinedAt', 'memberPaidAt'],
    pii: ['chiefMourner', 'chiefPhone', 'deceased', 'memberName', 'memberPhone', 'reporterName', 'reporterPhone', 'reporterPhone2', 'payerName', 'payerPhone', 'cardApprovalNo'],
    alias: { eventNo: ['행사 번호'], memberPhone: ['회원연락처', '연락처'], deceased: ['고인', '고인명'], relation: ['관계'], manualStaffName: ['팀장이름', '팀장', '수기입력이름'], manualStaffPhone: ['팀장연락처', '수기입력연락처'], chiefPhone: ['상주 연락처'], productName: ['상품명', '이용상품'], paidAmount: ['결제 금액'], cardApprovalNo: ['승인번호', '카드 승인번호'], status: ['진행', '진행상태'] },
    match: (x, o) => !!o.eventNo && String(x.eventNo || '') === String(o.eventNo),
    prep: (o) => { // 옛 홈페이지 값 → 지금 칸으로
      const st = (CACHE.staff || []).find((t) => o.manualStaffName && (t.name === o.manualStaffName || t.teamName === o.manualStaffName)); if (st) o.staffId = st.id;
      const pr = (CACHE.products || []).find((x) => o.productName && (x.name === o.productName || o.productName.replace(/\s/g, '') === x.name.replace(/\s/g, ''))); if (pr) o.productId = pr.id;
      if (!o.status) o.status = o.closed === '예' ? '완료' : o.proceed === 'N' ? '취소' : (o.proceed === 'Y' ? '진행중' : undefined);
      if (!o.status) delete o.status;
      const day = (v) => String(v || '').slice(0, 10);
      if (!o.startDate && (o.deathAt || o.arrivalAt || o.receivedAt)) o.startDate = day(o.deathAt || o.arrivalAt || o.receivedAt);
      if (!o.endDate && o.departAt) o.endDate = day(o.departAt);
      if (o.isMember === undefined && o.memberName !== undefined) o.isMember = o.memberName ? '회원' : '비회원';
      const lp = Number(o.listPrice) || 0, tot = lp ? lp - (Number(o.deduction) || 0) + (Number(o.extraAmount) || 0) : Number(o.paidAmount) || 0;
      if (tot && o.totalAmount === undefined) o.totalAmount = tot;
      if (o.paidAmount !== undefined && o.paidAmount !== '' && tot) o.payStatus = Number(o.paidAmount) >= tot ? '완납' : Number(o.paidAmount) > 0 ? '부분납' : '미납';
      return o;
    },
    defaults: { status: '접수', payStatus: '미납' }, mask: (x) => `${x.eventNo || ''} ${maskN(x.deceased)}`.trim() },
  customers: { file: '고객DB', sheet: '고객DB', unit: '명', who: '고객', nameKey: 'name', phoneKey: 'phone', needPhone: true,
    cols: [['no', '고객번호', 11], ['name', '이름 (필수)', 12], ['phone', '연락처 (필수)', 16], ['phone2', '보조 연락처', 16], ['email', '이메일', 22], ['address', '주소/지역', 26], ['status', '상태', 10], ['grade', '등급', 8], ['source', '유입 경로', 14], ['interest', '관심 상품', 16], ['tags', '태그 (쉼표로 구분)', 18], ['memo', '메모', 40], ['id', '관리번호 (바꾸지 마세요 · 새 고객은 비워두기)', 26]],
    lists: { status: ['상태', CUS_ST], grade: ['등급', CUS_GRADE], source: ['유입 경로', CUS_SRC] }, phones: ['phone', 'phone2'], pii: ['name', 'phone', 'phone2', 'email', 'address', 'memo'],
    alias: { name: ['이름', '성명', '고객명'], phone: ['연락처', '휴대폰', '전화번호', '휴대전화'], phone2: ['보조연락처'], address: ['주소/지역', '주소', '지역'], memo: ['메모', '비고'] },
    defaults: { status: '상담중', grade: '일반', source: '기타' }, mask: (x) => maskN(x.name) },
  partners: { file: '제휴법인DB', sheet: '제휴법인', unit: '곳', who: '법인', nameKey: 'name', phoneKey: 'contactPhone', needPhone: false,
    cols: [['no', '번호', 9], ['name', '법인 이름 (필수)', 20], ['bizType', '업종·구분', 14], ['bizNo', '사업자등록번호', 16], ['contactName', '담당자 이름', 12], ['contactDept', '부서·직책', 14], ['contactPhone', '담당자 연락처', 16], ['contactEmail', '담당자 이메일', 22], ['status', '제휴 상태', 10], ['startDate', '제휴 시작일', 12], ['endDate', '제휴 종료일', 12], ['benefit', '제휴 혜택', 30], ['terms', '제휴 내용', 40], ['address', '주소', 26], ['homepage', '홈페이지', 22], ['memo', '메모', 30], ['id', '관리번호 (바꾸지 마세요 · 새 법인은 비워두기)', 26]],
    lists: { status: ['제휴 상태', PAR_ST] }, phones: ['contactPhone'], pii: ['contactName', 'contactPhone', 'contactEmail'],
    alias: { name: ['법인명', '법인', '회사명', '회사', '상호'], contactName: ['담당자', '담당자명'], contactPhone: ['연락처', '담당자연락처', '전화번호', '휴대폰'], contactEmail: ['이메일'], status: ['상태'] },
    defaults: { status: '협의중' }, mask: (x) => x.name },
};
async function xlDown(col, template = false) {
  const C = XL_CONF[col]; const rows = template ? [] : await api('/api/admin/' + col);
  if (rows.some((r) => r._locked) && !(await confirmBox('개인정보 금고가 잠겨 있어 이름·연락처가 가려진 채로 받습니다.\n전체를 받으려면 위쪽 "개인정보" 열쇠로 먼저 열어 주세요.\n\n가려진 채로 받을까요?'))) return;
  await xlSave(template ? `3일의약속_${C.file}_서식` : `3일의약속_${C.file}_${new Date().toISOString().slice(0, 10)}`, (wb) => {
    const ws = xlSheet(wb, C.sheet, C.cols.map(([key, label, width]) => ({ key, label, width })), rows.map((r) => { const o = { ...r }; (C.datetimes || []).forEach((k) => { if (o[k]) o[k] = String(o[k]).replace('T', ' ').slice(0, 16); }); return o; }));
    const n = Math.max(rows.length + 200, 300);
    Object.entries(C.lists).forEach(([k, [, L]]) => { const ci = C.cols.findIndex(([x]) => x === k) + 1; for (let r = 2; r <= n; r++) ws.getCell(r, ci).dataValidation = { type: 'list', allowBlank: true, formulae: ['"' + L.join(',') + '"'] }; });
    ws.getColumn(1).font = { color: { argb: 'FF9A9A9A' } }; ws.getColumn(C.cols.length).font = { color: { argb: 'FF9A9A9A' } };
    const g = wb.addWorksheet('작성 안내'); g.columns = [{ width: 90 }];
    [`① 새 ${C.who}은(는) 맨 아래 줄에 적고, "${C.cols[0][1]}"와 "관리번호" 칸은 비워 두세요. 번호는 자동으로 붙습니다.`, '② 있는 줄을 고칠 때는 내용만 바꾸고 "관리번호"는 그대로 두세요.', `③ ${Object.values(C.lists).map(([l]) => l).join('·')}은(는) 칸을 누르면 나오는 목록에서 고르세요.`, '④ 가려진 값(김○○, 010-****-1234)은 올려도 바뀌지 않습니다.', '⑤ 엑셀에서 지운 줄은 삭제되지 않습니다. 삭제는 관리자 화면에서 하세요.']
      .forEach((t) => g.addRow([t]));
    if (C.datetimes) g.addRow(['⑥ 날짜는 2026-12-08, 날짜와 시간은 2026-12-08 08:35 처럼 적습니다. 금액은 숫자만 (쉼표 있어도 됩니다).']);
    if (col === 'funerals') { g.addRow(['⑦ 같은 행사번호가 이미 있으면 그 행사를 고칩니다. 행사번호를 비우면 새 행사로 넣고 번호가 자동으로 붙습니다.']); g.addRow(['⑧ 옛 홈페이지 행사를 옮길 때는 옛 행사번호를 그대로 적어 주세요. 엑셀로 올린 행사에는 고객 안내 문자가 자동으로 나가지 않습니다.']); }
  }, rows.length);
}
function xlUp(col, reload) {
  const C = XL_CONF[col];
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const ExcelJS = await loadExcel();
      const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
      const ws = wb.worksheets.find((w) => w.name === C.sheet) || wb.worksheets.find((w) => w.name !== '작성 안내') || wb.worksheets[0];
      if (!ws) throw new Error('엑셀에 시트가 없습니다.');
      const bare = (x) => String(x || '').replace(/\(.*?\)/g, '').replace(/[\s·]+/g, '');
      const head = {}; ws.getRow(1).eachCell((cell, i) => { const t = bare(cell.text); if (!t) return; const hit = C.cols.find(([k, label]) => t === bare(label)) || C.cols.find(([k]) => (C.alias[k] || []).map(bare).includes(t)); if (hit && !head[hit[0]]) head[hit[0]] = i; });
      const nameLabel = bare(C.cols.find(([k]) => k === C.nameKey)[1]);
      if (!head[C.nameKey] || (C.needPhone && !head[C.phoneKey])) throw new Error(`첫 줄에 "${nameLabel}"${C.needPhone ? '과 "연락처"' : ''} 칸이 있어야 합니다. "엑셀 다운로드"로 받은 파일 양식을 써 주세요.`);
      const cur = await api('/api/admin/' + col);
      const byId = Object.fromEntries(cur.map((x) => [x.id, x]));
      const digits = (v) => String(v || '').replace(/\D/g, '');
      const fmtPhone = (v) => { const d = digits(v); return /^0\d{8,10}$/.test(d) ? d.replace(/^(02|0\d{2})(\d{3,4})(\d{4})$/, '$1-$2-$3') : String(v || '').trim(); };
      const fmtDate = (v) => { const m = String(v || '').match(/(\d{4})[.\-\/년\s]*(\d{1,2})[.\-\/월\s]*(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : String(v || '').trim(); };
      const adds = [], upds = [], warns = []; let same = 0;
      ws.eachRow((row, n) => {
        if (n === 1) return;
        const get = (k) => { if (!head[k]) return undefined; const cell = row.getCell(head[k]); if (cell.value instanceof Date) { const d = cell.value; const p2 = (n) => String(n).padStart(2, '0'); return (C.datetimes || []).includes(k) ? `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}` : d.toISOString().slice(0, 10); } return String(cell.text || '').trim(); };
        const name = get(C.nameKey); if (!name) return;
        const o = {};
        const fmtDT = (v) => { const m = String(v || '').match(/(\d{4})[.\-\/년\s]*(\d{1,2})[.\-\/월\s]*(\d{1,2})[^\d]*(\d{1,2})?[:시\s]*(\d{1,2})?/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}${m[4] ? `T${m[4].padStart(2, '0')}:${(m[5] || '0').padStart(2, '0')}` : ''}` : String(v || '').trim(); };
        C.cols.forEach(([k]) => { if (k === 'id' || (k === 'no' && col !== 'funerals')) return; const v = get(k); if (v === undefined) return; o[k] = C.phones.includes(k) ? fmtPhone(v) : (C.money || []).includes(k) ? (v === '' ? '' : Number(String(v).replace(/[^\d.-]/g, '')) || 0) : (C.datetimes || []).includes(k) ? fmtDT(v) : (/Date$/.test(k) || (C.dates || []).includes(k)) ? fmtDate(v) : v; });
        if (C.prep) C.prep(o);
        Object.entries(C.lists).forEach(([k, [l, L]]) => { if (o[k] && !L.includes(o[k])) { warns.push(`${n}번째 줄: ${l} "${o[k]}" → 목록에 없어 뺐습니다`); delete o[k]; } });
        const id = get('id');
        const ex = (id && byId[id]) || (!id && C.match ? cur.find((x) => C.match(x, o)) : null) || (!id && !C.match ? cur.find((x) => (C.needPhone ? (o[C.phoneKey] && !isMaskedV(o[C.phoneKey]) && !isMaskedV(x[C.phoneKey]) && digits(x[C.phoneKey]) === digits(o[C.phoneKey]) && x[C.nameKey] === name) : x[C.nameKey] === name)) : null);
        if (ex) {
          delete o.no; if (String(o.cardApprovalNo || '').startsWith('●')) delete o.cardApprovalNo;
          C.pii.forEach((k) => { if (isMaskedV(o[k])) delete o[k]; });
          if (ex._locked) C.pii.forEach((k) => delete o[k]);
          const diff = Object.keys(o).filter((k) => String(ex[k] || '') !== String(o[k] || ''));
          if (diff.length) upds.push([ex, Object.fromEntries(diff.map((k) => [k, o[k]]))]); else same++;
        } else {
          if (C.pii.some((k) => isMaskedV(o[k]))) { warns.push(`${n}번째 줄: 가려진 이름·연락처라 새로 넣지 않았습니다`); return; }
          if (C.needPhone && !o[C.phoneKey]) { warns.push(`${n}번째 줄 ${maskN(name)}: 연락처가 없어 건너뜁니다`); return; }
          if (id) warns.push(`${n}번째 줄: 없는 관리번호라 새로 추가합니다`);
          adds.push({ ...C.defaults, ...o, [C.nameKey]: name });
        }
      });
      if (!adds.length && !upds.length) return toast(`바뀐 내용이 없습니다 (그대로 ${same}${C.unit})${warns.length ? ' · ' + warns[0] : ''}`, !!warns.length);
      const msg = `엑셀 내용을 반영할까요?\n\n· 새로 추가: ${adds.length}${C.unit}${adds.length ? ' (' + adds.slice(0, 5).map(C.mask).join(', ') + (adds.length > 5 ? ' …' : '') + ')' : ''}\n· 수정: ${upds.length}${C.unit}${upds.length ? ' (' + upds.slice(0, 5).map(([x]) => C.mask(x)).join(', ') + (upds.length > 5 ? ' …' : '') + ')' : ''}\n· 그대로: ${same}${C.unit}${warns.length ? '\n\n확인할 점\n' + warns.slice(0, 8).join('\n') + (warns.length > 8 ? `\n외 ${warns.length - 8}건` : '') : ''}`;
      if (!(await confirmBox(msg))) return;
      let fail = 0; const errs = [];
      const hdr = C.importHeader ? { 'X-Import': '1' } : {};
      for (const a of adds) { try { await api('/api/admin/' + col, { method: 'POST', body: a, headers: hdr }); } catch (e) { fail++; errs.push(e.message); } }
      for (const [ex, o] of upds) { try { await api(`/api/admin/${col}/${ex.id}`, { method: 'PUT', body: o, headers: hdr }); } catch (e) { fail++; errs.push(e.message); } }
      toast(`반영했습니다: 추가 ${adds.length} · 수정 ${upds.length}${fail ? ` · 실패 ${fail} (${errs[0]})` : ''}`, !!fail);
      reload();
    } catch (e) { toast(e.message || '엑셀을 읽지 못했습니다', 1); }
  };
  inp.click();
}
async function staffXlsxDown() {
  const rows = await api('/api/admin/staff');
  await xlSave(`3일의약속_의전팀_${new Date().toISOString().slice(0, 10)}`, (wb) => {
    const ws = xlSheet(wb, '의전팀', STAFF_XL.map(([key, label, width]) => ({ key, label, width })), rows.map((r) => ({ ...r, regions: regionsOf(r).join(', ') })));
    // 직책·상태는 목록에서 고르게 (엑셀에서 칸을 누르면 화살표가 나옴)
    for (let r = 2; r <= Math.max(rows.length + 200, 300); r++) {
      ws.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: ['"' + STAFF_ROLES.join(',') + '"'] };
      ws.getCell(r, 6).dataValidation = { type: 'list', allowBlank: true, formulae: ['"' + STAFF_ST.join(',') + '"'] };
    }
    ws.getColumn(8).font = { color: { argb: 'FF9A9A9A' } };
    const g = wb.addWorksheet('작성 안내');
    g.columns = [{ width: 90 }];
    ['① 새 팀은 맨 아래 줄에 팀 이름·팀장 이름부터 적고, "관리번호" 칸은 비워 두세요.', '② 있는 팀을 고칠 때는 그 줄의 내용만 바꾸고 "관리번호"는 그대로 두세요.', '③ 담당지역은 쉼표로 여러 개 적습니다. 쓸 수 있는 이름: ' + REGIONS.join(', '), '④ 상태 칸을 누르면 고를 수 있는 목록이 나옵니다.', '⑤ 다 고쳤으면 저장한 뒤 관리자 > 의전팀 > "엑셀 업로드"로 올리세요.', '※ 엑셀에서 줄을 지워도 관리자에서는 삭제되지 않습니다. 삭제는 관리자 화면에서 하세요.']
      .forEach((t) => g.addRow([t]));
  }, rows.length);
}
async function staffXlsxUp(reload) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const ExcelJS = await loadExcel();
      const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
      const ws = wb.worksheets.find((w) => w.name === '의전팀' || w.name === '의전팀장') || wb.worksheets[0];
      if (!ws) throw new Error('엑셀에 시트가 없습니다.');
      // 첫 줄 제목으로 칸 찾기 (순서가 바뀌어도 됨). 괄호 설명은 빼고 비교, 같은 이름이 먼저 · "의전팀"과 "의전팀장"이 섞이지 않게
      const bare = (x) => String(x || '').replace(/\(.*?\)/g, '').replace(/\s+/g, '');
      const head = {}; ws.getRow(1).eachCell((cell, i) => { const t = bare(cell.text); if (!t) return; const hit = STAFF_XL.find(([, label]) => t === bare(label)) || STAFF_XL.find(([key, label]) => key !== 'teamName' && t.startsWith(bare(label))); if (hit && !head[hit[0]]) head[hit[0]] = i; });
      if (!head.name) throw new Error('첫 줄에 "의전팀장 이름" 칸이 없습니다. "엑셀 다운로드"로 받은 파일 양식을 써 주세요.');
      const cur = await api('/api/admin/staff');
      const byId = Object.fromEntries(cur.map((x) => [x.id, x]));
      const digits = (s) => String(s || '').replace(/\D/g, '');
      const fmtPhone = (s) => { const d = digits(s); return /^0\d{8,10}$/.test(d) ? d.replace(/^(02|0\d{2})(\d{3,4})(\d{4})$/, '$1-$2-$3') : String(s || '').trim(); };
      const adds = [], upds = [], warns = []; let same = 0;
      ws.eachRow((row, n) => {
        if (n === 1) return;
        const get = (k) => (head[k] ? String(row.getCell(head[k]).text || '').trim() : undefined);
        const name = get('name'); if (!name) return;
        const o = { name };
        ['teamName', 'phone', 'regions', 'license', 'status', 'memo'].forEach((k) => { const v = get(k); if (v !== undefined) o[k] = k === 'phone' ? fmtPhone(v) : k === 'regions' ? parseRegions(v) : v; });
        if (head.regions) { const raw = get('regions') || ''; const bad = raw.split(/[,·\/]/).map((x) => x.trim()).filter((x) => x && !parseRegions(x).length); if (bad.length) warns.push(`${n}번째 줄 ${name}: 담당지역 "${bad.join(', ')}" → 목록에 없어 뺐습니다`); }
        if (o.status && !STAFF_ST.includes(o.status)) { warns.push(`${n}번째 줄 ${name}: 상태 "${o.status}" → 목록에 없어 그대로 둡니다`); delete o.status; }
        const id = get('id');
        // 관리번호가 없으면 이름+연락처가 같은 사람을 찾아 중복 등록을 막음
        const ex = (id && byId[id]) || (!id && o.phone ? cur.find((x) => x.name === name && digits(x.phone) === digits(o.phone)) : null);
        if (ex) { const diff = Object.keys(o).some((k) => (k === 'regions' ? regionsOf(ex).join() !== o.regions.join() : String(ex[k] || '') !== String(o[k] || ''))); if (diff) upds.push([ex, o]); else same++; }
        else { if (id) warns.push(`${n}번째 줄 ${name}: 관리번호가 없는 번호라 새 팀으로 추가합니다`); adds.push({ role: '의전팀장', status: '대기', ...o }); }
      });
      if (!adds.length && !upds.length) return toast(`바뀐 내용이 없습니다 (그대로 ${same}팀)`);
      const msg = `엑셀 내용을 반영할까요?\n\n· 새로 추가: ${adds.length}팀${adds.length ? ' (' + adds.slice(0, 5).map((x) => x.name).join(', ') + (adds.length > 5 ? ' …' : '') + ')' : ''}\n· 수정: ${upds.length}팀${upds.length ? ' (' + upds.slice(0, 5).map(([x]) => x.name).join(', ') + (upds.length > 5 ? ' …' : '') + ')' : ''}\n· 그대로: ${same}팀${warns.length ? '\n\n확인할 점:\n' + warns.slice(0, 6).join('\n') : ''}`;
      if (!(await confirmBox(msg))) return;
      let ok = 0, fail = 0;
      for (const a of adds) { try { await api('/api/admin/staff', { method: 'POST', body: a }); ok++; } catch { fail++; } }
      for (const [ex, o] of upds) { try { await api('/api/admin/staff/' + ex.id, { method: 'PUT', body: o }); ok++; } catch { fail++; } }
      toast(`반영했습니다: 추가 ${adds.length} · 수정 ${upds.length}${fail ? ` · 실패 ${fail}` : ''}`, !!fail);
      reload();
    } catch (e) { toast(e.message || '엑셀을 읽지 못했습니다', 1); }
  };
  inp.click();
}

/* ---------------- 목록 엔진 ---------------- */
/** 목록·타임라인용 이름 가리기: 홍길동→홍○동, 김철→김○, 남궁민수→남○○수 (이미 가려진 값은 그대로) */
const maskN = (n = '') => { n = String(n || '').trim(); if (!n || /[○*]/.test(n)) return n; const c = [...n]; if (c.length <= 1) return n; if (c.length === 2) return c[0] + '○'; return c[0] + '○'.repeat(c.length - 2) + c[c.length - 1]; };
const maskP = (p = '') => String(p).replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');
const pill = (v, map = {}) => `<span class="pill ${map[v] || ''}">${esc(v || '-')}</span>`;
const ST_INQ = { 접수: 'bad', 상담중: 'warn', 상담완료: 'info', 장례예정: 'acc', 장례중: 'acc', 완료: 'ok', 보류: '', 취소: '' };
const ST_CUS = { 상담중: 'warn', 장례예정: 'acc', 장례중: 'acc', 완료: 'ok', 휴면: '' };
const ST_FUN = { 접수: 'warn', 진행중: 'acc', 완료: 'ok', 취소: '' };
const ST_PAY = { 미납: 'bad', 부분납: 'warn', 완납: 'ok' };

async function listScreen(root, cfg) {
  let rows = [], page = 1, lastList = [];
  const per = cfg.per || 20;
  root.innerHTML = '';
  if (cfg.desc) root.appendChild(h(`<p class="desc">${cfg.desc}</p>`));
  if (cfg.top) { const slot = h('<div class="list-top"></div>'); root.appendChild(slot); setTimeout(() => cfg.top(slot, () => reload())); }
  const tb = h(`<div class="toolbar"><input class="inp search" placeholder="검색 (${esc((cfg.searchLabel || '이름, 제목'))})">${(cfg.filters || []).map((f) => `<select class="sel" data-f="${f.key}"><option value="">${esc(f.label)} 전체</option>${(typeof f.options === 'function' ? f.options() : f.options).map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}">${esc(l)}</option>`; }).join('')}</select>`).join('')}<span class="sp"></span></div>`);
  if (cfg.csv) tb.appendChild(btn(cfg.bulkActions ? '전체 엑셀' : '엑셀 다운로드', '', () => downloadXlsx(cfg, lastList)));
  (cfg.tools || []).forEach((t) => tb.appendChild(btn(t.label, t.cls, () => t.fn(reload))));
  if (cfg.fields && cfg.create !== false) tb.appendChild(btn('＋ 새로 등록', 'btn-p', () => openForm(cfg, null, reload)));
  const tline = cfg.timeline ? h('<div class="tl-card" aria-label="최근 1시간"></div>') : null;
  const updTl = () => { if (tline) tline.innerHTML = cfg.timeline(rows); };
  if (tline) { window.__tlMore = false; tline.addEventListener('click', (e) => { if (!e.target.closest('[data-tl-more]')) return; window.__tlMore = !window.__tlMore; updTl(); }); root.appendChild(tline); const tk = setInterval(() => { if (!tline.isConnected) return clearInterval(tk); updTl(); }, 60000); }
  const board = cfg.statusBoard ? h('<div class="st-board" role="group" aria-label="상태별 건수"></div>') : null;
  const updBoard = () => {
    if (!board) return; const sb = cfg.statusBoard, fs = $(`[data-f="${sb.key}"]`, tb), cur = fs ? fs.value : '';
    const base = rows.filter((r) => !tabBar || tab === '' || String(r[cfg.tabs.key]) === tab);
    board.innerHTML = [['', '전체'], ...sb.items.map((v) => [v, v])].map(([v, l]) => `<button type="button" class="st-c ${v ? 'st-' + (sb.tone?.[v] || '') : ''} ${cur === v ? 'on' : ''}" data-st="${esc(v)}" aria-pressed="${cur === v}"><small>${esc(l)}</small><strong>${v ? base.filter((r) => String(r[sb.key]) === v).length : base.length}<em>건</em></strong></button>`).join('');
  };
  if (board) { root.appendChild(board); board.onclick = (e) => { const b = e.target.closest('[data-st]'); if (!b) return; const fs = $(`[data-f="${cfg.statusBoard.key}"]`, tb); if (!fs) return; fs.value = fs.value === b.dataset.st ? '' : b.dataset.st; page = 1; draw(); }; }
  root.appendChild(tb);
  // 탭 (예: 게시판별) — 항목이 새로 생기면 탭도 자동으로 생김
  let tab = '';
  const tabBar = cfg.tabs ? h('<div class="list-tabs" role="tablist"></div>') : null;
  if (tabBar) root.appendChild(tabBar);
  const tabOpts = () => (cfg.tabs ? cfg.tabs.options() : []);
  const paintTabs = () => {
    if (!tabBar) return;
    const opts = tabOpts();
    if (!opts.some(([v]) => v === tab)) tab = (cfg.filterPreset && opts.some(([v]) => v === cfg.filterPreset[cfg.tabs.key]) ? cfg.filterPreset[cfg.tabs.key] : opts[0]?.[0]) || '';
    cfg.tabs.onChange?.(tab);
    tabBar.innerHTML = opts.map(([v, l]) => `<button type="button" role="tab" aria-selected="${v === tab}" class="${v === tab ? 'on' : ''}" data-tab="${esc(v)}">${esc(l)} <em>${v === '' ? rows.length : rows.filter((r) => String(r[cfg.tabs.key]) === v).length}</em></button>`).join('') || '<span class="hint">먼저 항목을 만들어 주세요.</span>';
  };
  if (tabBar) tabBar.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; page = 1; sel.clear(); paintTabs(); draw(); };
  const sel = new Set();
  const bulkBtn = cfg.bulkDelete ? btn('선택 삭제', 'btn-d', async () => {
    const ids = [...sel].filter((id) => rows.some((r) => r.id === id));
    if (!ids.length) return toast('삭제할 글을 체크해 주세요', 1);
    if (!(await confirmBox(`체크한 ${ids.length}건을 삭제할까요?\n삭제 후에는 되돌릴 수 없습니다.`))) return;
    let ok = 0; for (const id of ids) { try { await api(`/api/admin/${cfg.col}/${id}`, { method: 'DELETE' }); ok++; } catch {} }
    sel.clear(); toast(`${ok}건을 삭제했습니다`); reload();
  }) : null;
  if (bulkBtn && !cfg.bulkActions) { bulkBtn.disabled = true; tb.insertBefore(bulkBtn, $('.sp', tb).nextSibling); }
  // 체크한 항목에 할 일 (엑셀·정산서 등) — 왼쪽 체크칸으로 고른 뒤 상단 버튼으로 실행
  const bulkActs = (cfg.bulkActions || []).map((a) => { const b = btn(a.label, a.cls || '', async () => { const picked = rows.filter((r) => sel.has(r.id)); if (!picked.length) return toast('먼저 왼쪽 칸을 체크해 주세요', 1); if (a.single && picked.length > 1) return toast(`${a.label}는 한 건씩 체크해 주세요`, 1); await a.fn(picked, reload); }); b.disabled = true; b.dataset.bulk = a.label; return b; });
  if (bulkActs.length) { const grp = h('<div class="bulk-bar" hidden><b class="bulk-n"></b><span class="bulk-sep"></span></div>'); bulkActs.forEach((b) => grp.appendChild(b)); if (bulkBtn) { bulkBtn.textContent = '삭제'; grp.appendChild(bulkBtn); } const clr = h('<button type="button" class="bulk-clear">선택 해제</button>'); clr.onclick = () => { sel.clear(); draw(); }; grp.appendChild(clr); root.appendChild(grp); }
  const card = h('<div class="card"><div class="tw"><table class="t"><thead></thead><tbody></tbody></table></div><div class="toolbar" style="padding:12px 16px;margin:0"><span class="cnt hint" style="margin:0"></span><span class="sp"></span><span class="pg"></span></div></div>');
  root.appendChild(card);
  if (cfg.filterPreset) Object.entries(cfg.filterPreset).forEach(([k, v]) => { const s = $(`[data-f="${k}"]`, tb); if (s) s.value = v; });

  const cols = cfg.columns;
  const ck = !!(cfg.bulkDelete || cfg.bulkActions);
  const hasActs = !!((cfg.rowActions || []).length || cfg.copy || cfg.del !== false);
  $('thead', card).innerHTML = `<tr>${ck ? '<th class="ck"><input type="checkbox" data-ckall aria-label="이 쪽 전체 선택"></th>' : ''}${cols.map((c) => `<th class="${c.num ? 'num' : ''}">${esc(c.label)}</th>`).join('')}${hasActs ? '<th></th>' : ''}</tr>`;
  const syncSel = () => { if (!ck) return; const boxes = $$('[data-ck]', card); const all = $('[data-ckall]', card); all.checked = boxes.length > 0 && boxes.every((b) => b.checked); all.indeterminate = !all.checked && boxes.some((b) => b.checked); if (bulkActs.length) { const bar = $('.bulk-bar', root); bar.hidden = !sel.size; $('.bulk-n', bar).textContent = `${sel.size}건 선택됨`; bulkActs.forEach((b) => { b.disabled = !sel.size; }); if (bulkBtn) bulkBtn.disabled = !sel.size; } else if (bulkBtn) { bulkBtn.disabled = !sel.size; bulkBtn.textContent = sel.size ? `선택 삭제 (${sel.size})` : '선택 삭제'; } };
  const draw = () => {
    updBoard(); updTl();
    const q = $('.search', tb).value.trim();
    const fs = $$('[data-f]', tb).filter((s) => s.value);
    let list = rows.filter((r) => (!tabBar || tab === '' || String(r[cfg.tabs.key]) === tab) && (!q || (cfg.search || ['name', 'title']).some((k) => String(r[k] ?? '').includes(q))) && fs.every((s) => { const fd = (cfg.filters || []).find((x) => x.key === s.dataset.f); return fd && fd.match ? fd.match(r, s.value) : String(r[s.dataset.f]) === s.value; }));
    if (cfg.sort) list.sort(cfg.sort);
    lastList = list;
    const pages = Math.max(1, Math.ceil(list.length / per)); page = Math.min(page, pages);
    const view = list.slice((page - 1) * per, page * per);
    $('tbody', card).innerHTML = view.length ? view.map((r) => `<tr data-id="${r.id}" class="${cfg.fields || cfg.onRow ? 'click' : ''}">${ck ? `<td class="ck"><input type="checkbox" data-ck ${sel.has(r.id) ? 'checked' : ''} aria-label="선택"></td>` : ''}${cols.map((c) => `<td class="${c.num ? 'num' : ''}">${c.toggle ? `<label class="sw" data-tg="${c.key}"><input type="checkbox" ${r[c.key] ? 'checked' : ''}><span></span></label>` : c.render ? c.render(r) : esc(r[c.key] ?? '')}</td>`).join('')}
      ${hasActs ? `<td class="acts">${(cfg.rowActions || []).filter((a) => !a.hidden && (!a.show || a.show(r))).map((a) => `<button class="btn btn-xs ${a.cls || ''}" data-ra="${a.key}">${a.label}</button>`).join('')}${cfg.copy ? '<button class="btn btn-xs" data-act="copy">복제</button>' : ''}${cfg.del !== false ? '<button class="btn btn-xs btn-d" data-act="del">삭제</button>' : ''}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${cols.length + (hasActs ? 1 : 0) + (ck ? 1 : 0)}" class="empty">${q || fs.length ? '검색 결과가 없습니다.' : '등록된 항목이 없습니다.'}</td></tr>`;
    $('.cnt', card).textContent = `총 ${list.length}건`;
    $('.pg', card).innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `<button class="btn btn-xs ${i + 1 === page ? 'btn-p' : ''}" data-pg="${i + 1}">${i + 1}</button>`).join(' ') : '';
    syncSel();
  };
  const reload = async () => { rows = await api('/api/admin/' + cfg.col); if (cfg.transform) rows = cfg.transform(rows); if (cfg.enrich) rows = await cfg.enrich(rows).catch(() => rows); paintTabs(); draw(); cfg.onLoad?.(rows);
    // 다른 화면에서 '#/메뉴?open=아이디'로 넘어오면 그 기록의 상세를 바로 엶
    const openId = new URLSearchParams(location.hash.split('?')[1] || '').get('open');
    if (openId) { history.replaceState(null, '', location.hash.split('?')[0]); const r = rows.find((x) => x.id === openId); if (r) { if (cfg.onRow) cfg.onRow(r, reload); else if (cfg.fields) openForm(cfg, r, reload); } else toast('해당 기록을 찾지 못했습니다', 1); }
  };
  if (ck) card.addEventListener('change', (e) => {
    if (e.target.matches('[data-ckall]')) { $$('[data-ck]', card).forEach((b) => { b.checked = e.target.checked; const id = b.closest('tr').dataset.id; e.target.checked ? sel.add(id) : sel.delete(id); }); return syncSel(); }
    if (e.target.matches('[data-ck]')) { const id = e.target.closest('tr').dataset.id; e.target.checked ? sel.add(id) : sel.delete(id); syncSel(); }
  });
  $('.search', tb).oninput = () => { page = 1; draw(); };
  $$('[data-f]', tb).forEach((s) => (s.onchange = () => { page = 1; draw(); }));
  card.addEventListener('click', async (e) => {
    const pg = e.target.closest('[data-pg]'); if (pg) { page = +pg.dataset.pg; return draw(); }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const r = rows.find((x) => x.id === tr.dataset.id);
    const tg = e.target.closest('[data-tg]');
    if (tg) { if (e.target.tagName !== 'INPUT') return; await api(`/api/admin/${cfg.col}/${r.id}`, { method: 'PUT', body: { [tg.dataset.tg]: e.target.checked } }); r[tg.dataset.tg] = e.target.checked; toast(e.target.checked ? '노출로 변경했습니다' : '숨김으로 변경했습니다'); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'del' && r._x) return toast('상담·헬스플러스 기록은 그 화면에서 지워 주세요', 1);
    if (act === 'del') { if (await confirmBox(`'${r.title || r.name || r.question || r.label || r.no}' 항목을 삭제할까요?\n삭제 후에는 되돌릴 수 없습니다.`)) { await api(`/api/admin/${cfg.col}/${r.id}`, { method: 'DELETE' }); toast('삭제했습니다'); reload(); } return; }
    if (act === 'copy') { const { id, createdAt, updatedAt, ...rest } = r; const c = cfg.copyTransform ? cfg.copyTransform(rest) : { ...rest, title: rest.title ? rest.title + ' (복사본)' : rest.title, name: rest.name && !rest.title ? rest.name + ' (복사본)' : rest.name, visible: false, active: false }; await api('/api/admin/' + cfg.col, { method: 'POST', body: c }); toast('복제했습니다. 숨김 상태로 만들어졌습니다.'); return reload(); }
    const ra = e.target.closest('[data-ra]'); if (ra) return cfg.rowActions.find((a) => a.key === ra.dataset.ra).fn(r, reload);
    if (e.target.closest('a,button,input,label,td.ck')) return;
    if (cfg.onRow) return cfg.onRow(r, reload);
    if (cfg.fields) openForm(cfg, r, reload);
  });
  await reload();
  return { reload };
}

async function openForm(cfg, item, after) {
  if (item && cfg.loadItem) { try { item = await cfg.loadItem(item); } catch (e) { toast(e.message, 1); } }
  const isNew = !item;
  const data = isNew ? { ...(typeof cfg.defaults === 'function' ? cfg.defaults() : cfg.defaults || {}) } : { ...item };
  const ctx = { currentId: item?.id };
  const save = btn(isNew ? '등록' : '저장', 'btn-p', async () => {
    let body = form.get();
    const miss = fields.find((f) => f.required && (body[f.key] === '' || body[f.key] == null));
    if (miss) return toast(`${miss.label}을(를) 입력하세요`, 1);
    if (cfg.beforeSave) { body = await cfg.beforeSave(body, item); if (!body) return; }
    try {
      const saved = isNew ? await api('/api/admin/' + cfg.col, { method: 'POST', body }) : await api(`/api/admin/${cfg.col}/${item.id}`, { method: 'PUT', body });
      await cfg.afterSave?.(saved, body, isNew);
      toast(isNew ? '등록했습니다' : '저장했습니다'); d.close(); after?.();
    } catch (e) { toast(e.message, 1); }
  });
  const d = drawer((isNew ? '새 ' : '') + cfg.title + (isNew ? ' 등록' : ' 수정'), { wide: cfg.wide, footer: [btn('취소', '', () => d.close()), save] });
  const fields = typeof cfg.fields === 'function' ? cfg.fields(data) : cfg.fields;
  const form = buildForm(fields, data, ctx);
  ctx.form = form;
  if (cfg.formTop) d.body.appendChild(cfg.formTop(data));
  d.body.appendChild(form.el);
  cfg.onFormReady?.(form, data, d);
}

/* ---------------- 리소스 정의 ---------------- */
let CACHE = {};
const safeList = (c) => (ACCESS.allowed(ME, 'GET', '/api/admin/' + c) ? api('/api/admin/' + c).catch(() => []) : Promise.resolve([]));
const loadRefs = async () => { [CACHE.boards, CACHE.products, CACHE.staff, CACHE.customers, CACHE.extras, CACHE.pages] = await Promise.all(['boards', 'products', 'staff', 'customers', 'extras', 'pages'].map(safeList)); };
const dateIn = (r) => (!r.startDate && !r.endDate ? '상시' : `${r.startDate || '∞'} ~ ${r.endDate || '∞'}`);

const R = {
  banners: {
    col: 'banners', title: '배너', copy: true, wide: true, search: ['title', 'subtitle'],
    desc: '메인 슬라이드, <b>상단 공지배너</b>(홈페이지 맨 위 한 줄 공지), 중간 띠배너를 관리합니다. 노출 스위치와 기간으로 표시를 제어하세요. 상단 공지배너는 노출 중인 것 중 <b>순서가 가장 앞선 1개</b>만 보입니다.',
    filters: [{ key: 'position', label: '위치', options: [['main', '메인 슬라이드'], ['top', '상단 공지배너'], ['middle', '중간 띠배너']] }],
    sort: (a, b) => a.position.localeCompare(b.position) || (a.order || 0) - (b.order || 0),
    columns: [
      { label: '이미지', render: (r) => (r.image ? `<img class="th" src="${esc(asset(r.image))}">` : `<span class="ch-dot" style="width:64px;height:40px;border-radius:4px;background:${esc(r.bgColor || '#ccc')}"></span>`) },
      { label: '위치', render: (r) => pill({ main: '메인 슬라이드', top: '상단 공지배너', middle: '중간 띠배너' }[r.position], { main: 'acc' }) },
      { label: '제목', render: (r) => `<div class="strong">${esc(r.title).replace(/\n/g, ' ')}</div><div class="sub">${esc(r.subtitle || '')}</div>` },
      { label: '기간', render: dateIn }, { label: '순서', key: 'order', num: true }, { label: '노출', key: 'active', toggle: true },
    ],
    defaults: { position: 'main', active: true, order: 1, theme: 'dark', textAlign: 'left', bgColor: '#f7f7f7', textColor: '#1b2425' },
    tools: [{ label: '＋ 상단 공지배너 추가', cls: '', fn: (reload) => openForm({ ...R.banners, defaults: { position: 'top', active: true, order: 1, bgColor: '#f7f7f7', textColor: '#1b2425', title: '', buttonText: '' } }, null, reload) }],
    fields: (d) => [
      { key: 'position', label: '배너 위치', type: 'select', options: [['main', '메인 슬라이드 (상단 큰 배너)'], ['top', '상단 공지배너 (맨 위 한 줄 공지)'], ['middle', '중간 띠배너 (상품 아래)']], required: true },
      { key: 'order', label: '노출 순서', type: 'number', hint: '작은 숫자가 먼저 나옵니다' },
      { key: 'title', label: '제목', type: 'textarea', rows: 2, required: true, hint: '줄바꿈이 그대로 반영됩니다' },
      { key: 'subtitle', label: '부제목', type: 'textarea', rows: 2 },
      { key: 'eyebrow', label: '제목 위 작은 문구 (메인 슬라이드)', type: 'text', placeholder: '비워두면 "후불제상조 3일의약속"' },
      { key: 'image', label: 'PC 이미지', type: 'image', size: d.position === 'middle' ? '1920×300' : d.position === 'top' ? '' : '1920×900', note: d.position === 'middle' ? '중간 띠배너 배경' : d.position === 'top' ? '상단 공지배너는 이미지 없이 배경색만 사용합니다' : '메인 슬라이드 · 글씨가 왼쪽에 올라가니 주요 피사체는 오른쪽에' },
      { key: 'mobileImage', label: '모바일 이미지 (선택)', type: 'image', size: '750×1100', note: '세로형 · 비우면 PC 이미지를 잘라서 사용' },
      { key: 'theme', label: '글자 색 테마', type: 'select', options: [['dark', '어두운 배경 + 흰 글씨'], ['light', '밝은 배경 + 검은 글씨']] },
      { key: 'textAlign', label: '글 정렬', type: 'select', options: [['left', '왼쪽'], ['center', '가운데']] },
      { key: 'buttonText', label: '버튼 1 문구', type: 'text' }, { key: 'buttonLink', label: '버튼 1 링크', type: 'text', placeholder: '#products, board.html?b=notice, https://...', hint: '#checklist 를 넣으면 체크리스트 다운로드 창이 열립니다' },
      { key: 'button2Text', label: '버튼 2 문구', type: 'text' }, { key: 'button2Link', label: '버튼 2 링크', type: 'text' },
      { key: 'bgColor', label: '배경색 (상단 공지배너·중간 띠배너)', type: 'color' }, { key: 'textColor', label: '글자색 (상단 공지배너·중간 띠배너)', type: 'color' },
      { key: 'startDate', label: '노출 시작일', type: 'date', hint: '비우면 즉시' }, { key: 'endDate', label: '노출 종료일', type: 'date', hint: '비우면 계속' },
      { key: 'active', label: '노출', type: 'switch', text: '홈페이지에 표시' },
    ],
    onFormReady: (form) => {
      // 위치를 바꾸면 권장 크기 안내만 바꿈
      const SZ = { main: ['1920×900', '메인 슬라이드 · 글씨가 왼쪽에 올라가니 주요 피사체는 오른쪽에'], middle: ['1920×300', '중간 띠배너 배경'], top: ['', '상단 공지배너는 이미지 없이 배경색만 사용합니다'] };
      $('[data-key=position] select', form.el).addEventListener('change', (e) => {
        const [sz, note] = SZ[e.target.value] || SZ.main;
        const box = $('[data-key=image] .ctl', form.el);
        let rec = $('.size-rec', box); if (!rec) { rec = h('<p class="hint size-rec"></p>'); box.insertBefore(rec, $('.size-now', box)); }
        rec.innerHTML = sz ? `📐 권장 크기 <b>${sz}px</b> · ${esc(note)}` : esc(note);
      });
    },
  },
  popups: {
    col: 'popups', title: '팝업', copy: true, search: ['title', 'content'],
    desc: '메인 접속 시 뜨는 팝업입니다. 여러 개를 동시에 띄울 수 있고, 방문자는 "오늘 하루 보지 않기"를 누를 수 있습니다.',
    columns: [
      { label: '이미지', render: (r) => (r.image ? `<img class="th" src="${esc(asset(r.image))}">` : '<span class="sub">텍스트형</span>') },
      { label: '제목', render: (r) => `<div class="strong">${esc(r.title)}</div><div class="sub">${esc((r.content || '').slice(0, 40))}</div>` },
      { label: '기기', render: (r) => ({ all: 'PC+모바일', pc: 'PC', mobile: '모바일' }[r.device] || '') },
      { label: '위치/크기', render: (r) => `${r.positionX}, ${r.positionY} · ${r.width}px` }, { label: '기간', render: dateIn }, { label: '노출', key: 'active', toggle: true },
    ],
    defaults: { active: true, device: 'all', width: 400, positionX: 40, positionY: 420, order: 1 },
    fields: [
      { key: 'title', label: '팝업 제목', type: 'text', required: true }, { key: 'device', label: '노출 기기', type: 'select', options: [['all', 'PC + 모바일'], ['pc', 'PC만'], ['mobile', '모바일만']] },
      { key: 'image', label: '팝업 이미지', type: 'image', size: '800×1000', note: '가로는 팝업 가로 크기의 2배 · 세로는 자유', free: true, hint: '이미지만 넣으면 이미지 팝업, 비우면 텍스트 팝업이 됩니다.' },
      { key: 'content', label: '내용 (텍스트)', type: 'textarea', rows: 4 },
      { key: 'link', label: '클릭 시 이동 링크', type: 'text', placeholder: '#products 또는 https://' }, { key: 'linkText', label: '버튼 문구', type: 'text' },
      { key: 'width', label: '가로 크기(px)', type: 'number' }, { key: 'order', label: '겹침 순서', type: 'number' },
      { key: 'positionX', label: '왼쪽에서 위치(px)', type: 'number' }, { key: 'positionY', label: '위에서 위치(px)', type: 'number' },
      { key: 'startDate', label: '시작일', type: 'date' }, { key: 'endDate', label: '종료일', type: 'date' },
      { key: 'active', label: '노출', type: 'switch', text: '홈페이지에 표시' },
    ],
  },
  products: {
    col: 'products', title: '상품', copy: true, wide: true, search: ['name', 'subtitle', 'code'],
    desc: '장례 상품과 가격, 구성품을 관리합니다. 구성품은 메인의 "구성 자세히 보기"와 비교표에 그대로 나옵니다.',
    sort: (a, b) => (a.order || 0) - (b.order || 0),
    columns: [
      { label: '순서', key: 'order', num: true }, { label: '상품', render: (r) => `<div class="strong">${esc(r.name)} ${r.recommended ? '<span class="pill acc">추천</span>' : ''}</div><div class="sub">${esc(r.subtitle)} · ${esc(r.code || '')}</div>` },
      { label: '정찰가', num: true, render: (r) => `<b>${won(r.price)}</b>원` }, { label: '구성품', num: true, render: (r) => (r.items || []).length + '개' }, { label: '노출', key: 'visible', toggle: true },
    ],
    defaults: { visible: true, order: 9, items: [], highlights: [] },
    fields: [
      { key: 'name', label: '상품명', type: 'text', required: true }, { key: 'subtitle', label: '부제 (예: 표준 3일장)', type: 'text' },
      { key: 'code', label: '상품코드', type: 'text' }, { key: 'order', label: '노출 순서', type: 'number' },
      { key: 'price', label: '정찰가 (원)', type: 'money', required: true }, { key: 'originalPrice', label: '정상가 (할인 표시용, 선택)', type: 'money' },
      { key: 'badge', label: '뱃지 문구', type: 'text', placeholder: '가장 많이 선택' }, { key: 'recommended', label: '추천 강조', type: 'switch', text: '어두운 카드로 강조' },
      { key: 'summary', label: '한 줄 소개', type: 'textarea', rows: 2 },
      { key: 'highlightsText', label: '카드에 보일 핵심 항목 (한 줄에 하나)', type: 'textarea', rows: 4 },
      { key: 'items', label: '상품 구성품 (항목별 금액 — 장례 접수 시 고객 정산서에 자동으로 들어갑니다)', type: 'lines', footer: true, columns: [{ key: 'category', label: '구분', width: '110px', ph: '의전인력' }, { key: 'name', label: '항목', ph: '장례지도사' }, { key: 'detail', label: '내용 (홈페이지 표시)', ph: '1명 / 3일 상주' }, { key: 'price', label: '금액', type: 'money', width: '130px', total: true }],
        onCalc: (rows, el) => { const box = el.closest('.fg'); if (!box) return; const pr = +($('[data-key=price] input', box)?.value || 0); const sum = rows.reduce((a, r) => a + (+r.price || 0), 0); let n = $('.sumchk', el); if (!n) { n = h('<p class="hint sumchk"></p>'); el.appendChild(n); } n.innerHTML = sum === pr ? `✓ 구성품 합계가 정찰가(${won(pr)}원)와 같습니다.` : `<span style="color:var(--warn)">구성품 합계 ${won(sum)}원 · 정찰가 ${won(pr)}원 · 차이 ${won(pr - sum)}원</span>`; } },
      { key: 'image', label: '상품 이미지 (선택)', type: 'image', size: '800×600', note: '4:3' }, { key: 'visible', label: '노출', type: 'switch', text: '홈페이지에 표시' },
    ],
    onFormReady: (form, data) => { $('[data-key=highlightsText] textarea', form.el).value = (data.highlights || []).join('\n'); const l = $('[data-key=items] .lines', form.el); l._recalc(); $('[data-key=price] input', form.el).addEventListener('input', () => l._recalc()); },
    beforeSave: (b) => { b.highlights = String(b.highlightsText || '').split('\n').map((s) => s.trim()).filter(Boolean); delete b.highlightsText; return b; },
  },
  extras: {
    col: 'extras', title: '추가품목', copy: true, search: ['name', 'category'], desc: '메인 상품 아래 "추가 선택 품목 정찰가" 표에 나오며, 장례 진행 정산에서도 선택할 수 있습니다.',
    sort: (a, b) => (a.order || 0) - (b.order || 0),
    columns: [{ label: '순서', key: 'order', num: true }, { label: '구분', key: 'category' }, { label: '품목', key: 'name' }, { label: '단위', key: 'unit' }, { label: '정찰가', num: true, render: (r) => won(r.price) + '원' }, { label: '노출', key: 'visible', toggle: true }],
    defaults: { visible: true, order: 99 },
    fields: [{ key: 'category', label: '구분', type: 'text', required: true }, { key: 'name', label: '품목명', type: 'text', required: true }, { key: 'unit', label: '단위', type: 'text' }, { key: 'price', label: '정찰가', type: 'money', required: true }, { key: 'order', label: '순서', type: 'number' }, { key: 'visible', label: '노출', type: 'switch' }],
  },
  boards: {
    col: 'boards', title: '게시판', copy: true, search: ['name', 'slug'],
    desc: '게시판을 새로 만들 수 있습니다. 만든 게시판은 메뉴 관리에서 대메뉴·서브메뉴에 연결하세요. (등록할 때 바로 메뉴에 추가할 수도 있습니다)',
    sort: (a, b) => (a.order || 0) - (b.order || 0),
    columns: [
      { label: '게시판', render: (r) => `<div class="strong">${esc(r.name)}</div><div class="sub">board.html?b=${esc(r.slug)}</div>` },
      { label: '형태', render: (r) => (r.skin === 'gallery' ? '갤러리형' : r.skin === 'promo' ? '홍보관형' : '목록형') }, { label: '글 수', num: true, render: (r) => (r._count ?? '') },
      { label: '메인 최신글', key: 'showOnMain', toggle: true }, { label: '노출', key: 'visible', toggle: true },
    ],
    rowActions: [{ key: 'posts', label: '글 관리', fn: (r) => go('posts?board=' + r.id) }, { key: 'view', label: '보기', fn: (r) => open((window.BASE || '') + '/board.html?b=' + r.slug) }],
    copyTransform: (r) => ({ ...r, name: r.name + ' (복사본)', slug: r.slug + '-copy', visible: false }),
    transform: (rows) => rows.map((b) => ({ ...b, _count: (CACHE.posts || []).filter((p) => p.boardId === b.id).length })),
    defaults: { skin: 'list', perPage: 10, visible: true, showOnMain: false, order: 9, addToMenu: '' },
    fields: (d) => [
      { key: 'name', label: '게시판 이름', type: 'text', required: true }, { key: 'slug', label: '게시판 주소 (영문)', type: 'text', required: true, placeholder: 'notice', hint: '홈페이지 주소: board.html?b=영문주소' },
      { key: 'description', label: '설명 (게시판 상단 문구)', type: 'text', full: true },
      { key: 'skin', label: '형태', type: 'select', options: [['list', '목록형 (공지·일반 게시판)'], ['gallery', '갤러리형 (썸네일 카드)'], ['promo', '홍보관형 (같은 크기 썸네일 · 누르면 블로그·인스타·유튜브로 이동)']] }, { key: 'perPage', label: '페이지당 글 수', type: 'number' },
      { key: 'order', label: '순서', type: 'number' }, { key: 'showOnMain', label: '메인 최신글', type: 'switch', text: '메인 "최신 게시글"에 표시' },
      { key: 'showDate', label: '작성일 표시', type: 'switch', text: '목록·본문에 날짜 표시', default: true }, { key: 'viewStart', label: '새 글 시작 조회수 (최소)', type: 'number', hint: '새 글의 조회수가 최소~최대 사이 아무 숫자에서 시작합니다.' }, { key: 'viewEnd', label: '새 글 시작 조회수 (최대)', type: 'number', placeholder: '최소 + 70' },
      { key: 'visible', label: '노출', type: 'switch', text: '게시판 공개' },
      ...(d.id ? [] : [{ key: 'addToMenu', label: '메뉴에 바로 추가', type: 'select', options: () => [['', '추가 안 함'], ['__top', '대메뉴로 추가'], ...(CACHE.menus || []).filter((m) => !m.parentId).map((m) => [m.id, `'${m.label}' 아래 서브메뉴로`])] }]),
    ],
    beforeSave: (b) => { b.slug = String(b.slug).toLowerCase().replace(/[^a-z0-9-_]/g, ''); if (!b.slug) { toast('영문 주소를 입력하세요', 1); return null; } return b; },
    afterSave: async (saved, b, isNew) => {
      if (isNew && b.addToMenu) await api('/api/admin/menus', { method: 'POST', body: { parentId: b.addToMenu === '__top' ? '' : b.addToMenu, label: saved.name, type: 'board', target: saved.slug, visible: true, order: 99 } });
      if (b.addToMenu) await api(`/api/admin/boards/${saved.id}`, { method: 'PUT', body: { addToMenu: '' } });
    },
  },
  posts: {
    col: 'posts', title: '게시글', copy: true, wide: true, search: ['title', 'author'],
    desc: '게시글을 작성합니다. 에디터 오른쪽 위 <b>"이전 문서 불러오기"</b>로 예전 글·페이지 내용을 복사해 올 수 있고, 목록의 <b>복제</b>로 글을 통째로 복사할 수 있습니다.',
    tabs: { key: 'boardId', options: () => (CACHE.boards || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((b) => [b.id, b.name]), onChange: (v) => { CACHE.postTab = v; } },
    bulkDelete: true,
    sort: (a, b) => (b.isNotice ? 1 : 0) - (a.isNotice ? 1 : 0) || (b.createdAt || '').localeCompare(a.createdAt || ''),
    columns: [
      { label: '제목', render: (r) => `${r.isNotice ? '<span class="pill bad">공지</span> ' : ''}<span class="strong">${esc(r.title)}</span>` },
      { label: '작성자', key: 'author' }, { label: '작성일', render: (r) => day(r.createdAt) }, { label: '조회', num: true, render: (r) => won(r.views) }, { label: '노출', key: 'visible', toggle: true },
    ],
    defaults: () => ({ visible: true, author: ME?.name || '관리자', boardId: CACHE.postTab || new URLSearchParams(location.hash.split('?')[1]).get('board') || CACHE.boards?.[0]?.id }),
    fields: [
      { key: 'boardId', label: '게시판', type: 'select', options: () => (CACHE.boards || []).map((b) => [b.id, b.name]), required: true },
      { key: 'author', label: '작성자', type: 'text' },
      { key: 'title', label: '제목', type: 'text', required: true, full: true },
      { type: 'section', label: '홍보관 게시판용 (블로그·인스타·유튜브 링크)' },
      { key: 'linkUrl', label: '채널 글 주소', type: 'text', full: true, placeholder: 'https://blog.naver.com/… · https://www.instagram.com/p/… · https://youtu.be/…', hint: '넣으면 홍보관에서 썸네일을 눌렀을 때 이 주소로 바로 이동합니다. 오른쪽 아래 "링크로 불러오기"로 제목·썸네일을 자동으로 채울 수 있습니다.' },
      { key: 'media', label: '매체', type: 'select', options: [['', '주소로 자동 판별'], ['blog', '네이버 블로그'], ['instagram', '인스타그램'], ['youtube', '유튜브'], ['facebook', '페이스북'], ['threads', '스레드'], ['etc', '기타 (아래 이름)']] },
      { key: 'mediaName', label: '매체 이름 (기타일 때)', type: 'text', placeholder: '예: 헬스조선 뉴스' },
      { type: 'section', label: '본문' },
      { key: 'content', label: '내용 (홍보관 글은 비워도 됩니다)', type: 'editor', copy: true },
      { key: 'thumbnail', label: '대표 이미지 (썸네일)', type: 'image', size: '1200×750', note: '16:10', hint: '아래에서 본문 이미지를 고르면 자동으로 1200×750 썸네일을 만들어 넣습니다. 비워두면 저장할 때 본문 첫 이미지로 자동 생성합니다.' },
      { key: 'isNotice', label: '공지로 고정', type: 'switch', text: '목록 맨 위에 고정' }, { key: 'visible', label: '노출', type: 'switch', text: '공개' },
    ],
    copyTransform: (r) => ({ ...r, title: r.title + ' (복사본)', visible: false, views: 0, isNotice: false }),
    onFormReady: (form, data, d) => {
      // 홍보관: 채널 글 주소로 제목·썸네일 불러오기 (썸네일은 우리 서버에 저장해 링크가 바뀌어도 유지)
      const lf = $('[data-key=linkUrl]', form.el);
      if (lf) {
        const bt = btn('링크로 불러오기', 'btn-sm', async () => {
          const url = $('.inp', lf).value.trim(); if (!url) return toast('채널 글 주소를 먼저 넣으세요', 1);
          bt.disabled = true; bt.textContent = '불러오는 중…';
          try {
            const og = await api('/api/admin/sns/og?url=' + encodeURIComponent(url));
            if (og.title && !form.get().title) form.set('title', og.title.replace(/\s*[:|\-–]\s*(네이버 블로그|Instagram|YouTube)\s*$/i, '').slice(0, 120));
            if (og.image) {
              const r = await fetch((window.BASE || '') + '/api/admin/sns/image?url=' + encodeURIComponent(og.image), { credentials: 'same-origin' });
              if (r.ok) { const blob = await r.blob(); const u = await uploadFile(new File([blob], 'promo.' + ((blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')), { type: blob.type })); form.set('thumbnail', u); }
            }
            toast('제목·썸네일을 불러왔습니다. 확인 후 저장하세요');
          } catch (e) { toast(e.message + ' — 제목과 썸네일을 직접 넣어 주세요', 1); }
          bt.disabled = false; bt.textContent = '링크로 불러오기';
        });
        bt.style.marginTop = '8px'; lf.appendChild(bt);
      }
      const box = h('<div class="full fld"><label>본문 이미지에서 대표 이미지 고르기</label><div class="thumb-pick"></div></div>');
      $('[data-key=thumbnail]', form.el).after(box);
      const pick = $('.thumb-pick', box);
      const cur = () => $('[data-key=thumbnail] .inp', form.el);
      const draw = () => {
        const srcs = [...new Set([...form.get().content.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]))];
        pick.innerHTML = srcs.length ? srcs.map((u, i) => `<button type="button" data-u="${esc(u)}" title="대표 이미지로 사용"><img src="${esc(asset(u))}"><span>${i + 1}</span></button>`).join('') : '<p class="hint" style="margin:0">본문에 이미지가 없습니다. 에디터에서 이미지를 넣으면 여기에 나타납니다.</p>';
      };
      pick.onclick = async (e) => {
        const b = e.target.closest('[data-u]'); if (!b) return;
        b.classList.add('busy');
        try { cur().value = await makeThumb(b.dataset.u); cur().dispatchEvent(new Event('input')); toast('대표 이미지를 만들었습니다 (1200×750)'); }
        catch { cur().value = b.dataset.u; cur().dispatchEvent(new Event('input')); }
        $$('button', pick).forEach((x) => x.classList.toggle('on', x === b)); b.classList.remove('busy');
      };
      $('[data-key=content] .ed-area', form.el)?.addEventListener('input', draw);
      $('[data-key=content] .ed', form.el)?.addEventListener('click', () => setTimeout(draw, 300));
      setInterval(() => box.isConnected && draw.lastHTML !== form.get().content && (draw.lastHTML = form.get().content, draw()), 1500);
      draw();
    },
    beforeSave: async (b) => {
      if (!b.thumbnail) { const m = String(b.content || '').match(/<img[^>]+src=["']([^"']+)["']/i); if (m) { try { b.thumbnail = await makeThumb(m[1]); } catch { b.thumbnail = m[1]; } } }
      return b;
    },
    rowActions: [{ key: 'view', label: '보기', fn: (r) => { const b = CACHE.boards.find((x) => x.id === r.boardId); open(`${window.BASE || ''}/board.html?b=${b?.slug}&id=${r.id}`); } }],
  },
  pages: {
    col: 'pages', title: '페이지', copy: true, wide: true, search: ['title', 'slug'],
    desc: '회사소개·장지 안내·약관처럼 고정된 내용을 자유롭게 편집하는 페이지입니다. 메뉴 관리에서 대메뉴·서브메뉴에 연결할 수 있습니다.',
    columns: [{ label: '제목', render: (r) => `<div class="strong">${esc(r.title)}</div><div class="sub">page.html?p=${esc(r.slug)}</div>` }, { label: '수정일', render: (r) => day(r.updatedAt) }, { label: '노출', key: 'visible', toggle: true }],
    rowActions: [{ key: 'view', label: '보기', fn: (r) => open(`${window.BASE || ''}/page.html?p=${r.slug}`) }],
    copyTransform: (r) => ({ ...r, title: r.title + ' (복사본)', slug: r.slug + '-copy', visible: false }),
    defaults: { visible: true },
    fields: (d) => {
      const head = [
        { key: 'title', label: '페이지 제목', type: 'text', required: true }, { key: 'slug', label: '페이지 주소 (영문)', type: 'text', required: true, hint: 'page.html?p=영문주소' },
        { key: 'template', label: '페이지 종류', type: 'select', options: [['', '일반 (자유 편집)'], ...Object.entries(PAGE_TPL.TEMPLATES).map(([k, t]) => [k, t.label])], hint: '종류를 바꾸면 저장 후 다시 열 때 입력 칸이 바뀝니다.' },
        { key: 'subtitle', label: '부제목 (공유 시 설명으로도 쓰임)', type: 'text', full: true }, { key: 'heroImage', label: '상단 배경 이미지', type: 'image', size: '1920×500', note: '왼쪽은 배경색으로 덮이고 오른쪽에 사진이 보임' },
        { key: 'heroStyle', label: '상단 배경 스타일', type: 'select', options: [['black', '블랙 + 흰 글씨'], ['beige', '베이지 + 검정 글씨'], ['gold', '골드 + 흰 글씨']] },
      ];
      const asIs = { asset: (u) => u };
      const htmlTail = (tp) => !PAGE_TPL.SECTIONS[tp] ? [] : [
        { type: 'section', label: '다른 디자인 적용 (HTML 직접 편집)' },
        { key: 'htmlHelp', label: '사용 방법', type: 'readonly', html: true, full: true, render: () => '위 칸들로 만든 모양 대신 <b>직접 쓴 HTML</b>을 보여줍니다. "지금 모양을 HTML로 불러오기"로 현재 디자인을 가져와 고치거나, 새 디자인 HTML을 붙여넣으세요. <code>&lt;style&gt;</code>로 디자인(CSS)도 함께 넣을 수 있습니다. 비우면 원래 모양으로 돌아갑니다. (보안을 위해 &lt;script&gt;·onclick 같은 실행 코드는 저장할 때 지워집니다)' },
        ...PAGE_TPL.SECTIONS[tp].map(([k, t]) => ({ key: 'secHtml_' + k, label: `부분만 바꾸기 · ${t}`, type: 'code', full: true, rows: 10, placeholder: '비워두면 위 칸 내용으로 만든 원래 모양이 보입니다.', load: (cur) => PAGE_TPL.sectionHtml({ ...cur, template: tp }, k, asIs) })),
        { key: 'htmlMode', label: '페이지 전체를 HTML로', type: 'switch', text: '켜면 아래 HTML이 페이지 본문 전체를 대신합니다 (위 칸·부분 HTML은 쓰지 않음)' },
        { key: 'customHtml', label: '페이지 전체 HTML', type: 'code', full: true, rows: 22, placeholder: '<style> ... </style>\n<section> ... </section>', load: (cur) => PAGE_TPL.render({ ...cur, template: tp, htmlMode: false }, asIs) },
      ];
      const tail = [{ key: 'hideHero', label: '상단 검정 머리(제목 띠) 숨기기', type: 'switch', text: '페이지 안에 자체 배너가 있을 때 켜세요' }, { key: 'hideCta', label: '하단 상담 배너 숨기기', type: 'switch' }, { key: 'visible', label: '노출', type: 'switch', text: '공개' }];
      if (d.template === 'about') return [...head,
        { type: 'section', label: '헬스조선 소개 (맨 위)' },
        { key: 'introHeadStrong', label: '제목 강조 글자 (색 강조)', type: 'text', placeholder: '헬스조선은' }, { key: 'introHead', label: '제목 나머지', type: 'text', placeholder: '조선미디어그룹의 일원으로서' },
        { key: 'introText', label: '소개 글 (줄바꿈 그대로 표시)', type: 'textarea', rows: 6, full: true },
        { key: 'introLogo', label: '로고 이미지', type: 'image', size: '207×62', note: '가로형 로고', free: true },
        { type: 'section', label: 'CEO 인사말 탭' },
        { key: 'ceoTabLabel', label: '탭 이름', type: 'text', placeholder: 'CEO 인사말' },
        { key: 'ceoPhoto', label: 'CEO 사진', type: 'image', size: '500×556', note: '세로 사진 권장 · 비율을 바꾸지 않고 그대로 표시 (모바일에서는 작게 줄어듭니다)', free: true },
        { key: 'ceoTitle', label: '사진 아래 직함', type: 'text', placeholder: '헬스조선 대표이사' }, { key: 'ceoName', label: '이름', type: 'text', placeholder: '임호준' },
        { key: 'ceoHeadline', label: '인사말 제목 (선택)', type: 'textarea', rows: 2, full: true },
        { key: 'ceoText', label: '인사말 본문 (빈 줄로 문단 구분)', type: 'textarea', rows: 18, full: true },
        { key: 'ceoDate', label: '날짜', type: 'text', placeholder: '2023. 8. 1.' }, { key: 'ceoSignLine', label: '맺음말', type: 'text', placeholder: '헬스조선 대표이사 임호준 올림' },
        { key: 'ceoSign', label: '서명 이미지 (선택)', type: 'image', size: '106×48', note: '흰 배경 또는 투명 PNG', free: true },
        { type: 'section', label: 'BI소개 탭' },
        { key: 'biTabLabel', label: '탭 이름', type: 'text', placeholder: 'BI소개' },
        { key: 'biConceptTitle', label: '디자인 콘셉트 제목', type: 'text', placeholder: 'Design Concept' },
        { key: 'biImage', label: '대표 BI 이미지', type: 'image', size: '400×240', free: true },
        { key: 'biConceptText', label: '디자인 콘셉트 설명', type: 'textarea', rows: 8, full: true },
        { key: 'biBasicTitle', label: '기본형 제목', type: 'text', placeholder: 'Basic Concept' },
        { key: 'biBasic', label: '기본형 (가로형·세로형 등)', type: 'list', fields: [{ key: 'label', label: '이름', type: 'text' }, { key: 'image', label: '이미지', type: 'image', free: true }] },
        { key: 'biColorTitle', label: '색상 제목', type: 'text', placeholder: 'Color System' },
        { key: 'biColors', label: '색상', type: 'list', fields: [{ key: 'name', label: '이름', type: 'text', placeholder: 'RED' }, { key: 'hex', label: '색 (#코드)', type: 'text', placeholder: '#d71920' }, { key: 'pantone', label: 'PANTONE', type: 'text' }, { key: 'cmyk', label: 'CMYK', type: 'text' }, { key: 'rgb', label: 'RGB', type: 'text' }] },
        ...htmlTail('about'), ...tail];
      if (d.template === 'membership') return [...head,
        { type: 'section', label: '맨 위 배너' },
        { key: 'heroTitle', label: '큰 제목 (줄바꿈 가능)', type: 'textarea', rows: 2, full: true }, { key: 'heroText', label: '설명', type: 'text', full: true },
        { key: 'heroButton', label: '버튼 문구', type: 'text', placeholder: '회원가입 바로가기' }, { key: 'joinUrl', label: '가입 버튼 연결 주소', type: 'text', placeholder: 'join.html' },
        { key: 'bannerImage', label: '배너 이미지', type: 'image', size: '1200×440', note: '오른쪽에 그림이 있는 가로 배너 · 왼쪽에 글씨가 올라감', free: true },
        { type: 'section', label: '소개 (休·生·終)' },
        { key: 'showPillars', label: '소개 (休·生·終) 보이기', type: 'switch', text: '홈페이지에 표시', default: true },
        { key: 'pillarEyebrow', label: '작은 소제목 (선택)', type: 'text' }, { key: 'pillarTitle', label: '제목', type: 'text', full: true }, { key: 'pillarText', label: '설명', type: 'textarea', rows: 2, full: true },
        { key: 'pillars', label: '항목', type: 'list', fields: [{ key: 'title', label: '제목', type: 'text' }, { key: 'text', label: '설명 (줄바꿈 가능)', type: 'textarea', rows: 2 }] },
        { type: 'section', label: '주요 혜택' },
        { key: 'showBenefits', label: '주요 혜택 보이기', type: 'switch', text: '홈페이지에 표시', default: true },
        { key: 'benefitEyebrow', label: '작은 소제목 (선택)', type: 'text' }, { key: 'benefitTitle', label: '제목', type: 'text', full: true },
        { key: 'benefitImage', label: '왼쪽 그림 (선택)', type: 'image', size: '500×600', free: true, hint: '비워두면 혜택 카드만 넓게 보입니다.' },
        { key: 'benefits', label: '혜택', type: 'list', fields: [{ key: 'image', label: '아이콘 그림', type: 'image', free: true }, { key: 'title', label: '제목', type: 'text' }, { key: 'text', label: '설명 (줄바꿈 가능)', type: 'textarea', rows: 2 }] },
        { key: 'benefitNote', label: '혜택 안내 문구', type: 'textarea', rows: 2, full: true },
        { type: 'section', label: '사용 설명서' },
        { key: 'showGuides', label: '사용 설명서 보이기', type: 'switch', text: '홈페이지에 표시', default: true },
        { key: 'guideEyebrow', label: '작은 소제목 (선택)', type: 'text' }, { key: 'guideTitle', label: '제목', type: 'text', full: true },
        { key: 'guides', label: '항목', type: 'list', fields: [{ key: 'image', label: '사진', type: 'image', size: '590×300', free: true }, { key: 'title', label: '제목', type: 'text' }, { key: 'text', label: '내용 (한 줄에 하나)', type: 'textarea', rows: 3 }] },
        { type: 'section', label: '맨 아래 가입 안내' },
        { key: 'showCta', label: '맨 아래 가입 안내 보이기', type: 'switch', text: '홈페이지에 표시', default: true },
        { key: 'ctaTitle', label: '제목', type: 'text', full: true }, { key: 'ctaText', label: '설명', type: 'text', full: true }, { key: 'ctaButton', label: '버튼 문구', type: 'text', placeholder: '회원가입 바로가기 →' },
        ...htmlTail('membership'), ...tail];
      return [...head,
        { key: 'ctaStyle', label: '하단 상담 배너 스타일', type: 'select', options: [['black', '블랙 + 골드 포인트'], ['gold', '골드 + 블랙 버튼'], ['beige', '베이지 + 골드 라인']] },
        { key: 'downloadUrl', label: '다운로드 파일 (소개서 등)', type: 'file', hint: 'PPT·PDF·한글·워드·엑셀 파일 (20MB 이하). 넣으면 상단에 다운로드 버튼이 생깁니다.' },
        { key: 'downloadLabel', label: '다운로드 버튼 문구', type: 'text', placeholder: '소개서 다운받기' }, { key: 'downloadName', label: '내려받을 파일 이름', type: 'text', placeholder: '3일의약속_소개서.pptx' },
        { key: 'shareButton', label: '나에게 공유하기 버튼', type: 'switch', text: '카카오톡 나에게 보내기·SNS 공유 버튼 표시', default: true },
        { key: 'content', label: '내용', type: 'editor', copy: true },
        ...tail];
    },
    beforeSave: (b, old) => { b.slug = String(b.slug).toLowerCase().replace(/[^a-z0-9-_]/g, ''); if (!b.slug) return (toast('영문 주소를 입력하세요', 1), null); const tp = b.template ?? (old && old.template); if (tp && PAGE_TPL.TEMPLATES[tp]) b.content = PAGE_TPL.toHtml({ ...(old || {}), ...b, template: tp }); return b; },
  },
  reviews: {
    col: 'reviews', title: '메인 후기 카드', copy: true, search: ['title', 'author', 'content'],
    desc: '홈페이지 <b>첫 화면 "이용후기" 칸</b>에 보이는 짧은 후기 카드입니다. <b>노출을 켠 후기 중 최신순 10개까지</b> 한 줄에 3개씩 보이고, 양옆 화살표로 하나씩 넘겨 봅니다. 카드에는 <b>제목과 내용만</b> 보입니다. <b>이용후기 게시판의 글과는 따로 저장</b>되니, 게시판 글을 고쳐도 여기는 바뀌지 않습니다. 카드의 "연결 주소"에 게시판 글 주소를 넣으면 카드를 눌렀을 때 그 글로 갑니다. 실제 고객의 동의를 받은 후기만 게시하세요.',
    columns: [{ label: '제목', render: (r) => `<div class="strong">${esc(r.title)}</div><div class="sub">${esc((r.content || '').slice(0, 50))}</div>` }, { label: '작성자', key: 'author' }, { label: '상품', key: 'product' }, { label: '날짜', key: 'date' }, { label: '노출', key: 'visible', toggle: true }],
    defaults: () => ({ visible: true, rating: 5, date: new Date().toISOString().slice(0, 10) }),
    fields: [{ key: 'title', label: '제목', type: 'text', required: true, full: true }, { key: 'content', label: '내용', type: 'textarea', rows: 5 }, { key: 'link', label: '연결 주소 (선택)', type: 'text', full: true, placeholder: 'board.html?b=review&id=… (이용후기 게시판 글 주소)', hint: '넣으면 카드를 눌렀을 때 그 글로 이동합니다' }, { key: 'author', label: '작성자 (예: 김○○ 님)', type: 'text' }, { key: 'region', label: '지역', type: 'text' }, { key: 'product', label: '이용 상품', type: 'select', options: () => ['', ...(CACHE.products || []).map((p) => p.name)] }, { key: 'rating', label: '별점', type: 'select', options: [5, 4, 3, 2, 1] }, { key: 'date', label: '날짜', type: 'date' }, { key: 'visible', label: '노출', type: 'switch' }],
    beforeSave: (b) => ({ ...b, rating: Number(b.rating) }),
  },
  faqs: {
    col: 'faqs', title: 'FAQ', copy: true, search: ['question', 'answer'], sort: (a, b) => (a.order || 0) - (b.order || 0),
    columns: [{ label: '순서', key: 'order', num: true }, { label: '분류', key: 'category' }, { label: '질문', render: (r) => `<span class="strong">${esc(r.question)}</span>` }, { label: '노출', key: 'visible', toggle: true }],
    defaults: { visible: true, order: 99 },
    fields: [{ key: 'category', label: '분류', type: 'text' }, { key: 'order', label: '순서', type: 'number' }, { key: 'question', label: '질문', type: 'text', required: true, full: true }, { key: 'answer', label: '답변', type: 'textarea', rows: 6, required: true }, { key: 'visible', label: '노출', type: 'switch' }],
  },
  members: {
    col: 'members', title: '헬스플러스 회원', csv: true, wide: true, search: ['nameMask', 'phoneMask', 'no', 'memo'], searchLabel: '회원번호, 가린 이름(김○○), 휴대폰 뒷자리, 메모',
    desc: '홈페이지 회원가입(가입비 결제)으로 들어온 헬스플러스 멤버십 회원입니다. 결제 설정 전 신청은 "결제 전"으로 들어오니 결제 안내 후 상태를 "정상"으로 바꿔 주세요. 회원 정보는 해지 후 5년 보관(약관 기준)이며, 90일 자동 파기 대상이 아닙니다.',
    filters: [{ key: 'status', label: '상태', options: ['정상', '결제 전', '해지', '환불'] }],
    columns: [{ label: '상태', render: (r) => pill(r.status, { 정상: 'ok', '결제 전': 'warn', 해지: 'bad', 환불: 'bad' }) + (r.seen === false ? ' <span class="pill bad" title="아직 열어 보지 않은 새 가입">신규</span>' : '') }, { label: '회원번호', key: 'no' }, { label: '이름', render: (r) => `<span class="strong">${esc(maskN(r.nameMask || ''))}</span>${r.encrypted ? ' <span title="암호화 보관" style="opacity:.6">' + ICO_LOCK + '</span>' : ''}` }, { label: '휴대폰', render: (r) => `<span style="white-space:nowrap">${esc(r.phoneMask || '')} <button type="button" class="btn btn-xs msg-ic" data-ra="msg" title="문자·카톡 보내기" aria-label="문자·카톡 보내기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.8A8 8 0 1 1 21 12z"/></svg></button></span>` }, { label: '가입비', num: true, render: (r) => won(r.fee) + '원' }, { label: '결제', render: (r) => r.paidAt ? `${esc(r.cardName || r.payMethod || '')}<div class="sub">${dt(r.paidAt)}</div>` : '<span class="sub">-</span>' }, { label: '사용 구좌', render: (r) => `${Number(r.usedCount) || 0} / 4` }, { label: '가입일', render: (r) => day(r.createdAt) }],
    defaults: () => ({ status: '정상', fee: 100000, usedCount: 0 }),
    top: (slot, reload) => vaultBar(slot, reload),
    tools: [{ label: '엑셀 업로드', fn: (reload) => memberXlsxUp(reload) }],
    bulkActions: [{ label: '선택 엑셀', fn: (list) => downloadXlsx(R.members, list, '헬스플러스회원_선택') }],
    rowActions: [{ key: 'pay', label: '수기 결제', cls: 'btn-p', show: (r) => r.status === '결제 전', fn: (r, reload) => manualPayDialog(r, reload) }, { key: 'mo', label: '상주', fn: async (r) => {
      let list = r.mournersMask || r.mourners || [];
      try { const pii = await api(`/api/admin/members/${r.id}/pii`); if (pii && Array.isArray(pii.mourners)) list = pii.mourners; } catch { /* 금고가 잠겨 있으면 가린 값 */ }
      dialog(`${esc(r.no || '')} 상주 연락처`, list.length ? `<table class="t"><thead><tr><th>이름</th><th>관계</th><th>휴대폰</th></tr></thead><tbody>${list.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.relation || '')}</td><td>${esc(x.phone)}${/\*/.test(x.phone) ? '' : msgBtns(x.phone, x.name, { label: '헬스플러스 상주', to: 'member' })}</td></tr>`).join('')}</tbody></table><p class="hint">회원이 홈페이지 '가입 확인하기'에서 직접 등록한 연락처입니다.</p>` : '<p>아직 등록한 상주 연락처가 없습니다. 회원이 홈페이지 "가입 확인하기"에서 2명까지 등록할 수 있습니다.</p>', [['닫기', '', (c) => c()]]);
    } }, { key: 'cert', label: '회원증서', fn: (r) => openCert(r) }, { key: 'msg', hidden: true, label: '문자·카톡', fn: async (r) => { let m = r; if (r.encrypted && !r._pii) { if (!vaultOpen()) return toast('휴대폰 번호가 암호화되어 있습니다. 위쪽 "개인정보" 열쇠로 연 뒤 다시 눌러 주세요.', 1); m = { ...r, ...(await api(`/api/admin/members/${r.id}/pii`)) }; } msgDialog({ phone: m.phone, name: m.name, label: '헬스플러스 회원', to: 'member', vars: { 회원번호: m.no } }); } }],
    loadItem: async (r) => {
      if (r.seen === false) { api('/api/admin/members/' + r.id, { method: 'PUT', body: { seen: true } }).then(() => safeList('members')).then((ms) => paintCnt('members', ms.filter((m) => m.seen === false).length)).catch(() => {}); r = { ...r, seen: true }; }
      if (!r.encrypted || !vaultOpen()) return { ...r, _pii: !r.encrypted };
      return { ...r, ...(await api(`/api/admin/members/${r.id}/pii`)), _pii: true };
    },
    xlRows: async (rows) => {
      if (vaultOpen()) { const full = await api('/api/admin/members/export', { method: 'POST', body: { ids: rows.map((r) => r.id) } }); const by = Object.fromEntries(full.map((x) => [x.id, x])); return rows.map((r) => ({ ...r, ...(by[r.id] || {}) })); }
      toast('개인정보가 잠겨 있어 이름·연락처는 가려서 받습니다 (열쇠로 열면 전체로 받습니다)');
      return rows.map((r) => ({ ...r, name: r.nameMask, phone: r.phoneMask }));
    },
    beforeSave: (b, old) => { const o = { ...b }; delete o._pii; if (old && old.encrypted && !old._pii) PII_KEYS.forEach((k) => delete o[k]); return o; },
    fields: (d) => [
      { type: 'section', label: '회원 정보' },
      { key: 'no', label: '회원번호', type: 'text' }, { key: 'status', label: '상태', type: 'select', options: ['정상', '결제 전', '해지', '환불'] },
      ...(d._pii || !d.id ? [
        { key: 'name', label: '이름', type: 'text', required: true }, { key: 'phone', label: '휴대폰', type: 'text', required: true },
        { key: 'birth', label: '생년월일', type: 'text', placeholder: '1960-01-01' }, { key: 'gender', label: '성별', type: 'select', options: ['', '남', '여'] },
        { key: 'email', label: '이메일', type: 'text', full: true }, { key: 'zip', label: '우편번호', type: 'text' }, { key: 'address', label: '주소', type: 'text' }, { key: 'addressDetail', label: '상세주소', type: 'text', full: true },
      ] : [
        { key: 'piiLocked', label: '개인정보 (암호화 보관)', type: 'readonly', html: true, full: true, render: () => `${ICO_LOCK} <b>${esc(d.nameMask || '')}</b> · ${esc(d.phoneMask || '')} — 이름·연락처·생년월일·주소·이메일은 목록 위 <b>"휴대폰 인증하고 보기"</b>를 한 뒤 다시 열면 보이고 고칠 수 있습니다.` },
      ]),
      { key: 'marketing', label: '마케팅 활용 동의', type: 'switch', text: '동의' },
      { type: 'section', label: '멤버십 이용 (1인 4구좌)' },
      { key: 'usedCount', label: '사용한 구좌 수', type: 'number', hint: '4구좌 모두 쓰면 회원 자격이 종료됩니다 (약관 제5조).' },
      { key: 'memo', label: '메모 (구좌 사용 내역, 양도 등)', type: 'textarea', rows: 4, full: true },
      { type: 'section', label: '결제 정보' },
      { key: 'fee', label: '가입비', type: 'money' }, { key: 'paidAt', label: '결제일시', type: 'text' }, { key: 'payMethod', label: '결제수단', type: 'text' }, { key: 'cardName', label: '카드사', type: 'text' },
      { key: 'authNum', label: '승인번호', type: 'text' }, { key: 'tid', label: '거래번호 (TID)', type: 'text' }, { key: 'moid', label: '주문번호', type: 'text' },
      { key: 'receiptUrl', label: '영수증 주소', type: 'readonly', render: (d) => d.receiptUrl ? `<a href="${esc(d.receiptUrl)}" target="_blank" rel="noopener" style="color:var(--accent)">카드 영수증 열기</a>` : '-' },
    ],
  },
  partners: {
    col: 'partners', title: '제휴 법인', wide: true,
    tools: [{ label: '엑셀 다운로드', fn: () => xlDown('partners') }, { label: '엑셀 업로드', fn: (reload) => xlUp('partners', reload) }], search: ['name', 'no', 'bizType', 'contactName', 'contactPhone', 'terms', 'memo'], searchLabel: '법인 이름, 담당자, 제휴 내용',
    desc: '제휴했거나 협의 중인 법인을 모아 봅니다. 담당자·연락처·<b>제휴 내용</b>을 적고, 연락할 때마다 <b>처리 내역</b>을 남기면 최근 업데이트 순으로 정리됩니다. 상담신청의 <b>법인제휴</b> 상담에서 "제휴 법인 등록"을 누르면 여기로 옮겨집니다.',
    filters: [{ key: 'status', label: '제휴 상태', options: PAR_ST }],
    statusBoard: { key: 'status', items: PAR_ST, tone: { 협의중: 'warn', 제휴중: 'ok', 보류: '', 종료: 'bad' } },
    top: (slot) => parEndingBox(slot),
    sort: (a, b) => (parSoon(b) ? 1 : 0) - (parSoon(a) ? 1 : 0) || (parSoon(a) && parSoon(b) ? parLeft(a) - parLeft(b) : 0) || (Number(b.resetPending) || 0) - (Number(a.resetPending) || 0) || (b.updatedAt || '').localeCompare(a.updatedAt || ''),
    columns: [
      { label: '제휴 상태', render: (r) => pill(r.status || '협의중', { 협의중: 'warn', 제휴중: 'ok', 보류: '', 종료: 'bad' }) + (parSoon(r) ? ` <span class="pill ${parLeft(r) <= 30 ? 'bad' : 'warn'}" style="white-space:nowrap">${parDday(parLeft(r))}</span>` : '') },
      { label: '번호', render: (r) => `<span class="no-s">${esc(r.no || '')}</span>` },
      { label: '법인 이름', render: (r) => `<span class="strong">${esc(r.name || '')}</span>${r.bizType ? `<div class="sub">${esc(r.bizType)}</div>` : ''}` },
      { label: '담당자', render: (r) => `<span style="white-space:nowrap">${esc(maskN(r.contactName))}</span>${r.contactDept ? `<div class="sub">${esc(r.contactDept)}</div>` : ''}` },
      { label: '연락처', render: (r) => `<span style="white-space:nowrap">${esc(maskP(r.contactPhone))}${msgBtns(r.contactPhone, r.contactName, { label: '제휴 법인', to: 'partner', vars: { 법인: r.name || '' } })}</span>` },
      { label: '제휴 내용', render: (r) => `<div style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.benefit || r.terms || '-')}</div>${r.startDate || r.endDate ? `<div class="sub">${esc(r.startDate || '')} ~ ${esc(r.endDate || '')}</div>` : ''}` },
      { label: '포털', render: (r) => (r.resetPending ? pill(`초기화 요청 ${r.resetPending}`, { [`초기화 요청 ${r.resetPending}`]: 'warn' }) : '<span class="sub">-</span>') },
      { label: '최근 처리', render: (r) => { const g = (r.logs || [])[0]; return g ? `<div style="max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(g.text)}</div><div class="sub">${esc(g.by || '')}</div>` : '<span class="sub">-</span>'; } },
      { label: '업데이트', render: (r) => { const d = String(r.updatedAt || r.createdAt || ''); const t = d ? new Date(d) : null; return t && !isNaN(t) ? `<span style="white-space:nowrap">${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, '0')}.${String(t.getDate()).padStart(2, '0')}</span><div class="sub">${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}</div>` : ''; } },
    ],
    defaults: { status: '협의중' },
    formTop: (d) => { const w = h('<div></div>'); w.appendChild(partnerAccounts(d)); w.appendChild(partnerHistory(d)); return w; },
    fields: [
      { type: 'section', label: '법인 정보' }, { key: 'name', label: '법인 이름', type: 'text', required: true }, { key: 'bizType', label: '업종·구분', type: 'text', placeholder: '예: 병원, 제조업, 공공기관' }, { key: 'bizNo', label: '사업자등록번호 (포털 아이디)', type: 'text', placeholder: '123-45-67890' }, { key: 'homepage', label: '홈페이지', type: 'text' }, { key: 'address', label: '주소', type: 'text', full: true },
      { type: 'section', label: '담당자' }, { key: 'contactName', label: '담당자 이름', type: 'text' }, { key: 'contactDept', label: '부서·직책', type: 'text' }, { key: 'contactPhone', label: '담당자 연락처', type: 'text' }, { key: 'contactEmail', label: '담당자 이메일', type: 'text' },
      { type: 'section', label: '제휴 내용' }, { key: 'status', label: '제휴 상태', type: 'select', options: PAR_ST }, { key: 'startDate', label: '제휴 시작일', type: 'date' }, { key: 'endDate', label: '제휴 종료일', type: 'date' }, { key: 'benefit', label: '제휴 혜택 (한 줄 요약)', type: 'text', full: true, placeholder: '예: 임직원·가족 장례비 10% 할인, 전담 상담' },
      { key: 'terms', label: '제휴 내용 (자세히)', type: 'textarea', rows: 5 }, { key: 'memo', label: '메모', type: 'textarea', rows: 3 },
    ],
  },
  customers: {
    col: 'customers', title: '고객', wide: true, search: ['name', 'phone', 'phone2', 'no', 'memo', 'tags', '_find'], searchLabel: '이름, 전화 뒷자리 4자리, 고인·상주 이름, 메모',
    enrich: async (rows) => {
      const [m, x] = await Promise.all([api('/api/admin/customers-summary'), api('/api/admin/customers-extra').catch(() => ({ kinds: {}, rows: [] }))]);
      return [...rows.map((r) => ({ ...r, _kind: x.kinds[r.id] || '회원', _sum: m[r.id] || {}, _find: (m[r.id] || {}).find || '' })), ...x.rows.map((r) => ({ ...r, _sum: {}, _find: '' }))];
    },
    onRow: (r, reload) => personDetail(r._x ? { type: r._x, id: r.refId } : { type: 'customer', id: r.id }, reload),
    desc: '상담·계약·장례 고객을 한곳에서 관리합니다. 이름·<b>전화 뒷자리 4자리</b>·<b>고인·상주 이름</b>으로 찾을 수 있고, 행을 누르면 그 사람의 <b>상담·장례 이력</b>이 시간순으로 모여 보입니다. 장례가 등록되면 상태는 자동으로 바뀝니다.',
    filters: [{ key: '_kind', label: '구분', options: ['회원', '비회원', '법인', '헬플'] }, { key: 'status', label: '상태', options: ['상담중', '장례예정', '장례중', '완료', '휴면'] }, { key: 'grade', label: '등급', options: ['일반', 'VIP', '법인'] }],
    columns: [{ label: '고객번호', render: (r) => `<span class="${r._x ? 'no-s' : ''}">${esc(r.no || '')}</span>` }, { label: '구분', render: (r) => pill(r._kind || '회원', { 회원: 'info', 비회원: '', 법인: 'acc', 헬플: 'ok' }) + (r._partner ? `<div class="sub" style="white-space:nowrap">${esc(r._partner)}</div>` : '') }, { label: '이름', render: (r) => `<span class="strong">${esc(maskN(r.name))}</span>` }, { label: '연락처', render: (r) => `<span style="white-space:nowrap">${esc(maskP(r.phone))}${msgBtns(r.phone, r.name, { label: '고객 DB', to: 'customer', vars: { 고객번호: r.no || '' } })}</span>` }, { label: '지역', key: 'address' }, { label: '관심상품', key: 'interest' }, { label: '등급', render: (r) => pill(r.grade, { VIP: 'acc', 법인: 'info' }) }, { label: '상태', render: (r) => pill(r.status, ST_CUS) }, { label: '장례 이력', render: histFun }, { label: '상담', render: histCon }, { label: '등록일', render: (r) => day(r.createdAt) }],
    tools: [{ label: '엑셀 다운로드', fn: () => xlDown('customers') }, { label: '엑셀 업로드', fn: (reload) => xlUp('customers', reload) }],
    defaults: { status: '상담중', grade: '일반', source: '전화' },
    formTop: (d) => customerHistory(d),
    fields: [
      { type: 'section', label: '기본 정보' }, { key: 'name', label: '이름', type: 'text', required: true }, { key: 'phone', label: '연락처', type: 'text', required: true }, { key: 'phone2', label: '보조 연락처', type: 'text' }, { key: 'email', label: '이메일', type: 'text' }, { key: 'corpEmail', label: '기업 제휴 담당 이메일', type: 'text' },
      { key: 'address', label: '주소/지역', type: 'text', full: true },
      { type: 'section', label: '관리 정보' }, { key: 'status', label: '상태', type: 'select', options: ['상담중', '장례예정', '장례중', '완료', '휴면'] }, { key: 'grade', label: '등급', type: 'select', options: ['일반', 'VIP', '법인'] },
      { key: 'source', label: '유입 경로', type: 'select', options: ['홈페이지', '홈페이지(빠른상담)', '전화', '지인소개', '법인제휴', '병원', '기타'] }, { key: 'interest', label: '관심 상품', type: 'select', options: () => ['', ...(CACHE.products || []).map((p) => p.name)] },
      { key: 'tags', label: '태그 (쉼표로 구분)', type: 'text', full: true }, { key: 'memo', label: '메모', type: 'textarea', rows: 5 },
    ],
  },
  staff: {
    col: 'staff', title: '의전팀', search: ['teamName', 'name', 'phone', 'regions', 'region'], searchLabel: '팀 이름, 팀장 이름, 연락처, 지역',
    desc: '의전팀 명단입니다. 팀마다 <b>담당지역(여러 개)</b>과 <b>의전팀장</b>을 적습니다. 장례 진행에서 이 팀을 고르면 출동·지급 대상이 정해집니다. <b>엑셀 다운로드</b>로 받은 파일을 고쳐 <b>엑셀 업로드</b>로 올리면 한 번에 반영됩니다. (관리번호가 있는 줄은 수정, 없는 줄은 새로 추가 · 엑셀에서 지운 팀은 삭제되지 않습니다)',
    tools: [{ label: '엑셀 다운로드', fn: () => staffXlsxDown() }, { label: '엑셀 업로드', fn: (reload) => staffXlsxUp(reload) }],
    filters: [{ key: '_region', label: '담당지역', options: REGIONS, match: (r, v) => regionsOf(r).includes(v) }],
    columns: [{ label: '의전팀 이름', render: (r) => `<span class="strong">${esc(r.teamName || '-')}</span>` }, { label: '담당지역', render: regionTags }, { label: '의전팀장', key: 'name' }, { label: '연락처', render: (r) => `<span style="white-space:nowrap">${esc(r.phone || '')}${msgBtns(r.phone, r.name, { label: '의전팀장', to: 'staff', vars: { 의전팀: r.teamName || '', 팀장: r.name || '' } })}</span>` }, { label: '상태', render: (r) => pill(r.status, { 대기: 'ok', 출동중: 'acc', 휴무: '' }) }, { label: '진행 건', num: true, render: (r) => (CACHE.funerals || []).filter((f) => f.staffId === r.id && ['접수', '진행중'].includes(f.status)).length }],
    defaults: { role: '의전팀장', status: '대기', regions: [], defaultFeeType: '비율', defaultFeeValue: 0 },
    fields: (d) => [{ key: 'teamName', label: '의전팀 이름', type: 'text', required: true, placeholder: '예: 서울남부 1팀' }, { key: 'name', label: '의전팀장 이름', type: 'text', required: true }, { key: 'phone', label: '연락처', type: 'text', placeholder: '010-0000-0000' }, { key: 'status', label: '상태', type: 'select', options: ['대기', '출동중', '휴무'] },
      { key: 'regions', label: '담당지역 (여러 개 선택)', type: 'regions', full: true, value: regionsOf(d) },
      { key: 'license', label: '자격증', type: 'textarea', rows: 2, full: true, placeholder: '예: 장례지도사 1급 (2015 취득), 장례지도사 국가자격 등', hint: '목록에는 안 보이고 이 상세 화면에서만 봅니다' },
      { type: 'section', label: '정산·지급 정보' },
      { key: 'defaultFeeType', label: '기본 수수료 방식', type: 'select', options: ['비율', '정액'], hint: '행사마다 장례 진행 화면에서 바꿀 수 있습니다' }, { key: 'defaultFeeValue', label: '기본 수수료', type: 'number', hint: '비율이면 % (예: 15), 정액이면 원 (예: 500000)' },
      { key: 'bank', label: '은행', type: 'text', placeholder: '국민은행' }, { key: 'bankAccount', label: '계좌번호', type: 'text', noAutofill: true }, { key: 'accountHolder', label: '예금주', type: 'text' },
      { key: 'memo', label: '메모', type: 'textarea' }],
  },
  admins: {
    col: 'admins', title: '관리자 계정', search: ['username', 'name'],
    desc: '관리자 계정을 만들고 <b>계정마다 쓸 수 있는 메뉴</b>를 정합니다. 마스터는 모든 메뉴와 관리자·권한, 활동 기록을 볼 수 있고, 일반 관리자는 체크한 메뉴만 보이며 서버에서도 막힙니다.',
    columns: [{ label: '아이디', render: (r) => `<span class="strong">${esc(r.username)}</span>` }, { label: '이름', key: 'name' }, { label: '권한', render: (r) => pill(r.role === 'super' ? '마스터' : '일반 관리자', { 마스터: 'acc' }) }, { label: '쓸 수 있는 메뉴', render: (r) => r.role === 'super' ? '<span class="hint" style="margin:0">전체</span>' : `<span title="${esc((r.perms || []).map((k) => ACCESS.MENU_LABEL[k]).join(', '))}">${(r.perms || []).length}개</span>` }, { label: '2단계 인증', render: (r) => r.totpOn ? `${pill('구글 OTP', { '구글 OTP': 'ok' })} <button type="button" class="btn btn-xs" data-totp-reset="${esc(r.id)}" title="휴대폰 분실·교체 때">초기화</button>` : r.phone ? '<span class="hint" style="margin:0">문자</span>' : '<span class="hint" style="margin:0;color:var(--warn)">없음</span>' }, { label: '최근 접속', render: (r) => r.lastLogin ? `${dt(r.lastLogin)}<div class="sub">IP ${esc(r.lastLoginIp || '-')}</div>` : '<span class="hint" style="margin:0">없음</span>' }, { label: '사용', key: 'active', toggle: true }],
    defaults: { role: 'staff', active: true, perms: ['inquiries', 'customers', 'funerals'] },
    fields: (d) => [{ key: 'username', label: '아이디', type: 'text', required: !d.id }, { key: 'name', label: '이름', type: 'text' }, { key: 'phone', label: '휴대폰 (회원정보 열람 문자 인증용)', type: 'text', placeholder: '010-0000-0000', noAutofill: true, hint: '헬스플러스 회원정보를 볼 때 이 번호로 인증번호가 갑니다. 본인 번호만 넣으세요.' }, { key: 'password', label: d.id ? '새 비밀번호 (변경 시에만)' : '비밀번호', type: 'text', inputType: 'password', required: !d.id }, { key: 'role', label: '권한', type: 'select', options: [['staff', '일반 관리자 (아래 체크한 메뉴만)'], ['super', '마스터 (모든 메뉴·권한 관리)']] }, { key: 'active', label: '사용', type: 'switch' }, { key: 'loginLog', label: '최근 로그인 기록 (접속 IP)', type: 'readonly', html: true, full: true, render: () => (d.loginHistory || []).length ? `<table class="t" style="width:100%;font-size:12.5px"><thead><tr><th>일시</th><th>IP</th><th>기기</th></tr></thead><tbody>${d.loginHistory.map((x) => `<tr><td>${dt(x.at)}</td><td><code>${esc(x.ip || '-')}</code></td><td>${esc(x.device || '')}</td></tr>`).join('')}</tbody></table>` : '아직 로그인 기록이 없습니다.' }, { key: 'perms', label: '쓸 수 있는 메뉴 (일반 관리자)', type: 'perms', full: true, hint: '마스터로 지정하면 이 설정과 상관없이 모든 메뉴를 씁니다. 대시보드·비밀번호 변경은 누구나 씁니다.' }],
  },
};

/* ---------------- 화면 ---------------- */
/** 왼쪽 메뉴 묶음 하나 (접기·펼치기·고정) */
const grpHtml = (g, items) => `<div class="grp ${g ? 'fold' : ''}" ${g ? `data-g="${g}"` : ''}>${g ? `<div class="grp-h" role="button" tabindex="0" aria-expanded="false"><span>${g}</span><button type="button" class="pin" title="고정 열림 (항상 펼쳐 두기)" aria-label="${g} 고정 열림"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 5 3 3v2H7v-2l3-3z"/><path d="M12 14v6"/></svg></button><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></div>` : ''}<div class="grp-b">${items.map(([k, t, i]) => `<a href="#/${k}" data-k="${k}">${icon(i)} ${t}${['inquiries', 'members', 'partners'].includes(k) ? `<b class="cnt" data-cnt="${k}" hidden></b>` : ''}</a>`).join('')}</div></div>`;
/* 왼쪽 메뉴: 큰 구분(섹션) → 묶음(접기·펼치기) → 메뉴 */
const NAV_SECTIONS = [
  ['고객 관리', ['상담·고객', '헬스플러스']],
  ['콘텐츠 관리', ['상품', '배너·팝업', '게시판']],
  ['운영·설정', ['SNS', '사이트 관리', '설정']],
];
const NAV = [
  ['', [['dashboard', '대시보드', 'dash'], ['visits', '접속 통계', 'hist']]],
  ['상담·고객', [['inquiries', '상담신청', 'inq'], ['customers', '고객 DB', 'users'], ['partners', '제휴 법인 DB', 'biz'], ['funerals', '장례 진행', 'flower'], ['settlement', '정산·매출', 'won'], ['staff', '의전팀', 'staff'], ['retention', '보관기간·파기', 'lock']]],
  ['헬스플러스', [['members', '헬스플러스 회원', 'user'], ['membership', '가입·결제 설정', 'set']]],
  ['상품', [['products', '상품 관리', 'box'], ['extras', '추가품목 정찰가', 'tag']]],
  ['배너·팝업', [['banners', '배너 관리', 'banner'], ['popups', '팝업 관리', 'pop']]],
  ['게시판', [['boards', '게시판 관리', 'board'], ['posts', '게시글 관리', 'doc'], ['reviews', '메인 후기 카드', 'star'], ['faqs', '자주 묻는 질문', 'faq']]],
  ['SNS', [['sns-studio', 'SNS 배포', 'share'], ['sns-history', '배포 이력', 'hist'], ['sns-accounts', 'SNS 계정', 'key']]],
  ['사이트 관리', [['settings', '기본정보·SEO', 'set'], ['typography', '글씨체·글자 크기', 'text'], ['geo', 'AI 검색·GEO 최적화', 'text'], ['menus', '메뉴 관리', 'menu'], ['sections', '메인 섹션 노출', 'layout'], ['content', '화면 콘텐츠', 'text'], ['pages', '페이지 관리', 'page'], ['brochure', '소개서(PPT) 관리', 'doc'], ['notify', '상담 알림(문자)', 'bell'], ['custmsg', '고객 안내 문자', 'bell']]],
  ['설정', [['admins', '관리자·권한', 'lock'], ['vault', '회원정보 금고 (암호화)', 'key'], ['access', '관리자 접속 보안 (VPN)', 'lock'], ['pg', '결제 모듈 (이노페이)', 'won'], ['activity', '활동 기록·접속', 'hist'], ['password', '비밀번호·구글 OTP', 'key']]],
];
const TITLES = Object.fromEntries(NAV.flatMap(([, items]) => items.map(([k, t]) => [k, t])));
const SCREENS = {};
let ME = null;

function showLogin(msg) {
  stopIdleWatch(); stopUsbWatch();
  document.body.innerHTML = `<div class="login"><form><h1>3일의약속</h1><p>관리자 로그인</p>${msg ? `<p class="hint" role="alert" style="margin:0 0 12px;color:var(--bad)">${esc(msg)}</p>` : ''}
    <div class="fld"><input class="inp" name="u" placeholder="아이디" autocomplete="username" style="height:46px"></div>
    <div class="fld"><input class="inp" name="p" type="password" placeholder="비밀번호" autocomplete="current-password" style="height:46px"></div>
    <button class="btn btn-p">로그인</button><button type="button" class="btn" id="vpnHelp" style="margin-top:8px;width:100%">📲 다른 기기에 VPN 앱 설치하기</button>${window.AddHome && AddHome.canShow() ? '<div class="row" style="gap:8px;margin-top:8px"><button type="button" class="btn" id="homeAdmin" style="flex:1">🏠 관리자 바로가기</button><button type="button" class="btn" id="homeSite" style="flex:1">🌐 홈페이지 바로가기</button></div>' : ''}${window.BASE !== undefined ? '<p class="hint" style="margin-top:14px">데모 마스터: admin / admin1234<br>데모 일반 관리자: manager / manager1234</p>' : ''}</form></div>`;
  const form = $('form');
  if ($('#homeAdmin')) {
    $('#homeAdmin').onclick = () => AddHome.open({ name: '3일의약속 관리', icon: 'icons/icon-192.png', note: '바로가기를 눌러도 <b>VPN을 켠 상태</b>에서만 관리자 화면이 열립니다.' });
    $('#homeSite').onclick = () => open('../?addhome=1', '_blank');
  }
  $('#vpnHelp').onclick = () => dialog('VPN 앱 설치 안내', '<iframe src="vpn-help.html" title="VPN 앱 설치 안내" style="width:100%;height:68vh;border:0;border-radius:10px;background:#f6f3ee"></iframe>', [['닫기', 'btn-p', (c) => c()]]);
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api('/api/admin/login', { method: 'POST', body: { username: form.u.value, password: form.p.value } });
      if (r.otp) return askLoginCode(form, r);
      if (r.notice) sessionStorage.setItem('loginNotice', r.notice);
      boot();
    } catch (er) { toast(er.message, 1); }
  };
}
/** 로그인 2단계 (USB 방식): 본인 USB 열쇠 파일 고르기 → 로그인 + 개인정보 열림 */
function askLoginUsb(form, r) {
  const touch = /Android|iPad|iPhone|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canPick = 'showOpenFilePicker' in window && !touch;
  form.innerHTML = `<h1>3일의약속</h1><p>USB 열쇠 인증</p>
    <p class="hint" style="margin:0 0 14px;line-height:1.6">USB를 꽂고 <b>내 열쇠 파일(.3pkey)</b>을 골라 주세요.${canPick ? '<br>USB를 빼면 개인정보가 바로 잠깁니다.' : '<br>이 기기는 USB 확인이 안 돼 4시간 뒤 개인정보가 잠깁니다.'}</p>
    <button type="button" class="btn btn-p" data-pick style="width:100%;min-height:50px">🔑 USB에서 열쇠 파일 고르기</button>
    <p style="margin-top:14px"><a href="#" data-back class="hint">처음으로</a></p>`;
  $('[data-back]', form).onclick = (e) => { e.preventDefault(); showLogin(); };
  const send = async (file, hd) => {
    try {
      const v = await api('/api/admin/login/verify', { method: 'POST', body: { ticket: r.ticket, file, presence: !!hd } });
      if (hd && v.piiOpen) sessionStorage.setItem('usbKid', file.kid), (window.__usbHandle = hd);
      sessionStorage.setItem('loginNotice', 'USB 열쇠로 로그인했습니다 · 고객 개인정보가 열렸습니다'); boot();
    } catch (er) { toast(er.message, 1); if (/처음부터/.test(er.message)) setTimeout(showLogin, 1200); }
  };
  $('[data-pick]', form).onclick = async () => {
    try {
      if (canPick) { const [hd] = await window.showOpenFilePicker({ types: [{ description: '3일의약속 열쇠 파일', accept: { 'application/json': ['.3pkey'] } }] }); return send(readKeyFile(await (await hd.getFile()).text()), hd); }
      const inp = document.createElement('input'); inp.type = 'file'; if (!touch) inp.accept = '.3pkey,application/json';
      inp.onchange = async () => { try { send(readKeyFile(await inp.files[0].text())); } catch (er) { toast(er.message, 1); } };
      inp.click();
    } catch (er) { if (er.name !== 'AbortError') toast(er.message, 1); }
  };
}
/** 로그인 2단계: 구글 OTP 앱 6자리 또는 본인 휴대폰 인증번호 */
function askLoginCode(form, r) {
  if (r.method === 'usb') return askLoginUsb(form, r);
  const T = r.method === 'totp';
  form.innerHTML = `<h1>3일의약속</h1><p>${T ? '구글 OTP 인증' : '휴대폰 인증'}</p>
    <p class="hint" style="margin:0 0 14px;line-height:1.6" data-msg>${T ? '휴대폰의 <b>Google Authenticator</b> 앱에서<br><b>3일의약속</b> 6자리를 넣어 주세요.' : `<b>${esc(r.to)}</b> 로 인증번호를 보냈습니다.<br>5분 안에 넣어 주세요.`}</p>
    <div class="fld"><input class="inp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="${T ? '앱의 6자리' : '인증번호 6자리'}" style="height:50px;font-size:20px;letter-spacing:.25em;text-align:center"></div>
    <button class="btn btn-p">확인</button>
    <p style="margin-top:14px;display:flex;justify-content:space-between;gap:10px"><a href="#" data-back class="hint">처음으로</a>${T && r.canSms ? '<a href="#" data-sms class="hint">앱을 못 쓰면 문자로 받기</a>' : ''}</p>`;
  if (r.testCode && r.testCode !== 'totp') toast(`데모 인증번호: ${r.testCode}`);
  setTimeout(() => form.code.focus(), 50);
  $('[data-back]', form).onclick = (e) => { e.preventDefault(); showLogin(); };
  const sms = $('[data-sms]', form);
  if (sms) sms.onclick = async (e) => {
    e.preventDefault();
    try { const s = await api('/api/admin/login/sms', { method: 'POST', body: { ticket: r.ticket } }); $('[data-msg]', form).innerHTML = `<b>${esc(s.to)}</b> 로 인증번호를 보냈습니다.<br>5분 안에 넣어 주세요.`; form.code.placeholder = '인증번호 6자리'; sms.remove(); if (s.testCode) toast(`데모 인증번호: ${s.testCode}`); form.code.focus(); }
    catch (er) { toast(er.message, 1); }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    try { const v = await api('/api/admin/login/verify', { method: 'POST', body: { ticket: r.ticket, code: form.code.value } }); if (v.piiOpen) sessionStorage.setItem('loginNotice', '2단계 인증으로 로그인했습니다 · 고객 개인정보가 열렸습니다'); boot(); }
    catch (er) { toast(er.message, 1); if (/처음부터/.test(er.message)) setTimeout(showLogin, 1200); }
  };
}

async function boot() {
  try { const ss = await api('/api/admin/session'); if (!ss.loggedIn) { showLogin(); return; } ME = ss.admin; } catch { showLogin(); return; }
  const secOf = (g) => (NAV_SECTIONS.find(([, gs]) => gs.includes(g)) || [''])[0];
  let lastSec = '';
  document.body.innerHTML = `<div class="app"><aside class="side"><div class="brand"><b>3일의약속</b><small>ADMIN</small><a class="site-link" href="${(window.BASE || '') + '/index.html'}" target="_blank" rel="noopener">${icon('ext')} 홈페이지 보기</a></div>
    ${NAV.map(([g, all]) => [g, all.filter(([k]) => ACCESS.can(ME, k))]).filter(([, items]) => items.length).map(([g, items]) => { const sec = secOf(g); const head = sec && sec !== lastSec ? `<div class="nav-sec">${sec}</div>` : ''; lastSec = sec || lastSec; return head + grpHtml(g, items); }).join('')}
    <div class="grp grp-end"><a href="#" id="logout">${icon('out')} 로그아웃</a></div></aside>`
    + `<div class="main"><div class="topbar"><button class="mbtn">${icon('bars')}</button><h2 id="ttl"></h2><span class="sp"></span><span class="who">${((n, r) => esc(n) + (n === r ? '' : ` <small>(${r})</small>`))(ME.name || ME.username, ME.role === 'super' ? '마스터' : '관리자')}</span></div><div class="content" id="content"></div></div></div>`;
  initNavFold();
  $('#logout').onclick = async (e) => { e.preventDefault(); stopUsbWatch(); try { await api('/api/admin/vault/end', { method: 'POST', body: { reason: '로그아웃' } }); } catch {} await api('/api/admin/logout', { method: 'POST' }); showLogin(); };
  if (vaultUser()) vaultRefresh();
  startIdleWatch();
  if (window.__usbHandle && sessionStorage.getItem('usbKid')) { startUsbWatch(window.__usbHandle, sessionStorage.getItem('usbKid')); window.__usbHandle = null; }
  { const n = sessionStorage.getItem('loginNotice'); if (n) { sessionStorage.removeItem('loginNotice'); setTimeout(() => toast(n, /잠긴/.test(n) ? 1 : 0), 400); } }
  $('.mbtn').onclick = () => $('.side').classList.toggle('on');
  if (ME.mustChange) setTimeout(() => toast('초기 비밀번호를 사용 중입니다. [설정 > 비밀번호·구글 OTP]에서 바꿔주세요.', 1), 600);
  addEventListener('hashchange', route);
  route();
}
/* 왼쪽 메뉴 접기·펼치기 + 고정 열림 (이 브라우저에 기억) */
const navFold = {
  st() { try { const r = localStorage.getItem('adm_nav'); const v = r ? JSON.parse(r) : { pin: { '상담·고객': true } }; if (v.pin && v.pin.고객관리) { v.pin['상담·고객'] = true; delete v.pin.고객관리; } return v; } catch { return {}; } }, // 처음엔 상담·고객만 고정
  save(v) { try { localStorage.setItem('adm_nav', JSON.stringify(v)); } catch {} },
  apply() {
    const v = this.st(); const open = v.open || {}, pin = v.pin || {};
    $$('.side .grp.fold').forEach((g) => {
      const k = g.dataset.g, on = !!(pin[k] || open[k]);
      g.classList.toggle('open', on); g.classList.toggle('pinned', !!pin[k]);
      $('.grp-h', g).setAttribute('aria-expanded', on); $('.pin', g).setAttribute('aria-pressed', !!pin[k]);
      $('.pin', g).title = pin[k] ? '고정 해제' : '고정 열림 (항상 펼쳐 두기)';
    });
  },
  open(k, on) { const v = this.st(); v.open = { ...(v.open || {}), [k]: on }; this.save(v); this.apply(); },
  toggle(k) { const v = this.st(); if ((v.pin || {})[k]) return; this.open(k, !(v.open || {})[k]); },
  pin(k) { const v = this.st(); v.pin = { ...(v.pin || {}), [k]: !(v.pin || {})[k] }; if (!v.pin[k]) v.open = { ...(v.open || {}), [k]: true }; this.save(v); this.apply(); },
  all(on) { const v = this.st(); v.open = {}; $$('.side .grp.fold').forEach((g) => (v.open[g.dataset.g] = on)); this.save(v); this.apply(); },
};
function initNavFold() {
  const side = $('.side');
  const tools = h('<div class="nav-tools"><button type="button" data-a="1">모두 펼치기</button><button type="button" data-a="0">모두 접기</button></div>');
  side.insertBefore(tools, $('.grp', side));
  tools.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) navFold.all(b.dataset.a === '1'); };
  side.addEventListener('click', (e) => {
    const pin = e.target.closest('.pin'); if (pin) { e.stopPropagation(); navFold.pin(pin.closest('.grp').dataset.g); return; }
    const hd = e.target.closest('.grp-h'); if (hd) navFold.toggle(hd.closest('.grp').dataset.g);
  });
  side.addEventListener('keydown', (e) => { const hd = e.target.closest('.grp-h'); if (hd && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); navFold.toggle(hd.closest('.grp').dataset.g); } });
  navFold.apply();
}
function go(r) { location.hash = '#/' + r; }
async function route() {
  $$('.ov').forEach((o) => o.remove());
  const [path] = location.hash.replace(/^#\//, '').split('?');
  const key = path || 'dashboard';
  $$('.side a').forEach((a) => a.classList.toggle('on', a.dataset.k === key));
  const ag = $(`.side a[data-k="${key}"]`)?.closest('.grp.fold'); if (ag) navFold.open(ag.dataset.g, true);
  $('.side').classList.remove('on');
  $('#ttl').textContent = TITLES[key] || '';
  const root = $('#content');
  if (TITLES[key] && !ACCESS.can(ME, key)) { root.innerHTML = '<div class="empty">이 메뉴를 쓸 권한이 없습니다.<br>마스터에게 권한을 요청하세요.</div>'; return; }
  root.innerHTML = '<div class="empty">불러오는 중…</div>';
  try {
    await loadRefs();
    [CACHE.posts, CACHE.menus, CACHE.inquiries, CACHE.funerals] = await Promise.all(['posts', 'menus', 'inquiries', 'funerals'].map(safeList));
    paintCnt('inquiries', CACHE.inquiries.filter((i) => ['접수', '상담중'].includes(i.status)).length);
    if (ACCESS.can(ME, 'members')) safeList('members').then((ms) => paintCnt('members', ms.filter((m) => m.seen === false).length));
    refreshPartnerBadge();
    if (SCREENS[key]) await SCREENS[key](root);
    else if (R[key]) {
      const cfg = { ...R[key] };
      if (key === 'posts') { const b = new URLSearchParams(location.hash.split('?')[1]).get('board'); if (b) cfg.filterPreset = { boardId: b }; }
      await listScreen(root, cfg);
      if (cfg.filterPreset) $$('[data-f]', root).forEach((s) => s.dispatchEvent(new Event('change')));
    } else root.innerHTML = '<div class="empty">없는 메뉴입니다.</div>';
  } catch (e) { root.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

/* 왼쪽 메뉴 빨간 숫자 (신규 상담 · 확인 안 한 새 헬스플러스 회원) */
function paintCnt(k, n) { const c = $(`.side [data-cnt="${k}"]`); if (c) { c.hidden = !n; c.textContent = n; } }

/* 대시보드 */
SCREENS.dashboard = async (root) => {
  const d = await api('/api/admin/dashboard');
  const rc = await api('/api/admin/retention/count').catch(() => ({ expired: 0 }));
  const v = d.visits || { today: { uv: 0, pv: 0 }, yesterday: { uv: 0, pv: 0 }, days: [] };
  const m = d.members || {}, pt = d.partners || {}, bs = d.byStatus || {};
  const diff = v.today.uv - v.yesterday.uv;
  const n = (x) => Number(x || 0).toLocaleString('ko-KR');
  const stat = (label, val, unit, opt = {}) => `<${opt.href ? `a href="${opt.href}"` : 'div'} class="dg-stat ${opt.warn ? 'warn' : ''}"><small>${label}</small><strong>${val}<em>${unit}</em></strong>${opt.sub ? `<span>${opt.sub}</span>` : ''}</${opt.href ? 'a' : 'div'}>`;
  const group = (ic, title, href, stats, extra = '') => `<section class="dg"><header><span class="dg-ic">${icon(ic)}</span><h3>${title}</h3><span class="sp"></span>${href ? `<a class="dg-more" href="${href}">자세히</a>` : ''}</header><div class="dg-stats">${stats.join('')}</div>${extra}</section>`;
  // 오늘 할 일: 0이 아닌 것만 눈에 띄게
  const todo = [['#/inquiries', '연락 전 상담', d.newInquiries, '건'], ['#/partners', '제휴 법인 접수 대기', pt.requests, '건'], ['#/partners', '포털 비밀번호 초기화', pt.resets, '건'], ['#/partners', '제휴 종료 임박', pt.ending, '곳'], ['#/members', '헬스플러스 결제 전', m.unpaid, '명'], ['#/funerals', '장례 미수금', d.unpaid, '원']];
  const todoOn = todo.filter((t) => Number(t[2]) > 0);
  // 최근 14일 (방문자·상담신청 같은 눈금, 막대 위 숫자)
  const days = d.trend.map((t, k) => ({ day: t.day, inq: t.count, uv: (v.days[k] || {}).uv || 0 }));
  const mx = Math.max(1, ...days.map((x) => Math.max(x.uv, x.inq)));
  const chart = `<div class="dg-chart"><div class="lg"><i class="lg-uv"></i>방문자 <i class="lg-inq"></i>상담신청 <span class="sp"></span><span>최근 14일</span></div><div class="chart chart2">${days.map((x) => `<div class="b" title="${x.day} · 방문자 ${x.uv}명 · 상담신청 ${x.inq}건"><div class="bars"><div class="col uv"><em>${x.uv || ''}</em><i style="height:${(x.uv / mx) * 100}px"></i></div><div class="col inq"><em>${x.inq || ''}</em><i style="height:${(x.inq / mx) * 100}px"></i></div></div><span>${x.day.slice(5).replace('-', '.')}</span></div>`).join('')}</div></div>`;
  const inqList = `<div class="dg-list">${d.recentInquiries.slice(0, 5).map((i) => `<a href="#/inquiries">${pill(i.status, ST_INQ)}<b>${esc(maskN(i.name))}</b><span>${esc(i.partnerName || i.category || '')} · ${esc(i.partnerKind || i.type || '')}</span><span class="sp"></span><span class="sub">${dt(i.createdAt)}</span></a>`).join('') || '<p class="dg-none">최근 상담이 없습니다</p>'}</div>`;
  const funList = `<div class="dg-list">${d.activeFunerals.slice(0, 5).map((f) => `<a href="#/funerals?open=${esc(f.id)}">${pill(f.status, ST_FUN)}<b>${esc(maskN(f.deceased || ''))}</b><span>${esc(f.funeralHall || '장례식장 미정')}</span><span class="sp"></span><span class="sub">${esc(f.startDate || '')}</span></a>`).join('') || '<p class="dg-none">진행 중인 장례가 없습니다</p>'}</div>`;
  const today = new Date(Date.now() + 9 * 3600e3); const W = '일월화수목금토'[today.getUTCDay()];
  root.innerHTML = (rc.expired ? `<a href="#/retention" class="card" style="display:flex;gap:10px;align-items:center;padding:14px 18px;margin-bottom:14px;border-color:#f0c4bd;background:var(--bad-bg);color:var(--bad);font-weight:600">${icon('lock')} 보관기간(${rc.days}일)이 지난 고객 ${rc.expired}명이 있습니다. 엑셀로 보관한 뒤 파기해 주세요. →</a>` : '') + `
  <div class="dg-top"><div><small>${today.getUTCFullYear()}년 ${today.getUTCMonth() + 1}월 ${today.getUTCDate()}일 (${W})</small><h2>오늘 할 일 ${todoOn.length ? `<b>${todoOn.length}</b>` : ''}</h2></div>
    <div class="dg-todo">${todoOn.length ? todoOn.map(([href, l, c, u]) => `<a href="${href}"><span>${l}</span><b>${u === '원' ? won(c) : n(c)}${u}</b></a>`).join('') : '<p>밀린 일이 없습니다. 좋은 하루 보내세요.</p>'}</div></div>
  <div class="dg-grid">
    ${group('hist', '사이트 방문', '#/visits', [stat('오늘 방문자', n(v.today.uv), '명', { sub: `어제보다 <b class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '+' : ''}${diff}</b>` }), stat('어제 방문자', n(v.yesterday.uv), '명'), stat('오늘 페이지 보기', n(v.today.pv), '회')], chart)}
    ${group('inq', '상담·고객', '#/inquiries', [stat('오늘 상담신청', n(d.todayInquiries), '건', { href: '#/inquiries' }), stat('연락 전', n(d.newInquiries), '건', { href: '#/inquiries', warn: d.newInquiries > 0 }), stat('상담중', n(bs['상담중']), '건', { href: '#/inquiries' }), stat('고객 DB', n(d.customers), '명', { href: '#/customers' })], inqList)}
    ${group('flower', '장례', '#/funerals', [stat('진행 중', n(d.ongoingFunerals), '건', { href: '#/funerals' }), stat('이번 달 장례', n(d.monthFunerals), '건'), stat('이번 달 매출', won(d.monthRevenue), '원', { href: '#/settlement' }), stat('미수금', won(d.unpaid), '원', { warn: d.unpaid > 0 })], funList)}
    <div class="dg-col">
      ${group('users', '헬스플러스', '#/members', [stat('전체 회원', n(m.total), '명', { href: '#/members' }), stat('이번 달 신규', n(m.month), '명'), stat('결제 전', n(m.unpaid), '명', { href: '#/members', warn: m.unpaid > 0, sub: m.unpaid ? '수기 결제 필요' : '' })])}
      ${group('biz', '제휴 법인', '#/partners', [stat('제휴중 법인', n(pt.active), '곳', { href: '#/partners' }), stat('포털 접수 대기', n(pt.requests), '건', { href: '#/inquiries', warn: pt.requests > 0 }), stat('종료 임박 (3개월)', n(pt.ending), '곳', { href: '#/partners', warn: pt.ending > 0 }), stat('비밀번호 초기화', n(pt.resets), '건', { href: '#/partners', warn: pt.resets > 0 })])}
    </div>
  </div>`;
};

/* 접속 통계 (누적): 기간별 합계 · 들어온 곳 · 많이 본 페이지 · 날짜별 표 · 엑셀 */
SCREENS.visits = async (root) => {
  const { days } = await api('/api/admin/visits');
  const kst = (n) => new Date(Date.now() + 9 * 3600e3 - n * 86400e3).toISOString().slice(0, 10);
  const T = kst(0), month = T.slice(0, 7), lm = (() => { const d = new Date(T + 'T00:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
  const sum = (f) => days.filter(f).reduce((a, x) => ({ uv: a.uv + x.uv, pv: a.pv + x.pv }), { uv: 0, pv: 0 });
  const per = [['오늘', (x) => x.day === T], ['어제', (x) => x.day === kst(1)], ['최근 7일', (x) => x.day > kst(7)], ['최근 30일', (x) => x.day > kst(30)], ['이번 달', (x) => x.day.startsWith(month)], ['지난달', (x) => x.day.startsWith(lm)], ['누적 (전체)', () => true]];
  let range = 30;
  const draw = () => {
    const pick = days.filter((x) => range === 0 || x.day > kst(range));
    const ref = {}, pages = {}; pick.forEach((x) => { Object.entries(x.ref || {}).forEach(([k, n]) => (ref[k] = (ref[k] || 0) + n)); Object.entries(x.pages || {}).forEach(([k, n]) => (pages[k] = (pages[k] || 0) + n)); });
    const refL = Object.entries(ref).sort((a, b) => b[1] - a[1]), refT = refL.reduce((a, [, n]) => a + n, 0) || 1;
    const pageL = Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const pname = (k) => ({ '/index.html': '홈', '/join.html': '헬스플러스 가입', '/join.html?check=1': '가입 확인하기' }[k] || k.replace('/page.html?p=', '페이지: ').replace('/board.html?b=', '게시판: '));
    root.innerHTML = `<p class="desc">홈페이지 방문 통계를 날마다 쌓아 둡니다 (최대 400일). <b>방문자</b>는 하루에 같은 사람을 한 번만, <b>페이지 보기</b>는 열 때마다 셉니다. 검색 로봇은 빼고, 개인을 알아볼 수 있는 정보는 남기지 않습니다.</p>
      <div class="kpis kpis-7">${per.map(([l, f]) => { const v = sum(f); return `<div class="kpi"><small>${l}</small><strong>${v.uv.toLocaleString('ko-KR')}<em>명</em></strong><span class="kpi-sub">페이지 ${v.pv.toLocaleString('ko-KR')}회</span></div>`; }).join('')}</div>
      <div class="toolbar"><div class="list-tabs" role="tablist">${[[7, '7일'], [30, '30일'], [90, '90일'], [0, '전체']].map(([n, l]) => `<button type="button" class="${range === n ? 'on' : ''}" data-r="${n}">${l}</button>`).join('')}</div><span class="sp"></span><button class="btn" data-xl>엑셀 다운로드</button></div>
      <div class="grid2"><div class="card"><div class="card-h"><h3>들어온 곳</h3><span class="hint" style="margin:0 0 0 8px">첫 방문 기준</span></div><div class="card-b">${refL.length ? refL.map(([k, n]) => `<div class="vbar"><span>${esc(k)}</span><i style="width:${Math.round((n / refT) * 100)}%"></i><b>${n.toLocaleString('ko-KR')}명 · ${Math.round((n / refT) * 100)}%</b></div>`).join('') : '<p class="hint">아직 쌓인 기록이 없습니다.</p>'}</div></div>
        <div class="card"><div class="card-h"><h3>많이 본 페이지</h3></div><div class="tw"><table class="t"><tbody>${pageL.map(([k, n]) => `<tr><td>${esc(pname(k))}</td><td class="num"><b>${n.toLocaleString('ko-KR')}</b>회</td></tr>`).join('') || '<tr><td class="empty">아직 없습니다</td></tr>'}</tbody></table></div></div></div>
      <div class="card"><div class="card-h"><h3>날짜별</h3><span class="hint" style="margin:0 0 0 8px">${pick.length}일</span></div><div class="tw" style="max-height:520px;overflow:auto"><table class="t"><thead><tr><th>날짜</th><th class="num">방문자</th><th class="num">페이지 보기</th><th>들어온 곳 (많은 순)</th></tr></thead><tbody>${[...pick].reverse().map((x) => `<tr><td>${x.day}</td><td class="num"><b>${x.uv}</b></td><td class="num">${x.pv}</td><td class="sub">${Object.entries(x.ref || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${esc(k)} ${n}`).join(' · ')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">아직 쌓인 기록이 없습니다</td></tr>'}</tbody></table></div></div>`;
    $$('[data-r]', root).forEach((b) => (b.onclick = () => { range = Number(b.dataset.r); draw(); }));
    $('[data-xl]', root).onclick = () => xlSave(`3일의약속_접속통계_${T}`, (wb) => {
      xlSheet(wb, '날짜별', [{ key: 'day', label: '날짜', width: 12 }, { key: 'uv', label: '방문자', width: 10 }, { key: 'pv', label: '페이지 보기', width: 12 }, { key: 'refs', label: '들어온 곳', width: 60 }], [...pick].reverse().map((x) => ({ ...x, refs: Object.entries(x.ref || {}).map(([k, n]) => `${k} ${n}`).join(', ') })));
      xlSheet(wb, '들어온 곳', [{ key: 'k', label: '들어온 곳', width: 14 }, { key: 'n', label: '방문자', width: 10 }, { key: 'p', label: '비율(%)', width: 10 }], refL.map(([k, n]) => ({ k, n, p: Math.round((n / refT) * 100) })));
      xlSheet(wb, '많이 본 페이지', [{ key: 'k', label: '페이지', width: 40 }, { key: 'n', label: '보기 수', width: 10 }], Object.entries(pages).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k: pname(k), n })));
    }, pick.length);
  };
  draw();
};

/* 기본정보 */
SCREENS.settings = async (root) => {
  const s = await api('/api/admin/settings');
  const f = buildForm([
    { type: 'section', label: '로고·브랜드' }, { key: 'siteName', label: '사이트명', type: 'text' }, { key: 'slogan', label: '슬로건', type: 'text' },
    { key: 'logoText', label: '로고 글자', type: 'text' }, { key: 'logoSub', label: '로고 옆 작은 글자', type: 'text' },
    { key: 'logoImage', label: '로고 이미지 (넣으면 글자 대신 표시)', type: 'image', size: '400×80', note: '투명 배경 PNG · 화면에는 높이 40px로 표시', free: true }, { key: 'favicon', label: '파비콘', type: 'image', size: '64×64', note: '정사각형 PNG' },
    { key: 'accentColor', label: '포인트 색상', type: 'color', hint: '버튼·강조색이 모두 바뀝니다' }, { key: 'siteUrl', label: '홈페이지 주소', type: 'text', placeholder: 'https://www.3promise.com', hint: 'SNS 배포 시 이미지·링크 주소에 사용합니다' },
    { type: 'section', label: '연락처' }, { key: 'phoneConsult', label: '장례상담 번호', type: 'text' }, { key: 'phoneConsultHours', label: '상담 운영시간', type: 'text' },
    { key: 'phoneEmergency', label: '긴급 장례접수 번호', type: 'text' }, { key: 'phoneEmergencyHours', label: '접수 운영시간', type: 'text' },
    { key: 'kakaoUrl', label: '카카오톡 상담 링크', type: 'text' }, { key: 'blogUrl', label: '블로그 링크', type: 'text' }, { key: 'youtubeUrl', label: '유튜브 링크', type: 'text' },
    { type: 'section', label: '검색·분석 (구글 서치콘솔 · 구글 애널리틱스 · 네이버)' },
    { key: 'gscVerify', label: '구글 서치콘솔 소유 확인 코드', type: 'text', full: true, placeholder: '<meta name="google-site-verification" content="..."> 를 통째로 붙여넣어도 됩니다', hint: '서치콘솔 → 속성 추가 → "URL 접두어"에 홈페이지 주소 → 확인 방법 "HTML 태그" → 나온 태그를 여기에 붙여넣고 저장 → 서치콘솔에서 [확인]' },
    { key: 'naverVerify', label: '네이버 서치어드바이저 확인 코드 (선택)', type: 'text', full: true, placeholder: '<meta name="naver-site-verification" content="..."> 통째로 붙여넣어도 됩니다', hint: '네이버 서치어드바이저 → 사이트 등록 → "HTML 태그" 방식 코드' },
    { key: 'analyticsIds', label: '구글 애널리틱스·태그 ID (여러 개는 한 줄에 하나씩)', type: 'textarea', rows: 3, full: true, placeholder: 'G-XXXXXXXXXX\nGTM-XXXXXXX\nAW-123456789', hint: 'G-(구글 애널리틱스4) · GTM-(태그 관리자) · AW-(구글 광고) ID만 적으면, 저장하는 순간 모든 홈페이지 페이지 소스의 <head>에 태그가 들어갑니다. 형식이 틀린 줄은 넣지 않습니다.' },
    { type: 'note', html: `<div class="hint" style="margin:0;line-height:1.8"><b>처음 한 번만</b> ① 위 칸을 채우고 저장 ② 구글 서치콘솔에서 [확인] ③ 서치콘솔 → Sitemaps에 <code>${esc(location.origin)}/sitemap.xml</code> 제출 ④ 애널리틱스 → 실시간 화면에서 내 방문이 보이면 연결 완료입니다.</div>` },
    { type: 'section', label: '카카오톡 공유 (장례비용 공유하기)' },
    { key: 'kakaoShareImage', label: '카카오톡 공유 이미지', type: 'image', size: '800×400', note: '카톡 메시지 맨 위 큰 이미지 · 가로 800 × 세로 400 (2:1) · 비우면 대표 이미지(SEO)를 씁니다', full: true },
    { key: 'kakaoShareTitle', label: '공유 제목', type: 'text', placeholder: '3일의약속 정찰제 장례비용 안내', hint: '굵게 보이는 첫 줄 · 25자 안쪽 권장' },
    { key: 'kakaoShareBtn', label: '첫 번째 버튼 글자', type: 'text', placeholder: '장례비용 보기', hint: '누르면 홈페이지 상품안내로 이동 · 8자 안쪽 권장' },
    { key: 'kakaoShareDesc', label: '공유 설명', type: 'textarea', rows: 3, placeholder: '비우면: 가입비·선납금 없는 후불 정산 + 상품별 가격', hint: '카톡에서는 2~3줄까지만 보입니다', full: true },
    { key: 'kakaoCallBtn', label: '전화 상담 버튼', type: 'switch', text: '"전화 상담" 버튼 넣기 (장례상담 번호로 바로 전화)', default: true },
    { key: 'kakaoJsKey', label: '카카오 JavaScript 키', type: 'text', hint: '넣으면 "나에게 보내기"·"다른 사람에게 보내기"가 카카오톡 보내기 창으로 바로 열립니다 (나와의 채팅 선택). 홈페이지에 공개되는 키라 넣어도 괜찮습니다' },
    { key: 'kakaoRestKey', label: '카카오 REST API 키', type: 'text', secret: true, hint: '(선택) 넣으면 "나에게 보내기"가 카카오 로그인 후 고를 것 없이 나와의 채팅으로 바로 갑니다 · 실제 서버에서만 동작 (서버에만 보관)' },
    { key: 'kakaoClientSecret', label: '카카오 Client Secret (사용 시)', type: 'text', secret: true },
    { type: 'readonly', key: '_kh', label: '카카오 개발자 콘솔 설정', full: true, render: (d) => `플랫폼 Web 도메인: ${d.siteUrl || '홈페이지 주소'} · 카카오 로그인 Redirect URI: ${(d.siteUrl || 'https://도메인')}/api/kakao/callback · 동의항목: 카카오톡 메시지 전송` },
    { type: 'section', label: '카카오 챗봇 스킬 (카톡에서 상담 접수·가입 확인·상품 안내)' },
    { key: 'kakaoSkillKey', label: '카카오 스킬 보안키', type: 'text', secret: true, hint: '아무 긴 글자(영문·숫자 20자 이상)를 정해 넣고, 챗봇 관리자센터 > 스킬 > 헤더값에 이름 X-Skill-Key, 값은 같은 글자로 넣으세요. 비워 두면 누구나 스킬 주소를 부를 수 있습니다.' },
    { type: 'readonly', key: '_ks', label: '챗봇 관리자센터 > 스킬에 넣을 주소', full: true, html: true, render: (d) => { const b = esc((d.siteUrl || 'https://도메인').replace(/\/$/, '')); return `<b>안내 (개인정보 없음)</b><br>상품 안내: ${b}/api/kakao/skill/products<br>헬스플러스 안내: ${b}/api/kakao/skill/membership<br>기업 장례복지 안내: ${b}/api/kakao/skill/corporate<br>장지 안내: ${b}/api/kakao/skill/jangji<br><b style="display:inline-block;margin-top:6px">접수·확인 (이름·연락처를 받음)</b><br>상담 접수: ${b}/api/kakao/skill/consult<br>헬스플러스 가입 확인: ${b}/api/kakao/skill/member<br>기업 제휴 문의 접수: ${b}/api/kakao/skill/corporate-apply<br>장지 상담 접수: ${b}/api/kakao/skill/jangji-apply<div class="hint" style="margin:4px 0 0;width:100%">블록 파라미터 이름: name(이름), phone(휴대폰), region(지역), message(문의), company(회사명, 제휴 문의), method(희망 방식, 장지 상담) · 위 주소는 기본정보의 "홈페이지 주소" 기준입니다 (테스트 서버에서는 https://healthchosun2.mycafe24.com 로 바꿔 넣으세요)</div>`; } },
    { type: 'section', label: '사업자 정보 (하단)' }, { key: 'company', label: '상호', type: 'text' }, { key: 'ceo', label: '대표자', type: 'text' }, { key: 'address', label: '주소', type: 'text', full: true },
    { key: 'bizNo', label: '사업자등록번호', type: 'text' }, { key: 'payAccount', label: '정산서 입금 계좌', type: 'text', placeholder: '예) ○○은행 000-000-000000 ㈜헬스조선', hint: '종이 정산서 결제정보 칸에 인쇄됩니다.' }, { key: 'mailOrderNo', label: '통신판매업신고', type: 'text' }, { key: 'fax', label: '팩스', type: 'text' }, { key: 'email', label: '이메일', type: 'text' }, { key: 'corpEmail', label: '기업 제휴 담당 이메일', type: 'text' },
    { key: 'privacyOfficer', label: '개인정보 보호책임자', type: 'text' }, { key: 'copyright', label: '저작권 문구', type: 'text' },
    { type: 'section', label: '장례 준비 체크리스트 (전화번호·상담 동의 후 다운로드)' },
    { key: 'checklistOn', label: '체크리스트 홈페이지에 보이기', type: 'switch', default: true, hint: '끄면 맨 위 안내 띠, 오른쪽 "체크리스트 받기" 버튼, 홈 화면 체크리스트 카드가 한꺼번에 사라집니다. 파일은 지워지지 않고, 다시 켜면 그대로 나옵니다.' },
    { key: 'ckTopbarOn', label: '체크리스트 · 맨 위 안내 띠', type: 'switch', default: true }, { key: 'ckContactOn', label: '체크리스트 · 홈 상담 영역 카드', type: 'switch', default: true, hint: '홈 화면 맨 아래 상담 영역의 "장례 준비 체크리스트 받기" 카드만 켜고 끕니다. 오른쪽 날개 버튼은 아래 "오른쪽 날개 버튼"에서 켜고 끕니다.' },
    { type: 'section', label: '오른쪽 날개 버튼 (PC 오른쪽에 떠 있는 동그란 버튼)' },
    { key: 'wingOn', label: '날개 버튼 전체 보이기', type: 'switch', default: true, hint: '끄면 PC 오른쪽 동그란 버튼이 모두 사라집니다 (모바일 아래 막대는 그대로).' },
    { key: 'wingEmg', label: '긴급접수 전화', type: 'switch', default: true }, { key: 'wingConsult', label: '장례상담 전화', type: 'switch', default: true },
    { key: 'wingKakao', label: '카카오톡 상담', type: 'switch', default: true }, { key: 'wingForm', label: '온라인 상담신청', type: 'switch', default: true },
    { key: 'wingChecklist', label: '체크리스트 받기', type: 'switch', default: true, hint: '체크리스트를 홈페이지에서 끄면 이 버튼도 함께 숨겨집니다.' }, { key: 'wingTop', label: '맨 위로', type: 'switch', default: true },
    { key: 'checklistUrl', label: '체크리스트 파일', type: 'file', hint: 'PDF 권장 (20MB 이하). 고객이 전화번호를 넣고 상담에 동의하면 바로 내려받습니다. 신청 내역은 상담 관리에 유형 "체크리스트"로 쌓입니다.' },
    { key: 'checklistName', label: '내려받을 때 파일 이름', type: 'text', hint: '예) 3일의약속_장례준비_체크리스트.pdf' },
    { type: 'section', label: '의전팀 단가표 (장례 진행 > 의전팀 정산에서 불러와 씁니다)' },
    { key: 'teamRates', label: '단가표', type: 'lines', footer: false, columns: [{ key: 'type', label: '구분', width: '100px', ph: '인건비' }, { key: 'name', label: '항목', ph: '의전팀장 수당' }, { key: 'unit', label: '단위', width: '140px', ph: '1일' }, { key: 'price', label: '단가', type: 'money', width: '130px' }] },
    { type: 'section', label: '헬스플러스 회원증서' },
    { key: 'certTemplate', label: '회원증서 빈 양식', type: 'image', size: '1500×1062', note: '글자 칸이 비어 있는 증서 그림 · 비워 두면 기본 양식', full: true },
    { type: 'section', label: '공유 미리보기 (카톡·문자·SNS에 홈페이지 주소를 보낼 때)' },
    { key: 'ogImage', label: '공유 이미지', type: 'image', size: '1200×630', note: '가로 1200 × 세로 630 (1.91:1) · JPG 권장 · 1MB 이하', full: true },
    { key: 'ogTitle', label: '공유 제목', type: 'text', full: true, placeholder: '비워 두면 아래 "브라우저 제목"을 씁니다', hint: '카톡 미리보기 굵은 글씨 · 40자 안쪽이 좋습니다' },
    { key: 'ogDescription', label: '공유 설명 문구', type: 'textarea', rows: 2, full: true, placeholder: '비워 두면 아래 "검색 설명문"을 씁니다', hint: '제목 아래 작은 글씨 · 60자 안쪽이 좋습니다' },
    { type: 'note', html: '<p class="hint" style="margin:0">※ 카카오톡은 미리보기를 한동안 기억합니다. 바꾼 뒤 바로 반영하려면 <a href="https://developers.kakao.com/tool/debugger/sharing" target="_blank" rel="noopener">카카오 공유 디버거</a>에서 홈페이지 주소를 넣고 "캐시 초기화"를 누르세요. 페이스북은 <a href="https://developers.facebook.com/tools/debug/" target="_blank" rel="noopener">공유 디버거</a>에서 "다시 가져오기"를 누르면 됩니다.</p>' },
    { type: 'section', label: '검색엔진 (SEO)' }, { key: 'seoTitle', label: '브라우저 제목', type: 'text', full: true }, { key: 'seoDescription', label: '검색 설명문', type: 'textarea', rows: 3 },
  ], s);
  root.innerHTML = '';
  const card = h('<div class="card"><div class="card-b"></div><div class="card-h" style="border-top:1px solid var(--line2);border-bottom:0;justify-content:flex-end"></div></div>');
  $('.card-b', card).appendChild(f.el);
  $('.card-h', card).appendChild(btn('저장', 'btn-p', async () => { await api('/api/admin/settings', { method: 'PUT', body: f.get() }); toast('저장했습니다. 홈페이지에 바로 반영됩니다.'); }));
  root.appendChild(card);
};

/* 메뉴 관리 */
SCREENS.menus = async (root) => {
  const menus = (await api('/api/admin/menus')).sort((a, b) => (a.order || 0) - (b.order || 0));
  const tops = menus.filter((m) => !m.parentId);
  const tlabel = (m) => ({ section: '메인 섹션 #' + m.target, board: '게시판 · ' + ((CACHE.boards.find((b) => b.slug === m.target) || {}).name || m.target), page: '페이지 · ' + ((CACHE.pages.find((p) => p.slug === m.target) || {}).title || m.target), link: '링크 · ' + m.target }[m.type]);
  const row = (m, child) => `<div class="node ${child ? 'child' : ''} ${m.visible ? '' : 'off'}" data-id="${m.id}">
    <span class="ord"><button class="btn btn-xs" data-m="up">▲</button><button class="btn btn-xs" data-m="dn">▼</button></span>
    <span class="lbl">${child ? '└ ' : ''}${esc(m.label)}</span><span class="tg">${esc(tlabel(m))}</span>
    <label class="sw" title="노출/숨김"><input type="checkbox" data-m="vis" ${m.visible ? 'checked' : ''}><span></span></label>
    ${child ? '' : '<button class="btn btn-xs" data-m="addsub">＋ 서브</button>'}<button class="btn btn-xs" data-m="edit">수정</button><button class="btn btn-xs btn-d" data-m="del">삭제</button></div>`;
  root.innerHTML = `<p class="desc">홈페이지 상단 메뉴입니다. <b>스위치를 끄면 메뉴가 숨겨집니다</b> (대메뉴를 숨기면 서브메뉴도 함께 숨겨집니다). ▲▼로 순서를 바꾸세요.</p>
    <div class="toolbar"><span class="sp"></span><button class="btn btn-p" data-m="addtop">＋ 대메뉴 추가</button></div>
    <div class="card tree">${tops.map((t) => row(t) + menus.filter((c) => c.parentId === t.id).map((c) => row(c, 1)).join('')).join('') || '<div class="empty">메뉴가 없습니다.</div>'}</div>`;
  const reload = () => SCREENS.menus(root);
  const edit = (m, parentId) => {
    const isNew = !m;
    const data = m || { parentId: parentId || '', type: 'section', target: 'intro', visible: true, order: (menus.filter((x) => x.parentId === (parentId || '')).length + 1) };
    const fields = [
      { key: 'label', label: '메뉴 이름', type: 'text', required: true },
      { key: 'parentId', label: '위치', type: 'select', options: [['', '대메뉴'], ...tops.filter((t) => t.id !== data.id).map((t) => [t.id, `'${t.label}'의 서브메뉴`])] },
      { key: 'type', label: '연결 종류', type: 'select', options: [['section', '메인 화면 섹션'], ['board', '게시판'], ['page', '페이지'], ['link', '직접 입력 링크']] },
      { key: 'tSection', label: '연결할 섹션', type: 'select', options: [['promise', '3대 약속'], ['intro', '회사소개'], ['products', '상품안내'], ['extras', '추가품목 정찰가'], ['included', '기본 포함 서비스'], ['process', '장례 절차'], ['services', '장지·법인'], ['reviews', '이용후기'], ['board', '최신 게시글'], ['faq', '자주 묻는 질문'], ['contact', '상담신청']], default: data.type === 'section' ? data.target : 'intro' },
      { key: 'tBoard', label: '연결할 게시판', type: 'select', options: CACHE.boards.map((b) => [b.slug, b.name]), default: data.type === 'board' ? data.target : '' },
      { key: 'tPage', label: '연결할 페이지', type: 'select', options: CACHE.pages.map((p) => [p.slug, p.title]), default: data.type === 'page' ? data.target : '' },
      { key: 'tLink', label: '링크 주소', type: 'text', placeholder: 'https://', default: data.type === 'link' ? data.target : '' },
      { key: 'newWindow', label: '새 창으로 열기', type: 'switch' }, { key: 'visible', label: '노출', type: 'switch', text: '메뉴에 표시' },
    ];
    const f = buildForm(fields, data);
    const sync = () => { const t = $('[data-key=type] select', f.el).value; ['tSection', 'tBoard', 'tPage', 'tLink'].forEach((k) => ($(`[data-key=${k}]`, f.el).style.display = { section: 'tSection', board: 'tBoard', page: 'tPage', link: 'tLink' }[t] === k ? '' : 'none')); };
    $('[data-key=type] select', f.el).onchange = sync; sync();
    const dd = dialog(isNew ? '메뉴 추가' : '메뉴 수정', '', [['취소', '', (c) => c()], [isNew ? '추가' : '저장', 'btn-p', async (c) => {
      const v = f.get(); if (!v.label) return toast('메뉴 이름을 입력하세요', 1);
      const target = { section: v.tSection, board: v.tBoard, page: v.tPage, link: v.tLink }[v.type];
      if (!target) return toast('연결 대상을 선택하세요', 1);
      const body = { label: v.label, parentId: v.parentId, type: v.type, target, newWindow: v.newWindow, visible: v.visible, order: data.order };
      if (isNew) await api('/api/admin/menus', { method: 'POST', body }); else await api('/api/admin/menus/' + m.id, { method: 'PUT', body });
      c(); toast('저장했습니다'); reload();
    }]]);
    dd.body.appendChild(f.el); $('.fg', dd.body).style.gridTemplateColumns = '1fr';
  };
  root.onclick = async (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const id = b.closest('[data-id]')?.dataset.id; const m = menus.find((x) => x.id === id);
    const act = b.dataset.m;
    if (act === 'addtop') return edit(null, '');
    if (act === 'addsub') return edit(null, id);
    if (act === 'edit') return edit(m);
    if (act === 'vis') { if (e.target.tagName !== 'INPUT') return; await api('/api/admin/menus/' + id, { method: 'PUT', body: { visible: e.target.checked } }); toast(e.target.checked ? `'${m.label}' 메뉴를 노출합니다` : `'${m.label}' 메뉴를 숨깁니다`); return reload(); }
    if (act === 'del') { const kids = menus.filter((x) => x.parentId === id); if (!(await confirmBox(`'${m.label}' 메뉴를 삭제할까요?${kids.length ? `\n서브메뉴 ${kids.length}개도 함께 삭제됩니다.` : ''}`))) return; for (const k of [...kids, m]) await api('/api/admin/menus/' + k.id, { method: 'DELETE' }); return reload(); }
    if (act === 'up' || act === 'dn') {
      const sibs = menus.filter((x) => x.parentId === m.parentId); const i = sibs.indexOf(m); const j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= sibs.length) return;
      [sibs[i], sibs[j]] = [sibs[j], sibs[i]];
      await Promise.all(sibs.map((x, k) => api('/api/admin/menus/' + x.id, { method: 'PUT', body: { order: k + 1 } })));
      reload();
    }
  };
};

/* 메인 섹션 노출·순서 */
SCREENS.sections = async (root) => {
  let list = await api('/api/admin/main-sections');
  const draw = () => {
    root.innerHTML = `<p class="desc">메인 화면에 보일 섹션과 순서를 정합니다. 내용 수정은 <a href="#/content" style="color:var(--accent)">화면 콘텐츠</a>에서 할 수 있습니다.</p><div class="card tree">${list.map((s, i) => `<div class="node ${s.visible ? '' : 'off'}" data-i="${i}"><span class="ord"><button class="btn btn-xs" data-m="up">▲</button><button class="btn btn-xs" data-m="dn">▼</button></span><span class="lbl">${i + 1}. ${esc(s.label)}</span><span class="tg">#${esc(s.key)}</span><label class="sw"><input type="checkbox" data-m="vis" ${s.visible ? 'checked' : ''}><span></span></label></div>`).join('')}</div>
    <div class="toolbar" style="margin-top:14px"><span class="sp"></span><a class="btn" href="${(window.BASE || '') + '/index.html'}" target="_blank">홈페이지 확인</a><button class="btn btn-p" id="sv">저장</button></div>`;
    $('#sv').onclick = async () => { await api('/api/admin/main-sections', { method: 'PUT', body: list }); toast('저장했습니다'); };
  };
  root.onclick = (e) => {
    const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === 'vis') return;
    const i = +b.closest('[data-i]').dataset.i, j = b.dataset.m === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; draw();
  };
  root.onchange = (e) => { if (e.target.dataset.m === 'vis') { list[+e.target.closest('[data-i]').dataset.i].visible = e.target.checked; draw(); } };
  draw();
};

/* 화면 콘텐츠 (스키마 기반) */
SCREENS.content = async (root) => {
  const { schema, content } = await api('/api/admin/content');
  root.innerHTML = `<p class="desc">홈페이지 각 영역의 글자와 이미지를 바꿉니다. 저장하면 홈페이지에 바로 반영됩니다.</p><div style="display:grid;grid-template-columns:220px 1fr;gap:14px;align-items:start" class="cgrid"><div class="card" id="secs"></div><div id="ed"></div></div>`;
  const secs = $('#secs');
  secs.innerHTML = schema.map((s, i) => `<a href="#" data-i="${i}" style="display:block;padding:11px 16px;border-bottom:1px solid var(--line2)">${esc(s.label)}</a>`).join('');
  const show = (i) => {
    $$('a', secs).forEach((a) => { a.style.background = a.dataset.i == i ? 'var(--accent-bg)' : ''; a.style.fontWeight = a.dataset.i == i ? 700 : 400; });
    const s = schema[i];
    const f = buildForm(s.fields, content[s.key] || {});
    const ed = $('#ed'); ed.innerHTML = '';
    const card = h(`<div class="card"><div class="card-h"><h3>${esc(s.label)}</h3><span class="sp"></span></div><div class="card-b"></div></div>`);
    $('.card-h', card).appendChild(btn('저장', 'btn-p', async () => { content[s.key] = await api('/api/admin/content/' + s.key, { method: 'PUT', body: f.get() }); toast('저장했습니다'); }));
    $('.card-b', card).appendChild(f.el); ed.appendChild(card);
  };
  secs.onclick = (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); show(+a.dataset.i); } };
  show(0);
};

/* 상담신청 */
const INQ_CATS = ['일반상담', '플러스회원', '법인제휴'];
const INQ_TYPES = ['긴급접수', '사전상담', '장지상담', '체크리스트', '기타'];
const CAT_SHORT = { 일반상담: '일반', 플러스회원: '플러스', 법인제휴: '법인' };
const catPill = (c) => `<span class="pill ${{ 플러스회원: 'acc', 법인제휴: 'info' }[c] || ''}" title="${esc(c)}" style="white-space:nowrap">${esc(CAT_SHORT[c] || c)}</span>`;
function inqCat(r) { const c = r.category || '일반상담'; return catPill(c) + (r._cus && r._cus.member && c === '법인제휴' ? ' ' + catPill('플러스회원') : '') + (r.partnerName ? `<div class="sub" style="white-space:nowrap;font-weight:600;color:var(--ink2)">${esc(r.partnerName)}</div>` : ''); }
/** 지역 두 줄: "서울 중구" → 서울 / 중구 */
function regionCell(v) { const t = String(v || '').trim(); if (!t) return ''; const [a, ...b] = t.split(/\s+/); return `<span class="rg2">${esc(a)}${b.length ? `<small>${esc(b.join(' '))}</small>` : ''}</span>`; }
/** 상담 목록: 이 사람이 기존 고객인지·장례를 했는지 한눈에 */
function inqCus(r) { const x = r._cus || {}; const t = []; if (x.customerNo) t.push(`<span title="고객 DB에 등록된 사람입니다 (고객번호 ${esc(x.customerNo)})">${pill('고객DB 등록', { 고객DB등록: 'info', '고객DB 등록': 'info' })}<span class="sub" style="display:inline;margin-left:4px">${esc(x.customerNo)}</span></span>`); else t.push('<span class="hint" style="margin:0">상담만</span>'); if (x.funerals) t.push(`<span style="white-space:nowrap">⚱ 장례 ${x.funerals}회</span>`); if (x.prior) t.push(`<span class="sub" style="white-space:nowrap">이전 상담 ${x.prior}회</span>`); return `<div style="display:grid;gap:3px;justify-items:start">${t.join('')}</div>`; }
SCREENS.inquiries = async (root) => {
  await listScreen(root, {
    col: 'inquiries', csv: true, search: ['name', 'phone', 'message', 'no', 'region'], searchLabel: '이름, 연락처(뒷자리 4자리), 내용',
    enrich: async (rows) => { const m = await api('/api/admin/inquiries-summary'); return rows.map((r) => { const x = m[r.id] || {}; return { ...r, _cus: x, category: r.category === '일반상담' && x.member ? '플러스회원' : r.category || '일반상담' }; }); },
    desc: '홈페이지·전화로 들어온 상담입니다. 행을 누르면 상세·상담 메모·고객 등록·장례 접수를 할 수 있습니다.',
    tabs: { key: 'category', options: () => [['', '전체'], ...INQ_CATS.map((c) => [c, c])] },
    filters: [{ key: 'type', label: '접수 유형', options: INQ_TYPES }, { key: 'status', label: '상태', options: Object.keys(ST_INQ) }],
    statusBoard: { key: 'status', items: ['접수', '상담중', '장례중', '완료'], tone: ST_INQ },
    timeline: (rows) => {
      const now = Date.now(), H = 3600000, ev = [];
      const t = (x) => { const v = Date.parse(String(x || '').replace(' ', 'T')); return isNaN(v) ? 0 : v; };
      const inH = (v) => v && now - v <= H && now - v >= -120000;
      rows.forEach((r) => {
        const who = maskN(r.name) || '이름 없음', c = t(r.createdAt);
        if (inH(c)) ev.push({ at: c, tone: 'bad', who, cat: r.partnerName || r.category || '', by: r.source || '', what: ['새 상담 접수', r.type].filter(Boolean).join(' · ') });
        (r.logs || []).forEach((g) => {
          const a = t(g.at); if (!inH(a)) return;
          const txt = String(g.text || ''), st = /^상태 변경/.test(txt);
          ev.push({ at: a, tone: st ? (ST_INQ[txt.split('→').pop().trim()] || 'info') : 'info', who, cat: r.category || '', by: g.by || '', what: txt, masked: !!g.masked });
        });
      });
      ev.sort((a, b) => b.at - a.at);
      const p2 = (n) => String(n).padStart(2, '0');
      const hm = (v) => { const d = new Date(v); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
      const dt = (v) => { const d = new Date(v); return `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())} ${hm(v)}`; };
      const ago = (v) => { const m = Math.max(0, Math.round((now - v) / 60000)); return m < 1 ? '방금' : m + '분 전'; };
      const dots = ev.map((e) => `<i class="tl-dot st-${e.tone}" style="left:${Math.min(100, 100 - ((now - e.at) / H) * 100).toFixed(2)}%" title="${hm(e.at)} · ${esc(e.who)}"></i>`).join('');
      const anyMask = ev.some((e) => e.masked);
      return `<div class="tl-h"><h3>최근 1시간</h3><span class="tl-range">${hm(now - H)} – ${hm(now)}</span><span class="tl-count">${ev.length ? `새 소식 <b>${ev.length}</b>건` : '조용함'}</span>${anyMask ? '<span class="tl-lock"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>메모 내용은 OTP로 접속하면 모두 보입니다</span>' : ''}</div>
        <div class="tl-track"><span class="tl-line"></span>${[1, 2, 3, 4, 5].map((k) => `<span class="tl-tick" style="left:${k * 100 / 6}%"></span>`).join('')}${dots}<em style="left:0">60분 전</em><em style="left:50%">30분 전</em><em style="left:100%">지금</em></div>
        ${ev.length ? `<ol class="tl-list">${ev.slice(0, window.__tlMore ? 10 : 4).map((e) => `<li><i class="tl-dot st-${e.tone}"></i><div><p class="tl-m"><b>${esc(e.who)}</b>${e.cat ? ` <span class="tl-cat">(${esc(e.cat)})</span>` : ''} <span>${dt(e.at)}</span>${e.by ? ` <span>(${esc(e.by)})</span>` : ''} <small>${ago(e.at)}</small></p><p class="tl-x">${esc(e.what)}</p></div></li>`).join('')}</ol>${ev.length > 4 ? `<button type="button" class="tl-more" data-tl-more>${window.__tlMore ? '접기' : `더보기 (${Math.min(ev.length, 10) - 4}건)`}</button>` : ''}` : '<p class="tl-empty">최근 1시간 동안 새 상담이나 변경이 없습니다.</p>'}`;
    },

    sort: (a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''),
    columns: [{ label: '상태', render: (r) => pill(r.status, ST_INQ) }, { label: '접수번호', render: (r) => `<span class="no-s">${esc(r.no || '')}</span>` }, { label: '이름', render: (r) => `<span class="strong" style="white-space:nowrap">${esc(maskN(r.name))}</span>` }, { label: '연락처', render: (r) => `<span style="white-space:nowrap">${esc(maskP(r.phone))}${msgBtns(r.phone, r.name, { label: '상담신청', to: 'inquiry' })}</span>` }, { label: '구분', render: inqCat }, { label: '접수 유형', render: (r) => (r.type === '긴급접수' ? pill(r.partnerKind === '출동 접수' ? '출동 접수' : '긴급접수', { 긴급접수: 'bad', '출동 접수': 'bad' }) : r.partnerKind ? pill(r.partnerKind, { [r.partnerKind]: 'acc' }) : esc(r.type || '')) }, { label: '고객 여부', render: inqCus }, { label: '관심상품', render: (r) => `<span style="white-space:nowrap">${esc(r.product || '')}</span>` }, { label: '지역', render: (r) => regionCell(r.region) }, { label: '담당', render: (r) => `<span style="white-space:nowrap">${esc(r.manager || '')}</span>` }, { label: '접수일시', render: (r) => { const d = dt(r.createdAt); const [a, b] = d.split(/\s+(?=\d{1,2}:)/); return `<span class="rg2">${esc(a || '')}${b ? `<small>${esc(b)}</small>` : ''}</span>`; } }],
    tools: [{ label: '＋ 전화 상담 등록', cls: 'btn-p', fn: (reload) => inquiryDetail(null, reload) }],
    onRow: (r, reload) => inquiryDetail(r, reload),
  });
};
function inquiryDetail(r, reload) {
  if (!CACHE.staff) { api('/api/admin/staff').catch(() => []).then((x) => { CACHE.staff = x || []; inquiryDetail(r, reload); }); return; } // 담당 의전팀장 목록
  const isNew = !r; r = r || { status: '접수', category: '일반상담', type: '사전상담', source: '전화', logs: [] };
  const f = buildForm([
    { key: 'name', label: '이름', type: 'text', required: true }, { key: 'phone', label: '연락처', type: 'text', required: true },
    { key: 'category', label: '구분', type: 'select', options: INQ_CATS, hint: '플러스회원 번호로 들어온 상담은 저절로 "플러스회원"이 됩니다.' }, { key: 'type', label: '접수 유형', type: 'select', options: INQ_TYPES }, { key: 'product', label: '관심 상품', type: 'select', options: ['', ...CACHE.products.map((p) => p.name)] },
    { key: 'region', label: '지역', type: 'text' }, { key: 'source', label: '유입', type: 'select', options: ['홈페이지', '홈페이지(빠른상담)', '전화', '지인소개', '법인제휴', '병원', '기타'] },
    { key: 'status', label: '처리 상태', type: 'select', options: Object.keys(ST_INQ) }, { key: 'manager', label: '담당자', type: 'text' },
    { key: 'staffId', label: '담당 의전팀장', type: 'select', options: () => [['', '미배정'], ...(CACHE.staff || []).map((s2) => [s2.id, `${s2.teamName ? s2.teamName + ' · ' : ''}${s2.name} (${[regionsOf(s2).join('·'), s2.status].filter(Boolean).join(' / ')})`])], hint: '접수·상담중에 팀장을 고르고 저장하면 그 팀장과 고객에게 문자가 갑니다 (고객 안내 문자 설정에서 켜야 함). 장례 접수를 만들면 이 팀이 그대로 넘어갑니다.' },
    { key: 'message', label: '문의 내용', type: 'textarea', rows: 4 },
  ], r);
  const save = btn(isNew ? '등록' : '저장', 'btn-p', async () => {
    const b = f.get(); if (!b.name || !b.phone) return toast('이름과 연락처를 입력하세요', 1);
    if (isNew) await api('/api/admin/inquiries', { method: 'POST', body: b }); else await api('/api/admin/inquiries/' + r.id, { method: 'PUT', body: b });
    toast('저장했습니다'); d.close(); reload();
  });
  const d = drawer(isNew ? '전화 상담 등록' : `상담 ${r.no}`, { footer: [btn('닫기', '', () => d.close()), save] });
  // 담당 의전팀장: 고르고 바로 [배정 저장] (나머지 칸은 그대로)
  if (!isNew) {
    const box = $('[data-key="staffId"]', f.el), sel = box && $('select', box);
    if (sel) {
      const row = h('<div style="display:flex;gap:8px;align-items:center"></div>'); sel.replaceWith(row); row.appendChild(sel); sel.style.flex = '1';
      const sb = btn(r.staffId ? '변경 저장' : '배정 저장', 'btn-p', async () => {
        const v = sel.value; if (v === (r.staffId || '')) return toast('담당 의전팀장이 그대로입니다', 1);
        const before = r.staffId;
        if (before && !confirm('담당 의전팀장을 바꿀까요?\n새 팀장·고객·이전 팀장에게 변경 문자가 갑니다 (설정에서 켠 것만).')) return;
        try {
          await api('/api/admin/inquiries/' + r.id, { method: 'PUT', body: { staffId: v } });
          const nm = (CACHE.staff || []).find((x) => x.id === v);
          await api(`/api/admin/inquiries/${r.id}/log`, { method: 'POST', body: { text: v ? `담당 의전팀장 ${before ? '변경' : '배정'}: ${nm ? (nm.teamName ? nm.teamName + ' · ' : '') + nm.name : ''}` : '담당 의전팀장 배정 취소' } }).catch(() => {});
          r.staffId = v; sb.textContent = v ? '변경 저장' : '배정 저장';
          toast(v ? (before ? '담당 의전팀장을 바꿨습니다' : '담당 의전팀장을 배정했습니다') : '배정을 취소했습니다'); reload();
        } catch (e) { toast(e.message, 1); }
      });
      sb.style.whiteSpace = 'nowrap'; row.appendChild(sb);
    }
  }
  if (!isNew) {
    const bar = h(`<div class="toolbar"><a class="btn" href="tel:${esc(r.phone)}">📞 전화걸기</a><span class="sp"></span></div>`);
    if (r.category === '법인제휴' || r.partnerId) bar.appendChild(btn(r.partnerId ? '제휴 법인 보기' : '제휴 법인 등록', '', async () => {
      if (r.partnerId) return go('partners');
      const dg = dialog('제휴 법인 DB에 등록', `<div class="f"><label>법인 이름</label><input class="inp" data-pn placeholder="예: ㈜○○산업"></div><p class="hint" style="margin:8px 0 0">담당자 이름·연락처와 상담 내용은 이 상담에서 그대로 옮겨집니다.</p>`, []);
      $('.df', dg.ov).append(btn('취소', '', dg.close), btn('등록', 'btn-p', async () => { const name = $('[data-pn]', dg.body).value.trim(); if (!name) return toast('법인 이름을 써 주세요', 1); try { await api(`/api/admin/inquiries/${r.id}/partner`, { method: 'POST', body: { name } }); toast('제휴 법인 DB에 등록했습니다'); dg.close(); d.close(); reload(); } catch (e) { toast(e.message, 1); } }));
      setTimeout(() => $('[data-pn]', dg.body).focus(), 50);
    }));
    bar.appendChild(btn(r.customerId ? '고객 DB 보기' : '고객 DB 등록', '', async () => { if (r.customerId) return go('customers'); await api(`/api/admin/inquiries/${r.id}/convert`, { method: 'POST' }); toast('고객 DB에 등록했습니다'); d.close(); reload(); }));
    bar.appendChild(btn('장례 접수 생성', 'btn-a', async () => {
      const conv = await api(`/api/admin/inquiries/${r.id}/convert`, { method: 'POST' });
      const prod = CACHE.products.find((p) => p.name === r.product);
      await api('/api/admin/funerals', { method: 'POST', body: { customerId: conv.customer.id, staffId: r.staffId || '', chiefMourner: r.name, chiefPhone: r.phone, productId: prod?.id || '', productName: prod?.name || '', basePrice: prod?.price || 0, totalAmount: prod?.price || 0, paidAmount: 0, payStatus: '미납', status: '접수', startDate: new Date().toISOString().slice(0, 10), extraItems: [], inquiryId: r.id } });
      await api('/api/admin/inquiries/' + r.id, { method: 'PUT', body: { status: '장례중' } });
      await api(`/api/admin/inquiries/${r.id}/log`, { method: 'POST', body: { text: '장례 접수 생성' } });
      toast('장례 진행에 등록했습니다'); d.close(); go('funerals');
    }));
    d.body.appendChild(bar);
  }
  d.body.appendChild(h('<div class="card" style="margin-bottom:16px"><div class="card-b"></div></div>'));
  $('.card .card-b', d.body).appendChild(f.el);
  if (!isNew) {
    const logs = h(`<div class="card"><div class="card-h"><h3>상담 메모·이력</h3></div><div class="card-b"><div class="row" style="display:flex;gap:8px;margin-bottom:16px"><input class="inp" placeholder="통화 내용, 다음 연락 일정 등을 남기세요"><button class="btn btn-p">메모 추가</button></div><div class="timeline">${(r.logs || []).map((l) => `<div class="tl"><small>${dt(l.at)} · ${esc(l.by)}</small><div>${esc(l.text)}</div></div>`).join('') || '<p class="hint">기록이 없습니다.</p>'}</div></div></div>`);
    $('button', logs).onclick = async () => {
      const v = $('input', logs).value.trim(); if (!v) return;
      const u = await api(`/api/admin/inquiries/${r.id}/log`, { method: 'POST', body: { text: v } }); r.logs = u.logs; $('input', logs).value = '';
      $('.timeline', logs).innerHTML = u.logs.map((l) => `<div class="tl"><small>${dt(l.at)} · ${esc(l.by)}</small><div>${esc(l.text)}</div></div>`).join(''); reload();
    };
    d.body.appendChild(logs);
  }
}

/* ===== 고객 한 사람의 상담·행사 이력 (시간순 누적) ===== */
function histFun(r) { const x = r._sum || {}; if (!x.funerals && !x.state) return '<span class="hint" style="margin:0">없음</span>'; return `${x.state === '장례중' ? pill('장례중', ST_CUS) + ' ' : ''}⚱ ${x.funerals}회${x.lastFuneral ? `<div class="sub">최근 ${esc(x.lastFuneral)}</div>` : ''}`; }
function histCon(r) { const x = r._sum || {}; return x.consults ? `📞 ${x.consults}회${x.lastContact ? `<div class="sub">${esc(day(x.lastContact))}</div>` : ''}` : '<span class="hint" style="margin:0">없음</span>'; }
function customerHistory(d) {
  if (!d.id) return h('<div></div>');
  const top = h(`<div class="card" style="margin-bottom:16px"><div class="card-b"><div class="sec-t">상담·행사 이력 <span class="hist-state"></span><span style="flex:1"></span><button type="button" class="btn btn-sm" data-xl>엑셀 다운로드 (암호화)</button></div>
    <div class="row" style="display:flex;gap:8px;margin:8px 0 14px"><textarea class="inp" rows="2" placeholder="상담 내용을 적고 [기록]을 누르세요. 날짜·시간·담당자와 함께 쌓입니다." style="flex:1;min-height:52px"></textarea><button type="button" class="btn btn-p" data-log style="align-self:stretch">기록</button></div>
    <div class="timeline hist-tl"><span class="hint">불러오는 중…</span></div></div></div>`);
  $('[data-xl]', top).onclick = () => exportCustomers(['c:' + d.id]);
  const paint = (H) => {
    const ev = [
      ...H.logs.map((l) => ({ at: l.at, ic: '💬', t: `<b>상담 기록</b> · ${esc(l.by || '')}`, b: esc(l.text) })),
      ...H.inquiries.flatMap((i) => [{ at: i.at, ic: '📞', t: `<b>상담신청</b> ${esc(i.no || '')} · ${esc(i.type || '')} ${pill(i.status, ST_INQ)}`, b: esc([i.product, i.message].filter(Boolean).join(' · ')) },
        ...(i.logs || []).map((l) => ({ at: l.at, ic: '💬', t: `<b>상담 메모</b> (${esc(i.no || '상담')}) · ${esc(l.by || '')}`, b: esc(l.text) }))]),
      ...H.funerals.map((f) => ({ at: f.start || '', ic: '⚱', t: `<b>장례</b> ${esc(f.no || '')} ${pill(f.status, ST_FUN)}`, b: esc([f.deceased && '고인 ' + f.deceased, f.chief && '상주 ' + f.chief, f.product, f.hall, f.staff && '의전 ' + f.staff, f.total ? won(f.total) + '원' : ''].filter(Boolean).join(' · ')) })),
      ...H.legacy.map((x) => ({ at: x.month, ic: '⚱', t: '<b>이전 장례 (옮겨 온 기록)</b>', b: esc(x.line) })),
    ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
    $('.hist-tl', top).innerHTML = ev.map((e) => `<div class="tl"><small>${e.ic} ${esc(/T/.test(e.at) ? dt(e.at) : e.at)} · ${e.t}</small>${e.b ? `<div style="white-space:pre-wrap">${e.b}</div>` : ''}</div>`).join('') || '<span class="hint">아직 상담·행사 이력이 없습니다.</span>';
    $('.hist-state', top).innerHTML = H.state ? pill(H.state, ST_CUS) : '';
  };
  const load = () => api(`/api/admin/customers/${d.id}/history`).then(paint).catch((e) => ($('.hist-tl', top).innerHTML = `<span class="hint">${esc(e.message)}</span>`));
  $('[data-log]', top).onclick = async () => {
    const ta = $('textarea', top), v = ta.value.trim(); if (!v) return toast('상담 내용을 입력하세요', 1);
    try { await api(`/api/admin/customers/${d.id}/log`, { method: 'POST', body: { text: v } }); ta.value = ''; toast('상담 내용을 기록했습니다'); load(); } catch (e) { toast(e.message, 1); }
  };
  load();
  return top;
}
/* 장례 진행 */
const lineAmt = (r) => (Number(r.qty) || 0) * (Number(r.price) || 0);
/** 의전팀장 지급: 고객이 헬스조선에 낸 금액(고객 정산 합계)에서 행사별 수수료를 빼고 지급 */
function payoutOf(f) {
  const base = Number(f.totalAmount) || 0, v = Number(f.feeValue) || 0;
  const fee = f.feeType === '정액' ? v : Math.round(base * v / 100);
  return { base, fee, payout: Math.max(0, base - fee) };
}
const ST_PAYOUT = { 미지급: 'warn', 지급완료: 'ok', 보류: '' };
/** 종이 정산서 구조(상조·추가·할인) → 인쇄·엑셀용 한 줄씩 */
function paperItems(b) {
  return [{ category: '상조', name: `${b.productName || '상조 이용'}${b.memberGrade && b.memberGrade !== '일반회원' ? ` (${b.memberGrade})` : ''}`, detail: '상조 이용금액', qty: 1, price: +b.baseAmount || 0 },
    ...(b.extraItems2 || []).map((r) => ({ category: '추가', name: r.name, detail: r.detail || '', qty: 1, price: +r.price || 0 })),
    ...(b.discountItems || []).map((r) => ({ category: '할인', name: r.name, detail: r.detail || '', qty: 1, price: -Math.abs(+r.price || 0) }))];
}
function migrateFuneral(f) {
  if (!f.customerItems && f.baseAmount != null) f.customerItems = paperItems(f);
  // 예전 형식(상품금액+추가품목) → 항목별 고객 정산
  if (!f.customerItems) {
    const p = CACHE.products.find((x) => x.id === f.productId);
    f.customerItems = [...(p ? (p.items || []).map((i) => ({ category: i.category, name: i.name, detail: i.detail, qty: 1, price: i.price || 0 })) : f.basePrice ? [{ category: '상품', name: f.productName || '상품', detail: '', qty: 1, price: f.basePrice }] : []),
      ...(f.extraItems || []).map((x) => ({ category: '추가', name: x.name, detail: '', qty: x.qty, price: x.price }))];
  }
  f.teamItems = f.teamItems || [];
  if (f.baseAmount == null && !f.extraItems2) {
    const ci = f.customerItems || [];
    f.baseAmount = ci.filter((r) => r.category !== '추가' && r.category !== '할인' && lineAmt(r) >= 0).reduce((a, r) => a + lineAmt(r), 0);
    f.extraItems2 = ci.filter((r) => r.category === '추가').map((r) => ({ name: r.name, price: lineAmt(r), detail: r.detail || '' }));
    f.discountItems = [...ci.filter((r) => r.category === '할인' || lineAmt(r) < 0).map((r) => ({ name: r.name, price: Math.abs(lineAmt(r)), detail: r.detail || '' })), ...(+f.discount ? [{ name: '할인', price: +f.discount, detail: '' }] : [])];
  }
  f.memberName = f.memberName ?? f.chiefMourner; f.memberPhone = f.memberPhone ?? f.chiefPhone; f.memberGrade = f.memberGrade || '일반회원';
  f.services = f.services || {}; f.photos = f.photos || []; f.extraItems2 = f.extraItems2 || []; f.discountItems = f.discountItems || [];
  return f;
}
const MEMBER_GRADES = ['일반회원', '플러스회원', '노란우산'];
const gradePrice = (p, g) => (g && g !== '일반회원' && +p.memberPrice ? +p.memberPrice : +p.price || 0);
const sumAmt = (rows) => (rows || []).reduce((a, r) => a + Math.abs(Number(r.price) || 0), 0);
const settleTotal = (v) => (Number(v.baseAmount) || 0) + sumAmt(v.extraItems2) - sumAmt(v.discountItems);
/** 종이 정산서의 "서비스내용" 체크표 그대로 */
const SVC = [
  ['고인용품', [['관', ['오동나무1.5치(매장)', '오동나무1.0치(화장)', '변경']], ['수의', ['사용', '사용안함', '변경']], ['유골함', ['사용', '사용안함', '변경']]]],
  ['의전용품', [['상복', ['미지원'], [['남', '벌'], ['여', '벌']]], ['빈소용품', ['빈소용품 일체', '무빈소']], ['입관용품', ['입관용품 일체']], ['꽃관장식', ['관내 꽃장식']]]],
  ['인력지원', [['장례지도사', ['3일간 1명/입관시 2명']], ['접객도우미', ['미지원'], [['기본', '명'], ['추가', '명']]]]],
  ['차량지원', [['버스', ['왕복200km', '왕복150km', '왕복100km', '미지원', '공제'], [['추가', 'km']]], ['리무진', ['왕복200km', '왕복150km', '왕복100km', '미지원', '공제'], [['추가', 'km']]], ['엠블런스', ['관내제공', '사용안함']]]],
  ['기타지원', [['제단장식', ['지원금20만원', '지원금10만원', '미지원']], ['헌화꽃', ['50송이', '미지원']]]],
];
function serviceSheet(v) {
  v = v && typeof v === 'object' ? v : {};
  const el = h(`<div class="svc-sheet">${SVC.map(([g, rows]) => `<div class="svc-g"><div class="svc-gh">${esc(g)}</div><div>${rows.map(([name, opts, nums = []]) => `<div class="svc-row"><span class="svc-n">${esc(name)}</span><span class="svc-o">${opts.map((o) => `<label><input type="checkbox" data-s="${esc(name)}" value="${esc(o)}" ${(v[name] || []).includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}${nums.map(([k, u]) => `<label class="svc-num">${esc(k)} <input class="inp" inputmode="numeric" data-n="${esc(name)}.${esc(k)}" value="${esc(v[name + '.' + k] ?? '')}"> ${esc(u)}</label>`).join('')}</span></div>`).join('')}</div></div>`).join('')}</div>`);
  return { el, get: () => { const o = {}; $$('[data-s]:checked', el).forEach((x) => (o[x.dataset.s] = [...(o[x.dataset.s] || []), x.value])); $$('[data-n]', el).forEach((x) => { if (x.value.trim()) o[x.dataset.n] = x.value.trim(); }); return o; } };
}
/** 정산서 사진: 비공개·암호화 보관 + 보기 + 1차 글자 인식 */
function photoField(v) {
  let list = Array.isArray(v) ? v.slice() : [];
  const el = h('<div class="photo-f"><div class="photo-list"></div><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-sm" data-up>📷 정산서 사진 올리기 (1차 자동 입력)</button><span class="hint" style="margin:0">사진은 홈페이지에 공개되지 않고 암호화해 보관합니다 · 손글씨는 자동으로 못 읽는 칸이 많아 사진을 보며 채워 주세요</span></div></div>');
  const paint = () => { $('.photo-list', el).innerHTML = list.map((p, i) => `<span class="photo-chip"><button type="button" class="btn btn-xs" data-view="${i}">🖼 ${esc(p.label || '정산서 사진')} · ${esc((p.at || '').slice(0, 10))}</button><button type="button" class="btn btn-xs btn-d" data-del="${i}" aria-label="사진 삭제">✕</button></span>`).join(''); };
  paint();
  el.addEventListener('click', async (e) => {
    const vw = e.target.closest('[data-view]'), dl = e.target.closest('[data-del]');
    if (vw) return showPhoto(list[+vw.dataset.view]);
    if (dl) { if (!(await confirmBox('이 정산서 사진을 삭제할까요?'))) return; const p = list[+dl.dataset.del]; try { await api('/api/admin/files/' + p.id, { method: 'DELETE' }); } catch {} list.splice(+dl.dataset.del, 1); paint(); return; }
    if (e.target.closest('[data-up]')) {
      const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'image/*';
      fi.onchange = async () => {
        const f = fi.files[0]; if (!f) return;
        const wait = h('<div class="toast">사진을 올리고 글자를 읽는 중입니다… (10~30초)</div>'); document.body.appendChild(wait);
        try {
          const img = await IMG_FIT.loadImage(URL.createObjectURL(f));
          const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
          const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          const data = cv.toDataURL('image/jpeg', 0.88);
          const up = await api('/api/admin/files', { method: 'POST', body: { image: data, label: '정산서 사진' } });
          list.push({ id: up.id, at: up.at, label: '정산서 사진' }); paint();
          showPhoto(list[list.length - 1], cv.toDataURL('image/jpeg', 0.8));
          let r = null; try { r = await api('/api/admin/ocr/settlement', { method: 'POST', body: { image: data } }); } catch {}
          wait.remove();
          el.dispatchEvent(new CustomEvent('photo-ocr', { bubbles: true, detail: formOcr(r) }));
        } catch (er) { wait.remove(); toast(er.message, 1); }
      };
      fi.click();
    }
  });
  return { el, get: () => list };
}
/** 1차 인식 결과 → 정산서 칸 (상조 이용금액 · 추가품목 · 할인 · 결제금액) */
function formOcr(r) {
  const out = { base: 0, extras: [], discounts: [], paid: 0 }; if (!r) return out;
  const t = String(r.text || '');
  const money = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
  const m = t.match(/상조\s*이용\s*금액[^\d]*([\d][\d,.]{4,})/); if (m) out.base = money(m[1]);
  const pm = t.match(/(카드|현금)[^\d]{0,6}([\d][\d,.]{5,})/); if (pm) out.paid = money(pm[2]);
  (r.items || []).forEach((i) => { const a = i.qty * i.price; if (/할인|공제|미사용|지원금/.test(i.name)) out.discounts.push({ name: i.name, price: Math.abs(a), detail: '' }); else if (!/이용금액|정산금액|Total|합계/i.test(i.name)) out.extras.push({ name: i.name, price: a, detail: '사진 인식' }); });
  return out;
}
/** 정산서 사진 크게 보기 (옆에 띄워 두고 입력) */
async function showPhoto(p, localUrl) {
  let url = localUrl;
  if (!url) { const r = await fetch('/api/admin/files/' + p.id, { credentials: 'same-origin' }); if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(j.error || '사진을 열 수 없습니다', 1); } url = URL.createObjectURL(await r.blob()); }
  $('.photo-float')?.remove();
  const w = h(`<div class="photo-float" role="dialog" aria-label="정산서 사진"><div class="pf-bar"><b>정산서 사진</b><span class="sp"></span><button type="button" class="btn btn-xs" data-z="-1">−</button><button type="button" class="btn btn-xs" data-z="1">＋</button><button type="button" class="btn btn-xs" data-r>↻</button><button type="button" class="btn btn-xs" data-x>닫기</button></div><div class="pf-body"><img alt="정산서 사진" src="${url}"></div></div>`);
  let z = 1, rot = 0; const img = $('img', w);
  const ap = () => (img.style.transform = `rotate(${rot}deg) scale(${z})`);
  const close = () => { w.remove(); document.body.classList.remove('has-photo'); clearInterval(watch); };
  w.addEventListener('click', (e) => { const zb = e.target.closest('[data-z]'); if (zb) { z = Math.min(4, Math.max(0.5, z + +zb.dataset.z * 0.25)); ap(); } if (e.target.closest('[data-r]')) { rot = (rot + 90) % 360; ap(); } if (e.target.closest('[data-x]')) close(); });
  document.body.appendChild(w); document.body.classList.add('has-photo');
  const watch = setInterval(() => { if (!$('.drawer')) close(); }, 500); // 입력 창을 닫으면 사진도 닫힘
}
/** 장례 폼: 휴대폰 번호로 회원 조회 → 회원명·등급·가입일 등을 채움. 없으면 비회원 */
function memberLookupField() {
  const el = h(`<div><div style="display:flex;gap:8px;flex-wrap:wrap"><input class="inp" data-lp placeholder="휴대폰 번호 (010-0000-0000)" inputmode="tel" style="flex:1;min-width:200px"><button type="button" class="btn btn-search" data-lk style="height:auto;border-radius:8px">회원조회</button></div><p class="hint" data-lr style="margin:6px 0 0">헬스플러스 회원과 고객 DB에서 찾습니다. 없으면 비회원으로 적습니다.</p></div>`);
  const run = async () => {
    const box = el.closest('.fg') || document; const setv = (k, v) => { const w = $(`[data-key="${k}"]`, box); const i = w && $('input, select, textarea', w); if (i && v != null && v !== '') { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } };
    const ph = $('[data-lp]', el).value.trim(); const out = $('[data-lr]', el);
    try {
      const r = await api('/api/admin/funerals/member-lookup?phone=' + encodeURIComponent(ph));
      if (!r.found) { setv('isMember', '비회원'); setv('memberPhone', ph); out.innerHTML = '<b>회원이 아닙니다.</b> 비회원으로 적었습니다. 아래 접수자 칸을 채워 주세요.'; return; }
      setv('isMember', '회원'); setv('memberName', r.locked ? '' : r.name); setv('memberPhone', ph);
      setv('memberJoinedAt', String(r.joinedAt || '').slice(0, 10)); setv('memberPaidAt', String(r.paidAt || '').slice(0, 10)); setv('memberRoute', r.route); setv('memberRouteDetail', r.routeDetail); setv('memberDiscount', r.discount);
      if (/플러스/.test(r.grade || r.kind)) setv('memberGrade', MEMBER_GRADES.find((g) => /플러스/.test(g)) || '');
      out.innerHTML = `<b>${esc(r.kind)}</b>${r.memberNo ? ' · ' + esc(r.memberNo) : ''} · ${esc(maskN(r.name))}${r.locked ? ' · 개인정보 금고가 잠겨 있어 회원명은 직접 적어 주세요' : ' · 회원 정보를 채웠습니다'}`;
    } catch (e) { out.textContent = e.message; }
  };
  $('[data-lk]', el).onclick = run; $('[data-lp]', el).onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); run(); } };
  return { el, get: () => undefined };
}
SCREENS.funerals = async (root) => {
  const settings = await api('/api/admin/settings');
  const rates = settings.teamRates || [];
  const cfg = {
    col: 'funerals', title: '장례', wide: true,
    tools: [{ label: '서식 받기', fn: () => xlDown('funerals', true) }, { label: '엑셀 다운로드', fn: () => xlDown('funerals') }, { label: '엑셀 업로드', fn: (reload) => xlUp('funerals', reload) }], search: ['no', 'eventNo', 'deceased', 'chiefMourner', 'chiefPhone', 'memberPhone', 'funeralHall'], searchLabel: '행사번호, 고인, 상주, 휴대폰, 장례식장',
    desc: '장례 접수부터 발인·정산까지 관리합니다. <b>고객 결제 정산</b>과 <b>의전팀 정산</b>을 항목별 금액으로 따로 적고, 각각 정산서를 인쇄할 수 있습니다.',
    filters: [{ key: 'status', label: '진행', options: Object.keys(ST_FUN) }, { key: 'payStatus', label: '고객 정산', options: Object.keys(ST_PAY) }, { key: 'payoutStatus', label: '의전팀 지급', options: Object.keys(ST_PAYOUT) }],
    bulkDelete: true, del: false,
    bulkActions: [{ label: '선택 엑셀', fn: (list) => (list.length === 1 ? downloadFuneralXlsx(list[0]) : downloadXlsx(cfg, list, '장례_선택')) }, { label: '고객 정산서', single: true, fn: (list) => printStatement(migrateFuneral({ ...list[0] }), 'customer') }, { label: '의전팀 정산서', single: true, fn: (list) => printStatement(migrateFuneral({ ...list[0] }), 'team') }],
    sort: (a, b) => (b.startDate || '').localeCompare(a.startDate || ''),
    columns: [{ label: '진행', render: (r) => pill(r.status, ST_FUN) }, { label: '행사번호', render: (r) => `<span style="white-space:nowrap;font-weight:600">${esc(r.eventNo || '-')}</span><div class="no-s">${esc(r.no || '')}</div>` }, { label: '고인', render: (r) => `<span class="strong" style="white-space:nowrap">${esc(maskN(r.deceased) || '-')}</span>` }, { label: '상주', render: (r) => `<span style="white-space:nowrap">${esc(maskN(r.chiefMourner))}</span><div class="sub" style="white-space:nowrap">${esc(maskP(r.chiefPhone))}${msgBtns(r.chiefPhone, r.chiefMourner, { label: '장례 상주', to: 'funeral', vars: { 상주: r.chiefMourner || '', 고인: r.deceased || '' } })}</div>` }, { label: '장례식장', render: (r) => `<span style="display:inline-block;min-width:118px;word-break:keep-all">${esc(r.funeralHall || '')}</span>` }, { label: '상품', render: (r) => `<span style="white-space:nowrap">${esc(r.productName || '')}</span>` }, { label: '의전팀', render: (r) => r.staffId ? `<span style="white-space:nowrap">${esc(teamOf(r))}</span><div class="sub" style="white-space:nowrap">${esc(leadOf(r))}</div>` : '<span class="hint" style="margin:0">미배정</span>' }, { label: '일정', render: (r) => `<span class="rg2">${esc(r.startDate || '')}${r.endDate ? `<small>~ ${esc(r.endDate)}</small>` : ''}</span>` },
      { label: '고객 정산', num: true, render: (r) => `<b style="white-space:nowrap">${won(r.totalAmount)}</b><div class="sub">${pill(r.payStatus, ST_PAY)}</div>` }, { label: '팀장 지급', num: true, render: (r) => r.staffId ? `<b style="white-space:nowrap">${won(r.payout ?? 0)}</b><div class="sub">${pill(r.payoutStatus || '미지급', ST_PAYOUT)}</div>${r.fee ? `<div class="sub" style="white-space:nowrap">수수료 ${won(r.fee)}</div>` : ''}` : '<span class="hint" style="margin:0">미배정</span>' }],
    defaults: () => ({ status: '접수', payStatus: '미납', startDate: new Date().toISOString().slice(0, 10), memberGrade: '일반회원', services: {}, extraItems2: [], discountItems: [], teamItems: [], paidAmount: 0, feeType: '비율', feeValue: 0, payoutStatus: '미지급', photos: [] }),
    fields: [
      { type: 'section', label: '■ 행사번호 · 회원 조회' },
      { key: 'eventNo', label: '행사번호', type: 'text', placeholder: '비워 두면 자동 (예: 26120101)', hint: '옛 홈페이지에서 옮긴 번호는 그대로 둡니다' },
      { key: 'isMember', label: '회원 여부', type: 'select', options: ['회원', '비회원'] },
      { key: 'memberLookup', label: '회원 조회 (휴대폰 번호)', type: 'custom', full: true, render: () => memberLookupField() },
      { key: 'memberJoinedAt', label: '회원 가입일', type: 'text', placeholder: '2020-06-09' }, { key: 'memberPaidAt', label: '가입비 결제일', type: 'text', placeholder: '2020-06-09' },
      { key: 'memberRoute', label: '가입 경로', type: 'text', placeholder: '콜센터 / 홈페이지 …' }, { key: 'memberRouteDetail', label: '경로 상세', type: 'text', placeholder: '신문 / 지인 …' },
      { key: 'memberDiscount', label: '상례 할인', type: 'text' },
      { type: 'section', label: '■ 접수자 (비회원이 접수했을 때)' },
      { key: 'reporterName', label: '접수자 이름', type: 'text' }, { key: 'reporterRelation', label: '회원과의 관계', type: 'text' },
      { key: 'reporterPhone', label: '접수자 연락처', type: 'text', placeholder: '010-0000-0000' }, { key: 'reporterPhone2', label: '비상 연락처', type: 'text' },
      { type: 'section', label: '■ 고객정보 (종이 정산서와 같은 순서)' },
      { key: 'memberName', label: '회원명', type: 'text', hint: '비회원이면 비워 두고 위 접수자 칸을 채우세요' }, { key: 'memberPhone', label: '연락처', type: 'text', placeholder: '010-0000-0000' },
      { key: 'memberGrade', label: '회원등급', type: 'select', options: MEMBER_GRADES, hint: '플러스회원·노란우산은 회원가로 계산됩니다' },
      { key: 'productId', label: '이용상품', type: 'select', options: () => [['', '선택'], ...CACHE.products.map((p) => [p.id, `${p.name} (일반 ${won(p.price)} · 회원 ${won(p.memberPrice || p.price)})`])] },
      { key: 'deceased', label: '고인명', type: 'text', required: true }, { key: 'relation', label: '관계 (회원과)', type: 'text', placeholder: '빙부상 / 장모 / 부친 …' },
      { key: 'funeralHall', label: '장례식장', type: 'text', placeholder: '은평성모병원 장례식장' }, { key: 'hallRoom', label: '호실', type: 'text', placeholder: '5' },
      { key: 'staffId', label: '의전팀', type: 'select', options: () => [['', '미배정'], ...CACHE.staff.map((s2) => [s2.id, `${s2.teamName ? s2.teamName + ' · ' : ''}${s2.name} (${[regionsOf(s2).join('·'), s2.status].filter(Boolean).join(' / ')})`])] },
      { key: 'startDate', label: '장례기간 시작', type: 'date' }, { key: 'endDate', label: '장례기간 끝 (발인)', type: 'date' },
      { key: 'chiefMourner', label: '상주 (서명자)', type: 'text', required: true, hint: '회원과 같으면 같은 이름' }, { key: 'chiefPhone', label: '상주 연락처', type: 'text', required: true },
      { key: 'status', label: '진행 상태', type: 'select', options: Object.keys(ST_FUN) }, { key: 'customerId', label: '고객 DB 연결', type: 'select', options: () => [['', '연결 안 함'], ...CACHE.customers.map((c) => [c.id, `${c.name} (${maskP(c.phone)})`])] },
      { type: 'section', label: '■ 고인정보' },
      { key: 'deceasedLocation', label: '현재 위치', type: 'text', placeholder: '서울 ○○동 자택' }, { key: 'receivedAt', label: '접수 일시', type: 'datetime' },
      { key: 'religion', label: '종교', type: 'text', placeholder: '천주교 / 기독교 / 불교 / 무교' }, { key: 'familyRelation', label: '가족 관계', type: 'text' },
      { key: 'deceasedBirth', label: '생년월일', type: 'date' }, { key: 'deceasedGender', label: '성별', type: 'select', options: ['', '남성', '여성'] },
      { key: 'specialNote', label: '특이사항', type: 'textarea', full: true },
      { type: 'section', label: '■ 행사정보' },
      { key: 'center', label: '의전 센터', type: 'text', placeholder: '수도권' }, { key: 'proceed', label: '행사 진행 여부', type: 'select', options: ['', 'Y', 'N'] },
      { key: 'manualStaffName', label: '팀장 수기 입력 (이름)', type: 'text', hint: '의전팀 목록에 없는 팀장일 때' }, { key: 'manualStaffPhone', label: '팀장 수기 입력 (연락처)', type: 'text' },
      { key: 'etcNote', label: '기타', type: 'text', full: true },
      { key: 'arrivalAt', label: '도착 일시', type: 'datetime' }, { key: 'periodText', label: '장례 기간 (글)', type: 'text', placeholder: '12월 08일 ~ 12월 09일' },
      { key: 'deathAt', label: '사망 일시', type: 'datetime' }, { key: 'encoffinAt', label: '입관 일시', type: 'datetime' },
      { key: 'burial', label: '1차 장지', type: 'text' }, { key: 'departAt', label: '발인 일시', type: 'datetime' },
      { key: 'burial2', label: '2차 장지', type: 'text' }, { key: 'cremationAt', label: '화장 일시', type: 'datetime' },
      { key: 'altarType', label: '제단 장식', type: 'select', options: ['', '기본', '고급', '특수', '없음', '기타'] }, { key: 'altarText', label: '제단 장식 (자세히)', type: 'text' },
      { key: 'burialFacility', label: '장지 시설', type: 'select', options: ['', '봉안당', '수목장', '매장', '산골', '기타'] }, { key: 'burialFacilityText', label: '장지 시설 (자세히)', type: 'text' },
      { key: 'applyReason', label: '상례 신청 경위', type: 'text' }, { key: 'cancelReason', label: '취소 사유', type: 'textarea', full: true },
      { key: 'photos', label: '정산서 사진 (원본 보관)', type: 'custom', full: true, render: (v) => photoField(v) },
      { type: 'section', label: '■ 정산금액 — 서비스내용' },
      { key: 'services', label: '서비스내용 (체크)', type: 'custom', full: true, render: (v) => serviceSheet(v) },
      { key: 'baseAmount', label: '상조 이용금액', type: 'money', hint: '상품·회원등급을 고르면 자동으로 채워집니다 (바꿀 수 있음)' },
      { key: 'extraItems2', label: '추가품목', type: 'lines', footer: true, columns: [{ key: 'name', label: '품목' }, { key: 'price', label: '금액', type: 'money', width: '140px' }, { key: 'detail', label: '세부내용' }, { key: 'amt', label: 'Total', type: 'calc', width: '110px', calc: (r) => Number(r.price) || 0, total: true }] },
      { key: 'discountItems', label: '할인 및 미사용 품목', type: 'lines', footer: true, columns: [{ key: 'name', label: '품목' }, { key: 'price', label: '금액 (빼는 금액)', type: 'money', width: '140px' }, { key: 'detail', label: '세부내용' }, { key: 'amt', label: 'Total', type: 'calc', width: '110px', calc: (r) => Math.abs(Number(r.price) || 0), total: true }] },
      { key: 'totalAmount', label: '고객 정산금액 (자동)', type: 'money' },
      { type: 'section', label: '■ 결제정보 (계좌: 신한 140-007-227497 ㈜헬스조선)' },
      { key: 'payMethod', label: '결제 수단', type: 'select', options: ['', '현금', '카드', '계좌이체', '복합'] }, { key: 'paidAmount', label: '결제(입금) 금액', type: 'money' },
      { key: 'cashReceipt', label: '현금영수증', type: 'select', options: ['', '발행', '미발행'] }, { key: 'receiptName', label: '발행인 성명', type: 'text' }, { key: 'receiptNo', label: '발행번호', type: 'text', placeholder: '휴대폰 또는 사업자번호' },
      { key: 'payPromiseDate', label: '전액 지불 약속일', type: 'date' },
      { key: 'listPrice', label: '정상가', type: 'money' }, { key: 'deduction', label: '공제', type: 'money' }, { key: 'extraAmount', label: '추가', type: 'money' },
      { key: 'cardCompany', label: '카드사', type: 'text' }, { key: 'payerName', label: '결제자 성함', type: 'text' }, { key: 'payerPhone', label: '결제자 연락처', type: 'text' },
      { key: 'payApprovedAt', label: '결제 승인일', type: 'date' }, { key: 'cardApprovalNo', label: '카드 승인번호', type: 'text', hint: 'OTP로 접속한 관리자에게만 보입니다' },
      { key: 'closed', label: '마감 여부', type: 'select', options: ['', '예', '아니오'] },
      { key: 'staffNote', label: '의전팀장 기타사항', type: 'textarea', full: true },
      { type: 'section', label: '② 의전팀 지급 (고객 결제는 헬스조선 수납 → 수수료를 빼고 의전팀에 입금)' },
      { key: 'feeType', label: '수수료 방식', type: 'select', options: ['비율', '정액'] }, { key: 'feeValue', label: '수수료 (이 행사)', type: 'number', hint: '비율이면 % · 정액이면 원. 담당 팀장을 고르면 기본값이 채워집니다' },
      { key: 'fee', label: '수수료 금액 (자동)', type: 'money' }, { key: 'payout', label: '의전팀 지급액 (자동)', type: 'money' },
      { key: 'payoutStatus', label: '지급 상태', type: 'select', options: Object.keys(ST_PAYOUT) }, { key: 'payoutDate', label: '지급일', type: 'date' },
      { key: 'payoutMemo', label: '지급 메모', type: 'text', full: true, placeholder: '입금 계좌·이체 확인 번호 등' },
      { type: 'section', label: '(선택) 기타 지급 항목 — 도우미·차량 등 따로 주는 돈이 있을 때만' },
      { key: 'teamItems', label: '기타 지급 항목', type: 'lines', footer: true, columns: [{ key: 'type', label: '구분', width: '90px', list: 'dl-ttype' }, { key: 'name', label: '항목', list: 'dl-trate' }, { key: 'payee', label: '지급 대상', width: '140px', list: 'dl-payee' }, { key: 'qty', label: '수량', type: 'number', width: '70px' }, { key: 'price', label: '단가', type: 'money', width: '110px' }, { key: 'amt', label: '금액', type: 'calc', width: '110px', calc: lineAmt, total: true }, { key: 'paid', label: '지급', type: 'check', width: '50px' }] },
      { key: 'memo', label: '메모', type: 'textarea' },
    ],
    onFormReady: (form, data, d) => {
      migrateFuneral(data);
      const L = (k) => $(`[data-key=${k}] .lines`, form.el);
      const inp = (k) => $(`[data-key=${k}] input, [data-key=${k}] select`, form.el);
      L('extraItems2')._set(data.extraItems2); L('discountItems')._set(data.discountItems); L('teamItems')._set(data.teamItems);
      document.body.insertAdjacentHTML('beforeend', `<datalist id="dl-ttype"><option>인건비</option><option>차량</option><option>물품</option><option>기타</option></datalist><datalist id="dl-trate">${rates.map((r) => `<option value="${esc(r.name)}">`).join('')}</datalist><datalist id="dl-payee">${CACHE.staff.map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist>`);
      const sum = h('<div class="sumbox full"></div>'); form.el.appendChild(sum);
      const calc = () => {
        const v = form.get();
        const cust = settleTotal(v);
        inp('totalAmount').value = cust;
        const team = (v.teamItems || []).reduce((a, r) => a + lineAmt(r), 0);
        const po = payoutOf({ ...v, totalAmount: cust });
        inp('fee').value = po.fee; inp('payout').value = po.payout;
        const due = Math.max(0, cust - (+v.paidAmount || 0));
        sum.innerHTML = `<div><small>상조 + 추가 − 할인</small><b>${won(+v.baseAmount || 0)} + ${won(sumAmt(v.extraItems2))} − ${won(sumAmt(v.discountItems))}</b></div><div><small>고객 정산금액 (헬스조선 수납)</small><b>${won(cust)}원</b>${due ? `<span class="hint" style="color:var(--bad)">미수금 ${won(due)}원</span>` : '<span class="hint">완납</span>'}</div><div><small>수수료 (회사)</small><b>${won(po.fee)}원</b></div><div><small>팀장 지급액</small><b>${won(po.payout)}원</b><span class="hint">${esc(v.payoutStatus || '미지급')}</span></div>${team ? `<div><small>기타 지급</small><b>${won(team)}원</b></div>` : ''}`;
        ['totalAmount', 'fee', 'payout'].forEach((k) => (inp(k).readOnly = true));
        if (due && v.payoutStatus === '지급완료') sum.insertAdjacentHTML('beforeend', '<div style="grid-column:1/-1;color:var(--bad)"><small>⚠ 고객 미수금이 있는데 팀장 지급 완료로 되어 있습니다</small></div>');
      };
      form.el.addEventListener('input', calc); form.el.addEventListener('change', calc);
      // 상품·회원등급 → 상조 이용금액
      const fillBase = () => { const p = CACHE.products.find((x) => x.id === inp('productId').value); if (!p) return; inp('baseAmount').value = gradePrice(p, inp('memberGrade').value); calc(); };
      inp('productId').addEventListener('change', fillBase); inp('memberGrade').addEventListener('change', fillBase);
      if (!data.id && !data.baseAmount) fillBase();
      // 회원 = 상주 가 기본
      inp('memberName').addEventListener('change', () => { if (!inp('chiefMourner').value) inp('chiefMourner').value = inp('memberName').value; });
      inp('memberPhone').addEventListener('change', () => { if (!inp('chiefPhone').value) inp('chiefPhone').value = inp('memberPhone').value; });
      // 담당 팀장 → 기본 수수료 채우기 (이 행사에서 바꿀 수 있음)
      inp('staffId').addEventListener('change', (e) => {
        const st = CACHE.staff.find((x) => x.id === e.target.value); if (!st) return;
        if (st.defaultFeeType) inp('feeType').value = st.defaultFeeType;
        if (st.defaultFeeValue != null) inp('feeValue').value = st.defaultFeeValue;
        calc(); toast(`${st.name} 기본 수수료(${st.defaultFeeType === '정액' ? won(st.defaultFeeValue) + '원' : (st.defaultFeeValue || 0) + '%'})를 넣었습니다`);
      });
      inp('payoutStatus').addEventListener('change', (e) => { if (e.target.value === '지급완료' && !inp('payoutDate').value) inp('payoutDate').value = new Date().toISOString().slice(0, 10); });
      // 추가품목 정찰가 → 추가품목
      const t1 = $('[data-key=extraItems2] .lines-tools', form.el);
      t1.insertAdjacentHTML('beforeend', `<select class="sel"><option value="">＋ 추가품목 정찰가에서 넣기…</option>${CACHE.extras.map((x) => `<option value="${x.id}">${esc(x.name)} · ${esc(x.unit)} · ${won(x.price)}원</option>`).join('')}</select>`);
      $('select', t1).onchange = (e) => { const x = CACHE.extras.find((y) => y.id === e.target.value); if (x) { L('extraItems2')._add({ name: x.name, price: x.price, detail: x.unit }); calc(); } e.target.value = ''; };
      // 정산서 사진: 1차 글자 인식 → 읽힌 것만 채우고 나머지는 사진 보며 직접 입력
      form.el.addEventListener('photo-ocr', (e) => {
        const r = e.detail;
        const cand = [...(r.base ? [{ k: 'base', label: '상조 이용금액', amt: r.base }] : []), ...r.extras.map((x) => ({ k: 'extra', label: '추가품목 · ' + x.name, amt: x.price, row: x })), ...r.discounts.map((x) => ({ k: 'disc', label: '할인 · ' + x.name, amt: x.price, row: x })), ...(r.paid ? [{ k: 'paid', label: '결제 금액', amt: r.paid }] : [])];
        if (!cand.length) return toast('손글씨라 자동으로 읽힌 금액이 없습니다 · 왼쪽 사진을 보며 입력해 주세요', 1);
        const d2 = dialog('사진에서 읽은 값 (1차) — 맞는 것만 넣기', `<p class="hint" style="margin-top:0">손글씨는 틀리게 읽는 경우가 많습니다. <b>사진과 같은 것만 체크</b>해 넣고, 나머지는 직접 입력하세요.</p>${cand.map((x, i) => `<label style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line2)"><input type="checkbox" data-i="${i}" ${x.amt >= 10000 && x.amt % 1000 === 0 ? 'checked' : ''}><span style="flex:1">${esc(x.label)}</span><b>${won(x.amt)}원</b></label>`).join('')}`, [['넣지 않기', '', (cl) => cl()], ['체크한 것 넣기', 'btn-p', (cl) => {
          const pick = $$('[data-i]:checked', d2.body).map((x) => cand[+x.dataset.i]);
          pick.forEach((x) => {
            if (x.k === 'base') inp('baseAmount').value = x.amt;
            if (x.k === 'paid') inp('paidAmount').value = x.amt;
            if (x.k === 'extra') L('extraItems2')._set([...L('extraItems2')._rows().filter((y) => y.name || +y.price), x.row]);
            if (x.k === 'disc') L('discountItems')._set([...L('discountItems')._rows().filter((y) => y.name || +y.price), x.row]);
          });
          cl(); calc(); toast(pick.length ? `${pick.length}개 값을 넣었습니다 · 나머지는 사진을 보며 입력해 주세요` : '넣지 않았습니다');
        }]]);
      });
      // 의전팀 단가표 → 기타 지급
      const t2 = $('[data-key=teamItems] .lines-tools', form.el);
      t2.insertAdjacentHTML('beforeend', `<select class="sel"><option value="">＋ 의전팀 단가표에서 넣기…</option>${rates.map((r, i) => `<option value="${i}">[${esc(r.type)}] ${esc(r.name)} · ${esc(r.unit)} · ${won(r.price)}원</option>`).join('')}</select>`);
      $('select', t2).onchange = (e) => { const r = rates[e.target.value]; if (r) { L('teamItems')._add({ type: r.type, name: r.name, payee: '', qty: 1, price: r.price, paid: false }); calc(); } e.target.value = ''; };
      calc();
    },
    beforeSave: (b) => {
      const p = CACHE.products.find((x) => x.id === b.productId); const s2 = CACHE.staff.find((x) => x.id === b.staffId);
      b.productName = p?.name || ''; b.staffName = s2?.name || ''; b.staffTeam = s2?.teamName || ''; b.basePrice = p?.price || 0;
      b.extraItems2 = (b.extraItems2 || []).filter((r) => r.name || +r.price); b.discountItems = (b.discountItems || []).filter((r) => r.name || +r.price).map((r) => ({ ...r, price: Math.abs(+r.price || 0) }));
      b.totalAmount = settleTotal(b); b.discount = 0;
      // 정산서 인쇄·엑셀용 항목 (종이 정산서 구조 → 한 줄씩)
      b.customerItems = paperItems(b);
      b.teamTotal = (b.teamItems || []).reduce((a, r) => a + lineAmt(r), 0);
      b.teamPaid = (b.teamItems || []).filter((r) => r.paid).reduce((a, r) => a + lineAmt(r), 0);
      { const po = payoutOf(b); b.fee = po.fee; b.payout = po.payout; b.payoutStatus = b.payoutStatus || '미지급'; if (b.payoutStatus === '지급완료' && !b.payoutDate) b.payoutDate = new Date().toISOString().slice(0, 10); }
      b.payStatus = !b.paidAmount ? '미납' : Number(b.paidAmount) >= Number(b.totalAmount) ? '완납' : '부분납';
      b.extraItems = undefined; b.photos = (b.photos || []).filter((x) => x && x.id);
      return b;
    },
    afterSave: async (saved) => {
      if (saved.staffId && ['접수', '진행중'].includes(saved.status)) await api('/api/admin/staff/' + saved.staffId, { method: 'PUT', body: { status: '출동중' } });
      if (saved.customerId) await api('/api/admin/customers/' + saved.customerId, { method: 'PUT', body: { status: saved.status === '완료' ? '완료' : '장례중' } });
    },
  };
  await listScreen(root, cfg);
};

/* 고객 엑셀(암호화 ZIP) 내보내기 */
function exportCustomers(keys, after) {
  dialog('엑셀 내려받기 (암호화 ZIP)', `<p>고객별 엑셀(고객정보·상담이력·장례·정산)을 <b>비밀번호가 걸린 ZIP</b>으로 내려받습니다.</p>
    <div class="fld" style="margin-top:14px"><label>압축 비밀번호 (6자 이상)</label><input class="inp" type="password" id="zpw" autocomplete="new-password"></div>
    <div class="fld" style="margin-top:8px"><label>비밀번호 확인</label><input class="inp" type="password" id="zpw2" autocomplete="new-password"></div>
    <p class="hint" style="margin-top:10px">AES-256 암호화 ZIP입니다. 반디집·7-Zip·알집으로 열 수 있습니다 (윈도우 기본 압축풀기는 지원하지 않음). 비밀번호는 서버에 저장되지 않으니 잊지 마세요.</p>`, [
    ['취소', '', (c) => c()],
    ['내려받기', 'btn-p', async (c, ov) => {
      const pw = $('#zpw', ov).value; if (pw.length < 6) return toast('비밀번호를 6자 이상 입력하세요', 1); if (pw !== $('#zpw2', ov).value) return toast('비밀번호가 서로 다릅니다', 1);
      const r = await fetch('/api/admin/retention/export', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys, password: pw }) });
      if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(j.error || '내려받기 실패', 1); }
      const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `3일의약속_고객자료_${new Date().toISOString().slice(0, 10)}.zip`; a.click();
      c(); toast('내려받았습니다. 안전한 곳에 보관하세요.'); after?.();
    }],
  ]);
}

/* 보관기간·파기 */
SCREENS.retention = async (root) => {
  const d = await api('/api/admin/retention');
  const sel = new Set();
  root.innerHTML = `<p class="desc">개인정보는 필요한 기간만 보관합니다. <b>마지막 활동(상담·장례·수정) 후 ${d.days}일</b>이 지난 고객이 아래에 표시됩니다. 진행 중인 장례나 미수금이 있는 고객은 파기 대상에서 자동 제외됩니다.<br>
    ① 고객을 선택해 <b>암호화 엑셀로 내려받고</b> → ② <b>파기</b>하면 DB에서 완전히 삭제되고, 파기 대장에는 이름을 가린 기록만 남습니다.</p>
    <div class="toolbar"><label style="display:flex;align-items:center;gap:8px">보관기간 <input class="inp" type="number" id="days" value="${d.days}" style="width:90px"> 일</label><button class="btn" id="saveDays">적용</button><span class="sp"></span>
      <button class="btn" id="exp">선택 고객 엑셀 내려받기</button><button class="btn btn-d" id="purge">선택 고객 파기</button></div>
    <div class="card"><div class="tw"><table class="t"><thead><tr><th><input type="checkbox" id="all"></th><th>고객번호</th><th>이름</th><th>연락처</th><th class="num">상담</th><th class="num">장례</th><th>마지막 활동</th><th>엑셀 보관</th><th>비고</th></tr></thead><tbody>
    ${d.targets.map((g) => `<tr><td><input type="checkbox" data-k="${esc(g.key)}" ${g.hold ? 'disabled' : ''}></td><td>${esc(g.no || '')}</td><td class="strong">${esc(g.name)}</td><td>${esc(g.phone)}</td><td class="num">${g.inquiries}</td><td class="num">${g.funerals}</td><td>${day(g.lastActivity)}</td><td>${g.exportedAt ? pill('완료 ' + day(g.exportedAt), { ['완료 ' + day(g.exportedAt)]: 'ok' }) : pill('미보관', { 미보관: 'warn' })}</td><td>${g.hold ? pill(g.hold, { [g.hold]: 'bad' }) : ''}</td></tr>`).join('') || `<tr><td colspan="9" class="empty">보관기간(${d.days}일)이 지난 고객이 없습니다.</td></tr>`}
    </tbody></table></div></div>
    <div class="card" style="margin-top:14px"><div class="card-h"><h3>내보내기·파기 기록 대장</h3></div><div class="tw"><table class="t"><thead><tr><th>일시</th><th>처리</th><th>처리자</th><th class="num">건수</th><th>대상 (이름 가림)</th></tr></thead><tbody>
    ${d.purgeLog.map((l) => `<tr><td>${dt(l.at)}</td><td>${pill(l.action, { 파기: 'bad', 내보내기: 'info' })}</td><td>${esc(l.by)}</td><td class="num">${l.count}</td><td class="sub">${esc(l.items)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">기록이 없습니다.</td></tr>'}</tbody></table></div></div>`;
  const reload = () => SCREENS.retention(root);
  root.onchange = (e) => {
    if (e.target.id === 'all') $$('[data-k]:not(:disabled)', root).forEach((c) => { c.checked = e.target.checked; c.checked ? sel.add(c.dataset.k) : sel.delete(c.dataset.k); });
    else if (e.target.dataset.k) e.target.checked ? sel.add(e.target.dataset.k) : sel.delete(e.target.dataset.k);
  };
  $('#saveDays').onclick = async () => { const v = Math.max(30, +$('#days').value || 90); await api('/api/admin/settings', { method: 'PUT', body: { retentionDays: v } }); toast(`보관기간을 ${v}일로 정했습니다`); reload(); };
  $('#exp').onclick = () => (sel.size ? exportCustomers([...sel], reload) : toast('고객을 선택하세요', 1));
  $('#purge').onclick = async () => {
    if (!sel.size) return toast('고객을 선택하세요', 1);
    if (!(await confirmBox(`선택한 ${sel.size}명의 고객정보·상담·장례 기록을 완전히 삭제(파기)합니다.\n엑셀로 내려받지 않은 고객은 건너뜁니다.\n삭제 후에는 되돌릴 수 없습니다.`))) return;
    try { const r = await api('/api/admin/retention/purge', { method: 'POST', body: { keys: [...sel] } }); toast(`${r.purged}명 파기 완료${r.skipped.length ? ` · 건너뜀 ${r.skipped.length}명` : ''}`); if (r.skipped.length) dialog('건너뛴 고객', `<p>${r.skipped.map(esc).join('<br>')}</p>`, [['확인', 'btn-p', (c) => c()]]); reload(); }
    catch (e) { toast(e.message, 1); }
  };
};

/** 고객 정산서: 종이 「상조서비스 비용정산서」와 같은 모양으로 A4 한 장 인쇄 */
async function printPaperForm(f) {
  const s = await api('/api/admin/settings');
  if (!CACHE.staff) CACHE.staff = await api('/api/admin/staff').catch(() => []);
  const st = (CACHE.staff || []).find((x) => x.id === f.staffId) || {};
  const plain = (v) => (typeof v === 'string' && /^[\d\-\s]+$/.test(v) ? v : ''); // 잠겨 있으면(가림) 빈칸
  const sv = f.services || {};
  const box = (on) => `<span class="bx">${on ? '☑' : '☐'}</span>`;
  const opt = (name, o) => `${box((sv[name] || []).includes(o))}${esc(o)}`;
  const num = (name, k, u) => `${box(!!sv[name + '.' + k])}${esc(k)} <u>${esc(sv[name + '.' + k] || '\u00a0\u00a0\u00a0')}</u> ${esc(u)}`;
  const svcRows = SVC.map(([g, rows]) => rows.map(([name, opts, nums = []], i) => {
    const parts = name === '상복' || name === '접객도우미' ? [...nums.map(([k, u]) => num(name, k, u)), ...opts.map((o) => opt(name, o))] : [...opts.map((o) => opt(name, o)), ...nums.map(([k, u]) => num(name, k, u))];
    return `<tr>${i === 0 ? `<th class="g" rowspan="${rows.length}">${esc(g)}</th>` : ''}<td class="it">${esc(name)}</td><td colspan="2" class="sv">${parts.join(' ')}</td></tr>`;
  }).join('')).join('');
  const lines = (rows, min) => { const r = (rows || []).slice(); while (r.length < min) r.push({}); return r.map((x) => `<tr><td class="c">${esc(x.name || '')}</td><td class="r">${x.price ? won(Math.abs(x.price)) : ''}</td><td>${esc(x.detail || '')}</td></tr>`).join(''); };
  const ex = f.extraItems2 || [], dc = f.discountItems || [];
  const total = settleTotal(f), grade = f.memberGrade || '일반회원';
  const pm = f.payMethod || '', paid = +f.paidAmount || 0;
  const cashOn = /현금|계좌|복합/.test(pm), cardOn = /카드|복합/.test(pm);
  const pd = (f.payPromiseDate || '').split('-');
  const logo = s.logoImage ? new URL(asset(s.logoImage), location.href).href : '';
  track('고객 정산서 출력', '장례 진행', funeralFileBase(f));
  const w = open('', '_blank');
  const css = `@page{size:A4;margin:9mm 10mm}*{box-sizing:border-box}body{font-family:'Pretendard','Noto Sans KR','Noto Sans CJK KR',sans-serif;color:#111;margin:0 auto;max-width:190mm;font-size:10.5pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .top{position:relative;text-align:center;margin:4px 0 10px}.top h1{font-size:17pt;margin:0;letter-spacing:.04em}.top img{position:absolute;right:0;top:-6px;height:34px}
    h2{font-size:11.5pt;margin:8px 0 3px}h2:before{content:'■ '}h2 small{float:right;font-weight:400;font-size:9.5pt}
    table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #333;padding:2px 5px;height:20px;vertical-align:middle;word-break:keep-all}
    th{background:#e9e9e9;font-weight:700;text-align:center}.g{width:13%}.it{width:13%;text-align:center}.sv{font-size:9.5pt}.c{text-align:center}.r{text-align:right;padding-right:8px}
    .bx{font-size:11pt;margin:0 1px 0 4px}.sv .bx:first-child{margin-left:0}u{text-decoration:none;border-bottom:1px solid #333;display:inline-block;min-width:22px;text-align:center}
    .dk{background:#555!important;color:#fff}.tot td,.tot th{font-weight:800}.big{font-size:12pt;font-weight:800}
    .oath{break-inside:avoid;margin:10px 0 0;line-height:2;font-size:10.5pt;display:flex;justify-content:space-between}.oath .sg{text-align:right}.oath .sg span{display:inline-block;min-width:90px;border-bottom:1px solid #333;text-align:center}
    .bar{position:sticky;top:0;background:#fff;padding:8px 0;text-align:right}.bar button{padding:8px 18px;font-size:14px;cursor:pointer}@media print{.bar{display:none}}`;
  w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(funeralFileBase(f))}_상조서비스비용정산서</title><style>${css}</style></head><body>
  <div class="bar"><button onclick="print()">인쇄 / PDF 저장</button></div><div class="sheet">
  <div class="top"><h1>[상조서비스 비용정산서]</h1>${logo ? `<img src="${esc(logo)}" alt="${esc(s.siteName || '')}">` : ''}</div>
  <h2>고객정보</h2>
  <table><colgroup><col style="width:13%"><col style="width:37%"><col style="width:13%"><col style="width:37%"></colgroup>
    <tr><th>회원명</th><td class="c">${esc(f.memberName || '')}</td><th>연락처</th><td class="c">${esc(f.memberPhone || '')}</td></tr>
    <tr><th>회원등급</th><td>${box(grade === '플러스회원')}플러스회원 ${box(grade === '노란우산')}노란우산 ${box(grade === '일반회원')}일반회원</td><th>이용상품</th><td class="c">${esc(f.productName || '')}${f.baseAmount ? ` &lt;${grade !== '일반회원' ? esc(grade) + ' ' : ''}${won(f.baseAmount)}&gt;` : ''}</td></tr>
    <tr><th>고인명</th><td>${esc(f.deceased || '')} <span style="float:right">(관계: ${esc(f.relation || '\u00a0\u00a0\u00a0\u00a0')})</span></td><th>장례식장</th><td class="c">${esc(f.funeralHall || '')}${f.hallRoom ? ` ${esc(f.hallRoom)} 호실` : ''}</td></tr></table>
  <table style="border-top:0"><colgroup><col style="width:13%"><col style="width:17%"><col style="width:13%"><col style="width:22%"><col style="width:13%"><col style="width:22%"></colgroup>
    <tr><th style="border-top:0">장례지도사</th><td class="c" style="border-top:0">${esc(f.staffName || '')}</td><th style="border-top:0">휴대폰번호</th><td class="c" style="border-top:0">${esc(plain(st.phone))}</td><th style="border-top:0">장례기간</th><td class="c" style="border-top:0">${esc((f.startDate || '').slice(5).replace('-', '/'))} ~ ${esc((f.endDate || '').slice(5).replace('-', '/'))}</td></tr></table>
  <h2>정산금액</h2>
  <table><colgroup><col style="width:13%"><col style="width:13%"><col style="width:22%"><col style="width:52%"></colgroup>
    <tr><th colspan="2">구분</th><th colspan="2">서비스내용</th></tr>
    ${svcRows}
    <tr class="tot"><th colspan="2">상조 이용금액</th><td class="r big">${won(f.baseAmount)}</td><td class="dk"></td></tr>
    <tr><th class="g" rowspan="${Math.max(4, ex.length) + 2}">추가품목</th><th>품목</th><th>금액</th><th>세부내용</th></tr>
    ${lines(ex, 4)}
    <tr class="tot"><th>Total</th><td class="r">${won(sumAmt(ex))}</td><td class="dk"></td></tr>
    <tr><th class="g" rowspan="${Math.max(3, dc.length) + 2}">할인 및<br>미사용<br>품목</th><th>품목</th><th>금액</th><th>세부내용</th></tr>
    ${lines(dc, 3)}
    <tr class="tot"><th>Total</th><td class="r">${won(sumAmt(dc))}</td><td class="dk"></td></tr>
    <tr class="tot"><th colspan="2">고객 정산금액</th><td class="r big">${won(total)}</td><td class="dk"></td></tr>
    <tr><th colspan="2">의전팀장<br>기타사항</th><td colspan="2" style="height:44px;white-space:pre-wrap">${esc(f.staffNote || '')}</td></tr></table>
  <h2>결제정보 ${s.payAccount ? `<small>(계좌정보 : ${esc(s.payAccount)})</small>` : ''}</h2>
  <table><colgroup><col style="width:13%"><col style="width:22%"><col style="width:17%"><col style="width:16%"><col style="width:32%"></colgroup>
    <tr><th>${box(cashOn)}현금</th><td class="r">${cashOn && paid ? `${pm && pm !== '현금' ? esc(pm) + ' ' : ''}${won(paid)}` : ''}원</td><th>현금영수증 발행</th><th>발행인 성명</th><th>발행번호</th></tr>
    <tr><th>${box(cardOn)}카드</th><td class="r">${cardOn && !cashOn && paid ? won(paid) : ''}원</td><td class="c">${box(f.cashReceipt === '발행')}발행 ${box(f.cashReceipt === '미발행')}미발행</td><td class="c">${esc(f.receiptName || '')}</td><td class="c">${esc(f.receiptNo || '')}</td></tr></table>
  <div class="oath"><div>본인은 상기 정산내역에 대해 설명을 들었으며,<br>정산금액을 <u>${esc((pd[0] || '').slice(2))}</u> 년 <u>${esc(pd[1] ? String(+pd[1]) : '')}</u> 월 <u>${esc(pd[2] ? String(+pd[2]) : '')}</u> 일 전액 지불하기로 합니다.</div>
    <div class="sg">회원(상주) <span>&nbsp;</span> (서명)<br>장례지도사 <span>${esc(f.staffName || '')}</span> (서명)</div></div></div>
  <script>/* 무조건 A4 한 장: 항목이 많으면 그만큼 줄여서 인쇄 */
  const fit = () => { const el = document.querySelector('.sheet'), max = 1030; el.style.zoom = 1; if (el.scrollHeight > max) el.style.zoom = (max / el.scrollHeight - 0.005).toFixed(3); }; addEventListener('load', fit); addEventListener('beforeprint', fit);<\/script>
  </body></html>`);
  w.document.close();
}

/* 정산서 인쇄 (고객 결제정산서 / 의전팀 정산서) */
async function printStatement(f, kind = 'customer') {
  if (kind !== 'team') return printPaperForm(f);
  const s = await api('/api/admin/settings');
  const isTeam = kind === 'team';
  const items = isTeam ? f.teamItems || [] : f.customerItems || [];
  const sub = items.reduce((a, r) => a + lineAmt(r), 0);
  track(isTeam ? '의전팀 정산서 출력' : '고객 정산서 출력', '장례 진행', funeralFileBase(f));
  const w = open('', '_blank');
  const css = `body{font-family:'Pretendard','Noto Sans KR','Noto Sans CJK KR',sans-serif;color:#1b2425;max-width:780px;margin:30px auto;padding:0 24px;font-size:13px}
    h1{font-family:'Noto Serif KR','Noto Serif CJK KR',serif;text-align:center;font-size:25px;letter-spacing:.25em;margin:0 0 6px}
    .sub{text-align:center;color:#777;margin-bottom:24px} table{width:100%;border-collapse:collapse;margin-bottom:16px}
    th,td{border:1px solid #cfc8bb;padding:7px 9px;text-align:left} th{background:#f3efe7;font-weight:600} .r{text-align:right;white-space:nowrap} .c{text-align:center}
    .tot td{font-weight:800;font-size:14px;background:#f8f5ef} .sign{display:flex;justify-content:space-between;margin-top:36px} .sign div{width:45%;border-top:1px solid #1b2425;padding-top:8px;text-align:center}
    .note{color:#666;font-size:12px;line-height:1.7} @media print{button{display:none}}`;
  const head = `<table><tr><th style="width:15%">접수번호</th><td>${esc(f.no)}</td><th style="width:15%">상품</th><td>${esc(f.productName || '-')}</td></tr>
    <tr><th>고인</th><td>${esc(f.deceased)} ${f.deceasedAge ? '(향년 ' + esc(f.deceasedAge) + ')' : ''}</td><th>상주</th><td>${esc(f.chiefMourner)} ${isTeam ? '' : esc(f.chiefPhone || '')}</td></tr>
    <tr><th>장례식장</th><td>${esc(f.funeralHall)}</td><th>일정</th><td>${esc(f.startDate || '')} ~ ${esc(f.endDate || '')}</td></tr>
    <tr><th>장지</th><td>${esc(f.burial || '')}</td><th>의전팀장</th><td>${esc(f.staffName || '')}</td></tr></table>`;
  let body;
  {
    const byPayee = {}; items.forEach((r) => { const k = r.payee || '(미지정)'; byPayee[k] = (byPayee[k] || 0) + lineAmt(r); });
    const paid = items.filter((r) => r.paid).reduce((a, r) => a + lineAmt(r), 0);
    body = `<table><tr><th style="width:10%">구분</th><th>항목</th><th style="width:16%">지급 대상</th><th class="c" style="width:7%">수량</th><th class="r" style="width:12%">단가</th><th class="r" style="width:13%">금액</th><th class="c" style="width:8%">지급</th></tr>
      ${items.map((r) => `<tr><td>${esc(r.type)}</td><td>${esc(r.name)}</td><td>${esc(r.payee || '')}</td><td class="c">${esc(r.qty)}</td><td class="r">${won(r.price)}</td><td class="r">${won(lineAmt(r))}</td><td class="c">${r.paid ? '완료' : '미지급'}</td></tr>`).join('') || '<tr><td colspan="7" class="c">지급 항목이 없습니다</td></tr>'}
      <tr class="tot"><td colspan="5">지급 합계</td><td class="r">${won(sub)}원</td><td></td></tr>
      <tr><td colspan="5">지급 완료</td><td class="r">${won(paid)}원</td><td></td></tr>
      <tr><td colspan="5"><b>미지급</b></td><td class="r"><b>${won(sub - paid)}원</b></td><td></td></tr></table>
      <table><tr><th>지급 대상별 합계</th><th class="r" style="width:20%">금액</th><th style="width:28%">수령 확인 (서명)</th></tr>${Object.entries(byPayee).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${won(v)}원</td><td></td></tr>`).join('')}</table>
      <p class="note">※ 내부 정산용 문서입니다. 유가족에게 제공하지 마세요.</p>
      <div class="sign"><div>의전팀장 ${esc(f.staffName || '')} 확인 (서명)</div><div>${esc(s.company)} 정산 담당 (인)</div></div>`;
  }
  w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(funeralFileBase(f))}_${isTeam ? '의전팀정산서' : '고객결제정산서'}</title><style>${css}</style></head><body>
    <button onclick="print()" style="float:right;padding:8px 16px">인쇄 / PDF 저장</button>
    <h1>${isTeam ? '의전팀 정산서' : '장례 결제 정산서'}</h1><p class="sub">${esc(s.siteName)} ${isTeam ? '내부 지급 정산' : '후불 정산'} · 발행 ${new Date().toISOString().slice(0, 10)}</p>
    ${head}${body}<p class="note" style="text-align:center;margin-top:28px">${esc(s.company)} · ${esc(s.address)} · 사업자등록번호 ${esc(s.bizNo)} · 장례상담 ${esc(s.phoneConsult)}</p></body></html>`);
  w.document.close();
}

/* 정산·매출 */
SCREENS.settlement = async (root) => {
  const fun = (await api('/api/admin/funerals')).filter((f) => f.status !== '취소');
  CACHE.staff = await api('/api/admin/staff').catch(() => CACHE.staff || []);
  const months = [...new Set(fun.map((f) => (f.startDate || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  const cur = new Date().toISOString().slice(0, 7); if (!months.includes(cur)) months.unshift(cur);
  const uniq = (a) => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ko'));
  const prodNames = uniq(fun.map((f) => f.productName));
  // 매출·지급은 의전팀 단위 (팀 이름은 의전팀 메뉴의 지금 이름을 따라감)
  const teamOpts = [...new Map(fun.filter((f) => f.staffId).map((f) => [f.staffId, teamOf(f)])).entries()].sort((x, y) => x[1].localeCompare(y[1], 'ko'));
  root.innerHTML = `<div class="toolbar settle-f">
      <select class="sel" id="m" title="기간">${['all', ...months].map((m) => `<option value="${m}">${m === 'all' ? '전체 기간' : m}</option>`).join('')}</select>
      <select class="sel" id="fs" title="의전팀"><option value="">의전팀 전체</option>${teamOpts.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('')}</select>
      <select class="sel" id="fp" title="상품"><option value="">상품 전체</option>${prodNames.map((n) => `<option>${esc(n)}</option>`).join('')}</select>
      <input class="inp" id="fq" placeholder="상주·고인 이름 또는 전화 뒷자리" style="width:230px">
      <button class="btn btn-sm" id="fr">초기화</button><span class="sp"></span><button class="btn" id="xlBtn">엑셀 다운로드</button></div>
    <p class="hint" id="fsum" style="margin:-4px 0 12px"></p><div id="rep"></div>`;
  const pick = () => {
    const m = $('#m').value, s = $('#fs').value, pr = $('#fp').value, q = $('#fq').value.trim(), qd = q.replace(/\D/g, '');
    return fun.filter((f) => (m === 'all' || (f.startDate || '').startsWith(m)) && (!s || f.staffId === s) && (!pr || f.productName === pr)
      && (!q || [f.chiefMourner, f.deceased].some((n) => String(n || '').includes(q)) || (qd.length >= 3 && String(f.chiefPhone || '').replace(/\D/g, '').endsWith(qd))));
  };
  const cond = () => [$('#m').value === 'all' ? '전체 기간' : $('#m').value, $('#fs').value && `의전팀 ${$('#fs').selectedOptions[0].textContent}`, $('#fp').value && `상품 ${$('#fp').value}`, $('#fq').value.trim() && `검색 "${$('#fq').value.trim()}"`].filter(Boolean).join(' · ');
  const draw = () => {
    const L = pick();
    $('#fsum').textContent = `${cond()} — ${L.length}건`;
    const sum = (k) => L.reduce((s, f) => s + (Number(f[k]) || 0), 0);
    const byP = {}; L.forEach((f) => { const k = f.productName || '미지정'; byP[k] = byP[k] || { n: 0, amt: 0 }; byP[k].n++; byP[k].amt += Number(f.totalAmount) || 0; });
    const P = (f) => (f.payout != null ? { fee: +f.fee || 0, payout: +f.payout || 0 } : payoutOf(f));
    const totFee = L.reduce((a, f) => a + P(f).fee, 0), totPay = L.filter((f) => f.staffId).reduce((a, f) => a + P(f).payout, 0);
    const paidPay = L.filter((f) => f.staffId && f.payoutStatus === '지급완료').reduce((a, f) => a + P(f).payout, 0);
    const bySt = {}; L.filter((f) => f.staffId).forEach((f) => { const k = f.staffId; const st = CACHE.staff.find((x) => x.id === k) || {}; bySt[k] = bySt[k] || { name: teamOf(f), lead: st.name || f.staffName || '', st, n: 0, amt: 0, pay: 0, done: 0 }; bySt[k].amt += Number(f.totalAmount) || 0; bySt[k].n++; bySt[k].pay += P(f).payout; if (f.payoutStatus === '지급완료') bySt[k].done += P(f).payout; });
    $('#rep').innerHTML = `<div class="kpis"><div class="kpi hl"><small>고객 결제 합계 (헬스조선 수납)</small><strong>${won(sum('totalAmount'))}<em>원</em></strong></div><div class="kpi"><small>입금 / 미수금</small><strong style="font-size:20px">${won(sum('paidAmount'))} / <span style="color:var(--bad)">${won(sum('totalAmount') - sum('paidAmount'))}</span><em>원</em></strong></div><div class="kpi"><small>수수료 (회사)</small><strong style="color:var(--ok)">${won(totFee)}<em>원</em></strong></div><div class="kpi"><small>의전팀 지급 / 미지급</small><strong style="font-size:20px">${won(totPay)} / <span style="color:var(--warn)">${won(totPay - paidPay)}</span><em>원 · ${L.length}건</em></strong></div></div>
      <div class="card" style="margin-bottom:14px"><div class="card-h"><h3>의전팀 지급 처리</h3><span class="sp"></span><button class="btn btn-sm btn-p" id="payDone" disabled>선택 건 지급 완료</button> <button class="btn btn-sm" id="payUndo" disabled>미지급으로 되돌리기</button></div>
        <div class="tw"><table class="t"><thead><tr><th class="ck"><input type="checkbox" id="payAll" aria-label="전체 선택"></th><th>발인일</th><th>고인</th><th>의전팀</th><th class="num">고객 결제</th><th>고객 입금</th><th class="num">수수료</th><th class="num">지급액</th><th>지급</th></tr></thead><tbody>${L.filter((f) => f.staffId).map((f) => { const po = P(f); return `<tr data-id="${esc(f.id)}"><td class="ck"><input type="checkbox" data-pay></td><td>${esc(f.endDate || f.startDate)}</td><td>${esc(f.deceased)}</td><td><span style="white-space:nowrap">${esc(teamOf(f))}</span><div class="sub">${esc(leadOf(f))}</div></td><td class="num">${won(f.totalAmount)}</td><td>${pill(f.payStatus, ST_PAY)}</td><td class="num">${won(po.fee)}<div class="sub">${f.feeType === '정액' ? '정액' : (+f.feeValue || 0) + '%'}</div></td><td class="num"><b>${won(po.payout)}</b></td><td>${pill(f.payoutStatus || '미지급', ST_PAYOUT)}<div class="sub">${esc(f.payoutDate || '')}</div></td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">의전팀이 배정된 정산 건이 없습니다</td></tr>'}</tbody></table></div></div>
      <div class="grid2"><div class="card"><div class="card-h"><h3>의전팀별 매출·지급</h3></div><div class="tw"><table class="t"><thead><tr><th>의전팀</th><th>건수</th><th class="num">매출</th><th class="num">지급액</th><th class="num">미지급</th><th>입금 계좌</th></tr></thead><tbody>${Object.values(bySt).map((v) => `<tr><td><span class="strong" style="white-space:nowrap">${esc(v.name)}</span><div class="sub">${esc(v.lead)}</div></td><td>${v.n}</td><td class="num">${won(v.amt)}</td><td class="num">${won(v.pay)}</td><td class="num">${v.pay > v.done ? `<b style="color:var(--warn)">${won(v.pay - v.done)}</b>` : '<span class="pill ok">완료</span>'}</td><td>${esc([v.st.bank, v.st.bankAccount, v.st.accountHolder].filter(Boolean).join(' ') || '-')}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">없음</td></tr>'}</tbody></table></div></div>
      <div class="card"><div class="card-h"><h3>상품별 매출</h3></div><div class="card-b stat-rows">${Object.entries(byP).map(([k, v]) => `<div><span>${esc(k)} (${v.n}건)</span><b>${won(v.amt)}원</b></div>`).join('') || '<p class="hint">없음</p>'}</div></div></div>`;
    const sel = () => $$('[data-pay]:checked', $('#rep')).map((x) => x.closest('tr').dataset.id);
    const sync = () => { const n = sel().length; $('#payDone').disabled = $('#payUndo').disabled = !n; $('#payDone').textContent = n ? `선택 ${n}건 지급 완료` : '선택 건 지급 완료'; };
    if (!$('#rep')._bound) { $('#rep')._bound = true; $('#rep').addEventListener('change', (e) => { if (e.target.id === 'payAll') $$('[data-pay]', $('#rep')).forEach((x) => (x.checked = e.target.checked)); if (e.target.matches('[data-pay],#payAll')) $('#rep')._sync(); }); }
    $('#rep')._sync = sync;
    const mark = async (status) => {
      const ids = sel(); if (!ids.length) return;
      const unpaidCus = ids.map((id) => fun.find((f) => f.id === id)).filter((f) => status === '지급완료' && f.payStatus !== '완납').length;
      const amt = ids.reduce((a, id) => a + P(fun.find((f) => f.id === id)).payout, 0);
      if (!(await confirmBox(`${ids.length}건 (${won(amt)}원)을 ${status === '지급완료' ? '지급 완료로' : '미지급으로'} 바꿀까요?${unpaidCus ? `\n⚠ 이 중 ${unpaidCus}건은 고객 결제가 아직 완납이 아닙니다.` : ''}`))) return;
      const today = new Date().toISOString().slice(0, 10);
      for (const id of ids) { const f = fun.find((x) => x.id === id); const body = { payoutStatus: status, payoutDate: status === '지급완료' ? (f.payoutDate || today) : '' }; try { Object.assign(f, await api('/api/admin/funerals/' + id, { method: 'PUT', body })); } catch (e) { toast(e.message, 1); } }
      toast(status === '지급완료' ? `${ids.length}건 지급 완료로 처리했습니다` : '미지급으로 되돌렸습니다'); draw();
    };
    $('#payDone').onclick = () => mark('지급완료'); $('#payUndo').onclick = () => mark('미지급');
  };
  $('#m').value = cur;
  ['m', 'fs', 'fp'].forEach((id) => ($('#' + id).onchange = draw));
  let qt; $('#fq').oninput = () => { clearTimeout(qt); qt = setTimeout(draw, 200); };
  $('#fr').onclick = () => { $('#m').value = cur; $('#fs').value = ''; $('#fp').value = ''; $('#fq').value = ''; draw(); };
  draw();
  /* 엑셀: 요약 · 고객 정산 · 고객 정산 항목 · 의전팀 정산 · 의전팀 대상별 탭 */
  $('#xlBtn').onclick = () => {
    const L = pick(); if (!L.length) return toast('조건에 맞는 정산 건이 없습니다', 1);
    const m = $('#m').value, tag = [m === 'all' ? '전체' : m, $('#fs').value && $('#fs').selectedOptions[0].textContent, $('#fp').value].filter(Boolean).join('_');
    const extra = (f) => (f.customerItems || []).reduce((t, r) => t + lineAmt(r), 0);
    const team = (f) => (f.teamItems || []).reduce((t, r) => t + lineAmt(r), 0);
    xlSave(`정산_${tag}`, (wb) => {
      const S = (n) => L.reduce((t, f) => t + (Number(f[n]) || 0), 0);
      const sumWs = wb.addWorksheet('요약'); sumWs.columns = [{ width: 26 }, { width: 22 }, { width: 18 }];
      const add = (r, bold) => { const row = sumWs.addRow(r); if (bold) row.font = { bold: true }; row.getCell(2).numFmt = '#,##0'; row.getCell(3).numFmt = '#,##0'; return row; };
      add(['3일의약속 정산', cond()], true); add([]);
      add(['정산 건수', L.length]); add(['고객 정산 합계(원)', S('totalAmount')]); add(['입금액(원)', S('paidAmount')]); add(['미수금(원)', S('totalAmount') - S('paidAmount')]);
      add(['수수료 합계(원)', L.reduce((t, f) => t + (f.fee != null ? +f.fee || 0 : payoutOf(f).fee), 0)]); add(['의전팀 지급 합계(원)', L.filter((f) => f.staffId).reduce((t, f) => t + (f.payout != null ? +f.payout || 0 : payoutOf(f).payout), 0)]); add(['기타 지급 합계(원)', L.reduce((t, f) => t + team(f), 0)]); add([]);
      add(['상품별', '건수', '매출(원)'], true);
      Object.entries(L.reduce((o, f) => { const k = f.productName || '미지정'; o[k] = o[k] || [0, 0]; o[k][0]++; o[k][1] += Number(f.totalAmount) || 0; return o; }, {})).forEach(([k, [n, a]]) => add([k, n, a]));
      add([]); add(['의전팀별', '건수', '매출(원)'], true);
      Object.entries(L.reduce((o, f) => { const k = f.staffId ? teamOf(f) : '미배정'; o[k] = o[k] || [0, 0]; o[k][0]++; o[k][1] += Number(f.totalAmount) || 0; return o; }, {})).forEach(([k, [n, a]]) => add([k, n, a]));
      xlSheet(wb, '고객 정산', [
        { key: 'no', label: '접수번호' }, { key: 'startDate', label: '발인일', width: 12 }, { key: 'deceased', label: '고인' }, { key: 'chiefMourner', label: '상주' }, { key: 'chiefPhone', label: '상주 연락처', width: 15 },
        { key: 'productName', label: '상품', width: 14 }, { key: '_team', label: '의전팀', width: 16 }, { key: '_lead', label: '의전팀장' }, { key: 'basePrice', label: '기본가', kind: 'won' }, { key: '_extra', label: '추가 항목', kind: 'won' }, { key: 'discount', label: '할인', kind: 'won' },
        { key: 'totalAmount', label: '고객 정산', kind: 'won' }, { key: 'paidAmount', label: '입금', kind: 'won' }, { key: '_due', label: '미수금', kind: 'won' }, { key: 'payStatus', label: '결제 상태' }, { key: 'payMethod', label: '결제 수단' },
      ], L.map((f) => ({ ...f, _team: f.staffId ? teamOf(f) : '', _lead: leadOf(f), _extra: extra(f), _due: (Number(f.totalAmount) || 0) - (Number(f.paidAmount) || 0) })));
      xlSheet(wb, '고객 정산 항목', [{ key: 'startDate', label: '발인일', width: 12 }, { key: 'deceased', label: '고인' }, { key: 'category', label: '구분' }, { key: 'name', label: '항목', width: 24 }, { key: 'detail', label: '내용', width: 22 }, { key: 'qty', label: '수량', kind: 'num' }, { key: 'price', label: '단가', kind: 'won' }, { key: 'amt', label: '금액', kind: 'won' }],
        L.flatMap((f) => (f.customerItems || []).map((r) => ({ ...r, startDate: f.startDate, deceased: f.deceased, amt: lineAmt(r) }))));
      xlSheet(wb, '의전팀 지급', [{ key: 'endDate', label: '발인일', width: 12 }, { key: 'deceased', label: '고인' }, { key: '_team', label: '의전팀', width: 16 }, { key: '_lead', label: '의전팀장' }, { key: 'totalAmount', label: '고객 결제', kind: 'won' }, { key: 'payStatus', label: '고객 입금' }, { key: '_rate', label: '수수료 기준' }, { key: '_fee', label: '수수료', kind: 'won' }, { key: '_pay', label: '지급액', kind: 'won' }, { key: 'payoutStatus', label: '지급 상태' }, { key: 'payoutDate', label: '지급일', width: 12 }, { key: '_bank', label: '입금 계좌', width: 30 }, { key: 'payoutMemo', label: '메모', width: 24 }],
        L.filter((f) => f.staffId).map((f) => { const po = f.payout != null ? { fee: +f.fee || 0, payout: +f.payout || 0 } : payoutOf(f); const st = CACHE.staff.find((x) => x.id === f.staffId) || {}; return { ...f, _team: teamOf(f), _lead: leadOf(f), endDate: f.endDate || f.startDate, _rate: f.feeType === '정액' ? '정액' : (+f.feeValue || 0) + '%', _fee: po.fee, _pay: po.payout, payoutStatus: f.payoutStatus || '미지급', _bank: [st.bank, st.bankAccount, st.accountHolder].filter(Boolean).join(' ') }; }));
      xlSheet(wb, '의전팀 정산', [{ key: 'startDate', label: '발인일', width: 12 }, { key: 'deceased', label: '고인' }, { key: '_team', label: '의전팀', width: 16 }, { key: 'type', label: '구분' }, { key: 'name', label: '항목', width: 22 }, { key: 'payee', label: '지급 대상', width: 14 }, { key: 'qty', label: '수량', kind: 'num' }, { key: 'price', label: '단가', kind: 'won' }, { key: 'amt', label: '금액', kind: 'won' }, { key: 'paid', label: '지급 완료', kind: 'yn' }],
        L.flatMap((f) => (f.teamItems || []).map((r) => ({ ...r, startDate: f.startDate, deceased: f.deceased, _team: f.staffId ? teamOf(f) : '', amt: lineAmt(r) }))));
      const byPay = {}; L.forEach((f) => (f.teamItems || []).forEach((r) => { const k = r.payee || '(미지정)'; byPay[k] = byPay[k] || { payee: k, n: 0, amt: 0, paid: 0 }; byPay[k].n++; byPay[k].amt += lineAmt(r); if (r.paid) byPay[k].paid += lineAmt(r); }));
      xlSheet(wb, '의전팀 대상별', [{ key: 'payee', label: '지급 대상', width: 16 }, { key: 'n', label: '항목 수', kind: 'num' }, { key: 'amt', label: '지급할 금액', kind: 'won' }, { key: 'paid', label: '지급 완료', kind: 'won' }, { key: 'due', label: '미지급', kind: 'won' }],
        Object.values(byPay).map((x) => ({ ...x, due: x.amt - x.paid })));
    }, L.length);
  };
};

/* 소개서(PPT) 관리 */
SCREENS.brochure = async (root) => {
  const [b, products] = await Promise.all([api('/api/admin/brochure'), api('/api/admin/products')]);
  const live = products.filter((p) => p.visible).sort((a, c) => (a.order || 0) - (c.order || 0));
  const F = [
    { type: 'section', label: '연결 · 파일' },
    { key: 'pageSlug', label: '다운로드 버튼을 붙일 페이지', type: 'select', options: CACHE.pages.map((p) => [p.slug, p.title]) },
    { key: 'fileName', label: '내려받을 파일 이름 (확장자 없이)', type: 'text', placeholder: '임직원 기업 복지 서비스_3일의약속_1668-0331', hint: '홈페이지에서는 이 이름의 PDF로, 관리자에서는 같은 이름의 PPT로 받습니다.' },
    { type: 'section', label: '① 표지' },
    { key: 'kicker', label: '영문 소제목', type: 'text' }, { key: 'brand', label: '브랜드 표기', type: 'text' },
    { key: 'title', label: '제목 (줄바꿈 가능)', type: 'textarea', rows: 2 }, { key: 'subtitle', label: '부제목', type: 'textarea', rows: 2 },
    { key: 'company', label: '회사명', type: 'text' }, { key: 'footer', label: '하단 표기 (모든 장)', type: 'text' },
    { key: 'coverImage', label: '표지 사진', type: 'image', size: '1280×1280', note: '오른쪽 절반에 들어감', free: true },
    { type: 'section', label: '② 개요' },
    { key: 'overviewTitle', label: '제목', type: 'text' }, { key: 'overview', label: '설명', type: 'textarea', rows: 3 },
    { key: 'stats', label: '수치 카드 (4개)', type: 'lines', columns: [{ key: 'num', label: '수치', width: '140px' }, { key: 'label', label: '설명' }] },
    { type: 'section', label: '③ 강점' },
    { key: 'whyTitle', label: '제목', type: 'text' },
    { key: 'why', label: '강점 (4개)', type: 'lines', columns: [{ key: 'title', label: '제목', width: '160px' }, { key: 'desc', label: '설명' }] },
    { type: 'section', label: '④ 상품 비교표' },
    { key: 'plansTitle', label: '제목', type: 'text' }, { key: 'planA', label: '상품 1 이름', type: 'text' }, { key: 'planB', label: '상품 2 이름 (강조)', type: 'text' }, { key: 'planC', label: '상품 3 이름', type: 'text' },
    { key: 'planRows', label: '비교 항목 (최대 9줄)', type: 'lines', columns: [{ key: 'label', label: '항목', width: '150px' }, { key: 'a', label: '상품 1' }, { key: 'b', label: '상품 2' }, { key: 'c', label: '상품 3' }] },
    { type: 'section', label: '⑤ 상조용품 정찰가' },
    { key: 'suppliesTitle', label: '제목', type: 'text' }, { key: 'suppliesNote', label: '하단 안내', type: 'text' },
    { key: 'supplies', label: '품목 (최대 7줄)', type: 'lines', columns: [{ key: 'item', label: '품목' }, { key: 'comp', label: '구성' }, { key: 'price', label: '정찰가', width: '160px' }] },
    { key: 'suppliesImage', label: '오른쪽 사진', type: 'image', size: '600×730', free: true },
    { type: 'section', label: '⑥ 임직원 적용 장례 상품 — 상품 관리의 가격이 자동으로 들어갑니다' },
    { key: 'productsTitle', label: '제목', type: 'text' }, { key: 'discountLabel', label: '할인 표기 (예: 스탠다드)', type: 'text' },
    { key: 'discountRate', label: '할인율 (%) — 플러스회원가가 없는 상품에만 표시 · 0이면 표시 안 함', type: 'number' }, { key: 'productsNote', label: '하단 안내', type: 'text', full: true },
    { type: 'section', label: '⑦ 이용 절차' },
    { key: 'stepsTitle', label: '제목', type: 'text' },
    { key: 'steps', label: '단계 (최대 5개)', type: 'lines', columns: [{ key: 'title', label: '단계', width: '160px' }, { key: 'desc', label: '설명 (\\n 대신 줄바꿈은 "/" 사용 가능)' }] },
    { type: 'section', label: '⑧ 문의' },
    { key: 'contactTitle', label: '제목', type: 'text' }, { key: 'email', label: '담당 이메일', type: 'text' },
    { key: 'tel1Label', label: '전화 1 설명', type: 'text' }, { key: 'tel1', label: '전화 1', type: 'text' },
    { key: 'tel2Label', label: '전화 2 설명', type: 'text' }, { key: 'tel2', label: '전화 2', type: 'text' },
    { key: 'web', label: '홈페이지', type: 'text' }, { key: 'contactNote', label: '하단 안내', type: 'text' },
    { key: 'closingImage', label: '마지막 장 사진', type: 'image', size: '1280×1440', free: true },
  ];
  const form = buildForm(F, b);
  const fixLines = (v) => ({ ...v, steps: (v.steps || []).map((x) => ({ ...x, desc: String(x.desc || '').replace(/\s*\/\s*/g, '\n') })) });
  root.innerHTML = '';
  const baseName = () => String(form.get().fileName || BRO_NAME).replace(/\.(pptx?|pdf)$/i, '').trim() || BRO_NAME;
  const top = h(`<div class="card" style="margin-bottom:14px"><div class="card-b" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
    <div style="flex:1;min-width:260px"><b>홈페이지 다운로드 (PDF)</b><div class="hint" style="margin-top:4px">${b.fileUrl ? `<a href="${esc(asset(b.fileUrl))}" download="${esc(b.fileName || '')}" style="color:var(--accent)">${esc(b.fileName || b.fileUrl)}</a>${/\.pptx?($|\?)/i.test(b.fileUrl) ? ' <b style="color:var(--warn)">· 아직 PPT입니다. "저장하고 PPT·PDF 만들기"를 눌러 PDF로 바꿔 주세요</b>' : ''}` : '없음'}${b.updatedAt ? ' · 마지막 반영 ' + dt(b.updatedAt) : ''}</div>
    <div class="hint" style="margin-top:4px"><b>관리자용 PPT</b> · ${b.pptUrl ? `<a href="${esc(asset(b.pptUrl))}" download="${esc(b.pptName || '')}" style="color:var(--accent)">${esc(b.pptName || 'PPT 받기')}</a>` : '아직 없음'} <span style="opacity:.7">(홈페이지에는 보이지 않습니다)</span></div>
    <p class="hint">내용을 고친 뒤 <b>저장하고 PPT·PDF 만들기</b>를 누르면 PPT와 PDF가 함께 만들어지고, 홈페이지 '소개서 다운받기' 버튼은 <b>PDF</b>로 바로 바뀝니다. 6번째 장의 상품명·가격은 <a href="#/products" style="color:var(--accent)">상품 관리</a>에서 자동으로 가져옵니다.</p></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="bPrev">PPT 미리 받기</button><button class="btn" id="bPdf">PDF 미리 받기</button><button class="btn" id="bUp">직접 만든 PDF 올리기</button><button class="btn" id="bSave">저장만</button><button class="btn btn-a" id="bGen">저장하고 PPT·PDF 만들기</button><input type="file" id="bFile" accept=".pdf,application/pdf" hidden></div></div></div>`);
  root.appendChild(top);
  const card = h('<div class="card"><div class="card-b"></div></div>'); $('.card-b', card).appendChild(form.el); root.appendChild(card);
  const make = async (format) => { if (!window.buildBrochure) throw new Error('소개서 생성 모듈을 불러오지 못했습니다.'); return window.buildBrochure(fixLines(form.get()), live, { format }); };
  const busy = (bt, on, txt) => { bt.disabled = on; if (txt) bt.textContent = txt; };
  const saveBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $('#bPrev', top).onclick = async (e) => { const bt = e.target; busy(bt, true, '만드는 중…'); try { saveBlob(await make('pptx'), baseName() + '.pptx'); } catch (er) { toast(er.message, 1); } busy(bt, false, 'PPT 미리 받기'); };
  $('#bPdf', top).onclick = async (e) => { const bt = e.target; busy(bt, true, '만드는 중…'); try { saveBlob(await make('pdf'), baseName() + '.pdf'); } catch (er) { toast(er.message, 1); } busy(bt, false, 'PDF 미리 받기'); };
  $('#bSave', top).onclick = async () => { await api('/api/admin/brochure', { method: 'PUT', body: { ...fixLines(form.get()), fileName: b.fileUrl ? baseName() + '.pdf' : '' } }); toast('저장했습니다 (다운로드 파일은 그대로)'); };
  const upload = async (blob, name, type) => { const fd = new FormData(); fd.append('file', new File([blob], name, { type })); return (await api('/api/admin/upload-file', { method: 'POST', body: fd })).url; };
  $('#bGen', top).onclick = async (e) => {
    const bt = e.target; busy(bt, true, 'PPT·PDF 만드는 중…');
    try {
      const v = fixLines(form.get()), nm = baseName();
      const [ppt, pdf] = [await make('pptx'), await make('pdf')];
      const pptUrl = await upload(ppt, 'brochure.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
      const pdfUrl = await upload(pdf, 'brochure.pdf', 'application/pdf');
      await api('/api/admin/brochure', { method: 'PUT', body: { ...v, fileName: nm + '.pdf', fileUrl: pdfUrl, pptUrl, pptName: nm + '.pptx' } });
      toast('PPT·PDF를 만들고, 홈페이지 다운로드를 PDF로 반영했습니다'); SCREENS.brochure(root);
    } catch (er) { toast(er.message, 1); busy(bt, false, '저장하고 PPT·PDF 만들기'); }
  };
  $('#bUp', top).onclick = () => $('#bFile', top).click();
  $('#bFile', top).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!/\.pdf$/i.test(f.name)) return toast('홈페이지에는 PDF만 올릴 수 있습니다', 1);
    if (!(await confirmBox(`'${f.name}' 파일을 홈페이지 다운로드 파일(PDF)로 교체할까요?\n(이후 '저장하고 PPT·PDF 만들기'를 누르면 다시 자동 생성 파일로 바뀝니다)`))) return;
    const fd = new FormData(); fd.append('file', f);
    try { const up = await api('/api/admin/upload-file', { method: 'POST', body: fd }); await api('/api/admin/brochure', { method: 'PUT', body: { ...fixLines(form.get()), fileUrl: up.url, fileName: baseName() + '.pdf' } }); toast('업로드한 PDF로 교체했습니다'); SCREENS.brochure(root); } catch (er) { toast(er.message, 1); }
  };
};

const BRO_NAME = '임직원 기업 복지 서비스_3일의약속_1668-0331';
const ICO_LOCK = '<svg class="ico-lk" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', ICO_UNLOCK = '<svg class="ico-lk" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>';
/* 관리자 접속 보안 (마스터): VPN 허용 주소 · 자동 로그아웃 안내 */
SCREENS.access = async (root) => {
  const s = await api('/api/admin/access');
  root.innerHTML = `<p class="desc">관리자 화면은 <b>① 회사 VPN 연결 → ② 아이디·비밀번호 → ③ 구글 OTP</b> 순서로만 들어올 수 있게 합니다. 홈페이지와 상담 접수는 누구나 그대로 이용합니다. 로그인 뒤 <b>${s.idleMinutes}분</b> 동안 아무 활동이 없으면 자동 로그아웃됩니다.</p>`;
  const card = h('<div class="card" style="max-width:720px"><div class="card-b"></div></div>'); root.append(card);
  const b = $('.card-b', card);
  const row = (l, v) => `<div style="display:flex;gap:12px;padding:8px 0;border-bottom:1px solid var(--line2)"><span class="hint" style="margin:0;width:150px;flex:none">${l}</span><span>${v}</span></div>`;
  b.innerHTML = row('지금 상태', s.on ? '<b style="color:var(--ok)">● VPN으로만 접속 가능</b>' : '<b style="color:var(--warn)">● 제한 없음</b> (어디서나 로그인 화면이 열림)')
    + row('지금 내 접속 주소', `<code>${esc(s.myIp)}</code> ${s.myIpAllowed ? '<span class="pill ok">허용됨</span>' : '<span class="pill">목록에 없음</span>'}`)
    + (s.envForced ? row('서버 설정', `환경변수 ADMIN_ALLOW_IPS = <code>${esc(s.envRules.join(', '))}</code> (화면에서 바꿀 수 없음)`) : '')
    + (s.emergencyOff ? row('비상 해제', '<b style="color:var(--bad)">ADMIN_GATE_OFF=1 로 제한이 꺼져 있습니다.</b> 일이 끝나면 꼭 지우고 서버를 다시 켜세요.') : '')
    + `<div class="fld" style="margin-top:16px"><label>VPN 허용 주소 <span class="hint" style="margin:0">(한 줄에 하나 · WireGuard 기본값 10.8.0.0/24)</span></label>
        <textarea class="inp" data-allow rows="4" placeholder="10.8.0.0/24" style="font-family:ui-monospace,Consolas,monospace">${esc((s.allow || []).join('\n'))}</textarea></div>
      <label style="display:flex;gap:8px;align-items:center;margin:6px 0 14px"><input type="checkbox" data-on ${s.configuredOn ? 'checked' : ''}> 관리자 화면을 VPN 주소에서만 열기</label>`;
  b.append(btn('저장', 'btn-p', async () => {
    try { await api('/api/admin/access', { method: 'PUT', body: { on: $('[data-on]', b).checked, allow: $('[data-allow]', b).value } }); toast('저장했습니다'); SCREENS.access(root); } catch (e) { toast(e.message, 1); }
  }));
  root.append(h(`<div class="card" style="max-width:720px;margin-top:16px"><div class="card-b"><h3 style="margin-top:0">켜기 전에 확인하세요</h3><ol style="margin:0;padding-left:20px;line-height:1.9">
    <li>서버에 <b>WireGuard VPN</b>을 설치하고, 관리자마다 휴대폰·태블릿·PC를 <b>QR로 등록</b>합니다 (세팅 안내서 참고).</li>
    <li>VPN을 켠 상태로 이 화면에 들어오면 "지금 내 접속 주소"가 10.8.0.x 로 보입니다.</li>
    <li>그 상태에서 체크하고 저장합니다. <b>지금 주소가 목록에 없으면 저장이 막혀</b> 스스로 잠기는 일은 없습니다.</li>
    <li>모두 잠겨 들어올 수 없게 되면, 서버 관리자가 환경변수 <code>ADMIN_GATE_OFF=1</code> 로 다시 켜서 풀 수 있습니다.</li></ol></div></div>`));
};
/* 구글 OTP (무료 2단계 인증) */
function qrSvg(text, px = 220) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 4, cell = px / (n + m * 2); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${((x + m) * cell).toFixed(2)} ${((y + m) * cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}" role="img" aria-label="구글 OTP 등록 QR코드"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
async function totpCard(root) {
  const card = h('<div class="card" style="max-width:560px;margin-top:22px"><div class="card-b"></div></div>');
  root.append(h('<h3 style="margin:28px 0 10px">구글 OTP (로그인 2단계 인증 · 무료)</h3>'), card);
  const b = $('.card-b', card);
  const paint = async () => {
    const st = await api('/api/admin/totp');
    if (st.on) {
      b.innerHTML = `<p style="margin-top:0"><b style="color:var(--ok)">● 사용 중</b> — 로그인할 때 비밀번호 다음에 <b>구글 OTP 앱의 6자리</b>를 넣습니다. 이렇게 들어온 접속만 고객 개인정보가 보입니다.</p>
        <p class="hint">등록일 ${esc(new Date(st.since).toLocaleString('ko-KR'))}${st.lastUsed ? ' · 마지막 사용 ' + esc(new Date(st.lastUsed).toLocaleString('ko-KR')) : ''}<br>휴대폰을 바꾸거나 잃어버리면 마스터에게 "구글 OTP 초기화"를 요청한 뒤 다시 등록하세요.</p>`;
      b.append(btn('구글 OTP 끄기', '', async () => {
        const code = prompt('끄려면 앱에 지금 보이는 6자리를 넣어 주세요'); if (!code) return;
        try { await api('/api/admin/totp/disable', { method: 'POST', body: { code } }); toast('구글 OTP를 껐습니다'); paint(); } catch (e) { toast(e.message, 1); }
      }));
      return;
    }
    b.innerHTML = `<p style="margin-top:0">휴대폰에 <b>Google Authenticator(구글 OTP)</b> 앱을 설치하고 아래 순서대로 등록하세요. 문자 요금이 들지 않고, 인터넷이 안 돼도 숫자가 나옵니다.</p>
      <ol style="padding-left:20px;line-height:1.9;margin:0 0 14px"><li>앱스토어·플레이스토어에서 <b>Google Authenticator</b> 설치</li><li>아래 <b>"QR코드 만들기"</b> → 앱에서 <b>+ → QR 코드 스캔</b></li><li>앱에 뜬 <b>6자리</b>를 넣고 "등록 완료"</li></ol>`;
    b.append(btn('QR코드 만들기', 'btn-p', async () => {
      try {
        const r = await api('/api/admin/totp/setup', { method: 'POST' });
        const box = h(`<div style="display:flex;gap:20px;flex-wrap:wrap;align-items:flex-start;margin-top:16px">
          <div style="border:1px solid var(--line);border-radius:12px;padding:8px;background:#fff">${qrSvg(r.uri)}</div>
          <div style="flex:1;min-width:220px"><p class="hint" style="margin:0 0 6px">QR을 못 찍으면 앱에서 <b>"설정 키 입력"</b>을 누르고 아래 글자를 넣으세요 (계정 이름: 3일의약속, 시간 기준).</p>
            <div style="font:600 15px/1.5 ui-monospace,Consolas,monospace;background:#f6f4ef;border:1px dashed #c9b796;border-radius:8px;padding:10px 12px;user-select:all;word-break:break-all">${esc(r.secret)}</div>
            <div style="display:flex;gap:6px;margin-top:14px"><input class="inp" data-code inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="앱의 6자리" style="flex:1;font-size:18px;letter-spacing:.2em"></div>
            <p class="hint" style="margin:8px 0 0">이 QR은 다른 사람에게 보여 주거나 사진으로 남기지 마세요.</p></div></div>`);
        b.querySelectorAll('.btn').forEach((x) => x.remove()); b.append(box);
        $('[data-code]', box).parentElement.append(btn('등록 완료', 'btn-p', async () => {
          try { await api('/api/admin/totp/enable', { method: 'POST', body: { code: $('[data-code]', box).value } }); toast('구글 OTP를 등록했습니다 · 다음 로그인부터 앱의 6자리를 넣습니다'); paint(); } catch (e) { toast(e.message, 1); }
        }));
        setTimeout(() => $('[data-code]', box).focus(), 50);
      } catch (e) { toast(e.message, 1); }
    }));
  };
  paint();
}
/* 비밀번호 */
SCREENS.password = async (root) => {
  root.innerHTML = `<h3 style="margin:0 0 10px">비밀번호 변경</h3><div class="card" style="max-width:460px"><div class="card-b"><div class="fld" style="margin-bottom:12px"><label>현재 비밀번호</label><input class="inp" type="password" id="c"></div><div class="fld" style="margin-bottom:12px"><label>새 비밀번호 (8자 이상)</label><input class="inp" type="password" id="n"></div><div class="fld" style="margin-bottom:16px"><label>새 비밀번호 확인</label><input class="inp" type="password" id="n2"></div><button class="btn btn-p" id="s">변경</button></div></div>`;
  $('#s').onclick = async () => { if ($('#n').value !== $('#n2').value) return toast('새 비밀번호가 서로 다릅니다', 1); try { await api('/api/admin/password', { method: 'POST', body: { current: $('#c').value, next: $('#n').value } }); toast('변경했습니다'); root.querySelectorAll('input').forEach((i) => (i.value = '')); } catch (e) { toast(e.message, 1); } };
  totpCard(root);
};
SCREENS.admins = async (root) => {
  if (ME.role !== 'super') { root.innerHTML = '<div class="empty">마스터만 접근할 수 있습니다.</div>'; return; }
  await listScreen(root, R.admins);
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-totp-reset]'); if (!t) return; e.stopPropagation();
    if (!(await confirmBox('이 관리자의 구글 OTP를 초기화할까요?\n휴대폰을 잃어버렸거나 바꿨을 때만 하세요. 그 관리자는 다음 로그인 뒤 다시 등록해야 합니다.'))) return;
    try { await api('/api/admin/admins/' + t.dataset.totpReset + '/totp', { method: 'DELETE' }); toast('초기화했습니다'); route(); } catch (er) { toast(er.message, 1); }
  }, true);
};


/* 활동 기록 · 접속 현황 (마스터 전용) */
const uaShort = (ua = '') => `${/iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : '기타'} · ${/SamsungBrowser/.test(ua) ? '삼성인터넷' : /KAKAOTALK/.test(ua) ? '카카오톡' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : '브라우저'}`;
const ACT_TYPES = ['로그인', '로그인 실패', '로그아웃', '조회', '등록', '수정', '삭제', '노출', '엑셀 다운로드', '정산서 출력', '파일 올리기', '고객정보', 'SNS', '권한 없음 시도', '접속 끊기'];
const actPill = (a) => pill(a, { '로그인 실패': 'bad', '권한 없음 시도': 'bad', 삭제: 'bad', 고객정보: 'warn', '고객정보 파기': 'bad', '고객정보 내보내기(암호화)': 'warn', 'SNS 비밀번호 열람': 'warn', '엑셀 다운로드': 'info', 로그인: 'ok', '접속 끊기': 'warn' });
SCREENS.activity = async (root) => {
  if (ME.role !== 'super') { root.innerHTML = '<div class="empty">마스터만 볼 수 있습니다.</div>'; return; }
  const admins = await api('/api/admin/admins');
  const d0 = new Date(Date.now() - 6 * 86400e3 + 9 * 3600e3).toISOString().slice(0, 10), d1 = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  root.innerHTML = `<p class="desc">관리자들이 언제 무엇을 했는지 기록합니다. 로그인·로그아웃, 등록·수정·삭제, 고객정보 조회, 엑셀 다운로드, 정산서 출력, 권한 밖 메뉴에 들어가려던 시도까지 남습니다. (최근 5,000건 보관)</p>
    <div class="card" style="margin-bottom:16px"><div class="card-h"><h3>지금 접속 중</h3><span class="sp"></span><button class="btn btn-sm" id="olR">새로고침</button></div><div class="tw"><table class="t"><thead><tr><th>관리자</th><th>권한</th><th>로그인</th><th>마지막 활동</th><th>IP</th><th>기기</th><th></th></tr></thead><tbody id="ol"></tbody></table></div></div>
    <div class="toolbar"><select class="sel" id="fa"><option value="">관리자 전체</option>${admins.map((a) => `<option value="${a.id}">${esc(a.name || a.username)} (${esc(a.username)})</option>`).join('')}</select>
      <select class="sel" id="ft"><option value="">구분 전체</option>${ACT_TYPES.map((t) => `<option>${t}</option>`).join('')}</select>
      <input class="inp" type="date" id="f0" value="${d0}" style="width:150px"> ~ <input class="inp" type="date" id="f1" value="${d1}" style="width:150px">
      <input class="inp search" id="fq" placeholder="검색 (대상, 메뉴, IP)"><span class="sp"></span><button class="btn" id="xl">엑셀 다운로드</button></div>
    <div class="card"><div class="tw"><table class="t"><thead><tr><th>일시</th><th>관리자</th><th>구분</th><th>메뉴</th><th>대상</th><th>IP</th></tr></thead><tbody id="al"></tbody></table></div>
      <div class="toolbar" style="padding:12px 16px;margin:0"><span class="hint cnt" style="margin:0"></span><span class="sp"></span><span class="pg"></span></div></div>
    <div class="card" style="margin-top:16px"><div class="card-h"><h3>접속기록 보관 (법정 1년 이상)</h3><span class="sp"></span><button class="btn btn-sm" id="arV">위조·변조 확인</button></div><div id="ar" style="padding:14px 16px"></div></div>`;
  const drawArchive = async () => {
    try {
      const a = await api('/api/admin/activity/archive');
      const bad = a.months.filter((m) => !m.ok);
      $('#ar').innerHTML = `<p class="hint" style="margin:0 0 10px">모든 활동을 달마다 파일로 <b>${Math.round(a.keepDays / 365 * 10) / 10}년</b> 보관합니다. 화면 목록은 최근 5,000건이지만, 그보다 오래된 날짜를 고르면 보관 파일에서 찾아 보여 줍니다. 줄마다 앞 줄의 지문이 이어져 있어 중간을 고치거나 지우면 아래 확인에서 드러납니다.${a.backup ? ' 별도 백업 폴더에도 동시에 기록 중입니다.' : ' <b>별도 백업 폴더(LOG_BACKUP_DIR)가 아직 설정되지 않았습니다.</b>'}</p>
        ${bad.length ? `<p style="color:var(--danger);margin:0 0 10px"><b>주의:</b> ${bad.map((m) => `${m.month} (${m.firstBad}번째 줄부터)`).join(', ')} 기록이 고쳐졌거나 손상되었습니다.</p>` : ''}
        <div class="tw"><table class="t"><thead><tr><th>달</th><th>건수</th><th>상태</th><th></th></tr></thead><tbody>${a.months.slice().reverse().map((m) => `<tr><td>${m.month}</td><td>${m.lines.toLocaleString()}</td><td>${m.ok ? pill('정상', { 정상: 'ok' }) : pill('변조 의심', { '변조 의심': 'bad' })}</td><td style="text-align:right"><a class="btn btn-xs" href="/api/admin/activity/archive/${m.month}">원본 받기</a></td></tr>`).join('') || '<tr><td colspan="4" class="empty">아직 기록이 없습니다.</td></tr>'}</tbody></table></div>`;
    } catch (e) { $('#ar').innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
  };
  $('#arV').onclick = async () => { await drawArchive(); toast('확인했습니다.'); };
  const drawOnline = async () => {
    const ol = await api('/api/admin/online');
    $('#ol').innerHTML = ol.map((o) => `<tr><td class="strong">${esc(o.name || o.username)} <span class="hint" style="margin:0">${esc(o.username)}</span>${o.me ? ' ' + pill('나', { 나: 'info' }) : ''}</td><td>${pill(o.role === 'super' ? '마스터' : '일반 관리자', { 마스터: 'acc' })}</td><td>${dt(o.loginAt)}</td><td>${dt(o.lastSeen)}</td><td>${esc(o.ip || '')}</td><td>${esc(uaShort(o.ua))}</td><td class="acts">${o.me ? '' : `<button class="btn btn-xs btn-d" data-kick="${o.sid}">접속 끊기</button>`}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">접속 중인 관리자가 없습니다.</td></tr>';
  };
  $('#ol').onclick = async (e) => { const b = e.target.closest('[data-kick]'); if (!b) return; if (!(await confirmBox('이 관리자의 접속을 끊을까요?\n다시 로그인해야 쓸 수 있습니다.'))) return; try { await api('/api/admin/sessions/' + b.dataset.kick, { method: 'DELETE' }); toast('접속을 끊었습니다'); drawOnline(); load(); } catch (er) { toast(er.message, 1); } };
  $('#olR').onclick = () => { drawOnline(); load(); };
  let items = [], page = 1; const per = 50;
  const draw = () => {
    const pages = Math.max(1, Math.ceil(items.length / per)); page = Math.min(page, pages);
    $('#al').innerHTML = items.slice((page - 1) * per, page * per).map((x) => `<tr><td style="white-space:nowrap">${dt(x.at)}</td><td class="strong">${esc(x.name || '-')} <span class="hint" style="margin:0">${esc(x.username)}</span></td><td>${actPill(x.action)}</td><td>${esc(x.menu)}</td><td>${esc(x.target)}</td><td>${esc(x.ip)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">기록이 없습니다.</td></tr>';
    $('.cnt', root).textContent = `총 ${items.length}건`;
    $('.pg', root).innerHTML = pages > 1 ? Array.from({ length: Math.min(pages, 30) }, (_, i) => `<button class="btn btn-xs ${i + 1 === page ? 'btn-p' : ''}" data-pg="${i + 1}">${i + 1}</button>`).join(' ') : '';
  };
  const load = async () => {
    const q = new URLSearchParams({ admin: $('#fa').value, action: $('#ft').value, from: $('#f0').value, to: $('#f1').value, q: $('#fq').value.trim() });
    const r = await api('/api/admin/activity?' + q); items = r.items; page = 1; draw(); if (r.archive) $('.cnt', root).textContent += ` (보관 파일에서 찾음${r.total > items.length ? ` · 앞의 ${items.length.toLocaleString()}건만 표시` : ''})`;
  };
  $('.pg', root).onclick = (e) => { const b = e.target.closest('[data-pg]'); if (b) { page = +b.dataset.pg; draw(); } };
  ['#fa', '#ft', '#f0', '#f1'].forEach((s) => ($(s).onchange = load));
  let qt; $('#fq').oninput = () => { clearTimeout(qt); qt = setTimeout(load, 250); };
  $('#xl').onclick = () => xlSave(`3일의약속_활동기록_${$('#f0').value}_${$('#f1').value}`, (wb) => xlSheet(wb, '활동 기록', [{ key: 'at', label: '일시', kind: 'dt' }, { key: 'name', label: '관리자' }, { key: 'username', label: '아이디' }, { key: 'action', label: '구분' }, { key: 'menu', label: '메뉴' }, { key: 'target', label: '대상', width: 46 }, { key: 'ip', label: 'IP' }], items), items.length);
  await Promise.all([drawOnline(), load(), drawArchive()]);
};

/* 상담 알림 (메일·문자) */
SCREENS.notify = async (root) => {
  const { config: c, log } = await api('/api/admin/notify');
  const TYPES = ['긴급접수', '사전상담', '장지상담', '체크리스트', '기타', '일반상담', '플러스회원', '법인제휴'];
  root.innerHTML = `<p class="desc">홈페이지로 <b>상담신청·문의·체크리스트 신청</b>이 들어오면 법인폰으로 <b>문자</b>를 바로 보냅니다. 고객 안내 문자와 로그인 인증번호도 같은 문자 설정으로 나갑니다. 비밀번호·API 키는 서버에 암호화해 보관하고 화면에는 ●●●● 로만 보입니다.</p>`;
  const fBasic = buildForm([

    { key: 'enabled', label: '알림 사용', type: 'switch', text: '새 상담이 들어오면 알림 보내기' },
    { key: 'types', label: '알림 받을 상담 유형', type: 'readonly', full: true, render: () => '' },
  ], c);
  const fMail = { el: null, get: () => ({}) }; void buildForm([
    { key: 'emailOn', label: '메일 보내기', type: 'switch', text: '사용' },
    { key: 'emails', label: '받는 메일 (여러 명은 쉼표로)', type: 'text', full: true, placeholder: 'yth@chosun.com, 담당자2@chosun.com' },
    { key: 'smtpHost', label: '메일 서버 (SMTP)', type: 'text', placeholder: '예) smtp.worksmobile.com / smtp.gmail.com', hint: '회사 메일 서버 주소는 전산팀에 확인하세요.' },
    { key: 'smtpPort', label: '포트', type: 'number', hint: '보통 465 (SSL) 또는 587' },
    { key: 'smtpSecure', label: 'SSL 사용', type: 'switch', text: '465 포트면 켜기' },
    { key: 'smtpUser', label: '메일 계정 (아이디)', type: 'text', placeholder: 'noreply@chosun.com' },
    { key: 'smtpPass', label: '메일 비밀번호 (앱 비밀번호)', type: 'text', secret: true, hint: 'Gmail·네이버웍스는 "앱 비밀번호"를 따로 만들어 넣습니다.' },
    { key: 'smtpFrom', label: '보내는 사람 표시', type: 'text', placeholder: '3일의약속 <noreply@chosun.com>' },
  ], c);
  const fSms = buildForm([
    { key: 'smsOn', label: '문자 보내기', type: 'switch', text: '사용' },
    { key: 'smsTo', label: '받는 번호 (법인폰, 여러 개는 쉼표로)', type: 'text', full: true, placeholder: '010-0000-0000, 010-1111-1111' },
    { key: 'smsProvider', label: '문자 발송 업체', type: 'select', options: [['maillink', '메일링크 (maillink.co.kr)'], ['solapi', '솔라피 (SOLAPI)'], ['aligo', '알리고 (Aligo)']], hint: '여기서 고른 업체로 관리자 알림, 로그인 인증번호, 고객 안내 문자(가입·장례 접수·종료·회원증서)가 모두 나갑니다.' },
    { key: 'smsSender', label: '발신번호 (업체에 등록한 번호)', type: 'text', placeholder: '1668-0331' },
    { key: 'smsApiKey', label: 'API Key / 앱키(appkey)', type: 'text', secret: true, hint: '저장하면 암호화해서 보관하고 다시 보여주지 않습니다. 채팅·메일로 주고받지 마세요.' },
    { key: 'smsApiSecret', label: 'API Secret / 앱시크릿(appsecret)', type: 'text', secret: true, hint: '업체에서 받은 비밀 키입니다. 채팅·메일로 주고받지 마세요.' },
    { key: 'smsTemplateId', label: '자동 문자 템플릿 ID (메일링크)', type: 'text', placeholder: 'AU-1234567', hint: '메일링크 → 자동메시징에서 "문자" 템플릿을 하나 만들고 그 ID(AU-숫자)를 넣습니다. 본문은 홈페이지가 보내는 내용으로 바뀌어 나갑니다.' },
    { key: 'smsUserId', label: '아이디 (알리고)', type: 'text' },
    { type: 'note', html: '<div class="hint" style="margin:0;line-height:1.7"><b>메일링크 처음 설정 (한 번만)</b><br>① 메일링크 로그인 → <a href="https://www.maillink.co.kr/app/openapi/rest_signup.jsp" target="_blank" rel="noopener">REST API 이용신청</a>에서 앱키·앱시크릿 발급<br>② 같은 화면 <b>접속 허용 IP</b>에 홈페이지 서버 IP <b>104.105.149.220</b> 등록<br>③ <b>문자 발신번호 관리</b>에 위 발신번호가 등록돼 있는지 확인<br>④ <b>자동메시징 → 등록</b>에서 문자 템플릿 하나 만들기 → ID(AU-…)를 위 칸에<br>⑤ 저장 후 <b>테스트 문자 보내기</b></div>' },
  ], c);
  const sel = new Set(c.types || []);
  const tbox = h(`<div class="perm-box" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">${TYPES.map((t) => `<label class="perm-g" style="display:flex;gap:7px;align-items:center"><input type="checkbox" value="${esc(t)}" ${!c.types || !c.types.length || sel.has(t) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>`);
  const tf = $('[data-key=types]', fBasic.el); if (tf) { const ctl = tf.querySelector('.inp'); if (ctl) ctl.replaceWith(tbox); else tf.appendChild(tbox); }
  const mk = (title, desc, f, buttons) => { const cd = h(`<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>${title}</h3><span class="hint" style="margin:0 0 0 10px">${desc}</span></div><div class="card-b"></div><div class="card-h" style="border-top:1px solid var(--line2);border-bottom:0;gap:8px;justify-content:flex-end"></div></div>`); $('.card-b', cd).appendChild(f.el); $$('.card-h', cd)[1].append(...buttons); return cd; };
  const basicVals = () => { const v = fBasic.get(); v.types = $$('input:checked', tbox).map((x) => x.value); if (v.types.length === TYPES.length) v.types = []; return v; };
  const save = (vals) => api('/api/admin/notify', { method: 'PUT', body: { ...vals, emailOn: false } }); // 담당자 메일 알림은 쓰지 않음 (문자만)
  const run = (fn, ok) => async () => { try { await fn(); toast(ok); SCREENS.notifyLog && SCREENS.notifyLog(); } catch (e) { toast(e.message, 1); } };
  root.appendChild(mk('기본', '새 상담이 들어오면 알릴지, 어떤 상담을 알릴지', fBasic, [btn('저장', 'btn-p', run(() => save(basicVals()), '저장했습니다'))]));
  root.appendChild(mk('문자', '법인폰 알림 · 고객 안내 문자 · 로그인 인증번호가 모두 여기로 나갑니다', fSms, [
    btn('테스트 문자 보내기', '', run(async () => { await save(fSms.get()); await api('/api/admin/notify/test', { method: 'POST', body: { kind: 'sms' } }); }, '테스트 문자를 보냈습니다')),
    btn('문자 설정 저장', 'btn-p', run(() => save(fSms.get()), '문자 설정을 저장했습니다')),
  ]));
  // 고른 문자 업체에 필요한 칸만 보이기 (다른 업체로 바꿀 수 있게 업체별 칸은 아래쪽에)
  const PV = { maillink: ['smsApiKey', 'smsApiSecret', 'smsTemplateId', '_ml'], solapi: ['smsApiKey', 'smsApiSecret'], aligo: ['smsApiKey', 'smsUserId'] };
  const pvSel = $('[data-key="smsProvider"] select', fSms.el);
  const notes = $$('.full', fSms.el).filter((x) => /메일링크 처음 설정/.test(x.textContent));
  const syncPv = () => { const on = PV[pvSel.value] || []; ['smsApiKey', 'smsApiSecret', 'smsTemplateId', 'smsUserId'].forEach((k) => { const w = $(`[data-key="${k}"]`, fSms.el); if (w) w.hidden = !on.includes(k); }); notes.forEach((n) => (n.hidden = !on.includes('_ml'))); };
  if (pvSel) { pvSel.addEventListener('change', syncPv); syncPv(); }
  const lc = h('<div class="card" style="margin-top:16px"><div class="card-h"><h3>최근 발송 기록</h3></div><div class="tw"><table class="t"><thead><tr><th>일시</th><th>구분</th><th>대상</th><th>문자</th></tr></thead><tbody></tbody></table></div></div>');
  root.appendChild(lc);
  const res = (v) => (String(v).startsWith('성공') ? pill('성공', { 성공: 'ok' }) : v === '-' ? '<span class="hint" style="margin:0">-</span>' : `<span style="color:var(--bad)">${esc(v)}</span>`);
  const drawLog = (L) => { $('tbody', lc).innerHTML = L.map((x) => `<tr><td style="white-space:nowrap">${dt(x.at)}</td><td>${esc(x.kind)}</td><td>${esc(x.target)}</td><td>${res(x.sms)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">아직 발송 기록이 없습니다.</td></tr>'; };
  SCREENS.notifyLog = async () => drawLog((await api('/api/admin/notify')).log);
  drawLog(log);
};

/* 휴대폰: 목록 표를 카드로 보여주기 위해 각 칸에 머리글 이름을 붙임 */
(function labelTables() {
  let pend = false;
  const run = () => {
    pend = false;
    document.querySelectorAll('table.t:not(.lt)').forEach((t) => {
      const ths = t.tHead ? [...t.tHead.rows[0]?.cells || []] : [];
      if (!ths.length) return;
      t.classList.add('cardify');
      const names = ths.map((th) => th.textContent.trim());
      [...t.tBodies].forEach((tb) => [...tb.rows].forEach((tr) => {
        if (tr.dataset.lb === String(tr.cells.length) + tr.innerHTML.length) return;
        let i = 0;
        [...tr.cells].forEach((td) => { if (td.colSpan > 1) { td.removeAttribute('data-label'); i += td.colSpan; return; } if (names[i]) td.dataset.label = names[i]; else td.removeAttribute('data-label'); i += 1; });
        tr.dataset.lb = String(tr.cells.length) + tr.innerHTML.length;
      }));
    });
  };
  new MutationObserver(() => { if (!pend) { pend = true; requestAnimationFrame(run); } }).observe(document.body, { childList: true, subtree: true });
  run();
})();

/* 글씨체·글자 크기 (홈페이지) */
SCREENS.typography = async (root) => {
  const s = await api('/api/admin/settings');
  let cur = TYPO.clean(s);
  const saved = JSON.stringify(cur);
  const SAMPLE = '가장 먼저 도착하는 약속, 3일의약속 · 가나다 ABC 123';
  const loadFont = (k) => { const f = TYPO.byKey(k); if (f && f.css && !document.querySelector(`link[data-font="${k}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f.css; l.dataset.font = k; document.head.appendChild(l); } };
  const opts = (sel) => ['sans', 'serif'].map((kind) => `<optgroup label="${kind === 'sans' ? '고딕 (돋움) — 깔끔하고 잘 읽힘' : '명조 (바탕) — 격식 있고 차분함'}">${TYPO.FONTS.filter((f) => f.kind === kind).map((f) => `<option value="${f.key}" ${f.key === sel ? 'selected' : ''}>${esc(f.label)}</option>`).join('')}</optgroup>`).join('');
  // 숫자 입력 + (−/＋ 1%씩) + 밀어서 조절
  const range = (key, label, hint) => { const [lo, hi] = TYPO.LIMITS[key]; return `<div class="fld ty-num"><label>${label}</label><div class="ty-range"><button type="button" class="btn btn-sm" data-step="${key}:-1" aria-label="${label} 1% 작게">−</button><span class="ty-box"><input class="inp" type="number" inputmode="numeric" min="${lo}" max="${hi}" step="1" data-k="${key}" value="${cur[key]}" aria-label="${label} (%)"><em>%</em></span><button type="button" class="btn btn-sm" data-step="${key}:1" aria-label="${label} 1% 크게">＋</button><input type="range" min="${lo}" max="${hi}" step="1" data-k="${key}" value="${cur[key]}" aria-label="${label} 밀어서 조절"><button type="button" class="btn btn-xs" data-one="${key}" title="100%로">100</button></div><p class="hint">${hint} (${lo}~${hi}%)</p></div>`; };
  root.innerHTML = `<p class="desc">홈페이지 전체의 글씨체와 글자 크기를 바꿉니다. 오른쪽 미리보기로 확인하고 <b>저장</b>을 누르면 홈페이지에 바로 반영됩니다. 관리자 화면 글씨는 바뀌지 않습니다.</p>
  <div class="ty-grid">
    <div class="card"><div class="card-b ty-form">
      <div class="sec-t">글씨체</div>
      <div class="fld"><label>제목 글씨체 <span class="hint" style="display:inline">(큰 제목·섹션 제목)</span></label><select class="sel" data-k="fontTitle">${opts(cur.fontTitle)}</select><p class="ty-sample" data-s="fontTitle">${SAMPLE}</p></div>
      <div class="fld"><label>본문 글씨체 <span class="hint" style="display:inline">(본문·메뉴·버튼)</span></label><select class="sel" data-k="fontBody">${opts(cur.fontBody)}</select><p class="ty-sample" data-s="fontBody">${SAMPLE}</p></div>
      <div class="sec-t">글자 크기</div>
      ${range('fontScale', '전체 글자 크기 · PC', '컴퓨터·태블릿 화면 (가로 761px 이상)')}
      ${range('fontScaleMobile', '전체 글자 크기 · 모바일', '휴대폰 화면. 어르신 고객이 많으면 105~110%를 권합니다.')}
      ${range('titleScale', '제목 크기 (모든 제목)', '큰 제목만 따로 키우거나 줄입니다. 전체 크기에 한 번 더 곱해집니다.')}
      <div class="sec-t">부분별 세부 크기 <span class="hint" style="display:inline;font-weight:400">(위 크기에 한 번 더 곱해집니다)</span></div>
      ${range('heroScale', '메인 첫 화면 큰 글씨', '메인 맨 위 큰 제목·문구, 각 페이지 상단 제목')}
      ${range('sectionScale', '섹션 제목·설명', '"정찰제 장례 상품" 같은 각 영역 제목과 그 아래 설명')}
      ${range('priceScale', '상품 이름·가격', '상품 카드의 상품 이름과 가격 숫자')}
      ${range('menuScale', '상단 메뉴', '맨 위 메뉴와 펼쳐지는 하위 메뉴')}
      ${range('buttonScale', '버튼 글씨', '상담하기·자세히 보기 같은 버튼')}
      <p class="hint" style="margin-top:4px">※ 입력칸 글씨는 휴대폰에서 화면이 확대되지 않도록 16px 아래로 내려가지 않습니다.</p>
    </div>
    <div class="card-h ty-acts" style="border-top:1px solid var(--line2);border-bottom:0;gap:8px;justify-content:flex-end"><button class="btn" id="tyReset">기본값으로</button><button class="btn btn-p" id="tySave">저장</button></div></div>
    <div class="card ty-prev"><div class="card-h"><h3>미리보기</h3><span class="sp"></span>
      <select class="sel" id="tyPage" style="width:auto"><option value="index.html">메인</option><option value="page.html?p=corporate">기업 장례복지</option><option value="board.html?b=review">이용후기</option></select>
      <div class="seg" id="tyDev"><button class="on" data-d="pc">PC</button><button data-d="mo">모바일</button></div></div>
      <div class="ty-frame"><iframe title="홈페이지 미리보기" id="tyIf"></iframe></div>
      <p class="hint" style="padding:0 16px 14px">저장 전 값으로 보여 줍니다. 미리보기 안을 눌러 이동할 수 있습니다.</p></div>
  </div>`;
  const ifr = $('#tyIf', root), frame = $('.ty-frame', root);
  let dev = innerWidth <= 640 ? 'mo' : 'pc';
  $$('#tyDev button', root).forEach((b) => b.classList.toggle('on', b.dataset.d === dev));
  // 실제 화면 폭(PC 1280 / 모바일 390)으로 그린 뒤, 칸에 맞게 줄여서 보여 줌
  const fit = () => {
    const W = frame.clientWidth || 1, vw = dev === 'pc' ? 1280 : 390, k = Math.min(1, W / vw), FH = dev === 'pc' ? 620 : 720;
    frame.style.height = FH + 'px';
    Object.assign(ifr.style, { width: vw + 'px', height: Math.round(FH / k) + 'px', transform: `scale(${k})`, left: Math.max(0, (W - vw * k) / 2) + 'px' });
  };
  const push = () => { try { const w = ifr.contentWindow; if (w && w.TYPO) { w.__typoPreview = true; w.TYPO.apply(w.document, cur); } } catch (e) { /* 다른 주소면 무시 */ } };
  const show = () => {
    $$('input[type=number][data-k]', root).forEach((x) => { if (document.activeElement !== x) x.value = cur[x.dataset.k]; });
    ['fontTitle', 'fontBody'].forEach((k) => { loadFont(cur[k]); const f = TYPO.byKey(cur[k]); const p = $(`[data-s="${k}"]`, root); p.style.fontFamily = TYPO.stack(f); });
    $$('input[type=range]', root).forEach((r) => { r.value = cur[r.dataset.k]; });
    $$('select[data-k]', root).forEach((x) => { x.value = cur[x.dataset.k]; });
    $('#tySave', root).textContent = JSON.stringify(cur) === saved ? '저장됨' : '저장';
    push();
  };
  const load = () => { const sep = $('#tyPage', root).value.includes('?') ? '&' : '?'; ifr.src = '../' + $('#tyPage', root).value + sep + 'typo-preview=1'; fit(); };
  ifr.addEventListener('load', () => { push(); setTimeout(push, 400); setTimeout(push, 1200); });
  root.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k || e.target.value === '') return; cur = TYPO.clean({ ...cur, [k]: e.target.value }); show(); });
  root.addEventListener('change', (e) => { if (e.target.type === 'number' && e.target.dataset.k) e.target.value = cur[e.target.dataset.k]; }); // 범위 밖 숫자는 끝값으로
  root.addEventListener('click', (e) => {
    const st = e.target.closest('[data-step]'); if (st) { const [k, d] = st.dataset.step.split(':'); cur = TYPO.clean({ ...cur, [k]: cur[k] + Number(d) }); show(); return; }
    const one = e.target.closest('[data-one]'); if (one) { cur = TYPO.clean({ ...cur, [one.dataset.one]: 100 }); show(); return; }
    const d = e.target.closest('#tyDev button'); if (d) { dev = d.dataset.d; $$('#tyDev button', root).forEach((b) => b.classList.toggle('on', b === d)); fit(); }
  });
  $('#tyPage', root).addEventListener('change', load);
  $('#tyReset', root).onclick = () => { cur = { ...TYPO.DEFAULTS }; show(); };
  $('#tySave', root).onclick = async () => { try { const r = await api('/api/admin/typography', { method: 'PUT', body: cur }); cur = TYPO.clean(r); toast('저장했습니다. 홈페이지에 반영됩니다.'); SCREENS.typography(root); } catch (e) { toast(e.message, 1); } };
  addEventListener('resize', fit);
  show(); load();
};


/* ===== 개인정보 금고: USB 열쇠 파일 + 본인 휴대폰 인증 → 이 접속만 열림 ===== */
let VAULT = {};
const PII_KEYS = ['name', 'phone', 'birth', 'gender', 'email', 'zip', 'address', 'addressDetail'];

/* ===== 헬스플러스 회원증서: 팝업 · 이미지 저장 · 링크 · 카톡 공유 · 문자 보내기 ===== */
async function openCert(r) {
  let m = r;
  if (r.encrypted && !r._pii) {
    if (!vaultOpen()) return toast('회원 이름이 암호화되어 있습니다. 위쪽 "개인정보" 열쇠로 연 뒤 다시 눌러 주세요.', 1);
    try { m = { ...r, ...(await api(`/api/admin/members/${r.id}/pii`)) }; } catch (e) { return toast(e.message, 1); }
  }
  const d0 = String(m.joinDate || m.paidAt || m.createdAt || '').slice(0, 10).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
  const v = { name: m.name || '', grade: m.grade || '헬스플러스', no: m.no || '', date: d0 };
  const dg = dialog('회원증서', `<div class="cert-pop"><canvas class="cert-cv" style="width:100%;height:auto;border:1px solid var(--line2);border-radius:6px;background:#fff"></canvas>
    <div class="fg" style="margin-top:12px;grid-template-columns:repeat(4,1fr)">
      <div class="f"><label>회원명</label><input class="inp" data-c="name" value="${esc(v.name)}"></div>
      <div class="f"><label>회원구분</label><input class="inp" data-c="grade" value="${esc(v.grade)}"></div>
      <div class="f"><label>회원번호</label><input class="inp" data-c="no" value="${esc(v.no)}"></div>
      <div class="f"><label>가입일자</label><input class="inp" data-c="date" value="${esc(v.date)}" placeholder="2026-11-09"></div>
      <div class="f" style="grid-column:1/-1"><label>문자 받을 휴대폰</label><input class="inp" data-c="phone" value="${esc(m.phone || '')}" placeholder="010-0000-0000" inputmode="tel"></div>
    </div><p class="hint" style="margin:6px 0 0">칸을 고치면 증서에 바로 반영됩니다. 고친 내용은 회원 정보에는 저장되지 않습니다. 문자·카톡으로는 회원 본인만 열어 볼 수 있는 <b>증서 보기 링크</b>가 나갑니다.</p></div>`, []);
  const dlg = dg.ov.querySelector('.dialog'); if (dlg) dlg.style.width = 'min(920px, 96vw)';
  const cv = $('.cert-cv', dg.body);
  const val = () => Object.fromEntries($$('[data-c]', dg.body).map((x) => [x.dataset.c, x.value.trim()]));
  const siteS = (await api('/api/site').catch(() => ({ settings: {} }))).settings || {};
  const tpl = asset(siteS.certTemplate || '/img/cert/cert_template.jpg');
  const paint = async () => { try { await CERT.draw(cv, val(), tpl); } catch (e) { toast(e.message, 1); } };
  let t; $$('[data-c]', dg.body).forEach((x) => (x.oninput = () => { clearTimeout(t); t = setTimeout(paint, 250); }));
  await paint();
  let link = '';
  const getLink = async () => { if (link) return link; link = (await api(`/api/admin/members/${r.id}/cert-link`, { method: 'POST', body: val() })).url; return link; };
  $$('[data-c]', dg.body).forEach((x) => x.addEventListener('input', () => (link = '')));
  const df = $('.df', dg.ov);
  df.append(
    btn('이미지 저장', '', () => CERT.download(cv, `회원증서_${val().no || ''}`)),
    btn('링크 복사', '', async () => { try { const u = await getLink(); await navigator.clipboard.writeText(u); toast('증서 보기 링크를 복사했습니다'); } catch (e) { toast(e.message, 1); } }),
    btn('카톡으로 공유', '', async () => {
      try {
        const u = await getLink();
        const key = siteS.kakaoJsKey;
        if (key) {
          if (!window.Kakao) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js'; sc.crossOrigin = 'anonymous'; sc.onload = ok; sc.onerror = () => no(new Error('카카오 공유를 불러오지 못했습니다.')); document.head.appendChild(sc); });
          if (!Kakao.isInitialized()) Kakao.init(key);
          Kakao.Share.sendDefault({ objectType: 'feed', content: { title: `${val().name}님 헬스플러스 회원증서`, description: `회원번호 ${val().no} · 3일의약속`, imageUrl: new URL(tpl, location.href).href, link: { mobileWebUrl: u, webUrl: u } }, buttons: [{ title: '회원증서 보기', link: { mobileWebUrl: u, webUrl: u } }] });
        } else if (navigator.share) await navigator.share({ title: '헬스플러스 회원증서', text: `${val().name}님 회원증서입니다.`, url: u });
        else { await navigator.clipboard.writeText(u); toast('카카오 JavaScript 키가 없어 링크를 복사했습니다. 카톡 대화창에 붙여넣어 주세요.'); }
      } catch (e) { if (e && e.name !== 'AbortError') toast(e.message, 1); }
    }),
    btn('문자 보내기', 'btn-p', async () => {
      const x = val(); if (!(await confirmBox(`${x.phone} 번호로 회원증서 링크를 문자로 보낼까요?`))) return;
      try { const j = await api(`/api/admin/members/${r.id}/cert-send`, { method: 'POST', body: x }); link = j.url; toast('회원증서 문자를 보냈습니다'); } catch (e) { toast(e.message, 1); }
    }),
  );
}

/* ===== 직접 문자·카톡 보내기 (의전팀장 연락처 옆 버튼 등) ===== */
const MSG_TO = { inquiry: '상담신청', member: '헬스플러스 회원', customer: '고객 DB', partner: '제휴 법인 담당자', funeral: '장례 상주', staff: '의전팀장' };
async function msgDialog({ phone = '', name = '', vars = {}, label = '', to = 'customer' } = {}) {
  let d = { custom: [], common: {} }; try { d = await api('/api/admin/custmsg'); } catch (e) { /* 문구 없이 직접 쓰기 */ }
  const V = { 이름: name, ...d.common, ...vars };
  const fill = (t) => String(t || '').replace(/\{([^}]+)\}/g, (m, k) => (V[k] != null ? V[k] : m));
  const dg = dialog(`${name ? maskN(name) + '님에게 ' : ''}문자·카톡 보내기`, `<div class="fg" style="grid-template-columns:1fr">
    <div class="f"><label>받는 휴대폰</label><input class="inp" data-m="phone" value="${esc(phone)}" inputmode="tel" placeholder="010-0000-0000">${/\*/.test(phone) ? '<p class="hint" style="margin:4px 0 0;color:var(--bad)">번호가 가려져 있습니다. 위쪽 "개인정보" 열쇠로 열거나 번호를 직접 넣어 주세요.</p>' : ''}</div>
    <div class="f"><label>저장한 문구</label><select class="sel" data-m="tpl"></select></div>
    <div class="f"><label>보낼 내용</label><textarea class="inp" data-m="text" style="min-height:150px;height:auto;line-height:1.6;padding:10px 12px;font-family:inherit"></textarea><p class="hint" style="margin:4px 0 0" data-m="len"></p></div>
    <p class="hint" style="margin:0">오른쪽 위 <b>⚙</b>에서 기본 메시지를 추가·수정합니다. <b>카톡 보내기</b>는 카카오톡이 열리면 받을 사람을 직접 골라 보냅니다.</p></div>`, []);
  const q = (k) => $(`[data-m="${k}"]`, dg.body);
  const mine = () => (d.custom || []).filter((c) => (c.to || 'customer') === to);
  const fillSel = (pick) => { q('tpl').innerHTML = `<option value="">직접 쓰기</option>${mine().map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('')}`; if (pick) q('tpl').value = pick; };
  fillSel();
  const gear = h(`<button type="button" class="btn btn-sm msg-gear" title="기본 메시지 설정" aria-label="기본 메시지 설정"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>`);
  $('.dh [data-x]', dg.ov).before(gear);
  gear.onclick = () => msgTplSettings(d, to, (pick) => { fillSel(pick); if (pick) q('tpl').onchange(); });
  const len = () => { const b = [...q('text').value].reduce((n, ch) => n + (ch.charCodeAt(0) < 128 ? 1 : 2), 0); q('len').textContent = `${q('text').value.length}자 · ${b > 90 ? '장문(LMS)' : '단문(SMS)'}`; };
  q('tpl').onchange = () => { const c = (d.custom || []).find((x) => x.id === q('tpl').value); if (c) q('text').value = fill(c.text); len(); };
  q('text').oninput = len; len();
  const df = $('.df', dg.ov);
  df.append(
    btn('카톡 보내기', '', async () => {
      const text = q('text').value.trim(); if (!text) return toast('보낼 내용을 써 주세요', 1);
      try {
        const st = (await api('/api/site').catch(() => ({ settings: {} }))).settings || {};
        if (st.kakaoJsKey) {
          if (!window.Kakao) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js'; sc.crossOrigin = 'anonymous'; sc.onload = ok; sc.onerror = () => no(new Error('카카오를 불러오지 못했습니다.')); document.head.appendChild(sc); });
          if (!Kakao.isInitialized()) Kakao.init(st.kakaoJsKey);
          const home = location.origin + '/';
          Kakao.Share.sendDefault({ objectType: 'text', text: text.slice(0, 200), link: { mobileWebUrl: home, webUrl: home } });
        } else if (navigator.share) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); toast('내용을 복사했습니다. 카카오톡 대화창에 붙여넣어 주세요. (설정에 카카오 JavaScript 키를 넣으면 바로 열립니다)'); }
      } catch (e) { if (e && e.name !== 'AbortError') toast(e.message, 1); }
    }),
    btn('문자 보내기', 'btn-p', async () => {
      const p2 = q('phone').value.trim(), text = q('text').value.trim();
      if (!text) return toast('보낼 내용을 써 주세요', 1);
      if (!(await confirmBox(`${p2} 번호로 문자를 보낼까요?\n\n${text.slice(0, 120)}${text.length > 120 ? '…' : ''}`))) return;
      try { await api('/api/admin/custmsg/send', { method: 'POST', body: { phone: p2, text, label } }); toast('문자를 보냈습니다'); dg.close(); } catch (e) { toast(e.message, 1); }
    }),
  );
}
/** 메시지 팝업 ⚙ — 이 화면(고객용/의전팀장용)에서 쓰는 기본 메시지 추가·수정 */
function msgTplSettings(d, to, done) {
  const WHO = MSG_TO[to] || '고객 DB';
  const VARS = { partner: '{이름} {법인} {상담번호}', staff: '{이름} {의전팀} {팀장} {장례접수번호} {상담번호}', member: '{이름} {회원번호} {상담번호} {장례접수번호}', customer: '{이름} {고객번호} {상담번호} {장례접수번호}', funeral: '{이름} {상주} {고인} {상담번호} {장례접수번호}', inquiry: '{이름} {상담번호} {장례접수번호}' }[to] || '{이름} {상담번호}';
  const dg = dialog(`기본 메시지 설정 · ${WHO}`, `<p class="hint" style="margin:0 0 12px">여기서 저장한 메시지는 <b>${WHO}</b> 화면의 문자 팝업에서만 고를 수 있습니다. 다른 화면과 섞이지 않습니다. 넣을 수 있는 값: <code>${VARS}</code></p><div data-list style="display:grid;gap:12px"></div><button type="button" class="btn btn-sm" data-add style="margin-top:12px">+ 메시지 추가</button>`, []);
  dg.ov.querySelector('.dialog').style.maxWidth = '640px';
  const list = $('[data-list]', dg.body);
  const row = (c) => {
    const r = h(`<div data-row style="border:1px solid var(--line2);border-radius:10px;padding:12px;display:grid;gap:8px"><div style="display:flex;gap:8px"><input class="inp" data-t placeholder="메시지 이름 (예: 출동 요청)" style="flex:1"><button type="button" class="btn btn-sm" data-del style="color:var(--bad)">삭제</button></div><textarea class="inp" data-x style="min-height:110px;height:auto;line-height:1.6;padding:10px 12px;font-family:inherit" placeholder="보낼 내용"></textarea></div>`);
    r.dataset.id = c.id || ''; $('[data-t]', r).value = c.title || ''; $('[data-x]', r).value = c.text || '';
    $('[data-del]', r).onclick = () => r.remove();
    list.appendChild(r); return r;
  };
  const mine = (d.custom || []).filter((c) => (c.to || 'customer') === to);
  mine.forEach(row); if (!mine.length) row({});
  $('[data-add]', dg.body).onclick = () => $('[data-t]', row({})).focus();
  $('.df', dg.ov).append(btn('취소', '', dg.close), btn('저장', 'btn-p', async () => {
    const rows = $$('[data-row]', list).map((r) => ({ id: r.dataset.id, to, title: $('[data-t]', r).value.trim(), text: $('[data-x]', r).value.trim() })).filter((x) => x.title || x.text);
    if (rows.some((x) => !x.title || !x.text)) return toast('메시지 이름과 내용을 모두 써 주세요', 1);
    const others = (d.custom || []).filter((c) => (c.to || 'customer') !== to);
    try {
      const r = await api('/api/admin/custmsg', { method: 'PUT', body: { custom: [...others, ...rows] } });
      const before = new Set((d.custom || []).map((c) => c.id));
      d.custom = (r && r.custom) || (await api('/api/admin/custmsg')).custom || [];
      const added = d.custom.filter((c) => (c.to || 'customer') === to && !before.has(c.id)).pop();
      toast('기본 메시지를 저장했습니다'); dg.close(); done(added && added.id);
    } catch (e) { toast(e.message, 1); }
  }));
}
/** 연락처 옆 [문자][카톡] 작은 버튼 (표 안에서 눌러도 줄이 열리지 않음) */
const msgBtns = (phone, name, extra = {}) => (String(phone || '').replace(/\D/g, '').length >= 7 ? ` <button type="button" class="btn btn-xs msg-ic" data-msg='${esc(JSON.stringify({ phone, name, ...extra }))}' title="문자·카톡 보내기" aria-label="문자·카톡 보내기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.8A8 8 0 1 1 21 12z"/></svg></button>` : '');
document.addEventListener('click', (e) => { const b = e.target.closest('[data-msg]'); if (!b) return; e.preventDefault(); e.stopPropagation(); try { msgDialog(JSON.parse(b.dataset.msg)); } catch (err) { toast(err.message, 1); } }, true);

/* ===== 고객 안내 문자 (가입 · 장례 접수 · 종료 · 회원증서) ===== */
SCREENS.custmsg = async (root) => {
  const d = await api('/api/admin/custmsg');
  const VARS = { inqStaff: '{고객} {고객연락처} {지역} {유형} {문의내용} {접수번호} {의전팀} {팀장}', inqCustomer: '{고객} {의전팀} {팀장} {팀장연락처} {장례접수번호} {상담번호}', inqChange: '{고객} {의전팀} {팀장} {팀장연락처} {장례접수번호} {상담번호}', inqStaffOff: '{이전팀장} {고객} {접수번호} {상담번호}', join: '{이름} {회원번호} {증서링크} {상담번호}', cert: '{이름} {회원번호} {증서링크} {상담번호}', funeralOpen: '{상주} {고인} {장례식장} {의전팀} {팀장} {팀장연락처} {장례접수번호} {상담번호}', funeralStaff: '{고인} {장례식장} {상주} {상주연락처} {장례기간} {접수번호}', funeralClose: '{상주} {고인} {설문링크} {상담번호}' };
  root.innerHTML = `<div class="card" style="margin-bottom:12px"><div class="card-b" style="font-size:14px;line-height:1.8"><b>자동 문자 흐름</b><br>① <b>상담신청</b>에서 담당 의전팀장을 배정 → 그 <b>팀장</b>과 <b>고객</b>에게 문자 · 팀장을 <b>바꾸면</b> 새 팀장·고객(변경 안내)·이전 팀장(배정 해제)에게 문자<br>② <b>장례 진행</b>으로 넘어가면 → <b>의전팀장에게만</b> (고객에게는 보내지 않음)<br>③ 장례 <b>결제 완납 + 진행 완료</b>가 되면 → 상주에게 <b>만족도 조사</b> 문자 (한 번만)</div></div>\n  <p class="hint" style="margin:0 0 12px">상황이 생기면 고객·의전팀장에게 자동으로 문자가 나갑니다. 문자 업체·발신번호는 <a href="#/notify">상담 알림</a> 화면에서 정합니다 (지금: <b>${esc({ maillink: '메일링크', solapi: '솔라피', aligo: '알리고' }[d.provider] || '미설정')}</b>). 엑셀로 올린 기존 회원에게는 자동으로 나가지 않습니다.</p>`;
  const card = h('<div class="card"><div class="card-b" style="display:grid;gap:18px"></div><div class="card-h" style="border-top:1px solid var(--line2);border-bottom:0;justify-content:flex-end;gap:8px"></div></div>');
  Object.keys(d.labels).forEach((k) => {
    $('.card-b', card).appendChild(h(`<div data-k="${k}" style="display:grid;gap:6px">
      <label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" data-on ${d.on[k] ? 'checked' : ''}> ${esc(d.labels[k])}${k === 'cert' ? ' <span class="hint" style="margin:0;font-weight:400">(회원증서 팝업의 "문자 보내기"를 눌렀을 때)</span>' : ''}</label>
      <textarea class="inp" data-tpl rows="5" style="font-family:inherit;min-height:120px;height:auto;line-height:1.6;padding:10px 12px">${esc(d.tpl[k])}</textarea>
      <div class="hint" style="margin:0">넣을 수 있는 칸: ${esc(VARS[k])} · <a href="#" data-reset>처음 문구로</a></div>${k === 'funeralClose' ? `<div class="fld" style="margin:4px 0 0"><label>만족도 조사 링크 <span class="hint" style="margin:0">({설문링크} 자리에 들어감 · 네이버폼·구글폼 주소)</span></label><input class="inp" data-survey placeholder="https://naver.me/... 또는 https://forms.gle/..." value="${esc(d.surveyUrl || '')}"></div>` : ''}</div>`));
  });
  const cus = h(`<div style="display:grid;gap:10px;border-top:1px solid var(--line2);padding-top:16px"><b>저장해 두는 문구 <span class="hint" style="margin:0;font-weight:400">(연락처 옆 말풍선 버튼에서 골라 씁니다 · 고른 화면에서만 보이고 다른 화면과 섞이지 않습니다. 각 화면 문자 팝업의 ⚙에서도 관리할 수 있습니다)</span></b><div data-cus style="display:grid;gap:10px"></div><div><button type="button" class="btn btn-sm" data-add>+ 문구 추가</button></div><div class="hint" style="margin:0">넣을 수 있는 칸: {이름} {의전팀} {팀장} {상담번호} {장례접수번호}</div></div>`);
  const addRow = (c = { id: '', to: 'customer', title: '', text: '' }) => { const r = h(`<div data-row style="display:grid;grid-template-columns:150px 180px 1fr auto;gap:8px;align-items:start"><select class="sel" data-to title="이 문구를 쓸 곳">${Object.entries(MSG_TO).map(([k, v]) => `<option value="${k}" ${(c.to || 'customer') === k ? 'selected' : ''}>${v}</option>`).join('')}</select><input class="inp" data-t placeholder="문구 이름" value="${esc(c.title)}"><textarea class="inp" data-x style="min-height:80px;height:auto;line-height:1.6;padding:8px 10px;font-family:inherit">${esc(c.text)}</textarea><button type="button" class="btn btn-sm btn-d" data-del>삭제</button></div>`); r.dataset.id = c.id; $('[data-del]', r).onclick = () => r.remove(); $('[data-cus]', cus).appendChild(r); };
  (d.custom || []).forEach(addRow); $('[data-add]', cus).onclick = () => addRow();
  $('.card-b', card).appendChild(cus);
  $$('[data-reset]', card).forEach((a) => (a.onclick = (e) => { e.preventDefault(); const k = a.closest('[data-k]').dataset.k; $('[data-tpl]', a.closest('[data-k]')).value = d.defaults[k]; }));
  const body = () => { const on = {}, tpl = {}; const sv = $('[data-survey]', card); $$('[data-k]', card).forEach((x) => { on[x.dataset.k] = $('[data-on]', x).checked; tpl[x.dataset.k] = $('[data-tpl]', x).value; }); const custom = $$('[data-row]', card).map((r) => ({ id: r.dataset.id, to: $('[data-to]', r).value, title: $('[data-t]', r).value, text: $('[data-x]', r).value })); return { on, tpl, custom, ...(sv ? { surveyUrl: sv.value.trim() } : {}) }; };
  $('.card-h', card).append(
    btn('내 휴대폰으로 시험 보내기', '', async () => {
      const phone = prompt('시험 문자를 받을 휴대폰 번호'); if (!phone) return;
      const kind = prompt('어떤 문자로 시험할까요? (가입 / 증서 / 상담팀장 / 상담고객 / 변경고객 / 이전팀장 / 장례팀장 / 만족도)', '가입') || '가입';
      const k = { 가입: 'join', 증서: 'cert', 상담팀장: 'inqStaff', 상담고객: 'inqCustomer', 변경고객: 'inqChange', 이전팀장: 'inqStaffOff', 장례팀장: 'funeralStaff', 팀장: 'funeralStaff', 만족도: 'funeralClose', 종료: 'funeralClose' }[kind.trim()] || 'join';
      try { await api('/api/admin/custmsg', { method: 'PUT', body: body() }); await api('/api/admin/custmsg/test', { method: 'POST', body: { kind: k, phone } }); toast('시험 문자를 보냈습니다'); } catch (e) { toast(e.message, 1); }
    }),
    btn('저장', 'btn-p', async () => { try { await api('/api/admin/custmsg', { method: 'PUT', body: body() }); toast('저장했습니다'); } catch (e) { toast(e.message, 1); } }),
  );
  root.appendChild(card);
};
const VAULT_PERMS = ['members', 'customers', 'inquiries', 'funerals', 'settlement', 'retention', 'staff'];
const vaultUser = () => ACCESS.isMaster(ME) || VAULT_PERMS.some((k) => ACCESS.can(ME, k));
const vaultOpen = () => !!(VAULT.unlocked && VAULT.until > Date.now());
const secretInput = (ph) => `<input class="inp" type="text" autocomplete="off" spellcheck="false" data-lpignore="true" data-1p-ignore data-form-type="other" name="x-${Date.now().toString(36)}" style="-webkit-text-security:disc;text-security:disc;font-family:monospace" placeholder="${esc(ph)}">`;
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const hh = Math.floor(s / 3600); return hh ? `${hh}시간 ${Math.floor((s % 3600) / 60)}분` : `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, '0')}초`; };
let USB = null, usbTimer = null, vaultTick = null;
const TOUCH_DEV = /Android|iPad|iPhone|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function vaultRefresh() { try { VAULT = await api('/api/admin/vault/status'); } catch { VAULT = {}; } paintVaultChip(); return VAULT; }
/** 위쪽 막대의 잠금 표시 (모든 화면) */
function paintVaultChip() {
  const bar = $('.topbar'); if (!bar || !vaultUser()) return;
  let chip = $('.vault-chip', bar);
  if (!chip) { chip = h('<button type="button" class="vault-chip"></button>'); $('.who', bar).before(chip); chip.onclick = () => (vaultOpen() ? vaultMenu() : VAULT.setup ? openVaultDialog() : ACCESS.isMaster(ME) ? (location.hash = '#/vault') : toast('마스터가 회원정보 금고를 먼저 설정해야 합니다', 1)); }
  clearInterval(vaultTick);
  if (!VAULT.setup) { chip.className = 'vault-chip off'; chip.innerHTML = ICO_UNLOCK + ' 개인정보 암호화 꺼짐'; return; }
  if (!vaultOpen()) { chip.className = 'vault-chip locked'; chip.innerHTML = VAULT.vaultMode === 'login' ? ICO_LOCK + ' 개인정보 잠김 · <b>휴대폰 인증으로 열기</b>' : ICO_LOCK + ' 개인정보 잠김 · <b>열쇠로 열기</b>'; return; }
  chip.className = 'vault-chip open';
  const tick = () => { const ms = (VAULT.mode === 'usb' ? VAULT.hard : VAULT.until) - Date.now(); if (ms <= 0) return vaultLocked('시간이 지나'); chip.innerHTML = `${ICO_UNLOCK} 개인정보 열림 · ${VAULT.mode === 'usb' ? 'USB 꽂힘' : VAULT.mode === 'login' ? '2단계 인증 로그인' : mmss(ms) + ' 남음'}`; };
  tick(); vaultTick = setInterval(tick, 1000);
}
function vaultMenu() {
  dialog('개인정보 열림', `<p>${VAULT.mode === 'login' ? '<b>2단계 인증(구글 OTP·휴대폰)으로 로그인</b>해서 열려 있습니다. 로그아웃하면 잠깁니다.' : VAULT.mode === 'usb' ? '<b>USB 열쇠</b>가 꽂혀 있는 동안 열려 있습니다. USB를 빼면 바로 잠깁니다.' : '열쇠로 열려 있습니다.'} 최대 ${mmss(VAULT.hard - Date.now())} 뒤에는 다시 인증해야 합니다.</p><p class="hint">자리를 비울 때는 잠가 주세요. 열람·수정·엑셀 내려받기는 활동 기록에 남습니다.</p>`,
    [['지금 잠그기', 'btn-p', async (cl) => { cl(); await vaultEnd('직접 잠금'); }]]);
}
async function vaultEnd(reason) { stopUsbWatch(); try { await api('/api/admin/vault/end', { method: 'POST', body: { reason } }); } catch {} VAULT.unlocked = false; paintVaultChip(); route(); }
function vaultLocked(why) { stopUsbWatch(); VAULT.unlocked = false; paintVaultChip(); toast(`개인정보를 잠갔습니다 (${why})`, 1); route(); }
function stopUsbWatch() { clearInterval(usbTimer); usbTimer = null; USB = null; }
/** USB 열쇠 확인: 15초마다 파일을 다시 읽음 → 있으면 서버에 신호, 없으면(USB 뺌) 바로 잠금 */
function startUsbWatch(handle, kid) {
  stopUsbWatch(); USB = { handle, kid };
  usbTimer = setInterval(async () => {
    try {
      const f = await handle.getFile(); const j = JSON.parse(await f.text());
      if (j.kid !== kid) throw new Error('다른 파일');
      const r = await api('/api/admin/vault/beat', { method: 'POST', headers: { 'X-Bg': '1' } });
      if (!r.ok) return vaultLocked('시간이 지나');
      VAULT.until = r.until;
    } catch { try { await api('/api/admin/vault/end', { method: 'POST', body: { reason: 'USB 빠짐' } }); } catch {} vaultLocked('USB가 빠져'); }
  }, 15000);
}
const readKeyFile = (text) => { let j; try { j = JSON.parse(text); } catch { throw new Error('열쇠 파일이 아닙니다. 마스터에게 받은 .3pkey 파일을 골라 주세요.'); } if (j.type !== '3promise-key' || !j.kid || !j.secret) throw new Error('열쇠 파일이 아닙니다.'); return j; };
/** 열기 창: ① USB 열쇠 파일 고르기 → ② 휴대폰 인증번호 */
async function openVaultDialog(after) {
  if (!VAULT.setup) await vaultRefresh();
  if (VAULT.vaultMode === 'login') return openByPhone(after);
  const canPick = 'showOpenFilePicker' in window && !TOUCH_DEV; // 태블릿·휴대폰은 파일 고르기 창으로
  const d = dialog('개인정보 열기', `<div class="vk-step1">
      <p style="margin-top:0"><b>① 내 USB의 열쇠 파일</b>을 고르면 <b>② 내 휴대폰</b>(${esc(VAULT.myPhone || '등록 안 됨')})으로 인증번호가 갑니다.</p>
      <button type="button" class="btn btn-p" data-pick style="width:100%;min-height:52px;font-size:15px">🔑 USB에서 열쇠 파일 고르기 (.3pkey)</button>
      <p class="hint" style="margin:8px 0 0">${canPick ? '크롬·엣지: USB를 꽂아 둔 동안만 열려 있고, 빼면 바로 잠깁니다.' : (TOUCH_DEV ? '태블릿: USB(C타입)를 꽂고 → 파일 앱에서 USB → 열쇠 파일(.3pkey)을 고르세요. 태블릿은 USB를 뺐는지 알 수 없어 4시간마다 다시 열어야 합니다.' : '이 브라우저는 USB 확인을 못 해 4시간마다 다시 열어야 합니다. 크롬·엣지를 쓰시면 USB를 꽂아 둔 동안 계속 열립니다.')}</p>
      ${ACCESS.isMaster(ME) ? `<details style="margin-top:14px"><summary class="hint" style="cursor:pointer">마스터: 시크릿키·비상 복구키로 열기</summary><div style="display:flex;gap:6px;margin-top:8px">${secretInput('HP-… 또는 RC-…')}<button type="button" class="btn" data-text>확인</button></div></details>` : ''}
    </div>
    <div class="vk-step2" hidden><p style="margin-top:0"><b>② 인증번호</b> — <span data-to></span>(으)로 보냈습니다. 5분 안에 넣어 주세요.</p>
      <div style="display:flex;gap:6px"><input class="inp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="인증번호 6자리" data-code style="flex:1;font-size:18px;letter-spacing:.2em"><button type="button" class="btn btn-p" data-ok>열기</button></div></div>`, []);
  const body = d.body; let picked = null;
  const step2 = (r) => { $('.vk-step1', body).hidden = true; $('.vk-step2', body).hidden = false; $('[data-to]', body).textContent = r.to; toast(r.testCode ? `${r.demo ? '데모' : '테스트'} 인증번호: ${r.testCode}` : `${r.to} 로 인증번호를 보냈습니다`); setTimeout(() => $('[data-code]', body).focus(), 50); };
  const send = async (payload) => { try { step2(await api('/api/admin/vault/key', { method: 'POST', body: payload })); } catch (e) { toast(e.message, 1); } };
  $('[data-pick]', body).onclick = async () => {
    try {
      if (canPick) {
        const [hd] = await window.showOpenFilePicker({ types: [{ description: '3일의약속 열쇠 파일', accept: { 'application/json': ['.3pkey'] } }], multiple: false });
        const j = readKeyFile(await (await hd.getFile()).text()); picked = { hd, j };
        await send({ file: j, presence: true });
      } else {
        const inp = document.createElement('input'); inp.type = 'file'; if (!TOUCH_DEV) inp.accept = '.3pkey,application/json'; // 태블릿(아이패드·갤럭시탭)은 .3pkey 를 모르는 파일로 보고 흐리게 막아서 거름 없이 열기
        inp.onchange = async () => { try { const j = readKeyFile(await inp.files[0].text()); picked = { j }; await send({ file: j, presence: false }); } catch (e) { toast(e.message, 1); } };
        inp.click();
      }
    } catch (e) { if (e.name !== 'AbortError') toast(e.message, 1); }
  };
  const tb = $('[data-text]', body); if (tb) tb.onclick = () => send({ key: $('input', tb.parentElement).value });
  const ok = async () => {
    try {
      await api('/api/admin/vault/verify', { method: 'POST', body: { code: $('[data-code]', body).value } });
      d.close(); await vaultRefresh();
      if (picked && picked.hd && VAULT.mode === 'usb') startUsbWatch(picked.hd, picked.j.kid);
      toast('개인정보를 열었습니다'); (after || route)();
    } catch (e) { toast(e.message, 1); }
  };
  $('[data-ok]', body).onclick = ok; $('[data-code]', body).onkeydown = (e) => e.key === 'Enter' && ok();
}
/** '로그인 휴대폰 인증' 방식: 잠겼을 때(모두 잠그기·8시간 지남) 휴대폰 인증만 다시 */
function openByPhone(after) {
  if (!VAULT.myPhone) return toast('내 계정에 휴대폰 번호가 없습니다. 관리자·권한에서 번호를 등록한 뒤 다시 로그인하세요.', 1);
  const d = dialog('개인정보 열기', `<div class="vk-step1"><p style="margin-top:0"><b>${esc(VAULT.myPhone)}</b> (내 휴대폰)으로 인증번호를 보내 개인정보를 엽니다.</p></div>
    <div class="vk-step2" hidden><p style="margin-top:0">인증번호를 넣어 주세요 (5분 안에).</p>
      <div style="display:flex;gap:6px"><input class="inp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="인증번호 6자리" data-code style="flex:1;font-size:18px;letter-spacing:.2em"><button type="button" class="btn btn-p" data-ok>열기</button></div></div>`, []);
  const body = d.body;
  $('.vk-step1', body).append(btn('📱 인증번호 받기', 'btn-p', async () => {
    try { const r = await api('/api/admin/vault/key', { method: 'POST', body: {} }); $('.vk-step1', body).hidden = true; $('.vk-step2', body).hidden = false; toast(r.testCode ? `${r.demo ? '데모' : '테스트'} 인증번호: ${r.testCode}` : `${r.to} 로 인증번호를 보냈습니다`); setTimeout(() => $('[data-code]', body).focus(), 50); } catch (e) { toast(e.message, 1); }
  }));
  const ok = async () => { try { await api('/api/admin/vault/verify', { method: 'POST', body: { code: $('[data-code]', body).value } }); d.close(); await vaultRefresh(); toast('개인정보를 열었습니다'); (after || route)(); } catch (e) { toast(e.message, 1); } };
  $('[data-ok]', body).onclick = ok; $('[data-code]', body).onkeydown = (e) => e.key === 'Enter' && ok();
}
/** 회원 목록 위 안내 (예전 자리 유지) */
async function vaultBar(slot) {
  await vaultRefresh();
  if (!VAULT.setup) { slot.innerHTML = `<div class="card" style="margin-bottom:14px"><div class="card-b" style="padding:14px 18px"><b style="color:var(--warn)">⚠ 개인정보가 아직 암호화되지 않았습니다</b> <span class="hint" style="margin:0">${VAULT.master ? '설정 > 회원정보 금고에서 한 번 설정하세요.' : '마스터에게 설정을 요청하세요.'}</span></div></div>`; return; }
  slot.innerHTML = vaultOpen() ? '' : `<div class="card" style="margin-bottom:14px"><div class="card-b" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 18px"><b>🔒 이름·연락처·주소는 가려져 있습니다</b><span class="hint" style="margin:0;flex:1">${VAULT.vaultMode === 'login' ? '구글 OTP(또는 휴대폰 인증)로 로그인하면 보이고 고칠 수 있습니다.' : '내 USB 열쇠 파일과 휴대폰 인증으로 열면 보이고 고칠 수 있습니다.'}</span></div></div>`;
  if (!vaultOpen()) $('.card-b', slot).append(btn(VAULT.vaultMode === 'login' ? '📱 휴대폰 인증으로 열기' : '🔑 열쇠로 열기', 'btn-p', () => openVaultDialog()));
}

/* 회원정보 금고 (마스터): 처음 설정 · 관리자별 열쇠 파일 발급/폐기 · 시크릿키 */
function showKeys(title, keys, note) {
  const txt = keys.map(([l, k]) => `${l}: ${k}`).join('\n');
  const ov = h(`<div style="position:fixed;inset:0;z-index:9999;background:rgba(10,12,14,.82);display:flex;align-items:center;justify-content:center;padding:16px"><div class="card" style="max-width:560px;width:100%"><div class="card-h"><h3>${esc(title)}</h3></div><div class="card-b">
    <p style="color:var(--bad);font-weight:700;margin-top:0">이 화면은 지금 한 번만 보입니다. 다시 볼 수 없습니다.</p>
    ${keys.map(([l, k]) => `<div style="margin:12px 0"><div class="hint" style="margin:0 0 4px">${esc(l)}</div><div style="font:600 19px/1.4 ui-monospace,Consolas,monospace;letter-spacing:.04em;background:#f6f4ef;border:1px dashed #c9b796;border-radius:8px;padding:12px 14px;user-select:all;word-break:break-all">${esc(k)}</div></div>`).join('')}
    <p class="hint">${note}</p>
    <label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" data-ok> 종이에 적어 두었고, 안전한 곳에 보관했습니다.</label>
  </div><div class="card-h" style="border-top:1px solid var(--line2);border-bottom:0;justify-content:flex-end;gap:8px"></div></div></div>`);
  const acts = $$('.card-h', ov)[1];
  acts.append(btn('복사', '', async () => { try { await navigator.clipboard.writeText(txt); toast('복사했습니다 · 메모장 등에 오래 두지 마세요'); } catch { toast('복사하지 못했습니다. 직접 적어 주세요', 1); } }));
  acts.append(btn('닫기', 'btn-p', () => { if (!$('[data-ok]', ov).checked) return toast('적어 두었다는 칸을 체크해 주세요', 1); ov.remove(); }));
  document.body.appendChild(ov);
}
function saveKeyFile(file) {
  const d = new Date(); const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `3일의약속_열쇠_${String(file.name || file.admin).replace(/[^\w가-힣]/g, '')}_${ymd}.3pkey`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
SCREENS.vault = async (root) => {
  const s = await vaultRefresh();
  const again = () => SCREENS.vault(root);
  const dt2 = (x) => (x ? new Date(x).toLocaleString('ko-KR') : '');
  const LOGIN = s.vaultMode === 'login' || !s.setup;
  root.innerHTML = LOGIN
    ? `<p class="desc">상담신청·고객 DB·장례 진행·헬스플러스 회원의 <b>이름·연락처·주소</b> 등을 DB에 <b>암호화</b>해 보관합니다. 관리자가 <b>아이디·비밀번호 + 구글 OTP 앱 6자리</b>(또는 본인 휴대폰 인증번호)로 로그인하면 그 접속에서만 풀려 보이고, 2단계 인증 없이 들어온 접속·로그아웃한 뒤에는 가려집니다. DB 파일·백업만 새어 나가면 읽을 수 없습니다.</p>`
    : `<p class="desc">상담신청·고객 DB·장례 진행·헬스플러스 회원의 <b>이름·연락처·주소</b> 등을 암호화해 보관합니다. 관리자는 <b>마스터에게 받은 USB 열쇠 파일</b>과 <b>본인 휴대폰 문자 인증</b>이 있어야 원문을 볼 수 있고, 크롬·엣지에서는 <b>USB를 빼면 바로 잠깁니다.</b> 열쇠는 서버에 저장되지 않아 서버 파일이 새어도 읽을 수 없습니다.</p>`;
  const card = h('<div class="card"><div class="card-b"></div></div>'); root.appendChild(card);
  const b = $('.card-b', card);
  const row = (l, v) => `<div style="display:flex;gap:12px;padding:8px 0;border-bottom:1px solid var(--line2)"><span class="hint" style="margin:0;width:150px;flex:none">${l}</span><span>${v}</span></div>`;
  if (!s.setup) {
    b.innerHTML = `<h3 style="margin-top:0">아직 설정되지 않았습니다</h3><p>설정하면 개인정보가 DB에 암호화돼 저장되고, <b>휴대폰 인증으로 로그인한 관리자</b>만 볼 수 있습니다. 이때 <b>마스터 시크릿키</b>와 <b>비상 복구키</b>가 한 번만 나옵니다. 평소엔 쓰지 않지만 서버를 옮기거나 나중에 USB 열쇠로 바꿀 때 필요하니 종이에 적어 따로 보관하세요.</p>${s.plain ? `<p>지금 암호화되지 않은 기록 <b>${s.plain}건</b>(상담·고객·장례·회원)도 함께 암호화됩니다.</p>` : ''}`;
    b.append(btn('금고 만들기', 'btn-p', async () => {
      if (!confirm('지금 시크릿키와 비상 복구키를 만듭니다. 화면에 한 번만 보이니 적을 준비를 해 주세요. 진행할까요?')) return;
      try { const r = await api('/api/admin/vault/setup', { method: 'POST', body: { mode: 'login' } }); await again(); showKeys('회원정보 금고 키', [['마스터 시크릿키 (열쇠 파일 발급·비상 시 열기용)', r.secretKey], ['비상 복구키 (시크릿키 분실 시 · 금고 등에 따로 보관)', r.recoveryKey]], `기존 기록 ${r.sealed}건을 암호화했습니다. 관리자마다 휴대폰 번호를 등록해 두세요(관리자·권한).`); } catch (e) { toast(e.message, 1); }
    }));
    return;
  }
  b.innerHTML = row('여는 방식', LOGIN ? '<b>로그인 2단계 인증</b> — 구글 OTP(또는 휴대폰 인증)로 로그인한 접속만 열림' : '<b>USB 열쇠 파일 + 휴대폰 인증</b>')
    + (LOGIN && s.keyWhere ? row('서버 열쇠 보관', `${esc(s.keyWhere)}${/파일/.test(s.keyWhere) ? ' <span class="hint" style="margin:0">— 실제 서버에선 환경변수 VAULT_KEY 로 옮기면 DB와 완전히 떨어져 더 안전합니다</span>' : ''}`) : '')
    + row('이 접속', vaultOpen() ? `<b style="color:var(--ok)">● 열림</b> (${VAULT.mode === 'usb' ? 'USB 열쇠' : '열쇠'})` : (LOGIN ? '<b style="color:var(--bad)">● 잠김</b> — 휴대폰 인증으로 열 수 있습니다' : '<b style="color:var(--bad)">● 잠김</b> — 열쇠 발급·키 바꾸기는 열린 상태에서 할 수 있습니다'))
    + row('지금 열린 접속', `${s.openSessions || 0}개`) + row('설정일', esc(dt2(s.createdAt)) + (s.rotatedAt ? ` · 키 변경 ${esc(dt2(s.rotatedAt))}` : '')) + row('금고 식별값', `<code>${esc(s.fingerprint)}</code>`)
    + row('암호화 안 된 기록', s.plain ? `<b style="color:var(--warn)">${s.plain}건</b>` : '없음 ✓')
    + row('휴대폰 미등록 관리자', s.phonesMissing && s.phonesMissing.length ? `<span style="color:var(--warn)">${esc(s.phonesMissing.join(', '))}</span> — <a href="#/admins" style="color:var(--accent)">관리자·권한</a>에서 등록` : '없음 ✓');
  const acts = h('<div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap"></div>'); b.append(acts);
  if (!vaultOpen()) acts.append(btn(LOGIN ? '📱 휴대폰 인증으로 열기' : '🔑 열쇠로 열기', 'btn-p', () => openVaultDialog(again)));
  acts.append(btn('모든 접속 잠그기', '', async () => { if (!confirm('지금 열려 있는 모든 관리자 접속을 잠급니다. 각자 다시 열쇠와 인증으로 열어야 합니다. 잠글까요?')) return; const r = await api('/api/admin/vault/lock', { method: 'POST' }); toast(`${r.closed}개 접속을 잠갔습니다`); await vaultRefresh(); stopUsbWatch(); again(); }));
  if (vaultOpen()) {
    const rot = (which, label) => btn(label, '', async () => {
      if (!confirm(`${label}: 새 키를 발급하면 이전 ${which === 'recovery' ? '복구키' : '시크릿키'}는 더 이상 쓸 수 없습니다. 진행할까요?`)) return;
      try { const r = await api('/api/admin/vault/rotate', { method: 'POST', body: { which } }); again(); showKeys(which === 'recovery' ? '새 비상 복구키' : '새 마스터 시크릿키', [[which === 'recovery' ? '비상 복구키' : '마스터 시크릿키', r.key]], '이전 키는 이제 쓸 수 없습니다.'); } catch (e) { toast(e.message, 1); }
    });
    acts.append(rot('secret', '시크릿키 바꾸기'), rot('recovery', '비상 복구키 새로 발급'));
    acts.append(btn(LOGIN ? 'USB 열쇠 방식으로 바꾸기 (OTP 중단)' : '구글 OTP 방식으로 되돌리기', '', async () => {
      const msg = LOGIN ? 'USB 열쇠 방식으로 바꾸면 구글 OTP 대신 USB 열쇠 파일로 로그인하고, 서버에 보관하던 열쇠는 지웁니다(서버가 털려도 못 읽음). 열쇠를 발급받은 관리자는 다음 로그인부터 USB가 있어야 하니, 관리자마다 USB 열쇠 파일을 먼저 발급해 두세요. 바꿀까요?' : '구글 OTP 방식으로 되돌리면 서버가 여는 열쇠를 보관하고, 로그인은 다시 비밀번호 + 구글 OTP로 합니다. 바꿀까요?';
      if (!confirm(msg)) return;
      try { await api('/api/admin/vault/mode', { method: 'POST', body: { mode: LOGIN ? 'usb' : 'login' } }); toast('여는 방식을 바꿨습니다'); await vaultRefresh(); again(); } catch (e) { toast(e.message, 1); }
    }));
  }
  if (LOGIN) {
    root.append(h(`<div class="card" style="margin-top:16px"><div class="card-b"><h3 style="margin-top:0">이렇게 씁니다</h3><ol style="margin:0;padding-left:20px;line-height:1.9">
      <li>관리자마다 <b>설정 > 비밀번호·구글 OTP</b>에서 휴대폰의 <b>Google Authenticator</b> 앱에 QR로 등록합니다 (무료).</li>
      <li>로그인할 때 아이디·비밀번호 다음에 <b>앱의 6자리</b>를 넣으면 고객 개인정보가 보입니다. (앱이 없으면 등록된 휴대폰으로 문자 인증 — 문자 설정 필요, 건당 요금)</li>
      <li>구글 OTP도 휴대폰 번호도 없으면 로그인은 되지만 개인정보는 <b>가려진 채</b>로 보입니다. 휴대폰을 잃어버리면 마스터가 관리자·권한에서 <b>구글 OTP 초기화</b>.</li>
      <li>로그아웃하거나 8시간이 지나면 다시 잠깁니다. 급할 땐 마스터가 <b>"모든 접속 잠그기"</b>로 한꺼번에 잠글 수 있습니다.</li>
      <li>나중에 더 강하게 하려면 위의 <b>"USB 열쇠 방식으로 바꾸기"</b>로 USB 토큰 방식으로 바꿀 수 있습니다 (데이터는 그대로).</li></ol></div></div>`));
    return;
  }
  // 열쇠 파일 목록·발급
  const keys = await api('/api/admin/vault/keys');
  const kc = h(`<div class="card" style="margin-top:16px"><div class="card-h"><h3>USB 열쇠 파일</h3><span class="hint" style="margin:0">관리자 한 명에 USB 하나 · 분실하면 바로 폐기하세요</span></div><div class="card-b">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><select class="sel" data-adm>${CACHE.admins ? '' : ''}</select><input class="inp" data-label placeholder="이름표 (예: 사무실 USB 1)" style="width:200px"></div>
    <div class="tw"><table class="t"><thead><tr><th>관리자</th><th>이름표</th><th>발급일</th><th>마지막 사용</th><th>상태</th><th></th></tr></thead><tbody>${keys.map((k) => `<tr><td>${esc(k.admin)}</td><td>${esc(k.label)}</td><td>${esc(dt2(k.createdAt))}</td><td>${esc(dt2(k.lastUsed) || '-')}</td><td>${k.revokedAt ? `<span class="pill">폐기 ${esc(dt2(k.revokedAt))}</span>` : '<span class="pill ok">사용 중</span>'}</td><td>${k.revokedAt ? '' : `<button class="btn btn-sm btn-d" data-revoke="${esc(k.kid)}">폐기</button>`}</td></tr>`).join('') || '<tr><td colspan="6" class="hint">아직 발급한 열쇠가 없습니다.</td></tr>'}</tbody></table></div>
    <p class="hint" style="margin-top:12px">· 받은 파일(.3pkey)을 USB에 넣어 그 관리자에게 주세요. 파일은 다시 내려받을 수 없습니다(다시 필요하면 새로 발급).<br>· 열쇠 파일만으로는 열 수 없고, 그 관리자 본인 휴대폰 인증이 함께 있어야 열립니다.</p></div></div>`);
  root.append(kc);
  const admins = await api('/api/admin/admins');
  $('[data-adm]', kc).innerHTML = admins.filter((a) => a.active !== false).map((a) => `<option value="${esc(a.id)}">${esc(a.name || a.username)} (${esc(a.username)})${a.phone ? '' : ' · 휴대폰 미등록'}</option>`).join('');
  $('[data-adm]', kc).parentElement.append(btn('열쇠 파일 발급', 'btn-p', async () => {
    if (!vaultOpen()) return openVaultDialog(again);
    try { const r = await api('/api/admin/vault/keys', { method: 'POST', body: { adminId: $('[data-adm]', kc).value, label: $('[data-label]', kc).value } }); saveKeyFile(r.file); toast('열쇠 파일을 내려받았습니다 · USB에 옮긴 뒤 이 컴퓨터에서는 지워 주세요'); again(); } catch (e) { toast(e.message, 1); }
  }));
  kc.addEventListener('click', async (e) => { const t = e.target.closest('[data-revoke]'); if (!t) return; if (!confirm('이 열쇠 파일을 폐기할까요? 이 파일로는 다시 열 수 없고, 지금 이 열쇠로 열린 접속도 바로 잠깁니다.')) return; try { await api('/api/admin/vault/keys/' + t.dataset.revoke, { method: 'DELETE' }); toast('폐기했습니다'); again(); } catch (er) { toast(er.message, 1); } });
  root.append(h(`<div class="card" style="margin-top:16px"><div class="card-b"><h3 style="margin-top:0">이렇게 씁니다</h3><ol style="margin:0;padding-left:20px;line-height:1.9">
    <li>관리자·권한에서 각 관리자의 <b>휴대폰 번호</b>를 등록하고, 상담 알림(메일·문자)에서 <b>문자 발송 설정</b>을 해 둡니다.</li>
    <li>마스터가 이 화면에서 관리자마다 <b>열쇠 파일</b>을 발급해 각자의 USB에 넣어 줍니다.</li>
    <li>관리자는 관리자 화면 위쪽 <b>"🔒 개인정보 잠김 · 열쇠로 열기"</b> → USB의 열쇠 파일 고르기 → 휴대폰 인증번호 입력.</li>
    <li>크롬·엣지에서는 USB를 꽂아 둔 동안 열려 있고, <b>빼면 바로 잠깁니다.</b> (최대 8시간 · 태블릿·다른 브라우저는 4시간)</li>
    <li>PC용·태블릿용처럼 USB를 두 개 쓰면 <b>한 사람에게 열쇠를 두 개</b> 발급하세요(이름표: "PC USB", "태블릿 USB"). 하나를 잃어버려도 그것만 폐기하면 됩니다.</li>
    <li>USB를 잃어버리면 이 화면에서 그 열쇠를 <b>폐기</b>하고 새로 발급하세요.</li></ol></div></div>`));
};

/* 결제 모듈 (마스터 전용): 이노페이 MID·MerchantKey 입력 → 연결 테스트 → 사용 켜기 */
SCREENS.pg = async (root) => {
  const p = await api('/api/admin/pg');
  const dt = (s) => s ? new Date(s).toLocaleString('ko-KR') : '';
  const state = p.payReady ? ['ok', '● 결제 사용 중', '가입 화면에서 카드 결제창이 열립니다.']
    : p.verifiedNow ? ['warn', '● 연결 확인됨 · 꺼짐', '"사용 켜기"를 누르면 결제를 시작합니다.']
    : p.verified && !p.verified.ok ? ['bad', '● 연결 실패', '아래 결과를 보고 값을 고친 뒤 다시 테스트하세요.']
    : p.verified ? ['warn', '● 다시 테스트 필요', 'MID·키·구분이 바뀌어 지난 테스트가 무효가 되었습니다.']
    : ['warn', '● 미연결', 'MID와 MerchantKey를 넣고 "연결 테스트 후 사용 켜기"를 누르세요.'];
  const form = buildForm([
    { type: 'section', label: '이노페이 (㈜인피니소프트) 가맹점 정보' },
    { key: 'mode', label: '구분', type: 'select', options: [['test', '테스트 (이노페이 테스트 가맹점)'], ['live', '실제 결제']] },
    { key: 'mid', label: '가맹점 MID', type: 'text', noAutofill: true, placeholder: '예: testpay01m', hint: '이노페이 계약 후 받은 가맹점 아이디 (영문·숫자)' },
    { key: 'merchantKey', label: 'MerchantKey (보안키)', type: 'text', secret: true, full: true, hint: '암호화해서 저장하고 다시 보여주지 않습니다. 바꿀 때만 새로 입력하세요. 채팅·메일로 주고받지 마세요.' },
    { key: 'payMethods', label: '결제 수단', type: 'checks', options: [['CARD', '신용카드'], ['BANK', '계좌이체'], ['VBANK', '가상계좌'], ['EPAY', '간편결제']] },
    { key: 'sdkUrl', label: '결제창 스크립트 주소', type: 'text', full: true, hint: '연결 테스트에서 "결제창 스크립트 확인"이 실패할 때만 바꿉니다. 이노페이에서 받은 결제창 JavaScript SDK 주소(…innopay.co.kr/….js)를 넣으세요.' },
    { key: 'apiUrl', label: '승인 API 주소', type: 'text', full: true, hint: '보통 바꾸지 않습니다. *.innopay.co.kr 주소만 저장됩니다.' },
  ], { ...p, payMethods: p.payMethods || ['CARD'] });
  const steps = (p.verified && p.verified.steps || []).map((s) => `<li style="margin:6px 0"><b style="color:var(--${s.ok ? 'ok' : 'bad'})">${s.ok ? '✓' : '✕'}</b> <b>${esc(s.name)}</b><br><span class="hint" style="word-break:break-all">${esc(s.msg)}</span></li>`).join('');
  const card = h(`<div class="card"><div class="card-b">
    <div class="pg-state" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px 16px;border:1px solid var(--line2);border-radius:10px;margin-bottom:18px">
      <b style="color:var(--${state[0]});font-size:16px">${state[1]}</b><span class="hint" style="margin:0">${state[2]}</span>
    </div></div>
    <div class="card-h pg-acts" style="border-top:1px solid var(--line2);border-bottom:0;justify-content:flex-end;gap:8px;flex-wrap:wrap"></div></div>`);
  $('.card-b', card).appendChild(form.el);
  const res = h(`<div class="card" style="margin-top:16px"><div class="card-h"><b>최근 연결 테스트</b>${p.verified ? `<span class="hint" style="margin:0">${esc(dt(p.verified.at))} · MID ${esc(p.verified.mid || '')} · ${p.verified.mode === 'live' ? '실제 결제' : '테스트'}</span>` : ''}</div><div class="card-b">${steps ? `<ul style="list-style:none;padding:0;margin:0">${steps}</ul>` : '<p class="hint">아직 테스트하지 않았습니다.</p>'}
    <p class="hint" style="margin-top:14px">연결 테스트는 ① 입력값 형식 ② 결제창 서버(pg.innopay.co.kr) 접속 ③ 승인 서버(api.innopay.co.kr)에 이 MID·키로 가짜 거래를 보내 키가 거부되는지 확인합니다. 가짜 거래라 돈이 나가거나 승인되는 일은 없습니다.<br>최종 확인은 "테스트" 구분으로 가입 화면에서 카드 결제 1건을 해 보는 것이 가장 확실합니다.</p>
    <p class="hint">이노페이 가맹점 관리자에 등록할 결과 주소(returnUrl): <code>${esc(location.origin)}/api/membership/pay/return</code></p></div></div>`);
  const body = () => { const v = form.get(); return { mode: v.mode, mid: v.mid, merchantKey: v.merchantKey, payMethods: v.payMethods, apiUrl: v.apiUrl, sdkUrl: v.sdkUrl }; };
  const run = (activate) => async (e) => {
    const b = e.currentTarget; b.disabled = true; const t = b.textContent; b.textContent = '확인 중…';
    try {
      const r = await api('/api/admin/pg/test', { method: 'POST', body: { ...body(), activate } });
      toast(r.ok ? (activate ? '연결 확인 · 결제를 켰습니다' : '연결 확인됐습니다') : '연결 실패 — 결과를 확인하세요', !r.ok);
      SCREENS.pg(root);
    } catch (er) { toast(er.message, 1); b.disabled = false; b.textContent = t; }
  };
  const acts = $('.pg-acts', card);
  acts.append(btn('저장만', '', async () => { try { await api('/api/admin/pg', { method: 'PUT', body: body() }); toast('저장했습니다'); SCREENS.pg(root); } catch (er) { toast(er.message, 1); } }));
  acts.append(btn('연결 테스트', '', run(false)));
  acts.append(btn('내 브라우저로 확인', '', async () => {
    const url = (form.get().sdkUrl || '').trim() || p.sdk || 'https://pg.innopay.co.kr/tpay/js/v1/innopay.js';
    try { delete window.innopay; } catch {}
    const ok = await new Promise((res) => { const sc = document.createElement('script'); sc.src = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(); sc.onload = () => res(!!(window.innopay && typeof window.innopay.goPay === 'function')); sc.onerror = () => res(false); document.head.appendChild(sc); setTimeout(() => res(false), 10000); });
    toast(ok ? '이 브라우저에서 결제창 스크립트가 정상으로 열립니다 (innopay.goPay 확인)' : '이 브라우저에서도 결제창 스크립트를 열지 못했습니다. 주소를 확인하거나 이노페이(1688-1250)에 이 사이트 주소 등록을 요청해 주세요.', !ok);
  }));
  if (p.enabled) acts.append(btn('사용 끄기', '', async () => { if (!confirm('결제를 끄면 가입 화면은 "가입 신청(결제 전)"으로 바뀝니다. 끌까요?')) return; try { await api('/api/admin/pg/enable', { method: 'POST', body: { enabled: false } }); toast('결제를 껐습니다'); SCREENS.pg(root); } catch (er) { toast(er.message, 1); } }));
  else if (p.verifiedNow) acts.append(btn('사용 켜기', 'btn-p', async () => { try { await api('/api/admin/pg/enable', { method: 'POST', body: { enabled: true } }); toast('결제를 켰습니다'); SCREENS.pg(root); } catch (er) { toast(er.message, 1); } }));
  if (!p.enabled) acts.append(btn('연결 테스트 후 사용 켜기', 'btn-p', run(true)));
  root.innerHTML = '<p class="desc">헬스플러스 가입 결제에 쓰는 이노페이 결제 모듈입니다. <b>마스터만</b> 보고 바꿀 수 있고, 연결 테스트를 통과해야 결제를 켤 수 있습니다. MID·키·구분을 바꾸면 결제가 자동으로 꺼지고 다시 테스트해야 합니다.</p>';
  root.append(card, res);
};

/* 헬스플러스 가입·결제 설정 */
SCREENS.membership = async (root) => {
  const m = await api('/api/admin/membership');
  const form = buildForm([
    { type: 'section', label: '가입 안내' },
    { key: 'fee', label: '가입비 (원)', type: 'money', hint: '결제 금액은 서버에서 이 값으로만 정합니다.' }, { key: 'goodsName', label: '결제창에 보일 상품명', type: 'text' },
    { key: 'joinTitle', label: '가입 화면 제목', type: 'text' }, { key: 'joinIntro', label: '가입 화면 안내 문구', type: 'text' },
    { key: 'doneMessage', label: '가입 완료 안내 문구', type: 'textarea', rows: 2, full: true },
    { key: 'agreements', label: '동의 항목 (회원약관 · 개인정보 취급방침 · 마케팅 활용 동의 등)', type: 'list', fields: [
      { key: 'title', label: '제목', type: 'text' }, { key: 'key', label: '영문 이름 (바꾸지 마세요)', type: 'text' },
      { key: 'required', label: '필수 여부', type: 'switch', text: '필수 동의' }, { key: 'text', label: '내용', type: 'textarea', rows: 12 },
    ] },
    { type: 'section', label: '결제' },
    { key: 'pgStatus', label: '결제 연결 상태', type: 'readonly', html: true, full: true, render: () => (m.payReady ? '<b style="color:var(--ok)">● 결제 사용 중</b> — 가입 화면에서 카드 결제창이 열립니다.' : '<b style="color:var(--warn)">● 결제 꺼짐</b> — 지금은 결제 없이 "가입 신청(결제 전)"으로 받습니다.') + (ACCESS.isMaster(ME) ? ' <a href="#/pg" style="color:var(--accent)">결제 모듈 설정 →</a>' : ' (결제 모듈 설정은 마스터만 바꿀 수 있습니다)') },
  ], m);
  const card = h('<div class="card"><div class="card-b"></div><div class="card-h" style="border-top:1px solid var(--line2);border-bottom:0;justify-content:flex-end"></div></div>');
  $('.card-b', card).appendChild(form.el);
  $('.card-h', card).append(btn('저장', 'btn-p', async () => {
    const v = form.get();
    try {
      await api('/api/admin/membership', { method: 'PUT', body: { fee: v.fee, goodsName: v.goodsName, joinTitle: v.joinTitle, joinIntro: v.joinIntro, doneMessage: v.doneMessage, agreements: v.agreements } });
      toast('저장했습니다'); SCREENS.membership(root);
    } catch (e) { toast(e.message, 1); }
  }));
  root.innerHTML = '<p class="desc">헬스플러스 회원가입 화면(join.html)의 가입비·약관을 설정합니다. 멤버십 소개 페이지 내용은 <a href="#/pages" style="color:var(--accent)">페이지 관리 &gt; 헬스플러스 멤버십</a>에서 고칩니다.</p>';
  root.appendChild(card);
  const L = await api('/api/admin/member-orders').catch(() => []);
  const lc = h(`<div class="card" style="margin-top:16px"><div class="card-h"><h3>최근 가입·결제 시도</h3></div><div class="tw"><table class="t"><thead><tr><th>일시</th><th>주문번호</th><th>신청인</th><th class="num">금액</th><th>상태</th><th>메모</th></tr></thead><tbody>${L.slice(0, 50).map((o) => `<tr><td style="white-space:nowrap">${dt(o.createdAt)}</td><td>${esc(o.moid)}</td><td>${esc(o.nameMask || '')}</td><td class="num">${won(o.amount)}</td><td>${pill(o.status, { 결제완료: 'ok', 결제실패: 'bad', 결제대기: 'warn', '신청(결제 전)': 'info' })}</td><td class="sub">${esc(o.failMsg || '')}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">아직 기록이 없습니다.</td></tr>'}</tbody></table></div></div>`);
  root.appendChild(lc);
};

/* ===== 모든 검색창 옆 [검색] 버튼: 누르거나 Enter → 검색 실행 (화면이 새로 그려져도 자동으로 붙음) ===== */
(() => {
  const SEL = 'input.search, input#fq, input[type="search"], input[data-search]';
  const run = (inp) => { inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); };
  const wire = (inp) => {
    if (inp.dataset.sbtn || inp.closest('.search-g')) return; inp.dataset.sbtn = '1';
    const g = document.createElement('div'); g.className = 'search-g'; inp.parentNode.insertBefore(g, inp); g.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-search'; b.textContent = '검색'; g.appendChild(b);
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); run(inp); inp.focus(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); run(inp); } });
  };
  const scan = (root) => { if (root.matches && root.matches(SEL)) wire(root); root.querySelectorAll && root.querySelectorAll(SEL).forEach(wire); };
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && scan(n)))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => scan(document.body));
})();
