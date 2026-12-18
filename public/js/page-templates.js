/**
 * 구조형 페이지 (관리자 > 페이지 관리에서 칸별로 수정)
 *  - about      : 회사소개 (헬스조선 소개 · CEO 인사말 탭 · BI 소개 탭)
 *  - membership : 헬스플러스 멤버십 소개
 * 홈페이지(page.js)와 관리자(검색엔진용 본문 생성)가 함께 씁니다.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PAGE_TPL = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const br = (s) => esc(s).replace(/\n/g, '<br>');
  // 빈 줄로 문단 나누기
  const paras = (s) => String(s || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${br(p)}</p>`).join('');
  const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

  const TEMPLATES = {
    about: { label: '회사소개 (CEO 인사말 · BI 탭)' },
    membership: { label: '헬스플러스 멤버십 소개' },
  };

  /* 각 틀의 부분(섹션). 관리자에서 부분별로 HTML을 직접 쓰면 그 부분만 바뀝니다. */
  const SECTIONS = {
    about: [['intro', '헬스조선 소개 (맨 위)'], ['ceo', 'CEO 인사말 탭 내용'], ['bi', 'BI소개 탭 내용']],
    membership: [['hero', '맨 위 배너'], ['pillars', '소개 (休·生·終)'], ['benefits', '주요 혜택'], ['guides', '사용 설명서'], ['cta', '맨 아래 가입 안내']],
  };
  const custom = (p, key) => { const x = p['secHtml_' + key]; return x && String(x).trim() ? String(x) : ''; };
  const fx = (h, s) => (h && h.fix ? h.fix(s) : s);

  /* ---------- 회사소개 ---------- */
  const ABOUT = {
    intro: (p, h, img) => `<section class="ab-intro">
        <h2 class="ab-head">${p.introHeadStrong ? `<b>${esc(p.introHeadStrong)}</b> ` : ''}${esc(p.introHead || '')}</h2>
        <div class="ab-text">${br(p.introText)}</div>
        ${img(p.introLogo, '헬스조선 로고', 'ab-logo')}
      </section>`,
    ceo: (p, h, img) => `<div class="ceo-wrap">
          ${p.ceoPhoto ? `<figure class="ceo-photo">${img(p.ceoPhoto, (p.ceoTitle || '') + ' ' + (p.ceoName || ''))}${p.ceoTitle || p.ceoName ? `<figcaption>${esc(p.ceoTitle || '')} <b>${esc(p.ceoName || '')}</b></figcaption>` : ''}</figure>` : ''}
          <div class="ceo-body">
            ${p.ceoHeadline ? `<h3 class="ceo-headline">${br(p.ceoHeadline)}</h3>` : ''}
            <div class="ceo-text">${paras(p.ceoText)}</div>
            <div class="ceo-sign">${p.ceoDate ? `<span class="d">${esc(p.ceoDate)}</span>` : ''}<span class="n">${esc(p.ceoSignLine || '')}</span>${img(p.ceoSign, '서명', 'sig')}</div>
          </div>
        </div>`,
    bi: (p, h, img) => `<div class="bi-block bi-concept">
          <h3>${esc(p.biConceptTitle || 'Design Concept')}</h3>
          <div class="bi-row">${img(p.biImage, 'BI', 'bi-main')}<div class="bi-desc">${paras(p.biConceptText)}</div></div>
        </div>
        ${(p.biBasic || []).length ? `<div class="bi-block"><h3>${esc(p.biBasicTitle || 'Basic Concept')}</h3><div class="bi-basic">${p.biBasic.map((b) => `<figure>${img(b.image, b.label)}<figcaption>${esc(b.label)}</figcaption></figure>`).join('')}</div></div>` : ''}
        ${(p.biColors || []).length ? `<div class="bi-block"><h3>${esc(p.biColorTitle || 'Color System')}</h3><div class="bi-colors">${p.biColors.map((c) => `<div class="bi-color"><span class="chip" style="background:${/^#[0-9a-f]{3,8}$/i.test(c.hex || '') ? c.hex : '#ccc'}"></span><div><b>${esc(c.name)}</b>${[c.pantone, c.cmyk, c.rgb].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</div></div>`).join('')}</div></div>` : ''}`,
  };
  function about(p, h) {
    const img = (u, alt, cls) => (u ? `<img class="${cls || ''}" src="${esc(h.asset(u))}" alt="${esc(alt || '')}" loading="lazy">` : '');
    const part = (k) => custom(p, k) ? `<div class="tpl-custom" data-sec="${k}">${fx(h, custom(p, k))}</div>` : ABOUT[k](p, h, img);
    const tabs = [['ceo', p.ceoTabLabel || 'CEO 인사말'], ['bi', p.biTabLabel || 'BI소개']];
    return `<div class="tpl-about">
      ${part('intro')}
      <div class="ab-tabs" role="tablist">${tabs.map(([k, t], i) => `<button type="button" role="tab" data-ab-tab="${k}" aria-selected="${i === 0}" class="${i === 0 ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>
      <section class="ab-panel on" data-ab-panel="ceo" role="tabpanel">
        ${part('ceo')}
      </section>
      <section class="ab-panel" data-ab-panel="bi" role="tabpanel" hidden>
        ${part('bi')}
      </section>
    </div>`;
  }

  /* ---------- 헬스플러스 멤버십 ---------- */
  const MEM = {
    hero: (p, h, img, join) => `<section class="mem-hero"${p.bannerImage ? ` style="--mem-hero:url('${esc(h.asset(p.bannerImage))}')"` : ''}>
        <div class="mem-hero-in">
          <h2>${br(p.heroTitle)}</h2>
          ${p.heroText ? `<p>${br(p.heroText)}</p>` : ''}
          <a class="mem-btn" href="${join}">${esc(p.heroButton || '회원가입 바로가기')}</a>
        </div>
      </section>`,
    pillars: (p) => `<section class="mem-sec">
        ${p.pillarEyebrow ? `<p class="mem-eye">${esc(p.pillarEyebrow)}</p>` : ''}
        <h2 class="mem-title">${br(p.pillarTitle)}</h2>
        ${p.pillarText ? `<p class="mem-lead">${br(p.pillarText)}</p>` : ''}
        <div class="mem-pillars">${(p.pillars || []).map((x) => `<div><h3>${esc(x.title)}</h3><p>${br(x.text)}</p></div>`).join('')}</div>
      </section>`,
    benefits: (p, h, img) => `<section class="mem-sec mem-benefit">
        ${p.benefitEyebrow ? `<p class="mem-eye">${esc(p.benefitEyebrow)}</p>` : ''}
        <h2 class="mem-title">${br(p.benefitTitle)}</h2>
        <div class="mem-benefit-row${p.benefitImage ? '' : ' no-img'}">
          ${p.benefitImage ? `<div class="mem-benefit-img">${img(p.benefitImage, '헬스플러스 혜택')}</div>` : ''}
          <div class="mem-benefits">${(p.benefits || []).map((x) => `<div class="mem-b">${img(x.image, x.title)}<h3>${esc(x.title)}</h3><p>${br(x.text)}</p></div>`).join('')}</div>
        </div>
        ${p.benefitNote ? `<p class="mem-note">${br(p.benefitNote)}</p>` : ''}
      </section>`,
    guides: (p, h, img) => `<section class="mem-sec">
        ${p.guideEyebrow ? `<p class="mem-eye">${esc(p.guideEyebrow)}</p>` : ''}
        <h2 class="mem-title">${br(p.guideTitle)}</h2>
        <div class="mem-guide">${(p.guides || []).map((x) => `<article>${img(x.image, x.title)}<div><h3>${esc(x.title)}</h3><ul>${lines(x.text).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div></article>`).join('')}</div>
      </section>`,
    cta: (p, h, img, join) => `<section class="mem-cta">
        <h2>${br(p.ctaTitle)}</h2>${p.ctaText ? `<p>${br(p.ctaText)}</p>` : ''}
        <a class="mem-btn" href="${join}">${esc(p.ctaButton || '회원가입 바로가기')}</a>
      </section>`,
  };
  const SHOW = { pillars: 'showPillars', benefits: 'showBenefits', guides: 'showGuides', cta: 'showCta' };
  function membership(p, h) {
    const img = (u, alt) => (u ? `<img src="${esc(h.asset(u))}" alt="${esc(alt || '')}" loading="lazy">` : '');
    const join = esc(p.joinUrl || 'join.html');
    const part = (k) => (SHOW[k] && p[SHOW[k]] === false ? '' : custom(p, k) ? `<div class="tpl-custom" data-sec="${k}">${fx(h, custom(p, k))}</div>` : MEM[k](p, h, img, join));
    return `<div class="tpl-mem">
      ${Object.keys(MEM).map(part).join('\n      ')}
    </div>`;
  }

  /** 관리자 "지금 모양 불러오기": 그 부분을 지금 칸 내용 그대로 HTML로 만들어 줌 (직접 쓴 HTML은 빼고) */
  function sectionHtml(p, key, h) {
    const q = { ...p }; Object.keys(q).forEach((k) => { if (k.startsWith('secHtml_')) delete q[k]; });
    if (p.template === 'about' && ABOUT[key]) { const img = (u, alt, cls) => (u ? `<img class="${cls || ''}" src="${esc(h.asset(u))}" alt="${esc(alt || '')}" loading="lazy">` : ''); return ABOUT[key](q, h, img).trim(); }
    if (p.template === 'membership' && MEM[key]) { const img = (u, alt) => (u ? `<img src="${esc(h.asset(u))}" alt="${esc(alt || '')}" loading="lazy">` : ''); return MEM[key](q, h, img, esc(p.joinUrl || 'join.html')).trim(); }
    return '';
  }

  /** 검색엔진·글자만 보는 화면용 본문 (관리자에서 저장할 때 content 로 함께 저장) */
  function toHtml(p) {
    const P = (s) => paras(s);
    if (p.htmlMode && String(p.customHtml || '').trim()) return String(p.customHtml);
    if (p.template === 'about') {
      return `<h2>${esc([p.introHeadStrong, p.introHead].filter(Boolean).join(' '))}</h2>${P(p.introText)}
        <h2>${esc(p.ceoTabLabel || 'CEO 인사말')}</h2>${P(p.ceoText)}<p>${esc([p.ceoDate, p.ceoSignLine].filter(Boolean).join(' '))}</p>
        <h2>${esc(p.biTabLabel || 'BI소개')}</h2><h3>${esc(p.biConceptTitle || '')}</h3>${P(p.biConceptText)}
        ${(p.biColors || []).map((c) => `<p>${esc([c.name, c.pantone, c.cmyk, c.rgb].filter(Boolean).join(' · '))}</p>`).join('')}`;
    }
    if (p.template === 'membership') {
      return `<h2>${esc(String(p.heroTitle || '').replace(/\n/g, ' '))}</h2><p>${esc(p.heroText)}</p>
        <h2>${esc(p.pillarTitle)}</h2><p>${esc(p.pillarText)}</p>${(p.pillars || []).map((x) => `<h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>`).join('')}
        <h2>${esc(p.benefitTitle)}</h2>${(p.benefits || []).map((x) => `<h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>`).join('')}<p>${esc(p.benefitNote)}</p>
        <h2>${esc(p.guideTitle)}</h2>${(p.guides || []).map((x) => `<h3>${esc(x.title)}</h3><ul>${lines(x.text).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`).join('')}
        <h2>${esc(p.ctaTitle)}</h2><p>${esc(p.ctaText)}</p>`;
    }
    return p.content || '';
  }

  function render(p, helpers) {
    // 페이지 전체를 HTML로 직접 쓴 경우 (틀의 꾸밈 클래스는 그대로 쓸 수 있음)
    if (p.template && TEMPLATES[p.template] && p.htmlMode && String(p.customHtml || '').trim()) return `<div class="tpl-custom tpl-${p.template === 'about' ? 'about' : 'mem'}-page">${fx(helpers, p.customHtml)}</div>`;
    if (p.template === 'about') return about(p, helpers);
    if (p.template === 'membership') return membership(p, helpers);
    return null;
  }

  /** 탭 동작 (회사소개) — #bi 로 들어오면 BI 탭을 엽니다 */
  function bind(root) {
    const show = (k) => {
      root.querySelectorAll('[data-ab-tab]').forEach((b) => { const on = b.dataset.abTab === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      root.querySelectorAll('[data-ab-panel]').forEach((x) => { const on = x.dataset.abPanel === k; x.classList.toggle('on', on); x.hidden = !on; });
    };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-ab-tab]'); if (b) { show(b.dataset.abTab); history.replaceState(null, '', '#' + b.dataset.abTab); } });
    const hsh = (typeof location !== 'undefined' && location.hash || '').slice(1);
    if (hsh === 'bi' || hsh === 'ceo') show(hsh);
  }

  return { TEMPLATES, SECTIONS, render, bind, toHtml, sectionHtml };
});
