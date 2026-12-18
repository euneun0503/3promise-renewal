/* 이미지 자르기(트리밍) 창
 * openCropper(src, { ratio: [w, h] | null, title }) → Promise<Blob | null>
 *  - 사진 위의 틀을 끌어 옮기고, 모서리를 끌어 크기를 바꿉니다.
 *  - 비율 버튼: 권장 비율(칸마다 다름) · 자유 · 1:1 · 4:3 · 3:4 · 16:9
 *  - 원본은 그대로 두고, 자른 결과를 새 이미지로 돌려줍니다.
 */
(function () {
  const css = `
  .crp-ov{position:fixed;inset:0;z-index:9999;background:rgba(10,12,14,.82);display:flex;align-items:center;justify-content:center;padding:16px}
  .crp{background:#fff;border-radius:14px;width:min(980px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden}
  .crp-h{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #eee;gap:10px;flex-wrap:wrap}
  .crp-h b{font-size:15px}
  .crp-r{display:flex;gap:6px;flex-wrap:wrap}
  .crp-r button{border:1px solid #ddd;background:#fff;border-radius:999px;padding:5px 12px;font-size:12.5px;cursor:pointer}
  .crp-r button.on{background:#1b2425;color:#fff;border-color:#1b2425}
  .crp-stage{position:relative;flex:1;min-height:240px;background:#2a2f33;display:flex;align-items:center;justify-content:center;padding:18px;overflow:hidden;touch-action:none;user-select:none}
  .crp-wrap{position:relative;line-height:0}
  .crp-wrap img{max-width:100%;max-height:62vh;display:block;pointer-events:none}
  .crp-box{position:absolute;outline:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.55);cursor:move}
  .crp-box::before,.crp-box::after{content:"";position:absolute;inset:33.33% 0;border-top:1px solid rgba(255,255,255,.45);border-bottom:1px solid rgba(255,255,255,.45);pointer-events:none}
  .crp-box::after{inset:0 33.33%;border:0;border-left:1px solid rgba(255,255,255,.45);border-right:1px solid rgba(255,255,255,.45)}
  .crp-hd{position:absolute;width:18px;height:18px;background:#fff;border:2px solid #1b2425;border-radius:50%;margin:-9px 0 0 -9px;z-index:2}
  .crp-f{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 18px;border-top:1px solid #eee;flex-wrap:wrap}
  .crp-f .info{font-size:12.5px;color:#666}
  .crp-f .acts{display:flex;gap:8px}
  .crp-f button{border:1px solid #ddd;background:#fff;border-radius:8px;padding:9px 16px;font-size:14px;cursor:pointer}
  .crp-f button.p{background:#1b2425;color:#fff;border-color:#1b2425}
  @media(max-width:640px){.crp-wrap img{max-height:52vh}.crp-hd{width:24px;height:24px;margin:-12px 0 0 -12px}}`;
  let styled = false;

  function loadImage(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      if (!/^data:|^blob:/.test(src)) im.crossOrigin = 'anonymous';
      im.onload = () => res(im); im.onerror = () => rej(new Error('이미지를 불러오지 못했습니다.'));
      im.src = src;
    });
  }

  async function openCropper(src, opt = {}) {
    if (!styled) { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); styled = true; }
    const im = await loadImage(src);
    const NW = im.naturalWidth, NH = im.naturalHeight;
    const rec = opt.ratio && opt.ratio[0] && opt.ratio[1] ? opt.ratio : null;
    const RATIOS = [...(rec ? [['권장 ' + rec[0] + '×' + rec[1], rec[0] / rec[1]]] : []), ['자유', 0], ['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4], ['16:9', 16 / 9]];
    let ratio = rec ? rec[0] / rec[1] : 0;

    const ov = document.createElement('div'); ov.className = 'crp-ov';
    ov.innerHTML = `<div class="crp" role="dialog" aria-label="이미지 자르기">
      <div class="crp-h"><b>${opt.title || '이미지 자르기'}</b><div class="crp-r">${RATIOS.map(([t, r], i) => `<button type="button" data-i="${i}">${t}</button>`).join('')}</div></div>
      <div class="crp-stage"><div class="crp-wrap"><img alt=""><div class="crp-box">${['nw', 'ne', 'sw', 'se'].map((k) => `<span class="crp-hd" data-h="${k}"></span>`).join('')}</div></div></div>
      <div class="crp-f"><span class="info"></span><div class="acts"><button type="button" data-cancel>취소</button><button type="button" class="p" data-ok>자르기 적용</button></div></div></div>`;
    document.body.appendChild(ov);
    const img = ov.querySelector('img'); img.src = im.src;
    await new Promise((r) => (img.complete ? r() : (img.onload = r)));
    const box = ov.querySelector('.crp-box'), info = ov.querySelector('.info');
    const W = () => img.clientWidth, H = () => img.clientHeight;
    // 틀(화면 픽셀 기준)
    let b = { x: 0, y: 0, w: 0, h: 0 };
    const fitRatio = () => {
      const w = W(), h = H();
      if (!ratio) { b = { x: w * 0.05, y: h * 0.05, w: w * 0.9, h: h * 0.9 }; return; }
      let bw = w, bh = w / ratio; if (bh > h) { bh = h; bw = h * ratio; }
      b = { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
    };
    const draw = () => {
      Object.assign(box.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
      const sx = NW / W();
      box.querySelectorAll('.crp-hd').forEach((hd) => { const k = hd.dataset.h; hd.style.left = (k[1] === 'w' ? 0 : b.w) + 'px'; hd.style.top = (k[0] === 'n' ? 0 : b.h) + 'px'; });
      info.textContent = `원본 ${NW}×${NH}px → 자른 크기 ${Math.round(b.w * sx)}×${Math.round(b.h * sx)}px`;
    };
    const setRatio = (i) => { ratio = RATIOS[i][1]; ov.querySelectorAll('.crp-r button').forEach((x, j) => x.classList.toggle('on', j === i)); fitRatio(); draw(); };
    setRatio(0);

    let drag = null;
    const pt = (e) => ({ x: e.clientX, y: e.clientY });
    box.addEventListener('pointerdown', (e) => { e.preventDefault(); box.setPointerCapture(e.pointerId); drag = { mode: e.target.dataset.h || 'move', s: pt(e), b0: { ...b } }; });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = pt(e), dx = p.x - drag.s.x, dy = p.y - drag.s.y, w = W(), h = H(), o = drag.b0, MIN = 24;
      if (drag.mode === 'move') { b.x = Math.min(Math.max(0, o.x + dx), w - o.w); b.y = Math.min(Math.max(0, o.y + dy), h - o.h); draw(); return; }
      const k = drag.mode;
      // 고정되는 반대쪽 모서리
      const fx = k[1] === 'w' ? o.x + o.w : o.x, fy = k[0] === 'n' ? o.y + o.h : o.y;
      let mx = (k[1] === 'w' ? o.x : o.x + o.w) + dx, my = (k[0] === 'n' ? o.y : o.y + o.h) + dy;
      mx = Math.min(Math.max(0, mx), w); my = Math.min(Math.max(0, my), h);
      let nw = Math.max(MIN, Math.abs(mx - fx)), nh = Math.max(MIN, Math.abs(my - fy));
      if (ratio) {
        if (nw / nh > ratio) nw = nh * ratio; else nh = nw / ratio;
        const maxW = k[1] === 'w' ? fx : w - fx, maxH = k[0] === 'n' ? fy : h - fy;
        if (nw > maxW) { nw = maxW; nh = nw / ratio; }
        if (nh > maxH) { nh = maxH; nw = nh * ratio; }
      }
      b = { x: k[1] === 'w' ? fx - nw : fx, y: k[0] === 'n' ? fy - nh : fy, w: nw, h: nh };
      draw();
    });
    box.addEventListener('pointerup', () => (drag = null));
    const onResize = () => { fitRatio(); draw(); };
    addEventListener('resize', onResize);

    return await new Promise((resolve) => {
      const close = (v) => { removeEventListener('resize', onResize); ov.remove(); resolve(v); };
      ov.querySelectorAll('.crp-r button').forEach((x) => (x.onclick = () => setRatio(+x.dataset.i)));
      ov.querySelector('[data-cancel]').onclick = () => close(null);
      ov.addEventListener('keydown', (e) => e.key === 'Escape' && close(null));
      ov.querySelector('[data-ok]').onclick = () => {
        const sx = NW / W(), sy = NH / H();
        const cw = Math.max(1, Math.round(b.w * sx)), ch = Math.max(1, Math.round(b.h * sy));
        const c = document.createElement('canvas'); c.width = cw; c.height = ch;
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.drawImage(im, Math.round(b.x * sx), Math.round(b.y * sy), cw, ch, 0, 0, cw, ch);
        const png = /\.png($|\?)|^data:image\/png/i.test(src);
        try { c.toBlob((bl) => close(bl), png ? 'image/png' : 'image/jpeg', 0.92); }
        catch { alert('다른 사이트에 있는 이미지는 자를 수 없습니다. 이미지를 내려받아 업로드한 뒤 잘라 주세요.'); close(null); }
      };
    });
  }

  /** 미리 정한 비율로 가운데를 잘라 dataURL 로 (PPT 등에서 이미지가 찌그러지지 않게) */
  async function coverData(src, ratio, maxPx = 1800) {
    const im = await loadImage(src);
    const NW = im.naturalWidth, NH = im.naturalHeight;
    let cw = NW, ch = NW / ratio; if (ch > NH) { ch = NH; cw = NH * ratio; }
    const k = Math.min(1, maxPx / Math.max(cw, ch));
    const c = document.createElement('canvas'); c.width = Math.round(cw * k); c.height = Math.round(ch * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(im, (NW - cw) / 2, (NH - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    return c.toDataURL(/\.png($|\?)|^data:image\/png/i.test(src) ? 'image/png' : 'image/jpeg', 0.9);
  }
  /** 원본 비율 그대로 상자 안에 들어가는 크기 */
  async function containSize(src, boxW, boxH) {
    const im = await loadImage(src);
    const r = im.naturalWidth / im.naturalHeight;
    return boxW / boxH > r ? { w: boxH * r, h: boxH } : { w: boxW, h: boxW / r };
  }

  window.openCropper = openCropper;
  window.IMG_FIT = { coverData, containSize, loadImage };
})();
