/* SNS 관리: 계정 / 배포 스튜디오 / 이력 */
const CH_COLOR = { instagram: '#d6249f', facebook: '#1877f2', threads: '#111', x: '#111', naverblog: '#03c75a', kakao: '#f7d600', youtube: '#ff0000' };
let CHANNELS = null;
const loadChannels = async () => (CHANNELS = CHANNELS || (await api('/api/admin/sns/channels')));
const chName = (c) => CHANNELS?.[c]?.label || c;

/* ---------- 계정 ---------- */
SCREENS['sns-accounts'] = async (root) => {
  await loadChannels();
  const accs = await api('/api/admin/sns/accounts');
  root.innerHTML = `<p class="desc">채널별 계정 정보를 보관합니다. <b>아이디·비밀번호·API 토큰은 서버에 암호화</b>되어 저장되고, 비밀번호 열람은 최고관리자만 가능하며 열람 기록이 남습니다.<br>
    자동 배포는 <b>각 플랫폼의 공식 API 토큰</b>으로만 동작합니다. 비밀번호로 대신 로그인해 올리는 방식은 플랫폼 약관 위반·계정 정지 위험이 있어 지원하지 않습니다. 토큰이 없거나 공식 게시 API가 없는 채널(네이버 블로그·카카오·유튜브)은 <b>수동 배포</b>(이미지 다운로드 + 문구 복사 + 작성창 열기)로 진행됩니다.</p>
    <div class="toolbar"><span class="sp"></span><button class="btn btn-p" id="add">＋ 계정 추가</button></div>
    <div class="card"><div class="tw"><table class="t"><thead><tr><th>채널</th><th>계정명</th><th>로그인 아이디</th><th>비밀번호</th><th>배포 방식</th><th>기본 해시태그</th><th>사용</th><th></th></tr></thead><tbody>
    ${accs.map((a) => `<tr data-id="${a.id}"><td><span class="ch-dot" style="background:${CH_COLOR[a.channel]}"></span> <b>${esc(chName(a.channel))}</b></td><td>${esc(a.accountName)}${a.profileUrl ? ` <a href="${esc(a.profileUrl)}" target="_blank" class="sub">↗</a>` : ''}</td><td>${esc(a.loginId)}</td>
      <td>${a.passwordSet ? `<span class="secret">••••••</span> ${ME.role === 'super' ? '<button class="btn btn-xs" data-a="reveal">보기</button>' : ''}` : '<span class="sub">없음</span>'}</td>
      <td>${CHANNELS[a.channel]?.api && a.apiTokenSet ? pill('API 자동', { 'API 자동': 'ok' }) : pill('수동', { 수동: 'warn' })}</td><td class="sub">${esc(a.defaultHashtags)}</td>
      <td><label class="sw"><input type="checkbox" data-a="active" ${a.active ? 'checked' : ''}><span></span></label></td>
      <td class="acts">${CHANNELS[a.channel]?.api ? '<button class="btn btn-xs" data-a="test">연결 확인</button>' : ''}<button class="btn btn-xs" data-a="edit">수정</button><button class="btn btn-xs btn-d" data-a="del">삭제</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">등록된 계정이 없습니다.</td></tr>'}
    </tbody></table></div></div>
    <div class="card" style="margin-top:14px"><div class="card-h"><h3>API 토큰 발급 안내</h3></div><div class="card-b" style="line-height:1.9">
      <b>인스타그램·페이스북</b> — Meta for Developers에서 앱 생성 → 페이스북 페이지와 인스타그램 비즈니스 계정 연결 → 권한 <code>pages_manage_posts, instagram_content_publish</code>로 <b>장기 페이지 액세스 토큰</b> 발급. 계정 ID는 페이지 ID / IG 비즈니스 계정 ID.<br>
      <b>스레드</b> — Meta 개발자 앱에 Threads API 추가 → <code>threads_content_publish</code> 권한 장기 토큰, 사용자 ID 입력.<br>
      <b>X</b> — developer.x.com 에서 OAuth 2.0 사용자 토큰(<code>tweet.write</code>) 발급. 텍스트+링크로 게시됩니다.<br>
      <b>주의</b> — 인스타그램·스레드·페이스북 이미지 게시는 이미지가 인터넷에서 열리는 https 주소여야 합니다. 실서버의 <code>SITE_URL</code> 환경변수(또는 기본정보의 홈페이지 주소)를 설정하세요.</div></div>`;
  const reload = () => SCREENS['sns-accounts'](root);
  $('#add').onclick = () => accForm(null, reload);
  root.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = accs.find((x) => x.id === b.closest('tr').dataset.id);
    const k = b.dataset.a;
    if (k === 'edit') accForm(a, reload);
    if (k === 'del' && (await confirmBox(`${chName(a.channel)} '${a.accountName}' 계정을 삭제할까요?`))) { await api('/api/admin/sns/accounts/' + a.id, { method: 'DELETE' }); reload(); }
    if (k === 'reveal') { try { const r = await api(`/api/admin/sns/accounts/${a.id}/reveal`, { method: 'POST' }); dialog('계정 정보', `<dl class="info-grid"><dt>아이디</dt><dd>${esc(r.loginId)}</dd><dt>비밀번호</dt><dd class="secret">${esc(r.password)}</dd></dl><p class="hint" style="margin-top:12px">열람 기록이 저장되었습니다.</p>`, [['닫기', 'btn-p', (c) => c()]]); } catch (er) { toast(er.message, 1); } }
    if (k === 'test') { b.textContent = '확인 중…'; const r = await api(`/api/admin/sns/accounts/${a.id}/test`, { method: 'POST' }); b.textContent = '연결 확인'; r.ok ? toast('연결됨: ' + r.info) : toast('연결 실패: ' + r.error, 1); }
  };
  root.onchange = async (e) => { if (e.target.dataset.a === 'active') { await api('/api/admin/sns/accounts/' + e.target.closest('tr').dataset.id, { method: 'PUT', body: { active: e.target.checked } }); toast('변경했습니다'); } };
};
function accForm(a, reload) {
  const isNew = !a; const data = a || { channel: 'instagram', active: true };
  const f = buildForm([
    { key: 'channel', label: '채널', type: 'select', options: Object.entries(CHANNELS).map(([k, v]) => [k, v.label]), required: true },
    { key: 'accountName', label: '계정 표시 이름', type: 'text', placeholder: '@3promise_official' },
    { key: 'loginId', label: '로그인 아이디', type: 'text' },
    { key: 'password', label: isNew ? '비밀번호' : '비밀번호 (바꿀 때만 입력)', type: 'text', inputType: 'password', hint: a?.passwordSet ? '저장된 비밀번호가 있습니다.' : '' },
    { key: 'apiToken', label: 'API 액세스 토큰 (자동 배포용)', type: 'text', inputType: 'password', full: true, hint: a?.apiTokenSet ? '저장된 토큰이 있습니다. 바꿀 때만 입력하세요.' : '네이버 블로그·카카오·유튜브는 비워두세요 (수동 배포)' },
    { key: 'accountId', label: '계정 ID (페이지 ID / IG 비즈니스 ID / Threads 사용자 ID)', type: 'text', full: true },
    { key: 'profileUrl', label: '채널 주소', type: 'text', placeholder: 'https://instagram.com/...' }, { key: 'defaultHashtags', label: '기본 해시태그', type: 'text', placeholder: '#후불제상조 #3일의약속' },
    { key: 'memo', label: '메모', type: 'textarea', rows: 2 }, { key: 'active', label: '사용', type: 'switch' },
  ], data);
  const d = dialog(isNew ? 'SNS 계정 추가' : 'SNS 계정 수정', '', [['취소', '', (c) => c()], ['저장', 'btn-p', async (c) => {
    const b = f.get();
    try { if (isNew) await api('/api/admin/sns/accounts', { method: 'POST', body: b }); else await api('/api/admin/sns/accounts/' + a.id, { method: 'PUT', body: b }); c(); toast('저장했습니다 (암호화 저장)'); reload(); } catch (e) { toast(e.message, 1); }
  }]]);
  d.body.appendChild(f.el);
}

/* ---------- 썸네일 렌더러 ---------- */
const imgCache = {};
function loadImg(src) {
  if (!src) return Promise.resolve(null);
  const url = /^https?:/i.test(src) && !src.startsWith(location.origin) ? '/api/admin/sns/image?url=' + encodeURIComponent(src) : asset(src);
  if (imgCache[url]) return imgCache[url];
  return (imgCache[url] = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; }));
}
function wrapText(ctx, text, maxW, maxLines) {
  const lines = [];
  for (const para of String(text || '').split('\n')) {
    let line = '';
    for (const ch of para) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    }
    lines.push(line);
  }
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'; }
  return lines;
}
/** 채널 썸네일 크기: 글마다 고른 크기(st.sizes[채널] = '1200x750')가 있으면 그것 */
const sizeOf = (ch, st) => { const m = String(((st && st.sizes) || {})[ch] || '').match(/^(\d+)x(\d+)$/); const ok = m && (CHANNELS[ch].sizes || []).some(([a, b]) => a === +m[1] && b === +m[2]); return ok ? { w: +m[1], h: +m[2] } : { w: CHANNELS[ch].w, h: CHANNELS[ch].h }; };
async function renderThumb(canvas, ch, st) {
  const { w, h: H } = sizeOf(ch, st);
  canvas.width = w; canvas.height = H;
  const c = canvas.getContext('2d');
  const accent = st.color || '#a8834f';
  const img = await loadImg((st.chImage || {})[ch] || st.image); // 채널별로 잘라 둔 사진이 있으면 그것
  const S = Math.sqrt(w * H) / 1150; // 스케일
  // 사진 위치·확대 (채널마다 따로): fx·fy 0~1 = 보이는 위치, z = 확대 배율
  const fr = { fx: 0.5, fy: 0.5, z: 1, ...((st.frames || {})[ch] || {}) };
  canvas._geo = null;
  const cover = (x, y, cw, chh) => {
    if (!img) return;
    const r = Math.max(cw / img.width, chh / img.height) * Math.min(3, Math.max(0.3, fr.z || 1)); /* 30%(작게)~300%(크게) */ const iw = img.width * r, ih = img.height * r;
    c.save(); c.beginPath(); c.rect(x, y, cw, chh); c.clip(); c.drawImage(img, x + (cw - iw) * fr.fx, y + (chh - ih) * fr.fy, iw, ih); c.restore();
    canvas._geo = { x, y, cw, chh, iw, ih };
  };
  const serif = '"Noto Serif KR","Noto Serif CJK KR",serif', sans = '"Pretendard Variable",Pretendard,"Noto Sans CJK KR",sans-serif';
  const pad = 80 * S;
  let tx = pad, ty, tw = w - pad * 2, dark = true;

  c.fillStyle = '#1b2425'; c.fillRect(0, 0, w, H);
  if (st.template === 'split' && w / H > 1.15) {
    const iw = w * 0.5; cover(w - iw, 0, iw, H);
    c.fillStyle = '#f6f2ea'; c.fillRect(0, 0, w - iw, H); dark = false; tw = w - iw - pad * 2;
  } else if (st.template === 'split') {
    const ih = H * 0.52; cover(0, 0, w, ih);
    c.fillStyle = '#f6f2ea'; c.fillRect(0, ih, w, H - ih); dark = false;
  } else if (st.template === 'card') {
    c.fillStyle = '#f6f2ea'; c.fillRect(0, 0, w, H); dark = false;
    c.strokeStyle = accent; c.lineWidth = 3 * S; c.strokeRect(pad / 2, pad / 2, w - pad, H - pad);
  } else {
    cover(0, 0, w, H);
    const g = c.createLinearGradient(0, H * 0.25, 0, H); g.addColorStop(0, 'rgba(20,28,29,0)'); g.addColorStop(1, 'rgba(20,28,29,.92)');
    c.fillStyle = g; c.fillRect(0, 0, w, H);
  }
  const fg = dark ? '#ffffff' : '#1b2425', sub = dark ? 'rgba(255,255,255,.82)' : '#5d605a';
  // 텍스트 블록
  const hs = (st.template === 'card' ? 84 : 72) * S;
  c.font = `600 ${hs}px ${serif}`;
  const hl = wrapText(c, st.headline || st.title, tw, 3);
  c.font = `400 ${hs * 0.42}px ${sans}`;
  const sl = st.subline ? wrapText(c, st.subline, tw, 2) : [];
  const blockH = hl.length * hs * 1.3 + (sl.length ? 24 * S + sl.length * hs * 0.42 * 1.55 : 0);
  const splitTall = st.template === 'split' && w / H <= 1.15;
  if (st.template === 'card') ty = (H - blockH) / 2;
  else if (st.template === 'split' && w / H > 1.15) ty = (H - blockH) / 2;
  else if (splitTall) ty = H * 0.52 + (H * 0.48 - blockH - 70 * S) / 2;
  else ty = H - pad - blockH - 60 * S;
  // 브랜드 라벨
  c.font = `700 ${26 * S}px ${sans}`; c.fillStyle = accent;
  c.fillText((st.brand || '3일의약속').toUpperCase(), tx, ty - 26 * S);
  c.fillRect(tx, ty - 14 * S, 50 * S, 3 * S);
  c.fillStyle = fg; c.font = `600 ${hs}px ${serif}`; c.textBaseline = 'top';
  hl.forEach((l, i) => c.fillText(l, tx, ty + i * hs * 1.3));
  c.fillStyle = sub; c.font = `400 ${hs * 0.42}px ${sans}`;
  sl.forEach((l, i) => c.fillText(l, tx, ty + hl.length * hs * 1.3 + 24 * S + i * hs * 0.42 * 1.55));
  // 하단 연락처
  if (st.showPhone) {
    c.font = `700 ${28 * S}px ${sans}`; c.fillStyle = dark ? '#d9bf91' : accent; c.textBaseline = 'alphabetic';
    const txt = st.phoneText || '24시간 장례접수 1668-0332';
    c.fillText(txt, tx, H - (st.template === 'card' ? pad : pad * 0.6));
  }
  c.textBaseline = 'alphabetic';
}

/* ---------- 배포 스튜디오 ---------- */
SCREENS['sns-studio'] = async (root, existing) => {
  await loadChannels();
  const [accs, settings] = await Promise.all([api('/api/admin/sns/accounts'), api('/api/admin/settings')]);
  const editId = new URLSearchParams(location.hash.split('?')[1]).get('id');
  let post = existing || (editId ? (await api('/api/admin/sns/posts')).find((p) => p.id === editId) : null);
  const st = post ? { ...post, ...(post.design || {}) } : { template: 'photo', targets: Object.keys(CHANNELS).filter((c) => accs.some((a) => a.channel === c && a.active)), color: settings.accentColor, brand: settings.siteName, showPhone: true, phoneText: `24시간 장례접수 ${settings.phoneEmergency}`, captions: {}, thumbnails: {} };
  if (!st.targets?.length) st.targets = ['instagram', 'facebook', 'naverblog'];
  st.captions = st.captions || {}; st.thumbnails = st.thumbnails || {};
  const siteBase = (settings.siteUrl || location.origin + (window.BASE || '')).replace(/\/$/, '');

  root.innerHTML = `<p class="desc">링크를 넣으면 제목·설명·대표 이미지를 가져와 <b>채널별 규격 썸네일</b>을 자동으로 만듭니다. 문구를 다듬고 바로 배포하거나 예약하세요.</p>
  <div class="studio"><div class="steps">
    <div class="card"><div class="card-h"><h3>① 링크</h3></div><div class="card-b">
      <div style="display:flex;gap:6px"><input class="inp" id="url" placeholder="https://... 배포할 글 주소"><button class="btn btn-p" id="fetch">가져오기</button></div>
      <div style="display:flex;gap:6px;margin-top:8px"><select class="sel" id="mine"><option value="">또는 우리 홈페이지 글에서 선택…</option>${CACHE.posts.filter((p) => p.visible).map((p) => `<option value="${p.id}">[${esc(CACHE.boards.find((b) => b.id === p.boardId)?.name || '')}] ${esc(p.title)}</option>`).join('')}${CACHE.pages.filter((p) => p.visible).map((p) => `<option value="page:${p.slug}">[페이지] ${esc(p.title)}</option>`).join('')}</select></div>
      <div class="fld" style="margin-top:12px"><label>제목</label><input class="inp" id="title"></div>
      <div class="fld" style="margin-top:8px"><label>설명</label><textarea class="ta" id="description" rows="2"></textarea></div>
      <div class="fld" style="margin-top:8px"><label>대표 이미지</label><div style="display:flex;gap:6px"><input class="inp" id="image" placeholder="이미지 주소"><button class="btn" id="up">업로드</button><input type="file" id="upf" accept="image/*" hidden></div><p class="hint">📐 권장 1600×1200px 이상 · 채널별 비율에 맞게 자동으로 잘라 썸네일을 만듭니다</p></div>
    </div></div>
    <div class="card"><div class="card-h"><h3>② 썸네일 디자인</h3></div><div class="card-b">
      <div class="tpls">${[['photo', '사진 + 하단 글'], ['split', '사진 / 글 분할'], ['card', '글자 카드']].map(([k, l]) => `<button data-t="${k}">${l}</button>`).join('')}</div>
      <div class="fld" style="margin-top:12px"><label>큰 문구 (썸네일 제목)</label><textarea class="ta" id="headline" rows="2" placeholder="비우면 글 제목 사용"></textarea></div>
      <div class="fld" style="margin-top:8px"><label>작은 문구</label><input class="inp" id="subline"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><div class="fld"><label>브랜드 표기</label><input class="inp" id="brand"></div><div class="fld"><label>포인트 색</label><input type="color" id="color" style="width:100%;height:36px;border:1px solid var(--line);border-radius:6px"></div></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="showPhone"> 하단 연락처 표시 <input class="inp" id="phoneText" style="flex:1"></label>
    </div></div>
    <div class="card"><div class="card-h"><h3>③ 배포 채널</h3></div><div class="card-b"><div class="ch-checks">${Object.entries(CHANNELS).map(([k, v]) => { const a = accs.find((x) => x.channel === k && x.active); return `<label data-ch="${k}"><input type="checkbox" value="${k}"><span class="ch-dot" style="background:${CH_COLOR[k]}"></span>${esc(v.label)}<small>${v.api && a?.apiTokenSet ? '자동' : '수동'}</small></label>`; }).join('')}</div>
      <p class="hint" style="margin-top:8px">계정·토큰은 <a href="#/sns-accounts" style="color:var(--accent)">SNS 계정</a>에서 등록합니다.</p></div></div>
    <div class="card"><div class="card-h"><h3>④ 게시 문구</h3></div><div class="card-b">
      <div class="cap-tabs"></div><textarea class="ta" id="cap" rows="6" placeholder="공통 문구 (채널 탭을 눌러 채널별로 따로 쓸 수 있습니다)"></textarea>
      <div class="hint" id="capInfo"></div>
      <div class="fld" style="margin-top:8px"><label>해시태그</label><input class="inp" id="hashtags" placeholder="#후불제상조 #장례"></div>
      <div class="fld" style="margin-top:8px"><label>예약 배포 (선택)</label><input class="inp" type="datetime-local" id="scheduledAt"></div>
    </div></div>
    <div style="display:flex;gap:8px;position:sticky;bottom:10px"><button class="btn" id="save" style="flex:1;height:44px">임시저장 / 예약</button><button class="btn btn-a" id="pub" style="flex:1.3;height:44px">지금 배포</button></div>
  </div>
  <div><div class="toolbar"><b>채널별 미리보기</b><span class="sp"></span><span class="hint" style="margin:0">썸네일은 배포·저장 시 서버에 저장됩니다</span></div><div class="previews" id="pvs"></div></div></div>`;

  const F = ['url', 'title', 'description', 'image', 'headline', 'subline', 'brand', 'color', 'phoneText', 'hashtags'];
  F.forEach((k) => ($('#' + k).value = st[k] || (k === 'color' ? '#a8834f' : '')));
  $('#showPhone').checked = !!st.showPhone;
  $('#scheduledAt').value = st.scheduledAt ? st.scheduledAt.slice(0, 16) : '';
  let capCh = '';
  const syncTpl = () => $$('.tpls button', root).forEach((b) => b.classList.toggle('on', b.dataset.t === st.template));
  const syncCh = () => $$('.ch-checks label', root).forEach((l) => { const on = st.targets.includes(l.dataset.ch); l.classList.toggle('on', on); $('input', l).checked = on; });
  const syncCap = () => {
    $('.cap-tabs', root).innerHTML = `<button data-c="" class="${capCh === '' ? 'on' : ''}">공통</button>` + st.targets.map((c) => `<button data-c="${c}" class="${capCh === c ? 'on' : ''}">${esc(chName(c))}${st.captions[c] ? ' ✎' : ''}</button>`).join('');
    $('#cap').value = capCh ? st.captions[capCh] ?? '' : st.caption || '';
    $('#cap').placeholder = capCh ? `${chName(capCh)} 전용 문구 (비우면 공통 문구 사용)` : '공통 문구';
    const len = ($('#cap').value || st.caption || '').length + (st.hashtags || '').length + (st.url || '').length + 4;
    $('#capInfo').textContent = capCh === 'x' ? `X 글자수 약 ${len}/280` : capCh === 'instagram' ? '인스타그램은 본문 링크가 클릭되지 않아 링크를 자동으로 붙이지 않습니다. "프로필 링크 참고" 등을 적어주세요.' : '링크는 문구 끝에 자동으로 붙습니다.';
  };
  let tmr;
  const draw = () => {
    clearTimeout(tmr);
    tmr = setTimeout(async () => {
      const pv = $('#pvs');
      pv.innerHTML = st.targets.map((c) => `<div class="pv-card" data-ch="${c}"><div class="pv-h"><span class="ch-dot" style="background:${CH_COLOR[c]}"></span>${esc(chName(c))}${(CHANNELS[c].sizes || []).length > 1 ? `<select class="pv-size" data-size title="이 채널 썸네일 크기">${CHANNELS[c].sizes.map(([a, b, t]) => { const v = a + 'x' + b, cur = sizeOf(c, st); return `<option value="${v}" ${cur.w === a && cur.h === b ? 'selected' : ''}>${a}×${b} · ${esc(t)}</option>`; }).join('')}</select>` : `<small>${CHANNELS[c].w}×${CHANNELS[c].h}</small>`}</div><canvas title="사진을 끌어서 위치를 옮기세요"></canvas><div class="pv-adj"><button class="btn btn-xs" data-zstep="-10" title="작게">−</button><label title="사진 크기 (30~300%) · 사진 위에서 마우스 휠로도 조절"><input type="range" min="30" max="300" step="5" value="${Math.round((((st.frames || {})[c] || {}).z || 1) * 100)}" data-zoom><output>${Math.round((((st.frames || {})[c] || {}).z || 1) * 100)}%</output></label><button class="btn btn-xs" data-zstep="10" title="크게">+</button><button class="btn btn-xs" data-center>가운데</button><button class="btn btn-xs" data-crop>✂ 자르기</button>${(st.chImage || {})[c] ? '<button class="btn btn-xs" data-uncrop title="이 채널만 자른 사진을 원래 사진으로">원본</button>' : ''}</div><div class="pv-f"><span class="hint" style="margin:0;flex:1">사진을 끌어서 옮기고, 휠·＋/−로 크기 조절</span><button class="btn btn-xs" data-dl>이미지 다운로드</button></div><div class="res"></div></div>`).join('') || '<div class="empty">배포할 채널을 선택하세요</div>';
      for (const c of st.targets) await renderThumb($(`.pv-card[data-ch="${c}"] canvas`, pv), c, st);
      showResults();
    }, 250);
  };
  const read = () => { const prevImg = st.image; F.forEach((k) => (st[k] = $('#' + k).value.trim())); if (prevImg !== st.image) { st.frames = {}; st.chImage = {}; } // 사진을 바꾸면 채널별 위치·자르기 초기화
    st.showPhone = $('#showPhone').checked; st.scheduledAt = $('#scheduledAt').value ? new Date($('#scheduledAt').value).toISOString() : ''; if (capCh) st.captions[capCh] = $('#cap').value; else st.caption = $('#cap').value; };
  root.addEventListener('input', (e) => { if (e.target.closest('.steps')) { read(); if (e.target.id === 'cap') syncCap(); else draw(); } });
  $('.tpls', root).onclick = (e) => { const b = e.target.closest('button'); if (b) { st.template = b.dataset.t; syncTpl(); draw(); } };
  $('.ch-checks', root).onchange = (e) => { const c = e.target.value; st.targets = e.target.checked ? [...new Set([...st.targets, c])] : st.targets.filter((x) => x !== c); syncCh(); syncCap(); draw(); };
  $('.cap-tabs', root).onclick = (e) => { const b = e.target.closest('button'); if (b) { read(); capCh = b.dataset.c; syncCap(); } };
  $('#fetch').onclick = async () => {
    const u = $('#url').value.trim(); if (!u) return toast('링크를 입력하세요', 1);
    $('#fetch').textContent = '…';
    try { const og = await api('/api/admin/sns/og?url=' + encodeURIComponent(u)); $('#title').value = og.title; $('#description').value = og.description; $('#image').value = og.image; if (!st.caption) st.caption = og.description || og.title; read(); syncCap(); draw(); toast('링크 정보를 가져왔습니다'); }
    catch (e) { toast(e.message, 1); }
    $('#fetch').textContent = '가져오기';
  };
  $('#mine').onchange = (e) => {
    const v = e.target.value; if (!v) return;
    let title, desc, image, url;
    if (v.startsWith('page:')) { const p = CACHE.pages.find((x) => x.slug === v.slice(5)); title = p.title; desc = p.subtitle || ''; image = p.heroImage; url = `${siteBase}/page.html?p=${p.slug}`; }
    else { const p = CACHE.posts.find((x) => x.id === v); const b = CACHE.boards.find((x) => x.id === p.boardId); title = p.title; desc = (p.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); image = p.thumbnail || ((p.content || '').match(/<img[^>]+src="([^"]+)"/) || [])[1] || ''; url = `${siteBase}/board.html?b=${b.slug}&id=${p.id}`; }
    Object.assign(st, { title, description: desc, image, url }); if (!st.caption) st.caption = `${title}\n\n${desc}`;
    F.forEach((k) => ($('#' + k).value = st[k] || '')); syncCap(); draw();
  };
  $('#up').onclick = () => $('#upf').click();
  $('#upf').onchange = async (e) => { try { $('#image').value = await uploadFile(e.target.files[0]); read(); draw(); } catch (er) { toast(er.message, 1); } };
  /* 채널별 사진 위치·확대·자르기 */
  st.frames = st.frames || {}; st.chImage = st.chImage || {};
  const redraw1 = async (ch) => { const cv = $(`.pv-card[data-ch="${ch}"] canvas`); if (cv) await renderThumb(cv, ch, st); };
  const frameOf = (ch) => (st.frames[ch] = { fx: 0.5, fy: 0.5, z: 1, ...(st.frames[ch] || {}) });
  let drag = null;
  $('#pvs').addEventListener('pointerdown', (e) => {
    const cv = e.target.closest('.pv-card canvas'); if (!cv || !cv._geo) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const ch = cv.closest('.pv-card').dataset.ch;
    drag = { cv, ch, x: e.clientX, y: e.clientY, f0: { ...frameOf(ch) }, k: cv.width / cv.getBoundingClientRect().width };
  });
  $('#pvs').addEventListener('pointermove', (e) => {
    if (!drag) return;
    const g = drag.cv._geo; if (!g) return;
    const dx = (e.clientX - drag.x) * drag.k, dy = (e.clientY - drag.y) * drag.k;
    const f = frameOf(drag.ch);
    const clamp = (v) => Math.min(1, Math.max(0, v));
    if (g.iw > g.cw) f.fx = clamp(drag.f0.fx - dx / (g.iw - g.cw));
    if (g.ih > g.chh) f.fy = clamp(drag.f0.fy - dy / (g.ih - g.chh));
    if (!drag.busy) { drag.busy = true; redraw1(drag.ch).then(() => { if (drag) drag.busy = false; }); }
  });
  const endDrag = () => { if (drag) { const ch = drag.ch; drag = null; redraw1(ch); } };
  $('#pvs').addEventListener('pointerup', endDrag); $('#pvs').addEventListener('pointercancel', endDrag);
  $('#pvs').addEventListener('change', (e) => { const s = e.target.closest('[data-size]'); if (!s) return; const ch = s.closest('.pv-card').dataset.ch; st.sizes = { ...(st.sizes || {}), [ch]: s.value }; delete st.chImage[ch]; st.frames[ch] = { fx: 0.5, fy: 0.5, z: 1 }; draw(); });
  const setZoom = (ch, pct) => {
    pct = Math.min(300, Math.max(30, Math.round(pct))); frameOf(ch).z = pct / 100;
    const card = $(`.pv-card[data-ch="${ch}"]`); if (card) { $('[data-zoom]', card).value = pct; $('output', card).textContent = pct + '%'; }
    redraw1(ch);
  };
  $('#pvs').addEventListener('input', (e) => { const z = e.target.closest('[data-zoom]'); if (!z) return; setZoom(z.closest('.pv-card').dataset.ch, Number(z.value)); });
  $('#pvs').addEventListener('wheel', (e) => { const cv = e.target.closest('.pv-card canvas'); if (!cv) return; e.preventDefault(); const ch = cv.closest('.pv-card').dataset.ch; setZoom(ch, frameOf(ch).z * 100 * (e.deltaY < 0 ? 1.06 : 1 / 1.06)); }, { passive: false });
  $('#pvs').addEventListener('click', async (e) => {
    const card = e.target.closest('.pv-card'); if (!card) return; const ch = card.dataset.ch;
    const zs = e.target.closest('[data-zstep]'); if (zs) setZoom(ch, frameOf(ch).z * 100 + Number(zs.dataset.zstep));
    if (e.target.closest('[data-center]')) { st.frames[ch] = { fx: 0.5, fy: 0.5, z: 1 }; setZoom(ch, 100); }
    if (e.target.closest('[data-uncrop]')) { delete st.chImage[ch]; st.frames[ch] = { fx: 0.5, fy: 0.5, z: 1 }; draw(); }
    if (e.target.closest('[data-crop]')) {
      const src = st.chImage[ch] || st.image; if (!src) return toast('먼저 사진을 넣으세요', 1);
      const g = $('canvas', card)._geo || { cw: CHANNELS[ch].w, chh: CHANNELS[ch].h };
      const url = /^https?:/i.test(src) && !src.startsWith(location.origin) ? (window.BASE || '') + '/api/admin/sns/image?url=' + encodeURIComponent(src) : asset(src);
      try {
        const blob = await openCropper(url, { ratio: [Math.round(g.cw), Math.round(g.chh)], title: `${chName(ch)} 사진 자르기 (사진이 들어가는 칸 비율)` });
        if (!blob) return;
        st.chImage[ch] = await uploadFile(new File([blob], `sns-${ch}-${Date.now()}.${blob.type === 'image/png' ? 'png' : 'jpg'}`, { type: blob.type }));
        st.frames[ch] = { fx: 0.5, fy: 0.5, z: 1 }; draw(); toast(`${chName(ch)} 사진만 잘랐습니다`);
      } catch (er) { toast(er.message, 1); }
    }
  });
  $('#pvs').onclick = (e) => { if (!e.target.closest('[data-dl]')) return; const card = e.target.closest('.pv-card'); const a = document.createElement('a'); a.download = `${card.dataset.ch}_${sizeOf(card.dataset.ch, st).w}x${sizeOf(card.dataset.ch, st).h}.jpg`; a.href = $('canvas', card).toDataURL('image/jpeg', 0.92); a.click(); };

  const persist = async () => {
    read();
    if (!st.title && !st.headline) { toast('제목 또는 큰 문구를 입력하세요', 1); return null; }
    for (const c of st.targets) { const cv = $(`.pv-card[data-ch="${c}"] canvas`); if (cv) st.thumbnails[c] = (await api('/api/admin/sns/thumbnail', { method: 'POST', body: { dataUrl: cv.toDataURL('image/jpeg', 0.9) } })).url; }
    const body = { url: st.url, title: st.title, description: st.description, image: st.image, caption: st.caption, captions: st.captions, hashtags: st.hashtags, targets: st.targets, thumbnails: st.thumbnails, template: st.template, headline: st.headline, subline: st.subline, scheduledAt: st.scheduledAt, design: { color: st.color, brand: st.brand, showPhone: st.showPhone, phoneText: st.phoneText, frames: st.frames, chImage: st.chImage, sizes: st.sizes } };
    post = post ? await api('/api/admin/sns/posts/' + post.id, { method: 'PUT', body }) : await api('/api/admin/sns/posts', { method: 'POST', body });
    return post;
  };
  $('#save').onclick = async () => { const p = await persist(); if (p) toast(p.status === 'scheduled' ? `예약했습니다 (${dt(p.scheduledAt)})` : '임시저장했습니다'); };
  $('#pub').onclick = async () => {
    if (!st.targets.length) return toast('채널을 선택하세요', 1);
    if (!(await confirmBox(`${st.targets.map(chName).join(', ')} 채널에 배포할까요?\nAPI가 연결된 채널은 바로 게시되고, 나머지는 수동 배포 안내가 표시됩니다.`))) return;
    $('#pub').textContent = '배포 중…';
    try { const p = await persist(); if (!p) return; post = await api(`/api/admin/sns/posts/${p.id}/publish`, { method: 'POST', body: { channels: st.targets } }); toast('배포를 실행했습니다'); showResults(); }
    catch (e) { toast(e.message, 1); }
    $('#pub').textContent = '지금 배포';
  };
  function showResults() {
    if (!post?.results) return;
    for (const c of st.targets) {
      const r = post.results[c]; const box = $(`.pv-card[data-ch="${c}"] .res`); if (!box || !r) continue;
      if (r.state === 'published') box.innerHTML = `${pill('배포 완료', { '배포 완료': 'ok' })} ${r.postUrl ? `<a href="${esc(r.postUrl)}" target="_blank" style="color:var(--accent)">게시물 보기 ↗</a>` : ''} <span class="hint">${dt(r.at)}</span>`;
      else if (r.state === 'failed') box.innerHTML = `${pill('실패', { 실패: 'bad' })} <span style="color:var(--bad)">${esc(r.error)}</span>`;
      else if (r.state === 'manual') {
        box.innerHTML = `${pill('수동 배포 필요', { '수동 배포 필요': 'warn' })}<p class="hint">${esc(r.note || '')}</p><div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-xs" data-cp>문구 복사</button><a class="btn btn-xs" href="${esc(CHANNELS[c].writeUrl)}" target="_blank">작성 페이지 열기 ↗</a><button class="btn btn-xs btn-p" data-done>배포 완료 표시</button></div>`;
        $('[data-cp]', box).onclick = () => { navigator.clipboard.writeText(captionFor(c)).then(() => toast('문구를 복사했습니다')); };
        $('[data-done]', box).onclick = async () => { const u = prompt('게시물 주소 (선택)') ?? ''; post = await api(`/api/admin/sns/posts/${post.id}/manual`, { method: 'POST', body: { channel: c, postUrl: u } }); showResults(); };
      }
    }
  }
  const captionFor = (c) => { const base = st.captions[c] || st.caption || st.title || ''; const acc = accs.find((a) => a.channel === c && a.active); const tags = [st.hashtags, acc?.defaultHashtags].filter(Boolean).join(' '); return (base + (c !== 'instagram' && st.url ? '\n\n' + st.url : '') + (tags ? '\n\n' + tags : '')).trim(); };
  syncTpl(); syncCh(); syncCap(); draw();
};

/* ---------- 이력 ---------- */
SCREENS['sns-history'] = async (root) => {
  await loadChannels();
  const ST = { draft: ['임시저장', ''], scheduled: ['예약', 'info'], publishing: ['배포 중', 'warn'], published: ['배포 완료', 'ok'], partial: ['일부 완료', 'warn'], failed: ['실패', 'bad'] };
  const posts = await api('/api/admin/sns/posts');
  root.innerHTML = `<div class="toolbar"><span class="sp"></span><a class="btn btn-p" href="#/sns-studio">＋ 새 배포</a></div><div class="card"><div class="tw"><table class="t"><thead><tr><th>썸네일</th><th>제목</th><th>채널별 결과</th><th>상태</th><th>예약/작성</th><th></th></tr></thead><tbody>
    ${posts.map((p) => `<tr data-id="${p.id}"><td>${p.thumbnails && Object.values(p.thumbnails)[0] ? `<img class="th" src="${esc(asset(Object.values(p.thumbnails)[0]))}">` : ''}</td><td><div class="strong">${esc(p.headline || p.title)}</div><div class="sub">${esc(p.url || '')}</div></td>
      <td>${(p.targets || []).map((c) => { const r = p.results?.[c]; const s = r?.state; return `<span class="pill ${s === 'published' ? 'ok' : s === 'failed' ? 'bad' : s === 'manual' ? 'warn' : ''}" title="${esc(r?.error || r?.note || '')}">${esc(chName(c))}</span>`; }).join(' ')}</td>
      <td>${pill(ST[p.status]?.[0] || p.status, { [ST[p.status]?.[0]]: ST[p.status]?.[1] })}</td><td class="sub">${p.scheduledAt ? '예약 ' + dt(p.scheduledAt) : dt(p.createdAt)}</td>
      <td class="acts"><button class="btn btn-xs" data-a="open">열기</button><button class="btn btn-xs" data-a="copy">복제</button><button class="btn btn-xs btn-d" data-a="del">삭제</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">배포 이력이 없습니다.</td></tr>'}</tbody></table></div></div>`;
  root.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const p = posts.find((x) => x.id === b.closest('tr').dataset.id);
    if (b.dataset.a === 'open') go('sns-studio?id=' + p.id);
    if (b.dataset.a === 'copy') { const { id, results, status, createdAt, updatedAt, scheduledAt, ...rest } = p; const n = await api('/api/admin/sns/posts', { method: 'POST', body: rest }); go('sns-studio?id=' + n.id); }
    if (b.dataset.a === 'del' && (await confirmBox('이 배포 기록을 삭제할까요? (이미 게시된 SNS 글은 지워지지 않습니다)'))) { await api('/api/admin/sns/posts/' + p.id, { method: 'DELETE' }); SCREENS['sns-history'](root); }
  };
};
