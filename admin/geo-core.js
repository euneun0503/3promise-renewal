/**
 * GEO (AI 검색 최적화) — 서버·데모·관리자 화면이 함께 쓰는 생성기
 * - JSON-LD 구조화 데이터, AI가 바로 읽는 HTML 본문, robots.txt, sitemap.xml, llms.txt, llms-full.txt
 * - 모든 내용은 관리자에 입력된 실제 데이터(설정·상품·FAQ·페이지·게시글)에서 만듭니다.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GEO = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const BOTS = [
    ['OAI-SearchBot', 'ChatGPT 검색', 'ChatGPT 검색 답변에 홈페이지를 인용 (권장)', 'search'],
    ['ChatGPT-User', 'ChatGPT 사용자 열람', '사용자가 ChatGPT에서 링크를 열 때', 'user'],
    ['GPTBot', 'OpenAI 학습', 'OpenAI 모델 학습용 수집', 'train'],
    ['Claude-SearchBot', 'Claude 검색', 'Claude 검색 답변에 인용 (권장)', 'search'],
    ['Claude-User', 'Claude 사용자 열람', '사용자가 Claude에서 링크를 열 때', 'user'],
    ['ClaudeBot', 'Anthropic 학습', 'Claude 모델 학습용 수집', 'train'],
    ['PerplexityBot', 'Perplexity 검색', 'Perplexity 답변에 인용 (권장)', 'search'],
    ['Perplexity-User', 'Perplexity 사용자 열람', '사용자가 Perplexity에서 링크를 열 때', 'user'],
    ['Google-Extended', 'Google Gemini', 'Gemini 학습·답변 활용 (구글 검색 순위와는 무관)', 'train'],
    ['Applebot-Extended', 'Apple Intelligence', 'Apple AI 학습 활용', 'train'],
    ['Yeti', '네이버 검색', '네이버 검색·AI 브리핑 (권장)', 'search'],
    ['Daumoa', '다음 검색', '다음(카카오) 검색', 'search'],
    ['CCBot', 'Common Crawl', '여러 AI가 학습에 쓰는 공개 수집', 'train'],
    ['Bytespider', 'ByteDance', '틱톡 운영사 AI 학습 수집', 'train'],
  ];
  const DEFAULTS = {
    tagline: '가입비·선납금 없이 장례 후 정산하는 헬스조선 후불제상조',
    summary: '3일의약속은 조선미디어그룹 (주)헬스조선이 운영하는 후불제 상조 서비스입니다. 가입비·선납금·월 납입금 없이, 장례를 치른 뒤 실제로 이용한 만큼만 정찰가로 정산합니다. 24시간 365일 전국 장례접수를 받고, 연락 후 2시간 안에 의전팀장이 출동합니다. 장례 상품은 가족장부터 VIP까지 5가지이며, 장지 상담과 기업 장례복지도 함께 제공합니다.',
    facts: ['운영사: (주)헬스조선 (조선미디어그룹)', '결제: 후불 정산 — 가입비·선납금·월 납입금 없음', '가격: 품목·인력 단가를 미리 공개한 정찰제', '장례접수: 24시간 365일, 전국', '출동: 연락 후 2시간 안에 의전팀장 도착'],
    keywords: '후불제상조, 상조 비교, 장례비용, 장례 절차, 가족장, 무빈소 장례, 장례지도사, 장지 추천, 기업 장례복지, 헬스조선 상조',
    areaServed: '대한민국 전국',
    parentOrg: '(주)헬스조선',
    parentUrl: 'https://health.chosun.com',
    foundingYear: '',
    sameAs: '',
    schemaOrg: true, schemaProducts: true, schemaFaq: true, schemaArticle: true,
    ssr: true, llms: true, llmsFull: true,
    bots: Object.fromEntries(BOTS.map(([k]) => [k, true])),
    verifyNaver: '', verifyGoogle: '', verifyBing: '',
  };
  const cfgOf = (db) => ({ ...DEFAULTS, ...(db.geo || {}), bots: { ...DEFAULTS.bots, ...((db.geo || {}).bots || {}) } });

  /* ---------- 공통 ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = (n) => Number(n || 0).toLocaleString('ko-KR');
  const strip = (h) => String(h || '').replace(/<(br|\/p|\/li|\/tr|\/h\d|\/blockquote)[^>]*>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ').replace(/ ?\| ?\n/g, '\n').replace(/\n\s*\n+/g, '\n').trim();
  const lines = (v) => (Array.isArray(v) ? v : String(v || '').split(/\n/)).map((x) => String(x).trim()).filter(Boolean);
  const sortBy = (a, b) => (a.order ?? 0) - (b.order ?? 0);
  const abs = (origin, u) => (!u ? '' : /^https?:/.test(u) ? u : origin + (u.startsWith('/') ? u : '/' + u));
  function data(db) {
    const s = db.settings || {};
    const products = (db.products || []).filter((p) => p.visible).sort(sortBy);
    const faqs = (db.faqs || []).filter((f) => f.visible !== false).sort(sortBy);
    const pages = (db.pages || []).filter((p) => p.visible && !['privacy', 'terms'].includes(p.slug));
    const boards = (db.boards || []).filter((b) => b.visible);
    const posts = (db.posts || []).filter((p) => p.visible && boards.some((b) => b.id === p.boardId)).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return { s, products, faqs, pages, boards, posts };
  }
  const priceRange = (products) => { const ps = products.map((p) => Number(p.price) || 0).filter(Boolean); return ps.length ? [Math.min(...ps), Math.max(...ps)] : null; };
  const urls = (origin) => ({
    home: origin + '/',
    page: (slug) => `${origin}/page.html?p=${encodeURIComponent(slug)}`,
    board: (slug) => `${origin}/board.html?b=${encodeURIComponent(slug)}`,
    post: (slug, id) => `${origin}/board.html?b=${encodeURIComponent(slug)}&id=${encodeURIComponent(id)}`,
  });

  /* ---------- JSON-LD ---------- */
  function orgNode(db, origin) {
    const g = cfgOf(db); const { s, products } = data(db); const u = urls(origin); const pr = priceRange(products);
    const all = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const n = {
      '@type': 'LocalBusiness', '@id': origin + '/#org', name: s.siteName, alternateName: [s.logoSub ? `${s.logoSub} ${s.siteName}` : '', '3일의약속 후불제상조'].filter(Boolean),
      description: g.summary, slogan: s.slogan || undefined, url: u.home,
      logo: abs(origin, s.logoImage), image: abs(origin, s.ogImage || s.logoImage),
      telephone: s.phoneEmergency, email: s.email || undefined,
      address: s.address ? { '@type': 'PostalAddress', streetAddress: s.address, addressLocality: (s.address.match(/^(\S+[시도])/) || [])[1] || undefined, addressCountry: 'KR' } : undefined,
      areaServed: { '@type': 'Country', name: '대한민국' },
      openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: all, opens: '00:00', closes: '23:59' }],
      priceRange: pr ? `₩${won(pr[0])}~₩${won(pr[1])}` : undefined,
      currenciesAccepted: 'KRW', paymentAccepted: '후불 정산 (현금, 계좌이체, 카드)',
      contactPoint: [
        s.phoneEmergency && { '@type': 'ContactPoint', telephone: s.phoneEmergency, contactType: '장례접수 (24시간)', areaServed: 'KR', availableLanguage: 'ko' },
        s.phoneConsult && { '@type': 'ContactPoint', telephone: s.phoneConsult, contactType: '장례 상담', areaServed: 'KR', availableLanguage: 'ko' },
        s.corpEmail && { '@type': 'ContactPoint', email: s.corpEmail, contactType: '기업 제휴' },
      ].filter(Boolean),
      parentOrganization: g.parentOrg ? { '@type': 'Organization', name: g.parentOrg, url: g.parentUrl || undefined } : undefined,
      foundingDate: g.foundingYear || undefined,
      knowsAbout: g.keywords ? g.keywords.split(',').map((x) => x.trim()).filter(Boolean) : undefined,
      sameAs: [...lines(g.sameAs), s.blogUrl, s.youtubeUrl, s.kakaoUrl].filter(Boolean),
    };
    if (g.schemaProducts && products.length) {
      n.hasOfferCatalog = { '@type': 'OfferCatalog', name: '장례 상품 (정찰가 · 후불 정산)', itemListElement: products.map((p) => ({
        '@type': 'Offer', price: Number(p.price) || 0, priceCurrency: 'KRW', url: u.home + '#products', availability: 'https://schema.org/InStock',
        itemOffered: { '@type': 'Service', name: `${s.siteName} ${p.name}`, serviceType: '장례 서비스', description: [p.subtitle, p.summary].filter(Boolean).join(' — '), provider: { '@id': origin + '/#org' } },
      })) };
    }
    if (!n.sameAs.length) delete n.sameAs;
    return n;
  }
  const websiteNode = (db, origin) => ({ '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: (db.settings || {}).siteName, inLanguage: 'ko-KR', publisher: { '@id': origin + '/#org' } });
  const crumbs = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
  function jsonLd(db, origin, view = { kind: 'home' }) {
    const g = cfgOf(db); const { s, faqs, products } = data(db); const u = urls(origin);
    const graph = [];
    if (g.schemaOrg) graph.push(orgNode(db, origin), websiteNode(db, origin));
    if (view.kind === 'home') {
      graph.push({ '@type': 'WebPage', '@id': u.home + '#webpage', url: u.home, name: s.seoTitle || s.siteName, description: s.seoDescription || g.tagline, isPartOf: { '@id': origin + '/#website' }, about: { '@id': origin + '/#org' }, inLanguage: 'ko-KR' });
      if (g.schemaProducts && products.length) graph.push({ '@type': 'ItemList', name: `${s.siteName} 장례 상품`, itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: u.home + '#products' })) });
      if (g.schemaFaq && faqs.length) graph.push({ '@type': 'FAQPage', '@id': u.home + '#faq', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: strip(f.answer) } })) });
    }
    if (view.kind === 'page' && view.page) {
      const p = view.page; const url = u.page(p.slug);
      graph.push({ '@type': 'WebPage', '@id': url + '#webpage', url, name: p.title, description: p.subtitle || undefined, dateModified: p.updatedAt || undefined, isPartOf: { '@id': origin + '/#website' }, about: { '@id': origin + '/#org' }, inLanguage: 'ko-KR', breadcrumb: crumbs([[s.siteName, u.home], [p.title, url]]) });
    }
    if (view.kind === 'board' && view.board) {
      const b = view.board; const url = u.board(b.slug);
      graph.push({ '@type': 'CollectionPage', '@id': url + '#webpage', url, name: b.name, isPartOf: { '@id': origin + '/#website' }, inLanguage: 'ko-KR', breadcrumb: crumbs([[s.siteName, u.home], [b.name, url]]) });
    }
    if (view.kind === 'post' && view.post && view.board) {
      const p = view.post, b = view.board; const url = u.post(b.slug, p.id);
      const img = p.thumbnail || (String(p.content || '').match(/<img[^>]+src=["']([^"']+)/i) || [])[1];
      if (g.schemaArticle) graph.push({ '@type': 'Article', '@id': url + '#article', headline: p.title, description: strip(p.content).slice(0, 160), image: img ? abs(origin, img) : undefined, datePublished: p.createdAt, dateModified: p.updatedAt || p.createdAt, author: { '@id': origin + '/#org' }, publisher: { '@id': origin + '/#org' }, mainEntityOfPage: url, inLanguage: 'ko-KR', isPartOf: { '@id': origin + '/#website' } });
      graph.push({ '@type': 'WebPage', '@id': url, url, name: p.title, breadcrumb: crumbs([[s.siteName, u.home], [b.name, u.board(b.slug)], [p.title, url]]) });
    }
    return graph.length ? JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c') : '';
  }

  /* ---------- head 태그 ---------- */
  function head(db, origin, view = { kind: 'home' }) {
    const g = cfgOf(db); const { s } = data(db); const u = urls(origin);
    let title = s.seoTitle || s.siteName, desc = s.seoDescription || g.tagline, url = u.home, type = 'website', image = abs(origin, s.ogImage);
    if (view.kind === 'page' && view.page) { title = `${view.page.title} | ${s.siteName}`; desc = view.page.subtitle || strip(view.page.content).slice(0, 150) || desc; url = u.page(view.page.slug); if (view.page.heroImage) image = abs(origin, view.page.heroImage); }
    if (view.kind === 'board' && view.board) { title = `${view.board.name} | ${s.siteName}`; desc = view.board.description || `${s.siteName} ${view.board.name}`; url = u.board(view.board.slug); }
    if (view.kind === 'post' && view.post) { title = `${view.post.title} | ${s.siteName}`; desc = strip(view.post.content).slice(0, 150) || desc; url = u.post(view.board.slug, view.post.id); type = 'article'; const img = view.post.thumbnail || (String(view.post.content || '').match(/<img[^>]+src=["']([^"']+)/i) || [])[1]; if (img) image = abs(origin, img); }
    desc = desc.replace(/\s+/g, ' ').trim();
    const ld = jsonLd(db, origin, view);
    const tags = [
      `<link rel="canonical" href="${esc(url)}">`,
      g.keywords ? `<meta name="keywords" content="${esc(g.keywords)}">` : '',
      `<meta property="og:type" content="${type}">`, `<meta property="og:site_name" content="${esc(s.siteName)}">`, `<meta property="og:locale" content="ko_KR">`,
      `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`, `<meta property="og:url" content="${esc(url)}">`,
      image ? `<meta property="og:image" content="${esc(image)}">` : '',
      `<meta name="twitter:card" content="summary_large_image">`,
      g.verifyNaver ? `<meta name="naver-site-verification" content="${esc(g.verifyNaver)}">` : '',
      g.verifyGoogle ? `<meta name="google-site-verification" content="${esc(g.verifyGoogle)}">` : '',
      g.verifyBing ? `<meta name="msvalidate.01" content="${esc(g.verifyBing)}">` : '',
      g.llms ? `<link rel="alternate" type="text/markdown" title="llms.txt" href="${esc(origin)}/llms.txt">` : '',
      ld ? `<script type="application/ld+json">${ld}</script>` : '',
    ].filter(Boolean).join('\n');
    return { title, desc, tags };
  }

  /* ---------- AI가 바로 읽는 본문 (자바스크립트 없이도 읽힘) ---------- */
  function body(db, origin, view = { kind: 'home' }, assetBase = '') {
    const g = cfgOf(db); if (!g.ssr) return '';
    const { s, products, faqs, pages, boards, posts } = data(db); const u = urls(origin);
    const contact = `<h2>연락처</h2><ul><li>24시간 장례접수: <a href="tel:${esc(String(s.phoneEmergency || '').replace(/\D/g, ''))}">${esc(s.phoneEmergency)}</a> (${esc(s.phoneEmergencyHours || '')})</li><li>장례 상담: <a href="tel:${esc(String(s.phoneConsult || '').replace(/\D/g, ''))}">${esc(s.phoneConsult)}</a> (${esc(s.phoneConsultHours || '')})</li>${s.email ? `<li>이메일: ${esc(s.email)}</li>` : ''}${s.corpEmail ? `<li>기업 제휴: ${esc(s.corpEmail)}</li>` : ''}<li>${esc(s.company || '')} · ${esc(s.address || '')}</li></ul>`;
    const nav = `<h2>안내 페이지</h2><ul>${pages.map((p) => `<li><a href="${esc(u.page(p.slug))}">${esc(p.title)}</a>${p.subtitle ? ` — ${esc(p.subtitle)}` : ''}</li>`).join('')}${boards.map((b) => `<li><a href="${esc(u.board(b.slug))}">${esc(b.name)}</a></li>`).join('')}</ul>`;
    let html = '';
    if (view.kind === 'home') {
      const pr = priceRange(products);
      html = `<h1>${esc(s.siteName)} — ${esc(g.tagline)}</h1><p>${esc(g.summary)}</p><ul>${lines(g.facts).map((f) => `<li>${esc(f)}</li>`).join('')}${pr ? `<li>장례 상품 정찰가: ${won(pr[0])}원 ~ ${won(pr[1])}원</li>` : ''}</ul>
<h2>장례 상품과 정찰가 (후불 정산)</h2>${products.map((p) => `<section><h3>${esc(p.name)} — ${won(p.price)}원</h3><p>${esc([p.subtitle, p.summary].filter(Boolean).join('. '))}</p>${(p.items || []).length ? `<ul>${p.items.map((i) => `<li>${esc(i.category ? i.category + ' · ' : '')}${esc(i.name)}${i.detail ? `: ${esc(i.detail)}` : ''}</li>`).join('')}</ul>` : ''}</section>`).join('')}
${faqs.length ? `<h2>자주 묻는 질문</h2><dl>${faqs.map((f) => `<dt>${esc(f.question)}</dt><dd>${esc(strip(f.answer))}</dd>`).join('')}</dl>` : ''}
${posts.length ? `<h2>장례 정보</h2><ul>${posts.slice(0, 12).map((p) => { const b = boards.find((x) => x.id === p.boardId); return `<li><a href="${esc(u.post(b.slug, p.id))}">${esc(p.title)}</a></li>`; }).join('')}</ul>` : ''}
${nav}${contact}`;
    }
    if (view.kind === 'page' && view.page) html = `<h1>${esc(view.page.title)}</h1>${view.page.subtitle ? `<p>${esc(view.page.subtitle)}</p>` : ''}${view.page.content || ''}${contact}`;
    if (view.kind === 'board' && view.board) html = `<h1>${esc(view.board.name)}</h1><ul>${posts.filter((p) => p.boardId === view.board.id).map((p) => `<li><a href="${esc(u.post(view.board.slug, p.id))}">${esc(p.title)}</a></li>`).join('')}</ul>${contact}`;
    if (view.kind === 'post' && view.post) html = `<article><h1>${esc(view.post.title)}</h1>${view.post.content || ''}</article>${contact}`;
    return html ? `<div id="geo-ssr" class="geo-ssr" aria-hidden="true">${html.replace(/<img /g, '<img loading="lazy" ').replace(/(src|href)="\/(?!\/)/g, `$1="${assetBase}/`)}</div>` : '';
  }

  /* ---------- 파일 ---------- */
  function robots(db, origin) {
    const g = cfgOf(db);
    const rules = ['Allow: /', 'Disallow: /admin/', 'Disallow: /api/admin/'];
    const out = ['# 3일의약속 robots.txt (관리자 > AI 검색 최적화에서 자동 생성)', 'User-agent: *', ...rules, ''];
    for (const [k] of BOTS) out.push(`User-agent: ${k}`, ...(g.bots[k] ? rules : ['Disallow: /']), '');
    out.push(`Sitemap: ${origin}/sitemap.xml`);
    return out.join('\n') + '\n';
  }
  function sitemap(db, origin) {
    const { s, pages, boards, posts } = data(db); const u = urls(origin);
    const day = (d) => (d ? String(d).slice(0, 10) : '');
    const allPages = (db.pages || []).filter((p) => p.visible);
    const items = [[u.home, day(s.updatedAt) || day(new Date().toISOString()), '1.0'], ...allPages.map((p) => [u.page(p.slug), day(p.updatedAt), pages.includes(p) ? '0.8' : '0.3']), ...boards.map((b) => [u.board(b.slug), day((posts.find((p) => p.boardId === b.id) || {}).createdAt), '0.6']), ...posts.map((p) => { const b = boards.find((x) => x.id === p.boardId); return [u.post(b.slug, p.id), day(p.updatedAt || p.createdAt), '0.5']; })];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.map(([loc, lm, pr]) => `  <url><loc>${esc(loc)}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ''}<priority>${pr}</priority></url>`).join('\n')}\n</urlset>\n`;
  }
  function llms(db, origin, full = false) {
    const g = cfgOf(db); const { s, products, faqs, pages, boards, posts } = data(db); const u = urls(origin); const pr = priceRange(products);
    const md = [`# ${s.siteName}`, '', `> ${g.tagline}`, '', g.summary, '', '## 핵심 정보', '', ...lines(g.facts).map((f) => `- ${f}`)];
    if (pr) md.push(`- 장례 상품 정찰가: ${won(pr[0])}원 ~ ${won(pr[1])}원 (후불 정산)`);
    md.push(`- 24시간 장례접수: ${s.phoneEmergency} (${s.phoneEmergencyHours || ''})`, `- 장례 상담: ${s.phoneConsult} (${s.phoneConsultHours || ''})`);
    if (g.areaServed) md.push(`- 서비스 지역: ${g.areaServed}`);
    if (s.address) md.push(`- 주소: ${s.company ? s.company + ', ' : ''}${s.address}`);
    if (s.email) md.push(`- 이메일: ${s.email}`);
    if (s.corpEmail) md.push(`- 기업 제휴 문의: ${s.corpEmail}`);
    md.push('', '## 장례 상품 (정찰가 · 후불 정산)', '', ...products.map((p) => `- [${p.name}](${u.home}#products): ${won(p.price)}원 — ${[p.subtitle, p.summary].filter(Boolean).join('. ')}`));
    if (full) products.forEach((p) => { md.push('', `### ${p.name} 구성 (${won(p.price)}원)`, '', ...(p.items || []).map((i) => `- ${i.category ? i.category + ' · ' : ''}${i.name}${i.detail ? ': ' + i.detail : ''}`)); });
    if (faqs.length) { md.push('', '## 자주 묻는 질문', ''); faqs.forEach((f) => md.push(`### ${f.question}`, '', strip(f.answer), '')); }
    md.push('', '## 주요 페이지', '', `- [홈페이지](${u.home}): ${s.seoDescription || g.tagline}`, ...pages.map((p) => `- [${p.title}](${u.page(p.slug)})${p.subtitle ? ': ' + p.subtitle : ''}`), ...boards.map((b) => `- [${b.name}](${u.board(b.slug)})`));
    if (posts.length) { md.push('', '## 장례 정보 글', '', ...posts.slice(0, full ? 200 : 20).map((p) => { const b = boards.find((x) => x.id === p.boardId); return `- [${p.title}](${u.post(b.slug, p.id)})`; })); }
    if (full) {
      pages.forEach((p) => md.push('', `## ${p.title}`, '', p.subtitle || '', '', strip(p.content)));
      posts.slice(0, 200).forEach((p) => md.push('', `## ${p.title}`, '', strip(p.content)));
    } else if (g.llmsFull) md.push('', '## 전체 내용', '', `- [llms-full.txt](${origin}/llms-full.txt): 상품 구성·페이지·장례 정보 글 전체 본문`);
    return md.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
  }

  /* ---------- 점검표 ---------- */
  function audit(db) {
    const g = cfgOf(db); const { s, products, faqs, pages, posts } = data(db);
    const searchBots = BOTS.filter((b) => b[3] === 'search').map((b) => b[0]);
    const blocked = searchBots.filter((k) => !g.bots[k]);
    const sd = String(s.seoDescription || '');
    return [
      [/^https:\/\//.test(s.siteUrl || ''), '실제 홈페이지 주소(https) 입력', '기본정보·SEO > 홈페이지 주소. 모든 링크·사이트맵이 이 주소로 만들어집니다.'],
      [String(g.summary || '').length >= 150, 'AI용 소개문 150자 이상', 'AI가 "3일의약속이 뭐야?"에 그대로 인용하는 문단입니다. 누가, 무엇을, 어떻게, 얼마에를 넣으세요.'],
      [lines(g.facts).length >= 4, '핵심 사실 4개 이상', '숫자·고유명사가 들어간 짧은 사실이 AI 답변에 잘 인용됩니다.'],
      [products.length > 0 && products.every((p) => Number(p.price) > 0), '노출 상품 모두 가격 공개', '가격이 있어야 "상조 비용 얼마?" 같은 질문에 인용됩니다.'],
      [faqs.length >= 6, `자주 묻는 질문 6개 이상 (지금 ${faqs.length}개)`, '사람들이 실제로 AI에게 묻는 질문을 그대로 제목으로 쓰세요.'],
      [!!(s.phoneEmergency && s.address && s.email), '대표 전화·주소·이메일', '업체 신뢰 정보입니다.'],
      [sd.length >= 50 && sd.length <= 160, `검색 설명문 50~160자 (지금 ${sd.length}자)`, '기본정보·SEO > 검색 설명문'],
      [!blocked.length, blocked.length ? `AI 검색 봇 차단됨: ${blocked.join(', ')}` : 'AI 검색 봇 허용', '검색용 봇을 막으면 AI 답변에 인용되지 않습니다.'],
      [!!g.ssr, 'AI가 읽는 본문 제공 켜짐', '대부분의 AI 봇은 자바스크립트를 실행하지 않습니다.'],
      [!!g.llms, 'llms.txt 제공', 'AI용 사이트 요약 파일입니다.'],
      [!!(g.verifyNaver && g.verifyGoogle), '네이버·구글 사이트 인증', '네이버 서치어드바이저, 구글 서치콘솔에 사이트맵을 제출하세요.'],
      [pages.every((p) => p.subtitle), '안내 페이지마다 설명(부제목)', '페이지 관리 > 부제목'],
      [posts.length >= 5, `장례 정보 글 5개 이상 (지금 ${posts.length}개)`, '절차·비용·서류 같은 실용 정보 글이 AI 인용을 늘립니다.'],
      [!!s.ogImage, '대표 이미지(공유 이미지)', '기본정보·SEO > 공유 이미지'],
    ].map(([ok, label, tip]) => ({ ok: !!ok, label, tip }));
  }

  /* ---------- HTML 템플릿에 넣기 ---------- */
  function inject(html, db, origin, view, assetBase = '') {
    const h = head(db, origin, view);
    let out = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(h.title)}</title>`);
    out = /<meta name="description"[^>]*>/.test(out) ? out.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(h.desc)}">`) : out.replace('</head>', `<meta name="description" content="${esc(h.desc)}">\n</head>`);
    out = out.replace('</head>', `${h.tags}\n</head>`);
    const b = body(db, origin, view, assetBase);
    if (b) out = out.replace(/(<main[^>]*>)/, `$1\n${b}`);
    return out;
  }
  function viewOf(db, file, q) {
    if (file === 'page') { const page = (db.pages || []).find((p) => p.slug === q.p && p.visible); return page ? { kind: 'page', page } : { kind: 'none' }; }
    if (file === 'board') {
      const board = (db.boards || []).find((b) => b.slug === q.b && b.visible); if (!board) return { kind: 'none' };
      if (q.id) { const post = (db.posts || []).find((p) => p.id === q.id && p.visible && p.boardId === board.id); return post ? { kind: 'post', board, post } : { kind: 'board', board }; }
      return { kind: 'board', board };
    }
    return { kind: 'home' };
  }

  return { BOTS, DEFAULTS, cfgOf, jsonLd, head, body, robots, sitemap, llms, audit, inject, viewOf };
});
