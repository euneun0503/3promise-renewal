/* 기업 장례복지 소개서 생성기 (브라우저에서 실행)
 * buildBrochure(data, products, { format: 'pptx' | 'pdf' }) → Blob
 *  - pptx: 관리자용 (pptxgenjs) · pdf: 홈페이지 다운로드용 (같은 내용을 캔버스로 그려 jsPDF)
 * data: 관리자 > 소개서(PPT) 관리에서 편집한 내용, products: 상품 관리의 상품 목록
 */
(function () {
  const K = { ink: '1B2425', white: 'FFFFFF', sub: '5B5F5C', light: 'F6F6F4', gold: 'A8834F', gold2: 'B8925A', beige: 'EFE8DC', black: '111111', brown: '8C6A3A', sand: 'D9BF91', line: 'E3DCCF', tint: 'FBF8F2' };
  const FONT = 'Malgun Gothic';
  const base = () => (window.BASE || '');
  async function toData(url) {
    const r = await fetch(url.startsWith('data:') ? url : base() + url);
    const b = await r.blob();
    return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
  }
  const T = (s, text, o) => s.addText(text, { fontFace: FONT, isTextBox: true, margin: 0, ...o });

  async function buildBrochure(d, products, opt = {}) {
    const asPdf = opt.format === 'pdf';
    const img = {};
    const need = { cover: d.coverImage || '/img/site/page_corporate.jpg', flower: d.suppliesImage || '/img/site/intro.jpg', closing: d.closingImage || '/img/site/hero2.jpg', logo: '/img/deck/logo_white.png' };
    for (const k of ['receipt', 'news', 'truck', 'file', 'handshake', 'bullhorn', 'phone', 'users', 'chart', 'mail', 'tel', 'globe']) need[k] = `/img/deck/${k}.png`;
    await Promise.all(Object.entries(need).map(async ([k, u]) => { img[k] = await toData(u); }));
    // 사진은 들어갈 칸 비율에 맞춰 가운데를 잘라 넣음 (찌그러짐 방지). 관리자에서 자르기로 원하는 부분을 미리 고를 수 있음.
    const FIT = window.IMG_FIT;
    const BOX = { cover: [5.6, 5.625], flower: [2.8, 3.4], closing: [5.0, 5.625] };
    if (FIT) await Promise.all(Object.entries(BOX).map(async ([k, [w, h]]) => { try { img[k] = await FIT.coverData(img[k], w / h); } catch { /* 원본 그대로 */ } }));
    let logoSz = { w: 1.75, h: 0.47 };
    if (FIT) { try { logoSz = await FIT.containSize(img.logo, 1.75, 0.47); } catch { /* */ } }

    const pres = asPdf ? new PdfDeck() : new PptxGenJS();
    pres.layout = 'LAYOUT_16x9';
    pres.title = d.title.replace(/\n/g, ' ');
    pres.author = d.brand || '3일의약속';
    pres.company = d.company || '';
    pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
    pres.defineSlideMaster({
      title: 'CONTENT', background: { color: K.white },
      objects: [{ text: { text: d.footer || '3일의약속 기업 장례복지', options: { x: 0.6, y: 5.2, w: 4, h: 0.25, fontSize: 9, color: K.sub, fontFace: FONT } } }],
      slideNumber: { x: 9.0, y: 5.2, w: 0.4, h: 0.25, fontSize: 9, color: K.sub, align: 'right' },
    });
    const head = (s, kicker, title) => {
      T(s, kicker, { x: 0.6, y: 0.35, w: 6, h: 0.3, fontSize: 11, bold: true, color: K.gold, charSpacing: 3 });
      T(s, title, { x: 0.6, y: 0.62, w: 8.8, h: 0.7, fontSize: 26, bold: true, color: K.ink, valign: 'top' });
    };

    // 1 표지
    let s = pres.addSlide(); s.background = { color: K.ink };
    s.addImage({ data: img.cover, x: 4.4, y: 0, w: 5.6, h: 5.625 });
    s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 5.2, h: 5.625, fill: { color: K.ink }, line: { type: 'none' } });
    s.addImage({ data: img.logo, x: 0.6, y: 0.5, w: logoSz.w, h: logoSz.h });
    T(s, d.kicker, { x: 0.6, y: 1.35, w: 5.2, h: 0.35, fontSize: 12, bold: true, color: K.sand, charSpacing: 3 });
    T(s, d.title, { x: 0.6, y: 1.75, w: 4.5, h: 1.6, fontSize: 36, bold: true, color: K.white, valign: 'top' });
    T(s, d.subtitle, { x: 0.6, y: 3.4, w: 4.5, h: 0.9, fontSize: 14, color: K.beige, valign: 'top' });
    T(s, d.company ? `${d.company} · ${d.brand}` : d.brand, { x: 0.6, y: 4.85, w: 4.5, h: 0.3, fontSize: 10, color: K.sand });

    // 2 개요
    s = pres.addSlide({ masterName: 'CONTENT' });
    head(s, 'OVERVIEW', d.overviewTitle);
    T(s, d.overview, { x: 0.6, y: 1.45, w: 8.8, h: 0.8, fontSize: 15, color: K.sub, valign: 'top' });
    (d.stats || []).slice(0, 4).forEach((st, i) => {
      const x = 0.6 + i * 2.25, hl = i === 0;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.65, w: 2.05, h: 2.0, rectRadius: 0.08, fill: { color: hl ? K.gold2 : K.light }, line: { type: 'none' } });
      T(s, st.num, { x: x + 0.2, y: 2.95, w: 1.7, h: 0.9, fontSize: 34, bold: true, color: hl ? K.white : K.ink });
      T(s, st.label, { x: x + 0.2, y: 3.9, w: 1.7, h: 0.5, fontSize: 13, color: hl ? K.white : K.sub });
    });

    // 3 강점
    s = pres.addSlide({ masterName: 'CONTENT' });
    head(s, 'WHY 3PROMISE', d.whyTitle);
    const wi = [img.receipt, img.news, img.truck, img.file];
    (d.why || []).slice(0, 4).forEach((w, i) => {
      const x = 0.6 + (i % 2) * 4.5, y = 1.55 + Math.floor(i / 2) * 1.75;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 4.3, h: 1.55, rectRadius: 0.08, fill: { color: K.light }, line: { type: 'none' } });
      s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: y + 0.3, w: 0.7, h: 0.7, fill: { color: K.gold2 }, line: { type: 'none' } });
      s.addImage({ data: wi[i], x: x + 0.43, y: y + 0.48, w: 0.34, h: 0.34 });
      T(s, w.title, { x: x + 1.15, y: y + 0.22, w: 2.95, h: 0.4, fontSize: 16, bold: true, color: K.ink });
      T(s, w.desc, { x: x + 1.15, y: y + 0.62, w: 2.95, h: 0.8, fontSize: 11.5, color: K.sub, valign: 'top' });
    });

    // 4 상품 비교
    s = pres.addSlide({ masterName: 'CONTENT' });
    head(s, 'PLANS', d.plansTitle);
    const names = [d.planA || '베이직', d.planB || '스탠다드', d.planC || '프리미엄'];
    const hd = (t, hl) => ({ text: t, options: { bold: true, color: hl ? K.white : K.ink, fill: { color: hl ? K.gold2 : K.beige }, align: 'center' } });
    s.addTable([
      [hd(''), hd(names[0]), hd(names[1], true), hd(names[2])],
      ...(d.planRows || []).slice(0, 9).map((r) => [r.label, r.a, r.b, r.c].map((c, j) => ({ text: c || '', options: { bold: j === 0, color: j === 0 ? K.ink : K.sub, align: j === 0 ? 'left' : 'center', fill: { color: j === 2 ? K.tint : K.white } } }))),
    ], { x: 0.6, y: 1.4, w: 8.8, colW: [1.9, 2.1, 2.6, 2.2], fontFace: FONT, fontSize: 11, rowH: 0.4, border: { type: 'solid', pt: 0.5, color: K.line }, valign: 'middle', margin: [0, 0.08, 0, 0.08] });

    // 5 상조용품
    s = pres.addSlide({ masterName: 'CONTENT' });
    head(s, 'SUPPLIES', d.suppliesTitle);
    s.addImage({ data: img.flower, x: 6.6, y: 1.4, w: 2.8, h: 3.4 });
    s.addTable([
      ['품목', '구성', '정찰가'].map((t) => ({ text: t, options: { bold: true, color: K.ink, fill: { color: K.beige } } })),
      ...(d.supplies || []).slice(0, 7).map((r) => [r.item, r.comp, r.price].map((c, j) => ({ text: c || '', options: { color: j === 2 ? K.brown : K.sub, bold: j === 2, align: j === 2 ? 'right' : 'left' } }))),
    ], { x: 0.6, y: 1.4, w: 5.7, colW: [2.0, 1.6, 2.1], fontFace: FONT, fontSize: 11, rowH: 0.45, border: { type: 'solid', pt: 0.5, color: K.line }, valign: 'middle', margin: [0, 0.08, 0, 0.08] });
    T(s, d.suppliesNote, { x: 0.6, y: 4.75, w: 5.7, h: 0.3, fontSize: 10, color: K.sub });

    // 6 임직원 상품 (상품 관리 연동)
    s = pres.addSlide({ masterName: 'CONTENT' });
    head(s, 'FUNERAL PACKAGES', d.productsTitle);
    const ps = (products || []).slice(0, 5); const rate = Number(d.discountRate) || 0; const n = Math.max(1, ps.length);
    const cw = (8.8 - (n - 1) * 0.16) / n;
    ps.forEach((p, i) => {
      const x = 0.6 + i * (cw + 0.16), hl = !!p.recommended;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.5, w: cw, h: 2.9, rectRadius: 0.08, fill: { color: hl ? K.ink : K.light }, line: { type: 'none' } });
      T(s, p.subtitle || '', { x: x + 0.15, y: 1.7, w: cw - 0.3, h: 0.3, fontSize: 10, bold: true, color: hl ? K.sand : K.gold });
      T(s, p.name, { x: x + 0.15, y: 2.0, w: cw - 0.3, h: 0.45, fontSize: 16, bold: true, color: hl ? K.white : K.ink });
      const won = (v) => Number(v).toLocaleString('ko-KR') + '원';
      T(s, d.priceLabel || '비회원', { x: x + 0.15, y: 2.55, w: cw - 0.3, h: 0.22, fontSize: 9, color: hl ? K.sand : K.sub });
      T(s, won(p.price), { x: x + 0.15, y: 2.77, w: cw - 0.3, h: 0.42, fontSize: n > 4 ? 15 : 17, bold: true, color: hl ? K.white : K.ink });
      if (p.memberPrice) {
        T(s, d.memberPriceLabel || '플러스회원', { x: x + 0.15, y: 3.3, w: cw - 0.3, h: 0.22, fontSize: 9, color: hl ? K.sand : K.gold });
        T(s, won(p.memberPrice), { x: x + 0.15, y: 3.52, w: cw - 0.3, h: 0.36, fontSize: n > 4 ? 13 : 15, bold: true, color: hl ? K.sand : K.brown });
      } else if (rate) T(s, `${d.discountLabel || '할인'} ${rate}% 적용\n${won(Math.round(p.price * (100 - rate) / 100))}`, { x: x + 0.15, y: 3.35, w: cw - 0.3, h: 0.6, fontSize: 10, color: hl ? K.beige : K.sub });
    });
    T(s, d.productsNote, { x: 0.6, y: 4.6, w: 8.8, h: 0.3, fontSize: 10, color: K.sub });

    // 7 절차
    s = pres.addSlide({ masterName: 'CONTENT' });
    head(s, 'PROCESS', d.stepsTitle);
    const si = [img.handshake, img.bullhorn, img.phone, img.users, img.chart];
    const steps = (d.steps || []).slice(0, 5); const sn = Math.max(1, steps.length); const sw = 8.8 / sn;
    steps.forEach((st, i) => {
      const x = 0.6 + i * sw, cx = x + sw / 2;
      s.addShape(pres.shapes.OVAL, { x: cx - 0.4, y: 1.6, w: 0.8, h: 0.8, fill: { color: K.beige }, line: { type: 'none' } });
      s.addImage({ data: si[i % 5], x: cx - 0.2, y: 1.8, w: 0.4, h: 0.4 });
      if (i < sn - 1) s.addShape(pres.shapes.LINE, { x: cx + 0.5, y: 2.0, w: sw - 1.0, h: 0, line: { color: K.gold, width: 1.25, dashType: 'dash' } });
      T(s, String(i + 1).padStart(2, '0'), { x, y: 2.6, w: sw, h: 0.3, fontSize: 12, bold: true, color: K.gold, align: 'center' });
      T(s, st.title, { x, y: 2.9, w: sw, h: 0.4, fontSize: 15, bold: true, color: K.ink, align: 'center' });
      T(s, st.desc, { x: x + 0.05, y: 3.35, w: sw - 0.1, h: 0.8, fontSize: 11, color: K.sub, align: 'center', valign: 'top' });
    });

    // 8 문의
    s = pres.addSlide(); s.background = { color: K.black };
    s.addImage({ data: img.closing, x: 5.0, y: 0, w: 5.0, h: 5.625 });
    s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 5.6, h: 5.625, fill: { color: K.black }, line: { type: 'none' } });
    T(s, d.contactTitle, { x: 0.6, y: 0.9, w: 4.8, h: 0.8, fontSize: 30, bold: true, color: K.white });
    const ct = [[img.mail, '담당 이메일', d.email], [img.tel, d.tel1Label || '제휴 상담', d.tel1], [img.tel, d.tel2Label || '24시간 장례접수', d.tel2], [img.globe, '홈페이지', d.web]].filter((c) => c[2]);
    ct.forEach(([ic, l, v], i) => {
      const y = 1.95 + i * 0.75;
      s.addImage({ data: ic, x: 0.65, y: y + 0.08, w: 0.3, h: 0.3 });
      T(s, l, { x: 1.15, y, w: 4, h: 0.25, fontSize: 10, color: K.sand });
      T(s, v, { x: 1.15, y: y + 0.24, w: 4, h: 0.38, fontSize: 18, bold: true, color: K.white });
    });
    T(s, d.contactNote, { x: 0.6, y: 4.95, w: 4.8, h: 0.4, fontSize: 9.5, color: K.beige });

    return await pres.write({ outputType: 'blob' });
  }

  /* ---------- PDF: 같은 슬라이드 내용을 그려서 PDF로 (홈페이지 다운로드용) ----------
   * PptxGenJS 와 같은 모양의 함수(addSlide/addText/addImage/addShape/addTable)를 받아 기록했다가
   * 한 장씩 캔버스(1920×1080)에 그리고 jsPDF 로 묶습니다. 글꼴은 화면에 있는 Pretendard 를 씁니다. */
  const PX = 192; // 1인치 = 192px (10인치 → 1920px)
  const PT = PX / 72;
  const FONT_CSS = 'Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  const hex = (h) => '#' + String(h || '000000').replace('#', '');
  function PdfDeck() {
    this.shapes = { RECTANGLE: 'rect', ROUNDED_RECTANGLE: 'roundRect', OVAL: 'ellipse', LINE: 'line' };
    this.masters = {}; this.slides = [];
  }
  PdfDeck.prototype.defineSlideMaster = function (m) { this.masters[m.title] = m; };
  PdfDeck.prototype.addSlide = function (o = {}) {
    const s = { master: o.masterName ? this.masters[o.masterName] : null, items: [], background: null };
    s.addText = (text, op) => s.items.push({ k: 'text', text, op });
    s.addImage = (op) => s.items.push({ k: 'img', op });
    s.addShape = (type, op) => s.items.push({ k: 'shape', type, op });
    s.addTable = (rows, op) => s.items.push({ k: 'table', rows, op });
    this.slides.push(s); return s;
  };
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  // 줄바꿈: 공백 기준, 너무 긴 단어(한글 붙여쓰기)는 글자 단위로
  function wrap(g, text, maxW, spacing) {
    const width = (t) => g.measureText(t).width + spacing * Math.max(0, [...t].length - 1);
    const out = [];
    String(text == null ? '' : text).split('\n').forEach((para) => {
      let line = '';
      para.split(/(\s+)/).forEach((word) => {
        if (!word) return;
        const t = line + word;
        if (width(t) <= maxW || !line.trim()) {
          if (width(t) <= maxW) { line = t; return; }
          // 한 단어가 너무 김 → 글자 단위
          for (const ch of word) { if (width(line + ch) > maxW && line) { out.push(line); line = ch.trim() ? ch : ''; } else line += ch; }
          return;
        }
        out.push(line.replace(/\s+$/, '')); line = word.trim() ? word : '';
      });
      out.push(line.replace(/\s+$/, ''));
    });
    return out;
  }
  function drawText(g, text, op) {
    if (text == null || text === '') return;
    const runs = Array.isArray(text) ? text.map((r) => r.text).join('') : String(text);
    const size = (op.fontSize || 12) * PT, sp = (op.charSpacing || 0) * PT;
    const m = op.margin == null ? 0.1 * PX : (Array.isArray(op.margin) ? op.margin[1] * PX : op.margin * PT);
    const x = op.x * PX + m, y = op.y * PX, w = Math.max(1, op.w * PX - m * 2), h = (op.h || 0.3) * PX;
    g.font = `${op.bold ? 700 : 400} ${size}px ${FONT_CSS}`;
    g.fillStyle = hex(op.color);
    g.textBaseline = 'alphabetic';
    if ('letterSpacing' in g) g.letterSpacing = sp + 'px';
    const lines = wrap(g, runs, w, 'letterSpacing' in g ? 0 : sp);
    const lh = size * 1.22;
    const total = lines.length * lh;
    let top = op.valign === 'top' ? y + 0.05 * PX : op.valign === 'bottom' ? y + h - total : y + (h - total) / 2;
    lines.forEach((ln, i) => {
      const lw = g.measureText(ln).width;
      const lx = op.align === 'center' ? x + (w - lw) / 2 : op.align === 'right' ? x + w - lw : x;
      g.fillText(ln, lx, top + i * lh + size * 0.92);
    });
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  async function drawSlide(g, s, num) {
    const bg = (s.background && s.background.color) || (s.master && s.master.background && s.master.background.color) || 'FFFFFF';
    g.fillStyle = hex(bg); g.fillRect(0, 0, 10 * PX, 5.625 * PX);
    const items = [...(s.master ? (s.master.objects || []).map((o) => ({ k: 'text', text: o.text.text, op: o.text.options })) : []), ...s.items];
    if (s.master && s.master.slideNumber) items.push({ k: 'text', text: String(num), op: s.master.slideNumber });
    for (const it of items) {
      const o = it.op || {};
      if (it.k === 'text') drawText(g, it.text, { margin: 0, ...o });
      else if (it.k === 'img') { try { const im = await loadImg(o.data); g.drawImage(im, o.x * PX, o.y * PX, o.w * PX, o.h * PX); } catch { /* */ } }
      else if (it.k === 'shape') {
        const x = o.x * PX, y = o.y * PX, w = o.w * PX, h = (o.h || 0) * PX;
        if (it.type === 'line') { g.strokeStyle = hex(o.line && o.line.color); g.lineWidth = ((o.line && o.line.width) || 1) * PT; g.setLineDash(o.line && o.line.dashType === 'dash' ? [4 * PT, 3 * PT] : []); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.stroke(); g.setLineDash([]); continue; }
        g.fillStyle = hex(o.fill && o.fill.color);
        if (it.type === 'ellipse') { g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); g.fill(); }
        else if (it.type === 'roundRect') { roundRect(g, x, y, w, h, Math.min((o.rectRadius || 0.08) * PX, w / 2, h / 2)); g.fill(); }
        else g.fillRect(x, y, w, h);
      } else if (it.k === 'table') {
        const x0 = o.x * PX, rh = (o.rowH || 0.4) * PX, cols = o.colW || [];
        let y = o.y * PX;
        it.rows.forEach((row) => {
          let x = x0;
          row.forEach((cell, j) => {
            const cw = (cols[j] || 1) * PX; const co = typeof cell === 'object' && cell ? cell.options || {} : {};
            const txt = typeof cell === 'object' && cell ? cell.text : cell;
            g.fillStyle = hex((co.fill && co.fill.color) || 'FFFFFF'); g.fillRect(x, y, cw, rh);
            g.strokeStyle = hex((o.border && o.border.color) || 'DDDDDD'); g.lineWidth = Math.max(1, ((o.border && o.border.pt) || 0.5) * PT); g.strokeRect(x, y, cw, rh);
            drawText(g, txt, { x: x / PX, y: y / PX, w: cw / PX, h: rh / PX, fontSize: o.fontSize || 11, margin: [0, 0.08, 0, 0.08], color: co.color || '333333', bold: co.bold, align: co.align || 'left', valign: 'middle' });
            x += cw;
          });
          y += rh;
        });
      }
    }
  }
  PdfDeck.prototype.write = async function () {
    if (!window.jspdf) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = base() + '/js/vendor/jspdf.umd.min.js'; sc.onload = ok; sc.onerror = () => no(new Error('PDF 생성 모듈을 불러오지 못했습니다.')); document.head.appendChild(sc); });
    try { await Promise.all([document.fonts.load(`400 20px ${FONT_CSS}`, '가'), document.fonts.load(`700 20px ${FONT_CSS}`, '가')]); } catch { /* */ }
    const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'in', format: [10, 5.625], compress: true });
    const cv = document.createElement('canvas'); cv.width = 10 * PX; cv.height = Math.round(5.625 * PX);
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    for (let i = 0; i < this.slides.length; i++) {
      g.clearRect(0, 0, cv.width, cv.height);
      await drawSlide(g, this.slides[i], i + 1);
      if (i) pdf.addPage([10, 5.625], 'landscape');
      pdf.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 10, 5.625, undefined, 'FAST');
    }
    pdf.setProperties({ title: this.title || '', author: this.author || '' });
    return pdf.output('blob');
  };
  window.buildBrochure = buildBrochure;
})();
