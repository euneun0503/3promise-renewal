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
        { key: 'icon', label: '아이콘', type: 'icon' },
        { key: 'title', label: '제목', type: 'text' },
        { key: 'desc', label: '설명', type: 'textarea' },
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
        { key: 'button', label: '버튼 문구', type: 'text' },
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

function buildSeed(hash, initPw = 'admin1234') {
  const t = new Date().toISOString();
  const d = (offset) => new Date(Date.now() + 9 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
  const at = (offsetDays, h = 10) => new Date(Date.now() + offsetDays * 86400e3 - h * 3600e3).toISOString();

  return {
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
      ogImage: '/img/site/og_image.jpg',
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
      fax: '070-4032-1503',
      email: '3promise@chosun.com',
      privacyOfficer: '',
      copyright: '© 3일의약속. All rights reserved.',
      seoTitle: '3일의약속 후불제상조 | 가입비 없는 정찰제 장례서비스',
      seoDescription: '가입비·선납금 없이 장례 후 정산하는 후불제상조. 언론사가 만든 투명한 정찰제, 2시간 내 의전팀장 출동, 전국 24시간 장례접수 1668-0332.',
      accentColor: '#a8834f',
      kakaoUrl: '',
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
          { icon: 'receipt', title: '후불 정산', desc: '가입비·월납입금·선납금이 없습니다. 장례를 모두 마친 뒤, 사용하신 항목만 정산합니다.' },
          { icon: 'shield', title: '투명한 정찰제', desc: '모든 품목과 인력의 가격을 미리 공개합니다. 현장에서 끼워 파는 추가 요금이 없습니다.' },
          { icon: 'news', title: '언론사의 상조', desc: '조선미디어그룹 헬스조선이 직접 운영합니다. 이름을 걸고 약속을 지킵니다.' },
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
          { num: '전국', label: '지역별 협력 의전팀' },
        ],
      },
      products: {
        eyebrow: 'PRODUCTS',
        title: '정찰제 장례 상품',
        desc: '가족 규모와 원하시는 예우에 맞춰 선택하세요. 모든 상품은 가입 없이 장례 후 정산합니다.',
        note: '※ 표시 금액은 부가세 포함 정찰가이며, 장례식장 사용료(빈소·안치실)와 식대, 화장장·장지 비용은 이용하신 시설에 직접 지불하시는 비용으로 상품가에 포함되지 않습니다.\n※ 관외(서비스 권역 밖) 운구 시 거리에 따라 추가 비용이 발생할 수 있으며, 반드시 사전에 안내해 드립니다.',
        extrasTitle: '추가 선택 품목 정찰가',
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
          { image: '/img/site/svc_jangji.jpg', title: '장지 서비스', desc: '봉안당·수목장·자연장 등 고인과 가족의 뜻에 맞는 안식처를 비교해 안내합니다.', bullets: '수도권·전국 봉안당 / 수목장 연계\n현장 답사 동행\n분양가 비교 상담', button: '장지 상담 신청' },
          { image: '/img/site/svc_corporate.jpg', title: '법인 서비스', desc: '임직원 복지를 위한 기업 장례 지원. 별도 가입비 없이 협약만으로 이용합니다.', bullets: '임직원·가족 장례 지원\n근조화환·상조용품 일괄 지원\n법인 전용 정산 및 증빙', button: '법인 제휴 문의' },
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
      { id: 'm1a', parentId: 'm1', label: '회사소개', type: 'section', target: 'intro', visible: true, order: 1 },
      { id: 'm1b', parentId: 'm1', label: '공지사항', type: 'board', target: 'notice', visible: true, order: 2 },
      { id: 'm1c', parentId: 'm1', label: '언론홍보', type: 'board', target: 'press', visible: true, order: 3 },
      { id: 'm2', parentId: '', label: '상품안내', type: 'section', target: 'products', visible: true, order: 2 },
      { id: 'm2a', parentId: 'm2', label: '장례 상품', type: 'section', target: 'products', visible: true, order: 1 },
      { id: 'm2b', parentId: 'm2', label: '추가품목 정찰가', type: 'section', target: 'extras', visible: true, order: 2 },
      { id: 'm2c', parentId: 'm2', label: '기본 포함 서비스', type: 'section', target: 'included', visible: true, order: 3 },
      { id: 'm3', parentId: '', label: '장례절차', type: 'section', target: 'process', visible: true, order: 3 },
      { id: 'm4', parentId: '', label: '장지·법인', type: 'section', target: 'services', visible: true, order: 4 },
      { id: 'm4a', parentId: 'm4', label: '장지 서비스', type: 'page', target: 'jangji', visible: true, order: 1 },
      { id: 'm4b', parentId: 'm4', label: '법인 서비스', type: 'page', target: 'corporate', visible: true, order: 2 },
      { id: 'm5', parentId: '', label: '이용후기', type: 'section', target: 'reviews', visible: true, order: 5 },
      { id: 'm6', parentId: '', label: '고객센터', type: 'section', target: 'faq', visible: true, order: 6 },
      { id: 'm6a', parentId: 'm6', label: '자주 묻는 질문', type: 'section', target: 'faq', visible: true, order: 1 },
      { id: 'm6b', parentId: 'm6', label: '상담 신청', type: 'section', target: 'contact', visible: true, order: 2 },
      { id: 'm6c', parentId: 'm6', label: '장례 정보', type: 'board', target: 'guide', visible: true, order: 3 },
    ],

    boards: [
      { id: 'brd_notice', slug: 'notice', name: '공지사항', description: '3일의약속의 새로운 소식을 알려드립니다.', skin: 'list', perPage: 10, showOnMain: true, visible: true, order: 1, createdAt: t, updatedAt: t },
      { id: 'brd_press', slug: 'press', name: '언론홍보', description: '언론에 소개된 3일의약속', skin: 'gallery', perPage: 9, showOnMain: false, visible: true, order: 2, createdAt: t, updatedAt: t },
      { id: 'brd_guide', slug: 'guide', name: '장례 정보', description: '알아두면 도움이 되는 장례 상식', skin: 'gallery', perPage: 9, showOnMain: true, visible: true, order: 3, createdAt: t, updatedAt: t },
    ],

    posts: [
      { id: 'pst_1', boardId: 'brd_notice', title: '3일의약속 홈페이지 리뉴얼 오픈 안내', content: '<p>안녕하세요, 3일의약속입니다.</p><p>정찰 가격표와 상품 구성을 더 쉽게 확인하실 수 있도록 홈페이지를 새롭게 단장했습니다.</p><ul><li>상품별 구성품 상세 공개</li><li>추가 품목 정찰가 공개</li><li>온라인 사전 상담 신청</li></ul><p>앞으로도 투명한 장례 서비스로 보답하겠습니다.</p>', thumbnail: '', author: '관리자', isNotice: true, visible: true, views: 0, createdAt: t, updatedAt: t },
      { id: 'pst_2', boardId: 'brd_guide', title: '임종 직후 가장 먼저 해야 할 일 5가지', content: '<h3>1. 장례접수 연락</h3><p>24시간 장례접수(1668-0332)로 연락하시면 의전팀장이 출동합니다.</p><h3>2. 사망진단서 발급</h3><p>병원에서 임종하신 경우 담당 의사에게, 자택이라면 119 또는 지정 병원을 통해 발급받습니다. 최소 5~10부를 준비하세요.</p><h3>3. 장례식장 결정</h3><p>예상 조문객 수와 위치를 고려해 정합니다.</p><h3>4. 부고 알림</h3><p>가족·친지에게 장례식장과 발인 일시를 알립니다.</p><h3>5. 장지 방식 결정</h3><p>화장·매장, 봉안당·수목장 등 고인의 뜻을 확인합니다.</p>', thumbnail: '/img/site/post_guide1.jpg', author: '관리자', isNotice: false, visible: true, views: 0, createdAt: t, updatedAt: t },
      { id: 'pst_3', boardId: 'brd_guide', title: '봉안당과 수목장, 무엇이 다를까요?', content: '<p>봉안당은 실내 시설에 유골함을 모시는 방식이고, 수목장은 나무 아래 유골을 묻는 자연장의 한 형태입니다.</p><table><tbody><tr><th>구분</th><th>봉안당</th><th>수목장</th></tr><tr><td>장소</td><td>실내 봉안시설</td><td>수목장림</td></tr><tr><td>관리</td><td>시설 관리</td><td>자연 상태</td></tr></tbody></table>', thumbnail: '/img/site/post_guide2.jpg', author: '관리자', isNotice: false, visible: true, views: 0, createdAt: t, updatedAt: t },
    ],

    pages: [
      { id: 'pg_privacy', slug: 'privacy', title: '개인정보처리방침', subtitle: '', heroImage: '', hideCta: true, content: '<p>(주)헬스조선(이하 회사)은 개인정보 보호법에 따라 이용자의 개인정보를 보호하고 이와 관련한 고충을 신속하게 처리하기 위하여 다음과 같이 개인정보처리방침을 수립·공개합니다.</p><h3>1. 수집하는 개인정보 항목</h3><p>성함, 연락처, 지역, 상담 내용</p><h3>2. 수집 및 이용 목적</h3><p>장례 상담 및 서비스 제공</p><h3>3. 보유 및 이용 기간</h3><p>상담 완료 후 1년. 관계 법령에 따라 보존할 필요가 있는 경우 해당 기간 동안 보관합니다.</p><p>※ 관리자 &gt; 페이지 관리에서 회사의 실제 방침으로 교체해 주세요.</p>', visible: true, createdAt: t, updatedAt: t },
      { id: 'pg_terms', slug: 'terms', title: '이용약관', subtitle: '', heroImage: '', hideCta: true, content: '<p>관리자 &gt; 페이지 관리에서 이용약관 내용을 입력해 주세요.</p>', visible: true, createdAt: t, updatedAt: t },
      { id: 'pg_jangji', slug: 'jangji', title: '장지 서비스', subtitle: '고인과 가족의 뜻에 맞는 안식처를 함께 찾습니다', heroImage: '/img/site/page_jangji.jpg', content: '<h2>봉안당 · 수목장 · 자연장 상담</h2><p>수도권과 전국 주요 장지를 비교해 가족의 예산과 거리, 고인의 뜻에 맞는 곳을 안내해 드립니다.</p><ul><li>장지 비교 상담 (무료)</li><li>현장 답사 동행</li><li>분양 계약 및 안치 절차 대행</li></ul><p>상담: 1668-0331</p>', visible: true, createdAt: t, updatedAt: t },
      { id: 'pg_corp', slug: 'corporate', title: '법인 서비스', subtitle: '임직원과 가족을 위한 기업 장례 복지', heroImage: '/img/site/page_corporate.jpg', content: '<h2>가입비 없는 기업 장례 복지</h2><p>협약만 맺으면 임직원과 가족의 장례에 3일의약속 서비스를 동일한 정찰가로 지원합니다.</p><ul><li>임직원·가족 장례 지원</li><li>근조화환·상조용품 일괄 지원</li><li>법인 전용 정산 및 증빙 처리</li></ul>', visible: true, createdAt: t, updatedAt: t },
    ],

    banners: [
      { id: 'ban_main1', position: 'main', title: '필요한 순간,\n가장 먼저 도착하는 약속', subtitle: '가입비·선납금 0원. 장례를 마친 뒤 쓰신 만큼만 정산하는 후불제상조', image: '/img/site/hero1.jpg', mobileImage: '/img/site/hero1_m.jpg', buttonText: '상품 보기', buttonLink: '#products', button2Text: '무료 상담 신청', button2Link: '#contact', textAlign: 'left', theme: 'light', active: true, startDate: '', endDate: '', order: 1 },
      { id: 'ban_main2', position: 'main', title: '현장에서 바뀌지 않는\n정찰 가격', subtitle: '모든 품목과 인력의 가격을 미리 공개합니다. 추가 요금은 반드시 먼저 안내합니다.', image: '/img/site/hero2.jpg', mobileImage: '/img/site/hero2_m.jpg', buttonText: '가격표 확인', buttonLink: '#products', button2Text: '', button2Link: '', textAlign: 'left', theme: 'dark', active: true, startDate: '', endDate: '', order: 2 },
      { id: 'ban_main3', position: 'main', title: '연락 후 2시간,\n의전팀장이 곁에 섭니다', subtitle: '전국 어디서나 24시간 장례접수 1668-0332', image: '/img/site/hero3.jpg', mobileImage: '/img/site/hero3_m.jpg', buttonText: '긴급 장례접수', buttonLink: 'tel:1668-0332', button2Text: '', button2Link: '', textAlign: 'left', theme: 'dark', active: true, startDate: '', endDate: '', order: 3 },
      { id: 'ban_top1', position: 'top', title: '사전 상담 고객께 장례 체크리스트를 무료로 보내드립니다.', subtitle: '', image: '', buttonText: '신청하기', buttonLink: '#contact', bgColor: '#f7f7f7', textColor: '#1b2425', active: true, startDate: '', endDate: '', order: 1 },
      { id: 'ban_mid1', position: 'middle', title: '부모님 장례, 미리 상담만 받아도 비용이 달라집니다', subtitle: '전문 상담사가 상황에 맞는 상품과 예상 비용을 안내해 드립니다.', image: '/img/site/band_mid.jpg', buttonText: '무료 사전상담', buttonLink: '#contact', bgColor: '#1e1f1f', textColor: '#ffffff', active: true, startDate: '', endDate: '', order: 1 },
    ],

    popups: [
      { id: 'pop_1', title: '홈페이지 리뉴얼 안내', content: '3일의약속 홈페이지가 새롭게 바뀌었습니다.\n정찰 가격표와 상품 구성을 한눈에 확인하세요.', image: '', link: '#products', linkText: '상품 보러가기', width: 400, positionX: 80, positionY: 120, device: 'all', active: true, startDate: '', endDate: '', order: 1 },
    ],

    products: [
      {
        id: 'prd_family', code: 'FAMILY', name: '약속 가족장', subtitle: '무빈소 · 1일장', price: 1900000, originalPrice: 0, badge: '', recommended: false, image: '',
        summary: '빈소 없이 가까운 가족끼리 조용히 모시는 간소한 장례',
        highlights: ['의전팀장 1명 · 입관보조 1명', '리무진 관내 운구', '고급 대마수의 · 오동나무관 1.0치'],
        items: [
          P('의전인력', '장례지도사(의전팀장)', '1명 / 안치·입관·발인 진행', 450000),
          P('의전인력', '입관보조', '1명', 150000),
          P('장의차량', '앰뷸런스', '관내 1회 (병원→장례식장)', 0),
          P('장의차량', '운구 리무진', '관내 1회 (장례식장→화장장)', 300000),
          P('수의·관', '수의', '고급 대마수의', 400000),
          P('수의·관', '관', '오동나무 1.0치 (화장용)', 300000),
          P('입관용품', '입관용품 일체', '명정, 관보, 습신, 결관바, 한지 등', 200000),
          P('장식', '관 내부 생화 꽃장식', '기본형', 100000),
          P('기타', '사망 후 행정절차 안내', '사망신고·안심상속 원스톱 안내', 0),
        ],
        visible: true, order: 1,
      },
      {
        id: 'prd_300', code: 'P300', name: '약속 300', subtitle: '실속 3일장', price: 2900000, originalPrice: 0, badge: '실속', recommended: false, image: '',
        summary: '꼭 필요한 것만 담은 합리적인 3일장',
        highlights: ['의전팀장 3일 상주', '접객도우미 2명 × 1일', '리무진 관내 운구', '상복 남·여 각 5벌'],
        items: [
          P('의전인력', '장례지도사(의전팀장)', '1명 / 3일 상주', 600000),
          P('의전인력', '입관보조', '1명', 150000),
          P('의전인력', '접객도우미', '2명 × 1일 (8시간)', 260000),
          P('장의차량', '앰뷸런스', '관내 1회', 0),
          P('장의차량', '운구 리무진', '관내 왕복', 400000),
          P('수의·관', '수의', '고급 대마수의', 400000),
          P('수의·관', '관', '오동나무 1.0치', 300000),
          P('입관용품', '입관용품 일체', '명정, 관보, 습신, 결관바, 한지 등', 200000),
          P('장식', '관 내부 생화 꽃장식', '기본형', 100000),
          P('상복', '상복 대여', '남 5벌 / 여 5벌', 200000),
          P('장례용품', '빈소 용품', '근조기, 안내판, 방명록, 부의함', 290000),
          P('기타', '사망 후 행정절차 안내', '', 0),
        ],
        visible: true, order: 2,
      },
      {
        id: 'prd_400', code: 'P400', name: '약속 400', subtitle: '표준 3일장', price: 3900000, originalPrice: 0, badge: '가장 많이 선택', recommended: true, image: '',
        summary: '가장 많은 가족이 선택하는 표준 구성',
        highlights: ['접객도우미 4명 × 1일', '리무진 + 장의버스 관내', '삼베수의 · 오동나무관 1.5치', '제단 생화 장식 기본형'],
        items: [
          P('의전인력', '장례지도사(의전팀장)', '1명 / 3일 상주', 550000),
          P('의전인력', '입관보조', '2명', 300000),
          P('의전인력', '접객도우미', '4명 × 1일 (8시간)', 520000),
          P('장의차량', '앰뷸런스', '관내 1회', 0),
          P('장의차량', '운구 리무진', '관내 왕복', 350000),
          P('장의차량', '장의버스 (45인승)', '관내 왕복', 400000),
          P('수의·관', '수의', '특수 대마(삼베) 수의', 450000),
          P('수의·관', '관', '오동나무 1.5치', 300000),
          P('입관용품', '입관용품 일체', '명정, 관보, 습신, 결관바, 한지 등', 200000),
          P('장식', '관 내부 생화 꽃장식', '고급형', 150000),
          P('장식', '제단 생화 장식', '기본형', 250000),
          P('상복', '상복 대여', '남 10벌 / 여 10벌', 250000),
          P('장례용품', '빈소 용품', '근조기, 안내판, 방명록, 부의함', 120000),
          P('장례용품', '영정사진 액자', '1개', 60000),
          P('기타', '사망 후 행정절차 안내', '', 0),
        ],
        visible: true, order: 3,
      },
      {
        id: 'prd_500', code: 'P500', name: '약속 500', subtitle: '고급 3일장', price: 4900000, originalPrice: 0, badge: '', recommended: false, image: '',
        summary: '조문객이 많은 장례에 맞춘 넉넉한 인력과 품격 있는 예우',
        highlights: ['접객도우미 6명 (3명 × 2일)', '최고급 대마 손수의', '제단 생화 장식 고급형', '고급 진공 유골함'],
        items: [
          P('의전인력', '장례지도사(의전팀장)', '1명 / 3일 상주', 550000),
          P('의전인력', '입관보조', '2명', 300000),
          P('의전인력', '접객도우미', '3명 × 2일 (총 6명)', 780000),
          P('장의차량', '앰뷸런스', '관내 1회', 0),
          P('장의차량', '운구 리무진', '관내 왕복', 350000),
          P('장의차량', '장의버스 (45인승)', '관내 왕복', 400000),
          P('수의·관', '수의', '최고급 대마 손수의', 600000),
          P('수의·관', '관', '오동나무 1.5치 고급', 400000),
          P('입관용품', '입관용품 일체', '명정, 관보, 습신, 결관바, 한지 등', 200000),
          P('장식', '관 내부 생화 꽃장식', '고급형', 150000),
          P('장식', '제단 생화 장식', '고급형', 400000),
          P('상복', '상복 대여', '남 15벌 / 여 15벌', 300000),
          P('장례용품', '빈소 용품', '근조기, 안내판, 방명록, 부의함', 120000),
          P('장례용품', '영정사진 액자', '1개', 60000),
          P('장례용품', '유골함', '고급 진공 유골함', 290000),
          P('기타', '사망 후 행정절차 안내', '', 0),
        ],
        visible: true, order: 4,
      },
      {
        id: 'prd_vip', code: 'VIP', name: '약속 VIP', subtitle: '프리미엄 3일장', price: 6900000, originalPrice: 0, badge: '프리미엄', recommended: false, image: '',
        summary: '의전팀 2인 체제와 최상급 예단으로 모시는 격조 있는 장례',
        highlights: ['의전팀장 + 부팀장 2인 상주', '접객도우미 8명 (4명 × 2일)', '안동포 수의 · 오동나무 특관', '관외 운구 200km 포함'],
        items: [
          P('의전인력', '장례지도사(의전팀장)', '1명 / 3일 상주', 600000),
          P('의전인력', '부팀장', '1명 / 3일 상주', 400000),
          P('의전인력', '입관보조', '2명', 300000),
          P('의전인력', '접객도우미', '4명 × 2일 (총 8명)', 1040000),
          P('장의차량', '앰뷸런스', '관내 1회', 0),
          P('장의차량', '운구 리무진 (최고급)', '왕복 200km 이내', 550000),
          P('장의차량', '장의버스 (45인승)', '왕복 200km 이내', 550000),
          P('수의·관', '수의', '안동포 수의', 1000000),
          P('수의·관', '관', '오동나무 2.0치 특관', 600000),
          P('입관용품', '입관용품 일체', '명정, 관보, 습신, 결관바, 한지 등', 200000),
          P('장식', '관 내부 생화 꽃장식', '프리미엄', 200000),
          P('장식', '제단 생화 장식', '프리미엄', 500000),
          P('상복', '상복 대여', '남 20벌 / 여 20벌', 400000),
          P('장례용품', '빈소 용품', '근조기, 안내판, 방명록, 부의함', 120000),
          P('장례용품', '영정사진 액자', '1개', 60000),
          P('장례용품', '유골함', '최고급 진공 유골함', 280000),
          P('장례용품', '근조화환', '3단 1개', 100000),
          P('기타', '사망 후 행정절차 안내', '', 0),
        ],
        visible: true, order: 5,
      },
    ],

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

    reviews: [
      { id: 'rev_1', author: '김○○ 님', product: '약속 400', region: '서울', rating: 5, title: '[샘플] 새벽에 전화했는데 정말 2시간 안에 오셨어요', content: '샘플 후기입니다. 실제 고객 후기로 교체해 주세요. 관리자 > 이용후기 관리에서 수정·삭제할 수 있습니다.', date: d(-12), visible: true },
      { id: 'rev_2', author: '이○○ 님', product: '약속 300', region: '경기', rating: 5, title: '[샘플] 가격표 그대로 정산되어 안심했습니다', content: '샘플 후기입니다. 실제 고객 후기로 교체해 주세요.', date: d(-20), visible: true },
      { id: 'rev_3', author: '박○○ 님', product: '약속 가족장', region: '인천', rating: 5, title: '[샘플] 조용히 가족끼리 모실 수 있었습니다', content: '샘플 후기입니다. 실제 고객 후기로 교체해 주세요.', date: d(-33), visible: true },
    ],

    faqs: [
      { id: 'faq_1', category: '후불제', question: '정말 가입비나 선납금이 전혀 없나요?', answer: '네. 3일의약속은 가입비·월 납입금·선납금이 없습니다. 장례가 필요할 때 연락 주시면 되고, 비용은 장례를 마친 뒤(발인 전) 사용하신 항목만 정산합니다.', visible: true, order: 1 },
      { id: 'faq_2', category: '비용', question: '상품 가격 외에 어떤 비용이 더 드나요?', answer: '장례식장 시설 사용료(빈소·안치실), 조문객 식대, 화장장·장지 비용은 해당 시설에 직접 지불하시는 비용으로 상품가에 포함되지 않습니다. 그 외 추가 품목은 모두 정찰 가격표대로이며 반드시 사전에 안내하고 동의를 받습니다.', visible: true, order: 2 },
      { id: 'faq_3', category: '비용', question: '정산은 언제, 어떻게 하나요?', answer: '발인 전, 사용 항목이 적힌 명세서를 확인하신 뒤 정산합니다. 계좌이체와 신용카드 결제가 모두 가능합니다.', visible: true, order: 3 },
      { id: 'faq_4', category: '서비스', question: '지방에서도 이용할 수 있나요?', answer: '전국 어디서나 이용 가능합니다. 지역별 협력 의전팀이 연락 후 2시간 이내 출동합니다. 도서·산간 지역은 도착 시간이 다소 달라질 수 있습니다.', visible: true, order: 4 },
      { id: 'faq_5', category: '서비스', question: '임종이 임박했을 때는 어떻게 해야 하나요?', answer: '24시간 장례접수 1668-0332로 연락 주세요. 임종 전이라도 상담사가 준비할 사항과 장례식장 선정을 미리 도와드립니다.', visible: true, order: 5 },
      { id: 'faq_6', category: '서비스', question: '장례식장은 직접 고를 수 있나요?', answer: '네. 원하시는 장례식장 어디든 진행 가능합니다. 정하지 못하셨다면 지역, 예상 조문객 수, 예산에 맞춰 추천해 드립니다.', visible: true, order: 6 },
      { id: 'faq_7', category: '상품', question: '상품 구성을 바꿀 수 있나요?', answer: '가능합니다. 필요 없는 품목은 빼고, 필요한 품목은 정찰가로 추가할 수 있습니다. 의전팀장이 현장에서 함께 조정해 드립니다.', visible: true, order: 7 },
      { id: 'faq_8', category: '상품', question: '기존 선불 상조에 가입되어 있는데 함께 쓸 수 있나요?', answer: '기존 상조 상품의 해약·이관 여부와 관계없이 상담해 드립니다. 상황에 따라 유리한 방법을 비교해 안내해 드립니다.', visible: true, order: 8 },
    ],

    notices: [
      { id: 'ntc_1', type: '공지', title: '홈페이지 리뉴얼 오픈 안내', content: '3일의약속 홈페이지가 새롭게 단장했습니다.', link: '', date: d(0), visible: true },
    ],

    inquiries: [
      { id: 'inq_s1', no: 'Q-SAMPLE-0001', name: '홍길동', phone: '010-0000-1111', type: '사전상담', product: '약속 400', region: '서울 마포구', message: '어머님 연세가 많으셔서 미리 상담받고 싶습니다. (샘플 데이터)', source: '홈페이지', status: '신규', manager: '', logs: [], createdAt: at(0, 2), updatedAt: at(0, 2) },
      { id: 'inq_s2', no: 'Q-SAMPLE-0002', name: '김영희', phone: '010-0000-2222', type: '긴급접수', product: '', region: '경기 성남시', message: '샘플 데이터', source: '전화', status: '장례진행', manager: '최팀장', logs: [{ at: at(1, 3), by: '관리자', text: '의전팀장 출동 배정 (샘플)' }], createdAt: at(1, 4), updatedAt: at(1, 3) },
      { id: 'inq_s3', no: 'Q-SAMPLE-0003', name: '이철수', phone: '010-0000-3333', type: '법인제휴', product: '', region: '서울 중구', message: '임직원 복지 제휴 문의 (샘플 데이터)', source: '홈페이지', status: '상담중', manager: '김상담', logs: [], createdAt: at(3), updatedAt: at(3) },
    ],

    customers: [
      { id: 'cus_s1', no: 'C00001', name: '김영희', phone: '010-0000-2222', phone2: '', email: '', address: '경기 성남시', grade: '일반', source: '전화', interest: '약속 400', status: '장례진행', memo: '샘플 고객', tags: '', createdAt: t, updatedAt: t },
    ],

    funerals: [
      { id: 'fun_s1', no: 'F-SAMPLE-001', customerId: 'cus_s1', chiefMourner: '김영희', chiefPhone: '010-0000-2222', deceased: '고 김○○', deceasedAge: '87', relation: '모친', funeralHall: '○○병원 장례식장 3호실', productId: 'prd_400', productName: '약속 400', staffId: 'stf_1', staffName: '최정훈', startDate: d(-1), endDate: d(1), burial: '화장 후 봉안', status: '진행중',
        basePrice: 3900000,
        customerItems: [
          { category: '의전인력', name: '장례지도사(의전팀장)', detail: '1명 / 3일 상주', qty: 1, price: 550000 }, { category: '의전인력', name: '입관보조', detail: '2명', qty: 1, price: 300000 },
          { category: '의전인력', name: '접객도우미', detail: '4명 × 1일', qty: 1, price: 520000 }, { category: '장의차량', name: '앰뷸런스', detail: '관내 1회', qty: 1, price: 0 },
          { category: '장의차량', name: '운구 리무진', detail: '관내 왕복', qty: 1, price: 350000 }, { category: '장의차량', name: '장의버스 (45인승)', detail: '관내 왕복', qty: 1, price: 400000 },
          { category: '수의·관', name: '수의', detail: '특수 대마(삼베) 수의', qty: 1, price: 450000 }, { category: '수의·관', name: '관', detail: '오동나무 1.5치', qty: 1, price: 300000 },
          { category: '입관용품', name: '입관용품 일체', detail: '', qty: 1, price: 200000 }, { category: '장식', name: '관 내부 생화 꽃장식', detail: '고급형', qty: 1, price: 150000 },
          { category: '장식', name: '제단 생화 장식', detail: '기본형', qty: 1, price: 250000 }, { category: '상복', name: '상복 대여', detail: '남 10벌 / 여 10벌', qty: 1, price: 250000 },
          { category: '장례용품', name: '빈소 용품', detail: '', qty: 1, price: 120000 }, { category: '장례용품', name: '영정사진 액자', detail: '', qty: 1, price: 60000 },
          { category: '추가', name: '접객도우미 추가', detail: '1인 1일(8시간)', qty: 2, price: 130000 },
        ],
        teamItems: [
          { type: '인건비', name: '의전팀장 수당', payee: '최정훈', qty: 3, price: 200000, paid: false },
          { type: '인건비', name: '입관보조 수당', payee: '정민호', qty: 2, price: 100000, paid: false },
          { type: '인건비', name: '접객도우미 수당', payee: '도우미 4명', qty: 4, price: 100000, paid: false },
          { type: '차량', name: '리무진 운행', payee: '○○운수', qty: 1, price: 150000, paid: false },
          { type: '차량', name: '장의버스 운행', payee: '○○관광', qty: 1, price: 300000, paid: false },
        ],
        discount: 0, totalAmount: 4160000, teamTotal: 1650000, teamPaid: 0, paidAmount: 0, payStatus: '미납', payMethod: '', memo: '샘플 데이터', createdAt: t, updatedAt: t },
    ],

    staff: [
      { id: 'stf_1', name: '최정훈', role: '의전팀장', phone: '010-0000-9001', region: '서울·경기 남부', license: '장례지도사 1급', status: '출동중', memo: '', createdAt: t, updatedAt: t },
      { id: 'stf_2', name: '박수진', role: '의전팀장', phone: '010-0000-9002', region: '서울·경기 북부', license: '장례지도사', status: '대기', memo: '', createdAt: t, updatedAt: t },
      { id: 'stf_3', name: '정민호', role: '의전팀장', phone: '010-0000-9003', region: '인천·부천', license: '장례지도사', status: '대기', memo: '', createdAt: t, updatedAt: t },
    ],

    admins: [
      { id: 'adm_root', username: 'admin', password: hash(initPw), name: '최고관리자', role: 'super', active: true, mustChange: true, createdAt: t, updatedAt: t },
    ],
  };
}

module.exports = { CONTENT_SCHEMA, ICONS, buildSeed };
