/* 리치 텍스트 에디터 (외부 라이브러리 없음)
 * new RichEditor(container, { value, upload: async(file)=>url, onLoadPrev: ()=>{} })
 * .getHTML() / .setHTML(html) / .insertHTML(html)
 */
class RichEditor {
  constructor(root, opts = {}) {
    this.opts = opts;
    this.root = root;
    root.innerHTML = `<div class="ed">
      <div class="ed-tb">
        <button type="button" data-cmd="undo" title="실행 취소">↶</button>
        <button type="button" data-cmd="redo" title="다시 실행">↷</button>
        <span class="sep"></span>
        <select data-act="block" title="문단 형식"><option value="p">본문</option><option value="h2">제목 1</option><option value="h3">제목 2</option><option value="h4">제목 3</option><option value="blockquote">인용</option></select>
        <select data-act="size" title="글자 크기"><option value="">크기</option><option value="13px">13</option><option value="15px">15</option><option value="17px">17</option><option value="20px">20</option><option value="24px">24</option><option value="30px">30</option><option value="38px">38</option></select>
        <span class="sep"></span>
        <button type="button" data-cmd="bold" title="굵게"><b>B</b></button>
        <button type="button" data-cmd="italic" title="기울임"><i>I</i></button>
        <button type="button" data-cmd="underline" title="밑줄"><u>U</u></button>
        <button type="button" data-cmd="strikeThrough" title="취소선"><s>S</s></button>
        <label class="clr" title="글자색"><u style="color:#c0392b">A</u><input type="color" data-act="fore" value="#c0392b"></label>
        <label class="clr" title="배경색"><u style="background:#fff2a8;border-color:#e6c200">A</u><input type="color" data-act="back" value="#fff2a8"></label>
        <span class="sep"></span>
        <button type="button" data-cmd="justifyLeft" title="왼쪽 정렬">⇤</button>
        <button type="button" data-cmd="justifyCenter" title="가운데 정렬">≡</button>
        <button type="button" data-cmd="justifyRight" title="오른쪽 정렬">⇥</button>
        <button type="button" data-cmd="insertUnorderedList" title="글머리 목록">•≡</button>
        <button type="button" data-cmd="insertOrderedList" title="번호 목록">1≡</button>
        <button type="button" data-cmd="outdent" title="내어쓰기">⇠</button>
        <button type="button" data-cmd="indent" title="들여쓰기">⇢</button>
        <span class="sep"></span>
        <button type="button" data-act="link" title="링크">🔗 링크</button>
        <button type="button" data-act="image" title="이미지">🖼 이미지</button>
        <button type="button" data-act="table" title="표">▦ 표</button>
        <button type="button" data-act="video" title="유튜브">▶ 영상</button>
        <button type="button" data-cmd="insertHorizontalRule" title="구분선">―</button>
        <button type="button" data-cmd="removeFormat" title="서식 지우기">⌫ 서식</button>
        <span class="sep"></span>
        <button type="button" data-act="src" title="HTML 보기">&lt;/&gt; HTML</button>
        ${opts.onLoadPrev ? '<button type="button" data-act="prev" title="이전 문서 내용 가져오기" style="margin-left:auto;font-weight:700;color:var(--accent)">⎘ 이전 문서 불러오기</button>' : ''}
      </div>
      <div class="ed-area" contenteditable="true" data-ph="${opts.placeholder || '내용을 입력하세요. 이미지는 끌어다 놓거나 붙여넣을 수 있습니다.'}"></div>
      <textarea class="ed-src" spellcheck="false"></textarea>
      <div class="ed-foot"><span class="st"></span><span>📐 본문 이미지 권장 가로 1200px (큰 이미지는 자동 축소) · Enter: 문단 · Shift+Enter: 줄바꿈</span></div>
      <input type="file" accept="image/*" multiple hidden>
    </div>`;
    this.ed = root.querySelector('.ed');
    this.area = root.querySelector('.ed-area');
    this.src = root.querySelector('.ed-src');
    this.file = root.querySelector('input[type=file]');
    this.setHTML(opts.value || '');
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, true); } catch {}
    this.bind();
  }
  getHTML() { if (this.ed.classList.contains('src')) this.area.innerHTML = this.src.value; this.area.querySelectorAll('img.sel').forEach((i) => i.classList.remove('sel')); return this.area.innerHTML.trim() === '<p><br></p>' ? '' : this.area.innerHTML; }
  setHTML(h) { this.area.innerHTML = h || ''; this.src.value = h || ''; this.count(); }
  focusEnd() { this.area.focus(); const r = document.createRange(); r.selectNodeContents(this.area); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  saveRange() { const s = getSelection(); if (s.rangeCount && this.area.contains(s.anchorNode)) this.range = s.getRangeAt(0).cloneRange(); }
  restore() { if (this.range) { const s = getSelection(); s.removeAllRanges(); s.addRange(this.range); } else this.focusEnd(); }
  insertHTML(h) { this.area.focus(); this.restore(); document.execCommand('insertHTML', false, h); this.count(); }
  exec(c, v = null) { this.area.focus(); this.restore(); document.execCommand(c, false, v); this.saveRange(); this.count(); }
  count() { const t = this.area.innerText.replace(/\s/g, ''); this.root.querySelector('.st').textContent = `${t.length.toLocaleString()}자 · 이미지 ${this.area.querySelectorAll('img').length}개`; }
  async uploadFiles(files) {
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      try {
        const url = await this.opts.upload(f);
        this.insertHTML(`<p><img src="${url}" alt="" style="width:100%"></p>`);
      } catch (e) { (window.toast || alert)(e.message); }
    }
  }
  bind() {
    const tb = this.root.querySelector('.ed-tb');
    this.area.addEventListener('keyup', () => this.saveRange());
    this.area.addEventListener('mouseup', () => this.saveRange());
    this.area.addEventListener('input', () => this.count());
    tb.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    tb.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cmd) return this.exec(b.dataset.cmd);
      const a = b.dataset.act;
      if (a === 'link') { const u = prompt('링크 주소 (https://...)', 'https://'); if (u) { const sel = getSelection().toString(); if (sel) this.exec('createLink', u); else this.insertHTML(`<a href="${u}" target="_blank">${u}</a>`); } }
      if (a === 'image') this.file.click();
      if (a === 'table') {
        const r = Math.min(20, +prompt('행 수', '3') || 0), c = Math.min(10, +prompt('열 수', '3') || 0);
        if (r && c) this.insertHTML(`<table><tbody>${Array.from({ length: r }, (_, i) => `<tr>${Array.from({ length: c }, () => (i === 0 ? '<th>제목</th>' : '<td>&nbsp;</td>')).join('')}</tr>`).join('')}</tbody></table><p><br></p>`);
      }
      if (a === 'video') {
        const u = prompt('유튜브 주소');
        const id = u && (u.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || [])[1];
        if (id) this.insertHTML(`<p><iframe src="https://www.youtube.com/embed/${id}" allowfullscreen></iframe></p><p><br></p>`);
        else if (u) (window.toast || alert)('유튜브 주소를 확인하세요.');
      }
      if (a === 'src') {
        const on = this.ed.classList.toggle('src');
        if (on) this.src.value = this.area.innerHTML.replace(/></g, '>\n<');
        else { this.area.innerHTML = this.src.value; this.count(); }
        b.classList.toggle('on', on);
      }
      if (a === 'prev') this.opts.onLoadPrev(this);
    });
    tb.querySelector('[data-act=block]').addEventListener('change', (e) => { this.exec('formatBlock', '<' + e.target.value + '>'); e.target.value = 'p'; });
    tb.querySelector('[data-act=size]').addEventListener('change', (e) => {
      const v = e.target.value; e.target.value = ''; if (!v) return;
      this.exec('fontSize', '7');
      this.area.querySelectorAll('font[size="7"]').forEach((f) => { const s = document.createElement('span'); s.style.fontSize = v; s.innerHTML = f.innerHTML; f.replaceWith(s); });
      this.area.querySelectorAll('span[style*="xxx-large"]').forEach((s) => (s.style.fontSize = v));
    });
    tb.querySelector('[data-act=fore]').addEventListener('input', (e) => this.exec('foreColor', e.target.value));
    tb.querySelector('[data-act=back]').addEventListener('input', (e) => this.exec('hiliteColor', e.target.value));
    this.file.addEventListener('change', () => { this.uploadFiles([...this.file.files]); this.file.value = ''; });
    // 붙여넣기: 이미지 업로드, 외부 서식 정리
    this.area.addEventListener('paste', (e) => {
      const imgs = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
      if (imgs.length) { e.preventDefault(); this.saveRange(); this.uploadFiles(imgs); return; }
      const html = e.clipboardData?.getData('text/html');
      if (html) {
        e.preventDefault();
        const clean = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(meta|style|script|link)[^>]*>[\s\S]*?<\/\1>|<(meta|link)[^>]*>/gi, '')
          .replace(/\s(class|id|lang|dir|data-[\w-]+)="[^"]*"/gi, '').replace(/<\/?(o:p|span)[^>]*>/gi, '').replace(/\son\w+="[^"]*"/gi, '');
        document.execCommand('insertHTML', false, clean);
      }
    });
    // 드래그 앤 드롭
    this.ed.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); this.ed.classList.add('drag'); } });
    this.ed.addEventListener('dragleave', () => this.ed.classList.remove('drag'));
    this.ed.addEventListener('drop', (e) => {
      const fs = [...e.dataTransfer.files]; this.ed.classList.remove('drag');
      if (!fs.length) return;
      e.preventDefault();
      const r = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (r) this.range = r;
      this.uploadFiles(fs);
    });
    // 이미지 크기/정렬 팝업
    this.area.addEventListener('click', (e) => {
      this.root.querySelector('.img-pop')?.remove();
      this.area.querySelectorAll('img.sel').forEach((i) => i.classList.remove('sel'));
      const img = e.target.closest('img'); if (!img) return;
      img.classList.add('sel');
      const pop = document.createElement('div'); pop.className = 'img-pop';
      pop.innerHTML = ['25%', '50%', '75%', '100%'].map((w) => `<button type="button" data-w="${w}">${w}</button>`).join('') + '<button type="button" data-al="left">◧ 왼쪽</button><button type="button" data-al="center">▣ 가운데</button><button type="button" data-alt>대체텍스트</button><button type="button" data-del>삭제</button>';
      this.root.style.position = 'relative';
      const rr = this.root.getBoundingClientRect(), ir = img.getBoundingClientRect();
      pop.style.left = Math.max(0, ir.left - rr.left) + 'px'; pop.style.top = Math.max(0, ir.top - rr.top - 40) + 'px';
      pop.onclick = (ev) => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.w) { img.style.width = t.dataset.w; img.style.height = 'auto'; }
        if (t.dataset.al) { img.style.display = 'block'; img.style.margin = t.dataset.al === 'center' ? '1em auto' : '1em 0'; }
        if ('alt' in t.dataset) { const a = prompt('이미지 설명(대체 텍스트)', img.alt || ''); if (a != null) img.alt = a; }
        if ('del' in t.dataset) img.remove();
        pop.remove(); img.classList.remove('sel'); this.count();
      };
      this.root.appendChild(pop);
    });
  }
}
window.RichEditor = RichEditor;
