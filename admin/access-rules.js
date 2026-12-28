/**
 * 관리자 메뉴 권한 · 활동 기록 규칙 (서버와 관리자 화면이 함께 씁니다)
 * - 마스터(role: 'super')는 모든 메뉴를 씁니다.
 * - 일반 관리자는 마스터가 정해준 메뉴(perms)만 쓸 수 있고, 서버에서도 막습니다.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ACCESS = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // 권한을 줄 수 있는 메뉴 (마스터 전용 메뉴는 여기 없음)
  const MENU_GROUPS = [
    ['고객관리', [['inquiries', '상담신청'], ['customers', '고객 DB'], ['partners', '제휴 법인 DB'], ['funerals', '장례 진행'], ['settlement', '정산·매출'], ['staff', '의전팀'], ['retention', '보관기간·파기']]],
    ['사이트 관리', [['settings', '기본정보·SEO'], ['typography', '글씨체·글자 크기'], ['geo', 'AI 검색·GEO 최적화'], ['menus', '메뉴 관리'], ['sections', '메인 섹션 노출'], ['content', '화면 콘텐츠'], ['pages', '페이지 관리'], ['brochure', '소개서(PPT) 관리'], ['notify', '상담 알림(문자)'], ['custmsg', '고객 안내 문자']]],
    ['배너·팝업', [['banners', '배너 관리'], ['popups', '팝업 관리']]],
    ['상품', [['products', '상품 관리'], ['extras', '추가품목 정찰가']]],
    ['게시판', [['boards', '게시판 관리'], ['posts', '게시글 관리'], ['reviews', '메인 후기 카드'], ['faqs', '자주 묻는 질문']]],
    ['헬스플러스', [['members', '헬스플러스 회원'], ['membership', '가입·결제 설정']]],
    ['SNS', [['sns-studio', 'SNS 배포'], ['sns-history', '배포 이력'], ['sns-accounts', 'SNS 계정']]],
  ];
  const MENU_LABEL = Object.fromEntries(MENU_GROUPS.flatMap(([, it]) => it));
  const ALL_PERMS = Object.keys(MENU_LABEL);
  const MASTER_ONLY = ['admins', 'activity', 'pg', 'vault', 'access'];
  const ALWAYS = ['dashboard', 'visits', 'password'];

  const isMaster = (a) => !!a && a.role === 'super';
  const can = (a, key) => !!a && (isMaster(a) || ALWAYS.includes(key) || (!MASTER_ONLY.includes(key) && (a.perms || []).includes(key)));
  const canAny = (a, keys) => keys.some((k) => can(a, k));

  // 어느 화면에서든 참고용으로 읽는 목록 (개인정보 없음)
  const SHARED_READ = ['products', 'extras', 'boards', 'staff', 'pages', 'menus'];

  /**
   * API 요청에 필요한 권한. 반환값:
   *  null            → 로그인만 되어 있으면 됨
   *  'master'        → 마스터만
   *  ['a','b', ...]  → 이 중 하나라도 있으면 됨
   */
  function required(method, p) {
    const path = String(p || '').replace(/^\/api\/admin\/?/, '').split('?')[0];
    const seg = path.split('/');
    const read = method === 'GET';
    const [a, b, c] = seg;
    if (['session', 'me', 'password', 'totp', 'logout', 'login', 'dashboard', 'upload', 'upload-file', 'track'].includes(a)) return null;
    if (a === 'activity' || a === 'online' || a === 'admins' || a === 'pg' || a === 'access') return 'master';
    if (a === 'vault') return ['setup', 'unlock', 'lock', 'rotate', 'keys', 'mode'].includes(b) ? 'master' : ['members', 'customers', 'partners', 'inquiries', 'funerals', 'settlement', 'retention', 'staff'];
    if (a === 'ocr' || a === 'files') return ['funerals', 'settlement'];
    if (a === 'settings') return read ? null : ['settings'];
    if (a === 'typography') return ['typography', 'settings'];
    if (a === 'membership') return read ? ['membership', 'members'] : ['membership'];
    if (a === 'member-orders') return ['members', 'membership'];
    if (a === 'geo') return ['geo'];
    if (a === 'content') return ['content'];
    if (a === 'main-sections') return ['sections'];
    if (a === 'brochure') return ['brochure'];
    if (a === 'notify') return ['notify'];
    if (a === 'custmsg') return (b === 'send' || (read && !b)) ? ['custmsg', 'notify', 'staff', 'funerals', 'members', 'customers', 'partners', 'inquiries'] : ['custmsg', 'notify'];
    if (a === 'members' && (c === 'cert-link' || c === 'cert-send')) return ['members'];
    if (a === 'retention') return b === 'count' ? null : ['retention'];
    if (a === 'sns') {
      if (b === 'og' || b === 'image') return ['sns-studio', 'posts']; // 홍보관 글: 링크로 제목·썸네일 불러오기
      if (b === 'accounts') return read && !c ? ['sns-accounts', 'sns-studio'] : ['sns-accounts'];
      if (b === 'posts') return ['sns-studio', 'sns-history'];
      return ['sns-studio', 'sns-accounts', 'sns-history'];
    }
    if (a === 'inquiries' && (c === 'log' || c === 'convert')) return ['inquiries'];
    if (a === 'customers' && c === 'log') return ['customers', 'inquiries'];
    if (a === 'partners') return ['partners'];
    if (a === 'inquiries' && c === 'partner') return ['partners', 'inquiries'];
    if (a === 'customers-summary' || a === 'inquiries-summary' || a === 'customers-extra') return ['customers', 'inquiries'];
    if (a === 'visits') return null;
    if (a === 'person') return ['customers', 'inquiries', 'funerals', 'members']; // 대시보드처럼 누구나
    // 범용 목록
    if (read && SHARED_READ.includes(a)) return null;
    if (a === 'customers') return read ? ['customers', 'funerals', 'retention'] : ['customers', 'funerals', 'inquiries'];
    if (a === 'funerals') return read ? ['funerals', 'settlement', 'customers'] : ['funerals'];
    if (a === 'inquiries') return read ? ['inquiries', 'customers'] : ['inquiries'];
    if (a === 'posts') return read ? ['posts', 'boards'] : ['posts'];
    if (a === 'notices') return ['posts'];
    if (MENU_LABEL[a]) return [a];
    return 'master';
  }
  function allowed(admin, method, path) {
    const r = required(method, path);
    if (r === null) return true;
    if (r === 'master') return isMaster(admin);
    return canAny(admin, r);
  }

  /* ---------- 활동 기록 문구 ---------- */
  const COL_LABEL = { banners: '배너', popups: '팝업', products: '상품', extras: '추가품목', reviews: '메인 후기 카드', faqs: 'FAQ', notices: '공지', inquiries: '상담신청', partners: '제휴 법인 DB', customers: '고객', funerals: '장례', staff: '의전팀장', admins: '관리자 계정', menus: '메뉴', boards: '게시판', posts: '게시글', pages: '페이지', members: '헬스플러스 회원' };
  const SENSITIVE_READ = { customers: '고객 DB 조회', partners: '제휴 법인 DB 조회', inquiries: '상담신청 조회', funerals: '장례 목록 조회', members: '헬스플러스 회원 조회', 'member-orders': '헬스플러스 결제 내역 조회' };
  const itemLabel = (x) => (x && (x.no ? `${x.no}${x.name || x.deceased ? ' ' + (x.name || x.deceased) : ''}` : x.title || x.name || x.username || x.label || x.question)) || '';
  function describe(method, p, body, item) {
    const path = String(p || '').replace(/^\/api\/admin\/?/, '').split('?')[0];
    const [a, b, c] = path.split('/');
    const lbl = itemLabel(item || body);
    if (a === 'vault' || (a === 'members' && (b === 'export' || b === 'import' || c === 'pii'))) return null; // 금고 모듈이 직접 기록
    if (method === 'GET') return SENSITIVE_READ[a] && !b ? { action: '조회', menu: COL_LABEL[a], target: SENSITIVE_READ[a] } : null;
    if (a === 'upload' || a === 'upload-file') return { action: '파일 올리기', menu: '파일', target: '' };
    if (a === 'password') return { action: '비밀번호 변경', menu: '계정', target: '본인' };
    if (a === 'settings') return { action: '수정', menu: '기본정보·SEO', target: '사이트 설정' };
    if (a === 'membership') return { action: '수정', menu: '헬스플러스 가입·결제 설정', target: '가입 안내·약관' };
    if (a === 'pg') return { action: b === 'test' ? (body && body.activate ? '연결 테스트 후 사용 켜기' : '연결 테스트') : b === 'enable' ? (body && body.enabled ? '사용 켜기' : '사용 끄기') : '설정 수정', menu: '결제 모듈(이노페이)', target: body && body.mid ? 'MID ' + String(body.mid).slice(0, 40) : '' };
    if (a === 'typography') return { action: '수정', menu: '글씨체·글자 크기', target: `제목 ${body && body.fontTitle || ''} · 본문 ${body && body.fontBody || ''} · PC ${body && body.fontScale || ''}% · 모바일 ${body && body.fontScaleMobile || ''}%` };
    if (a === 'geo') return { action: '수정', menu: 'AI 검색·GEO 최적화', target: '목표 키워드 및 페이지 메타데이터' };
    if (a === 'content') return { action: '수정', menu: '화면 콘텐츠', target: b || '' };
    if (a === 'main-sections') return { action: '수정', menu: '메인 섹션 노출', target: '섹션 순서·노출' };
    if (a === 'brochure') return { action: '수정', menu: '소개서(PPT)', target: '소개서 내용' };
    if (a === 'notify') return { action: b === 'test' ? (body && body.kind === 'sms' ? '테스트 문자 발송' : '테스트 메일 발송') : '수정', menu: '상담 알림', target: b === 'test' ? '' : '알림 설정' };
    if (a === 'retention') return { action: b === 'purge' ? '고객정보 파기' : '고객정보 내보내기(암호화)', menu: '보관기간·파기', target: `${(body && body.keys || []).length}명` };
    if (a === 'sns') {
      if (c === 'reveal') return { action: 'SNS 비밀번호 열람', menu: 'SNS 계정', target: lbl };
      if (c === 'publish' || c === 'manual') return { action: 'SNS 배포', menu: 'SNS', target: lbl };
      if (b === 'og' || b === 'image' || b === 'thumbnail') return null;
      return { action: method === 'POST' ? '등록' : method === 'DELETE' ? '삭제' : '수정', menu: b === 'accounts' ? 'SNS 계정' : 'SNS 배포', target: lbl };
    }
    if (a === 'inquiries' && c === 'log') return { action: '상담 메모', menu: '상담신청', target: lbl };
    if (a === 'inquiries' && c === 'convert') return { action: '고객 DB 등록', menu: '상담신청', target: lbl };
    if (a === 'sessions') return { action: '접속 끊기', menu: '접속 현황', target: lbl };
    if (!COL_LABEL[a]) return { action: method, menu: a, target: lbl };
    let action = method === 'POST' ? '등록' : method === 'DELETE' ? '삭제' : '수정';
    if (method === 'PUT' && body) {
      const keys = Object.keys(body).filter((k) => !['updatedAt', 'createdAt'].includes(k));
      if (keys.length === 1 && ['visible', 'active'].includes(keys[0])) action = body[keys[0]] ? '노출 켜기' : '노출 끄기';
      if (a === 'admins' && body.password) action = '수정(비밀번호 재설정)';
      if (a === 'admins' && 'perms' in body) action += ' · 권한 변경';
    }
    return { action, menu: COL_LABEL[a], target: lbl };
  }

  return { MENU_GROUPS, MENU_LABEL, ALL_PERMS, MASTER_ONLY, ALWAYS, isMaster, can, canAny, required, allowed, describe, itemLabel };
});
