/* 제휴 법인 포털 화면: 로그인 → (처음이면 비밀번호 바꾸기) → 접수하기 · 제휴 내용 · 접수 내역 */
(() => {
  const app = document.getElementById('app'), who = document.getElementById('who');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = async (p, opt = {}) => {
    const r = await fetch('api/partner/' + p, { method: opt.method || 'GET', headers: { 'Content-Type': 'application/json' }, body: opt.body ? JSON.stringify(opt.body) : undefined, credentials: 'same-origin' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || '잠시 후 다시 시도해 주세요.'); e.status = r.status; e.mustChange = j.mustChange; throw e; }
    return j;
  };
  let ME = null;

  const ICON = {
    dispatch: '<path d="M12 3v4M5.6 5.6l2.8 2.8M3 12h4M18.4 5.6l-2.8 2.8M21 12h-4"/><circle cx="12" cy="15" r="5"/>',
    wreath: '<circle cx="12" cy="10" r="6"/><path d="M9 15l-2 6M15 15l2 6M12 7v6"/>',
    consult: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    supplies: '<path d="M4 8h16l-1.5 12h-13z"/><path d="M8 8a4 4 0 0 1 8 0"/>',
    staff: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.4-5 7-5s6.2 1.5 7 5M16 4.5a3.5 3.5 0 0 1 0 7M22 20c-.5-2.4-1.8-3.9-4-4.6"/>',
  };
  const svg = (k, size = 26) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ''}</svg>`;
  const DESC = { etc: '그 밖에 필요한 일 요청', dispatch: '장례가 났을 때 · 바로 출동합니다', wreath: '근조화환·바구니·근조기 보내기', consult: '임직원·가족 장례 상담 신청', supplies: '장례식장 일회용품 세트 배송', staff: '장례도우미·접객 인력 요청' };
  const INPUT = {
    chiefPhone: 'tel', applicantPhone: 'tel', targetPhone: 'tel', arrive: 'datetime-local', from: 'datetime-local', to: 'datetime-local', qty: 'number', people: 'number', guests: 'number', sets: 'number',
  };
  const SELECT = {
    item: ['근조화환 3단', '근조화환 2단', '근조 바구니', '근조기', '기타 (전할 말에 적기)'],
    role: ['장례도우미', '접객도우미', '입관 보조', '운구 인력', '기타 (전할 말에 적기)'],
    relation: ['임직원 본인', '배우자', '부모', '배우자의 부모', '자녀', '형제자매', '기타'],
    interest: ['장례 비용', '상품 안내', '장례 절차', '장지·화장', '기타'],
  };
  const STATUS = { 접수: 'bad', 상담중: 'warn', 상담완료: '', 장례예정: '', 장례중: '', 완료: 'ok', 보류: 'mute', 취소: 'mute' };
  const fmt = (v) => { const t = new Date(v); return isNaN(t) ? '' : `${t.getFullYear()}.${String(t.getMonth() + 1).padStart(2, '0')}.${String(t.getDate()).padStart(2, '0')} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
  const telOf = (n) => String(n || '').replace(/[^0-9]/g, '');

  /* ---------- 로그인 (아이디 = 사업자등록번호) ---------- */
  function login(msg = '', ok = false) {
    who.hidden = true;
    app.innerHTML = `<form class="pp-auth" novalidate>
      <h1>제휴 법인 담당자 로그인</h1>
      <p class="pp-lead">아이디는 <b>사업자등록번호</b>입니다. 처음 비밀번호는 사업자등록번호 <b>뒷자리 5자리</b>예요.</p>
      <div class="pp-field"><label for="u">아이디 (사업자등록번호)</label><input id="u" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="123-45-67890" required></div>
      <div class="pp-field"><label for="p">비밀번호</label><input id="p" name="password" type="password" autocomplete="current-password" required></div>
      <button class="pp-btn block" type="submit">로그인</button>
      <p class="pp-msg" role="alert" ${ok ? 'style="color:var(--ink)"' : ''}>${esc(msg)}</p>
      <p class="pp-help">비밀번호를 잊으셨나요? <a href="#" data-reset>초기화 요청하기</a><br>계정이 없으면 <a href="tel:16680331">1668-0331</a>로 연락 주세요.</p>
    </form>`;
    const f = app.querySelector('form');
    f.querySelector('[data-reset]').onclick = (e) => { e.preventDefault(); resetReq(f.username.value); };
    f.onsubmit = async (e) => {
      e.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
      try { await api('login', { method: 'POST', body: { username: f.username.value, password: f.password.value } }); await start(); }
      catch (er) { const m = f.querySelector('.pp-msg'); m.style.color = ''; m.textContent = er.message; b.disabled = false; f.password.value = ''; f.password.focus(); }
    };
    f.username.focus();
  }

  /* ---------- 비밀번호 초기화 요청 → 3일의약속 승인 → 뒷자리 5자리로 ---------- */
  function resetReq(pre = '') {
    who.hidden = true;
    app.innerHTML = `<form class="pp-auth" novalidate>
      <h1>비밀번호 초기화 요청</h1>
      <p class="pp-lead">사업자등록번호를 적고 요청하면 3일의약속에서 확인 후 초기화합니다. 초기화되면 처음 비밀번호(사업자등록번호 뒷자리 5자리)로 들어오세요.</p>
      <div class="pp-field"><label for="u">아이디 (사업자등록번호)</label><input id="u" name="username" placeholder="123-45-67890" value="${esc(pre)}" required></div>
      <button class="pp-btn block" type="submit">초기화 요청하기</button>
      <button class="pp-btn ghost block" type="button" data-back style="margin-top:10px">로그인으로 돌아가기</button>
      <p class="pp-msg" role="alert"></p>
    </form>`;
    const f = app.querySelector('form');
    f.querySelector('[data-back]').onclick = () => login();
    f.onsubmit = async (e) => {
      e.preventDefault(); const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try { await api('reset-request', { method: 'POST', body: { username: f.username.value } }); login('초기화 요청을 보냈습니다. 3일의약속에서 승인하면 처음 비밀번호로 들어오실 수 있습니다. 급하시면 1668-0331로 전화 주세요.', true); }
      catch (er) { f.querySelector('.pp-msg').textContent = er.message; b.disabled = false; }
    };
    f.username.focus();
  }

  /* ---------- 비밀번호 바꾸기 (처음 로그인 · 직접 바꿀 때) ---------- */
  function password(first) {
    app.innerHTML = `<form class="pp-auth" novalidate>
      <h1>${first ? '새 비밀번호를 정해 주세요' : '비밀번호 바꾸기'}</h1>
      <p class="pp-lead">${first ? '처음 비밀번호(사업자등록번호 뒷자리 5자리)는 한 번만 씁니다.' : ''} 영문과 숫자를 섞어 8자 이상으로 정해 주세요.</p>
      <div class="pp-field"><label for="c">${first ? '처음 비밀번호 (뒷자리 5자리)' : '지금 비밀번호'}</label><input id="c" type="password" autocomplete="current-password"></div>
      <div class="pp-field"><label for="n">새 비밀번호</label><input id="n" type="password" autocomplete="new-password"></div>
      <div class="pp-field"><label for="n2">새 비밀번호 한 번 더</label><input id="n2" type="password" autocomplete="new-password"></div>
      <button class="pp-btn block" type="submit">비밀번호 바꾸기</button>
      ${first ? '' : '<button class="pp-btn ghost block" type="button" data-cancel style="margin-top:10px">돌아가기</button>'}
      <p class="pp-msg" role="alert"></p>
    </form>`;
    const f = app.querySelector('form'), m = f.querySelector('.pp-msg');
    const cancel = f.querySelector('[data-cancel]'); if (cancel) cancel.onclick = home;
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (f.n.value !== f.n2.value) { m.textContent = '새 비밀번호 두 칸이 서로 다릅니다.'; return; }
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      try { await api('password', { method: 'POST', body: { current: f.c.value, next: f.n.value } }); ME.user.mustChange = false; home('비밀번호를 바꿨습니다.'); }
      catch (er) { m.textContent = er.message; b.disabled = false; }
    };
    f.c.focus();
  }

  /* ---------- 홈 ---------- */
  async function home(note = '') {
    const p = ME.partner, c = ME.contact;
    app.innerHTML = `<div class="pp-hello"><h1>${esc(p.name)}</h1><p class="pp-lead">${esc(ME.user.name || ME.user.username)} 담당자님, 필요한 접수를 골라 주세요.${note ? ` <b style="color:var(--ink)">${esc(note)}</b>` : ''}</p></div>
      <section class="pp-urgent" aria-label="장례 출동">
        <div class="grow"><h2>장례가 나셨나요?</h2><p>출동 접수를 남기거나 바로 전화 주세요. 24시간 받습니다.</p></div>
        <button class="pp-btn" type="button" data-kind="dispatch">출동 접수하기</button>
        <a class="tel" href="tel:${esc(telOf(c.emergency))}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>${esc(c.emergency)}</a>
      </section>
      <section class="pp-sec" aria-label="접수하기"><h2>접수하기</h2><div class="pp-form" id="box">
        <div class="pp-field" style="margin-top:0"><label for="kind">어떤 접수인가요?</label><select id="kind"><option value="">접수 종류를 골라 주세요</option>${Object.entries(ME.kinds).map(([k, v]) => `<option value="${k}">${esc(v.label)} · ${esc(DESC[k] || '')}</option>`).join('')}</select></div>
        <div id="formBox"></div>
      </div></section>
      <section class="pp-sec" aria-label="우리 회사 접수 내역"><h2>우리 회사 접수 내역</h2><div class="pp-list" id="reqs"><p class="pp-empty">불러오는 중…</p></div></section>
      <section class="pp-sec" aria-label="제휴 내용"><h2>제휴 내용</h2><dl class="pp-terms">
        <dt>제휴 상태</dt><dd><span class="pp-pill ${p.status === '제휴중' ? 'ok' : p.status === '협의중' ? 'warn' : 'mute'}">${esc(p.status || '-')}</span></dd>
        <dt>제휴 기간</dt><dd>${p.startDate || p.endDate ? `${esc(p.startDate || '')} ~ ${esc(p.endDate || '')}` : '-'}</dd>
        <dt>제휴 혜택</dt><dd>${esc(p.benefit || '-')}</dd>
        <dt>자세한 내용</dt><dd>${esc(p.terms || '-')}</dd>
        <dt>문의</dt><dd>상담 <a href="tel:${esc(telOf(c.consult))}">${esc(c.consult)}</a> · 장례 접수 <a href="tel:${esc(telOf(c.emergency))}">${esc(c.emergency)}</a></dd>
      </dl></section>`;
    const sel = document.getElementById('kind');
    sel.onchange = () => form(sel.value);
    app.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => { sel.value = b.dataset.kind; form(b.dataset.kind); document.getElementById('box').scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    window.scrollTo(0, 0);
    loadReqs();
  }
  async function loadReqs() {
    try {
      const rows = await api('requests');
      document.getElementById('reqs').innerHTML = rows.length ? `<table><thead><tr><th>접수 일시</th><th>종류</th><th>진행</th><th>접수한 분</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(fmt(r.at))}<div class="no">${esc(r.no)}</div></td><td>${esc(r.kind)}</td><td><span class="pp-pill ${STATUS[r.status] || ''}">${esc(r.status)}</span></td><td>${esc(r.by)}</td></tr>`).join('')}</tbody></table>` : '<p class="pp-empty">아직 접수한 내역이 없습니다. 위에서 필요한 접수를 골라 주세요.</p>';
    } catch (e) { document.getElementById('reqs').innerHTML = `<p class="pp-empty">${esc(e.message)}</p>`; }
  }

  /* ---------- 접수 양식 (고른 종류의 칸만 아래에 펼침) ---------- */
  function form(kind) {
    const box = document.getElementById('formBox'); if (!box) return;
    const K = ME.kinds[kind]; if (!K) { box.innerHTML = ''; return; }
    const pre = { applicant: ME.user.name || '', applicantPhone: ME.user.phone || '' };
    const field = (k, label) => {
      const need = K.need.includes(k), id = 'f_' + k, req = need ? ' required' : '';
      const lab = `<label for="${id}">${esc(label)}${need ? '<i>*</i>' : ''}</label>`;
      if (SELECT[k]) return `<div class="pp-field">${lab}<select id="${id}" name="${k}"${req}><option value="">골라 주세요</option>${SELECT[k].map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>`;
      if (k === 'memo') return `<div class="pp-field full">${lab}<textarea id="${id}" name="${k}" placeholder="더 알려 주실 내용을 적어 주세요"></textarea></div>`;
      const t = INPUT[k] || 'text';
      return `<div class="pp-field${k === 'title' ? ' full' : ''}">${lab}<input id="${id}" name="${k}" type="${t}"${t === 'tel' ? ' inputmode="tel" autocomplete="tel" placeholder="010-0000-0000"' : t === 'number' ? ' inputmode="numeric" min="0"' : ''} value="${esc(pre[k] || '')}"${req}></div>`;
    };
    box.innerHTML = `<form novalidate style="margin-top:18px;padding-top:18px;border-top:1px solid var(--line)">
      <p class="pp-lead" style="margin:0 0 4px">${kind === 'dispatch' ? '접수가 들어오면 담당자가 바로 전화드립니다. 급하시면 <a href="tel:' + esc(telOf(ME.contact.emergency)) + '"><b>' + esc(ME.contact.emergency) + '</b></a>로 전화 주세요.' : '접수가 들어오면 담당자가 확인 후 연락드립니다.'} <i style="color:#c0392b;font-style:normal">*</i> 표시는 꼭 적어 주세요.</p>
      <div class="pp-grid">${Object.entries(K.fields).map(([k, l]) => field(k, l)).join('')}</div>
      <p class="pp-msg" role="alert"></p>
      <div class="pp-actions"><button type="button" class="pp-btn ghost" data-cancel>취소</button><button type="submit" class="pp-btn">${esc(K.label)}하기</button></div>
    </form>`;
    const f = box.querySelector('form'), sel = document.getElementById('kind');
    f.querySelector('[data-cancel]').onclick = () => { sel.value = ''; box.innerHTML = ''; };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const m = f.querySelector('.pp-msg'), miss = K.need.filter((k) => !String(f[k].value || '').trim());
      if (miss.length) { m.textContent = `${miss.map((k) => K.fields[k]).join(', ')}을(를) 적어 주세요.`; f[miss[0]].focus(); return; }
      const fields = {}; Object.keys(K.fields).forEach((k) => { let v = f[k].value; if (INPUT[k] === 'datetime-local' && v) v = v.replace('T', ' '); fields[k] = v; });
      const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = '보내는 중…';
      try {
        const r = await api('requests', { method: 'POST', body: { kind, fields } });
        sel.value = '';
        box.innerHTML = `<div class="pp-done" style="margin-top:18px;border:0;background:var(--paper)"><h1 style="font-size:22px">${esc(K.label)}가 들어갔습니다</h1><p class="no">접수번호 ${esc(r.no)}</p><p class="pp-lead" style="margin:0">담당자가 확인 후 바로 연락드리겠습니다. 진행 상황은 아래 '우리 회사 접수 내역'에서 볼 수 있어요.</p></div>`;
        loadReqs();
      } catch (er) { m.textContent = er.message; b.disabled = false; b.textContent = K.label + '하기'; if (er.status === 401) login('다시 로그인해 주세요.'); }
    };
    const first = f.querySelector('input, select'); if (first) first.focus({ preventScroll: true });
  }

  /* ---------- 시작 ---------- */
  async function start() {
    try { ME = await api('me'); } catch (e) { login(e.status === 401 ? '' : e.message); return; }
    who.hidden = false;
    who.innerHTML = `<span><b>${esc(ME.partner.name)}</b> · ${esc(ME.user.name || ME.user.username)}</span><button type="button" data-pw>비밀번호</button><button type="button" data-out>로그아웃</button>`;
    who.querySelector('[data-out]').onclick = async () => { await api('logout', { method: 'POST' }).catch(() => {}); ME = null; login('로그아웃했습니다.'); };
    who.querySelector('[data-pw]').onclick = () => password(false);
    if (ME.user.mustChange) password(true); else home();
  }
  start();
})();
