/**
 * 콘텐츠 편집 스키마 + 초기 데이터
 * CONTENT_SCHEMA 에 필드를 추가하면 관리자 '화면 콘텐츠 관리'에 자동으로 입력칸이 생깁니다.
 */
const ICONS = ['receipt', 'shield', 'news', 'clock', 'car', 'flower', 'user', 'heart', 'building', 'leaf', 'check', 'phone', 'map', 'card', 'star', 'hand'];

const CONTENT_SCHEMA = [
  {
    key: 'promise', label: '3대 약속 (메인 첫 섹션)', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
      { key: 'items', label: '약속 항목', type: 'list', fields: [
        { key: 'image', label: '사진 (넣으면 사진 카드형으로 바뀝니다)', type: 'image', size: '960×600', note: '가로형 16:10 · 세 항목 모두 넣는 것을 권장' },
        { key: 'title', label: '태그 (사진 카드의 작은 꼬리표 · 아이콘형에서는 제목)', type: 'text' },
        { key: 'headline', label: '큰 제목 (사진 카드형 · 줄바꿈 가능)', type: 'textarea' },
        { key: 'desc', label: '설명', type: 'textarea' },
        { key: 'icon', label: '아이콘 (사진이 없을 때)', type: 'icon' },
      ] },
    ],
  },
  {
    key: 'intro', label: '회사소개', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
      { key: 'desc', label: '본문', type: 'textarea' },
      { key: 'image', label: '대표 이미지', type: 'image', size: '900×1035', note: '세로형 (4:4.6)' },
      { key: 'stats', label: '숫자 강조', type: 'list', fields: [
        { key: 'num', label: '숫자', type: 'text' },
        { key: 'label', label: '설명', type: 'text' },
      ] },
    ],
  },
  {
    key: 'products', label: '상품안내 섹션 문구', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
      { key: 'desc', label: '설명', type: 'textarea' },
      { key: 'note', label: '하단 안내문', type: 'textarea' },
      { key: 'extrasTitle', label: '추가품목 표 제목', type: 'text' },
      { key: 'bandTitle', label: '상단 띠 문구 (줄바꿈 가능)', type: 'textarea' },
      { key: 'bandImage', label: '상단 띠 배경 사진', type: 'image', size: '1200×600', note: '어둡게 덮어 글씨가 올라감' },
      { key: 'features', label: '특징 4가지', type: 'list', fields: [
        { key: 'image', label: '아이콘', type: 'image', free: true },
        { key: 'title', label: '제목', type: 'text' },
        { key: 'text', label: '설명 (줄바꿈 가능)', type: 'textarea' },
      ] },
      { key: 'priceLabel', label: '일반 가격 이름', type: 'text', placeholder: '비회원' },
      { key: 'memberPriceLabel', label: '회원 가격 이름', type: 'text', placeholder: '플러스회원' },
      { key: 'memberLink', label: '회원 가격 안내 링크', type: 'text', placeholder: 'page.html?p=membership' },
    ],
  },
  {
    key: 'included', label: '모든 상품 기본 포함', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
      { key: 'items', label: '포함 항목', type: 'list', fields: [
        { key: 'icon', label: '아이콘', type: 'icon' },
        { key: 'title', label: '제목', type: 'text' },
        { key: 'desc', label: '설명', type: 'textarea' },
      ] },
    ],
  },
  {
    key: 'process', label: '장례 진행 절차', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
      { key: 'steps', label: '단계', type: 'list', fields: [
        { key: 'title', label: '단계명', type: 'text' },
        { key: 'desc', label: '설명', type: 'textarea' },
      ] },
    ],
  },
  {
    key: 'services', label: '장지·법인 서비스', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
      { key: 'cards', label: '서비스 카드', type: 'list', fields: [
        { key: 'image', label: '이미지', type: 'image', size: '1200×600', note: '가로형 2:1' },
        { key: 'title', label: '제목', type: 'text' },
        { key: 'desc', label: '설명', type: 'textarea' },
        { key: 'bullets', label: '항목 (줄바꿈으로 구분)', type: 'textarea' },
        { key: 'button', label: '상담 버튼 문구', type: 'text' },
        { key: 'link', label: '자세히 보기 링크', type: 'text', placeholder: 'page.html?p=jangji' },
      ] },
    ],
  },
  {
    key: 'reviews', label: '이용후기 섹션 문구', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
    ],
  },
  {
    key: 'faq', label: '자주 묻는 질문 섹션 문구', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
    ],
  },
  {
    key: 'contact', label: '상담신청 섹션', fields: [
      { key: 'eyebrow', label: '소제목', type: 'text' },
      { key: 'title', label: '제목', type: 'textarea' },
      { key: 'desc', label: '설명', type: 'textarea' },
      { key: 'image', label: '배경 이미지', type: 'image', size: '1920×1000', note: '어둡게 덮어 글씨가 올라감' },
      { key: 'privacy', label: '개인정보 수집·이용 안내', type: 'textarea' },
      { key: 'done', label: '신청 완료 메시지', type: 'textarea' },
    ],
  },
];

const P = (category, name, detail = '', price = 0) => ({ category, name, detail, price });
const { REAL_PRODUCTS, PRODUCT_FEATURES, ABOUT_PAGE, MEMBERSHIP_PAGE } = require('./seed-3promise');
const { EVENT_POST, EVENT_POPUP, PROMO_BOARD, PROMO_MENU, applyViewFloor } = require('./seed-events');
const { MEMBERSHIP_CONFIG } = require('./seed-terms');
const HEALTHPLUS_MENUS = () => [
  { id: 'm7', parentId: '', label: '헬스플러스', type: 'page', target: 'membership', visible: true, order: 7 },
  { id: 'm7a', parentId: 'm7', label: '헬스플러스 멤버십', type: 'page', target: 'membership', visible: true, order: 1 },
  { id: 'm7b', parentId: 'm7', label: '회원가입', type: 'link', target: 'join.html', visible: true, order: 2 },
  { id: 'm7c', parentId: 'm7', label: '가입 확인하기', type: 'link', target: 'join.html?check=1', visible: true, order: 3 },
];

/* 이용후기 게시판 — 기존 3promise.com 이용후기 411건 이전분 (data/reviews-import.json) */
const REVIEW_BOARD = () => ({ id: 'brd_review', slug: 'review', name: '이용후기', description: '3일의약속과 함께한 가족들이 직접 남겨주신 이용후기입니다.', skin: 'list', perPage: 15, showOnMain: false, showDate: false, viewStart: 0, visible: true, order: 4, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
const REVIEW_POSTS = () => require('./data/reviews-import.json').map((p) => ({ ...p }));
// 메인 이용후기 카드: 실제 후기 중 최근 글
function REVIEW_HIGHLIGHTS() {
  const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  return REVIEW_POSTS().filter((p) => strip(p.content).length > 60).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6).map((p, i) => {
    const m = p.title.match(/^(.*?장례식장)\s+(\S+)\s*회원/);
    const text = strip(p.content);
    return { id: 'rev_' + p.srcId, author: m ? m[2] + ' 회원' : '이용 고객', product: '', region: m ? m[1] : '', rating: 0, title: p.title, content: text.length > 140 ? text.slice(0, 140) + '…' : text, link: 'board.html?b=review&id=' + p.id, date: p.createdAt.slice(0, 10), visible: true };
  });
}

function buildSeed(hash, initPw = 'admin1234') {
  const t = new Date().toISOString();
  const d = (offset) => new Date(Date.now() + 9 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
  const at = (offsetDays, h = 10) => new Date(Date.now() + offsetDays * 86400e3 - h * 3600e3).toISOString();

  const seedDb = {
    settings: {
      siteName: '3일의약속',
      siteUrl: 'https://www.3promise.com',
      retentionDays: 90,
      teamRates: [
        { type: '인건비', name: '의전팀장 수당', unit: '1일', price: 200000 },
        { type: '인건비', name: '부팀장 수당', unit: '1일', price: 150000 },
        { type: '인건비', name: '입관보조 수당', unit: '1회', price: 100000 },
        { type: '인건비', name: '접객도우미 수당', unit: '1일(8시간)', price: 100000 },
        { type: '차량', name: '앰뷸런스 운행', unit: '1회', price: 50000 },
        { type: '차량', name: '리무진 운행', unit: '관내 1회', price: 150000 },
        { type: '차량', name: '장의버스 운행', unit: '관내 1회', price: 300000 },
        { type: '물품', name: '제단 꽃장식 (협력업체)', unit: '1식', price: 200000 },
        { type: '물품', name: '수의·관·입관용품 원가', unit: '1식', price: 0 },
        { type: '기타', name: '교통비·식대', unit: '실비', price: 0 },
      ],
      logoText: '3일의약속',
      logoSub: '후불제상조',
      logoImage: '/img/site/logo.png',
      favicon: '/img/site/favicon.png',
      ogImage: '/img/site/og_image.jpg', ogTitle: '', ogDescription: '',
      slogan: '필요한 순간, 가장 먼저 도착하는 약속',
      phoneConsult: '1668-0331',
      phoneConsultHours: '평일 09:00~18:00 (점심 12:00~13:00)',
      phoneEmergency: '1668-0332',
      phoneEmergencyHours: '24시간 365일 긴급출동',
      company: '(주)헬스조선',
      ceo: '임호준',
      address: '서울특별시 중구 세종대로21길 30',
      bizNo: '104-81-98445',
      mailOrderNo: '중구04682호',
      fax: '',
      email: '3promise@chosun.com',
      corpEmail: 'yth@chosun.com',
      checklistOn: true, checklistUrl: '/files/3promise_funeral_checklist.pdf', checklistName: '3일의약속_장례준비_체크리스트.pdf',
      privacyOfficer: '',
      copyright: '© 3일의약속. All rights reserved.',
      seoTitle: '3일의약속 후불제상조 | 가입비 없는 정찰제 장례서비스',
      seoDescription: '가입비·선납금 없이 장례 후 정산하는 후불제상조. 언론사가 만든 투명한 정찰제, 2시간 내 의전팀장 출동, 전국 24시간 장례접수 1668-0332.',
      accentColor: '#a8834f',
      kakaoUrl: 'https://pf.kakao.com/_nhxjwT/chat',
      kakaoJsKey: '',
      kakaoRestKey: '',
      kakaoClientSecret: '',
      blogUrl: '',
      youtubeUrl: '',
    },

    content: {
      promise: {
        eyebrow: '3일의약속이 드리는 세 가지 약속',
        title: '먼저 내지 않고,\n쓴 만큼만 정직하게',
        items: [
          { icon: 'receipt', title: '후불 정산', headline: '가입비나\n선결제 없이 후결제', image: '/img/site/promise_1.jpg', desc: '가입비·월납입금·선납금이 없습니다. 장례를 모두 마친 뒤, 사용하신 항목만 정산합니다.' },
          { icon: 'shield', title: '투명한 가격', headline: '사용 항목만 정산,\n추가금 없음', image: '/img/site/promise_2.jpg', desc: '모든 품목과 인력의 가격을 미리 공개합니다. 현장에서 끼워 파는 추가 요금이 없습니다.' },
          { icon: 'news', title: '언론사의 상조', headline: '조선미디어그룹의\n검증된 시스템', image: '/img/site/promise_3.jpg', desc: '조선미디어그룹 헬스조선이 직접 운영합니다. 이름을 걸고 약속을 지킵니다.' },
        ],
      },
      intro: {
        eyebrow: 'ABOUT',
        title: '가장 어려운 순간에\n가장 먼저 곁에 서겠습니다',
        desc: '3일의약속은 장례를 미리 사두지 않아도 되는 후불제상조입니다. 큰돈을 먼저 묶어두지 않아도, 필요한 그 순간 전화 한 통이면 전문 의전팀장이 2시간 안에 도착해 장례의 처음부터 끝까지 함께합니다.\n\n정해진 가격표대로, 쓰신 만큼만. 유가족이 슬픔에만 집중하실 수 있도록 모든 과정을 투명하게 안내해 드립니다.',
        image: '/img/site/intro.jpg',
        stats: [
          { num: '2시간', label: '이내 의전팀장 출동' },
          { num: '24시간', label: '365일 장례접수' },
          { num: '0원', label: '가입비·선납금' },
          { num: '전국', label: '전담 의전팀 출동' },
        ],
      },
      products: {
        eyebrow: 'PRODUCTS',
        title: '정찰제 장례 상품',
        desc: '가족 규모와 원하시는 예우에 맞춰 선택하세요. 모든 상품은 가입 없이 장례 후 정산합니다.',
        note: '※ 표시 금액은 부가세 포함 정찰가이며, 장례식장 사용료(빈소·안치실)와 식대, 화장장·장지 비용은 이용하신 시설에 직접 지불하시는 비용으로 상품가에 포함되지 않습니다.\n※ 관외(서비스 권역 밖) 운구 시 거리에 따라 추가 비용이 발생할 수 있으며, 반드시 사전에 안내해 드립니다.',
        extrasTitle: '추가 선택 품목 정찰가',
        ...PRODUCT_FEATURES(),
      },
      included: {
        eyebrow: 'ALL INCLUSIVE',
        title: '어떤 상품을 선택하셔도\n기본으로 드립니다',
        items: [
          { icon: 'clock', title: '2시간 내 출동', desc: '연락 후 2시간 이내 전문 의전팀장이 현장에 도착합니다.' },
          { icon: 'user', title: '의전팀장 3일 상주', desc: '임종부터 발인까지 같은 팀장이 곁에서 모든 절차를 이끕니다.' },
          { icon: 'car', title: '관내 운구차량 무료', desc: '병원·자택에서 장례식장까지 관내 앰뷸런스 이송을 무료로 지원합니다.' },
          { icon: 'flower', title: '관 내부 생화 장식', desc: '고인의 마지막 길을 생화로 정성껏 장식해 드립니다.' },
          { icon: 'check', title: '입관용품 일체', desc: '명정·관보·습신·한지 등 입관에 필요한 용품을 모두 포함합니다.' },
          { icon: 'hand', title: '행정 절차 안내', desc: '사망신고, 상속·유족 지원 제도 등 장례 이후 절차까지 안내해 드립니다.' },
        ],
      },
      process: {
        eyebrow: 'PROCESS',
        title: '전화 한 통으로 시작되는\n3일의 동행',
        steps: [
          { title: '장례 접수', desc: '24시간 긴급접수 1668-0332로 연락하시면 상황을 확인하고 즉시 출동을 배정합니다.' },
          { title: '의전팀장 출동', desc: '2시간 이내 현장 도착. 고인 이송과 장례식장 선정을 도와드립니다.' },
          { title: '빈소 설치·상담', desc: '상품과 필요한 품목을 정찰 가격표로 함께 정하고 빈소를 차립니다.' },
          { title: '입관', desc: '전문 장례지도사가 예를 갖춰 염습과 입관을 진행합니다.' },
          { title: '발인·장지', desc: '운구, 화장 또는 매장, 봉안까지 마지막 길을 함께합니다.' },
          { title: '후불 정산', desc: '발인 전, 사용하신 항목만 명세서로 확인하시고 정산합니다.' },
        ],
      },
      services: {
        eyebrow: 'SERVICE',
        title: '장례 이후까지 이어지는 약속',
        cards: [
          { image: '/img/site/svc_jangji.jpg', title: '장지 서비스', desc: '봉안당·수목장·자연장 등 고인과 가족의 뜻에 맞는 안식처를 비교해 안내합니다.', bullets: '지역별 추천 공설·국립 장지 안내\n현장 답사 동행\n사용료·이용 자격 비교 상담', button: '장지 상담 신청', link: 'page.html?p=jangji' },
          { image: '/img/site/svc_corporate.jpg', title: '기업 장례복지', desc: '가입비·연회비 없이 협약만으로 임직원과 가족의 장례를 정찰가로 지원합니다.', bullets: '베이직·스탠다드·프리미엄 협약 상품\n회사 명의 근조화환·접객용품 일괄 지원\n월 일괄 정산·세금계산서·지원 리포트', button: '기업 제휴 문의', link: 'page.html?p=corporate' },
        ],
      },
      reviews: { eyebrow: 'REVIEWS', title: '3일의약속과 함께한\n가족들의 이야기' },
      faq: { eyebrow: 'FAQ', title: '자주 묻는 질문' },
      contact: {
        eyebrow: 'CONTACT',
        title: '미리 알아두면\n마음이 한결 가볍습니다',
        desc: '사전 상담은 비용이 들지 않으며, 상담 후 가입 의무도 없습니다. 남겨주시면 담당 상담사가 연락드리겠습니다.',
        image: '/img/site/contact_bg.jpg',
        privacy: '수집 항목: 성함, 연락처, 지역, 상담내용\n수집 목적: 장례 상담 및 안내\n보유 기간: 상담 완료 후 1년 (관계 법령에 따라 보존이 필요한 경우 해당 기간)\n동의를 거부하실 수 있으나, 거부 시 상담 신청이 제한됩니다.',
        done: '상담 신청이 접수되었습니다.\n담당 상담사가 곧 연락드리겠습니다.',
      },
    },



    brochure: {
      pageSlug: 'corporate',
      fileUrl: '/files/3promise_corporate_brochure.pdf',
      fileName: '임직원 기업 복지 서비스_3일의약속_1668-0331.pdf',
      pptUrl: '/files/3promise_corporate_brochure.pptx', pptName: '임직원 기업 복지 서비스_3일의약속_1668-0331.pptx',
      updatedAt: '',
      kicker: 'CORPORATE FUNERAL WELFARE',
      title: '기업 장례복지\n서비스 소개서',
      subtitle: '가입비·연회비 없이 협약만으로\n임직원과 가족의 장례를 정찰가로 지원합니다',
      company: '(주)헬스조선', brand: '3일의약속 후불제상조', footer: '3일의약속 기업 장례복지',
      overviewTitle: '기업 장례복지란?',
      overview: '임직원과 가족에게 장례가 생겼을 때, 회사가 미리 맺어둔 협약으로 장례 전 과정을 정찰가로 지원하는 복리후생 제도입니다. 실제 장례가 있을 때만 비용이 발생합니다.',
      stats: [{ num: '0원', label: '가입비' }, { num: '0원', label: '연회비 · 적립금' }, { num: '2시간', label: '이내 의전팀장 출동' }, { num: '24시간', label: '365일 장례접수' }],
      whyTitle: '왜 3일의약속인가',
      why: [
        { title: '후불 · 정찰제', desc: '선납 없이 장례 후 정산. 품목·인력 단가를 미리 공개해 인사·총무팀이 비용을 예측할 수 있습니다.' },
        { title: '언론사 운영', desc: '조선미디어그룹 헬스조선이 직접 운영해 신뢰할 수 있습니다.' },
        { title: '전국 출동', desc: '지방 사업장·지사 임직원에게도 연락 후 2시간 안에 전담 의전팀이 출동합니다.' },
        { title: '법인 정산', desc: '회사 지원분은 월 단위 일괄 정산과 세금계산서 발행, 장례 지원 내역 보고서를 제공합니다.' },
      ],
      plansTitle: '기업 장례복지 상품', planA: '베이직', planB: '스탠다드', planC: '프리미엄',
      planRows: [
        { label: '추천 대상', a: '중소기업 · 단체', b: '중견기업 (100명 이상)', c: '대기업 · 임원 · VIP' },
        { label: '가입비 / 연회비', a: '0원 / 0원', b: '0원 / 0원', c: '0원 / 0원' },
        { label: '지원 범위', a: '본인 · 배우자', b: '본인 · 배우자 · 양가 부모 · 자녀', c: '+ 조부모' },
        { label: '장례 상품 할인', a: '정찰가 5%', b: '정찰가 10%', c: '정찰가 15% · 맞춤 구성' },
        { label: '회사 명의 근조화환', a: '3단 1개', b: '3단 2개', c: '3단 3개 · 당일 배송' },
        { label: '조문 접객용품', a: '기본 50인분', b: '기본 100인분', c: '고급 200인분' },
        { label: '전담 매니저', a: '—', b: '지정', c: '전담 · 대표 조문 동행' },
        { label: '정산', a: '건별', b: '월 일괄 · 세금계산서', c: '월 일괄 · 분기 리포트' },
      ],
      suppliesTitle: '상조용품 · 근조화환 정찰가',
      supplies: [
        { item: '조문 접객용품 기본세트', comp: '50인분', price: '150,000원' }, { item: '조문 접객용품 기본세트', comp: '100인분', price: '280,000원' },
        { item: '조문 접객용품 고급세트', comp: '100인분', price: '380,000원' }, { item: '근조화환 3단', comp: '회사명 리본 · 직배송', price: '100,000원' },
        { item: '근조 바구니', comp: '회사명 리본', price: '80,000원' }, { item: '근조기 · 회사 안내판', comp: '대여', price: '무료 (스탠다드 이상)' },
      ],
      suppliesNote: '※ 실제 조건은 협약 상담에서 확정됩니다.',
      productsTitle: '임직원 적용 장례 상품 정찰가', discountLabel: '스탠다드', discountRate: 10,
      productsNote: '※ 장례식장 사용료·식대, 화장장·장지 비용은 시설에 직접 지불하는 비용으로 상품가에 포함되지 않습니다.',
      stepsTitle: '이용 절차',
      steps: [
        { title: '협약 체결', desc: '지원 범위·할인율\n정산 방식 확정' }, { title: '임직원 안내', desc: '사내 공지문·배너\n안내 카드 제공' },
        { title: '부고 접수', desc: '1668-0332로\n회사명과 함께 연락' }, { title: '출동 · 지원', desc: '의전팀장 출동\n화환·용품 배송' },
        { title: '정산 · 보고', desc: '회사 지원분\n월 일괄 정산·리포트' },
      ],
      contactTitle: '기업 제휴 문의', email: 'yth@chosun.com', tel1Label: '제휴 상담 (평일 09~18시)', tel1: '1668-0331', tel2Label: '24시간 장례접수', tel2: '1668-0332', web: 'www.3promise.com',
      contactNote: '회사명 · 임직원 수 · 담당자 연락처 · 희망 지원 범위를 보내주시면 맞춤 제안서를 드립니다.',
      coverImage: '/img/site/page_corporate.jpg', suppliesImage: '/img/site/intro.jpg', closingImage: '/img/site/hero2.jpg',
    },

    mainSections: [
      { key: 'promise', label: '3대 약속', visible: true },
      { key: 'intro', label: '회사소개', visible: true },
      { key: 'products', label: '상품안내', visible: true },
      { key: 'middleBanner', label: '중간 띠배너', visible: true },
      { key: 'included', label: '기본 포함 서비스', visible: true },
      { key: 'process', label: '장례 절차', visible: true },
      { key: 'services', label: '장지·법인', visible: true },
      { key: 'reviews', label: '이용후기', visible: true },
      { key: 'board', label: '최신 게시글', visible: true },
      { key: 'faq', label: '자주 묻는 질문', visible: true },
      { key: 'contact', label: '상담신청', visible: true },
    ],

    menus: [
      { id: 'm1', parentId: '', label: '3일의약속', type: 'section', target: 'intro', visible: true, order: 1 },
      { id: 'm1a', parentId: 'm1', label: '회사소개', type: 'page', target: 'about', visible: true, order: 1 },
      { id: 'm1b', parentId: 'm1', label: '공지사항', type: 'board', target: 'notice', visible: true, order: 2 },
      { id: 'm1c', parentId: 'm1', label: '언론홍보', type: 'board', target: 'press', visible: false, order: 3 },
      PROMO_MENU(),
      { id: 'm2', parentId: '', label: '상품안내', type: 'section', target: 'products', visible: true, order: 2 },
      { id: 'm2a', parentId: 'm2', label: '장례 상품', type: 'section', target: 'products', visible: true, order: 1 },
      { id: 'm2b', parentId: 'm2', label: '추가품목 정찰가', type: 'section', target: 'extras', visible: true, order: 2 },
      { id: 'm2c', parentId: 'm2', label: '기본 포함 서비스', type: 'section', target: 'included', visible: true, order: 3 },
      { id: 'm3', parentId: '', label: '장례절차', type: 'section', target: 'process', visible: true, order: 3 },
      { id: 'm4', parentId: '', label: '장지·법인', type: 'section', target: 'services', visible: true, order: 4 },
      { id: 'm4a', parentId: 'm4', label: '장지 서비스', type: 'page', target: 'jangji', visible: true, order: 1 },
      { id: 'm4b', parentId: 'm4', label: '기업 장례복지', type: 'page', target: 'corporate', visible: true, order: 2 },
      { id: 'm5', parentId: '', label: '이용후기', type: 'board', target: 'review', visible: true, order: 5 },
      { id: 'm6', parentId: '', label: '고객센터', type: 'section', target: 'faq', visible: true, order: 6 },
      { id: 'm6a', parentId: 'm6', label: '자주 묻는 질문', type: 'section', target: 'faq', visible: true, order: 1 },
      { id: 'm6b', parentId: 'm6', label: '상담 신청', type: 'section', target: 'contact', visible: true, order: 2 },
      { id: 'm6c', parentId: 'm6', label: '장례 정보', type: 'board', target: 'guide', visible: true, order: 3 },
      ...HEALTHPLUS_MENUS(),
    ],

    boards: [
      { id: 'brd_notice', slug: 'notice', name: '공지사항', description: '3일의약속의 새로운 소식을 알려드립니다.', skin: 'list', perPage: 10, showOnMain: true, showDate: true, viewStart: 0, visible: true, order: 1, createdAt: t, updatedAt: t },
      { id: 'brd_press', slug: 'press', name: '언론홍보', description: '언론에 소개된 3일의약속', skin: 'gallery', perPage: 9, showOnMain: false, showDate: true, viewStart: 0, visible: false, order: 2, createdAt: t, updatedAt: t },
      PROMO_BOARD(),
      { id: 'brd_guide', slug: 'guide', name: '장례 정보', description: '알아두면 도움이 되는 장례 상식', skin: 'gallery', perPage: 9, showOnMain: true, showDate: false, viewStart: 689, visible: true, order: 3, createdAt: t, updatedAt: t },
      REVIEW_BOARD(),
    ],

    posts: [
      EVENT_POST(t),
      { id: 'pst_1', boardId: 'brd_notice', title: '3일의약속 홈페이지 리뉴얼 오픈 안내', content: '<p>안녕하세요, 3일의약속입니다.</p><p>정찰 가격표와 상품 구성을 더 쉽게 확인하실 수 있도록 홈페이지를 새롭게 단장했습니다.</p><ul><li>상품별 구성품 상세 공개</li><li>추가 품목 정찰가 공개</li><li>온라인 사전 상담 신청</li></ul><p>앞으로도 투명한 장례 서비스로 보답하겠습니다.</p>', thumbnail: '', author: '관리자', isNotice: true, visible: true, views: 0, createdAt: t, updatedAt: t },
      { id: 'pst_2', boardId: 'brd_guide', title: '임종 직후 가장 먼저 해야 할 일 5가지', content: '<p><img src="/img/site/post_guide1.jpg" alt="헌화하는 모습" style="width:100%"></p><h3>1. 장례접수 연락</h3><p>24시간 장례접수(1668-0332)로 연락하시면 의전팀장이 출동합니다.</p><h3>2. 사망진단서 발급</h3><p>병원에서 임종하신 경우 담당 의사에게, 자택이라면 119 또는 지정 병원을 통해 발급받습니다. 최소 5~10부를 준비하세요.</p><h3>3. 장례식장 결정</h3><p>예상 조문객 수와 위치를 고려해 정합니다.</p><h3>4. 부고 알림</h3><p>가족·친지에게 장례식장과 발인 일시를 알립니다.</p><h3>5. 장지 방식 결정</h3><p>화장·매장, 봉안당·수목장 등 고인의 뜻을 확인합니다.</p>', thumbnail: '/img/site/post_guide1.jpg', author: '관리자', isNotice: false, visible: true, views: 712, createdAt: t, updatedAt: t },
      { id: 'pst_3', boardId: 'brd_guide', title: '봉안당과 수목장, 무엇이 다를까요?', content: '<p><img src="/img/site/post_guide2.jpg" alt="봉안당 내부" style="width:100%"></p><p>봉안당은 실내 시설에 유골함을 모시는 방식이고, 수목장은 나무 아래 유골을 묻는 자연장의 한 형태입니다.</p><table><tbody><tr><th>구분</th><th>봉안당</th><th>수목장</th></tr><tr><td>장소</td><td>실내 봉안시설</td><td>수목장림</td></tr><tr><td>관리</td><td>시설 관리</td><td>자연 상태</td></tr></tbody></table>', thumbnail: '/img/site/post_guide2.jpg', author: '관리자', isNotice: false, visible: true, views: 846, createdAt: t, updatedAt: t },
      ...REVIEW_POSTS(),
    ],

    pages: [
      ABOUT_PAGE(),
      MEMBERSHIP_PAGE(),
      { id: 'pg_privacy', slug: 'privacy', title: '개인정보처리방침', subtitle: '', heroImage: '', hideCta: true, content: '<p>(주)헬스조선(이하 회사)은 개인정보 보호법에 따라 이용자의 개인정보를 보호하고 이와 관련한 고충을 신속하게 처리하기 위하여 다음과 같이 개인정보처리방침을 수립·공개합니다.</p><h3>1. 수집하는 개인정보 항목</h3><p>성함, 연락처, 지역, 상담 내용</p><h3>2. 수집 및 이용 목적</h3><p>장례 상담 및 서비스 제공</p><h3>3. 보유 및 이용 기간</h3><p>상담 완료 후 1년. 관계 법령에 따라 보존할 필요가 있는 경우 해당 기간 동안 보관합니다.</p><p>※ 관리자 &gt; 페이지 관리에서 회사의 실제 방침으로 교체해 주세요.</p>', visible: true, createdAt: t, updatedAt: t },
      { id: 'pg_terms', slug: 'terms', title: '이용약관', subtitle: '', heroImage: '', hideCta: true, content: '<p>관리자 &gt; 페이지 관리에서 이용약관 내용을 입력해 주세요.</p>', visible: true, createdAt: t, updatedAt: t },
      { id: 'pg_jangji', slug: 'jangji', title: '장지 서비스', subtitle: '지역별 추천 장지와 방식 비교, 답사부터 안치까지 함께합니다', heroImage: '/img/site/page_jangji.jpg', heroStyle: 'gold', shareButton: true, content: "<h2>장지, 이렇게 고르세요</h2><table><tbody><tr><th>방식</th><th>특징</th><th>이런 분께</th></tr><tr><td>봉안당</td><td>실내 시설에 유골함을 모심. 날씨와 관계없이 참배 가능</td><td>자주 찾아뵙고 싶은 가족</td></tr><tr><td>자연장 (잔디·화초)</td><td>골분을 잔디·화초 아래 묻음. 비용이 비교적 낮고 관리 부담이 적음</td><td>간소하고 자연친화적인 장례를 원하는 분</td></tr><tr><td>수목장</td><td>골분을 나무 아래 묻음. 가족목·공동목으로 나뉨</td><td>숲에서 쉬기를 바라는 고인</td></tr></tbody></table><p>※ 자연장은 한 번 안장하면 유골을 돌려받거나 옮길 수 없는 방식이 일반적입니다. 가족과 충분히 상의해 결정하세요.</p><h2>지역별 추천 장지 (공설·국립 시설)</h2><p>이용 자격(관내 거주 등)·사용료·잔여 기수는 시설마다 다르고 수시로 바뀝니다. 상담 시 최신 정보로 다시 확인해 안내해 드립니다.</p><table><tbody><tr><th>권역</th><th>장지</th><th>운영</th><th>안장 방식</th><th>위치</th><th>참고</th></tr><tr><td>서울</td><td>서울시립 용미리 묘지 자연장지</td><td>서울시설공단</td><td>자연장 (수목형·정원형·잔디)</td><td>경기 파주시 광탄면 용미리</td><td>서울시립 봉안당은 2022년 이후 일반인 신규 봉안 중단 → 자연장 위주 상담</td></tr><tr><td>서울</td><td>서울시립승화원</td><td>서울시설공단</td><td>화장 · 유택동산(산골)</td><td>경기 고양시 덕양구 통일로 504</td><td>서울 서북권 화장</td></tr><tr><td>서울</td><td>서울추모공원</td><td>서울시설공단</td><td>화장 · 유택동산(산골)</td><td>서울 서초구 양재대로12길 74</td><td>서울 동남권 화장</td></tr><tr><td>경기 남부</td><td>용인 평온의숲</td><td>용인시</td><td>화장 · 봉안당 · 자연장 · 장례식장</td><td>경기 용인시 처인구 이동읍 어비리</td><td>장례부터 안장까지 한곳에서</td></tr><tr><td>경기 남부</td><td>수원 연화장</td><td>수원시</td><td>화장 · 봉안</td><td>경기 수원시 영통구</td><td>수원시민 우대</td></tr><tr><td>경기 서남부</td><td>함백산추모공원</td><td>화성시 등 6개 시 공동</td><td>화장</td><td>경기 화성시 매송면</td><td>화성·안양·부천·안산·광명·시흥 공동 이용</td></tr><tr><td>경기 동부</td><td>국립하늘숲추모원</td><td>산림청 (국립)</td><td>수목장 (가족목·공동목)</td><td>경기 양평군 양동면</td><td>국내 첫 국립 수목장림</td></tr><tr><td>인천</td><td>인천가족공원</td><td>인천시</td><td>화장 · 봉안당·봉안담 · 자연장(수목·잔디)</td><td>인천 부평구 평온로 61</td><td>도심형 대규모 종합 장사시설</td></tr><tr><td>세종·충청</td><td>세종 은하수공원</td><td>세종시</td><td>화장 · 봉안당 · 자연장 · 장례식장</td><td>세종 정안세종로 1527</td><td>공원형 종합 장사시설</td></tr><tr><td>충남</td><td>국립 기억의숲</td><td>산림청 (국립)</td><td>수목장</td><td>충남 보령시</td><td>제2 국립 수목장림</td></tr><tr><td>대전</td><td>대전추모공원</td><td>대전시설관리공단</td><td>봉안 · 자연장</td><td>대전 서구 상보안윗길 160</td><td>화장은 대전 정수원 이용</td></tr><tr><td>광주</td><td>광주 영락공원</td><td>광주시</td><td>매장 · 봉안당 · 자연장</td><td>광주 북구 효령동</td><td>자연장 확충 진행 중</td></tr><tr><td>울산</td><td>울산하늘공원</td><td>울산시설공단</td><td>화장 · 봉안 · 자연장</td><td>울산 울주군 삼동면 보삼길 550</td><td>울산 종합 장사시설</td></tr></tbody></table><p>부산·대구·경상·전라·강원·제주 지역과 사설 봉안당·수목장도 지역과 예산에 맞춰 비교해 안내해 드립니다.</p><h2>3일의약속 장지 서비스</h2><ul><li>장지 비교 상담 (무료)</li><li>현장 답사 동행</li><li>분양·사용 계약 및 안치 절차 대행</li><li>개장(이장)·화장 연계</li></ul><p>장지 상담: 1668-0331</p>", visible: true, createdAt: t, updatedAt: t },
      { id: 'pg_corp', slug: 'corporate', title: '기업 장례복지', subtitle: '가입비·연회비 없이 협약만으로, 임직원과 가족의 장례를 지원합니다', heroImage: '/img/site/page_corporate.jpg', heroStyle: 'black', shareButton: true, downloadUrl: '/files/3promise_corporate_brochure.pdf', downloadName: '임직원 기업 복지 서비스_3일의약속_1668-0331.pdf', downloadLabel: '소개서 다운받기', content: "<h2>기업 장례복지란?</h2><p>임직원과 가족에게 장례가 생겼을 때, 회사가 미리 맺어둔 협약으로 <b>장례 전 과정을 정찰가로 지원</b>하는 복리후생 제도입니다. 3일의약속 기업 장례복지는 <b>가입비·연회비·적립금이 없습니다.</b> 협약만 체결하면 바로 적용되고, 실제 장례가 있을 때만 비용이 발생합니다.</p><h2>왜 3일의약속인가</h2><table><tbody><tr><th>후불·정찰제</th><td>선납 없이 장례 후 정산. 모든 품목과 인력 단가를 미리 공개해 인사·총무팀이 비용을 예측할 수 있습니다.</td></tr><tr><th>언론사 운영</th><td>조선미디어그룹 헬스조선이 직접 운영해 신뢰할 수 있습니다.</td></tr><tr><th>전국 출동</th><td>지방 사업장·지사 임직원에게도 연락 후 2시간 안에 전담 의전팀이 출동합니다.</td></tr><tr><th>법인 정산</th><td>회사 지원분은 월 단위 일괄 정산과 세금계산서 발행, 장례 지원 내역 보고서를 제공합니다.</td></tr></tbody></table><h2>기업 장례복지 상품</h2><p>회사 규모와 복지 정책에 맞춰 조정할 수 있는 구성입니다. 실제 조건은 협약 상담에서 정합니다.</p><table><tbody><tr><th>구분</th><th>베이직</th><th>스탠다드</th><th>프리미엄</th></tr><tr><td>추천 대상</td><td>중소기업 · 단체</td><td>중견기업 (임직원 100명 이상)</td><td>대기업 · 임원 · VIP</td></tr><tr><td>가입비 / 연회비</td><td>0원 / 0원</td><td>0원 / 0원</td><td>0원 / 0원</td></tr><tr><td>지원 범위</td><td>임직원 본인·배우자</td><td>본인·배우자·양가 부모·자녀</td><td>본인·배우자·양가 부모·자녀·조부모</td></tr><tr><td>장례 상품 할인</td><td>정찰가 5% 할인</td><td>정찰가 10% 할인</td><td>정찰가 15% 할인 · 맞춤 구성</td></tr><tr><td>회사 명의 근조화환</td><td>3단 1개</td><td>3단 2개</td><td>3단 3개 · 전국 당일 배송</td></tr><tr><td>조문 접객용품</td><td>기본세트 50인분</td><td>기본세트 100인분</td><td>고급세트 200인분</td></tr><tr><td>근조기 · 회사 안내판</td><td>—</td><td>제공</td><td>제공</td></tr><tr><td>전담 매니저</td><td>—</td><td>지정</td><td>전담 · 회사 대표 조문 동행 안내</td></tr><tr><td>정산 방식</td><td>건별 정산</td><td>월 일괄 정산 · 세금계산서</td><td>월 일괄 정산 · 분기 리포트</td></tr><tr><td>회사장 · 사회장</td><td>—</td><td>—</td><td>별도 견적</td></tr></tbody></table><h2>기업 상조용품 · 근조화환 정찰가</h2><table><tbody><tr><th>품목</th><th>구성</th><th>정찰가</th></tr><tr><td>조문 접객용품 기본세트</td><td>일회용 식기·컵·수저·테이블보 (50인분)</td><td>150,000원</td></tr><tr><td>조문 접객용품 기본세트</td><td>100인분</td><td>280,000원</td></tr><tr><td>조문 접객용품 고급세트</td><td>고급 식기·물티슈·위생용품 포함 (100인분)</td><td>380,000원</td></tr><tr><td>근조화환 3단</td><td>회사명 리본 · 장례식장 직배송</td><td>100,000원</td></tr><tr><td>근조 바구니</td><td>회사명 리본</td><td>80,000원</td></tr><tr><td>근조기 · 회사 안내판</td><td>대여</td><td>무료 (스탠다드 이상)</td></tr></tbody></table><h2>이용 절차</h2><ol><li><b>협약 체결</b> — 지원 범위·할인율·정산 방식 확정 (가입비 없음)</li><li><b>임직원 안내</b> — 사내 공지문·인트라넷 배너·안내 카드 제공</li><li><b>부고 접수</b> — 임직원이 24시간 장례접수(1668-0332)로 회사명과 함께 연락</li><li><b>출동·지원</b> — 의전팀장 출동, 근조화환·접객용품·근조기 배송</li><li><b>정산·보고</b> — 유가족 부담분은 장례 후 정산, 회사 지원분은 월 일괄 정산</li></ol><h2>서비스 소개서</h2><p>기업 장례복지 상품·정찰가·이용 절차를 정리한 소개서입니다. 사내 검토용으로 내려받아 활용하세요.</p><p><a class=\"dl-link\" data-brochure href=\"files/3promise_corporate_brochure.pdf\" download=\"임직원 기업 복지 서비스_3일의약속_1668-0331.pdf\">소개서 다운받기</a></p><h2>기업 제휴 문의</h2><table><tbody><tr><th>담당 이메일</th><td><a href=\"mailto:yth@chosun.com?subject=%5B%EA%B8%B0%EC%97%85%20%EC%A0%9C%ED%9C%B4%20%EB%AC%B8%EC%9D%98%5D\">yth@chosun.com</a></td></tr><tr><th>전화</th><td>1668-0331 (평일 09:00~18:00)</td></tr><tr><th>보내주실 내용</th><td>회사명 · 임직원 수 · 담당자 연락처 · 희망 지원 범위</td></tr></tbody></table><blockquote>※ 실제 조건은 기업 협약 상담을 통해 확정됩니다.</blockquote>", visible: true, createdAt: t, updatedAt: t },
    ],

    banners: [
      { id: 'ban_main1', position: 'main', title: '필요한 순간,\n가장 먼저 도착하는 약속', subtitle: '가입비·선납금 0원. 장례를 마친 뒤 쓰신 만큼만 정산하는 후불제상조', image: '/img/site/hero1.jpg', mobileImage: '/img/site/hero1_m.jpg', buttonText: '상품 보기', buttonLink: '#products', button2Text: '무료 상담 신청', button2Link: '#contact', textAlign: 'left', theme: 'light', active: true, startDate: '', endDate: '', order: 1 },
      { id: 'ban_main2', position: 'main', title: '현장에서 바뀌지 않는\n정찰 가격', subtitle: '모든 품목과 인력의 가격을 미리 공개합니다. 추가 요금은 반드시 먼저 안내합니다.', image: '/img/site/hero2.jpg', mobileImage: '/img/site/hero2_m.jpg', buttonText: '가격표 확인', buttonLink: '#products', button2Text: '', button2Link: '', textAlign: 'left', theme: 'dark', active: true, startDate: '', endDate: '', order: 2 },
      { id: 'ban_main3', position: 'main', title: '연락 후 2시간,\n의전팀장이 곁에 섭니다', subtitle: '전국 어디서나 24시간 장례접수 1668-0332', image: '/img/site/hero3.jpg', mobileImage: '/img/site/hero3_m.jpg', buttonText: '긴급 장례접수', buttonLink: 'tel:1668-0332', button2Text: '', button2Link: '', textAlign: 'left', theme: 'dark', active: true, startDate: '', endDate: '', order: 3 },
      { id: 'ban_top1', position: 'top', title: '장례 준비 체크리스트(PDF)를 무료로 드립니다.', subtitle: '', image: '', buttonText: '무료 받기', buttonLink: '#checklist', bgColor: '#f7f7f7', textColor: '#1b2425', active: true, startDate: '', endDate: '', order: 1 },
      { id: 'ban_mid1', position: 'middle', title: '부모님 장례, 미리 상담만 받아도 비용이 달라집니다', subtitle: '전문 상담사가 상황에 맞는 상품과 예상 비용을 안내해 드립니다.', image: '/img/site/band_mid.jpg', buttonText: '무료 사전상담', buttonLink: '#contact', bgColor: '#1e1f1f', textColor: '#ffffff', active: true, startDate: '', endDate: '', order: 1 },
    ],

    popups: [
      EVENT_POPUP(),
      { id: 'pop_1', title: '홈페이지 리뉴얼 안내', content: '3일의약속 홈페이지가 새롭게 바뀌었습니다.\n정찰 가격표와 상품 구성을 한눈에 확인하세요.', image: '', link: '#products', linkText: '상품 보러가기', width: 400, positionX: 40, positionY: 420, device: 'all', active: false, startDate: '', endDate: '', order: 1 },
    ],

    products: REAL_PRODUCTS(),

    extras: [
      { id: 'ext_1', category: '의전인력', name: '접객도우미 추가', unit: '1인 1일(8시간)', price: 130000, visible: true, order: 1 },
      { id: 'ext_2', category: '의전인력', name: '입관보조 추가', unit: '1인', price: 150000, visible: true, order: 2 },
      { id: 'ext_3', category: '장의차량', name: '장의버스 추가 (45인승)', unit: '관내 왕복 1대', price: 450000, visible: true, order: 3 },
      { id: 'ext_4', category: '장의차량', name: '관외 운구 거리 추가', unit: '10km당', price: 20000, visible: true, order: 4 },
      { id: 'ext_5', category: '수의·관', name: '수의 등급 변경', unit: '삼베 → 최고급 손수의', price: 600000, visible: true, order: 5 },
      { id: 'ext_6', category: '장식', name: '제단 생화 장식 업그레이드', unit: '기본형 → 고급형', price: 500000, visible: true, order: 6 },
      { id: 'ext_7', category: '장례용품', name: '고급 진공 유골함', unit: '1개', price: 350000, visible: true, order: 7 },
      { id: 'ext_8', category: '장례용품', name: '근조화환 (3단)', unit: '1개', price: 100000, visible: true, order: 8 },
      { id: 'ext_9', category: '상복', name: '상복 추가 대여', unit: '1벌', price: 20000, visible: true, order: 9 },
      { id: 'ext_10', category: '장례용품', name: '영정사진 액자', unit: '1개', price: 80000, visible: true, order: 10 },
    ],

    reviews: REVIEW_HIGHLIGHTS(),
    membership: MEMBERSHIP_CONFIG(),
    members: [
      // 샘플: 플러스회원 (상담신청 Q-SAMPLE-0004 와 같은 번호 → 상담 목록에 "플러스회원"으로 보임)
      { id: 'mem_s1', no: 'HP-SAMPLE-01', name: '최미영', phone: '010-0000-4444', birth: '1962-05-10', gender: '여', email: '', zip: '', address: '서울 송파구 (샘플)', addressDetail: '', status: '정상', fee: 100000, payMethod: '카드', paidAt: at(-30), usedCount: 0, marketing: false, memo: '샘플 데이터', seen: true, createdAt: at(-30), updatedAt: at(-30) },
    ],
    memberOrders: [],

    faqs: [
      { id: 'faq_1', category: '후불제', question: '정말 가입비나 선납금이 전혀 없나요?', answer: '네. 3일의약속은 가입비·월 납입금·선납금이 없습니다. 장례가 필요할 때 연락 주시면 되고, 비용은 장례를 마친 뒤(발인 전) 사용하신 항목만 정산합니다.', visible: true, order: 1 },
      { id: 'faq_2', category: '비용', question: '상품 가격 외에 어떤 비용이 더 드나요?', answer: '장례식장 시설 사용료(빈소·안치실), 조문객 식대, 화장장·장지 비용은 해당 시설에 직접 지불하시는 비용으로 상품가에 포함되지 않습니다. 그 외 추가 품목은 모두 정찰 가격표대로이며 반드시 사전에 안내하고 동의를 받습니다.', visible: true, order: 2 },
      { id: 'faq_3', category: '비용', question: '정산은 언제, 어떻게 하나요?', answer: '발인 전, 사용 항목이 적힌 명세서를 확인하신 뒤 정산합니다. 계좌이체와 신용카드 결제가 모두 가능합니다.', visible: true, order: 3 },
      { id: 'faq_4', category: '서비스', question: '지방에서도 이용할 수 있나요?', answer: '전국 어디서나 이용 가능합니다. 연락 후 2시간 이내 전담 의전팀이 출동합니다. 도서·산간 지역은 도착 시간이 다소 달라질 수 있습니다.', visible: true, order: 4 },
      { id: 'faq_5', category: '서비스', question: '임종이 임박했을 때는 어떻게 해야 하나요?', answer: '24시간 장례접수 1668-0332로 연락 주세요. 임종 전이라도 상담사가 준비할 사항과 장례식장 선정을 미리 도와드립니다.', visible: true, order: 5 },
      { id: 'faq_6', category: '서비스', question: '장례식장은 직접 고를 수 있나요?', answer: '네. 원하시는 장례식장 어디든 진행 가능합니다. 정하지 못하셨다면 지역, 예상 조문객 수, 예산에 맞춰 추천해 드립니다.', visible: true, order: 6 },
      { id: 'faq_7', category: '상품', question: '상품 구성을 바꿀 수 있나요?', answer: '가능합니다. 필요 없는 품목은 빼고, 필요한 품목은 정찰가로 추가할 수 있습니다. 의전팀장이 현장에서 함께 조정해 드립니다.', visible: true, order: 7 },
      { id: 'faq_8', category: '상품', question: '기존 선불 상조에 가입되어 있는데 함께 쓸 수 있나요?', answer: '기존 상조 상품의 해약·이관 여부와 관계없이 상담해 드립니다. 상황에 따라 유리한 방법을 비교해 안내해 드립니다.', visible: true, order: 8 },
    ],

    notices: [
      { id: 'ntc_1', type: '공지', title: '홈페이지 리뉴얼 오픈 안내', content: '3일의약속 홈페이지가 새롭게 단장했습니다.', link: '', date: d(0), visible: true },
    ],

    inquiries: [
      { id: 'inq_s1', no: 'Q-SAMPLE-0001', name: '홍길동', phone: '010-0000-1111', type: '사전상담', product: '존엄한 380', region: '서울 마포구', message: '어머님 연세가 많으셔서 미리 상담받고 싶습니다. (샘플 데이터)', source: '홈페이지', status: '접수', manager: '', logs: [], createdAt: at(0, 2), updatedAt: at(0, 2) },
      { id: 'inq_s2', no: 'Q-SAMPLE-0002', name: '김영희', phone: '010-0000-2222', type: '긴급접수', product: '', region: '경기 성남시', message: '샘플 데이터', source: '전화', status: '장례중', manager: '최팀장', logs: [{ at: at(1, 3), by: '관리자', text: '의전팀장 출동 배정 (샘플)' }], createdAt: at(1, 4), updatedAt: at(1, 3) },
      { id: 'inq_s3', partnerId: 'par_s1', no: 'Q-SAMPLE-0003', name: '이철수', phone: '010-0000-3333', type: '법인제휴', product: '', region: '서울 중구', message: '임직원 복지 제휴 문의 (샘플 데이터)', source: '홈페이지', status: '상담중', manager: '김상담', logs: [], createdAt: at(3), updatedAt: at(3) },
      { id: 'inq_s4', no: 'Q-SAMPLE-0004', name: '최미영', phone: '010-0000-4444', type: '사전상담', category: '플러스회원', product: '정직한 259', region: '서울 송파구', message: '플러스회원 할인이 장례 때 바로 적용되는지 문의 (샘플 데이터)', source: '홈페이지', status: '접수', manager: '', logs: [], createdAt: at(0, 1), updatedAt: at(0, 1) },
    ],

    partners: [
      { id: 'par_s1', no: 'CP0001', name: '㈜샘플산업', bizType: '제조업', contactName: '이철수', contactDept: '인사팀 과장', contactPhone: '010-0000-3333', contactEmail: '', status: '제휴중', benefit: '임직원·가족 장례비 10% 할인 (샘플)', terms: '임직원 복지 제휴 (샘플 데이터)', startDate: '2026-03-16', endDate: '2027-03-15', memo: '', inquiryIds: ['inq_s3'], logs: [{ at: '2026-12-26T03:40:00.000Z', by: '김상담', text: '제휴 조건 안내 메일 보냄 (샘플)' }], createdAt: '2026-12-26T03:30:00.000Z', updatedAt: '2026-12-26T03:40:00.000Z' },
    ],

    customers: [
      { id: 'cus_s1', no: 'C00001', name: '김영희', phone: '010-0000-2222', phone2: '', email: '', address: '경기 성남시', grade: '일반', source: '전화', interest: '존엄한 380', status: '장례중', memo: '샘플 고객', tags: '', createdAt: t, updatedAt: t },
    ],

    // 샘플: 종이 「상조서비스 비용정산서」 3장과 같은 구조·금액 (이름·번호는 가상)
    funerals: [
      { id: 'fun_s1', no: 'F-SAMPLE-001', customerId: 'cus_s1', memberName: '김영희', memberPhone: '010-0000-2222', memberGrade: '노란우산', productId: 'prd_259', productName: '정직한 259',
        deceased: '안○○', relation: '빙부상', funeralHall: '○○성모병원 장례식장', hallRoom: '5', staffId: 'stf_1', staffName: '최정훈', staffTeam: '서울남부 1팀', startDate: '2025-04-09', endDate: '2025-04-12', status: '완료',
        chiefMourner: '안○○', chiefPhone: '010-0000-2223',
        services: { 관: ['오동나무1.0치(화장)'], 수의: ['사용'], 유골함: ['변경'], '상복.남': '4', '상복.여': '5', 빈소용품: ['빈소용품 일체'], 입관용품: ['입관용품 일체'], 꽃관장식: ['관내 꽃장식'], 장례지도사: ['3일간 1명/입관시 2명'], '접객도우미.기본': '4', '접객도우미.추가': '2', 버스: ['왕복200km'], 엠블런스: ['관내제공'], 제단장식: ['지원금10만원'], 헌화꽃: ['미지원'] },
        baseAmount: 2440000,
        extraItems2: [{ name: '특관', price: 200000, detail: '특관 사용' }, { name: '리무진', price: 500000, detail: '' }, { name: '유골함', price: 500000, detail: '황토송학' }, { name: '상복', price: 270000, detail: '남상복 4세트 · 여상복 1벌' }, { name: '도우미 2인', price: 200000, detail: '1명당 100,000원' }],
        discountItems: [{ name: '제단지원금', price: 100000, detail: '상품가 공제' }],
        totalAmount: 4010000, payMethod: '카드', paidAmount: 4010000, payStatus: '완납', cashReceipt: '', payPromiseDate: '2025-04-11',
        feeType: '비율', feeValue: 15, fee: 601500, payout: 3408500, payoutStatus: '지급완료', payoutDate: '2025-04-15', teamItems: [], memo: '샘플 데이터', createdAt: t, updatedAt: t },
      { id: 'fun_s2', no: 'F-SAMPLE-002', memberName: '오○○', memberPhone: '010-0000-4509', memberGrade: '플러스회원', productId: 'prd_259', productName: '정직한 259',
        deceased: '박○○', relation: '빙부상', funeralHall: '서울○○병원 장례식장', hallRoom: '35', staffId: 'stf_2', staffName: '박수진', staffTeam: '서울북부 1팀', startDate: '2025-05-16', endDate: '2025-05-18', status: '완료',
        chiefMourner: '박○○', chiefPhone: '010-0000-4510',
        services: { 관: ['오동나무1.0치(화장)'], 수의: ['변경'], 유골함: ['변경'], '상복.남': '2', '상복.여': '3', 빈소용품: ['빈소용품 일체'], 입관용품: ['입관용품 일체'], 꽃관장식: ['관내 꽃장식'], 장례지도사: ['3일간 1명/입관시 2명'], '접객도우미.기본': '4', 버스: ['왕복200km'], 엠블런스: ['관내제공'], 제단장식: ['지원금10만원'] },
        baseAmount: 2590000,
        extraItems2: [{ name: '제단꽃장식', price: 1800000, detail: '제단꽃장식 업그레이드' }, { name: '유골함', price: 500000, detail: '이중진공함 업그레이드' }, { name: '한지수의', price: 800000, detail: '한지수의 업그레이드' }, { name: '도우미', price: 100000, detail: '도우미 1인 추가 (8시간)' }, { name: '거리추가(버스)', price: 100000, detail: '200km + 50km' }],
        discountItems: [{ name: '제단지원금', price: 100000, detail: '제단장식 10만원 공제' }, { name: '회원할인', price: 150000, detail: '플러스회원' }],
        totalAmount: 5640000, payMethod: '현금', paidAmount: 5640000, payStatus: '완납', cashReceipt: '발행', receiptName: '박○○', receiptNo: '010-0000-4510', payPromiseDate: '2025-05-18',
        feeType: '정액', feeValue: 500000, fee: 500000, payout: 5140000, payoutStatus: '미지급', teamItems: [], memo: '샘플 데이터', createdAt: t, updatedAt: t },
      { id: 'fun_s3', no: 'F-SAMPLE-003', memberName: '안○○', memberPhone: '010-0000-1790', memberGrade: '플러스회원', productId: 'prd_259', productName: '정직한 259',
        deceased: '정○○', relation: '장모', funeralHall: '○○세브란스 장례식장', hallRoom: '17', staffId: 'stf_3', staffName: '정민호', staffTeam: '인천 1팀', startDate: '2025-04-02', endDate: '2025-04-04', status: '완료',
        chiefMourner: '안○○', chiefPhone: '010-0000-1790',
        services: { 관: ['오동나무1.0치(화장)'], 수의: ['사용안함'], 유골함: ['변경'], '상복.남': '7', '상복.여': '10', 빈소용품: ['빈소용품 일체'], 입관용품: ['입관용품 일체'], 꽃관장식: ['관내 꽃장식'], 장례지도사: ['3일간 1명/입관시 2명'], '접객도우미.기본': '4', '접객도우미.추가': '2', 버스: ['왕복200km'], 리무진: ['미지원'], 엠블런스: ['관내제공'], 헌화꽃: ['미지원'] },
        baseAmount: 2440000,
        extraItems2: [{ name: '관리사 2명', price: 200000, detail: '' }, { name: '유골함', price: 840000, detail: '1,050,000 (20% 할인)' }, { name: '남상복 3벌', price: 180000, detail: '' }, { name: '여상복 5벌', price: 150000, detail: '' }],
        discountItems: [{ name: '제단지원금', price: 100000, detail: '' }, { name: '지장수의', price: 100000, detail: '수의 미사용' }],
        totalAmount: 3610000, payMethod: '계좌이체', paidAmount: 3610000, payStatus: '완납', cashReceipt: '발행', receiptName: '안○○', receiptNo: '010-0000-1790', payPromiseDate: '2025-04-03',
        feeType: '비율', feeValue: 12, fee: 433200, payout: 3176800, payoutStatus: '미지급', teamItems: [], memo: '샘플 데이터', createdAt: t, updatedAt: t },
    ],

    staff: [
      { id: 'stf_1', teamName: '서울남부 1팀', name: '최정훈', role: '의전팀장', phone: '010-0000-9001', regions: ['서울', '경기도'], license: '장례지도사 1급', status: '대기', defaultFeeType: '비율', defaultFeeValue: 15, bank: '샘플은행', bankAccount: '000-0000-0001', accountHolder: '최정훈', memo: '', createdAt: t, updatedAt: t },
      { id: 'stf_2', teamName: '서울북부 1팀', name: '박수진', role: '의전팀장', phone: '010-0000-9002', regions: ['서울', '경기도'], license: '장례지도사', status: '대기', defaultFeeType: '정액', defaultFeeValue: 500000, bank: '샘플은행', bankAccount: '000-0000-0002', accountHolder: '박수진', memo: '', createdAt: t, updatedAt: t },
      { id: 'stf_3', teamName: '인천 1팀', name: '정민호', role: '의전팀장', phone: '010-0000-9003', regions: ['인천', '경기도'], license: '장례지도사', status: '대기', defaultFeeType: '비율', defaultFeeValue: 12, bank: '샘플은행', bankAccount: '000-0000-0003', accountHolder: '정민호', memo: '', createdAt: t, updatedAt: t },
    ],

    admins: [
      { id: 'adm_root', username: 'admin', password: hash(initPw), name: '마스터', role: 'super', active: true, mustChange: true, createdAt: t, updatedAt: t },
    ],
  };
  applyViewFloor(seedDb); // 게시판별 시작 조회수
  return seedDb;
}

module.exports = { CONTENT_SCHEMA, ICONS, buildSeed, REVIEW_BOARD, REVIEW_POSTS, REVIEW_HIGHLIGHTS, REAL_PRODUCTS, PRODUCT_FEATURES, ABOUT_PAGE, MEMBERSHIP_PAGE, MEMBERSHIP_CONFIG, HEALTHPLUS_MENUS };
