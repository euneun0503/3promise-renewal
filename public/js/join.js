/* 헬스플러스 회원가입 — 약관 동의 → 가입 정보 → 이노페이 결제 → 완료 */
(async () => {
  const site = await bootSite();
  const main = $('#main');
  const qs = new URLSearchParams(location.search);
  let cfg;
  try { cfg = await api('/api/membership/config'); } catch (e) { main.innerHTML = `<div class="wrap empty">${esc(e.message)}</div>`; return; }
  const title = cfg.joinTitle || '헬스플러스 회원가입';
  document.title = title + ' | ' + site.settings.siteName;
  const won = (n) => Number(n || 0).toLocaleString('ko-KR');
  const hero = `<section class="sub-hero hero-black"><div class="wrap"><p class="crumb">HOME · 헬스플러스 · 회원가입</p><h1>${esc(title)}</h1>${cfg.joinIntro ? `<p>${esc(cfg.joinIntro)}</p>` : ''}</div></section>`;

  /* ---------- 결과 화면 ---------- */
  if (qs.get('done') || qs.get('result') === 'fail') {
    const moid = qs.get('done') || qs.get('moid');
    let o = null;
    if (moid) try { o = await api('/api/membership/orders/' + encodeURIComponent(moid)); } catch (e) { /* 없음 */ }
    const ok = qs.get('done') && o && ['결제완료', '신청(결제 전)'].includes(o.status);
    main.innerHTML = hero + `<div class="content-area"><div class="wrap join-wrap"><div class="join-result ${ok ? 'ok' : 'fail'}">
      <div class="jr-ico">${ok ? '✓' : '!'}</div>
      <h2>${ok ? (o.status === '결제완료' ? '가입이 완료되었습니다' : '가입 신청이 접수되었습니다') : '결제가 완료되지 않았습니다'}</h2>
      ${ok ? `<p>${esc(o.status === '결제완료' ? (o.doneMessage || '') : '담당자가 확인 후 결제 방법을 안내해 드립니다.')}</p>
        <dl><dt>신청인</dt><dd>${esc(o.name)}</dd><dt>상품</dt><dd>${esc(o.goodsName)}</dd><dt>금액</dt><dd>${won(o.amount)}원</dd>${o.paidAt ? `<dt>결제일시</dt><dd>${esc(String(o.paidAt).replace('T', ' ').slice(0, 16))}</dd>` : ''}<dt>주문번호</dt><dd>${esc(o.moid)}</dd></dl>
        ${o.receiptUrl ? `<a class="btn btn-line" href="${esc(o.receiptUrl)}" target="_blank" rel="noopener">카드 영수증 보기</a>` : ''}`
        : `<p>${esc(qs.get('msg') || (o && o.failMsg) || '결제가 취소되었거나 승인되지 않았습니다. 다시 시도해 주세요.')}</p>`}
      <div class="jr-acts">${site.pages.some((p) => p.slug === 'membership') ? '<a class="btn btn-line" href="page.html?p=membership">멤버십 안내</a>' : ''}${ok ? '<a class="btn btn-accent" href="index.html">홈으로</a>' : '<a class="btn btn-accent" href="join.html">다시 가입하기</a>'}</div>
      <p class="jr-help">문의 <a class="tel-link" href="tel:${esc(String(site.settings.phoneConsult || '').replace(/[^0-9]/g, ''))}">${esc(site.settings.phoneConsult || '')}</a></p>
    </div></div></div>`;
    linkifyPhones(); pageReady();
    return;
  }

  /* ---------- 가입 화면 ---------- */
  const ag = cfg.agreements || [];
  main.innerHTML = hero + `<div class="content-area"><div class="wrap join-wrap">
    <ol class="join-steps"><li class="on">약관 동의</li><li>가입 정보</li><li>${cfg.payReady ? '결제' : '신청 완료'}</li></ol>
    <form id="joinForm" novalidate>
      <section class="join-card">
        <label class="jagree-all"><input type="checkbox" id="agAll"> <b>전체 동의</b> <span>(선택 항목 포함)</span></label>
        ${ag.map((a) => `<div class="jagree">
          <div class="jagree-h"><b>${a.required ? '<em class="req">(필수)</em>' : '<em>(선택)</em>'} ${esc(a.title)}</b><button type="button" class="jagree-more" data-more aria-expanded="false">내용 보기</button></div>
          <div class="jagree-text" tabindex="0">${esc(a.text)}</div>
          <label class="jagree-ck"><input type="checkbox" name="ag_${esc(a.key)}" data-ag="${esc(a.key)}" ${a.required ? 'data-req="1"' : ''}> 동의합니다</label>
        </div>`).join('')}
      </section>
      <section class="join-card">
        <h2>가입 정보</h2>
        <div class="jf-grid">
          <label class="jf"><span>이름 <i>*</i></span><input name="name" autocomplete="name" maxlength="30" required></label>
          <label class="jf"><span>휴대폰 번호 <i>*</i></span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13" required></label>
          <label class="jf"><span>생년월일 <i>*</i></span><input name="birth" inputmode="numeric" placeholder="예) 19600101" maxlength="10" required></label>
          <div class="jf"><span>성별 <i>*</i></span><div class="seg-radio"><label><input type="radio" name="gender" value="남"> 남</label><label><input type="radio" name="gender" value="여"> 여</label></div></div>
          <label class="jf full"><span>이메일 <i>*</i></span><input name="email" type="email" autocomplete="email" maxlength="100" placeholder="가입증서·약관을 보내드립니다" required></label>
          <div class="jf full"><span>주소 <i>*</i></span>
            <div class="addr-row"><input name="zip" placeholder="우편번호" maxlength="10" inputmode="numeric"><button type="button" class="btn btn-line btn-sm" id="addrBtn">주소 찾기</button></div>
            <input name="address" placeholder="기본 주소" maxlength="200" required>
            <input name="addressDetail" placeholder="상세 주소 (동·호수)" maxlength="200">
          </div>
        </div>
      </section>
      <section class="join-card join-pay">
        <div class="pay-row"><span>${esc(cfg.goodsName || '가입비')}</span><strong>${won(cfg.fee)}<small>원</small></strong></div>
        <p class="pay-note">${cfg.payReady ? '신용카드로 결제합니다. 결제는 이노페이(㈜인피니소프트) 결제창에서 안전하게 진행됩니다.' : '지금은 온라인 결제 준비 중입니다. 신청을 남겨주시면 담당자가 확인 후 결제 방법을 안내해 드립니다.'}</p>
        <button class="btn btn-accent join-submit" type="submit">${cfg.payReady ? `${won(cfg.fee)}원 결제하고 가입하기` : '가입 신청하기'}</button>
      </section>
    </form>
  </div></div>`;

  const form = $('#joinForm');
  const boxes = () => [...form.querySelectorAll('[data-ag]')];
  const allBox = $('#agAll');
  allBox.onchange = () => boxes().forEach((b) => { b.checked = allBox.checked; });
  form.addEventListener('change', (e) => { if (e.target.dataset.ag !== undefined) allBox.checked = boxes().every((b) => b.checked); });
  form.addEventListener('click', (e) => { const m = e.target.closest('[data-more]'); if (!m) return; const box = m.closest('.jagree'); const on = box.classList.toggle('open'); m.setAttribute('aria-expanded', on); m.textContent = on ? '접기' : '내용 보기'; });
  // 휴대폰 자동 하이픈 · 생년월일 숫자만
  form.phone.addEventListener('input', () => { const d = form.phone.value.replace(/\D/g, '').slice(0, 11); form.phone.value = d.length < 4 ? d : d.length < 8 ? d.slice(0, 3) + '-' + d.slice(3) : d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4); });
  form.birth.addEventListener('input', () => { form.birth.value = form.birth.value.replace(/\D/g, '').slice(0, 8); });
  // 주소 찾기 (다음 우편번호 서비스)
  $('#addrBtn').onclick = () => {
    const open = () => new window.daum.Postcode({ oncomplete: (d) => { form.zip.value = d.zonecode; form.address.value = d.roadAddress || d.jibunAddress || d.address; form.addressDetail.focus(); } }).open();
    if (window.daum && window.daum.Postcode) return open();
    const s = document.createElement('script'); s.src = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
    s.onload = open; s.onerror = () => toast('주소 찾기를 불러오지 못했습니다. 주소를 직접 입력해 주세요.'); document.head.appendChild(s);
  };
  const steps = $$('.join-steps li');
  form.addEventListener('focusin', (e) => { const on = e.target.closest('.join-card:nth-of-type(2)') ? 1 : e.target.closest('.join-pay') ? 2 : 0; steps.forEach((s, i) => s.classList.toggle('on', i <= on)); });

  const loadSdk = (src) => new Promise((ok, no) => { if (window.innopay) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('결제창을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')); document.head.appendChild(s); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const miss = boxes().find((b) => b.dataset.req && !b.checked);
    if (miss) { toast('필수 약관에 동의해 주세요.'); miss.closest('.jagree').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const data = Object.fromEntries(new FormData(form));
    data.agrees = Object.fromEntries(boxes().map((b) => [b.dataset.ag, b.checked]));
    const btn = form.querySelector('.join-submit'); btn.disabled = true;
    try {
      const r = await api('/api/membership/orders', { method: 'POST', body: data });
      if (r.pending) { location.href = 'join.html?done=' + encodeURIComponent(r.moid); return; }
      if (r.demo) {
        if (!confirm(`[데모] 실제 결제 없이 ${won(cfg.fee)}원 결제가 된 것으로 처리합니다.`)) { btn.disabled = false; return; }
        await api('/api/membership/demo-complete', { method: 'POST', body: { moid: r.moid } });
        location.href = 'join.html?done=' + encodeURIComponent(r.moid); return;
      }
      try { await loadSdk(r.sdk); if (!window.innopay || typeof window.innopay.goPay !== 'function') throw new Error('결제창 없음'); }
      catch (sdkErr) {
        // 결제창을 못 열면 신청서는 받아 두고, 담당자가 결제 방법을 따로 안내
        await api(`/api/membership/orders/${encodeURIComponent(r.moid)}/fallback`, { method: 'POST', body: { reason: '결제창 열기 실패' } }).catch(() => {});
        location.href = 'join.html?done=' + encodeURIComponent(r.moid); return;
      }
      window.innopay.goPay(r.pay);
    } catch (err) { toast(err.message); }
    btn.disabled = false;
  });
  linkifyPhones();
  pageReady();
})();
