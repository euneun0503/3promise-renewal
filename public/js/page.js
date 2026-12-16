/* 자유 페이지 */
(async () => {
  const site = await bootSite();
  const slug = new URLSearchParams(location.search).get('p');
  const main = $('#main');
  try {
    const p = await api('/api/pages/' + encodeURIComponent(slug));
    const m = site.menus.find((x) => x.type === 'page' && x.target === slug);
    const parent = m && (m.parentId ? site.menus.find((x) => x.id === m.parentId) : m);
    const sibs = parent ? site.menus.filter((x) => x.parentId === parent.id) : [];
    document.title = p.title + ' | ' + site.settings.siteName;
    const s = site.settings;
    const canShare = !p.hideCta && p.shareButton !== false;
    main.innerHTML = `<section class="sub-hero hero-${esc(p.heroStyle || 'black')}" style="${p.heroImage ? `background-image:url('${esc(asset(p.heroImage))}')` : ''}"><div class="wrap"><p class="crumb">HOME${parent ? ' · ' + esc(parent.label) : ''} · ${esc(p.title)}</p><h1>${esc(p.title)}</h1>${p.subtitle ? `<p>${esc(p.subtitle)}</p>` : ''}
      ${canShare ? `<button class="btn btn-share page-share" data-pshare>${icon('arrow')} 카카오톡 나에게 보내기 · 공유</button>` : ''}</div></section>
      ${sibs.length ? `<nav class="sub-tabs"><div class="wrap">${sibs.map((x) => `<a ${linkAttr(x)} class="${m && x.id === m.id ? 'on' : ''}">${esc(x.label)}</a>`).join('')}</div></nav>` : ''}
      <div class="content-area"><div class="wrap" style="max-width:960px"><div class="prose">${p.content || ''}</div>
      ${p.hideCta ? '' : `<div class="page-cta"><div><strong>상담이 필요하신가요?</strong><p style="color:var(--muted)">장례상담 ${esc(s.phoneConsult)} · 24시간 장례접수 ${esc(s.phoneEmergency)}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap">${canShare ? `<button class="btn btn-share" style="margin:0;height:54px" data-pshare>${icon('arrow')} 나에게 공유하기</button>` : ''}<a class="btn btn-accent" href="index.html#contact">상담 신청하기</a></div></div>`}
      </div></div>`;
    main.addEventListener('click', (e) => {
      if (!e.target.closest('[data-pshare]')) return;
      openShare({ url: location.href.split('#')[0], title: `${p.title} 안내 | ${s.siteName}`, text: p.subtitle || p.title, button: '자세히 보기', image: p.heroImage ? new URL(asset(p.heroImage), location.href).href : undefined });
    });
  } catch (e) {
    main.innerHTML = `<div class="wrap empty">${esc(e.message)}<br><br><a class="btn btn-line btn-sm" href="index.html">홈으로</a></div>`;
  }
  linkifyPhones();
})();
