/* 자유 페이지 */
(async () => {
  const site = await bootSite();
  const slug = new URLSearchParams(location.search).get('p') || document.body.dataset.geoPage;
  const main = $('#main');
  try {
    const p = await api('/api/pages/' + encodeURIComponent(slug));
    const m = site.menus.find((x) => x.type === 'page' && x.target === slug);
    const parent = m && (m.parentId ? site.menus.find((x) => x.id === m.parentId) : m);
    const sibs = parent ? site.menus.filter((x) => x.parentId === parent.id) : [];
    if (!document.body.dataset.geoRendered) document.title = p.title + ' | ' + site.settings.siteName;
    const s = site.settings;
    const canShare = !p.hideCta && p.shareButton !== false;
    const tpl = window.PAGE_TPL ? PAGE_TPL.render(p, { asset, fix: fixHtml }) : null;
    const downloadLabel = slug === 'corporate' ? '소개서 다운받기' : (p.downloadLabel || '소개서 다운받기');
    main.innerHTML = `${p.hideHero ? '' : `<section class="sub-hero hero-${esc(p.heroStyle || 'black')}" style="${p.heroImage ? `background-image:url('${esc(asset(p.heroImage))}')` : ''}"><div class="wrap"><p class="crumb">HOME${parent ? ' · ' + esc(parent.label) : ''} · ${esc(p.title)}</p><h1>${esc(p.title)}</h1>${p.subtitle ? `<p>${esc(p.subtitle)}</p>` : ''}
      <div class="hero-acts">${p.downloadUrl ? `<a class="btn btn-dl" href="${esc(asset(p.downloadUrl))}" download="${esc(p.downloadName || '')}">${esc(downloadLabel)}</a>` : ''}${canShare ? shareIcons() : ''}</div></div></section>`}
      ${sibs.length ? `<nav class="sub-tabs"><div class="wrap">${sibs.map((x) => `<a ${linkAttr(x)} class="${m && x.id === m.id ? 'on' : ''}">${esc(x.label)}</a>`).join('')}</div></nav>` : ''}
      <div class="content-area${tpl ? ' tpl-area' : ''}"><div class="wrap" style="max-width:${tpl ? '1160px' : '960px'}">${tpl || `<div class="prose">${fixHtml(p.content)}</div>`}
      ${p.hideCta ? '' : `<div class="page-cta cta-${esc(p.ctaStyle || 'black')}"><div class="cta-info"><span class="cta-eye">CONSULTING</span><strong>${esc(p.title)}, 전문 상담사가 함께 찾아드립니다</strong><ul class="cta-contacts"><li><em>장례상담</em><a class="tel-link" href="tel:${esc(String(s.phoneConsult||'').replace(/[^0-9+]/g,''))}">${esc(s.phoneConsult)}</a></li><li><em>24시간 장례접수</em><a class="tel-link" href="tel:${esc(String(s.phoneEmergency||'').replace(/[^0-9+]/g,''))}">${esc(s.phoneEmergency)}</a></li>${slug === 'corporate' && s.corpEmail ? `<li><em>담당자 메일</em><a class="mail-link" href="mailto:${esc(s.corpEmail)}?subject=${encodeURIComponent('[기업 제휴 문의]')}">${esc(s.corpEmail)}</a></li>` : ''}</ul></div><div class="cta-side"><div class="cta-btns">${p.downloadUrl ? `<a class="btn btn-ghost-light" href="${esc(asset(p.downloadUrl))}" download="${esc(p.downloadName || '')}">${esc(downloadLabel)}</a>` : ''}<a class="btn btn-accent" href="index.html#contact">상담 신청하기</a></div>${canShare ? shareIcons('공유하기') : ''}</div></div>`}
      </div></div>`;
    if (p.downloadUrl) main.querySelectorAll('[data-brochure]').forEach((a) => { a.href = asset(p.downloadUrl); if (p.downloadName) a.setAttribute('download', p.downloadName); if (slug === 'corporate') a.textContent = downloadLabel; });
    if (tpl) PAGE_TPL.bind(main);
    main.querySelectorAll('.prose tr:first-child').forEach((tr) => { if (tr.querySelectorAll('th').length > 1) tr.classList.add('thead-row'); });
    main.addEventListener('click', (e) => {
      const me = e.target.closest('[data-share-me]'), op = e.target.closest('[data-share-open]');
      if (!me && !op) return;
      const data = { url: location.href.split('#')[0], title: `${p.title} 안내 | ${s.siteName}`, text: p.subtitle || p.title, button: '자세히 보기', image: p.heroImage ? new URL(asset(p.heroImage), location.href).href : undefined };
      me ? shareToMe(data) : openShare(data);
    });
  } catch (e) {
    main.innerHTML = `<div class="wrap empty">${esc(e.message)}<br><br><a class="btn btn-line btn-sm" href="index.html">홈으로</a></div>`;
  }
  linkifyPhones();
  pageReady();
})();
