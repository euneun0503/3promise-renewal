/* 공지·팝업으로 올린 행사 (처음 데이터 + 기존 DB에 한 번만 추가). 이후 수정·종료는 관리자에서 합니다. */
const EVENT_POST_ID = 'pst_evt_preconsult';
const EVENT_POST = (t = new Date().toISOString()) => ({
  id: EVENT_POST_ID, boardId: 'brd_notice', title: '[이벤트] 사전상담 이벤트 — 상담 후 이용하시면 혜택 1가지를 드립니다',
  thumbnail: '/img/notice/event_preconsult.jpg', author: '관리자', isNotice: true, visible: true, views: 0, createdAt: t, updatedAt: t,
  content: [
    '<p><img src="/img/notice/event_preconsult.jpg" alt="사전상담 이벤트 — 사랑하는 가족에게 남길 수 있는 가장 따뜻한 준비. 혜택 1 일회용품 1박스(150인분) 지원, 혜택 2 영정사진 제작비 지원, 혜택 3 관내 화장비 지원. 무료 사전상담 1668-0331, 긴급 장례 접수 1668-0332" style="width:100%"></p>',
    '<p>사랑하는 가족에게 남길 수 있는 가장 따뜻한 준비, 3일의약속이 함께합니다.<br>전문 장례지도사가 1:1 맞춤 상담으로 비용과 절차를 정직하게 안내해 드립니다.</p>',
    '<h3>사전상담 혜택</h3>',
    '<p>사전상담을 받으신 뒤 3일의약속으로 장례를 치르시면 아래 세 가지 중 <b>1가지</b>를 선택해 드립니다.</p>',
    '<table><tbody><tr><th>혜택</th><th>내용</th></tr><tr><td>혜택 1</td><td>일회용품 1박스 (150인분) 지원</td></tr><tr><td>혜택 2</td><td>영정사진 제작비 지원</td></tr><tr><td>혜택 3</td><td>관내 화장비 지원</td></tr></tbody></table>',
    '<h3>상담 방법</h3>',
    '<ul><li><b>무료 사전상담</b> 1668-0331 (평일 09:00~18:00)</li><li><b>긴급 장례 접수</b> 1668-0332 (24시간 출동)</li><li>홈페이지 아래쪽 <a href="/#contact">상담 신청</a>에 남겨 주시면 담당자가 연락드립니다.</li></ul>',
    '<blockquote>※ 사전상담 후 3일의약속을 이용하시는 경우에 한해 1가지를 선택하실 수 있습니다. 자세한 조건은 상담 시 안내해 드립니다.</blockquote>',
  ].join(''),
});
const EVENT_POPUP = () => ({
  id: 'pop_evt_preconsult', title: '사전상담 이벤트', content: '', image: '/img/notice/popup_preconsult_v2.jpg',
  link: `board.html?b=notice&id=${EVENT_POST_ID}`, linkText: '자세히 보기', width: 400, positionX: 40, positionY: 140, device: 'all', active: true, startDate: '', endDate: '', order: 0,
});
/* 홍보관: 블로그·인스타그램·유튜브 글을 같은 크기 썸네일로 모아 보여주고, 누르면 그 채널로 이동 */
const PROMO_BOARD = () => ({ id: 'brd_promo', slug: 'promo', name: '홍보관', description: '블로그·인스타그램·유튜브에 올린 3일의약속 이야기를 한곳에 모았습니다.', skin: 'promo', perPage: 12, showOnMain: false, showDate: false, viewStart: 0, visible: true, order: 3, createdAt: new Date().toISOString() });
const PROMO_MENU = () => ({ id: 'm1d', parentId: 'm1', label: '홍보관', type: 'board', target: 'promo', visible: true, order: 4 });
/* 게시판별 시작 조회수 범위: 공지 169~, 이용후기 682~, 나머지 230~300 */
const VIEW_RANGE = { notice: [169, 260], review: [682, 900] };
const DEFAULT_RANGE = [230, 300];
const rangeOf = (b) => (b && Number(b.viewStart) > 0 ? [Number(b.viewStart), Math.max(Number(b.viewStart), Number(b.viewEnd) || Number(b.viewStart) + 70)] : DEFAULT_RANGE);
// 글마다 같은 값이 나오도록 글 id로 정함 (다시 배포해도 숫자가 바뀌지 않음)
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const pickViews = (b, seed) => { const [lo, hi] = rangeOf(b); return lo + (seed == null ? Math.floor(Math.random() * (hi - lo + 1)) : hash(seed) % (hi - lo + 1)); };
/** 게시판 범위를 정하고, 범위보다 적은 기존 글 조회수를 범위 안 값으로 올림 */
function applyViewFloor(db) {
  (db.boards || []).forEach((b) => { const r = VIEW_RANGE[b.slug] || DEFAULT_RANGE; b.viewStart = r[0]; b.viewEnd = r[1]; });
  const by = Object.fromEntries((db.boards || []).map((b) => [b.id, b]));
  (db.posts || []).forEach((p) => {
    const b = by[p.boardId]; if (!b) return;
    const v = Number(p.views) || 0, capped = !VIEW_RANGE[b.slug]; // 공지·후기는 '이상', 나머지는 230~300 '사이'
    if (v < b.viewStart || (capped && v > b.viewEnd)) p.views = pickViews(b, p.id);
  });
}
module.exports = { EVENT_POST, EVENT_POPUP, EVENT_POST_ID, PROMO_BOARD, PROMO_MENU, applyViewFloor, pickViews };
