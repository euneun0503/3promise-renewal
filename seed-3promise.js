/**
 * 기존 3promise.com 내용 이전분 (회사소개 · 장례 상품 4종 · 헬스플러스 멤버십 · 가입 약관)
 * 원문 그대로 옮겼습니다. 이후 수정은 관리자 화면에서 합니다.
 */
const NOTICE = `- 사진은 예시 사진으로 현장 상황에 따라 실물과 차이가 있을 수 있습니다.
- 3일장 기준 상품 금액으로 일 수 추가 시 추가 비용이 청구될 수 있습니다.
- 버스는 45인승으로 제공되나 지역에 따라 35인승으로 대체 지급될 수 있습니다.
- 제주지역의 경우 다른 상품으로 대체될 수 있습니다.
- 의전접수 후 취소 시, 의전취소위약금이 실비 청구될 수 있습니다.`;

const C = {
  coffin: { category: '관', spec: '오동나무 1단 1.5(매장시) / 오동나무 1단 0.6(화장시)', desc: '옛날부터 가장 일반적으로 많이 쓰이며 나무 무게가 가볍고 방충에 강한 관입니다.', image: '/img/products/coffin.jpg' },
  shroud: (n) => ({ category: '수의', spec: `명품수의${n}호`, desc: '모든 구성품을 갖춘 가진수의로 제공됩니다.', image: '/img/products/shroud.jpg' }),
  urnVacuum: { category: '유골함', spec: '진공봉안함', desc: '내구성, 내수성, 내화학성이 강하고 벌레나 해충을 차단하는 고급 유골함입니다.', image: '/img/products/urn_vacuum.jpg' },
  urnCeramic: { category: '유골함', spec: '도자기봉안함', desc: '단아하고 순수한 분위기를 연출한 제품으로 오랜 시간 보관에 적합합니다.', image: '/img/products/urn_ceramic.jpg' },
  flower: { category: '꽃관장식', spec: '관내부 꽃장식', desc: '고인분을 정성스럽게 입관한 후 관 내부를 생화꽃으로 아름답게 장식해 드립니다.', image: '/img/products/flower.jpg' },
  mourning: (m, w) => ({ category: '상복', spec: `남자 ${m}벌, 여자 ${w}벌`, desc: '고품질의 깨끗한 검정양복 세트(와이셔츠, 넥타이 포함)를 제공합니다.\n여성상복은 현대식 개량형과 전통식으로 제공하며 가풍에 맞는 상복을 선택하실 수 있습니다.', image: '/img/products/mourning.jpg' }),
  casket: { category: '입관용품', spec: '', desc: '입관시 필요한 관보, 축문, 명정, 버선, 한지, 탈지면, 알코올 등을 제공합니다.', image: '/img/products/casket_goods.jpg' },
  altar: { category: '빈소용품', spec: '', desc: '부의록, 위패, 사진리본, 차량리본, 장갑, 향, 양초 등 빈소를 차리고 장례를 진행하는데 필요한 용품을 제공합니다.', image: '/img/products/altar_goods.jpg' },
  bus: { category: '버스', spec: '왕복 150km', desc: '현대, 기아 (17년식)\n책정된 거리 외에 추가 운행시 1km 당 2,000원 비용 추가', image: '/img/products/bus.jpg' },
  limo: { category: '리무진', spec: '왕복 150km', desc: '링컨, 체로키(17년식)\n책정된 거리 외에 추가 운행시 1km 당 2,000원 비용 추가', image: '/img/products/limousine.jpg' },
  busOrLimo: (km) => ({ category: '버스 / 리무진 (택1)', spec: `왕복 ${km}km`, desc: '버스 : 현대, 기아 (17년식) / 리무진 : 링컨, 체로키 (17년식)\n책정된 거리 외에 추가 운행시 1km 당 2,000원 비용 추가', image: '/img/products/bus_limousine.jpg' }),
  ambulance: { category: '앰뷸런스', spec: '관내 무료제공', desc: '자택이나 요양병원 등에서 임종시 고인분을 유가족이 원하시는 장례식장으로 신속하게 이동해 드립니다.', image: '/img/products/ambulance.jpg' },
  director: { category: '장례지도사', spec: '1명 (3일간)/ 1명 (입관보조)', desc: '국가자격증을 취득하고 다년간 업무경력을 보유한 장례전문지도사가 장례발생 시점부터 장지까지 장례제반 절차에 도움을 드립니다.', image: '' },
  helper: (n) => ({ category: '도우미', spec: `${n}명 (각 8시간)`, desc: '정기적인 전문교육과 철저한 서비스 교육을 통하여 유가족 및 조문객을 친절하게 응대해 드립니다.', image: '' }),
  altarFund: (n) => ({ category: '제단', spec: `제단 지원금 ${n}만원`, desc: '', image: '' }),
  offering: { category: '헌화', spec: '헌화꽃 50송이', desc: '', image: '' },
};

// 정산서용 구성품: 상품 금액 1줄 + 구성품(0원) — 관리자 > 상품 관리에서 항목별 금액으로 나눌 수 있음
const toItems = (name, price, comps) => [
  { category: '장례 상품', name: `${name} 상품 일체`, detail: '3일장 기준', price },
  ...comps.map((c) => ({ category: c.category, name: c.spec || c.category, detail: '포함', price: 0 })),
];
const product = (o) => ({ originalPrice: 0, badge: '', recommended: false, image: '', visible: true, notice: NOTICE, ...o, items: toItems(o.name, o.price, o.components) });

function REAL_PRODUCTS() {
  return [
    product({ id: 'prd_380', code: 'P380', order: 1, name: '존엄한 380', subtitle: '3일장', price: 3800000, memberPrice: 3500000,
      summary: '명품수의3호 · 진공봉안함 · 도우미 6명 · 버스와 리무진', highlights: ['명품수의3호 · 진공봉안함', '상복 남자 6벌 · 여자 7벌', '도우미 6명 (각 8시간)', '버스 + 리무진 (각 왕복 150km)', '제단 지원금 20만원 · 헌화꽃 50송이'],
      components: [C.coffin, C.shroud(3), C.urnVacuum, C.flower, C.mourning(6, 7), C.casket, C.altar, C.bus, C.limo, C.ambulance, C.director, C.helper(6), C.altarFund(20), C.offering] }),
    product({ id: 'prd_259', code: 'P259', order: 2, name: '정직한 259', subtitle: '3일장', price: 2590000, memberPrice: 2440000,
      summary: '명품수의2호 · 도자기봉안함 · 도우미 4명 · 버스 또는 리무진', highlights: ['명품수의2호 · 도자기봉안함', '상복 남자 4벌 · 여자 5벌', '도우미 4명 (각 8시간)', '버스 / 리무진 택1 (왕복 150km)', '제단 지원금 10만원'],
      components: [C.coffin, C.shroud(2), C.urnCeramic, C.flower, C.mourning(4, 5), C.casket, C.altar, C.busOrLimo(150), C.ambulance, C.director, C.helper(4), C.altarFund(10)] }),
    product({ id: 'prd_199', code: 'P199', order: 3, name: '준비된 199', subtitle: '3일장', price: 1990000, memberPrice: 1890000,
      summary: '명품수의1호 · 도자기봉안함 · 도우미 2명 · 버스 또는 리무진', highlights: ['명품수의1호 · 도자기봉안함', '상복 남자 2벌 · 여자 3벌', '도우미 2명 (각 8시간)', '버스 / 리무진 택1 (왕복 100km)'],
      components: [C.coffin, C.shroud(1), C.urnCeramic, C.flower, C.mourning(2, 3), C.casket, C.altar, C.busOrLimo(100), C.ambulance, C.director, C.helper(2)] }),
    product({ id: 'prd_150', code: 'P150', order: 4, name: '알뜰한 150', subtitle: '빈소 없는 작은장례', price: 1500000, memberPrice: 0,
      summary: '※ 알뜰한150 상품은 빈소 없이 치르는 작은장례에 적합한 상품입니다.', highlights: ['명품수의1호 · 도자기봉안함', '관내부 꽃장식 · 입관용품', '버스 / 리무진 택1 (왕복 150km)', '장례지도사 1명 (3일간) · 입관보조 1명'],
      components: [C.coffin, C.shroud(1), C.urnCeramic, C.flower, C.casket, C.busOrLimo(150), C.ambulance, C.director] }),
  ];
}

/* 상품 섹션 위 특징 4가지 (기존 '장례' 페이지 상단) */
const PRODUCT_FEATURES = () => ({
  bandTitle: '인생의 가장 슬픈날\n3일의약속이 함께합니다',
  bandImage: '/img/products/hero.jpg',
  features: [
    { image: '/img/products/feature1.png', title: '후결제', text: '비용 전액\n장례 후 지불방식' },
    { image: '/img/products/feature2.png', title: '맞춤식', text: '상황과 여건에 맞게\n선택 가능한 맞춤식' },
    { image: '/img/products/feature3.png', title: '경제적', text: '주요 선불상조\n대비 10-20% 낮은 가격' },
    { image: '/img/products/feature4.png', title: '회원혜택', text: '헬스플러스 회원혜택\n상품 최대 120만원 할인' },
  ],
  priceLabel: '비회원',
  memberPriceLabel: '플러스회원',
  memberLink: 'page.html?p=membership',
});

function ABOUT_PAGE() {
  const t = new Date().toISOString();
  const p = {
    id: 'pg_about', slug: 'about', title: '회사소개', template: 'about', subtitle: '헬스조선 상례서비스 3일의약속', heroStyle: 'black', heroImage: '', hideCta: true, visible: true, createdAt: t, updatedAt: t,
    introHeadStrong: '헬스조선은', introHead: '조선미디어그룹의 일원으로서',
    introText: '국내 최대의 의료건강포털사이트 헬스조선닷컴을 운영하고 있으며,\n출판ㆍ홍보마케팅ㆍ힐링여행ㆍ건강상품 등 다양한 헬스케어 분야에서\n성장을 거듭해 왔습니다.\n또한 장례서비스 사업을 통해\n소비자 중심 서비스 혁신과 건전한 장례문화 정착에 앞장서고 있습니다.',
    introLogo: '/img/about/logo_healthchosun.png',
    ceoTabLabel: 'CEO 인사말', ceoPhoto: '/img/about/ceo.jpg', ceoTitle: '헬스조선 대표이사', ceoName: '임호준', ceoHeadline: '',
    ceoText: `'준비된 3일' '정직한 3일' '존엄한 3일' 세 가지를 약속하며 시작한 후불제 상조 ‘3일의 약속’이 벌써 네 돌을 맞았습니다. 언론사가 한 번도 가보지 않은 길이었기에 여기까지 오는 것이 무척 힘들었습니다. 기존 상조 시장의 단단한 벽을 넘기가 쉽지 않았고, 일생에 한두 번 ‘구매’하는 소비자의 인식을 바꾸는 것도 간단치 않았습니다. 얽히고설킨 상조 비즈니스 시스템은 당초 예상했던 것보다 훨씬 복잡하고 미묘하고 어려웠습니다. 약속했던 정직과 신뢰, 진정성의 가치가 공허한 메아리처럼 느껴지기도 했습니다. 현실의 벽이 너무 높아 보였기 때문입니다.

이제 이 비즈니스를 조금은 알 것 같습니다. 처음엔 조선미디어그룹이 상조사업을 시작하면 단번에 ‘게임 체인저(game changer)’가 될 줄 알았는데, 큰 착각이었습니다. 물론 시장에 성공적으로 안착해 고객에게 좋은 평가를 받고 있다는 것이 동종 업계의 평가지만 저희 기대에는 한참 못 미치는 수준입니다. 나름대로 꼼꼼히 검토하고 준비해서 ‘3일의 약속’을 시작했지만 더 배우고 더 익혀야 할 것들이 많았습니다. 인고의 시간을 감내하면서 더 준비하는 수밖에 없었습니다.
그렇게 4년이 지났습니다. 이제 시장의 생리를 조금은 이해하게 됐으며, 고객들이 무엇을 원하는지도 알게 됐습니다. 끝이 보이지 않아 답답하던 긴 터널의 출구가 보이는 느낌입니다.

‘3일의 약속’은 이제 다시 뛰려고 합니다. 상례 서비스를 몇 단계 더 업그레이드시키기 위해 내부 인력과 지방 조직을 재정비 했으며 계속 정비해 나갈 예정입니다. 상이 임박한 시점에서의 상담에서부터 행사 접수, 상례 진행, 서비스 평가에 이르기까지 고객의 입장에서 다시 꼼꼼히 살피겠습니다.
다른 상조회사들이 진행하는 다양한 부가 서비스도 계속 도입하고 있습니다. 헬스조선 여행사업부(비타투어)는 물론이고 다른 여행사들과도 제휴 할인 서비스를 도입하고 있으며, 건강검진, 외식, 웨딩(스드메) 할인 서비스 등도 순차적으로 도입하게 됩니다. 반려견이나 반려묘의 장례 서비스도 진행할 예정입니다. 평생에 한번 10만원만 내는 헬스조선 통합 멤버십으로 상례 외에도 가능한 모든 라이프 서비스를 받을 수 있도록 정비해 나가겠습니다.

‘3일의 약속’은 정직과 신뢰와 진정성의 가치를 굳게 믿습니다. 이것이야말로 다른 상조와 차별화되는 핵심 경쟁력이라는 것을 지난 4년간의 시행착오를 통해 다시 확인하게 되었습니다. 끊임없이 고민하고 변화해 나가겠지만 초심(初心)만은 결코 잊지 않고 지켜 나가겠습니다. ‘3일의 약속’의 변화와 발전에 고객 여러분의 깊은 관심과 성원을 부탁드립니다.`,
    ceoDate: '2023. 8. 1.', ceoSignLine: '헬스조선 대표이사 임호준 올림', ceoSign: '/img/about/ceo_sign.png',
    biTabLabel: 'BI소개', biConceptTitle: 'Design Concept', biImage: '/img/about/bi_intro.jpg',
    biConceptText: "'3'일은 3일장 장례를 의미하며,'약속'은 고객에 대한 신뢰를 지킨다는 의미입니다. 존엄한 상례 문화의 정통성을 계승하면서 현대적인 느낌을 가미하여 제작된 붓글씨의 형태(결구)는 '3'과 '약속'의 중요 억양 또는 강조되는 부분의 글자와 '일의' 조합을 대소(大小)로 적절히 배치함으로써 환경에 구애 없이 가로 배열과 세로 배열 모두 적용 가능하게 제작되었습니다. 특히 숫자 '3'이 가지고 있는 의미인 '정직한 3일' '준비된 3일' '존엄한 3일'을 붉은색의 인장으로 표현해 장례 서비스의 변함없는 약속과 완성이라는 의미를 보여주게 되며 완벽한 하나의 문장으로 읽힐 수 있게 가독성을 최대한 살리고 주목성을 높였습니다.",
    biBasicTitle: 'Basic Concept',
    biBasic: [{ label: '가로형', image: '/img/about/bi_horizontal.png' }, { label: '세로형', image: '/img/about/bi_vertical.png' }],
    biColorTitle: 'Color System',
    biColors: [
      { name: 'RED', hex: '#d71920', pantone: 'PANTONE 1797 C', cmyk: 'M 100 + Y100 + K10', rgb: 'R 215 + G 25 + B 32' },
      { name: 'GRAY', hex: '#636466', pantone: 'PANTONE CoolGray 11C', cmyk: 'K 75', rgb: 'R 99 + G 100 + B 102' },
    ],
  };
  return p;
}

function MEMBERSHIP_PAGE() {
  const t = new Date().toISOString();
  return {
    id: 'pg_membership', slug: 'membership', title: '헬스플러스 멤버십', template: 'membership', subtitle: '단 1회, 10만 원 납부로 다양한 멤버십 혜택 받으세요!', heroStyle: 'black', heroImage: '', hideCta: true, visible: true, createdAt: t, updatedAt: t,
    heroTitle: '내 삶에 더 플러스가 되는\n헬스플러스 멤버십', heroText: '단 1회, 10만 원 납부로 다양한 멤버십 혜택 받으세요!', heroButton: '회원가입 바로가기', joinUrl: 'join.html', bannerImage: '/img/membership/hero.png',
    pillarEyebrow: 'PREMIUM MEMBERSHIP HEALTHCHOSUN PLUS', pillarTitle: '건강한 삶을 위한 동행 · 헬스조선 플러스',
    pillarText: '헬스플러스 멤버십 하나로, 그동안의 경험과 신뢰를 바탕으로, 더 나은 삶을 위한 동반자가 되어드리겠습니다.',
    pillars: [
      { title: '따뜻한 쉼(休)', text: '국내외 여행 알뜰하게\n갑작스러운 경조사 시 전문 상담 서비스' },
      { title: '건강한 삶(生)', text: '헬스조선의 다양한 헬스케어\n경험을 바탕으로' },
      { title: '아름다운 이별(終)', text: '언젠가 다가올 이별의 순간, 장례지도사의\n전문적이고 체계적인 고품격 상조서비스 제공' },
    ],
    benefitEyebrow: 'PREMIUM MEMBERSHIP BENEFIT', benefitTitle: '당신에게만 드리는 주요 혜택', benefitImage: '/img/membership/benefit_banner.png',
    benefits: [
      { image: '/img/membership/benefit_funeral.png', title: '상조/장지', text: '회원 1인당\n4회 할인 혜택' },
      { image: '/img/membership/benefit_travel.png', title: '여행 할인', text: '헬스조선 비타투어' },
      { image: '/img/membership/benefit_lecture.png', title: '건강강좌 초대', text: '헬스조선 건강강좌 참여 시\n소정의 사은품 증정' },
    ],
    benefitNote: '멤버십 서비스 혜택: 가족, 지인 상관 없이 4명까지 선택 상품별 장례 할인 / 협약 장례 시설(장례식장, 봉안당, 수목장 등) 할인 / 헬스플러스 멤버십 회원만을 위한 각종 라이프 서비스',
    guideEyebrow: 'PREMIUM MEMBERSHIP GUIDE', guideTitle: '헬스플러스 멤버십 사용 설명서',
    guides: [
      { image: '/img/membership/guide_funeral.jpg', title: '장례 서비스', text: '장례 사전 상담 진행\n장례 진행 시 진행 상품별 10~30만원 할인가 적용' },
      { image: '/img/membership/guide_travel.jpg', title: '여행 서비스', text: '헬스조선 비타투어 상품 3~5% 즉시 할인 (최대 50만원)\n수시로 멤버만 참여하는 반짝 세일 개최' },
      { image: '/img/membership/guide_cleanup.jpg', title: '고인 유품정리 및 철거', text: '정리 비용 견적가에서 20% 할인 진행' },
      { image: '/img/membership/guide_lecture.jpg', title: '건강강좌 참여 서비스', text: '헬스조선 오프라인 건강 강좌 ‘건강똑똑’ 초대\n참여시 VIP좌석 제공 및 소정의 사은품 증정' },
    ],
    ctaTitle: '헬스플러스 멤버십 하나로 모든 혜택 다 가져가세요.', ctaText: '다양한 혜택을 한 번에 이용할 수 있는 헬스플러스 멤버십 놓치지마세요.', ctaButton: '회원가입 바로가기→',
  };
}

module.exports = { REAL_PRODUCTS, PRODUCT_FEATURES, ABOUT_PAGE, MEMBERSHIP_PAGE, NOTICE };
