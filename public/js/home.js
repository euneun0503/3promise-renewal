/* 메인 페이지 렌더 */
(async () => {
  let site;
  try { site = await bootSite(); } catch (e) { document.body.innerHTML = '<p style="padding:40px">사이트 정보를 불러오지 못했습니다.</p>'; return; }
  const c = site.content;
  const s = site.settings;
  const nb = (t) => String(t).replace(/(\S)○(\S)/g, '$1\u2060○\u2060$2'); // 홍○동처럼 가린 이름이 줄 끝에서 쪼개지지 않게
  if (!document.body.dataset.geoRendered) document.title = s.seoTitle || s.siteName;

  renderHero(site);

  const R = {
    promise: () => `<section class="sec" id="promise"><div class="wrap">
      <div class="promise-head reveal"><div><p class="eyebrow">${esc(c.promise.eyebrow)}</p><h2 class="sec-title">${esc(c.promise.title)}</h2></div></div>
      ${(c.promise.items || []).some((it) => it.image)
        ? `<div class="promise-cards">${(c.promise.items || []).map((it) => `<article class="pcard reveal">
            <div class="pc-img"${it.image ? ` style="background-image:url('${esc(asset(it.image))}')"` : ''}>${it.image ? '' : `<span class="ic">${icon(it.icon)}</span>`}</div>
            <div class="pc-body">${it.title ? `<span class="pc-tag">${esc(it.title)}</span>` : ''}<h3>${esc(it.headline || it.title).replace(/\n/g, '<br>')}</h3>${it.desc ? `<p>${esc(it.desc).replace(/\n/g, '<br>')}</p>` : ''}</div>
          </article>`).join('')}</div>`
        : `<div class="promise-grid">${(c.promise.items || []).map((it) => `<div class="item reveal"><div class="ic">${icon(it.icon)}</div><h3>${esc(it.title)}</h3><p>${esc(it.desc)}</p></div>`).join('')}</div>`}
    </div></section>`,

    intro: () => `<section class="sec bg-white" id="intro"><div class="wrap intro">
      <div class="img reveal" style="background-image:url('${esc(asset(c.intro.image))}')"></div>
      <div class="txt reveal"><p class="eyebrow">${esc(c.intro.eyebrow)}</p><h2 class="sec-title">${esc(c.intro.title)}</h2><p class="sec-desc">${esc(c.intro.desc)}</p>
        <div class="stats">${(c.intro.stats || []).map((x) => `<div><strong>${esc(x.num)}</strong><span>${esc(x.label)}</span></div>`).join('')}</div></div>
    </div></section>`,

    products: () => {
      const ps = site.products;
      const pc = c.products || {};
      const compKey = (x) => x.category;
      const comps = (p) => (p.components && p.components.length ? p.components : (p.items || []).map((i) => ({ category: i.category, spec: i.name + (i.detail ? ' · ' + i.detail : '') })));
      const cats = [...new Set(ps.flatMap((p) => comps(p).map(compKey)))];
      const priceBox = (p) => p.memberPrice ? `<div class="price two"><div><em>${esc(pc.priceLabel || '비회원')}</em><strong>${won(p.price)}</strong><span>원</span></div><div class="mem"><em>${pc.memberLink ? `<a href="${esc(pc.memberLink)}">${esc(pc.memberPriceLabel || '플러스회원')}</a>` : esc(pc.memberPriceLabel || '플러스회원')}</em><strong>${won(p.memberPrice)}</strong><span>원</span></div></div>`
        : `<div class="price">${p.originalPrice ? `<del>${won(p.originalPrice)}원</del>` : ''}<strong>${won(p.price)}</strong><span>원</span></div>`;
      return `<section class="sec" id="products">
      ${(pc.features || []).length ? `<div class="prod-band"${pc.bandImage ? ` style="background-image:url('${esc(asset(pc.bandImage))}')"` : ''}><div class="wrap">
        ${pc.bandTitle ? `<h3 class="band-title reveal">${esc(pc.bandTitle)}</h3>` : ''}
        <div class="feat-grid">${pc.features.map((f) => `<div class="feat reveal"><b>${esc(f.title)}</b>${f.image ? `<img src="${esc(asset(f.image))}" alt="" loading="lazy">` : ''}<p>${esc(f.text)}</p></div>`).join('')}</div>
      </div></div>` : ''}
      <div class="wrap">
      <div class="sec-head center reveal"><p class="eyebrow">${esc(pc.eyebrow)}</p><h2 class="sec-title">${esc(pc.title)}</h2><p class="sec-desc">${esc(pc.desc)}</p>
        <button class="btn btn-share-line" data-share>${icon('share')} 장례비용 공유하기</button></div>
      <div class="prod-grid n${ps.length}">${ps.map((p) => `<article class="prod reveal ${p.recommended ? 'rec' : ''}">
        ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
        <span class="sub">${esc(p.subtitle)}</span><h3>${esc(p.name)}</h3><p class="sum">${esc(p.summary)}</p>
        ${priceBox(p)}
        <ul>${(p.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
        <button class="btn ${p.recommended ? 'btn-accent' : 'btn-line'}" data-prod="${p.id}">구성 자세히 보기</button>
      </article>`).join('')}</div>
      <div class="compare-toggle"><button class="btn btn-line btn-sm" id="cmpBtn">상품 구성 한눈에 비교하기 ＋</button></div>
      <div class="cmp-box" id="cmpTable" style="display:none">
        <div class="cmp-pick" role="group" aria-label="비교할 상품 고르기"><span class="lbl">비교할 상품</span>${ps.map((p, i) => `<button type="button" class="cmp-chip on" data-col="${i}" aria-pressed="true"><i></i>${esc(p.name)}</button>`).join('')}</div>
        <div class="table-wrap cmp-wrap"><table class="tbl cmp-tbl"><thead><tr><th class="cat">구분</th>${ps.map((p, i) => `<th data-col="${i}">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>
        ${cats.map((cat) => `<tr><td class="cat">${esc(cat)}</td>${ps.map((p, i) => { const it = comps(p).find((x) => compKey(x) === cat); return `<td data-col="${i}">${it ? esc(it.spec || '포함') : '<span class="x">—</span>'}</td>`; }).join('')}</tr>`).join('')}
        <tr><td class="cat">${esc(pc.priceLabel || '금액')}</td>${ps.map((p, i) => `<td data-col="${i}"><b>${won(p.price)}원</b></td>`).join('')}</tr>
        ${ps.some((p) => p.memberPrice) ? `<tr><td class="cat">${esc(pc.memberPriceLabel || '플러스회원')}</td>${ps.map((p, i) => `<td data-col="${i}">${p.memberPrice ? `<b class="mem-price">${won(p.memberPrice)}원</b>` : '<span class="x">—</span>'}</td>`).join('')}</tr>` : ''}
        </tbody></table></div>
        <div class="cmp-foot"><p class="cmp-hint">※ 상품 이름을 눌러 켜고 끄면 고른 상품만 비교합니다. 3개 이상 고르면 옆으로 밀어 보세요.</p><button type="button" class="btn btn-line btn-sm cmp-save" id="cmpSave">${icon('download')} 비교표 이미지 저장</button></div>
      </div>
      <p class="prod-note">${esc(pc.note)}</p>
      ${site.extras.length ? `<div class="extras" id="extras"><h3 class="reveal">${esc(pc.extrasTitle)}</h3><div class="table-wrap"><table class="tbl ext-tbl"><thead><tr><th>구분</th><th>품목</th><th>단위</th><th style="text-align:right">정찰가</th></tr></thead><tbody>
        ${site.extras.map((x, xi) => `<tr${xi >= 5 ? ' class="more-row"' : ''}><td class="cat">${esc(x.category)}</td><td class="nm">${esc(x.name)}</td><td class="un">${esc(x.unit)}</td><td class="price">${won(x.price)}원</td></tr>`).join('')}
      </tbody></table></div>${site.extras.length > 5 ? `<button type="button" class="btn btn-line btn-sm extras-more" onclick="this.closest('.extras').classList.add('open');this.remove()">추가 품목 ${site.extras.length - 5}개 더 보기</button>` : ''}</div>` : ''}
    </div></section>`;
    },

    middleBanner: () => {
      const b = site.banners.find((x) => x.position === 'middle');
      if (!b) return '';
      return `<div class="mid-banner${b.image ? ' has-img' : ''}" style="background-color:${esc(b.bgColor || '#a8834f')};color:${esc(b.textColor || '#fff')};${b.image ? `background-image:url('${esc(asset(b.image))}')` : ''}"><div class="wrap">
        <div><h3>${esc(b.title)}</h3>${b.subtitle ? `<p>${esc(b.subtitle)}</p>` : ''}</div>
        ${b.buttonText ? `<a class="btn" href="${esc(btnHref(b.buttonLink))}">${esc(b.buttonText)} ${icon('arrow')}</a>` : ''}</div></div>`;
    },

    included: () => `<section class="sec bg-dark" id="included"><div class="wrap">
      <div class="sec-head reveal"><p class="eyebrow">${esc(c.included.eyebrow)}</p><h2 class="sec-title">${esc(c.included.title)}</h2></div>
      <div class="inc-grid">${(c.included.items || []).map((it) => `<div class="item reveal"><div class="ic">${icon(it.icon)}</div><h3>${esc(it.title)}</h3><p>${esc(it.desc)}</p></div>`).join('')}</div>
    </div></section>`,

    process: () => `<section class="sec bg-white" id="process"><div class="wrap">
      <div class="sec-head reveal"><p class="eyebrow">${esc(c.process.eyebrow)}</p><h2 class="sec-title">${esc(c.process.title)}</h2></div>
      <div class="steps">${(c.process.steps || []).map((st, i) => `<div class="step reveal"><div class="n">${String(i + 1).padStart(2, '0')}</div><h3>${esc(st.title)}</h3><p>${esc(st.desc)}</p></div>`).join('')}</div>
    </div></section>`,

    services: () => `<section class="sec" id="services"><div class="wrap">
      <div class="sec-head center reveal"><p class="eyebrow">${esc(c.services.eyebrow)}</p><h2 class="sec-title">${esc(c.services.title)}</h2></div>
      <div class="svc-grid">${(c.services.cards || []).map((cd) => `<div class="svc reveal"><div class="img" style="background-image:url('${esc(asset(cd.image))}')"></div><div class="body">
        <h3>${esc(cd.title)}</h3><p>${esc(cd.desc)}</p><ul>${String(cd.bullets || '').split('\n').filter(Boolean).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${cd.link ? `<a class="btn btn-dark btn-sm" href="${esc(cd.link)}">자세히 보기 ${icon('arrow')}</a>` : ''}${cd.button ? `<a class="btn btn-line btn-sm" href="#contact" data-type="${esc(cd.title)}">${esc(cd.button)}</a>` : ''}</div></div></div>`).join('')}</div>
    </div></section>`,

    reviews: () => site.reviews.length ? `<section class="sec rev-sec" id="reviews"><div class="wrap">
      <div class="sec-head reveal"><p class="eyebrow">${esc(c.reviews.eyebrow)}</p><h2 class="sec-title">${esc(c.reviews.title)}</h2></div>
      <div class="rev-slider reveal">
        <button type="button" class="rev-arrow prev" aria-label="이전 후기">${icon('arrow')}</button>
        <div class="rev-grid" tabindex="0" aria-label="이용후기 목록">${site.reviews.slice(0, 10).map((r) => { const tag = r.link ? 'a' : 'div'; return `<${tag} class="rev"${r.link ? ` href="${esc(r.link)}"` : ''}><h3>${nb(esc(r.title))}</h3><p>${esc(r.content)}</p></${tag}>`; }).join('')}</div>
        <button type="button" class="rev-arrow next" aria-label="다음 후기">${icon('arrow')}</button>
      </div>
      <div class="rev-more reveal"><a class="btn btn-line" href="board.html?b=review">이용후기 전체 보기 ${icon('arrow')}</a></div>
    </div></section>` : '',

    board: () => {
      const bs = site.boards.filter((b) => b.showOnMain);
      if (!bs.length) return '';
      return `<section class="sec" id="board"><div class="wrap"><div class="latest-grid">${bs.map((b) => `<div class="latest reveal">
        <div class="latest-hd"><h3>${esc(b.name)}</h3><a href="board.html?b=${esc(b.slug)}">더보기 ${icon('arrow')}</a></div>
        <ul>${b.latest.length ? b.latest.map((p) => `<li><a href="board.html?b=${esc(b.slug)}&id=${p.id}"><span>${p.isNotice ? '<i class="tag-n">공지</i>' : ''}${esc(p.title)}</span><time>${b.showDate !== false ? ymd(p.createdAt) : '조회 ' + won(p.views)}</time></a></li>`).join('') : '<li><a><span style="color:var(--muted)">등록된 글이 없습니다.</span></a></li>'}</ul>
      </div>`).join('')}</div></div></section>`;
    },

    faq: () => `<section class="sec bg-white" id="faq"><div class="wrap faq-wrap">
      <div class="reveal"><p class="eyebrow">${esc(c.faq.eyebrow)}</p><h2 class="sec-title">${esc(c.faq.title)}</h2>
        <p class="sec-desc">찾으시는 답이 없다면<br>${esc(s.phoneConsult)}로 편하게 문의해 주세요.</p></div>
      <div class="faq-list reveal">${site.faqs.map((f, i) => `<div class="faq-item ${i === 0 ? 'on' : ''}"><button class="faq-q">${esc(f.question)}</button><div class="faq-a">${esc(f.answer)}</div></div>`).join('')}</div>
    </div></section>`,

    contact: () => `<section class="sec contact" id="contact" style="${c.contact.image ? `background-image:url('${esc(asset(c.contact.image))}')` : ''}"><div class="wrap">
      <div class="reveal"><p class="eyebrow">${esc(c.contact.eyebrow)}</p><h2 class="sec-title">${esc(c.contact.title)}</h2><p class="sec-desc">${esc(c.contact.desc)}</p>
        <button type="button" class="btn btn-accent cs-btn" data-consult>상담하기</button></div>
      <div class="reveal cs-side">
        ${s.checklistUrl && s.ckContactOn !== false ? `<button type="button" class="ck-card" data-checklist><span class="ck-ic">PDF</span><span><small>무료 · 전화번호만 입력</small><strong>장례 준비 체크리스트 받기</strong></span>${icon('arrow')}</button>` : ''}
      </div>
    </div></section>`,
  };

  $('#sections').innerHTML = (site.mainSections || []).filter((x) => x.visible && R[x.key]).map((x) => R[x.key]()).join('');

  // 상품 모달
  const modal = $('#prodModal');
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-prod]');
    if (b) {
      const p = site.products.find((x) => x.id === b.dataset.prod);
      const pc = c.products || {};
      const comps = p.components && p.components.length ? p.components : null;
      modal.querySelector('.box').innerHTML = `<div class="mh"><div><span class="sub">${esc(p.subtitle)}</span><h3>${esc(p.name)}</h3><p style="color:var(--muted);font-size:15px">${esc(p.summary)}</p></div><button class="x" data-close aria-label="닫기">${icon('close')}</button></div>
        <div class="mb">
        ${comps ? `<div class="comp-grid">${comps.map((x) => `<div class="comp${x.image ? '' : ' noimg'}">${x.image ? `<div class="ci"><img src="${esc(asset(x.image))}" alt="${esc(x.category)}" loading="lazy"></div>` : ''}<div class="ct"><b>${esc(x.category)}</b>${x.spec ? `<em>${esc(x.spec)}</em>` : ''}${x.desc ? `<p>${esc(x.desc)}</p>` : ''}</div></div>`).join('')}</div>`
          : `<div class="table-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>구분</th><th>항목</th><th>내용</th></tr></thead><tbody>${(p.items || []).map((i) => `<tr><td class="cat">${esc(i.category)}</td><td>${esc(i.name)}</td><td>${esc(i.detail)}</td></tr>`).join('')}</tbody></table></div>`}
        <div class="total"><span>${esc(pc.priceLabel || '정찰가')} (후불 정산)</span><strong>${won(p.price)}원</strong></div>
        ${p.memberPrice ? `<div class="total mem"><span>${esc(pc.memberPriceLabel || '플러스회원')}${pc.memberLink ? ` <a href="${esc(pc.memberLink)}">멤버십 안내 ›</a>` : ''}</span><strong>${won(p.memberPrice)}원</strong></div>` : ''}
        ${p.notice ? `<div class="prod-notice"><b>상품 주의사항</b><p>${esc(p.notice)}</p></div>` : ''}
        <div class="modal-acts"><button class="btn btn-share-line" data-share="${esc(p.name)}">${icon('share')} 비용 공유하기</button><a class="btn btn-accent" href="#contact" data-close data-pick="${esc(p.name)}">이 상품으로 상담 신청</a></div></div>`;
      modal.classList.add('on');
    }
    if (e.target === modal || e.target.closest('[data-close]')) {
      const pick = e.target.closest('[data-pick]');
      modal.classList.remove('on');
    }
    const sh = e.target.closest('[data-share]');
    if (sh) { const pn = sh.dataset.share; const p = pn && site.products.find((x) => x.name === pn); openShare(p ? { title: `${site.settings.siteName} ${p.name} 장례비용 ${won(p.price)}원`, text: `${p.subtitle} · ${p.summary}\n가입비·선납금 없는 후불 정산` } : {}); }
    const q = e.target.closest('.faq-q');
    if (q) q.parentElement.classList.toggle('on');
    const typ = e.target.closest('[data-type]');
  });
  addEventListener('keydown', (e) => e.key === 'Escape' && modal.classList.remove('on'));
  // 이용후기: 화살표를 누르면 카드 하나씩 옆으로
  const rg = $('.rev-grid');
  if (rg) {
    const step = () => { const c = rg.querySelector('.rev'); return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(rg).columnGap || 20) : 300; };
    const pv = $('.rev-arrow.prev'), nx = $('.rev-arrow.next');
    const upd = () => { const max = rg.scrollWidth - rg.clientWidth - 2; pv.disabled = rg.scrollLeft <= 2; nx.disabled = rg.scrollLeft >= max; rg.parentElement.classList.toggle('static', max <= 0); };
    pv.onclick = () => rg.scrollBy({ left: -step(), behavior: 'smooth' });
    nx.onclick = () => rg.scrollBy({ left: step(), behavior: 'smooth' });
    rg.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true }); addEventListener('resize', upd); upd();
  }
  const cmp = $('#cmpBtn');
  if (cmp) {
    const box = $('#cmpTable');
    const apply = () => { const off = new Set([...box.querySelectorAll('.cmp-chip:not(.on)')].map((b) => b.dataset.col)); box.querySelectorAll('[data-col]').forEach((el) => { if (!el.classList.contains('cmp-chip')) el.hidden = off.has(el.dataset.col); }); box.classList.toggle('few', box.querySelectorAll('.cmp-chip.on').length <= 2); };
    box.querySelectorAll('.cmp-chip').forEach((b) => b.onclick = () => {
      if (b.classList.contains('on') && box.querySelectorAll('.cmp-chip.on').length === 1) return; // 최소 1개는 남김
      b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); apply();
    });
    // 휴대폰: 처음에는 앞의 두 상품만 켜서 보기 쉽게
    if (window.matchMedia('(max-width: 760px)').matches) { box.querySelectorAll('.cmp-chip').forEach((b, i) => { if (i > 1) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); } }); }
    apply();
    // 비교표 이미지(PNG) 저장: 지금 켜 둔 상품만 그림으로 그려서 저장
    window.SITE_SETTINGS = s;
    const save = $('#cmpSave');
    if (save) save.onclick = async () => {
      const tbl = box.querySelector('.cmp-tbl');
      const cols = [...tbl.querySelectorAll('thead th')].filter((th) => !th.hidden);
      const idx = cols.map((th) => th.cellIndex);
      const rows = [...tbl.rows].map((tr) => idx.map((i) => (tr.cells[i] ? tr.cells[i].innerText.trim() : '')));
      const S = 2, W0 = 120, CW = 210, PAD = 14, FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      const W = W0 + CW * (idx.length - 1) + 48;
      const cv = document.createElement('canvas'), g = cv.getContext('2d');
      const wrap = (t, w, f) => { g.font = f; const out = []; String(t).split('\n').forEach((para) => { let line = ''; for (const ch of para) { if (g.measureText(line + ch).width > w && line) { out.push(line); line = ch; } else line += ch; } out.push(line); }); return out; };
      const fN = `500 14px ${FONT}`, fB = `700 14px ${FONT}`;
      const layout = rows.map((r, ri) => { const cells = r.map((t, ci) => wrap(t, (ci ? CW : W0) - PAD * 2, ri === 0 || ci === 0 ? fB : fN)); return { cells, h: Math.max(...cells.map((c) => c.length)) * 21 + PAD * 2 }; });
      const top = 96, H = top + layout.reduce((a, r) => a + r.h, 0) + 160;
      cv.width = W * S; cv.height = H * S; g.scale(S, S);
      g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#1b2425'; g.font = `700 22px ${FONT}`; g.fillText('3일의약속 상품 구성 비교', 24, 44);
      g.fillStyle = '#7a756b'; g.font = `500 13px ${FONT}`; g.fillText('후불제상조 · 가입비·선납금 없이 장례 후 정산', 24, 70);
      let y = top;
      layout.forEach((r, ri) => {
        g.fillStyle = ri === 0 ? '#efe8dc' : ri % 2 ? '#ffffff' : '#fdfbf7'; g.fillRect(24, y, W - 48, r.h);
        let x = 24;
        r.cells.forEach((lines, ci) => { const cw = ci ? CW : W0; g.font = ri === 0 || ci === 0 ? fB : fN; g.fillStyle = ri > 0 && ci === 0 ? '#a8834f' : '#1b2425'; lines.forEach((ln, li) => g.fillText(ln, x + PAD, y + PAD + 15 + li * 21)); x += cw; });
        g.strokeStyle = '#e4ddd0'; g.beginPath(); g.moveTo(24, y + r.h); g.lineTo(W - 24, y + r.h); g.stroke();
        y += r.h;
      });
      g.fillStyle = '#7a756b'; g.font = `500 12px ${FONT}`; g.fillText('※ 장례식장 사용료·식대, 화장장·장지 비용은 시설에 직접 내는 비용으로 상품가에 포함되지 않습니다.', 24, y + 30);
      g.fillText(location.host + ' · ' + new Date().toLocaleDateString('ko-KR') + ' 기준', 24, y + 50);
      // 전화번호 띠: 장례상담 · 24시간 장례접수
      const pc1 = (window.SITE_SETTINGS || {}).phoneConsult || '1668-0331', pc2 = (window.SITE_SETTINGS || {}).phoneEmergency || '1668-0332';
      const by = y + 68, bh = 64; g.fillStyle = '#1b2425'; g.fillRect(24, by, W - 48, bh);
      const half = (W - 48) / 2;
      [[`장례상담`, pc1], [`24시간 장례접수`, pc2]].forEach(([lb, num], i) => { const x0 = 24 + half * i + 24; g.fillStyle = i ? '#e2c48f' : '#cfc8bb'; g.font = `600 13px ${FONT}`; g.fillText(lb, x0, by + 26); g.fillStyle = '#ffffff'; g.font = `800 22px ${FONT}`; g.fillText(num, x0, by + 51); });
      g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(24 + half, by + 14); g.lineTo(24 + half, by + bh - 14); g.stroke();
      const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
      const name = '3일의약속_상품비교.png';
      const file = new File([blob], name, { type: 'image/png' });
      const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
      if (mobile && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: '3일의약속 상품 비교' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      const url = URL.createObjectURL(blob);
      if (mobile && /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent)) { const w = window.open(); if (w) { w.document.write(`<title>${name}</title><body style="margin:0;background:#222"><p style="color:#fff;font:15px sans-serif;padding:12px">이미지를 길게 눌러 저장하세요</p><img src="${cv.toDataURL('image/png')}" style="width:100%"></body>`); return; } }
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    cmp.onclick = () => { const on = box.style.display === 'none'; box.style.display = on ? 'block' : 'none'; cmp.textContent = on ? '비교표 닫기 －' : '상품 구성 한눈에 비교하기 ＋'; };
  }

  // 상담 폼
  const submit = async (form, source) => {
    const data = Object.fromEntries(new FormData(form));
    data.agree = form.agree.checked;
    data.source = source;
    try {
      await api('/api/inquiries', { method: 'POST', body: data });
      form.reset();
      toast(c.contact.done || '상담 신청이 접수되었습니다.', 4500);
    } catch (err) { toast(err.message); }
  };
  $('#quickForm')?.addEventListener('submit', (e) => { e.preventDefault(); submit(e.target, '홈페이지(빠른상담)'); });

  revealOnScroll();
  linkifyPhones();
  pageReady();
  if (location.hash) setTimeout(() => document.querySelector(location.hash)?.scrollIntoView(), 100);
})();

function renderHero(site) {
  const s = site.settings;
  const slides = site.banners.filter((b) => b.position === 'main');
  const hero = $('#hero');
  if (!slides.length) { hero.remove(); return; }
  const mobile = innerWidth < 768;
  hero.innerHTML = slides.map((b, i) => `<div class="slide ${i === 0 ? 'on' : ''} ${b.theme === 'light' ? 'light' : ''} ${b.textAlign === 'center' ? 'center' : ''}" style="background-image:url('${esc(asset(mobile && b.mobileImage ? b.mobileImage : b.image))}')">
    <div class="wrap">${b.eyebrow ? `<p class="hero-eyebrow">${esc(b.eyebrow)}</p>` : ''}<h1>${esc(b.title)}</h1>${b.subtitle ? `<p>${esc(b.subtitle)}</p>` : ''}
      <div class="btns">${b.buttonText ? `<a class="btn btn-accent" href="${esc(b.buttonLink || '#')}">${esc(b.buttonText)}</a>` : ''}${b.button2Text ? `<a class="btn btn-ghost" href="${esc(b.button2Link || '#')}">${esc(b.button2Text)}</a>` : ''}</div></div></div>`).join('') +
    (slides.length > 1 ? `<div class="hero-ctrl"><div class="wrap"><span class="num"><b>01</b> / ${String(slides.length).padStart(2, '0')}</span><div class="bars">${slides.map((_, i) => `<button class="${i === 0 ? 'on' : ''}" aria-label="${i + 1}번 배너"></button>`).join('')}</div></div></div>` : '') +
    `<form class="quick" id="quickForm"><h3>빠른 상담 신청</h3><p class="s">남겨주시면 상담사가 바로 연락드립니다.</p>
      <a class="emg" href="${tel(s.phoneEmergency)}"><span><small>24시간 긴급 장례접수</small><strong>${esc(s.phoneEmergency)}</strong></span>${icon('phone')}</a>
      <input name="name" placeholder="성함" required maxlength="30"><input name="phone" placeholder="연락처" required inputmode="tel">
      <select name="type"><option>사전상담</option><option>긴급접수</option><option>장지상담</option><option>법인제휴</option></select>
      <label class="agree"><input type="checkbox" name="agree"> 개인정보 수집·이용 동의</label>
      <button class="btn btn-accent">상담 신청</button></form>`;
  hero.classList.toggle('is-light', slides[0].theme === 'light');
  if (slides.length < 2) return;
  let cur = 0, timer;
  const go = (n) => {
    const els = $$('.slide', hero), bars = $$('.bars button', hero);
    els[cur].classList.remove('on'); bars[cur].classList.remove('on');
    cur = (n + els.length) % els.length;
    els[cur].classList.add('on'); bars[cur].classList.add('on');
    $('.num b', hero).textContent = String(cur + 1).padStart(2, '0');
    hero.classList.toggle('is-light', els[cur].classList.contains('light'));
    clearTimeout(timer); timer = setTimeout(() => go(cur + 1), 6000);
  };
  $$('.bars button', hero).forEach((b, i) => (b.onclick = () => go(i)));
  timer = setTimeout(() => go(1), 6000);
}
