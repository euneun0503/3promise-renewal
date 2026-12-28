/* 게시판 목록/상세 */
function subNav(site, type, target) {
  const m = site.menus.find((x) => x.type === type && x.target === target);
  const parent = m && (m.parentId ? site.menus.find((x) => x.id === m.parentId) : m);
  const sibs = parent ? site.menus.filter((x) => x.parentId === parent.id) : [];
  return { parent, html: sibs.length ? `<nav class="sub-tabs"><div class="wrap">${sibs.map((x) => `<a ${linkAttr(x)} class="${x.id === m.id ? 'on' : ''}">${esc(x.label)}</a>`).join('')}</div></nav>` : '' };
}
// 홍보관: 매체 이름 (링크 주소로 자동 판별, 관리자에서 직접 정할 수도 있음)
const MEDIA = { blog: '네이버 블로그', instagram: '인스타그램', youtube: '유튜브', facebook: '페이스북', threads: '스레드', etc: '' };
function mediaOf(p) {
  const u = String(p.linkUrl || '');
  const k = p.media && MEDIA[p.media] !== undefined ? p.media : /blog\.naver|m\.blog/.test(u) ? 'blog' : /instagram\.com/.test(u) ? 'instagram' : /youtu\.?be/.test(u) ? 'youtube' : /facebook\.com/.test(u) ? 'facebook' : /threads\.(net|com)/.test(u) ? 'threads' : 'etc';
  return { k, label: p.mediaName || MEDIA[k] || '' };
}
(async () => {
  const site = await bootSite();
  const qs = new URLSearchParams(location.search);
  const slug = qs.get('b') || document.body.dataset.geoBoard, id = qs.get('id') || document.body.dataset.geoPost, page = qs.get('page') || 1, q = qs.get('q') || '';
  const main = $('#main');
  try {
    if (id) {
      const { board, post, prev, next } = await api('/api/posts/' + encodeURIComponent(id));
      const nav = subNav(site, 'board', board.slug);
      if (!document.body.dataset.geoRendered) document.title = post.title + ' | ' + site.settings.siteName;
      main.innerHTML = `<section class="sub-hero hero-${esc(board.heroStyle || 'black')}"><div class="wrap"><p class="crumb">HOME · ${esc(nav.parent?.label || '')} · ${esc(board.name)}</p><h1>${esc(board.name)}</h1>${board.description ? `<p>${esc(board.description)}</p>` : ''}</div></section>${nav.html}
        <div class="content-area"><div class="wrap" style="max-width:960px">
          <div class="post-hd"><h2>${post.isNotice ? '<i class="tag-n">공지</i>' : ''}${esc(post.title)}</h2><div class="meta"><span>${esc(post.author || '관리자')}</span>${board.showDate !== false ? `<span>${ymd(post.createdAt)}</span>` : ''}${post.views ? `<span>조회 ${won(post.views)}</span>` : ''}</div></div>
          <div class="prose">${fixHtml(post.content)}</div>
          <div class="post-nav">${next ? `<a href="board.html?b=${esc(board.slug)}&id=${next.id}"><b>다음글</b>${esc(next.title)}</a>` : ''}${prev ? `<a href="board.html?b=${esc(board.slug)}&id=${prev.id}"><b>이전글</b>${esc(prev.title)}</a>` : ''}</div>
          <div class="post-foot"><a class="btn btn-line btn-sm" href="board.html?b=${esc(board.slug)}">목록으로</a></div>
        </div></div>`;
    } else {
      const d = await api(`/api/boards/${encodeURIComponent(slug)}?page=${page}&q=${encodeURIComponent(q)}`);
      const b = d.board;
      const nav = subNav(site, 'board', b.slug);
      if (!document.body.dataset.geoRendered) document.title = b.name + ' | ' + site.settings.siteName;
      const link = (p) => `board.html?b=${esc(b.slug)}&id=${p.id}`;
      const list = !d.posts.length ? `<div class="empty">${q ? '검색 결과가 없습니다.' : '등록된 글이 없습니다.'}</div>` :
        b.skin === 'promo'
          ? `<div class="bpromo">${d.posts.map((p) => { const mm = mediaOf(p); const to = p.linkUrl || link(p); const ext = !!p.linkUrl; return `<a href="${esc(to)}"${ext ? ' target="_blank" rel="noopener"' : ''} class="pm-${mm.k}" aria-label="${esc((mm.label ? mm.label + ' · ' : '') + p.title)}${ext ? ' (새 창으로 열림)' : ''}"><div class="th"${p.thumbnail ? ` style="background-image:url('${esc(asset(p.thumbnail))}')"` : ''}>${mm.k === 'youtube' ? '<span class="play" aria-hidden="true"></span>' : ''}</div><span class="media"><i aria-hidden="true"></i>${esc(mm.label)}</span><h3>${esc(p.title)}</h3></a>`; }).join('')}</div>`
          : b.skin === 'gallery'
          ? `<div class="bgal">${d.posts.map((p) => `<a href="${link(p)}"><div class="th" style="background-image:url('${esc(asset(p.thumbnail))}')"></div><h3>${p.isNotice ? '<i class="tag-n">공지</i>' : ''}${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><time>${b.showDate !== false ? ymd(p.createdAt) + ' · ' : ''}조회 ${won(p.views)}</time></a>`).join('')}</div>`
          : `<div class="blist">${d.posts.map((p, i) => `<a href="${link(p)}" class="${p.isNotice ? 'notice' : ''}"><span class="c n">${p.isNotice ? '<i class="tag-n">공지</i>' : d.total - (d.page - 1) * (b.perPage || 10) - i}</span><span class="t">${esc(p.title)}</span><span class="c">${b.showDate !== false ? ymd(p.createdAt) : ''}</span><span class="c v">${p.views ? won(p.views) : ''}</span></a>`).join('')}</div>`;
      main.innerHTML = `<section class="sub-hero hero-${esc(b.heroStyle || 'black')}"><div class="wrap"><p class="crumb">HOME · ${esc(nav.parent?.label || '')} · ${esc(b.name)}</p><h1>${esc(b.name)}</h1>${b.description ? `<p>${esc(b.description)}</p>` : ''}</div></section>${nav.html}
        <div class="content-area"><div class="wrap">
          <div class="board-tools"><span>전체 <b>${d.total}</b>건</span><form><input type="hidden" name="b" value="${esc(b.slug)}"><input name="q" value="${esc(q)}" placeholder="검색어를 입력하세요"><button class="btn btn-sm board-search-btn">검색</button></form></div>
          ${list}
          ${d.pages > 1 ? (() => { const pg = (n, t, cls = '') => `<a class="${cls}" href="board.html?b=${esc(b.slug)}&page=${n}&q=${encodeURIComponent(q)}">${t}</a>`; const s = Math.floor((d.page - 1) / 10) * 10 + 1, e = Math.min(d.pages, s + 9); let h = s > 1 ? pg(1, '«', 'pg-end') + pg(s - 1, '‹', 'pg-end') : ''; for (let n = s; n <= e; n++) h += pg(n, n, n === d.page ? 'on' : ''); if (e < d.pages) h += pg(e + 1, '›', 'pg-end') + pg(d.pages, '»', 'pg-end'); return `<div class="pager">${h}</div>`; })() : ''}
        </div></div>`;
    }
  } catch (e) {
    main.innerHTML = `<div class="wrap empty">${esc(e.message)}<br><br><a class="btn btn-line btn-sm" href="index.html">홈으로</a></div>`;
  }
  linkifyPhones();
  pageReady();
})();
