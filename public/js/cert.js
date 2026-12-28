/* 헬스플러스 회원증서 그리기 (관리자 팝업 · 회원용 증서 페이지 공통)
 * 빈 양식 이미지(1500×1062) 위에 회원명·회원구분·회원번호·가입일자를 얹습니다. */
(function () {
  const SIZE = { w: 1500, h: 1062 };
  // 칸 위치: 밑줄 가운데 · 글자 아래쪽 기준선
  const SLOTS = { name: [505, 330], grade: [505, 394], no: [1165, 330], date: [1165, 394] };
  let fontReady = null;
  function loadFont() {
    if (fontReady) return fontReady;
    if (!document.querySelector('link[data-cert-font]')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.dataset.certFont = '1';
      l.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;600&display=swap';
      document.head.appendChild(l);
    }
    fontReady = (document.fonts ? Promise.race([document.fonts.load('500 40px "Noto Serif KR"', '김가나다P0123'), new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve()).catch(() => {});
    return fontReady;
  }
  function loadImg(src) {
    return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('증서 양식 이미지를 불러오지 못했습니다.')); i.src = src; });
  }
  /** canvas 에 증서를 그림. data = { name, grade, no, date } */
  async function draw(canvas, data, template) {
    await loadFont();
    const img = await loadImg(template);
    canvas.width = SIZE.w; canvas.height = SIZE.h;
    const g = canvas.getContext('2d');
    g.drawImage(img, 0, 0, SIZE.w, SIZE.h);
    g.fillStyle = '#1d1a16'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const put = (k, text, size) => {
      if (!text) return;
      let s = size; g.font = `500 ${s}px "Noto Serif KR", "Nanum Myeongjo", serif`;
      while (g.measureText(text).width > 360 && s > 22) { s -= 2; g.font = `500 ${s}px "Noto Serif KR", "Nanum Myeongjo", serif`; }
      g.fillText(text, SLOTS[k][0], SLOTS[k][1]);
    };
    put('name', data.name, 40); put('grade', data.grade || '헬스플러스', 38); put('no', data.no, 38); put('date', data.date, 38);
    return canvas;
  }
  function download(canvas, name) {
    return new Promise((ok) => canvas.toBlob((b) => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (name || '회원증서') + '.png';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); ok(); }, 500);
    }, 'image/png'));
  }
  window.CERT = { draw, download, SIZE };
})();
