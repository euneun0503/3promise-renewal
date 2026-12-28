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

  /* ---------- 가입 확인하기: 이름 + 휴대폰 → 가입 여부 · 사용 횟수 · 가입일 · 회원증서 · 상주 연락처 ---------- */
  if (qs.has('check')) {
    const tel = String(site.settings.phoneConsult || '1668-0331');
    const telA = `<a class="tel-link" href="tel:${esc(tel.replace(/[^0-9]/g, ''))}">${esc(tel)}</a>`;
    document.title = '가입 확인하기 | ' + site.settings.siteName;
    main.innerHTML = `<section class="sub-hero hero-black"><div class="wrap"><p class="crumb">HOME · 헬스플러스 · 가입 확인</p><h1>가입 확인하기</h1><p>헬스플러스에 가입하셨는지, 몇 번 이용하셨는지 확인하고 회원증서를 받을 수 있어요.</p></div></section>` + `<div class="content-area"><div class="wrap join-wrap">
      <form class="join-card" id="ckForm" novalidate><h2>이름과 휴대폰 번호를 넣어 주세요</h2>
        <div class="jf-grid"><label class="jf"><span>이름</span><input name="name" autocomplete="name" maxlength="30" required></label>
        <label class="jf"><span>휴대폰 번호</span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="010-0000-0000" maxlength="13" required></label></div>
        <button class="btn btn-accent join-submit" type="submit" style="margin-top:18px">가입 확인하기</button>
        <p class="pay-note" style="margin-top:12px">가입하실 때 적은 이름과 휴대폰 번호가 같아야 찾을 수 있어요. 잘 안 되면 ${telA}로 전화 주세요.</p>
      </form><div id="ckOut"></div>
      <section class="join-card ck-kakao"><h2>3일의약속 카카오톡 채널</h2><p class="pay-note" style="margin:-8px 0 16px">채널을 추가하면 장례 접수·상담을 카카오톡으로 편하게 하실 수 있어요.</p>
        <div class="ck-acts" style="margin-top:0"><a class="btn btn-kakao" href="https://pf.kakao.com/_nhxjwT/friend" target="_blank" rel="noopener">카카오톡 채널 추가하기</a><a class="btn btn-line" href="https://pf.kakao.com/_nhxjwT/chat" target="_blank" rel="noopener">카카오톡 채팅 바로가기</a></div></section>
    </div></div>`;
    const f = $('#ckForm'), out = $('#ckOut');
    let T = '';
    if (qs.has('dup')) {
      f.insertAdjacentHTML('afterbegin', '<p class="ck-dup" role="alert">회원님은 이미 가입되어 있습니다. 휴대폰 번호와 성함을 입력하세요.</p>');
      try { const pre = JSON.parse(sessionStorage.getItem('hp_dup') || '{}'); if (pre.name) f.name.value = pre.name; if (pre.phone) f.phone.value = pre.phone; sessionStorage.removeItem('hp_dup'); } catch { /* 없음 */ }
    }
    const draw = (d) => {
      const ok = d.status === '정상';
      out.innerHTML = `<section class="join-card"><h2>${ok ? '헬스플러스 회원이십니다' : '가입 신청이 확인됩니다'}</h2>
        <dl class="ck-dl"><dt>회원번호</dt><dd>${esc(d.no || '-')}</dd><dt>상태</dt><dd>${esc(ok ? '정상 (가입 완료)' : d.status === '결제 전' ? '결제 전 (담당자가 결제 방법을 안내해 드립니다)' : d.status)}</dd><dt>가입일</dt><dd>${esc(d.joinedAt || '-')}</dd><dt>이용 횟수</dt><dd>${Number(d.usedCount) || 0}회</dd></dl>
        ${ok ? `<div class="ck-acts"><button type="button" class="btn btn-accent" data-cert="sms">회원증서 문자로 받기</button><button type="button" class="btn btn-line" data-cert="kakao">카카오톡으로 받기</button></div><p class="pay-note" style="margin-top:10px">문자는 지금 확인한 휴대폰 번호로 보내 드립니다.</p>` : ''}
      </section>
      <form class="join-card" id="moForm" novalidate><h2>상주 연락처 등록</h2>
        <p class="pay-note" style="margin:-8px 0 16px">장례가 났을 때 연락드릴 가족을 2명까지 적어 두세요. ${d.mournerCount ? `지금 <b>${d.mournerCount}명</b> 등록되어 있습니다: ${d.mourners.map((x) => `${esc(x.name)}${x.relation ? '(' + esc(x.relation) + ')' : ''} ${esc(x.phone)}`).join(', ')}. 다시 저장하면 새로 적은 내용으로 바뀝니다.` : ''}</p>
        ${[1, 2].map((n) => `<div class="jf-grid ck-mo"><label class="jf"><span>상주 ${n} 이름</span><input name="n${n}" maxlength="30"></label><label class="jf"><span>관계</span><input name="r${n}" maxlength="20" placeholder="아들 / 딸 / 배우자"></label><label class="jf full"><span>상주 ${n} 휴대폰</span><input name="p${n}" type="tel" inputmode="numeric" placeholder="010-0000-0000" maxlength="13"></label></div>`).join('')}
        <button class="btn btn-accent join-submit" type="submit" style="margin-top:6px">상주 연락처 저장</button>
      </form>`;
      out.querySelectorAll('[data-cert]').forEach((b) => (b.onclick = async () => {
        const via = b.dataset.cert; b.disabled = true;
        try {
          const r = await api('/api/membership/check/cert', { method: 'POST', body: { token: T, via } });
          if (via === 'sms') toast('회원증서를 문자로 보냈습니다.');
          else {
            const key = site.settings.kakaoJsKey;
            if (key) {
              if (!window.Kakao) await new Promise((ok2, no) => { const sc = document.createElement('script'); sc.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js'; sc.crossOrigin = 'anonymous'; sc.onload = ok2; sc.onerror = () => no(new Error('카카오톡을 열지 못했습니다.')); document.head.appendChild(sc); });
              if (!Kakao.isInitialized()) Kakao.init(key);
              Kakao.Share.sendDefault({ objectType: 'text', text: '3일의약속 헬스플러스 회원증서', link: { mobileWebUrl: r.url, webUrl: r.url } });
            } else if (navigator.share) await navigator.share({ title: '헬스플러스 회원증서', url: r.url });
            else { await navigator.clipboard.writeText(r.url); toast('회원증서 주소를 복사했습니다. 카카오톡 대화창에 붙여넣어 주세요.'); }
          }
        } catch (e) { if (e && e.name !== 'AbortError') toast(e.message); if (e && /다시 확인/.test(e.message || '')) out.innerHTML = ''; }
        b.disabled = false;
      }));
      const mf = $('#moForm');
      mf.onsubmit = async (e) => {
        e.preventDefault();
        const list = [1, 2].map((n) => ({ name: mf['n' + n].value.trim(), relation: mf['r' + n].value.trim(), phone: mf['p' + n].value.trim() })).filter((x) => x.name || x.phone);
        if (!list.length) return toast('상주 이름과 휴대폰 번호를 적어 주세요.');
        const b = mf.querySelector('button[type=submit]'); b.disabled = true;
        try { const r = await api('/api/membership/check/mourners', { method: 'POST', body: { token: T, list } }); toast('상주 연락처를 저장했습니다.'); draw(r); out.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        catch (er) { toast(er.message); b.disabled = false; }
      };
    };
    f.onsubmit = async (e) => {
      e.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
      try {
        const r = await api('/api/membership/check', { method: 'POST', body: { name: f.name.value, phone: f.phone.value } });
        if (!r.found) { T = ''; out.innerHTML = `<section class="join-card"><h2>가입 내역을 찾지 못했습니다</h2><p>이름과 휴대폰 번호를 다시 확인해 주세요. 가족 이름으로 가입하셨을 수도 있어요. 확인이 어려우면 ${telA}로 전화 주세요.</p></section>`; }
        else { T = r.token; draw(r); }
        out.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (er) { toast(er.message); }
      b.disabled = false;
    };
    linkifyPhones(); pageReady();
    return;
  }

  /* ---------- 결과 화면 ---------- */
  if (qs.get('done') || qs.get('result') === 'fail') {
    const moid = qs.get('done') || qs.get('moid');
    let o = null;
    if (moid) try { o = await api('/api/membership/orders/' + encodeURIComponent(moid)); } catch (e) { /* 없음 */ }
    const ok = qs.get('done') && o && ['결제완료', '신청(결제 전)'].includes(o.status);
    main.innerHTML = hero + `<div class="content-area"><div class="wrap join-wrap"><div class="join-result ${ok ? 'ok' : 'fail'}">
      <div class="jr-ico">${ok ? '✓' : '!'}</div>
      <h2>${ok ? (o.status === '결제완료' ? '회원가입 처리가 완료되었습니다' : '가입 신청이 접수되었습니다') : '결제가 완료되지 않았습니다'}</h2>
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
        <button class="btn btn-accent join-submit" type="submit">${cfg.payReady ? '결제하고 가입하기' : '가입 신청하기'}</button>
      </section>
    </form>
    <p class="ck-link">이미 가입하셨나요? <a href="join.html?check=1">가입 확인하기</a> · 회원증서 받기 · 상주 연락처 등록</p>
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

  // 이노페이 v1 파일은 `const innopay = {...}`로 만들어 window.innopay에 붙지 않음 → 이름으로 직접 찾음
  // eslint-disable-next-line no-undef
  const IP = () => (typeof innopay !== 'undefined' ? innopay : window.innopay); // eslint-disable-line no-undef
  const loadSdk = (src) => new Promise((ok, no) => { if (IP()) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('결제창을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')); document.head.appendChild(s); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const miss = boxes().find((b) => b.dataset.req && !b.checked);
    if (miss) { toast('필수 약관에 동의해 주세요.'); miss.closest('.jagree').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const data = Object.fromEntries(new FormData(form));
    data.agrees = Object.fromEntries(boxes().map((b) => [b.dataset.ag, b.checked]));
    const btn = form.querySelector('.join-submit'); btn.disabled = true;
    try {
      let r;
      try { r = await api('/api/membership/orders', { method: 'POST', body: data }); }
      catch (e2) {
        if (/이미 헬스플러스에 가입/.test(e2.message || '')) { try { sessionStorage.setItem('hp_dup', JSON.stringify({ name: data.name, phone: data.phone })); } catch { /* 저장 못 해도 됨 */ } location.href = 'join.html?check=1&dup=1'; return; }
        throw e2;
      }
      if (r.pending) { location.href = 'join.html?done=' + encodeURIComponent(r.moid); return; }
      if (r.demo) {
        if (!confirm(`[데모] 실제 결제 없이 ${won(cfg.fee)}원 결제가 된 것으로 처리합니다.`)) { btn.disabled = false; return; }
        await api('/api/membership/demo-complete', { method: 'POST', body: { moid: r.moid } });
        location.href = 'join.html?done=' + encodeURIComponent(r.moid); return;
      }
      try { await loadSdk(r.sdk); if (!IP() || typeof IP().goPay !== 'function') throw new Error('결제창 없음'); }
      catch (sdkErr) {
        // 결제창을 못 열면 그냥 '신청'으로 끝내지 않고, 고객에게 다시 시도 / 신청만 남기기를 고르게 함
        const box = form.querySelector('.join-pay'); box.querySelector('.pay-fail')?.remove();
        box.insertAdjacentHTML('beforeend', `<div class="pay-fail" role="alert"><b>결제창을 열지 못했습니다.</b><p>카드 결제창 연결이 잠시 원활하지 않습니다. 잠시 후 다시 눌러 주시거나, 신청만 남겨 주시면 담당자가 결제 방법을 전화로 안내해 드립니다.</p><div class="ck-acts" style="margin-top:12px"><button type="button" class="btn btn-accent" data-retry>다시 결제하기</button><button type="button" class="btn btn-line" data-only>신청만 남기기</button></div></div>`);
        box.querySelector('[data-retry]').onclick = () => { box.querySelector('.pay-fail').remove(); form.requestSubmit(); };
        box.querySelector('[data-only]').onclick = async () => { await api(`/api/membership/orders/${encodeURIComponent(r.moid)}/fallback`, { method: 'POST', body: { reason: '결제창 열기 실패 · 고객이 신청만 선택' } }).catch(() => {}); location.href = 'join.html?done=' + encodeURIComponent(r.moid); };
        box.querySelector('.pay-fail').scrollIntoView({ behavior: 'smooth', block: 'center' });
        btn.disabled = false; return;
      }
      IP().goPay(r.pay);
    } catch (err) { toast(err.message); }
    btn.disabled = false;
  });
  linkifyPhones();
  pageReady();
})();
